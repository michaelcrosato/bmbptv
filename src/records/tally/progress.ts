// Progress: a full record with every key in the saved order. Counters only grow. Merging two copies of one stream
// takes the larger value per key (retries and other tabs are safe); totals take each stream's values, then add the
// counters and keep the best of the bests across streams (legacy recordClean, recordMerge, recordTotals).
import type {SavedProgress} from '../../persistence/persistence-api.ts';
import {
  RECORD_LIMITS, RECORD_MAX_KEYS, RECORD_PRIZES, RECORD_ROOM_KEYS, RECORD_SECRET_KEYS, RECORD_SUM_KEYS, AWARDS,
} from '../records.data.ts';
import type {Progress, StatKey} from '../records-types.ts';

type Section = 'stats' | 'prizes' | 'rooms' | 'secrets' | 'achievements';
const SECTION_KEYS: Record<Section, readonly string[]> = {
  stats: [...RECORD_SUM_KEYS, ...RECORD_MAX_KEYS],
  prizes: RECORD_PRIZES.map(p => p.key),
  rooms: [...RECORD_ROOM_KEYS, ...RECORD_SECRET_KEYS],
  secrets: RECORD_SECRET_KEYS,
  achievements: AWARDS.map(a => a.id),
};
const FLAGS = ['rooms', 'secrets', 'achievements'] as const;
export const PROGRESS_SECTIONS = Object.keys(SECTION_KEYS) as Section[];

// The legacy counter rule: finite, floored, 0..9e12; anything else is 0.
export function recordNumber(n: unknown): number {
  return typeof n === 'number' && Number.isFinite(n) ? Math.floor(Math.max(0, Math.min(RECORD_LIMITS.number, n))) : 0;
}

export function progressEmpty(): Progress {
  const out = {} as Record<Section, Record<string, number>>;
  for (const section of PROGRESS_SECTIONS) out[section] = Object.fromEntries(SECTION_KEYS[section].map(k => [k, 0]));
  return out as unknown as Progress;
}

// Every allowed key, cleaned; flags are 0 or 1; unknown keys are dropped. Accepts any value (saved, online, old).
export function progressClean(value: unknown): Progress {
  const out = progressEmpty() as unknown as Record<Section, Record<string, number>>;
  if (!value || typeof value !== 'object') return out as unknown as Progress;
  const v = value as Record<string, Record<string, unknown> | undefined>;
  for (const section of PROGRESS_SECTIONS) {
    const src = v[section], cap = (FLAGS as readonly string[]).includes(section) ? 1 : RECORD_LIMITS.number;
    if (!src || typeof src !== 'object') continue;
    for (const key of SECTION_KEYS[section]) out[section][key] = Math.min(cap, recordNumber(src[key]));
  }
  return out as unknown as Progress;
}

// Per key, the larger value: the merge for two copies of the same stream.
export function progressMerge(a: unknown, b: unknown): Progress {
  const out = progressClean(a), next = progressClean(b);
  const o = out as unknown as Record<Section, Record<string, number>>;
  const n = next as unknown as Record<Section, Record<string, number>>;
  for (const section of PROGRESS_SECTIONS) {
    for (const key of SECTION_KEYS[section]) o[section][key] = Math.max(o[section][key] ?? 0, n[section][key] ?? 0);
  }
  return out;
}

// Adds what a run gained since its baseline to a stream row: counters by the difference, bests and flags by max.
// Repeating it with the same `now` adds nothing, so checkpoints, continues and repeated endings count once.
export function progressAddRun(row: Progress, before: Progress, now: Progress): void {
  for (const key of RECORD_SUM_KEYS) row.stats[key] += Math.max(0, now.stats[key] - before.stats[key]);
  for (const key of RECORD_MAX_KEYS) row.stats[key] = Math.max(row.stats[key], now.stats[key]);
  for (const key of SECTION_KEYS.prizes) {
    row.prizes[key] = (row.prizes[key] ?? 0) + Math.max(0, (now.prizes[key] ?? 0) - (before.prizes[key] ?? 0));
  }
  for (const section of ['rooms', 'secrets'] as const) {
    const to = row[section], from = now[section];
    for (const key of SECTION_KEYS[section]) to[key] = Math.max(to[key] ?? 0, from[key] ?? 0);
  }
  for (const key of RECORD_SUM_KEYS) row.stats[key] = Math.min(RECORD_LIMITS.number, row.stats[key]);
  for (const key of SECTION_KEYS.prizes) row.prizes[key] = Math.min(RECORD_LIMITS.number, row.prizes[key] ?? 0);
}

// One contestant's lifetime totals across their streams.
export function progressTotals(streams: readonly Progress[]): Progress {
  const total = progressEmpty();
  for (const data of streams) {
    for (const key of RECORD_SUM_KEYS) total.stats[key] += data.stats[key];
    for (const key of RECORD_MAX_KEYS) total.stats[key] = Math.max(total.stats[key], data.stats[key]);
    for (const key of SECTION_KEYS.prizes) total.prizes[key] = (total.prizes[key] ?? 0) + (data.prizes[key] ?? 0);
    for (const section of FLAGS) {
      for (const key of SECTION_KEYS[section]) {
        total[section][key] = Math.max(total[section][key] ?? 0, data[section][key] ?? 0);
      }
    }
  }
  return progressClean(total);
}

// The saved form leaves zeros out, so a file of many streams stays small.
export function progressSparse(p: Progress): SavedProgress {
  const out = {stats: {}, prizes: {}, rooms: {}, secrets: {}, achievements: {}} as SavedProgress;
  const src = p as unknown as Record<Section, Record<string, number>>;
  for (const section of PROGRESS_SECTIONS) {
    for (const [key, n] of Object.entries(src[section])) if (n) out[section][key] = n;
  }
  return out;
}

// The payload signature used to skip uploads the online service already acknowledged.
export function progressSignature(p: Progress): string { return JSON.stringify(progressClean(p)); }

export function statKeys(): readonly StatKey[] { return SECTION_KEYS.stats as readonly StatKey[]; }
export function isSumKey(key: string): key is (typeof RECORD_SUM_KEYS)[number] {
  return (RECORD_SUM_KEYS as readonly string[]).includes(key);
}
export function isMaxKey(key: string): key is (typeof RECORD_MAX_KEYS)[number] {
  return (RECORD_MAX_KEYS as readonly string[]).includes(key);
}
export function isPrizeKey(key: string): boolean { return SECTION_KEYS.prizes.includes(key); }
export function isRoomKey(key: string): boolean { return SECTION_KEYS.rooms.includes(key); }
export function isSecretKey(key: string): boolean { return SECTION_KEYS.secrets.includes(key); }
