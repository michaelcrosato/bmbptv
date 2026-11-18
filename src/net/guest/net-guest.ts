// A guest's side of a co-op session: it finds the host, takes a seat (the same one again after a reload, with the
// tab's token), follows the lobby, and during a run checks and applies each snapshot, predicts its own player,
// sends its frames and commands, and hands the app a World to draw with the events to play on the same timeline.
import {lineRef, type InputFrame, type LineRef} from '../../core/core-api.ts';
import type {Command, SimEvent, World} from '../../sim/sim-api.ts';
import {NET} from '../protocol/net-limits.ts';
import {toWire, type Msg} from '../protocol/net-messages.ts';
import {Wire} from '../protocol/wire.ts';
import type {GuestHooks, GuestScreen, Link, LobbyView, SeatView, SessionPhase, Transport, TransportStatus}
  from '../net-types.ts';
import {LOBBY_TEXT, seatedText, type RejectReason} from '../session/lobby-view.ts';
import type {ShowContestant} from '../session/session-types.ts';
import {GuestFeed} from './guest-feed.ts';

const REJECT_LINES: Readonly<Record<RejectReason, string>> = {version: 'net.reason.version', token: 'net.reason.token',
  started: 'net.reason.started', full: 'net.reason.full', moved: 'net.reason.moved'};


const MAX_RETRIES_IN_LOBBY = 3;

export class NetGuest {
  readonly role = 'guest';
  code = '';
  phase: SessionPhase = 'idle';
  status = '';
  error = false;
  pid = -1;
  run = 0;
  running = false;
  rtt = -1;
  readonly feed: GuestFeed;
  private wire: Wire | null = null;
  private name = '';
  private token = '';
  private contestant: Msg<'contestant'> | null = null;
  private ready = false;
  private seats: SeatView[] = [];
  private over: 'left' | 'shutdown' | 'rejected' | '' = '';
  private reason: LineRef | null = null;   // why the host or the connection turned this player away
  private retries = 0;
  private retryAt = 0;
  private pingAt = 0;
  private sentAt = 0;
  private cmdSeq = 0;
  private startedAt = 0;
  private readonly transport: Transport;
  private readonly build: string;
  private readonly hooks: GuestHooks;

  constructor(transport: Transport, build: string, hooks: GuestHooks) {
    this.transport = transport;
    this.build = build;
    this.hooks = hooks;
    this.feed = new GuestFeed(() => hooks.ctx());
  }

  join(code: string, name: string, token: string): void {
    this.code = code; this.name = name; this.token = token;
    this.setPhase('connecting', LOBBY_TEXT.finding);
    this.connect();
  }

  lobby(): LobbyView {
    const seats = this.seats.map(s => ({...s, host: s.pid === 0, you: s.pid === this.pid}));
    return {role: 'guest', phase: this.phase, code: this.code, myPid: this.pid, running: this.running, seats,
      status: this.status, error: this.error, canStart: false};
  }

  // This player's contestant for the host (a change cancels Ready, as the host does too).
  setContestant(c: ShowContestant): void {
    const b = c.player.build;
    this.contestant = {t: 'contestant', name: c.player.name, perks: [...c.player.perks], cards: [...c.cards],
      build: b ? {levels: b.levels, tiers: b.tiers, sliders: b.sliders, solo: b.solo, guns: [...b.guns]} :
        {levels: {}, tiers: {}, sliders: {}, solo: {}, guns: []}};
    this.ready = false;
    this.wire?.send(this.contestant);
  }
  setReady(ready: boolean): void { this.ready = ready; this.wire?.send({t: 'ready', ready}); }

  // A command for the host's next step (a gift pick, claiming a life, a class choice).
  command(cmd: Command): void {
    if (this.running && this.wire) this.wire.send({t: 'cmd', run: this.run, seq: ++this.cmdSeq, cmd});
  }

  // One step: keep and send this step's frame, move the prediction, and return what to draw and play.
  step(frame: InputFrame): {world: World | null; events: SimEvent[]} {
    if (!this.running) return {world: null, events: []};
    const out = this.feed.step(this.pid, frame);
    this.sendInput(this.hooks.now());
    return out;
  }

  screen(now: number): GuestScreen {
    if (this.over === 'shutdown') {
      return {kind: 'wait', title: lineRef('net.wait.left_title'), text: lineRef('net.wait.left'), rejoin: false};
    }
    if (!this.running) return {kind: 'lobby'};
    if (this.over === 'rejected') {
      return {kind: 'wait', title: lineRef('net.wait.lost_title'), text: this.reason ?? lineRef('net.reason.other'),
        rejoin: false};
    }
    if (this.phase === 'lost') {
      const text = this.reason ? lineRef('net.wait.retry', {reason: this.reason}) : lineRef('net.wait.lost');
      return {kind: 'wait', title: lineRef('net.wait.lost_title'), text, rejoin: true};
    }
    const heard = this.feed.latest ? this.feed.arrivedAt : this.startedAt;
    if (now - heard > NET.waitMs) {
      return {kind: 'wait', title: lineRef('net.wait.stale_title'), text: lineRef('net.wait.stale'), rejoin: false};
    }
    if (this.feed.mode === 'paused') {
      return {kind: 'wait', title: lineRef('net.wait.paused_title'), text: lineRef('net.wait.paused'), rejoin: false};
    }
    return {kind: this.feed.mode === 'ended' ? 'ended' : 'play'};
  }

  // The 50 ms timer: pings, a steady input message (it carries the snapshot confirmation), silence, retries.
  tick(now = this.hooks.now()): void {
    const w = this.wire;
    if (w && this.pid >= 0) {
      if (now - w.lastHeard > NET.silenceMs) { this.lost(); return; }
      if (now - this.pingAt >= NET.pingMs) { this.pingAt = now; w.send({t: 'ping', at: now, rtt: this.rtt}); }
      if (this.running && now - this.sentAt >= NET.wireMs) this.sendInput(now);
    }
    if (this.phase === 'lost' && !this.wire && now >= this.retryAt) this.connect();
  }

  // Try again at once (the waiting screen's Rejoin button).
  rejoin(): void { if (this.phase === 'lost' && !this.wire) this.connect(); }

  // Leave for good: the host frees the seat.
  leave(): void {
    this.wire?.send({t: 'bye', keep: false});
    this.over = 'left';
    this.close(false);
  }

  // Stop (the page is closing): the host marks the player away at once and keeps the seat for this tab's reload.
  close(keep = true): void {
    if (keep && this.pid >= 0) this.wire?.send({t: 'bye', keep: true});
    const w = this.wire;
    this.wire = null;
    this.running = false;
    if (this.phase !== 'closed') this.setPhase('closed', this.status, this.error);
    setTimeout(() => { w?.close(); this.transport.close(); }, 100);
  }

  private setPhase(phase: SessionPhase, status: string, error = false): void {
    this.phase = phase;
    this.status = status;
    this.error = error;
    this.hooks.changed();
  }

  private connect(): void {
    this.retryAt = Infinity;       // one attempt at a time: a link or a status ends it
    this.transport.join(this.code, {link: l => this.linked(l), status: s => this.transportStatus(s)});
  }

  private linked(link: Link): void {
    if (this.phase === 'closed' || this.wire) { link.close(); return; }
    const w = new Wire(link, () => this.hooks.now());
    this.wire = w;
    w.onmessage = m => this.message(m);
    link.onclose = () => { if (this.wire === w) this.lost(); };
    w.send({t: 'hello', v: this.build, name: this.name, token: this.token});
    if (this.phase === 'connecting') this.setPhase('connecting', LOBBY_TEXT.waitingAccept);
  }

  private transportStatus(s: TransportStatus): void {
    if (s.kind === 'ready' || this.phase === 'closed') return;
    if (s.kind === 'offline') { if (this.phase !== 'lost') this.status = s.text; this.hooks.changed(); return; }
    this.reason = lineRef('net.service', {text: s.text});
    if (this.phase === 'connecting') this.setPhase('failed', s.text, true);
    else if (this.phase === 'lost') this.retryLater();
  }

  // The link dropped: retry (in a run until the player leaves; in the lobby a few times).
  private lost(): void {
    this.wire?.close();
    this.wire = null;
    if (this.over || this.phase === 'closed') return;
    if (!this.running && this.phase === 'connecting') { this.setPhase('failed', LOBBY_TEXT.lost, true); return; }
    this.reason = null;
    this.setPhase('lost', LOBBY_TEXT.retrying, true);
    this.retries = 0;
    this.retryLater();
  }

  private retryLater(): void {
    if (!this.running && this.retries >= MAX_RETRIES_IN_LOBBY) {
      this.seats = [];
      this.pid = -1;
      this.setPhase('failed', LOBBY_TEXT.lost, true);
      return;
    }
    this.retryAt = this.hooks.now() + Math.min(10000, 2000 * 2 ** Math.min(this.retries++, 3));
    this.hooks.changed();
  }

  private message(m: Msg): void {
    switch (m.t) {
      case 'welcome': this.welcome(m); return;
      case 'reject': this.rejected(m.text); return;
      case 'lobby': this.roster(m); return;
      case 'start': this.start(m.run, m.pid); return;
      case 'snap': if (this.running && m.run === this.run) this.feed.apply(m, this.pid, this.hooks.now()); return;
      case 'events': if (this.running && m.run === this.run) this.feed.events(m.from, m.list); return;
      case 'pong': this.rtt = Math.round(Math.min(60000, Math.max(0, this.hooks.now() - m.at))); return;
      case 'shutdown':
        this.over = 'shutdown';
        this.setPhase('closed', LOBBY_TEXT.hostLeft, true);
        this.close(false);
        return;
      default: return;
    }
  }

  private welcome(m: Msg<'welcome'>): void {
    if (m.v !== this.build) return;
    this.pid = m.pid;
    this.retries = 0;
    this.reason = null;
    this.setPhase(this.running ? 'running' : 'lobby', seatedText(m.pid));
    if (!m.running) {
      if (this.contestant) this.wire?.send(this.contestant);
      if (this.ready) this.wire?.send({t: 'ready', ready: true});
    }
  }

  // The host sends why by name (lobby-view.ts, RejectReason): the guest shows it in its own player's language.
  private rejected(text: string): void {
    this.over = 'rejected';
    const known = Object.hasOwn(REJECT_LINES, text) ? text as RejectReason : null;
    this.reason = lineRef(known ? REJECT_LINES[known] : 'net.reason.other');
    const w = this.wire;
    this.wire = null;
    w?.close();
    this.setPhase('failed', known ? LOBBY_TEXT[known] : text, true);
  }

  private roster(m: Msg<'lobby'>): void {
    this.seats = m.players.map(p => ({...p, host: p.pid === 0, you: p.pid === this.pid}));
    const mine = this.seats.find(s => s.pid === this.pid);
    if (mine) this.ready = mine.ready;
    if (!m.running && this.running) {
      this.running = false;
      this.feed.reset();
      this.setPhase('lobby', LOBBY_TEXT.back);
      this.hooks.toLobby();
    }
    this.hooks.changed();
  }

  private start(run: number, pid: number): void {
    const fresh = run !== this.run;
    this.run = run;
    this.pid = pid;
    this.running = true;
    this.cmdSeq = 0;
    this.startedAt = this.hooks.now();
    this.feed.reset();
    this.setPhase('running', '');
    this.hooks.started(pid, fresh);
  }

  private sendInput(now: number): void {
    if (!this.wire || !this.running) return;
    const out = this.feed.outbox();
    this.wire.send({t: 'input', run: this.run, ack: this.feed.ack, epoch: out.epoch, first: out.first,
      frames: out.frames.map(toWire)});
    this.sentAt = now;
  }
}
