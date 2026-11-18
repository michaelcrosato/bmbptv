// The host's side of a co-op session: it opens the room, seats guests (the version check, tokens, rejoining), runs
// the lobby, starts the run, and while it runs feeds the guests' frames and commands into the one simulation and
// sends a snapshot plus every new event (in order, on the reliable channel) right after every second step (every
// third with three guests): the freshest World, evenly spaced. While the host takes no steps (paused, a menu, the
// results) its 50 ms timer sends. In a 52in1 round (openRound) the hub has seated everyone: no lobby, and over the
// hub's channel one snapshot a broadcast reaches every guest (broadcast(), decision 0019).
import {lineRef, type InputFrame, type LineRef} from '../../core/core-api.ts';
import {STEP, type CardId, type Command, type RunPlayer, type SimEvent, type World} from '../../sim/sim-api.ts';
import {NET} from '../protocol/net-limits.ts';
import {FROM_GUEST, fromWire, type Msg} from '../protocol/net-messages.ts';
import {Wire} from '../protocol/wire.ts';
import type {HostHooks, Link, LobbyView, SessionPhase, Transport, TransportStatus} from '../net-types.ts';
import type {ShowContestant} from '../session/session-types.ts';
import {LOBBY_TEXT} from '../session/lobby-view.ts';
import {newRoomCode, safeName, TOKEN_PATTERN} from '../session/session-ids.ts';
import {guestCommand, HostEvents} from './host-events.ts';
import {motionKey} from './host-inputs.ts';
import {SnapshotHistory, snapMessage, type SnapHeader, type Snapshot} from './host-snapshots.ts';
import {lobbyMessage, newSeat, seatViews, teamCards, type Seat} from './host-seats.ts';

const FULL_RETRY_MS = 3000;

export class NetHost {
  readonly role = 'host';
  code = '';
  phase: SessionPhase = 'idle';
  status = '';
  error = false;
  running = false;
  run = 0;
  own = 0;                         // the host's own player (-1: a 52in1 server with no player of its own)
  private round = false;           // a 52in1 round: the hub seated everyone
  private readonly seats: (Seat | undefined)[] = [];
  private readonly waiting = new Map<Wire, number>();   // links that have not said hello, with a close time
  private readonly history = new SnapshotHistory();
  private readonly events = new HostEvents();
  private commands: Command[] = [];
  private pingsChanged = false;
  private lastLobby = 0;
  private tickAt = 0;
  private steps = 0;
  private steppedAt = -Infinity;
  private sentAt = -Infinity;
  private fan: Wire | null = null;              // every guest at once (the transport's fanout), when it has one
  private lastSent: Snapshot | null = null;     // the last snapshot the fanout took: the next one's base
  private fanNext = 1;                          // the next event the fanout sends
  private readonly transport: Transport;
  private readonly build: string;
  private readonly hooks: HostHooks;

  constructor(transport: Transport, build: string, hooks: HostHooks) {
    this.transport = transport;
    this.build = build;
    this.hooks = hooks;
  }

  open(name: string, code = newRoomCode()): void {
    this.code = code;
    this.seats[0] = newSeat(0, safeName(name), '');
    (this.seats[0] as Seat).ready = true;
    this.setPhase('connecting', LOBBY_TEXT.opening);
    this.listen(code);
  }

  // 52in1 (plan 4.7): the hub has seated the round. Seat i is player i under the name the hub gives, a standard new
  // contestant (plan D4); `own` is this copy's player (-1: a server with no player of its own). A guest takes its
  // seat by the link the hub says it speaks on; nobody else joins, and no join or leave notices show (52in1 shows
  // who leaves).
  openRound(names: readonly string[], own: number, code = newRoomCode()): void {
    this.round = true;
    this.own = own;
    this.code = code;
    this.seats.length = 0;
    names.slice(0, NET.maxPlayers).forEach((name, pid) => {
      const s = newSeat(pid, safeName(name), '');
      s.connected = pid === own;
      s.ready = true;
      s.batched = true;
      s.restart();
      this.seats[pid] = s;
    });
    this.setPhase('connecting', '');
    this.listen(code);
  }

  // Round: every guest has taken its seat (or left).
  seatedAll(): boolean { return this.round && this.guests().every(s => s.connected || s.forfeited); }

  // Round: the run, with every seat in seat order. A guest not here yet leaves play at the first step, and joins
  // when its hello arrives.
  startRound(launch: (players: RunPlayer[]) => void): boolean {
    if (!this.round || this.running) return false;
    launch(this.seats.flatMap(s => (s ? [s.player()] : [])));
    this.begin();
    for (const s of this.guests()) {
      if (!s.connected || !s.wire) { this.commands.push({c: 'leave', pid: s.pid}); continue; }
      s.restart();
      s.nextEvent = this.events.next;
      s.wire.send({t: 'start', run: this.run, pid: s.pid});
    }
    this.setPhase('running', '');
    this.broadcastLobby();
    this.tick();
    return true;
  }

  lobby(): LobbyView {
    return {role: 'host', phase: this.phase, code: this.code, myPid: this.own, running: this.running,
      seats: seatViews(this.seats, this.own), status: this.status, error: this.error, canStart: this.canStart()};
  }

  canStart(): boolean {
    const on = this.seated();
    return !this.round && this.phase === 'lobby' && !this.running && on.length >= 2 && on.every(s => s.ready);
  }

  // The host's own contestant (checked like a guest's). A round's contestants are the standard new one.
  setContestant(c: ShowContestant): void {
    const me = this.seats[this.own];
    if (!me || this.running || this.round) return;
    me.setContestant({name: c.player.name, perks: c.player.perks, build: c.player.build, cards: c.cards});
    this.broadcastLobby();
  }

  // Seats everyone in pid order (P1..Pn), calls launch with the run's players and the team's Challenge Cards (every
  // player's, each once), then starts sending.
  start(launch: (players: RunPlayer[], cards: CardId[]) => void): boolean {
    if (!this.canStart()) return false;
    const seated = this.seated();
    this.seats.length = 0;
    seated.forEach((s, i) => { s.pid = i; this.seats[i] = s; });
    launch(seated.map(s => s.player()), teamCards(seated));
    this.begin();
    for (const s of this.guests()) {
      s.restart();
      s.nextEvent = this.events.next;
      s.wire?.send({t: 'start', run: this.run, pid: s.pid});
    }
    this.setPhase('running', '');
    this.broadcastLobby();
    this.tick();
    return true;
  }

  // Everyone back to the lobby after a run (the host's Play Again).
  toLobby(): void {
    if (!this.running) return;
    this.running = false;
    for (const s of this.seats) {
      if (!s || s.connected) continue;
      s.wire?.close();                          // a guest still away rejoins the lobby when its link recovers
      this.seats[s.pid] = undefined;
    }
    for (const s of this.guests()) s.ready = false;
    this.history.clear();
    this.events.clear();
    this.lastSent = null;
    this.setPhase('lobby', LOBBY_TEXT.back);
    this.broadcastLobby();
  }

  // Before each step: every guest's frame for it, and their commands.
  inputs(world: World): {frames: Record<number, InputFrame>; commands: Command[]} {
    this.refreshMotion(world);
    const frames: Record<number, InputFrame> = {}, frozen = world.team.freeze > 0 && !world.team.ended;
    const moves: Command[] = [];
    for (const s of this.guests()) {
      if (!s.connected) continue;
      frames[s.pid] = s.inputs.take(STEP, frozen);
      if (s.inputs.moves.length) moves.push({c: 'moves', pid: s.pid, frames: s.inputs.moves});
    }
    return {frames, commands: [...moves, ...this.commands.splice(0)]};
  }

  afterStep(world: World, events: readonly SimEvent[]): void {
    this.refreshMotion(world);
    this.events.add(world.tick, events);
    const now = this.hooks.now();
    this.steppedAt = now;
    const every = this.fan ? NET.hubSnapSteps :
      this.guests().filter(s => s.connected).length > 2 ? NET.crowdSnapSteps : NET.snapSteps;
    if (++this.steps >= every) this.send(now);
  }

  // The 50 ms timer: timeouts, and the snapshot and events while the host takes no steps. In a round the hub says
  // who left, so a quiet guest only leaves play until its messages come back.
  tick(now = this.hooks.now()): void {
    for (const [w, until] of this.waiting) if (now > until) { this.waiting.delete(w); w.close(); }
    // After a stall of this page, messages that waited behind it arrive first: nobody counts as away yet.
    const steady = now - this.tickAt < 1000;
    this.tickAt = now;
    for (const s of this.guests()) {
      const quiet = s.wire ? now - s.wire.lastHeard : 0;
      if (quiet > NET.silenceMs && !this.round) this.disconnect(s, 'disconnected');
      else if (quiet > NET.awayMs && steady && this.running && s.connected) this.away(s);
    }
    this.standIn();
    if (this.pingsChanged && now - this.lastLobby > 2000) this.broadcastLobby();
    const idle = this.fan ? NET.hubIdleMs : 0;
    if (now - this.steppedAt > 2 * NET.wireMs && now - this.sentAt >= idle) this.send(now);
  }

  // A snapshot and the new events for every guest.
  private send(now: number): void {
    this.steps = 0;
    this.sentAt = now;
    const world = this.hooks.world(), watching = this.guests().some(s => s.connected && s.wire);
    if (!this.running || !world || !watching) { this.events.trim([]); return; }
    const header: SnapHeader = {run: this.run, mode: this.hooks.mode(), music: Math.max(0, this.hooks.music()),
      acks: this.guests().map(s => [s.pid, ...s.inputs.ack()])};
    if (this.fan) { this.broadcast(now, this.fan, world, header); return; }
    const snap = this.history.take(world);
    for (const s of this.guests()) {
      if (!s.connected || !s.wire) continue;
      const base = this.baseFor(s, now);
      if (!base) s.full = {seq: snap.seq, at: now};
      s.wire.send(snapMessage(snap, base, header), base ? 'fast' : 'reliable');
      s.nextEvent = this.events.sendTo(s.wire, this.run, s.nextEvent);
    }
    this.events.trim(this.guests().filter(s => s.connected).map(s => s.nextEvent));
  }

  // Over a fanout: one snapshot for every guest, a patch against the last one sent (each guest has it: the fanout is
  // reliable and in order), or the whole World while a guest has none (just seated, or still asking for one
  // FULL_RETRY_MS after the last); then the events since. While the channel is busy a patch is refused and its
  // events wait, and the next is a patch against the last one that went: fewer, fuller snapshots.
  private broadcast(now: number, fan: Wire, world: World, header: SnapHeader): void {
    const here = this.guests().filter(s => s.connected && s.wire);
    const whole = !this.lastSent || here.some(s => !s.full || (s.ack < 0 && now - s.full.at > FULL_RETRY_MS));
    const snap = this.history.take(world), base = whole ? undefined : this.lastSent ?? undefined;
    if (!fan.send(snapMessage(snap, base, header), whole ? 'reliable' : 'fast')) return;
    this.lastSent = snap;
    if (whole) for (const s of here) s.full = {seq: snap.seq, at: now};
    this.fanNext = this.events.sendTo(fan, this.run, this.fanNext);
    this.events.trim([this.fanNext]);
  }

  // A guest's input frames here, for diagnostics (the net lab): the motion epoch, the newest frame applied (-1: none
  // yet in this epoch) and how many frames wait.
  inputState(pid: number): {epoch: number; applied: number; queued: number} | null {
    const s = pid === this.own ? undefined : this.seats[pid];
    if (!s) return null;
    const [epoch, applied] = s.inputs.ack();
    return {epoch, applied, queued: s.inputs.queued};
  }

  // Tell every guest the show is over and close the room.
  close(): void {
    if (this.phase === 'closed') return;
    if (this.fan) this.fan.send({t: 'shutdown'}); else for (const s of this.guests()) s.wire?.send({t: 'shutdown'});
    const wires = this.guests().map(s => s.wire);
    this.running = false;
    this.setPhase('closed', '');
    setTimeout(() => { for (const w of wires) w?.close(); this.transport.close(); }, 200);
  }

  private listen(code: string): void {
    this.transport.host(code, {link: l => this.linked(l), status: s => this.transportStatus(s)});
    const fan = this.transport.fanout?.() ?? null;
    this.fan = fan ? new Wire(fan, () => this.hooks.now()) : null;
  }

  // A run starts: nothing sent of an earlier one counts.
  private begin(): void {
    this.run++;
    this.running = true;
    this.history.clear();
    this.events.clear();
    this.commands = [];
    this.steps = 0;
    this.lastSent = null;
    this.fanNext = this.events.next;
  }

  private baseFor(s: Seat, now: number): Snapshot | undefined {
    const acked = s.ack >= 0 ? this.history.get(s.ack) : undefined;
    const full = s.full && now - s.full.at < FULL_RETRY_MS ? this.history.get(s.full.seq) : undefined;
    return full && (!acked || full.seq > acked.seq) ? full : acked;
  }

  private refreshMotion(world: World): void {
    for (const s of this.guests()) {
      const p = world.players[s.pid];
      if (p) s.inputs.refresh(motionKey(world, p));
    }
  }

  private guests(): Seat[] { return this.seats.filter((s): s is Seat => !!s && s.pid !== this.own); }
  private seated(): Seat[] { return this.seats.filter((s): s is Seat => !!s && s.connected); }

  private setPhase(phase: SessionPhase, status: string, error = false): void {
    this.phase = phase;
    this.status = status;
    this.error = error;
    this.hooks.changed();
  }

  private transportStatus(s: TransportStatus): void {
    if (s.kind === 'ready') { if (this.phase === 'connecting') this.setPhase('lobby', LOBBY_TEXT.share); }
    else if (s.kind === 'offline') this.notice(lineRef('net.service', {text: s.text.slice(0, 80)}));
    else if (this.phase === 'connecting') this.setPhase('failed', s.text, true);
  }

  private linked(link: Link): void {
    if (this.phase === 'closed') { link.close(); return; }
    const w = new Wire(link, () => this.hooks.now(), NET.rateLimit, false);
    this.waiting.set(w, this.hooks.now() + NET.silenceMs);
    w.onmessage = m => this.message(w, m);
    link.onclose = () => {
      this.waiting.delete(w);
      const s = this.seats.find(seat => seat?.wire === w);
      if (s) this.disconnect(s, 'disconnected');
    };
  }

  private message(w: Wire, m: Msg): void {
    if (!FROM_GUEST.includes(m.t)) return;
    if (m.t === 'hello') { this.hello(w, m); return; }
    const s = this.seats.find(seat => seat?.wire === w);
    if (!s) return;
    if (!s.connected && this.running && m.t !== 'bye') this.back(s);
    switch (m.t) {
      case 'input':
        if (!this.running || m.run !== this.run) return;
        s.ack = m.ack < 0 ? -1 : Math.max(s.ack, m.ack);
        if (m.ack < 0 && !this.fan) s.full = null;   // a fanout sends the whole World again only after a while
        s.inputs.accept(m.epoch, m.first, m.frames.map(fromWire));
        return;
      case 'cmd': this.command(s, m); return;
      case 'contestant':
        if (!this.running && !this.round) { s.setContestant(m); s.ready = false; this.broadcastLobby(); }
        return;
      case 'ready': if (!this.running) { s.ready = m.ready; this.broadcastLobby(); } return;
      case 'ping': w.send({t: 'pong', at: m.at}); if (s.ping !== m.rtt) { s.ping = m.rtt; this.pingsChanged = true; }
        return;
      case 'bye': s.forfeited = !m.keep; this.disconnect(s, m.keep ? 'disconnected' : 'left'); return;
      default: return;
    }
  }

  private command(s: Seat, m: Msg<'cmd'>): void {
    if (!this.running || m.run !== this.run || m.seq <= s.cmdSeq) return;
    s.cmdSeq = m.seq;
    const c = guestCommand(m.cmd, s.pid);
    if (c && this.commands.length < 32) this.commands.push(c);
  }

  private reject(w: Wire, text: string): void {
    w.send({t: 'reject', text});
    this.waiting.set(w, this.hooks.now() + NET.rejectCloseMs);
  }

  private hello(w: Wire, m: Msg<'hello'>): void {
    if (this.round) { this.roundHello(w, m); return; }
    if (this.seats.some(s => s?.wire === w)) return;
    if (m.v !== this.build) { this.reject(w, LOBBY_TEXT.version); return; }
    if (!TOKEN_PATTERN.test(m.token)) { this.reject(w, LOBBY_TEXT.token); return; }
    let s = this.seats.find(seat => seat && seat.pid !== 0 && seat.token === m.token && !seat.forfeited);
    if (!s && this.running) { this.reject(w, LOBBY_TEXT.started); return; }
    const returning = !!s && this.running;
    if (!s) {
      const pid = [1, 2, 3].find(id => !this.seats[id]?.connected);
      if (pid === undefined) { this.reject(w, LOBBY_TEXT.full); return; }
      s = newSeat(pid, safeName(m.name), m.token);
      this.seats[pid] = s;
    }
    this.waiting.delete(w);
    // The newest tab with this seat's token plays it (a reload, before the old link is known to be gone). An old
    // link that still works hears why, so two tabs of one seat never take it from each other in turn.
    if (s.wire && s.wire !== w) this.reject(s.wire, LOBBY_TEXT.moved);
    s.wire = w;
    s.connected = true;
    w.send({t: 'welcome', v: this.build, pid: s.pid, code: this.code, running: this.running});
    if (this.running) {
      s.restart();
      s.nextEvent = this.events.next;
      this.commands.push({c: 'join', pid: s.pid, name: s.name});
      w.send({t: 'start', run: this.run, pid: s.pid});
    }
    this.broadcastLobby();
    this.notice(lineRef(returning ? 'net.back' : 'net.joined', {player: s.name}));
  }

  // Round: the hub says who speaks on each link, so the seat is the link's. A hello again on the same link is a guest
  // that lost the host for a while: it is welcomed (and started) again.
  private roundHello(w: Wire, m: Msg<'hello'>): void {
    const s = this.seats[Number(w.link.remote)];
    if (m.v !== this.build) { this.reject(w, LOBBY_TEXT.version); return; }
    if (!s || s.pid === this.own || s.forfeited) { this.reject(w, LOBBY_TEXT.full); return; }
    this.waiting.delete(w);
    s.wire = w;
    s.connected = true;
    w.send({t: 'welcome', v: this.build, pid: s.pid, code: this.code, running: this.running});
    if (this.running) {
      s.restart();
      s.nextEvent = this.events.next;
      this.commands.push({c: 'join', pid: s.pid, name: s.name});
      w.send({t: 'start', run: this.run, pid: s.pid});
    }
    this.broadcastLobby();
  }

  private disconnect(s: Seat, how: 'left' | 'disconnected'): void {
    if (!s.connected && !s.wire) return;
    const away = !s.connected && this.running;     // already out of play: only the link is closing now
    s.wire?.close();
    s.wire = null;
    s.connected = false;
    if (this.round && !this.running) s.forfeited = true;   // a round's seats stay: player i is always seat i
    else if (!this.running) this.seats[s.pid] = undefined;
    else if (!away) this.commands.push({c: 'leave', pid: s.pid});
    this.broadcastLobby();
    if (!away || how === 'left') this.notice(lineRef(how === 'left' ? 'net.left' : 'net.disconnected',
      {player: s.name}));
  }

  // A guest gone quiet mid-run leaves play at once (so its player is not a sitting target for enemies), keeping
  // its link and seat; the first message from it again brings it back. Not the team's last player standing,
  // though: taking them out would end the show (team out) over a hiccup, so they stand still until the silence limit.
  private away(s: Seat): void {
    const w = this.hooks.world();
    if (w && !this.standingInPlay(w, s.pid)) return;
    s.connected = false;
    this.commands.push({c: 'leave', pid: s.pid});
    this.broadcastLobby();
    this.notice(lineRef('net.lost', {player: s.name}));
  }

  // Someone in play other than `pid` still has HP. Seats, not the World: a guest taken out of play this tick
  // still counts as connected in the World until the next step (two guests going quiet together).
  private standingInPlay(w: World, pid: number): boolean {
    return w.players.some(p => p.pid !== pid && p.hp > 0 && !!this.seats[p.pid]?.connected);
  }

  // The rest of the team went down while a guest still standing was away: that guest stands in again (still, as at the
  // silence limit), so the show does not end over a hiccup. Its messages, or the silence limit, decide the rest.
  private standIn(): void {
    const w = this.hooks.world();
    if (!this.running || !w || w.team.ended || this.standingInPlay(w, -1)) return;
    const s = this.guests().find(g => !g.connected && g.wire && (w.players[g.pid]?.hp ?? 0) > 0);
    if (s) this.rejoin(s);
  }

  private back(s: Seat): void {
    this.rejoin(s);
    this.notice(lineRef('net.back', {player: s.name}));
  }

  private rejoin(s: Seat): void {
    s.connected = true;
    s.restart();
    s.nextEvent = this.events.next;
    this.commands.push({c: 'join', pid: s.pid, name: s.name});
    this.broadcastLobby();
  }

  // Shown on the host now and sent to guests with the run's events, so every screen shows the same notices.
  // A round shows none: the hub shows who leaves, and its seats never change.
  private notice(text: LineRef): void {
    if (this.round) return;
    this.hooks.notice(text);
    const world = this.hooks.world();
    if (this.running && world) this.events.add(world.tick, [{k: 'notice', text}]);
  }

  private broadcastLobby(): void {
    this.pingsChanged = false;
    this.lastLobby = this.hooks.now();
    const m = lobbyMessage(this.seats, this.running);
    if (this.fan) this.fan.send(m); else for (const s of this.guests()) s.wire?.send(m);
    this.hooks.changed();
  }
}
