// Hit tests for shots: a moving point against a circle (bullets and enemy shots test the whole path they covered in
// a step, so fast shots never pass through a target), and which enemies a player's shot may hit at all.
import {ENEMY_SPAWN} from '../enemies/enemies.data.ts';
import type {Sim} from '../world/sim-context.ts';
import type {Enemy} from '../world/world-types.ts';

// Where along the move from (ax, ay) to (bx, by) a point first comes within r of (cx, cy): 0..1, or null.
export function sweepCircle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number,
  r: number): number | null {
  const fx = ax - cx, fy = ay - cy, c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0;
  const dx = bx - ax, dy = by - ay, a = dx * dx + dy * dy;
  if (a === 0) return null;
  const b = fx * dx + fy * dy, disc = b * b - a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a;
  return t >= 0 && t <= 1 ? t : null;
}

// An enemy a player's shot may hit: alive, not a boardable wreck, not still fading in, not already hit by this
// shot, and not one the room lets shots pass through (its shootable hook).
export function shootable(s: Sim, e: Enemy, skip: readonly number[] = []): boolean {
  if (e.dead || e.claimable || e.spawn > ENEMY_SPAWN.immune || skip.includes(e.id)) return false;
  return s.room?.shootable ? s.room.shootable(s, e) : true;
}
