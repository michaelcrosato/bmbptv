// The step context every simulation function receives: the World plus what the step was given (tuning, rooms) and
// the events it returns. Nothing else: no clock, page, sound or storage.
import type {RngState} from '../../core/core-api.ts';
import {makeStream, nextFloat, nextInt, nextPick, nextRange} from '../../core/core-api.ts';
import type {TuningKey, TuningTable, TuningValue} from '../../tuning/tuning-api.ts';
import {tv} from '../../tuning/tuning-api.ts';
import type {SimEvent} from '../events.ts';
import type {RoomRegistry} from '../rooms/room-contract.ts';
import type {Sim} from '../sim-types.ts';
import type {World} from './world-types.ts';

export type {Sim} from '../sim-types.ts';

export const STEP = 1 / 60;

export function makeSim(w: World, tuning: TuningTable, rooms: RoomRegistry, events: SimEvent[] = []): Sim {
  return {w, tuning, rooms, room: rooms.get(w.circuit.current) ?? null, events, dt: STEP,
    cache: {grid: null, perksRoom: null, perksOn: true}};
}

// Tuning value for this run.
export function tune<T extends TuningValue>(s: Sim, key: TuningKey<T>): T { return tv(s.tuning, key); }

export function emit(s: Sim, event: SimEvent): void {
  if (s.w.config.kind === 'demo' && (event.k === 'sound' || event.k === 'voice' || event.k === 'crowd')) return;
  if (s.events.length < 2000) s.events.push(event);
}

// The named random stream for a system or room, created on first use from the run seed.
export function stream(s: Sim, name: string): RngState {
  let st = s.w.rng[name];
  if (!st) { st = makeStream(s.w.seed, name); s.w.rng[name] = st; }
  return st;
}
export function rand(s: Sim, name: string): number { return nextFloat(stream(s, name)); }
export function randRange(s: Sim, name: string, lo: number, hi: number): number {
  return nextRange(stream(s, name), lo, hi);
}
export function randInt(s: Sim, name: string, lo: number, hi: number): number {
  return nextInt(stream(s, name), lo, hi);
}
export function randPick<T>(s: Sim, name: string, items: readonly T[]): T { return nextPick(stream(s, name), items); }

export function nextId(s: Sim): number { return ++s.w.nextId; }
