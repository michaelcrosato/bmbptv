// The player-records file: counter streams (rows), co-op team shows, open run baselines, and rows kept because they
// could not be read. Records (src/records) owns the meaning of each counter; this file checks shape and limits and
// stores counters sparsely (zeros are left out). A bad row is kept aside verbatim, never dropped.
import type {
  RecordsFile, SaveKey, SavedProgress, SavedSection, SavedTeamRun,
} from './persistence-types.ts';

export const RECORD_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const RECORDS_FILE_LIMITS = {rows: 5000, teams: 80, runs: 8, kept: 50, sectionKeys: 64, number: 9e12} as const;
export const RECORD_SECTIONS = ['stats', 'prizes', 'rooms', 'secrets', 'achievements'] as const;
const COUNTER_KEY = /^[A-Za-z][A-Za-z0-9_]{0,31}$/;

// A random version-4 UUID. crypto.randomUUID exists only on secure pages (https, localhost); a phone testing the game
// over the local network gets the same shape from getRandomValues (the legacy fallback).
export function randomRecordId(crypto: Crypto = globalThis.crypto): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const isRecordId = (v: unknown): v is string => typeof v === 'string' && RECORD_UUID.test(v);
export const isRecordOwner = (v: unknown): v is string => v === 'guest' || isRecordId(v);
// An open run's baseline belongs to one run and one player slot: `<run id>:<pid>` (a co-op host and a guest can play
// the same show in two tabs of one browser, and each counts only their own player).
export const runKey = (runId: string, pid: number): string => `${runId}:${pid}`;
const isRunKey = (v: string): boolean => {
  const at = v.lastIndexOf(':');
  return isRecordId(v.slice(0, at)) && /^\d{1,2}$/.test(v.slice(at + 1));
};
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

// The legacy counter rule: finite, floored, 0..9e12; anything else is 0.
export function savedNumber(n: unknown): number {
  return typeof n === 'number' && Number.isFinite(n) ? Math.floor(Math.max(0, Math.min(9e12, n))) : 0;
}

export function savedSection(raw: unknown): SavedSection {
  const out: SavedSection = {};
  if (!isObject(raw)) return out;
  let n = 0;
  for (const [key, v] of Object.entries(raw)) {
    const value = savedNumber(v);
    if (!value || !COUNTER_KEY.test(key)) continue;
    if (++n > RECORDS_FILE_LIMITS.sectionKeys) break;
    out[key] = value;
  }
  return out;
}

export function savedProgress(raw: unknown): SavedProgress {
  const r = isObject(raw) ? raw : {};
  return {stats: savedSection(r.stats), prizes: savedSection(r.prizes), rooms: savedSection(r.rooms),
    secrets: savedSection(r.secrets), achievements: savedSection(r.achievements)};
}

export function emptyRecordsFile(): RecordsFile { return {seq: 0, rows: {}, teams: {}, runs: {}, kept: {}}; }

function readRows(raw: unknown, file: RecordsFile): void {
  if (!isObject(raw)) return;
  for (const [id, row] of Object.entries(raw)) {
    const ok = isRecordId(id) && isObject(row) && isRecordOwner(row.owner);
    if (ok && Object.keys(file.rows).length < RECORDS_FILE_LIMITS.rows) {
      file.rows[id] = {owner: row.owner as string, local: row.local === true, progress: savedProgress(row.progress)};
    } else if (Object.keys(file.kept).length < RECORDS_FILE_LIMITS.kept && id !== '__proto__') file.kept[id] = row;
  }
}

export function savedTeamRun(raw: unknown, seq: number): SavedTeamRun | null {
  if (!isObject(raw)) return null;
  const score = savedNumber(raw.score), seats = Math.floor(Math.max(2, Math.min(4, savedNumber(raw.seats))));
  if (score <= 0) return null;
  return {owner: isRecordOwner(raw.owner) ? raw.owner : 'guest', score, seats, won: raw.won === true || raw.won === 1,
    seq: typeof raw.seq === 'number' && Number.isFinite(raw.seq) ? raw.seq : seq,
    ack: typeof raw.ack === 'string' && raw.ack.length <= 300 ? raw.ack : ''};
}

// Keeps the newest entries by seq, up to the limit.
export function newestBySeq<T extends {seq: number}>(map: Record<string, T>, limit: number): Record<string, T> {
  const ids = Object.keys(map).sort((a, b) => (map[b] as T).seq - (map[a] as T).seq).slice(0, limit);
  const out: Record<string, T> = {};
  for (const id of Object.keys(map)) if (ids.includes(id)) out[id] = map[id] as T;
  return out;
}

function readTeams(raw: unknown, file: RecordsFile): void {
  if (!isObject(raw)) return;
  for (const [id, entry] of Object.entries(raw)) {
    const team = isRecordId(id) ? savedTeamRun(entry, 0) : null;
    if (team) file.teams[id] = team;
  }
  file.teams = newestBySeq(file.teams, RECORDS_FILE_LIMITS.teams);
}

function readRuns(raw: unknown, file: RecordsFile): void {
  if (!isObject(raw)) return;
  for (const [id, run] of Object.entries(raw)) {
    if (!isRunKey(id) || !isObject(run) || !isRecordId(run.device) || !isRecordOwner(run.owner)) continue;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);
    file.runs[id] = {owner: run.owner as string, device: run.device as string, last: savedProgress(run.last),
      lifeStart: num(run.lifeStart), lifeDeaths: num(run.lifeDeaths), seq: num(run.seq)};
  }
  file.runs = newestBySeq(file.runs, RECORDS_FILE_LIMITS.runs);
}

// Fails only when the file's own shape is wrong; single bad rows are kept aside and bad numbers read as 0.
export function recordsFileFrom(raw: unknown): RecordsFile | undefined {
  if (!isObject(raw) || !isObject(raw.rows)) return undefined;
  const file = emptyRecordsFile();
  file.seq = savedNumber(raw.seq);
  readRows(raw.rows, file);
  readTeams(raw.teams, file);
  readRuns(raw.runs, file);
  if (isObject(raw.kept)) {
    for (const [id, row] of Object.entries(raw.kept).slice(0, RECORDS_FILE_LIMITS.kept)) {
      if (id !== '__proto__' && !Object.hasOwn(file.rows, id)) file.kept[id] = row;
    }
  }
  for (const t of Object.values(file.teams)) file.seq = Math.max(file.seq, t.seq);
  for (const r of Object.values(file.runs)) file.seq = Math.max(file.seq, r.seq);
  return file;
}

export const recordsFileKey: SaveKey<RecordsFile> = {
  name: 'bmbp2-records', version: 1, maxBytes: 4_000_000, defaults: emptyRecordsFile,
  read: raw => recordsFileFrom(raw),
};
