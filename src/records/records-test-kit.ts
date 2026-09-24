// Test helpers for records: a stand-in World with only the fields records reads (records may import only the
// simulation's types), memory storage, fixed ids and a fake lock manager. Used by the *.test.ts files only.
import {createStore, memoryStorage, type Store} from '../persistence/persistence-api.ts';
import type {PlayerRunStats, SimEvent, World} from '../sim/sim-api.ts';
import type {StreamLocks} from './records-types.ts';

export interface RecordsTestPlayer { pid: number; connected: boolean; bonusCount: number; stats: PlayerRunStats }
export interface RecordsTestWorld {
  seed: number;
  config: {kind: string; records: boolean; online: boolean; players: {name: string; perks: [], build: null}[]};
  players: RecordsTestPlayer[];
  team: {score: number; usedContinues: number; win: boolean; chain: number; ended: boolean};
  circuit: {records: Record<string, {cleared: boolean; visited: boolean}>};
}

export function recordsTestStats(): PlayerRunStats {
  return {kills: 0, shots: 0, hits: 0, deaths: 0, wipes: 0, pickups: 0, prizeValue: 0, cash: 0, distance: 0,
    aliveTime: 0, vehicles: 0, bestChain: 0, prizes: {}};
}

export function recordsTestWorld(players = 1, records = true): RecordsTestWorld {
  return {
    seed: 1,
    config: {kind: records ? 'route' : 'practice', records, online: players > 1,
      players: Array.from({length: players}, (_, i) => ({name: `P${i + 1}`, perks: [], build: null}))},
    players: Array.from({length: players},
      (_, pid) => ({pid, connected: true, bonusCount: 0, stats: recordsTestStats()})),
    team: {score: 0, usedContinues: 0, win: false, chain: 0, ended: false},
    circuit: {records: {}},
  };
}

export const asRecordsWorld = (w: RecordsTestWorld): World => w as unknown as World;
export const recordsStatEvent = (stat: string, pid = 0, n = 1): SimEvent => ({k: 'stat', stat, pid, n});
export const recordsEndedEvent: SimEvent = {k: 'run', what: 'ended', won: false};

export function recordsTestIds(prefix = '00000000-0000-4000-8000-'): () => string {
  let n = 0;
  return () => `${prefix}${String(++n).padStart(12, '0')}`;
}

export function recordsTestStore(local: Storage = memoryStorage(), session: Storage = memoryStorage()): Store {
  return createStore(local, session);
}

// Locks shared by every "tab" of one test browser: held until the tab is closed.
export class RecordsTestLocks {
  readonly held: Record<string, string> = {};
  tab(name: string): StreamLocks & {close(): void} {
    return {
      hold: async lock => {
        if (this.held[lock]) return false;
        this.held[lock] = name;
        return true;
      },
      close: () => {
        for (const [lock, owner] of Object.entries(this.held)) if (owner === name) delete this.held[lock];
      },
    };
  }
}
