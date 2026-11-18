// The UI contract: screens (overlays), menu navigation, the HUD and accessibility text. Screens never touch the game
// directly: they call the action callbacks the app hands them, and read state through UiView.
import type {LanguageInfo} from '../lang/lang-api.ts';
import type {ContestantRoster, Settings} from '../persistence/persistence-api.ts';
import type {Records} from '../records/records-api.ts';
import type {Command, RoomRegistry, SimEvent, World} from '../sim/sim-api.ts';
import type {TuningTable} from '../tuning/tuning-api.ts';

export {createUi} from './ui-root.ts';
// The co-op lobby and waiting screens; the app's co-op link registers them with its controls (Ui.register), and
// fills the HUD's coopTeam and coopRevive slots with CoopHud.
export {coopWaitScreen} from './screens/coop/coop-wait.ts';
export {CoopHud} from './screens/coop/coop-hud.ts';
export type * from './screens/coop/coop-types.ts';
// Contestants for the app: the show's player, and banking a finished show (Prize Money and Prize Boxes).
export {prizeBoxes, settleRoster, showRun} from './screens/contestants/contestant-show.ts';
// The results screen's contestant line: winnings banked, the new balance, what the Prize Boxes held.
export interface RunBank { earned: number; balance: number; prizes: string[]; veteran: boolean }
// Same-screen co-op (PLAY TOGETHER): the team strip the app fills during the run.
export {TeamStrip} from './screens/together/team-strip.ts';
// A seat on the PLAY TOGETHER screen: its device (the keyboard and mouse as one player, or a controller by its index)
// and who it plays as (a saved contestant's slot, or null for a standard new contestant).
export interface TogetherSeat { device: 'keys' | number; slot: number | null }
// One player's line on a same-screen show's results: their seat, name, takedowns and what they banked (null: a
// standard contestant).
export interface TeamResult { pid: number; name: string; kills: number; bank: RunBank | null }

export type ScreenId = 'title' | 'contestants' | 'naming' | 'hub' | 'pause' | 'help' | 'settings' | 'map' |
  'records' | 'privacy' | 'results' | 'guide' | 'featured' | 'confirm' | 'choice' | 'waiting' | 'dev' | 'editor' |
  'together' | 'language';

// What the app is doing. The body's data-mode attribute mirrors it, so styles can follow.
export type AppMode = 'title' | 'contestants' | 'play' | 'paused' | 'ended' | 'menu' | 'waiting' | 'dev' | 'editor';

// Menu sounds: a press, Back, and a focus move between a screen's controls.
export type UiSoundKind = 'click' | 'back' | 'move';

export type UiAction = 'pause' | 'map' | 'mute' | 'fullscreen' | 'camera' | 'dev' | 'devStep' | 'diagnostics' |
  'back' | 'confirm' | 'up' | 'down' | 'left' | 'right' | 'tabPrev' | 'tabNext';

// What Save replay did: saved (downloaded, or shared from a phone), nothing recorded yet, closed at the share sheet,
// or failed.
export type ReplaySave = 'saved' | 'empty' | 'cancelled' | 'failed';

export interface UiActions {
  openContestants(hub?: boolean): void;              // START: choose a contestant (hub: the selected one's hub on top)
  startShow(): void;                                  // the hub's START THE SHOW: the route as the selected contestant
  saveContestants(roster: ContestantRoster): boolean; // the contestant screens' changes; false: not saved
  startPractice(room: string, loadout: string): void; // a themed room from its guide
  resume(): void;
  pause(): void;
  toTitle(): void;
  continueRun(): void;                                // spend a free credit
  playAgain(): void;                                  // results: a new run of the same kind (route: the hub)
  restart(): void;                                    // pause: start this run again from the beginning
  setMode(mode: AppMode): void;                       // a menu opened from play holds the game in 'menu'
  setSettings(patch: Partial<Settings>): void;
  toggleSound(): void;
  toggleFullscreen(): void;
  toggleCamera(): void;
  command(c: Command): void;                          // a simulation command (gift choice, class choice...)
  roomKey(bit: number): void;                         // a touch button for a room key (the same as pressing it)
  roomAction(): void;                                 // the room action button (T)
  perkAction(): void;                                 // the touch perk button (Space)
  leaveVehicle(): void;                               // the touch EXIT button in a vehicle (E)
  dismissCard(): void;                                // LET'S GO on a room's rule card
  openDev(): void;
  openEditor(): void;
  unlockAudio(): void;
  uiSound(kind: UiSoundKind): void;                   // a menu sound (silent while the sound is off)
  saveReplay(): Promise<ReplaySave>;                  // pause and results: this run's recording as a file
  openTogether(): void;                               // PLAY TOGETHER: every controller is read on its own
  closeTogether(): void;                              // its Back: one player again, at the title
  startTogether(seats: readonly TogetherSeat[]): void; // the route with one player per seat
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
  canPause?(): boolean;                               // false for a co-op guest: menus do not hold the game
  coopRole?(): 'solo' | 'host' | 'guest';
  storageOk?(): boolean;                              // false when saves last only for this page
  camera?(): 'all' | 'near';                          // the arena view now (the HUD's view button names the other)
  canSaveReplay?(): boolean;                          // this run is recorded here (not the title's demo, not a guest)
  contestants(): ContestantRoster;                    // read fresh each time; the selection is this tab's own
  lastName?(): string;                                // the name last given to a contestant here (a new one's default)
  dualsense?(): boolean;                              // a DualSense's extras are on, through 52in1
  localPids?(): readonly number[];                    // the players on this screen (same-screen co-op: every seat)
  pads?(): readonly number[];                         // the indices of the controllers connected now
  padStyle?(pad: number): 'playstation' | 'xbox' | 'generic'; // a controller's make, for its button names
  pausedBy?(): number;                                // same-screen co-op: the seat whose controller paused, or -1
  language?(): LanguageInfo;                          // the page's language and the others it carries (title menu)
}

// The show art the title uses (drawn by render; the app passes it in). Any missing canvas falls back to CSS.
export interface ShowArt {
  paper?: HTMLCanvasElement;       // 64x64 halftone tile
  splashLogo?: HTMLCanvasElement;  // 224x184
  menuLogo?: HTMLCanvasElement;    // 272x84
  stage?: HTMLCanvasElement;       // 209x118: curtains, host, podium
  prizeIcon?(key: string): HTMLCanvasElement | null; // a prize's shelf icon (16x16), for Player records
}

export interface UiDeps {
  actions: UiActions; view: UiView; doc: Document;
  showArt?: () => ShowArt;         // render's show art; the title falls back to CSS without it
  records?: Records;               // Player records and the contestant pass
}

// A screen: one dialog on the overlay stack. Features outside the UI (co-op lobby, Dev Mode, the editor) register
// their own with Ui.register and open them with Ui.open.
export interface ScreenCtx {
  doc: Document; actions: UiActions; view: UiView; ui: Ui; showArt?: () => ShowArt; records?: Records;
  pop(): void;                         // close this screen and return to the one below (or to play)
}
export interface ScreenInstance {
  readonly root: HTMLElement;          // the dialog; it gets its own overlay layer (role=dialog, aria-modal)
  readonly label?: string;             // id of the element that names the dialog
  focus?(): HTMLElement | null;        // first focus when shown (and when shown again)
  back?(): void;                       // Escape / pad B; without it Back does nothing
  primary?(): void;                    // pad Start, and Enter when focus is not on a control
  key?(e: KeyboardEvent): boolean;     // the screen's own keys (perk letters, class digits); true = used
  pad?(action: UiAction, pad: number): boolean; // a controller's action by its index, before menu navigation; true =
                                       // used (PLAY TOGETHER tells its players apart this way)
  tick?(now: number): void;            // about 12 times a second while it is on top
  dispose?(): void;
}
export type ScreenFactory = (ctx: ScreenCtx, arg?: unknown) => ScreenInstance;

// The confirm screen's argument (Ui.open('confirm', ...)).
export interface ConfirmArgs {
  title: string; copy: string; accept: string; eyebrow?: string;
  run(): void;                         // runs after the dialog closes
}

// Slots in the HUD that other features fill (co-op teammate list, revive panel).
export type HudSlot = 'coopTeam' | 'coopRevive' | 'devBadge';

export interface Ui {
  open(id: ScreenId, arg?: unknown): void;  // pushes a screen (replaces the top one when it has the same id)
  close(): void;                     // close every overlay (back to play)
  back(): void;                      // what Escape does on the top screen
  top(): ScreenId | null;
  register(id: ScreenId, screen: ScreenFactory): void;
  registered(id: ScreenId): boolean;
  handle(action: UiAction, pad?: number): boolean; // menus take keys first: true = the UI used it (pad: the
                                     // controller's index, when one sent it)
  setMode(mode: AppMode): void;
  hud(world: World | null, now: number): void; // about every 80 ms; only changed values touch the page
  onEvents(events: readonly SimEvent[], world: World | null): void;
  say(text: string): void;           // the screen-reader live region
  toast(title: string, text: string): void; // a short card over everything (ACHIEVEMENT UNLOCKED), in any mode
  slot(name: HudSlot): HTMLElement;
}
