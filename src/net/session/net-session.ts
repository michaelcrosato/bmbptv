// One co-op session as the lobby sees it: hosting or joining with the connection settings, the contestant and ready
// choices, starting, leaving, and the 50 ms network timer. It picks the transport (WebRTC, the private relay, or
// two tabs for "local:") and keeps a note of its own for problems found before any connection exists.
import type {CardId, RunPlayer} from '../../sim/sim-api.ts';
import {NetGuest} from '../guest/net-guest.ts';
import {NetHost} from '../host/net-host.ts';
import type {LobbyView, Transport} from '../net-types.ts';
import {NET} from '../protocol/net-limits.ts';
import {readOptions} from '../transport/net-options.ts';
import {PeerTransport} from '../transport/peer-transport.ts';
import {tabTransport} from '../transport/tab-channel.ts';
import {LOBBY_TEXT} from './lobby-view.ts';
import {cleanRoomCode, safeName} from './session-ids.ts';
import type {GuestScreen, NetSettings, SessionHooks, SessionState, ShowContestant} from './session-types.ts';

const now = () => performance.now();
const NOTE_MS = 6000;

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

  hostShow(name: string, settings: NetSettings): void {
    const t = this.begin(settings);
    if (!t) return;
    const h = this.hooks;
    this.host = new NetHost(t, this.build, {now, world: h.world, mode: h.mode, music: h.music,
      changed: () => undefined,
      notice: text => { if (this.host?.running) h.notice({k: 'notice', text}); else this.say(text); }});
    this.host.open(safeName(name));
    if (this.contestant) this.host.setContestant(this.contestant);
  }

  joinShow(rawCode: string, name: string, settings: NetSettings): void {
    const code = cleanRoomCode(rawCode);
    if (code.length !== NET.codeLength) { this.say(LOBBY_TEXT.badCode, true); return; }
    const t = this.begin(settings);
    if (!t) return;
    const h = this.hooks;
    this.guest = new NetGuest(t, this.build, {now, ctx: h.ctx, changed: () => undefined, started: h.started,
      toLobby: h.toLobby});
    if (this.contestant) this.guest.setContestant(this.contestant);
    this.guest.join(code, safeName(name), h.seatToken(code));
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

  private begin(settings: NetSettings): Transport | null {
    this.end(true);
    const got = readOptions(settings, this.hooks.pageProtocol(), typeof RTCPeerConnection !== 'undefined');
    if (!got.ok) { this.say(got.error, true); return null; }
    this.note = null;
    this.timer = setInterval(() => { const t = now(); this.host?.tick(t); this.guest?.tick(t); }, NET.wireMs);
    return got.options.kind === 'tabs' ? tabTransport() : new PeerTransport(got.options);
  }
}
