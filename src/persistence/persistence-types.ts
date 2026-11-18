// The shapes of every saved value, types only, so the contract can publish them without pulling in the bodies.

// A saved key: a name, a version, a schema check with migration, and a size limit.
export interface SaveKey<T> {
  readonly name: string;          // the storage key
  readonly version: number;       // the envelope version this code writes
  readonly maxBytes: number;      // the largest envelope this key may write, in characters
  readonly session?: boolean;     // per-tab (sessionStorage) instead of device storage
  defaults(): T;
  // Turn stored data of any past version into the current shape, or undefined when it cannot be read.
  read(raw: unknown, version: number): T | undefined;
}

// empty: nothing saved. unreadable: the text is kept and saving is off. newer: written by a newer game version.
// blocked: the browser refused storage. tooBig: the last save was over the key's size limit.
export type KeyState = 'ok' | 'empty' | 'unreadable' | 'newer' | 'blocked' | 'tooBig';

export interface Store {
  load<T>(key: SaveKey<T>): T;
  save<T>(key: SaveKey<T>, value: T): boolean;
  remove<T>(key: SaveKey<T>): boolean;          // refused for unreadable or newer data
  forget<T>(key: SaveKey<T>): boolean;          // removes whatever the key holds: only for keys the game retired
  has<T>(key: SaveKey<T>): boolean;             // whether any text is stored under the key
  state<T>(key: SaveKey<T>): KeyState;
  // Keep the unreadable text under a backup name and allow saving again ("start fresh"). The backup name, or null.
  quarantine<T>(key: SaveKey<T>): string | null;
  readText(name: string, session?: boolean): string | null; // raw text of any key; never writes (legacy importer)
  readonly ok: boolean;           // false after storage was full or blocked
  readonly problems: string[];    // keys that could not be read or written (the data stays untouched)
}

export type ButtonPrompts = 'auto' | 'playstation' | 'xbox';

export interface Settings {
  muted: boolean;
  volume: number;          // master, 0..1
  musicVolume: number;
  effectsVolume: number;   // sound effects and menu sounds, 0..1
  effects: boolean;        // screen shake, flashes and decorative motion
  crt: boolean;            // CRT scanlines overlay
  glow: boolean;           // neon room glow
  showHud: boolean;
  autoFullscreen: boolean;
  touchAuto: boolean;      // touch auto-fire
  captions: boolean;       // the host's lines on screen (the only way to follow them: there are no voices)
  // The controller (Settings > Controller). Vibration works on any pad that rumbles; the light bar, trigger effects
  // and touchpad gestures on a DualSense in 52in1. Button prompts: by the pad in use, or always one make's.
  vibration: boolean; vibrationStrength: number;
  lightBar: boolean; triggerEffects: boolean; triggerStrength: number; touchpadGestures: boolean;
  buttonPrompts: ButtonPrompts;
  // Best route score on this device. Kept for the app until it reads bestScoreKey (its own saved key) instead.
  best: number;
}

// The arena view chosen per screen orientation; null means "not chosen" (the camera's default applies).
export type CameraView = 'all' | 'near';
export interface CameraChoice { portrait: CameraView | null; landscape: CameraView | null }

// Dev Mode values and named presets, keyed by tuning key.
export type DevValue = number | boolean | string;
export type DevValues = Record<string, DevValue>;
export interface DevPresets { values: DevValues; presets: Record<string, DevValues> }

// The room editor's library. version: the room data format the room was written in (1 and 2: the legacy editor).
export interface SavedRoom { version: number; room: unknown }
export interface RoomLibrary { rooms: SavedRoom[] }


// The player-records file. Counters are stored sparsely (zeros left out); src/records owns their meaning.
export type SavedSection = Record<string, number>;
export interface SavedProgress {
  stats: SavedSection; prizes: SavedSection; rooms: SavedSection; secrets: SavedSection; achievements: SavedSection;
}
// One counter stream. local: created in this browser (only those may be reused by a later session here).
export interface SavedStream { owner: string; local: boolean; progress: SavedProgress }
// ack: left from the online records (until November 2026); always '' now, still read from older files.
export interface SavedTeamRun { owner: string; score: number; seats: number; won: boolean; seq: number; ack: string }
// A run still open on this browser, per player slot (keyed `<run id>:<pid>`): its baseline, so a reload or a
// rejoin never counts the run twice.
export interface SavedRun {
  owner: string; device: string; last: SavedProgress; lifeStart: number; lifeDeaths: number; seq: number;
}
export interface RecordsFile {
  seq: number;                              // increases with every team run and run baseline written
  rows: Record<string, SavedStream>;
  teams: Record<string, SavedTeamRun>;
  runs: Record<string, SavedRun>;           // keyed `<run id>:<pid>` (runKey)
  kept: Record<string, unknown>;            // rows that could not be read, written back unchanged
}

// Contestants, on this device only. Upgrades are numbers by stat, pair and upgrade id (the simulation's checkBuild
// makes them safe); perk and card ids are kept as text. money: Prize Money to spend; earned: won in all; runs: shows.
// perks/cards: unlocked; equipped/chosen: taken into the next show. The Veteran (for testing) keeps only its choices.
type Steps = Record<string, number>;
export interface SavedBuild { levels: Steps; tiers: Steps; sliders: Steps; solo: Steps; guns: string[] }
export interface SavedContestant {
  name: string; money: number; earned: number; runs: number; build: SavedBuild;
  perks: string[]; equipped: string[]; cards: string[]; chosen: string[];
}
export interface VeteranChoice { sliders: Steps; equipped: string[]; chosen: string[] }
export type RosterPick = number | 'veteran' | null;   // a slot (0-2), the Veteran, or nobody yet
export interface ContestantRoster { slots: (SavedContestant | null)[]; selected: RosterPick; veteran: VeteranChoice }

export interface ImportOptions { reducedMotion: boolean; uuid?: () => string } // uuid: default randomRecordId
// imported: new keys written. problems: legacy keys that could not be read (left untouched).
export interface ImportReport { imported: string[]; problems: string[] }
