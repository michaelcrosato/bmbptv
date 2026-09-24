// The keep's walls: which are solid now (fixed walls, outer stone, closed gates), circle tests, free-spot search,
// sliding movement and wall rays for sight lines. Everything here is exact and depends only on its inputs.
import {clamp, cos, sin, TAU, type Vec} from '../../../core/core-api.ts';
import {BOUNDS, type Sim} from '../../../sim/sim-api.ts';
import {GNT_GATES, GNT_OUTER_WALLS, GNT_WALLS} from '../gauntlet.data.ts';
import type {GntBody, GntRect, GntRoom} from '../gauntlet-state.ts';

// Open-gate mask: 1 gold gate, 2 flank gates, 4 crown gate. Each of the eight wall sets is built once.
export function gntGateMask(room: GntRoom | null): number {
  return room ? (room.gate ? 1 : 0) | (room.flanks ? 2 : 0) | (room.crown ? 4 : 0) : 0;
}
const BIT: Record<string, number> = {gate: 1, flanks: 2, crown: 4};
const WALL_SETS: readonly (readonly GntRect[])[] = [0, 1, 2, 3, 4, 5, 6, 7].map(mask =>
  [...GNT_WALLS, ...GNT_OUTER_WALLS, ...GNT_GATES.filter(g => !(mask & (BIT[g.key] ?? 0)))]);

export function gntWallsFor(mask: number): readonly GntRect[] { return WALL_SETS[mask & 7] as readonly GntRect[]; }
// The gates a unit of radius r may walk through: the King (the only big unit) never takes the side gates. They
// open onto a corridor too narrow for him, where he would wedge himself out of reach.
export function gntMaskFor(room: GntRoom | null, r: number): number { return gntGateMask(room) & (r > 18 ? 5 : 7); }
export function gntWalls(s: Sim): readonly GntRect[] { return gntWallsFor(gntGateMask(s.w.room as GntRoom | null)); }

export function gntIntersects(x: number, y: number, r: number, w: GntRect): boolean {
  const nx = clamp(x, w.x, w.x + w.w), ny = clamp(y, w.y, w.y + w.h);
  return (x - nx) * (x - nx) + (y - ny) * (y - ny) < r * r;
}
function hitsWall(walls: readonly GntRect[], x: number, y: number, r: number): boolean {
  for (const w of walls) if (gntIntersects(x, y, r, w)) return true;
  return false;
}
export function gntBlockedIn(walls: readonly GntRect[], x: number, y: number, r = 10): boolean {
  return x < BOUNDS.l || x > BOUNDS.r || y < BOUNDS.t || y > BOUNDS.b || hitsWall(walls, x, y, r);
}

// Twenty search directions, starting at +x, exactly as the legacy ring search.
const RING = Array.from({length: 20}, (_, k) => ({x: cos(k * TAU / 20), y: sin(k * TAU / 20)}));

// The nearest free spot for a circle of radius r: the point itself, else rings 8 units apart.
export function gntSafe(s: Sim, x: number, y: number, r = 10): Vec {
  const walls = gntWalls(s);
  x = clamp(x, BOUNDS.l + r / 4, BOUNDS.r - r / 4);
  y = clamp(y, BOUNDS.t + r / 4, BOUNDS.b - r / 4);
  if (!gntBlockedIn(walls, x, y, r)) return {x, y};
  for (let rad = 8; rad < 900; rad += 8) {
    for (const d of RING) {
      const nx = x + d.x * rad, ny = y + d.y * rad;
      if (!gntBlockedIn(walls, nx, ny, r)) return {x: nx, y: ny};
    }
  }
  return {x: 480, y: 420};
}

// Move a unit, sub-stepped and axis by axis so it slides along walls. Ghosts pass through walls.
export function gntMove(s: Sim, q: GntBody, dx: number, dy: number, ghost = false): void {
  if (ghost) {
    q.x = clamp(q.x + dx, BOUNDS.l, BOUNDS.r);
    q.y = clamp(q.y + dy, BOUNDS.t, BOUNDS.b);
    return;
  }
  const r = q.r || 10, walls = gntWallsFor(gntMaskFor(s.w.room as GntRoom | null, r));
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 7));
  dx /= steps;
  dy /= steps;
  for (let i = 0; i < steps; i++) {
    if (!hitsWall(walls, q.x + dx, q.y, r)) q.x += dx;
    if (!hitsWall(walls, q.x, q.y + dy, r)) q.y += dy;
  }
  q.x = clamp(q.x, BOUNDS.l, BOUNDS.r);
  q.y = clamp(q.y, BOUNDS.t, BOUNDS.b);
  // A spawn or a test jump can leave a unit inside a wall: recover once, never through a wall while moving.
  if (hitsWall(walls, q.x, q.y, r)) Object.assign(q, gntSafe(s, q.x, q.y, r));
}

// Slab test for one axis: narrows [lo, hi] or reports a miss.
function slab(o: number, d: number, min: number, max: number, range: {lo: number; hi: number}): boolean {
  if (Math.abs(d) < 0.00001) return o >= min && o <= max;
  let t1 = (min - o) / d, t2 = (max - o) / d;
  if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
  range.lo = Math.max(range.lo, t1);
  range.hi = Math.min(range.hi, t2);
  return true;
}

// Distance along the unit direction (dx, dy) to the first wall grown by pad, capped at limit (0 inside a wall).
export function gntRayIn(walls: readonly GntRect[], x: number, y: number, dx: number, dy: number, limit = 2000,
  pad = 0): number {
  let nearest = limit;
  const range = {lo: 0, hi: 0};
  for (const w of walls) {
    range.lo = 0;
    range.hi = nearest;
    if (!slab(x, dx, w.x - pad, w.x + w.w + pad, range)) continue;
    if (!slab(y, dy, w.y - pad, w.y + w.h + pad, range)) continue;
    if (range.lo <= range.hi && range.hi >= 0) nearest = Math.min(nearest, Math.max(0, range.lo));
  }
  return nearest;
}
export function gntRay(s: Sim, x: number, y: number, dx: number, dy: number, limit = 2000, pad = 0): number {
  return gntRayIn(gntWalls(s), x, y, dx, dy, limit, pad);
}

// Line of sight between two points, with walls grown by pad.
export function gntVisibleIn(walls: readonly GntRect[], a: Vec, b: Vec, pad = 0): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
  return d < 0.01 || gntRayIn(walls, a.x, a.y, dx / d, dy / d, d, pad) >= d - 0.1;
}
export function gntVisible(s: Sim, a: Vec, b: Vec, pad = 0): boolean { return gntVisibleIn(gntWalls(s), a, b, pad); }
