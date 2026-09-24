// The UI contract: screens (overlays), menu navigation, the HUD and accessibility text. Screens never touch the game
// directly: they call the action callbacks the app hands them, and read state through UiView.
import type {Settings} from '../persistence/persistence-api.ts';
import type {Command, RoomRegistry, SimEvent, World} from '../sim/sim-api.ts';
import type {TuningTable} from '../tuning/tuning-api.ts';

export {createUi} from './ui-root.ts';

export type ScreenId = 'title' | 'perks' | 'pause' | 'help' | 'settings' | 'map' | 'records' | 'coop' | 'results' |
  'guide' | 'featured' | 'confirm' | 'choice' | 'waiting' | 'dev' | 'editor';

// What the app is doing. The body's data-mode attribute mirrors it, so styles can follow.
export type AppMode = 'title' | 'perks' | 'play' | 'paused' | 'ended' | 'menu' | 'waiting' | 'dev' | 'editor';

export type UiAction = 'pause' | 'map' | 'mute' | 'fullscreen' | 'camera' | 'dev' | 'devStep' | 'diagnostics' |
  'back' | 'confirm' | 'up' | 'down' | 'left' | 'right' | 'tabPrev' | 'tabNext';

export interface UiActions {
  openPerks(): void;                                  // START: the starting-perk choice, then the route
  startRoute(perk: string): void;
  startPractice(room: string, loadout: string): void; // a themed room from its guide
  resume(): void;
  pause(): void;
  toTitle(): void;
  continueRun(): void;                                // spend a free credit
  playAgain(): void;
  setSettings(patch: Partial<Settings>): void;
  toggleSound(): void;
  toggleFullscreen(): void;
  toggleCamera(): void;
  command(c: Command): void;                          // a simulation command (gift choice, claim a life...)
  roomKey(bit: number): void;                         // a touch button for a room key (the same as pressing it)
  roomAction(): void;                                 // the room action button (T)
  openDev(): void;
  openEditor(): void;
  unlockAudio(): void;
}

// Read-only views of what the screens show.
export interface UiView {
  settings(): Settings;
  world(): World | null;
  localPid(): number;
  mode(): AppMode;
  rooms: RoomRegistry;
  tuning(): TuningTable;
  touch(): boolean;
}

export interface UiDeps { actions: UiActions; view: UiView; doc: Document }

export interface Ui {
  open(id: ScreenId, arg?: unknown): void;
  close(): void;                     // close every overlay (back to play)
  top(): ScreenId | null;
  handle(action: UiAction): boolean; // menus take keys first: true = the UI used it
  setMode(mode: AppMode): void;
  hud(world: World | null, now: number): void; // about every 80 ms; only changed values touch the page
  onEvents(events: readonly SimEvent[], world: World | null): void;
  say(text: string): void;           // the screen-reader live region
}
