// The persistence contract: every value saved in the browser, each a SaveKey with a schema, a version, a migration
// and a size limit. Unreadable data is kept, never overwritten; a value from a newer game version is never
// downgraded. The legacy game's six keys are imported once (importLegacySaves) and never changed.
//
// Device keys: settingsKey, bestScoreKey, playerNameKey, recordsFileKey, devPresetsKey, cameraChoiceKey,
// roomLibraryKey, contestantsKey (the contestant slots), cloudSessionKey (the online account), importMarkerKey (the
// importer's own note).
// Per-tab keys: coopSessionKey (co-op seat tokens), signInNoteKey (PKCE verifier + reopen Player records).
import * as best from './best-score.ts';
import * as camera from './camera-choice.ts';
import * as cloud from './cloud-session.ts';
import * as contestants from './contestant-roster.ts';
import * as dev from './dev-presets.ts';
import * as legacy from './legacy-import.ts';
import * as name from './player-name.ts';
import * as recordsFile from './records-file.ts';
import * as rooms from './room-library.ts';
import * as settings from './settings.ts';
import * as store from './store.ts';
import * as tab from './tab-keys.ts';
import type {
  CameraChoice, CloudSession, ContestantRoster, CoopSession, DevPresets, ImportOptions, ImportReport, RecordsFile,
  RoomLibrary, SaveKey, SavedProgress, SavedTeamRun, Settings, SignInNote, Store,
} from './persistence-types.ts';

export type * from './persistence-types.ts';

// --- Stores ---
export const createStore: (local: Storage | null, session: Storage | null) => Store = store.createStore;
export const browserStore: () => Store = store.browserStore;
export const memoryStorage: (initial?: Record<string, string>) => Storage = store.memoryStorage;

// --- Keys ---
export const settingsKey: (reducedMotion: boolean) => SaveKey<Settings> = settings.settingsKey;
export const defaultSettings: (reducedMotion?: boolean) => Settings = settings.defaultSettings;
export const bestScoreKey: SaveKey<number> = best.bestScoreKey;
export const playerNameKey: SaveKey<string> = name.playerNameKey;
export const cleanPlayerName: (value: unknown) => string = name.cleanPlayerName;
export const cameraChoiceKey: SaveKey<CameraChoice> = camera.cameraChoiceKey;
export const devPresetsKey: SaveKey<DevPresets> = dev.devPresetsKey;
export const DEV_LIMITS = dev.DEV_LIMITS;
export const roomLibraryKey: SaveKey<RoomLibrary> = rooms.roomLibraryKey;
export const ROOM_LIBRARY_LIMITS = rooms.ROOM_LIBRARY_LIMITS;
export const contestantsKey: SaveKey<ContestantRoster> = contestants.contestantsKey;
export const cloudSessionKey: SaveKey<CloudSession | null> = cloud.cloudSessionKey;
export const coopSessionKey: SaveKey<CoopSession> = tab.coopSessionKey;
export const signInNoteKey: SaveKey<SignInNote | null> = tab.signInNoteKey;
export const PKCE_VERIFIER: RegExp = tab.PKCE_VERIFIER;

// --- The records file (src/records gives the counters their meaning) ---
export const recordsFileKey: SaveKey<RecordsFile> = recordsFile.recordsFileKey;
export const emptyRecordsFile: () => RecordsFile = recordsFile.emptyRecordsFile;
export const savedProgress: (raw: unknown) => SavedProgress = recordsFile.savedProgress;
export const savedNumber: (n: unknown) => number = recordsFile.savedNumber;
export const savedTeamRun: (raw: unknown, seq: number) => SavedTeamRun | null = recordsFile.savedTeamRun;
export const newestBySeq: <T extends {seq: number}>(map: Record<string, T>, limit: number) => Record<string, T> =
  recordsFile.newestBySeq;
export const isRecordId: (v: unknown) => v is string = recordsFile.isRecordId;
export const randomRecordId: (crypto?: Crypto) => string = recordsFile.randomRecordId;
export const isRecordOwner: (v: unknown) => v is string = recordsFile.isRecordOwner;
export const runKey: (runId: string, pid: number) => string = recordsFile.runKey;
export const RECORDS_FILE_LIMITS = recordsFile.RECORDS_FILE_LIMITS;

// --- The one-time legacy import (app runs it at start, before loading any key) ---
export const importLegacySaves: (s: Store, opts: ImportOptions) => ImportReport = legacy.importLegacySaves;
export const importMarkerKey = legacy.importMarkerKey;
