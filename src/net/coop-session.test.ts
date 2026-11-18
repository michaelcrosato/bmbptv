// Host and guests over the in-process loopback, driving the real simulation: joining, the lobby, the version check,
// a run with a lossy network, convergence of every guest's World to the host's, prediction, rejoining, leaving.
import {describe, expect, it} from 'vitest';
import {hashValue, NEUTRAL_INPUT, type InputFrame} from '../core/core-api.ts';
import {makeRoomRegistry, newBuild, newRunWorld, routeConfig, runPlayer, step, veteranBuild, type CardId, type Command,
  type ContestantBuild, type PerkId, type RunPlayer, type StepContext, type World} from '../sim/sim-api.ts';
import {LOBBY_TEXT, LoopbackHub, NetGuest, NetHost, type GuestScreen} from './net-api.ts';

const MS = 1000 / 60;
const ctx: StepContext = {tuning: {values: {}, decls: {}, hash: ''}, rooms: makeRoomRegistry([])};
const token = (n: number) => `TOKEN${n}`.padEnd(24, 'X');
const walk = (i: number, pid: number): InputFrame => ({...NEUTRAL_INPUT, mx: ((i >> 5) + pid) % 3 === 0 ? 100 : -80,
  my: (i >> 6) % 2 ? 60 : -60, aim: (i * 13 + pid * 700) % 4096, fire: i % 4 < 2});

class Show {
  readonly hub = new LoopbackHub(7);
  now = 0;
  world: World | null = null;
  mode: 'play' | 'paused' | 'ended' = 'play';
  notices: string[] = [];
  launched: RunPlayer[] = [];
  cards: CardId[] = [];
  readonly host: NetHost;
  readonly guests: NetGuest[] = [];
  steps = 0;

  constructor(build = 'build-1') {
    this.host = new NetHost(this.hub.transport(), build, {now: () => this.now, world: () => this.world,
      mode: () => this.mode, music: () => this.steps / 60, changed: () => undefined,
      notice: t => { this.notices.push(`${t.id}:${String(t.values?.player ?? '')}`); }});
    this.host.open('Host', 'ROOM2345');
    this.settle();
  }

  join(n: number, build = 'build-1', name = `Guest${n}`): NetGuest {
    const g = new NetGuest(this.hub.transport(), build, {now: () => this.now, ctx: () => ctx,
      changed: () => undefined, started: () => undefined, toLobby: () => undefined});
    g.join('ROOM2345', name, token(n));
    this.guests.push(g);
    this.settle();
    return g;
  }

  // Real time passes: messages move, and the 50 ms timers fire.
  wait(ms: number): void {
    for (let t = 0; t < ms; t += MS) this.frame(false);
  }
  settle(): void { this.wait(300); }

  start(): void {
    const ok = this.host.start((players, cards) => {
      this.launched = players;
      this.cards = cards;
      this.world = newRunWorld(routeConfig(players, true, cards), 99);
    });
    expect(ok).toBe(true);
    this.settle();
  }

  play(n: number, input: (i: number, pid: number) => InputFrame = walk): void {
    for (let i = 0; i < n; i++) this.frame(true, input);
  }

  private frame(stepping: boolean, input: (i: number, pid: number) => InputFrame = walk): void {
    this.now += MS;
    this.hub.pump(this.now);
    if (stepping && this.world) {
      const i = this.steps++, remote = this.host.inputs(this.world);
      const frames = this.world.players.map((_, pid) => (pid === 0 ? input(i, 0) : remote.frames[pid] ??
        NEUTRAL_INPUT));
      this.host.afterStep(this.world, step(this.world, frames, remote.commands, ctx));
      for (const g of this.guests) if (g.running) g.step(input(i, g.pid));
    }
    if (Math.floor(this.now / 50) !== Math.floor((this.now - MS) / 50)) {
      this.host.tick(this.now);
      for (const g of this.guests) g.tick(this.now);
    }
  }
}

const screen = (s: Show, g: NetGuest): GuestScreen['kind'] => g.screen(s.now).kind;
const contestant = (name: string, perks: PerkId[], cards: CardId[] = [], build: ContestantBuild = veteranBuild()) =>
  ({player: runPlayer(name, perks, build), cards});

// A guest walking back and forth in an empty room, with every jump of its own prediction when a snapshot arrives.
function walkingGuest(): {s: Show; jumps: number[]; walk(n: number): void} {
  const s = new Show();
  s.hub.faults = {latencyMs: 40, jitterMs: 0, loss: 0, dup: 0};
  const g = s.join(1);
  g.setReady(true);
  s.settle();
  s.start();
  s.play(600, () => ({...NEUTRAL_INPUT}));        // the walk-on and the room's rule card
  const pred = g.feed.prediction, reconcile = pred.reconcile.bind(pred), jumps: number[] = [];
  pred.reconcile = (...a) => {
    const before = pred.predicted?.x ?? 0;
    reconcile(...a);
    const jump = (pred.predicted?.x ?? 0) - before;
    if (Math.abs(jump) > 0.5) jumps.push(jump);
  };
  const pace = (i: number) => ({...NEUTRAL_INPUT, mx: (i >> 6) % 2 ? -100 : 100});
  const walk = (n: number) => {
    for (let i = 0; i < n; i++) {
      s.world!.enemies.length = 0;
      for (const p of s.world!.players) p.invuln = 99;
      s.play(1, pace);
    }
  };
  return {s, jumps, walk};
}

// Simulated-time network runs: a time limit sized for a busy machine (plan 0.4); no assertion depends on it.
const BUSY = {timeout: 30_000};

describe('online co-op over the loopback', BUSY, () => {
  it('seats guests, follows contestants and ready, and starts only when everyone is ready', () => {
    const s = new Show();
    const a = s.join(1), b = s.join(2);
    expect([a.pid, b.pid]).toEqual([1, 2]);
    expect(s.host.lobby().seats.map(x => x.name)).toEqual(['Host', 'Guest1', 'Guest2']);
    expect(b.lobby().seats).toHaveLength(3);
    expect(s.host.canStart()).toBe(false);
    s.host.setContestant(contestant('Hosty', ['deepPockets', 'weaponHog'], ['rumble']));
    a.setContestant(contestant('Ann', ['samus'], ['rumble'])); a.setReady(true); b.setReady(true);
    s.settle();
    expect(s.host.canStart()).toBe(true);
    expect(b.lobby().seats.map(x => [x.name, x.perks, x.cards])).toEqual([
      ['Hosty', ['deepPockets', 'weaponHog'], ['rumble']],
      ['Ann', ['samus'], ['rumble']], ['Guest2', [], []]]);
    b.setContestant(contestant('Bo', ['healthy'], ['toughCrowd']));      // changing contestant cancels ready
    s.settle();
    expect(s.host.canStart()).toBe(false);
    b.setReady(true);
    s.settle();
    s.start();
    expect(s.launched.map(p => [p.name, p.perks])).toEqual([['Hosty', ['deepPockets', 'weaponHog']],
      ['Ann', ['samus']], ['Bo', ['healthy']]]);
    expect(s.launched[1]?.build).toEqual(veteranBuild());
    expect(s.cards).toEqual(['rumble', 'toughCrowd']);   // each card once, for the whole team
    expect(s.world?.config.cards).toEqual(['rumble', 'toughCrowd']);
    expect([a.running, b.running]).toEqual([true, true]);
  });

  it('checks a guest\'s contestant: perks that fit its build, cards within its slots, safe upgrades', () => {
    const s = new Show();
    const a = s.join(1);
    const greedy = (health: number) => ({...newBuild(), levels: {...newBuild().levels, health},
      tiers: {...newBuild().tiers, vitality: 5}});
    a.setContestant(contestant('Huge', [], [], greedy(99)));       // past the message's limits: dropped whole
    s.settle();
    expect(s.host.lobby().seats[1]?.name).toBe('Guest1');
    a.setContestant(contestant('<b>Cheat</b>', ['deepPockets', 'samus', 'weaponHog'], ['rumble', 'roided'], greedy(9)));
    a.setReady(true);
    s.settle();
    s.start();
    const p = s.launched[1]!;
    expect([p.name, p.perks, p.build?.levels.health, p.build?.tiers.vitality]).toEqual(['bCheat/b', [], 3, 3]);
    expect(s.cards).toEqual([]);
  });

  it('rejects a different version with a clear reason', () => {
    const s = new Show();
    const g = s.join(1, 'build-2');
    expect(g.phase).toBe('failed');
    expect(g.status).toBe(LOBBY_TEXT.version);
    expect(s.host.lobby().seats).toHaveLength(1);
  });

  it('keeps every guest\'s World identical to the host\'s on a lossy network, with prediction', () => {
    const s = new Show();
    s.hub.faults = {latencyMs: 40, jitterMs: 30, loss: 0.1, dup: 0.05};
    const a = s.join(1), b = s.join(2);
    a.setReady(true); b.setReady(true);
    s.settle();
    s.start();
    const start = {...s.world!.players[1]!};
    s.play(900);
    expect(s.world!.tick).toBeGreaterThan(800);
    const moved = s.world!.players[1]!;
    expect(Math.abs(moved.x - start.x) + Math.abs(moved.y - start.y)).toBeGreaterThan(20);
    // Calm the network and stand still: every guest ends with exactly the host's World, and its own prediction
    // matches the host.
    s.hub.faults = {latencyMs: 40, jitterMs: 0, loss: 0, dup: 0};
    s.play(60, () => ({...NEUTRAL_INPUT}));
    s.wait(400);
    for (const g of [a, b]) {
      expect(hashValue(g.feed.latest)).toBe(hashValue(s.world));
      expect(g.feed.stats.rejected).toBe(0);
      const me = g.feed.prediction.predicted!, host = s.world!.players[g.pid]!;
      expect(Math.abs(me.x - host.x) + Math.abs(me.y - host.y)).toBeLessThan(0.001);
      expect(g.feed.stats.events).toBeGreaterThan(0);
      expect(screen(s, g)).toBe('play');
    }
  });

  it('keeps a walking guest steady through a teammate\'s hit freeze: one pull back, no bounce', () => {
    const {s, jumps, walk: calm} = walkingGuest();
    calm(90);
    expect(jumps).toEqual([]);
    s.world!.team.freeze = 0.12;                  // P1 went down: the whole show holds for a moment
    calm(90);
    expect(jumps).toHaveLength(1);                // the frames the freeze held, taken back once
    expect(Math.abs(jumps[0]!)).toBeLessThan(9 * 4);
  });

  it('keeps a walking guest steady after a network spike: the host catches up every frame\'s movement', () => {
    const {s, jumps, walk} = walkingGuest(), inputs = s.host.inputs.bind(s.host);
    let caughtUp = 0;
    s.host.inputs = w => {
      const got = inputs(w);
      caughtUp += got.commands.filter(c => c.c === 'moves').length;
      return got;
    };
    walk(30);
    s.hub.faults.latencyMs = 300;                 // a spike: the guest's next frames reach the host late, together
    walk(15);
    s.hub.faults.latencyMs = 40;
    walk(120);
    expect(caughtUp).toBeGreaterThan(0);
    expect(jumps).toEqual([]);                    // no pull back once the host has caught up
  });

  // The steps each snapshot a guest receives was made at, from now on.
  const snapTicks = (g: NetGuest): number[] => {
    const ticks: number[] = [], apply = g.feed.apply.bind(g.feed);
    g.feed.apply = (m, pid, now) => { ticks.push(m.tick); return apply(m, pid, now); };
    return ticks;
  };
  const spacing = (ticks: number[]) => [...new Set(ticks.slice(1).map((t, i) => t - (ticks[i] as number)))];

  it('sends a snapshot right after every second step, and from its timer only while the host takes no steps', () => {
    const s = new Show();
    const g = s.join(1);
    g.setReady(true);
    s.settle();
    s.start();
    s.play(30);
    const ticks = snapTicks(g);
    s.play(300);
    expect(ticks.length).toBe(150);
    expect(spacing(ticks)).toEqual([2]);         // evenly spaced
    s.mode = 'paused';
    s.wait(1000);                                // the host's menu: no steps, the timer keeps the guest informed
    expect(ticks.length).toBeGreaterThanOrEqual(167);
    expect(g.screen(s.now)).toMatchObject({kind: 'wait', title: {id: 'net.wait.paused_title'}});
  });

  it('sends every third step with three guests, so the host\'s upload stays about the same', () => {
    const s = new Show();
    const gs = [s.join(1), s.join(2), s.join(3)];
    for (const g of gs) g.setReady(true);
    s.settle();
    s.start();
    s.play(30);
    const ticks = snapTicks(gs[0] as NetGuest);
    s.play(300);
    expect(spacing(ticks)).toEqual([3]);
  });

  it('lets a guest see and hear its own shots the step it fires, and hear each one once', () => {
    const {s} = walkingGuest(), g = s.guests[0] as NetGuest;
    let heard = 0, fired = 0, seenAt = -1, firstShot = -1;
    const stepGuest = g.step.bind(g), afterStep = s.host.afterStep.bind(s.host);
    g.step = f => {
      const out = stepGuest(f), n = s.steps;
      heard += out.events.filter(e => e.k === 'sound' && e.by === 1).length;
      if (f.fire && firstShot < 0) firstShot = n;
      if (seenAt < 0 && out.world?.bullets.some(b => b.owner === 1)) seenAt = n;
      return out;
    };
    s.host.afterStep = (w, events) => {
      fired += events.filter(e => e.k === 'sound' && e.by === 1).length;
      afterStep(w, events);
    };
    const trigger = (i: number, pid: number) => ({...NEUTRAL_INPUT, fire: pid === 1 && i % 60 < 30});
    for (let i = 0; i < 600; i++) {
      s.world!.enemies.length = 0;
      for (const p of s.world!.players) p.invuln = 99;
      s.play(1, i < 540 ? trigger : () => ({...NEUTRAL_INPUT}));
    }
    expect(seenAt).toBe(firstShot);
    expect(fired).toBeGreaterThan(20);
    expect(Math.abs(heard - fired)).toBeLessThanOrEqual(1);   // the host's copies are not played again
  });

  it('shows the host\'s pause and its silence on the guest', () => {
    const s = new Show();
    const g = s.join(1);
    g.setReady(true);
    s.settle();
    s.start();
    s.play(30);
    expect(screen(s, g)).toBe('play');
    s.mode = 'paused';
    s.wait(200);
    expect(g.screen(s.now)).toMatchObject({kind: 'wait', title: {id: 'net.wait.paused_title'}});
    s.mode = 'play';
    s.play(10);
    s.hub.faults.latencyMs = 6000;               // the network stalls: nothing arrives for seconds
    s.play(240);
    expect(g.screen(s.now)).toMatchObject({kind: 'wait', title: {id: 'net.wait.stale_title'}});
  });

  it('takes a guest who goes quiet out of play after 4 s, and back in as soon as it is heard again', () => {
    const s = new Show();
    const g = s.join(1);
    g.setReady(true);
    s.settle();
    s.start();
    s.play(60);
    s.guests.length = 0;                         // the guest's page stalls: it sends nothing
    s.play(180);
    expect(s.world!.players[1]!.connected).toBe(true);
    s.play(120);
    expect(s.world!.players[1]!.connected).toBe(false); // out of play, not a sitting target
    expect(s.notices).toContain('net.lost:Guest1');
    s.guests.push(g);
    s.play(30);
    expect(s.world!.players[1]!.connected).toBe(true);
    expect(s.world!.players[1]!.invuln).toBeGreaterThan(2);
    expect(s.notices).toContain('net.back:Guest1');
    expect(s.notices).not.toContain('net.disconnected:Guest1');
    s.wait(300);
    expect(hashValue(g.feed.latest)).toBe(hashValue(s.world));
    expect(g.screen(s.now).kind).toBe('play');
  });

  it('lets a guest take the same seat back after a reload, with the tab\'s token', () => {
    const s = new Show();
    const g = s.join(1);
    g.setReady(true);
    s.settle();
    s.start();
    s.play(120);
    const commands: Command[] = [];
    g.close();                                   // the tab reloads: no goodbye
    s.wait(12500);                               // the host notices the silence
    const leave = s.host.inputs(s.world!).commands;
    commands.push(...leave);
    expect(commands).toContainEqual({c: 'leave', pid: 1});
    s.guests.length = 0;
    const back = s.join(1);
    expect(back.pid).toBe(1);
    expect(back.running).toBe(true);
    s.play(60);
    expect(s.world!.players[1]!.connected).toBe(true);
    expect(s.notices).toContain('net.back:Guest1');
    s.wait(300);
    expect(hashValue(back.feed.latest)).toBe(hashValue(s.world));
  });

  it('marks a guest whose page closes as away at once, keeping the seat for its reload', () => {
    const s = new Show();
    const g = s.join(1);
    g.setReady(true);
    s.settle();
    s.start();
    s.play(30);
    g.close();                                   // the page closes: no goodbye, but "keep my seat"
    s.settle();
    expect(s.host.inputs(s.world!).commands).toContainEqual({c: 'leave', pid: 1});
    expect(s.notices).toContain('net.disconnected:Guest1');
    s.guests.length = 0;
    const back = s.join(1);
    expect([back.pid, back.running]).toEqual([1, true]);
  });

  it('gives a seat to the newest tab with its token, and tells the old tab why instead of fighting over it', () => {
    const s = new Show();
    const g = s.join(1);
    g.setReady(true);
    s.settle();
    s.start();
    s.play(30);
    const twin = s.join(1);                      // a duplicated tab carries the same token
    expect([twin.pid, twin.running]).toEqual([1, true]);
    s.play(60);
    s.wait(5000);                                // longer than any retry
    expect(g.screen(s.now)).toMatchObject({kind: 'wait', title: {id: 'net.wait.lost_title'},
      text: {id: 'net.reason.moved'}, rejoin: false});
    expect(twin.screen(s.now).kind).toBe('play');
    expect(s.host.lobby().seats.map(x => x.pid)).toEqual([0, 1]);
  });

  it('keeps no input frames while the host is paused, so there is no backlog when play resumes', () => {
    const s = new Show();
    const g = s.join(1);
    g.setReady(true);
    s.settle();
    s.start();
    s.play(60);
    s.mode = 'paused';
    s.wait(300);
    const before = g.feed.prediction.waiting;
    for (let i = 0; i < 90; i++) { s.now += MS; s.hub.pump(s.now); g.step(walk(i, 1)); }  // a guest menu is open
    expect(g.feed.prediction.waiting).toBeLessThanOrEqual(before);
  });

  it('frees the seat of a guest who leaves, and leaves the vehicle behind through the leave command', () => {
    const s = new Show();
    const g = s.join(1);
    g.setReady(true);
    s.settle();
    s.start();
    s.play(30);
    g.leave();
    s.settle();
    expect(s.host.inputs(s.world!).commands).toContainEqual({c: 'leave', pid: 1});
    expect(s.notices).toContain('net.left:Guest1');
    const again = s.join(1);                     // a guest who left cannot take the seat back mid-run
    expect(again.status).toBe(LOBBY_TEXT.started);
  });

  it('sends guests back to the lobby, and shows them when the host closes the show', () => {
    const s = new Show();
    const g = s.join(1);
    g.setReady(true);
    s.settle();
    s.start();
    s.play(30);
    s.host.toLobby();
    s.settle();
    expect(g.running).toBe(false);
    expect(g.phase).toBe('lobby');
    expect(s.host.lobby().seats.find(x => x.pid === 1)?.ready).toBe(false);
    s.host.close();
    s.settle();
    expect(g.screen(s.now)).toMatchObject({kind: 'wait', title: {id: 'net.wait.left_title'}});
  });

  it('forwards a guest\'s commands for its own seat only', () => {
    const s = new Show();
    const g = s.join(1);
    g.setReady(true);
    s.settle();
    s.start();
    g.command({c: 'gift', pid: 3, index: 1});
    g.command({c: 'continue'});
    g.command({c: 'moves', pid: 1, frames: [{...NEUTRAL_INPUT, mx: 127}]});  // only the host's catch-up moves
    s.wait(100);
    const got = s.host.inputs(s.world!).commands;
    expect(got).toEqual([{c: 'gift', pid: 1, index: 1}]);
  });
});
