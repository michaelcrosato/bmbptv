// The keep's contract: walls, sight lines, pathing and the small helpers the Gauntlet's other parts share.
// Signatures only; the bodies live beside this file.
import type {Vec} from '../../../core/core-api.ts';
import type {Enemy, Pickup, Player, Sim} from '../../../sim/sim-api.ts';
import type {GntBody, GntRect, GntRoom} from '../gauntlet-state.ts';
import * as common from './gauntlet-common.ts';
import * as flow from './gauntlet-flow.ts';
import * as walls from './gauntlet-walls.ts';

// Walls: the solid set for the open gates (mask 1 gold gate, 2 flanks, 4 crown).
export const gntGateMask: (room: GntRoom | null) => number = walls.gntGateMask;
export const gntWalls: (s: Sim) => readonly GntRect[] = walls.gntWalls;
export const gntWallsFor: (mask: number) => readonly GntRect[] = walls.gntWallsFor;
export const gntIntersects: (x: number, y: number, r: number, w: GntRect) => boolean = walls.gntIntersects;
export const gntBlockedIn: (walls: readonly GntRect[], x: number, y: number, r?: number) => boolean =
  walls.gntBlockedIn;
// The nearest free spot for a circle of radius r (default 10).
export const gntSafe: (s: Sim, x: number, y: number, r?: number) => Vec = walls.gntSafe;
// Sliding movement; ghosts pass through walls.
export const gntMove: (s: Sim, q: GntBody, dx: number, dy: number, ghost?: boolean) => void = walls.gntMove;
// Distance along a unit direction to the first wall grown by pad, capped at limit.
export const gntRay: (s: Sim, x: number, y: number, dx: number, dy: number, limit?: number, pad?: number) => number =
  walls.gntRay;
export const gntVisible: (s: Sim, a: Vec, b: Vec, pad?: number) => boolean = walls.gntVisible;
// Heading toward a target around walls.
export const gntFlow: (s: Sim, q: GntBody, target: Vec) => number = flow.gntFlow;

// Helpers.
export const gntBurst: (s: Sim, x: number, y: number, color: string, power?: number) => void = common.gntBurst;
export const gntRing: (s: Sim, x: number, y: number, r: number, color: string) => void = common.gntRing;
export const gntDrop: (s: Sim, type: string, x: number, y: number, ttl?: number) => Pickup | null = common.gntDrop;
export const gntMark: (s: Sim, type: string, at: Vec, r: number, t: number, cap: number) => void = common.gntMark;
export const gntSpawn: (s: Sim, type: string, x: number, y: number) => Enemy | null = common.gntSpawn;
export const gntLiveCount: (s: Sim) => number = common.gntLiveCount;
export const gntTarget: (s: Sim, e: Enemy) => Player | undefined = common.gntTarget;
export const gntInPlay: (s: Sim) => Player[] = common.gntInPlay;
// The shared room clear, with its prizes moved out of walls.
export const gntClearWave: (s: Sim) => void = common.gntClearWave;
