// The ring's geometry: the six cover blocks stop movement, bullets, sight lines, blasts and pickups. Rays, safe
// spots, sliding movement and shot travel all test against the constant RING_COVER boxes. Exact math only.
import {clamp, cos, dist2, minBy, sin, type Vec} from '../../../core/core-api.ts';
import {BOUNDS} from '../../../sim/sim-api.ts';
import {RING_COVER} from '../ringfall.data.ts';
import type {RingShot} from '../ringfall-state.ts';

export interface RingBody { x: number; y: number; r: number }
interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

export function ringInside(x: number, y: number, b: Box, r = 0): boolean {
  return Math.abs(x - b.x) < b.w / 2 + r && Math.abs(y - b.y) < b.h / 2 + r;
}
export function ringInCover(x: number, y: number, r: number): boolean {
  for (const b of RING_COVER) if (ringInside(x, y, b, r)) return true;
  return false;
}

// Slab test of (x, y) + t (dx, dy) against the box grown by `expand`: the entry t (0 when starting inside), or -1.
export function ringRectRay(x: number, y: number, dx: number, dy: number, b: Box, expand = 0): number {
  let near = -Infinity, far = Infinity;
  const slab = (p: number, d: number, lo: number, hi: number): boolean => {
    if (Math.abs(d) < 1e-8) return p >= lo && p <= hi;
    const a = (lo - p) / d, c = (hi - p) / d;
    near = Math.max(near, Math.min(a, c));
    far = Math.min(far, Math.max(a, c));
    return true;
  };
  if (!slab(x, dx, b.x - b.w / 2 - expand, b.x + b.w / 2 + expand)) return -1;
  if (!slab(y, dy, b.y - b.h / 2 - expand, b.y + b.h / 2 + expand)) return -1;
  return far >= Math.max(near, 0) ? Math.max(0, near) : -1;
}

// True when cover (grown by r) stands between a and b.
export function ringBlocked(a: Vec, b: Vec, r = 0): boolean {
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const box of RING_COVER) {
    const t = ringRectRay(a.x, a.y, dx, dy, box, r);
    if (t >= 0 && t < 0.999) return true;
  }
  return false;
}

// The nearest spot to (x, y) inside the walls and clear of cover for a body of radius r.
export function ringSafe(x: number, y: number, r = 12): Vec {
  x = clamp(x, BOUNDS.l + r, BOUNDS.r - r);
  y = clamp(y, BOUNDS.t + r, BOUNDS.b - r);
  for (let k = 0; k < 5; k++) {
    for (const b of RING_COVER) {
      if (!ringInside(x, y, b, r + 1)) continue;
      const here = {x, y}, moves = [{x: b.x - b.w / 2 - r - 2, y}, {x: b.x + b.w / 2 + r + 2, y},
        {x, y: b.y - b.h / 2 - r - 2}, {x, y: b.y + b.h / 2 + r + 2}];
      const best = minBy(moves, m => dist2(m, here)) as Vec;
      x = best.x; y = best.y;
    }
  }
  return {x, y};
}

// Move in steps of at most 7 units, each axis separately, so bodies slide along cover.
export function ringMove(q: RingBody, dx: number, dy: number, clamped = true): void {
  const steps = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / 7));
  for (let i = 0; i < steps; i++) {
    const nx = q.x + dx / steps, ny = q.y + dy / steps;
    if (!ringInCover(nx, q.y, q.r)) q.x = nx;
    if (!ringInCover(q.x, ny, q.r)) q.y = ny;
  }
  if (!clamped) return;
  q.x = clamp(q.x, BOUNDS.l + q.r, BOUNDS.r - q.r);
  q.y = clamp(q.y, BOUNDS.t + q.r, BOUNDS.b - q.r);
}

// Distance along a ray to the first cover block, or `reach` when clear.
export function ringRayReach(x: number, y: number, angle: number, reach: number): number {
  const dx = cos(angle), dy = sin(angle);
  let best = reach;
  for (const b of RING_COVER) {
    const t = ringRectRay(x, y, dx, dy, b);
    if (t >= 0 && t < best) best = t;
  }
  return best;
}

// Where a circle of radius rb moving from (px, py) to (x, y) first touches the circle (cx, cy, r): the distance
// along the move, or -1 when it misses.
export function ringSegmentHit(px: number, py: number, x: number, y: number, rb: number, cx: number, cy: number,
  r: number): number {
  const dx = x - px, dy = y - py, len = Math.sqrt(dx * dx + dy * dy), rr = r + rb;
  const fx = px - cx, fy = py - cy, c = fx * fx + fy * fy - rr * rr;
  if (c <= 0) return 0;
  if (len < 0.001) return -1;
  const b = (fx * dx + fy * dy) / len, disc = b * b - c;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t >= 0 && t <= len ? t : -1;
}

// Move a shot one step, stopping at the first cover block (grown by its radius) or the arena edge.
// Returns whether it hit a wall.
export function ringTravel(b: RingShot, dt: number): boolean {
  b.px = b.x; b.py = b.y;
  const dx = b.vx * dt, dy = b.vy * dt;
  let stop = 1;
  for (const box of RING_COVER) {
    const t = ringRectRay(b.x, b.y, dx, dy, box, b.r);
    if (t >= 0 && t < stop) stop = t;
  }
  if (dx !== 0) stop = Math.min(stop, ((dx > 0 ? BOUNDS.r : BOUNDS.l) - b.x) / dx);
  if (dy !== 0) stop = Math.min(stop, ((dy > 0 ? BOUNDS.b : BOUNDS.t) - b.y) / dy);
  stop = clamp(stop, 0, 1);
  b.x += dx * stop; b.y += dy * stop; b.t -= dt;
  return stop < 0.999;
}
