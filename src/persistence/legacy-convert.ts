// Converters from the legacy game's six saved keys to the new keys. Each follows the legacy game's own reading rules,
// so an old save means the same thing here. They only read: the legacy keys are never changed or deleted.
import {cameraChoiceFrom} from './camera-choice.ts';
import {devPresetsFrom} from './dev-presets.ts';
import {cleanPlayerName} from './player-name.ts';
import {
  emptyRecordsFile, isRecordId, isRecordOwner, RECORDS_FILE_LIMITS, savedNumber, savedProgress, savedTeamRun,
} from './records-file.ts';
import {ROOM_LIBRARY_LIMITS, savedRoomFrom} from './room-library.ts';
import {settingsFromSaved} from './settings.ts';
import {savedBest} from './best-score.ts';
import type {CameraChoice, DevPresets, RecordsFile, RoomLibrary, Settings} from './persistence-types.ts';

export const LEGACY_KEYS = {
  settings: 'bmbp-tv-v1', name: 'bmbp5-name', records: 'bmbp-records-v1', dev: 'bmbp-dev-tools-v1',
  camera: 'bmbp-camera-v1', rooms: 'bmbp-room-editor-v1',
} as const;

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

// `bmbp-tv-v1`: the settings fields plus the device best score. Readable JSON that is not an object read as {}
// (all defaults) in the legacy game; only text that is not JSON at all is a problem.
export function legacySettings(value: unknown, reducedMotion: boolean): Settings | undefined {
  return settingsFromSaved(isObject(value) ? value : {}, reducedMotion, 1);   // the old game had voices
}
export function legacyBest(value: unknown): number | undefined {
  return savedBest(isObject(value) ? value.best : 0);
}

// `bmbp5-name` is stored as plain text, not JSON.
export function legacyName(text: string): string { return cleanPlayerName(text); }

// `bmbp-dev-tools-v1`: {version: 1, values, presets}; any other version was ignored by the legacy game.
export function legacyDev(value: unknown): DevPresets | undefined {
  return isObject(value) && value.version === 1 ? devPresetsFrom(value) : undefined;
}

// `bmbp-camera-v1`: {portrait, landscape}, each 'all' or 'near'.
export function legacyCamera(value: unknown): CameraChoice | undefined { return cameraChoiceFrom(value); }

// `bmbp-room-editor-v1`: {version: 1 | 2, rooms: [...] (at most 50)}. Rooms are kept exactly as saved, even ones
// the legacy editor could not load, each tagged with the library version it was written under. A stored null, 0 or
// '' was an empty library to the legacy editor.
export function legacyRooms(value: unknown): RoomLibrary | undefined {
  if (!value) return {rooms: []};
  if (!isObject(value) || (value.version !== 1 && value.version !== 2)) return undefined;
  const rooms = value.rooms;
  if (!Array.isArray(rooms) || rooms.length > ROOM_LIBRARY_LIMITS.rooms) return undefined;
  const out: RoomLibrary = {rooms: []};
  for (const room of rooms) {
    const saved = savedRoomFrom({version: value.version, room});
    if (!saved) return undefined;
    out.rooms.push(saved);
  }
  return out;
}

// The one account the legacy rows belong to, when there is exactly one; legacy team runs had no owner.
function soleOwner(file: RecordsFile): string {
  const owners = [...new Set(Object.values(file.rows).map(r => r.owner).filter(o => o !== 'guest'))];
  return owners.length === 1 ? owners[0] as string : 'guest';
}

function legacyTeams(raw: unknown, file: RecordsFile): void {
  if (!isObject(raw)) return;
  const owner = soleOwner(file);
  for (const [id, entry] of Object.entries(raw)) {
    if (Object.keys(file.teams).length >= 40) break; // the legacy limit: the first 40 valid entries
    const team = isRecordId(id) ? savedTeamRun({...(isObject(entry) ? entry : {}), owner}, ++file.seq) : null;
    if (team && isObject(entry)) file.teams[id] = team;
  }
}

// `bmbp-records-v1`: {version: 1, rows: {[uuid]: {owner, progress}}, teams: {[uuid]: {score, seats, won}}}.
// Legacy rows may include rows pulled from other devices, so none is marked local (none is reused for new play).
// With no rows and a legacy best score, one row carries it as the best solo show (the legacy one-time migration).
export function legacyRecords(value: unknown, best: number, uuid: () => string): RecordsFile | undefined {
  const file = emptyRecordsFile();
  if (value !== undefined) {
    if (!isObject(value) || value.version !== 1 || !isObject(value.rows)) return undefined;
    for (const [id, row] of Object.entries(value.rows)) {
      const ok = isRecordId(id) && isObject(row) && isRecordOwner(row.owner);
      if (ok && Object.keys(file.rows).length < RECORDS_FILE_LIMITS.rows) {
        file.rows[id] = {owner: row.owner as string, local: false, progress: savedProgress(row.progress)};
      } else if (Object.keys(file.kept).length < RECORDS_FILE_LIMITS.kept && id !== '__proto__') file.kept[id] = row;
    }
    legacyTeams(value.teams, file);
  }
  if (!Object.keys(file.rows).length && best > 0) {
    file.rows[uuid()] = {owner: 'guest', local: true, progress: savedProgress({stats: {bestSolo: savedNumber(best)}})};
  }
  return file;
}
