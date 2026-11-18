// The shapes net/ shares with the app: what a session asks of the game (hooks), what the lobby shows, and the
// transport contract every carrier implements (52in1's session channel, the in-process loopback).
import type {LineRef} from '../core/core-api.ts';
import type {StepContext, World} from '../sim/sim-api.ts';
import type {SeatView, SessionPhase} from './session/session-types.ts';

export type {GuestScreen, SeatView, SessionPhase} from './session/session-types.ts';

export interface HostHooks {
  now(): number;
  world(): World | null;
  mode(): 'play' | 'paused' | 'ended';
  music(): number;               // seconds into the host's music track
  changed(): void;               // the lobby view changed
  notice(text: LineRef): void;   // a team notice to show on the host's screen too (a line)
}

export interface GuestHooks {
  now(): number;
  ctx(): StepContext;            // tuning and rooms, for prediction
  changed(): void;
  started(pid: number, fresh: boolean): void; // a run started (fresh) or this guest rejoined it
  toLobby(): void;               // the host brought the team back to the lobby
}

export interface LobbyView {
  role: 'host' | 'guest';
  phase: SessionPhase;
  code: string;
  myPid: number;                 // -1 until seated
  running: boolean;
  seats: SeatView[];             // connected players, by pid
  status: string;
  error: boolean;
  canStart: boolean;             // host: at least two players and everyone ready
}

// reliable: ordered and never lost. fast: may be lost or reordered (snapshots and inputs, which repair themselves).
export type Channel = 'reliable' | 'fast';

export interface Link {
  readonly remote: string;                        // the peer's id on this transport
  readonly closed: boolean;
  send(channel: Channel, text: string): boolean;  // false: dropped (closed, or too much already buffered)
  close(): void;                                  // quietly: onclose is not called
  onmessage: ((text: string) => void) | null;
  onclose: (() => void) | null;                   // the peer or the network closed it
}

export type TransportStatus =
  | {kind: 'ready'}                               // host: the room is open
  | {kind: 'error'; text: string}                 // this attempt failed; text says why, for the player
  | {kind: 'offline'; text: string}               // the service dropped; open links may continue
  | {kind: 'expired'; text: string};              // guest: no such room

export interface TransportEvents {
  link(link: Link): void;                         // host: a guest connected; guest: connected to the host
  status(s: TransportStatus): void;
}

export interface Transport {
  readonly name: string;
  host(code: string, on: TransportEvents): void;  // open a room and accept guests
  join(code: string, on: TransportEvents): void;  // connect to the room's host (once; call again to retry)
  close(): void;                                  // close every link and the service connection
  // Host: one link to every guest at once, reliable and in order (52in1's session channel), or null. With one, the
  // host sends each snapshot once, a patch against the one before, with the events; a 'fast' send it refuses while
  // too much waits, and that snapshot is skipped (the next is a patch against the last one sent).
  fanout?(): Link | null;
}

