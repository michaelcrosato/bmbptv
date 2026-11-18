// The net lab's stage: a host and a guest in one co-op show over the loopback, each with its own screen (refresh
// rate, the game's own frame loop), its own 50 ms network timer and its own clock, on a network with the given ping,
// jitter and loss. Bots play both players (botFrame's movement and aim, the trigger in bursts), and every drawn frame
// is written down for net-lab-measure.ts. Everything comes from seeded streams: a run replays exactly.
import {createFrameLoop} from '../src/app/frame/frame-loop.ts';
import {makeStream, NEUTRAL_INPUT, nextFloat, type InputFrame} from '../src/core/core-api.ts';
import {HubSim, HubTransport, LoopbackHub, NetGuest, NetHost} from '../src/net/net-api.ts';
import type {Link, Transport} from '../src/net/net-types.ts';
import {ROOM_SIMS} from '../src/rooms/room-sims.ts';
import {makeRoomRegistry, newRunWorld, routeConfig, SIM_TUNING, step, type Bullet, type Player, type RunPlayer,
  type StepContext, type World} from '../src/sim/sim-api.ts';
import {botFrame} from '../src/testing/bot.ts';
import {buildTuningTable} from '../src/tuning/tuning-api.ts';

export interface LabOptions {
  pingMs: number;         // round trip
  jitterMs: number;       // extra one-way delay on the fast channel, 0..jitter
  loss: number;           // share of fast messages lost
  hostHz: number;         // screen refresh rates
  guestHz: number;
  vsyncJitterMs: number;  // each frame's timestamp is off by up to this much, either way (browsers are not exact)
  guestClock: number;     // the guest's clock against the host's (1.0002: 0.02% fast)
  hitchEvery: number;     // seconds between long frames on each screen, on average (0: none)
  hitchMs: number;
  seconds: number;        // measured, after the walk-on
  seed: number;
  hub: boolean;           // over 52in1's session channel (a 52in1 round on a simulated hub) instead of the loopback
}

export const LAB_DEFAULTS: LabOptions = {pingMs: 30, jitterMs: 4, loss: 0.005, hostHz: 60, guestHz: 60,
  vsyncJitterMs: 0.5, guestClock: 1, hitchEvery: 0, hitchMs: 0, seconds: 30, seed: 1, hub: false};

// One drawn frame: its time on that screen's clock, the steps run for it, and the moment (in steps) each moving
// thing on it is shown at: the screen's own player, and everyone else.
export interface FrameRow { t: number; steps: number; own: number; others: number; room: string }
export interface ShotRow { ms: number; offset: number }

export interface LabRecord {
  host: FrameRow[];               // others: the guest's player, by the newest guest frame the host applied
  guest: FrameRow[];              // others: the playback clock everyone else is drawn at
  behindMs: number[];             // per guest frame: how far behind the host's present everyone else is drawn
  inputMs: {t: number; ms: number}[]; // per guest frame the host applied: since the guest pressed it
  stills: number;                 // host steps in which the guest's player got no frame (it stood still)
  hops: number;                   // host steps that applied two or more of its frames at once
  pulls: number[];                // the guest's own prediction corrected by more than half a unit
  guestShots: ShotRow[];          // a burst's first bullet on the guest's screen: since the trigger was pressed
  hostShots: ShotRow[];           // each of the host's bullets on the host's screen: since its press
  guestSounds: number[];          // a burst's first gun sound on the guest: since the trigger was pressed
  bytes: {down: number; up: number};  // sent to the guest and by it, over the measured time
  hits: {guest: number; host: number};  // share of shots that hit, during the measured time
}

const WARM_UP_MS = 12000, TICK_MS = 0.25, BURST = 90, FIRING = 30, GUEST = 1;
const decls = [...SIM_TUNING, ...ROOM_SIMS.flatMap(r => r.tuning)];

// A screen: vsync every 1000/hz ms of its own clock; a callback waits for the next vsync after its frame ends.
class Screen {
  stamp = 0;
  private cb: FrameRequestCallback | null = null;
  private next: number;
  private readonly period: number;
  private readonly clock: number;
  private readonly busy: () => number;
  private readonly noise: () => number;

  // phase: 0..1 of a frame; two machines' screens refresh out of step.
  constructor(hz: number, clock: number, phase: number, busy: () => number, noise: () => number) {
    this.period = 1000 / hz / clock;
    this.clock = clock;
    this.busy = busy;
    this.noise = noise;
    this.next = this.period * (1 + phase);
  }

  readonly raf = (cb: FrameRequestCallback): number => { this.cb = cb; return 1; };

  run(now: number): void {
    if (!this.cb || now < this.next) return;
    const cb = this.cb, end = now + this.busy();
    this.stamp = this.next * this.clock + this.noise();
    this.cb = null;
    while (this.next <= end) this.next += this.period;
    cb(this.stamp);
  }
}

// setInterval: due every period of its own clock, run up to 2 ms late (timers wait behind frames).
class Timer {
  private due: number;
  private at: number;
  private readonly period: number;
  private readonly late: () => number;

  constructor(ms: number, clock: number, late: () => number) {
    this.period = ms / clock;
    this.late = late;
    this.due = this.at = this.period;
  }

  run(now: number, fire: () => void): void {
    if (now < this.at) return;
    fire();
    this.due += this.period;
    this.at = this.due + this.late();
  }
}

// A transport whose links count the characters they send.
function counted(t: Transport, count: (n: number) => void): Transport {
  const wrap = (l: Link): Link => ({
    get remote() { return l.remote; }, get closed() { return l.closed; },
    send: (channel, text) => { count(text.length); return l.send(channel, text); }, close: () => l.close(),
    get onmessage() { return l.onmessage; }, set onmessage(f) { l.onmessage = f; },
    get onclose() { return l.onclose; }, set onclose(f) { l.onclose = f; }});
  return {name: t.name, close: () => t.close(), host: (code, on) => t.host(code, {...on, link: l => on.link(wrap(l))}),
    join: (code, on) => t.join(code, {...on, link: l => on.link(wrap(l))})};
}

export class NetLab {
  readonly o: LabOptions;
  readonly hub: LoopbackHub;
  readonly hubSim: HubSim | null = null;   // --hub: the round's network
  readonly host: NetHost;
  readonly guest: NetGuest;
  readonly ctx: StepContext;
  readonly rec: LabRecord = {host: [], guest: [], behindMs: [], inputMs: [], stills: 0, hops: 0, pulls: [],
    guestShots: [], hostShots: [], guestSounds: [], bytes: {down: 0, up: 0}, hits: {guest: 0, host: 0}};
  now = 0;
  world: World | null = null;
  view: World | null = null;       // what the guest drew last
  private hostSteps = 0;
  private guestSteps = 0;
  private stepsThisFrame = 0;
  private frameAt = 0;              // the screen time of the frame being run
  private lastSeq = 0;
  private readonly created = new Map<number, number>();   // guest frame number: when it was pressed
  private readonly firedAt = new Map<number, number>();   // host bullet id: when the frame that fired it was pressed
  private burst: {at: number; shot: boolean; sound: boolean} | null = null;  // the guest's trigger, just pressed
  private readonly seen = {host: new Set<number>(), guest: new Set<number>()};
  private settled: {x: number; y: number; epoch: number} | null = null;
  // The moments drawn, before and after the newest step on each screen (drawing blends them by the frame's alpha).
  private hostSeq = {was: -1, now: -1};
  private guestPlay = {was: -1, now: -1};
  private startStats = {guest: [0, 0], host: [0, 0]};
  private readonly rng;

  constructor(options: Partial<LabOptions> = {}) {
    const o = this.o = {...LAB_DEFAULTS, ...options};
    this.rng = makeStream(o.seed, 'net-lab');
    this.hub = new LoopbackHub(o.seed);
    this.hub.faults = {latencyMs: o.pingMs / 2, jitterMs: o.jitterMs, loss: o.loss, dup: 0};
    this.ctx = {tuning: buildTuningTable(decls, {'player.god': true}), rooms: makeRoomRegistry(ROOM_SIMS)};
    const bytes = (key: 'down' | 'up') => (n: number) => { if (this.measuring) this.rec.bytes[key] += n; };
    let hostWay = counted(this.hub.transport(), bytes('down')), guestWay = counted(this.hub.transport(), bytes('up'));
    if (o.hub) {
      const sim = this.hubSim = new HubSim(o.seed);
      sim.faults = {latencyMs: o.pingMs / 2, jitterMs: o.jitterMs, loss: o.loss};
      hostWay = new HubTransport(sim.channel(0), {me: 0, host: 0}, sim.clock);
      guestWay = new HubTransport(sim.channel(GUEST), {me: GUEST, host: 0}, sim.clock);
    }
    this.host = new NetHost(hostWay, 'lab', {now: () => this.now,
      world: () => this.world, mode: () => 'play', music: () => this.hostSteps / 60, changed: () => undefined,
      notice: () => undefined});
    this.guest = new NetGuest(guestWay, 'lab', {now: () => this.now * o.guestClock,
      ctx: () => this.ctx, changed: () => undefined, started: () => undefined, toLobby: () => undefined});
  }

  get measuring(): boolean { return this.now >= WARM_UP_MS; }

  // Seat the guest, start the show, and play it through the walk-on and the measured seconds. Over the hub, the
  // round's seats are given and the show starts once the guest is seated.
  run(): LabRecord {
    const launch = (players: RunPlayer[]) => { this.world = newRunWorld(routeConfig(players, true), this.o.seed); };
    if (this.hubSim) this.host.openRound(['Host', 'Guest'], 0); else this.host.open('Host', 'LABROOM2');
    this.guest.join('LABROOM2', 'Guest', 'LABTOKEN'.padEnd(24, 'X'));
    this.idle(500);
    if (!this.hubSim) this.guest.setReady(true);
    this.idle(500);
    if (this.hubSim) this.host.startRound(launch); else this.host.start(launch);
    this.play(WARM_UP_MS + this.o.seconds * 1000);
    if (this.hubSim) this.rec.bytes = this.hubBytes(this.hubSim);
    const w = this.world as World, rate = (p: Player | undefined, [shots, hits]: number[]) =>
      p && p.stats.shots > (shots ?? 0) ? (p.stats.hits - (hits ?? 0)) / (p.stats.shots - (shots ?? 0)) : 0;
    this.rec.hits = {host: rate(w.players[0], this.startStats.host), guest: rate(w.players[GUEST],
      this.startStats.guest)};
    return this.rec;
  }

  private pump(): void {
    this.hub.pump(this.now);
    this.hubSim?.pump(this.now);
  }

  // What the host and the guest sent through the hub while measuring, as the hub counts it.
  private hubBytes(sim: HubSim): {down: number; up: number} {
    const sum = (id: number) =>
      sim.sent.filter(s => s.from === id && s.at >= WARM_UP_MS).reduce((n, s) => n + s.chars, 0);
    return {down: sum(0), up: sum(GUEST)};
  }

  private idle(ms: number): void {
    for (const end = this.now + ms; this.now < end; this.now += TICK_MS) {
      this.pump();
      if (Math.floor(this.now / 50) !== Math.floor((this.now - TICK_MS) / 50)) {
        this.host.tick(this.now);
        this.guest.tick(this.now);
      }
    }
  }

  private play(ms: number): void {
    const o = this.o, hitch = () => (o.hitchEvery && nextFloat(this.rng) < 1 / (o.hitchEvery * 60) ? o.hitchMs : 0);
    const late = () => nextFloat(this.rng) * 2, noise = () => (nextFloat(this.rng) * 2 - 1) * o.vsyncJitterMs;
    const hostScreen = new Screen(o.hostHz, 1, 0, hitch, noise);
    const guestScreen = new Screen(o.guestHz, o.guestClock, nextFloat(this.rng), hitch, noise);
    const hostTimer = new Timer(50, 1, late), guestTimer = new Timer(50, o.guestClock, late);
    const loop = (screen: Screen, stepOnce: () => void, draw: (t: number, alpha: number) => void) => createFrameLoop({
      frame: () => { this.stepsThisFrame = 0; this.frameAt = screen.stamp; }, speed: () => 1,
      step: () => { stepOnce(); this.stepsThisFrame++; }, draw: (_, alpha) => draw(screen.stamp, alpha),
      crash: e => { throw e; }}, screen.raf, () => undefined);
    loop(hostScreen, () => this.hostStep(), (t, a) => this.hostDraw(t, a)).start();
    loop(guestScreen, () => this.guestStep(), (t, a) => this.guestDraw(t, a)).start();
    for (const end = this.now + ms; this.now < end; this.now += TICK_MS) {
      this.pump();
      hostTimer.run(this.now, () => this.host.tick(this.now));
      guestTimer.run(this.now, () => this.guest.tick(this.now * o.guestClock));
      hostScreen.run(this.now);
      guestScreen.run(this.now);
      if (!this.startStats.host[0] && this.measuring && this.world) this.markStart(this.world);
    }
  }

  private markStart(w: World): void {
    const s = (p: Player | undefined) => [p?.stats.shots ?? 0, p?.stats.hits ?? 0];
    this.startStats = {host: s(w.players[0]), guest: s(w.players[GUEST])};
  }

  // A bot's frame: botFrame's movement and aim, with the trigger in bursts.
  private bot(w: World | null, pid: number, i: number): InputFrame {
    if (!w?.players[pid]) return NEUTRAL_INPUT;
    return {...botFrame(w as never, pid), fire: i % BURST < FIRING};
  }

  private hostStep(): void {
    const w = this.world;
    if (!w) return;
    const i = this.hostSteps++, before = this.host.inputState(GUEST), remote = this.host.inputs(w);
    const after = this.host.inputState(GUEST);
    this.hostSeq = {was: this.hostSeq.now, now: after?.applied ?? -1};
    const frames = w.players.map((_, pid) => (pid === 0 ? this.bot(w, 0, i) : remote.frames[pid] ?? NEUTRAL_INPUT));
    const events = step(w, frames, remote.commands, this.ctx);
    this.host.afterStep(w, events);
    this.noteFired(w);
    if (!before || !after || before.epoch !== after.epoch || before.applied < 0) return;
    const took = after.applied - before.applied;
    if (this.measuring && took === 0) this.rec.stills++;
    if (this.measuring && took >= 2) this.rec.hops++;
    for (let seq = before.applied + 1; seq <= after.applied; seq++) {
      const at = this.created.get(seq);
      if (at !== undefined && this.measuring) this.rec.inputMs.push({t: this.now, ms: this.now - at});
      if (seq < after.applied) this.created.delete(seq);
    }
  }

  // The host's bullets this step made, by this frame's time.
  private noteFired(w: World): void {
    for (const b of w.bullets) if (!this.firedAt.has(b.id)) this.firedAt.set(b.id, b.owner === 0 ? this.frameAt : NaN);
  }

  private guestStep(): void {
    const i = this.guestSteps++, pred = this.guest.feed.prediction, me = pred.predicted, was = this.settled;
    if (me && was && was.epoch === pred.epoch && this.measuring) {
      const d = Math.sqrt((me.x - was.x) ** 2 + (me.y - was.y) ** 2);
      if (d > 0.5) this.rec.pulls.push(d);
    }
    if (i % BURST === 0 && this.measuring) this.burst = {at: this.frameAt, shot: false, sound: false};
    const out = this.guest.step(this.bot(this.view ?? this.guest.feed.latest, GUEST, i));
    this.view = out.world;
    this.guestPlay = {was: this.guestPlay.now, now: this.guest.feed.timeline.play};
    const now = pred.predicted;
    this.settled = now ? {x: now.x, y: now.y, epoch: pred.epoch} : null;
    const box = this.guest.feed.outbox(), seq = box.first + box.frames.length - 1;
    if (box.frames.length && seq > this.lastSeq) { this.lastSeq = seq; this.created.set(seq, this.now); }
    const b = this.burst;
    if (b && !b.sound && out.events.some(e => e.k === 'sound' && e.by === GUEST)) {
      b.sound = true;
      this.rec.guestSounds.push(this.frameAt - b.at);
    }
  }

  private hostDraw(t: number, alpha: number): void {
    const w = this.world;
    if (!w || !this.measuring) return;
    const q = this.hostSeq, seq = q.was < 0 ? q.now : q.was + (q.now - q.was) * alpha;
    this.rec.host.push({t, steps: this.stepsThisFrame, own: w.tick - 1 + alpha, others: seq, room: w.circuit.current});
    this.newShots(w, 0, this.seen.host, this.rec.hostShots, t);
  }

  private guestDraw(t: number, alpha: number): void {
    const w = this.view, host = this.world;
    if (!w || !host || !this.measuring) return;
    const q = this.guestPlay, play = q.was < 0 ? q.now : q.was + (q.now - q.was) * alpha;
    this.rec.guest.push({t, steps: this.stepsThisFrame, own: this.guestSteps - 1 + alpha, others: play,
      room: w.circuit.current});
    this.rec.behindMs.push((host.tick - play) * 1000 / 60);
    const b = this.burst, p = w.players[GUEST];
    for (const shot of w.bullets) {
      if (shot.owner !== GUEST || this.seen.guest.has(shot.id)) continue;
      this.seen.guest.add(shot.id);
      if (!b || b.shot || !p) continue;
      b.shot = true;
      this.rec.guestShots.push({ms: t - b.at, offset: offset(p, shot)});
    }
  }

  // Bullets of this player seen on this screen for the first time: how long after their press, and how far to the
  // side of the drawn gun they fly (the distance from the drawn player to the bullet's line).
  private newShots(w: World, pid: number, seen: Set<number>, out: ShotRow[], t: number): void {
    const p = w.players[pid];
    for (const b of w.bullets) {
      if (b.owner !== pid || seen.has(b.id)) continue;
      seen.add(b.id);
      const at = this.firedAt.get(b.id);
      if (!p || at === undefined || Number.isNaN(at) || at < WARM_UP_MS) continue;
      out.push({ms: t - at, offset: offset(p, b)});
    }
  }
}

// How far to the side of the drawn player a bullet flies: its distance from the bullet's line.
function offset(p: {x: number; y: number}, b: Bullet): number {
  const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1;
  return Math.abs((p.x - b.x) * b.vy - (p.y - b.y) * b.vx) / v;
}
