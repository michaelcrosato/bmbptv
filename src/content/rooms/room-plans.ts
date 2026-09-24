// Spawn plans: how a combat room paces its arrivals. A data room's plan is built from its catalogue row plus its
// profile and mix rows (spawn-plans.data.ts); the room editor writes whole plans with this same shape.
import type {DoorSide} from '../room-entry.ts';

// adaptive: arrivals keep the room near a target count; schedule: timed wave rows; layout: placed enemies only.
export type PlanMode = 'adaptive' | 'schedule' | 'layout';

// Seconds of arrivals, the live-enemy target (early, late), the active cap, the base group and its interval.
export interface SpawnProfile {
  seconds: number; target: readonly [number, number]; cap: number; burst: number; interval: number;
}

export interface PlanMixRow { type: string; weight: number; from: number }     // weighted pick from slot `from` on
export interface PlanOverride { type: string; at: number; every: number }    // a fixed type at slot `at` (repeating)
export interface PlanWave {
  at: number; every: number; until: number; type: string; count: number; doors: readonly DoorSide[];
}
export interface PlanEnemy { type: string; x: number; y: number; facing: number } // placed; facing in degrees

export interface SpawnPlan {
  mode: PlanMode;
  duration: number; target: readonly [number, number]; cap: number; burst: number; interval: number;
  startDelay: number;       // seconds before the first group
  warning: number;          // a group's door lights up this long before it arrives
  surge: boolean;           // 4 s of every 12, and the last 10 s, raise the target
  adaptivePace: boolean;    // refill a thin room faster, slow down a crowded one
  doors: readonly DoorSide[]; doorMode: 'cycle' | 'random'; doorBatch: number;
  avoidPlayer: boolean;     // never open a door right beside a player when another door is free
  cycle: number;            // spawn slots before the mix repeats
  mix: readonly PlanMixRow[]; overrides: readonly PlanOverride[]; waves: readonly PlanWave[];
  initialEnemies: readonly PlanEnemy[];
  supplies: boolean; supplyInterval: number; hazardInterval: number;
}

// A data room's mix as written in data: [enemy, weight, first slot] rows, [enemy, slot, repeat every] override rows,
// and how many consecutive arrivals share a door before the next door in the pattern takes over.
export interface MixData {
  mix: readonly (readonly [string, number, number])[];
  overrides?: readonly (readonly [string, number, number])[];
  doorBatch?: number;
}

// The fixed pacing fields every shipped plan uses.
export interface PlanDefaults {
  startDelay: number; warning: number; surge: boolean; adaptivePace: boolean; doorMode: 'cycle' | 'random';
  avoidPlayer: boolean; supplies: boolean; supplyInterval: number;
}
