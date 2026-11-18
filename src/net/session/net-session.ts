// One co-op session: hosting or joining over the transport the app hands it, the contestant and ready choices,
// starting, leaving, and the 50 ms network timer. It keeps a note of its own for problems found before any
// connection exists.
import type {CardId, RunPlayer} from '../../sim/sim-api.ts';
import {NetGuest} from '../guest/net-guest.ts';
import {NetHost} from '../host/net-host.ts';
import type {LobbyView, Transport} from '../net-types.ts';
import {NET} from '../protocol/net-limits.ts';
import {LOBBY_TEXT} from './lobby-view.ts';
import {cleanRoomCode, safeName} from './session-ids.ts';
import type {GuestScreen, SessionHooks, SessionState, ShowContestant} from './session-types.ts';

const now = () => performance.now();
const NOTE_MS = 6000;
const ROUND_CODE = '52IN1';      // a round has no room code: the hub routes every message

export class NetSession {
  host: NetHost | null = null;
  guest: NetGuest | null = null;
  contestant: ShowContestant | null = null;
  // A line of the lobby's own (a copied code, a join notice, a bad code). It shows until the session's status
  // changes; one that is not an error also fades after a few seconds.
  private note: {text: string; error: boolean; over: string; until: number} | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private seekAt = 0;
  private readonly build: string;
  private readonly hooks: SessionHooks;

  constructor(build: string, hooks: SessionHooks) { this.build = build; this.hooks = hooks; }

  role(): 'solo' | 'host' | 'guest' { return this.host?.running ? 'host' : this.guest?.running ? 'guest' : 'solo'; }
  // A guest's screen during a run (null in the lobby or when hosting).
  screen(t = now()): GuestScreen | null {
    const s = this.guest?.screen(t);
    return s && s.kind !== 'lobby' ? s : null;
  }
  say(text: string, error = false): void {
    const over = (this.host?.lobby() ?? this.guest?.lobby())?.status ?? '';
    this.note = {text, error, over, until: error ? Infinity : now() + NOTE_MS};
  }

  // A guest in play whose music drifted from the host's: where to seek it (at most every 2 s), else null.
  musicSeek(t: number, current: number): number | null {
    const host = this.guest?.feed.hostMusic(t) ?? null;
    if (host === null || t < this.seekAt || Math.abs(current - host) <= NET.musicDrift) return null;
    this.seekAt = t + 2000;
    return host;
  }

  // The room code to the clipboard, or how to copy it by hand.
  copyCode(clip: Clipboard | undefined): void {
    const code = this.state().code, manual = () => this.say(`Room code: ${code}. Select and copy the code.`);
    if (!code) return;
    if (!clip) { manual(); return; }
    clip.writeText(code).then(() => this.say('Room code copied. Send it to your friends.'), manual);
  }

  hostShow(name: string, transport: Transport): void {
    this.host = this.newHost(transport);
    this.host.open(safeName(name));
    if (this.contestant) this.host.setContestant(this.contestant);
  }

  joinShow(rawCode: string, name: string, transport: Transport): void {
    const code = cleanRoomCode(rawCode);
    if (code.length !== NET.codeLength) { this.say(LOBBY_TEXT.badCode, true); return; }
    this.guest = this.newGuest(transport);
    if (this.contestant) this.guest.setContestant(this.contestant);
    this.guest.join(code, safeName(name), this.hooks.seatToken(code));
  }

  // 52in1 (plan 4.7): a round's shared world over the hub's channel. The host's copy seats everyone the hub dealt
  // (their names by seat; own: this copy's player, -1 for a server with no player) and starts the run with
  // startRound; a guest's copy joins it, and the hub says which player it is.
  hostRound(transport: Transport, names: readonly string[], own: number): void {
    this.host = this.newHost(transport);
    this.host.openRound(names, own);
  }
  seatedAll(): boolean { return this.host?.seatedAll() ?? false; }
  startRound(launch: (players: RunPlayer[]) => void): boolean { return this.host?.startRound(launch) ?? false; }
  joinRound(transport: Transport, name: string): void {
    this.guest = this.newGuest(transport);
    this.guest.join(ROUND_CODE, safeName(name), this.hooks.seatToken(ROUND_CODE));
  }

  private newHost(transport: Transport): NetHost {
    const t = this.begin(transport), h = this.hooks;
    return new NetHost(t, this.build, {now, world: h.world, mode: h.mode, music: h.music, changed: () => undefined,
      notice: text => { if (this.host?.running) h.notice({k: 'notice', text}); else this.say(h.words(text)); }});
  }

  private newGuest(transport: Transport): NetGuest {
    const t = this.begin(transport), h = this.hooks;
    return new NetGuest(t, this.build, {now, ctx: h.ctx, changed: () => undefined, started: h.started,
      toLobby: h.toLobby});
  }

  // This player's contestant (the host's own seat, or sent to the host by a guest).
  setContestant(c: ShowContestant | null): void {
    this.contestant = c;
    if (c) { this.host?.setContestant(c); this.guest?.setContestant(c); }
  }
  setReady(ready: boolean): void { this.guest?.setReady(ready); }
  start(launch: (players: RunPlayer[], cards: CardId[]) => void): boolean { return this.host?.start(launch) ?? false; }

  // Leave the session. goodbye: the guest gives up its seat (a closing page keeps it for the reload).
  end(goodbye: boolean): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.host?.close();
    if (goodbye) this.guest?.leave(); else this.guest?.close();
    this.host = this.guest = null;
  }

  state(): SessionState {
    const view: LobbyView | null = this.host?.lobby() ?? this.guest?.lobby() ?? null;
    const me = view?.seats.find(s => s.you), phase = view?.phase ?? 'idle';
    const n = this.note, note = n && (!view || phase === 'failed' || phase === 'lobby') && now() < n.until &&
      (!view || view.status === n.over) ? n : null;
    return {role: view?.role ?? 'none', phase, code: view?.code ?? '', seats: view?.seats ?? [],
      status: note?.text ?? view?.status ?? '', error: note ? note.error : view?.error ?? false,
      canStart: view?.canStart ?? false, ready: me?.ready ?? false};
  }

  private begin(transport: Transport): Transport {
    this.end(true);
    this.note = null;
    this.timer = setInterval(() => { const t = now(); this.host?.tick(t); this.guest?.tick(t); }, NET.wireMs);
    return transport;
  }
}
