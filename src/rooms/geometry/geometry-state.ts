// Wars of Geometry's state shapes: the room part of the World and each enemy's part. Plain data only; the view reads
// them to draw (and guests would receive them in snapshots). Players need no room part here.
import type {Enemy, Sim} from '../../sim/sim-api.ts';
import {enemyRoom, roomState} from '../../sim/sim-api.ts';
import {GEO_SPECS, type GeoType} from './geometry.data.ts';

// An arrival marked on the floor: it appears at (x, y) when t reaches 0 (a Dev Mode mix override may name any type).
export interface GeoMark { type: string; x: number; y: number; t: number; side: number }

// The minigun ray fired this step (the shield judges a ray hit by its direction): origin, unit direction, the step,
// the shooter and the damage per hit.
export interface GeoRay { x: number; y: number; dx: number; dy: number; tick: number; pid: number; dmg: number }

// Presentation tuning the view reads (Dev Mode "Effects"): particle cap, life, grid strength, glow and spark count.
export interface GeoLook { cap: number; life: number; grid: number; glow: number; sparks: number }

export interface GeoRoom {
  epoch: number;        // the step the room was entered; the view clears its effects when it changes
  age: number;          // seconds since the room opened (the mix reads this, never the frozen Dev clock)
  t: number;            // the arrival clock
  seconds: number;      // arrival time for this visit
  closed: boolean;      // arrivals are over
  spawned: number;      // arrivals so far (splitter shards excluded)
  spawnT: number;       // until the next group is marked
  marks: GeoMark[];     // the marked group, waiting to appear
  markT: number;        // until the marked group appears
  supplyT: number;      // until the next weapon supply
  supplies: number;     // supplies dropped so far (the first is the room's gun)
  surge: boolean;       // a surge window is raising the target
  target: number;       // live-enemy target this step
  done: boolean;        // the room was cleared
  ray: GeoRay | null;   // the last hitscan ray (only its own step counts)
  look: GeoLook;
}

export interface GeoEnemy {
  gvx: number; gvy: number; // eased velocity
  age: number;              // seconds since it arrived (wander, weave, wiggle and spin)
  dash: number;             // repulsor: charge time left
  turn: number;             // repulsor: until the next charge warning
  active: boolean;          // black hole: switched on by a hit
  eat: number;              // black hole: enemies swallowed
  owner: number;            // black hole: who switched it on (kill credit)
  baseR: number;            // radius at spawn (a black hole grows as it eats)
  tail: number[];           // snake: link positions, x0, y0, x1, y1...
  grace: number;            // shard: harmless to touch for this long after a split
  placed: boolean;          // moved to its arrival edge (enemies spawned at a door by shared code move once)
}

export const GEO_ARRIVAL_SPAWN = 0.85; // seconds an arrival takes to form
export const GEO_SHOT_SAFE = 0.34;     // shared rule: an enemy cannot be damaged while spawn is above this

export function isGeoType(type: string): type is GeoType { return Object.hasOwn(GEO_SPECS, type); }
export function geoRoom(s: Sim): GeoRoom { return roomState<GeoRoom>(s); }
// The enemy's geometry part, or null for a type from outside this room (a Dev Mode override).
export function geoPart(e: Enemy): GeoEnemy | null {
  const g = enemyRoom<GeoEnemy | null>(e);
  return g && isGeoType(e.type) ? g : null;
}

export function newGeoRoom(epoch: number, seconds: number, look: GeoLook): GeoRoom {
  return {epoch, age: 0, t: 0, seconds, closed: false, spawned: 0, spawnT: 0.12, marks: [], markT: 0, supplyT: 2.5,
    supplies: 0, surge: false, target: 0, done: false, ray: null, look};
}

export function newGeoEnemy(e: Enemy, turn: number, tailLinks: number): GeoEnemy {
  const tail: number[] = [];
  if (e.type === 'geoSnake') for (let i = 0; i < tailLinks; i++) tail.push(e.x, e.y);
  return {gvx: 0, gvy: 0, age: 0, dash: 0, turn, active: false, eat: 0, owner: 0, baseR: e.r, tail, grace: 0,
    placed: false};
}

// Put a snake's whole tail back on its head (after a move to its arrival point).
export function resetGeoTail(g: GeoEnemy, x: number, y: number): void {
  for (let i = 0; i < g.tail.length; i += 2) { g.tail[i] = x; g.tail[i + 1] = y; }
}
