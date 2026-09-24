// The session shapes the app sees: what a session asks of the game, and what the lobby and a guest's screen show.
import type {CardId, PerkId, RunPlayer, SimEvent, StepContext, World} from '../../sim/sim-api.ts';

// What a guest's screen should be: the lobby, the game, the results, or the waiting screen with its text.
export type GuestScreen =
  | {kind: 'lobby'} | {kind: 'play'} | {kind: 'ended'}
  | {kind: 'wait'; title: string; text: string; rejoin: boolean};

// A player's contestant for the show: name, equipped perks and upgrades (the player), and the Challenge Cards
// picked (they change the show for the whole team).
export interface ShowContestant { player: RunPlayer; cards: CardId[] }

export interface SeatView {
  pid: number; name: string; ready: boolean; connected: boolean;
  perks: PerkId[];               // the contestant's equipped perks
  cards: string[];               // the contestant's Challenge Cards (ids)
  ping: number;                  // round trip in ms as the guest measured it, -1 unknown (the host's own seat)
  host: boolean; you: boolean;
}

// connecting: opening the room or finding the host. lobby: seated. running: a run is on. lost: the link dropped
// (retrying). failed: this attempt ended (status says why). closed: the session is over.
export type SessionPhase = 'idle' | 'connecting' | 'lobby' | 'running' | 'lost' | 'failed' | 'closed';

// The lobby's advanced connection settings.
export interface NetSettings {
  signal: string;      // signaling server address; empty: the default public service; "local:" links tabs
  relay: boolean;      // send game traffic through a private signaling server
  turn: string; turnUser: string; turnPass: string;
  turnOnly: boolean;   // all traffic through the TURN relay
}

export interface SessionHooks {
  world(): World | null;
  mode(): 'play' | 'paused' | 'ended';        // the host's game, as guests should see it
  music(): number;
  ctx(): StepContext;
  notice(event: SimEvent): void;               // host, during a run: show a team notice
  started(pid: number, fresh: boolean): void;  // guest: a run started, or this guest rejoined one
  toLobby(): void;                             // guest: the host brought the team back to the lobby
  seatToken(code: string): string;             // this tab's token for a room (the same seat after a reload)
  pageProtocol(): string;                      // 'https:' needs a secure signaling server
}

export interface SessionState {
  role: 'none' | 'host' | 'guest'; phase: SessionPhase; code: string; seats: SeatView[]; status: string;
  error: boolean; canStart: boolean; ready: boolean;
}
