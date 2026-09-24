// Floor hazards that hurt players: air-strike marks, furnace blasts, the House's marks. Each shows a warning ring for
// its fuse, then strikes once: an explosion that hits every ground player whose centre is inside the ring
// (helicopter pilots fly over it). Hazards never hurt enemies.
import {dist2, keepWhere, pushCapped} from '../../core/core-api.ts';
import {hitPlayer, isAlive} from '../players/players.ts';
import {decal, explodeFx} from '../world/fx.ts';
import {LIMITS} from '../world/limits.ts';
import {nextId, type Sim} from '../world/sim-context.ts';
import type {Hazard} from '../world/world-types.ts';

const STRIKE_COLOR = '#fc99a1';

export interface HazardSpec {
  x: number; y: number; r: number;
  fuse: number;          // seconds of warning before it strikes
  type?: string;         // what it looks like: 'mark' (default), 'heat', 'bossMark', or a room's own
  damage?: number;       // the hit amount passed to hitPlayer (rooms with hit points read it)
  source?: string;       // who placed it, for records and rooms
}

// Place a hazard. Returns null when the list is full.
export function addHazard(s: Sim, spec: HazardSpec): Hazard | null {
  const fuse = Math.max(0, spec.fuse);
  const h: Hazard = {id: nextId(s), type: spec.type ?? 'mark', x: spec.x, y: spec.y, r: spec.r, t: fuse, max: fuse,
    warn: fuse, damage: spec.damage ?? 25, hit: false, source: spec.source ?? 'room'};
  return pushCapped(s.w.hazards, h, LIMITS.hazards) ? h : null;
}

export function stepHazards(s: Sim): void {
  for (const h of s.w.hazards) {
    if (h.hit) continue;
    h.t -= s.dt;
    if (h.t <= 0) strike(s, h);
  }
  keepWhere(s.w.hazards, h => !h.hit);
}

function strike(s: Sim, h: Hazard): void {
  h.hit = true;
  h.t = 0;
  explodeFx(s, h.x, h.y, h.r, STRIKE_COLOR);
  decal(s, h.x, h.y, 1);
  for (const p of s.w.players) {
    if (isAlive(p) && p.vehicle?.type !== 'helicopter' && dist2(p, h) < h.r * h.r) hitPlayer(s, p, h.damage);
  }
}
