// Small shared shapes of the simulation, types only, so contracts can publish them without pulling in bodies.
import type {TuningTable} from '../tuning/tuning-api.ts';
import type {SimEvent} from './events.ts';
import type {RoomRegistry, RoomSim} from './rooms/room-contract.ts';
import type {Enemy, WeaponId, World} from './world/world-types.ts';

// The step context every simulation function receives: the World plus what the step was given, and its events.
export interface Sim {
  readonly w: World;
  readonly tuning: TuningTable;
  readonly rooms: RoomRegistry;
  room: RoomSim | null;          // the active plug-in room, or null in a data room (entering a room updates it)
  readonly events: SimEvent[];
  readonly dt: number;           // seconds per step (1/60)
  readonly cache: SimCache;      // derived from the World during this step; never saved
}

// Per-step lookups rebuilt from the World (for example the enemy grid). Never part of the World. perksRoom: the room
// perksOn was worked out for (every bonus asks whether perks work in the current room).
export interface SimCache { grid: Record<string, Enemy[]> | null; perksRoom: string | null; perksOn: boolean }

// What a run's steps share. Dev Mode tuning commands replace the table between steps.
export interface StepContext { tuning: TuningTable; readonly rooms: RoomRegistry }

// tick: a burn's damage over time, not a hit.
export interface DamageOpts { noDrop?: boolean; kind?: string; owner?: number; tick?: boolean }

export interface BulletSpec {
  owner: number; x: number; y: number; vx: number; vy: number; angle: number; type: string; weapon: WeaponId;
  t: number; r: number; damage: number; level?: number; pierce?: number; bounce?: number; blastScale?: number;
}

export interface Placement { x: number; y: number; facing: number }
