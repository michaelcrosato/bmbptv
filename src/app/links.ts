// The seams where co-op, Dev Mode and the room editor join the app. Each is implemented in its own link file
// (coop-link.ts, dev-link.ts, editor-link.ts), owned by that feature, so the frame loop in game-app.ts stays stable.
import type {InputFrame} from '../core/core-api.ts';
import type {HubChannel, HubSeat} from '../net/net-api.ts';
import type {Command, RunConfig, RunPlayer, Session, SimEvent, World} from '../sim/sim-api.ts';

export type CoopRole = 'solo' | 'host' | 'guest';

export interface CoopLink {
  role(): CoopRole;
  // Host, before each step: every remote player's input frames for this step (the host may catch up) and commands.
  hostInputs(): {frames: Record<number, InputFrame>; commands: Command[]};
  // Host, after each step: forward the step's events to guests.
  hostAfterStep(world: World, events: readonly SimEvent[]): void;
  // Guest, once per step: send the local frame, predict, and return the World to draw plus the events to play.
  guestStep(frame: InputFrame): {world: World | null; events: SimEvent[]};
  frame(dt: number, now: number): void;    // once per frame: timers, snapshots, connection upkeep
  canPause(): boolean;                      // only the host pauses the team
  close(): void;
  // Host after a co-op run (results' Play Again, pause's Restart): bring the team back to the lobby; a guest (whose
  // only restart is the crash screen's) goes back to the live game. False in solo, so the caller does its solo thing.
  toLobby?(): boolean;
  // A 52in1 round's shared world (links/shared-round.ts), over the hub's channel, with no lobby, menus or waiting
  // screens. The host's copy seats every player (names by seat; own: its player, -1 for a server with no player of
  // its own) and runs the world once startRound launches it; a guest's copy joins the host's.
  hostRound(channel: HubChannel, seat: HubSeat, names: readonly string[], own: number): void;
  joinRound(channel: HubChannel, seat: HubSeat, name: string): void;
  seatedAll(): boolean;                     // host: every guest has taken its seat (or left)
  startRound(launch: (players: RunPlayer[]) => void): boolean;
  seatColors(colors: readonly string[] | null): void;   // each seat's colour, on the players and the team strip
  stopRound(): void;                        // the round is over: nothing more goes out, and the picture stays
}

export interface DevLink {
  active(): boolean;
  speed(): number;                          // simulation speed multiplier (Dev Mode)
  paused(): boolean;                        // frame stepping: the loop does not step while paused
  handle(action: 'dev' | 'devStep' | 'diagnostics'): boolean;
  frame(dt: number): void;
  close(): void;
  // Session recording (Dev Mode's "save session", bug reports): a run began, a step ran (ms: its duration).
  runStarted?(config: RunConfig, seed: number): void;
  afterStep?(world: World, frames: readonly InputFrame[], commands: readonly Command[], events: readonly SimEvent[],
    ms: number): void;
  session?(): Session | null;               // the current run's recording so far
  recording?(): boolean;                    // this run is being recorded (every local run but the title's demo)
  damageNumbers?(): boolean;                // Dev Mode's floating damage numbers switch (tests only)
}

export interface EditorLink {
  open(): void;
  active(): boolean;
  close(): void;
  testing?(): boolean;                      // a room test from the editor is running
  frame?(dt: number): void;                 // once per frame: the room test's bar and spawn log
}
