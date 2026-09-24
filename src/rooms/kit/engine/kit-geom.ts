// Ray and segment tests for kit rooms: rays against circles and boxes, the nearest wall or prop along a ray, line of
// sight, safe positions and pushing a body out of walls.
import {clamp, distXY, type Vec} from '../../../core/core-api.ts';
import {BOUNDS, type Sim} from '../../../sim/sim-api.ts';
import type {Box, KitSurfaces, Prop, Surface} from '../kit-types.ts';

const NO_BOXES: readonly Box[] = [];
const NO_PROPS: readonly Prop[] = [];

// Distance along a unit direction to a circle: 0 when starting inside it, null on a miss.
export function rayToCircle(x: number, y: number, dx: number, dy: number, cx: number, cy: number,
  r: number): number | null {
  const ox = x - cx, oy = y - cy, b = ox * dx + oy * dy, c = ox * ox + oy * oy - r * r;
  if (c <= 0) return 0;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}

// Slab test: distance along a unit direction to a box grown by `pad`, 0 when starting inside, null on a miss.
export function rayToBox(x: number, y: number, dx: number, dy: number, b: Box, pad = 0): number | null {
  const span = {lo: 0, hi: Infinity};
  if (!slab(span, x, dx, b.x, b.w / 2 + pad) || !slab(span, y, dy, b.y, b.h / 2 + pad)) return null;
  return span.lo;
}

// Narrow [lo, hi] to where the ray is inside one axis' slab; false when it never is.
function slab(span: {lo: number; hi: number}, p: number, d: number, c: number, r: number): boolean {
  if (Math.abs(d) < 1e-8) return Math.abs(p - c) <= r;
  let a = (c - r - p) / d, z = (c + r - p) / d;
  if (a > z) { const t = a; a = z; z = t; }
  span.lo = Math.max(span.lo, a);
  span.hi = Math.min(span.hi, z);
  return span.lo <= span.hi;
}

// The room's walls near an area (every wall overlapping it, maybe more).
export function wallsNear(s: Sim, def: KitSurfaces, l: number, t: number, r: number, b: number): readonly Box[] {
  return def.walls?.(s, l, t, r, b) ?? NO_BOXES;
}

// The nearest wall or prop along a unit direction within `limit`, each grown by `pad`.
export function raySurface(s: Sim, def: KitSurfaces, x: number, y: number, dx: number, dy: number, limit: number,
  pad = 0): Surface {
  const out: Surface = {t: limit, box: null, prop: null};
  const ex = x + dx * limit, ey = y + dy * limit;
  for (const b of wallsNear(s, def, Math.min(x, ex) - pad, Math.min(y, ey) - pad, Math.max(x, ex) + pad,
    Math.max(y, ey) + pad)) {
    const t = rayToBox(x, y, dx, dy, b, pad);
    if (t !== null && t <= out.t) { out.t = t; out.box = b; out.prop = null; }
  }
  for (const p of def.props?.(s) ?? NO_PROPS) {
    const t = rayToCircle(x, y, dx, dy, p.x, p.y, p.r + pad);
    if (t !== null && t <= out.t) { out.t = t; out.prop = p; out.box = null; }
  }
  return out;
}

// True when no wall or prop lies between a and b.
export function visible(s: Sim, def: KitSurfaces, a: Vec, b: Vec): boolean {
  const d = distXY(a.x, a.y, b.x, b.y);
  if (d < 0.01) return true;
  const hit = raySurface(s, def, a.x, a.y, (b.x - a.x) / d, (b.y - a.y) / d, d - 0.01);
  return !hit.box && !hit.prop;
}

// Inside the arena by `r` and clear of every wall grown by `r`.
export function positionSafe(s: Sim, def: KitSurfaces, x: number, y: number, r = 10): boolean {
  if (x < BOUNDS.l + r || x > BOUNDS.r - r || y < BOUNDS.t + r || y > BOUNDS.b - r) return false;
  for (const b of wallsNear(s, def, x - r, y - r, x + r, y + r)) {
    if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(y - b.y) < b.h / 2 + r) return false;
  }
  return true;
}

// Move a round body by (dx, dy), one axis at a time, sliding along walls. Each overlap is pushed out on the side the
// body's centre is on, so a body never crosses a wall; an overlap the move did not cause (a teleport, a wall that
// moved) is pushed out along its smallest overlap.
export function moveBody(s: Sim, def: KitSurfaces, q: Vec & {r: number}, dx: number, dy: number): void {
  const walls = wallsNear(s, def, Math.min(q.x, q.x + dx) - q.r, Math.min(q.y, q.y + dy) - q.r,
    Math.max(q.x, q.x + dx) + q.r, Math.max(q.y, q.y + dy) + q.r);
  q.x += dx;
  pushOut(q, walls, dx !== 0 ? 'x' : null);
  q.y += dy;
  pushOut(q, walls, dy !== 0 ? 'y' : null);
}

function pushOut(q: Vec & {r: number}, walls: readonly Box[], axis: 'x' | 'y' | null): void {
  for (const b of walls) {
    const ox = b.w / 2 + q.r - Math.abs(q.x - b.x), oy = b.h / 2 + q.r - Math.abs(q.y - b.y);
    if (ox <= 0 || oy <= 0) continue;
    const along = axis ?? (ox < oy ? 'x' : 'y');
    if (along === 'x') q.x += q.x >= b.x ? ox : -ox;
    else q.y += q.y >= b.y ? oy : -oy;
  }
}

export interface Area { l: number; r: number; t: number; b: number }
const OPEN_AREA: Area = {l: 80, r: 880, t: 100, b: 460};

// A safe position (positionSafe) that, with `props`, is also clear of every prop grown by `r`.
export function spotClear(s: Sim, def: KitSurfaces, x: number, y: number, r: number, props = false): boolean {
  if (!positionSafe(s, def, x, y, r)) return false;
  return !props || !(def.props?.(s) ?? NO_PROPS).some(p => distXY(p.x, p.y, x, y) < p.r + r);
}

// The nearest clear spot to (x, y) inside `area`, searching rings outward (a gift, a pickup); the point clamped into
// the area when none is found. With `props`, props are obstacles too.
export function nearestSafe(s: Sim, def: KitSurfaces, x: number, y: number, r: number, area: Area = OPEN_AREA,
  props = false): Vec {
  const cx = clamp(x, area.l, area.r), cy = clamp(y, area.t, area.b);
  if (spotClear(s, def, cx, cy, r, props)) return {x: cx, y: cy};
  for (let ring = 1; ring <= 8; ring++) {
    for (let i = 0; i < 8; i++) {
      const [ux, uy] = RING_DIRS[i] as [number, number];
      const px = clamp(cx + ux * ring * 24, area.l, area.r), py = clamp(cy + uy * ring * 24, area.t, area.b);
      if (spotClear(s, def, px, py, r, props)) return {x: px, y: py};
    }
  }
  return {x: cx, y: cy};
}

const RING_DIRS: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7071, 0.7071],
  [-0.7071, 0.7071], [-0.7071, -0.7071], [0.7071, -0.7071]];
