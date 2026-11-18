// Wars of Geometry arrivals: the adaptive clock (a target count that rises over the room, surge windows, a cap),
// the arrival mix, where arrivals appear (marked on the floor first), weapon supplies and the room clear.
// Legacy: updateEncounter 1460-1499 with the geometry profile, chooseGeoEnemy 558-566, initGeoEnemy 546-557.
import {DEV_DOOR_PATTERNS} from '../../../content/content-api.ts';
import {atan2, clamp, cos, distXY, lineRef, sin, TAU} from '../../../core/core-api.ts';
import type {Enemy, Sim, Side} from '../../../sim/sim-api.ts';
import {
  BOUNDS, caption, clearWave, COLORS, DOOR_SPOTS, floatText, hostileCount, livingPlayers, rand, randPick, randRange,
  spawnEnemy, spawnPickup, tune,
} from '../../../sim/sim-api.ts';
import {GEO_GUNS, GEO_MIX, GEO_SPECIALS, type GeoType} from '../geometry.data.ts';
import {
  GEO_ARRIVAL_SPAWN, geoPart, geoRoom, resetGeoTail, type GeoEnemy, type GeoRoom,
} from '../geometry-state.ts';
import {GEO_CHOICE_TUNE, GEO_ROOM_TUNE, GEO_SHARED_TUNE} from '../geometry-tuning.ts';

const RT = GEO_ROOM_TUNE.keys, CH = GEO_CHOICE_TUNE.keys, SH = GEO_SHARED_TUNE;
const ALL_SIDES: readonly Side[] = [0, 1, 2, 3];
// Arrival edges sit inside the real walls: west/east x, north/south y, and the span along each edge.
const EDGE = {w: BOUNDS.l + 60, e: BOUNDS.r - 60, n: BOUNDS.t + 60, s: BOUNDS.b - 60,
  x0: BOUNDS.l + 88, x1: BOUNDS.r - 88, y0: BOUNDS.t + 78, y1: BOUNDS.b - 78};
const HOLE_BOX = {x0: 130, x1: 830, y0: 120, y1: 440}; // black holes land away from the walls
const PLAYER_GAP = 145, HOLE_GAP = 125;

export function geoCountAlive(s: Sim, type: string): number {
  let n = 0;
  for (const e of s.w.enemies) if (!e.dead && e.type === type) n++;
  return n;
}

// The next arrival's type. Specials come at fixed arrival numbers; the rest is a weighted pick by room time.
export function chooseGeoType(s: Sim, index: number): GeoType {
  const t = geoRoom(s)?.age ?? 0;
  for (const sp of GEO_SPECIALS) {
    if (t > sp.after && index % sp.every === sp.at && geoCountAlive(s, sp.type) < sp.alive) return sp.type;
  }
  let row: (typeof GEO_MIX)[number] = GEO_MIX[0];
  for (const m of GEO_MIX) if (t > m.from) row = m;
  let total = 0;
  for (const [, w] of row.weights) total += w;
  let n = rand(s, 'geometry-mix') * total;
  for (const [type, w] of row.weights) { if (n < w) return type; n -= w; }
  return 'geoDiamond';
}

// A spot on the given edge, clear of players and black holes (the last try is used if none is clear).
export function placeGeoArrival(s: Sim, side: number, type: string): {x: number; y: number} {
  const party = livingPlayers(s), holes = s.w.enemies.filter(q => !q.dead && q.type === 'geoBlackhole');
  let x = 480, y = 280;
  for (let i = 0; i < 24; i++) {
    x = side === 3 ? EDGE.w : side === 1 ? EDGE.e : randRange(s, 'geometry-place', EDGE.x0, EDGE.x1);
    y = side === 0 ? EDGE.n : side === 2 ? EDGE.s : randRange(s, 'geometry-place', EDGE.y0, EDGE.y1);
    if (type === 'geoBlackhole') { x = clamp(x, HOLE_BOX.x0, HOLE_BOX.x1); y = clamp(y, HOLE_BOX.y0, HOLE_BOX.y1); }
    const cx = x, cy = y;
    if (party.every(p => distXY(cx, cy, p.x, p.y) > PLAYER_GAP) &&
      holes.every(q => distXY(cx, cy, q.x, q.y) > HOLE_GAP)) break;
  }
  return {x, y};
}

// Doors take turns (Dev Mode may name the doors); a door right beside a player hands its arrival to a door at least
// 150 away from everyone.
function arrivalSide(s: Sim, index: number): Side {
  const doors = DEV_DOOR_PATTERNS[tune(s, CH.doors)] ?? ALL_SIDES, party = livingPlayers(s);
  let side = (doors[index % doors.length] ?? 0) as Side;
  const near = (d: number) => party.reduce((m, p) => Math.min(m, distXY(p.x, p.y, DOOR_SPOTS[d]?.x ?? 0,
    DOOR_SPOTS[d]?.y ?? 0)), Infinity);
  if (near(side) < 92) {
    const other = doors.filter(d => near(d) >= 150);
    if (other.length) side = other[index % other.length] as Side;
  }
  return side;
}

// A Dev Mode type instead of the room's mix: the shared override first, then this room's own choice.
function forcedType(s: Sim): string {
  const shared = tune(s, SH.override);
  return shared && shared !== 'room' ? shared : tune(s, CH.mix);
}

// Spawn an arrival (or any geometry enemy) at a point, forming for `spawn` seconds.
export function spawnGeoAt(s: Sim, type: string, x: number, y: number, side: number, spawn: number): Enemy | null {
  const e = spawnEnemy(s, type, side, {x, y, facing: 0});
  if (!e) return null;
  e.x = x; e.y = y; e.spawn = spawn;
  e.heading = e.aim = atan2(280 - y, 480 - x);
  if (type === 'geoBlackhole') e.speed = 0;
  const g = geoPart(e);
  if (g) { g.placed = true; resetGeoTail(g, x, y); }
  return e;
}

// An enemy that shared code spawned at a door moves to its arrival edge once (legacy initGeoEnemy).
export function placeGeoDoorArrival(s: Sim, e: Enemy, g: GeoEnemy): void {
  g.placed = true;
  let side = 0, best = Infinity;
  DOOR_SPOTS.forEach((d, i) => { const n = distXY(e.x, e.y, d.sx, d.sy); if (n < best) { best = n; side = i; } });
  const at = placeGeoArrival(s, side, e.type);
  e.x = at.x; e.y = at.y; e.spawn = Math.max(e.spawn, GEO_ARRIVAL_SPAWN);
  e.heading = e.aim = atan2(280 - at.y, 480 - at.x);
  if (e.type === 'geoBlackhole') e.speed = 0;
  resetGeoTail(g, at.x, at.y);
}

export function closeArrivals(s: Sim, r: GeoRoom): void {
  r.t = r.seconds; r.closed = true; r.marks = [];
  caption(s, lineRef('wave.no_more'), 4);
  floatText(s, lineRef('wave.last_enemies'), 480, 210, COLORS.gold, 1);
}

// Mark a group on the floor; it appears when the warning runs out.
function markGroup(s: Sim, r: GeoRoom, amount: number): void {
  const warning = tune(s, SH.warning);
  const forced = forcedType(s);
  for (let i = 0; i < amount; i++) {
    const side = arrivalSide(s, r.spawned + i);
    const type = forced !== 'room' && forced ? forced : chooseGeoType(s, r.spawned + i);
    const at = placeGeoArrival(s, side, type), door = s.w.doors[side];
    r.marks.push({type, x: at.x, y: at.y, t: warning, side});
    door.warn = Math.max(door.warn, warning + 0.1);
    door.timer = Math.max(door.timer, warning + 0.4);
  }
  r.markT = warning;
}

// The marked group appears, under the cap. A player standing on a mark moves that arrival along its edge.
function landMarks(s: Sim, r: GeoRoom, cap: number): void {
  let live = hostileCount(s);
  for (const m of r.marks) {
    if (live >= cap) break;
    let {x, y} = m;
    if (livingPlayers(s).some(p => distXY(x, y, p.x, p.y) < 100)) ({x, y} = placeGeoArrival(s, m.side, m.type));
    if (!spawnGeoAt(s, m.type, x, y, m.side, GEO_ARRIVAL_SPAWN)) break;
    r.spawned++; live++;
  }
  r.marks = [];
}

export function stepGeoArrivals(s: Sim, r: GeoRoom): void {
  if (r.closed || tune(s, SH.stop)) return;
  const dt = s.dt, cap = tune(s, RT.cap), rate = Math.max(0.1, tune(s, SH.rate));
  if (!tune(s, SH.freeze)) r.t = Math.min(r.seconds, r.t + dt);
  if (r.t >= r.seconds - 1e-7) { closeArrivals(s, r); return; }
  const low = Math.min(cap, tune(s, RT.low)), high = Math.max(low, Math.min(cap, tune(s, RT.high)));
  r.surge = tune(s, SH.surge) && (r.t % 12 >= 8 || r.seconds - r.t <= 10);
  r.target = Math.round(low + (high - low) * r.t / r.seconds) + (r.surge ? 6 : 0);
  if (r.marks.length) {
    r.markT -= dt;
    for (const m of r.marks) m.t = r.markT;
    if (r.markT <= 0) landMarks(s, r, cap);
    return;
  }
  const live = hostileCount(s), thin = live < r.target * 0.55;
  r.spawnT -= dt;
  if (thin) r.spawnT = Math.min(r.spawnT, 0.14 / rate);
  if (r.spawnT > 0) return;
  if (live >= cap) { r.spawnT = 0.2; return; }
  markGroup(s, r, Math.min(cap - live, tune(s, RT.burst) + (r.surge ? 2 : 0) + (thin ? 2 : 0)));
  const pace = live < r.target ? 0.6 : live > r.target * 1.3 ? 1.3 : 1;
  r.spawnT = tune(s, RT.interval) / rate * pace;
}

// A weapon drop near a player (in co-op, a random living player): the room's gun first, then a random gun every
// supply interval.
export function dropGeoSupply(s: Sim, type: string, ttl: number): void {
  const party = livingPlayers(s), p = party.length > 1 ? randPick(s, 'geometry-drop', party) : party[0];
  if (!p) return;
  const a = randRange(s, 'geometry-drop', 0, TAU), d = randRange(s, 'geometry-drop', 75, 140);
  spawnPickup(s, type, clamp(p.x + cos(a) * d, 150, 815), clamp(p.y + sin(a) * d, 135, 421), ttl);
}

export function stepGeoSupplies(s: Sim, r: GeoRoom): void {
  if (!tune(s, SH.supplies)) return;
  r.supplyT -= s.dt;
  if (r.supplyT > 0) return;
  dropGeoSupply(s, r.supplies === 0 ? tune(s, CH.gun) || 'rapid' : randPick(s, 'geometry-drop', GEO_GUNS), 17);
  r.supplies++;
  r.supplyT = tune(s, RT.supply);
}

// Cleared: arrivals are over, nothing hostile is left or marked, and someone is alive.
export function checkGeoClear(s: Sim, r: GeoRoom): void {
  if (!r.closed || r.done || r.marks.length || hostileCount(s) > 0 || !livingPlayers(s).length) return;
  r.done = true;
  clearWave(s);
}
