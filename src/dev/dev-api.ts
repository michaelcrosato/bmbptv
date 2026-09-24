// The Dev Mode contract, loaded on demand (a dynamic import in app/dev-link.ts) so Dev Mode stays out of the main
// bundle. Dev Mode changes the game only through its DevHost: new runs, recorded commands, stepping and speed.
import type {Store} from '../persistence/persistence-api.ts';
import type {Command, RoomRegistry, RunConfig, Session, World} from '../sim/sim-api.ts';
import type {TuningDecl, TuningTable} from '../tuning/tuning-api.ts';
import type {AppMode, ScreenId} from '../ui/ui-api.ts';

export {createDevMode} from './dev-mode.ts';

export interface DevHost {
  readonly doc: Document;
  readonly win: Window;
  readonly decls: readonly TuningDecl[];
  readonly rooms: RoomRegistry;
  readonly store: Store;
  world(): World | null;
  mode(): AppMode;
  setMode(mode: AppMode): void;
  screen(): ScreenId | null;                     // the open menu screen, put aside while the panel is open
  showScreen(id: ScreenId | null): void;
  solo(): boolean;                               // local, not online
  tuning(): TuningTable;                         // the running table
  startRun(config: RunConfig, tuning: TuningTable, commands: readonly Command[]): void; // commands: first step
  makeTest(): boolean;                           // the current run becomes a test (the session marks it)
  command(c: Command): void;                     // for the next step
  advance(steps: number): string[];              // step now, in any mode; returns the steps' notices
  toTitle(): void;
  stopVoice(): void;                             // the host's lines stop while the panel or a pause holds the game
  openEditor(): void;                            // the room editor (it returns to the mode it was opened from)
  clearEffects(): void;
  canvas(): HTMLCanvasElement;
  toScreen(x: number, y: number): {x: number; y: number}; // world point to canvas CSS pixels
  viewScale(): number;
  perf(): {fps: number; stepMs: number};
  session(): Session | null;
}

export interface DevMode {
  toggle(): void;                                // F8
  stepKey(): boolean;                            // F9: pause and inspect, or resume; false when no test runs
  diagnosticsKey(): boolean;                     // ` F6 F7 F10
  speed(): number;
  paused(): boolean;                             // frame stepping holds the loop
  damageNumbers(): boolean;
  restartCommands(config: RunConfig): Command[];  // a test started again from a menu: its first step's commands
  frame(dt: number): void;
  dispose(): void;
}
