// The one-time importer: reads the legacy game's six saved keys into the new keys, so a returning player keeps their
// settings, best score, name, records, Dev Mode presets, camera choice and rooms. The legacy keys are only read,
// never changed or deleted, so switching back to the legacy game still works.
// A new key is written only when it does not exist yet. A legacy key that cannot be read is reported and left alone;
// the import tries it again next time (it may have been repaired by the legacy game meanwhile).
import {bestScoreKey} from './best-score.ts';
import {cameraChoiceKey} from './camera-choice.ts';
import {devPresetsKey} from './dev-presets.ts';
import {
  LEGACY_KEYS, legacyBest, legacyCamera, legacyDev, legacyName, legacyRecords, legacyRooms, legacySettings,
} from './legacy-convert.ts';
import {playerNameKey} from './player-name.ts';
import {randomRecordId, recordsFileKey} from './records-file.ts';
import {roomLibraryKey} from './room-library.ts';
import {settingsKey} from './settings.ts';
import type {ImportOptions, ImportReport, SaveKey, Store} from './persistence-types.ts';

// Which new keys the importer has finished with, so it runs once per key.
export interface ImportMarker { done: string[] }
export const importMarkerKey: SaveKey<ImportMarker> = {
  name: 'bmbp2-imported', version: 1, maxBytes: 2000, defaults: () => ({done: []}),
  read: raw => {
    const done = raw && typeof raw === 'object' ? (raw as {done?: unknown}).done : undefined;
    if (!Array.isArray(done)) return undefined;
    return {done: done.filter((d): d is string => typeof d === 'string').slice(0, 32)};
  },
};

const MISSING = Symbol('missing');
type Parsed = unknown | typeof MISSING;

interface Job {
  key: SaveKey<unknown>;
  source: string;
  // The value to save; undefined when the legacy data cannot be read; MISSING when there is nothing to import.
  convert(read: (name: string) => Parsed, text: (name: string) => string | null): unknown;
}

function jobs(opts: ImportOptions): Job[] {
  const K = LEGACY_KEYS;
  // undefined: the legacy text is not JSON (JSON itself never parses to undefined).
  const need = <T>(v: Parsed, f: (x: unknown) => T | undefined) => (v === MISSING || v === undefined ? v : f(v));
  const best = (read: (name: string) => Parsed) => {
    const v = read(K.settings);
    return v === MISSING || v === undefined ? 0 : legacyBest(v) ?? 0;
  };
  return [
    {key: settingsKey(opts.reducedMotion) as SaveKey<unknown>, source: K.settings,
      convert: read => need(read(K.settings), v => legacySettings(v, opts.reducedMotion))},
    {key: bestScoreKey as SaveKey<unknown>, source: K.settings, convert: read => need(read(K.settings), legacyBest)},
    {key: playerNameKey as SaveKey<unknown>, source: K.name, convert: (_read, text) => {
      const t = text(K.name);
      return t === null ? MISSING : legacyName(t);
    }},
    {key: recordsFileKey as SaveKey<unknown>, source: K.records, convert: read => {
      const v = read(K.records), b = best(read);
      const uuid = opts.uuid ?? (() => randomRecordId());
      if (v === MISSING) return b > 0 ? legacyRecords(undefined, b, uuid) : MISSING;
      return v === undefined ? undefined : legacyRecords(v, b, uuid);
    }},
    {key: devPresetsKey as SaveKey<unknown>, source: K.dev, convert: read => need(read(K.dev), legacyDev)},
    {key: cameraChoiceKey as SaveKey<unknown>, source: K.camera, convert: read => need(read(K.camera), legacyCamera)},
    {key: roomLibraryKey as SaveKey<unknown>, source: K.rooms, convert: read => need(read(K.rooms), legacyRooms)},
  ];
}

// Runs every job whose new key has not been handled yet. Safe to call on every start.
export function importLegacySaves(store: Store, opts: ImportOptions): ImportReport {
  const report: ImportReport = {imported: [], problems: []};
  const marker = store.load(importMarkerKey); // if the marker cannot be read, has() below still protects new keys
  const cache = new Map<string, Parsed>();
  const text = (name: string) => store.readText(name);
  const read = (name: string): Parsed => {
    if (!cache.has(name)) {
      const t = text(name);
      let v: Parsed = MISSING;
      if (t !== null) { try { v = JSON.parse(t) as unknown; } catch { v = undefined; } }
      cache.set(name, v);
    }
    return cache.get(name);
  };
  let changed = false;
  for (const job of jobs(opts)) {
    if (marker.done.includes(job.key.name)) continue;
    const finish = () => { marker.done.push(job.key.name); changed = true; };
    if (store.has(job.key)) { finish(); continue; }
    const value = job.convert(read, text);
    if (value === MISSING) { finish(); continue; }
    if (value === undefined) {
      if (!report.problems.includes(job.source)) report.problems.push(job.source);
      continue;
    }
    if (store.save(job.key, value)) { report.imported.push(job.key.name); finish(); }
  }
  if (changed) store.save(importMarkerKey, marker);
  return report;
}
