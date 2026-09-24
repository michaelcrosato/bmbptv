// The records contract: lifetime player records that only grow (counters, the prize shelf, rooms and secrets found,
// 12 awards), the contestant pass, the leaderboard, and optional online records with Google sign-in.
// Only runs whose config says they count are recorded (config.records: the route, solo or co-op).
//
// Wiring (app): createRecords({store, cloud}) once; records.connect() at start. For each counted run:
// beginRun(world, localPid) when it starts (a co-op host sends the returned run id to guests; a guest passes it in),
// observe(events, world) after every step or snapshot (returns awards to toast, in any mode), endRun() when leaving
// it and before Dev Mode takes it over (also returns awards to toast). tick(now) every frame; flush() on pagehide;
// onHidden() when the page is hidden; onOnline() on 'online'; onStorage(event.key) on 'storage'. Screens read
// screen(), pass(), board() and call the account functions.
import {randomRecordId} from '../persistence/persistence-api.ts';
import * as awards from './tally/awards.ts';
import * as format from './records-format.ts';
import * as service from './records-service.ts';
import * as locks from './stream-locks.ts';
import type {Progress, Records, RecordsDeps, StreamLocks} from './records-types.ts';

export type * from './records-types.ts';
export {RECORDS_TEXT} from './records-text.data.ts';
export {AWARDS, RECORD_PRIZES, RECORD_LIMITS} from './records.data.ts';

export function createRecords(deps: RecordsDeps): Records {
  const uuid = deps.uuid ?? (() => randomRecordId());
  const lockSet = deps.locks === undefined ? locks.browserLocks() : deps.locks;
  return new service.RecordsService(deps.store, uuid, deps.now ?? Date.now, lockSet, deps.cloud ?? null);
}

export const browserLocks: () => StreamLocks | null = locks.browserLocks;
export const recordDuration: (ms: number) => string = format.recordDuration;
export const fillText: (template: string, vars: Readonly<Record<string, string | number>>) => string = format.fillText;
// How far a contestant's totals are toward an award (its goal is in AWARDS).
export const awardValue: (id: string, total: Progress) => number = (id, total) =>
  awards.awardValue(id as awards.AwardId, total);
