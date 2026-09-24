// Wars of Geometry combat rules: hit feedback and black-hole activation, deaths (bursts, splitter shards, the
// black-hole chain blast, drops and gems), snake tails and repulsor shields that stop shots, and gem pickups.
// Legacy: geoHit 536-541, geoEnemyDeath 567-591, geoFrontShield 659-665, geoTailBlocks 666-676, collect 1240.
import {clamp, cos, distXY, segmentDistance, sin, TAU} from '../../../core/core-api.ts';
import type {Bullet, Enemy, Pickup, Player, Sim} from '../../../sim/sim-api.ts';
import {
  addScore, bonusValue, BOUNDS, damageEnemy, emit, healthScale, hostileCount, nextId, rand, randPick, randRange,
  roomRecord, shake, sound, spawnEnemy, spawnPickup, tune,
} from '../../../sim/sim-api.ts';
import {GEO_ART, GEO_COLORS, GEO_DROPS, GEO_GUNS, type GeoType} from '../geometry.data.ts';
import {GEO_SHOT_SAFE, geoPart, geoRoom, type GeoEnemy} from '../geometry-state.ts';
import {GEO_ROOM_TUNE, GEO_TUNE} from '../geometry-tuning.ts';

const T = GEO_TUNE.keys;

// A seeded neon effect for the view. The seed comes from the step and the thing's id, so every screen agrees.
export function geoFx(s: Sim, name: string, x: number, y: number, id: number, a = 0, b = 0, color = ''): void {
  const seed = Math.imul((id + 1) ^ Math.imul(s.w.tick, 0x9e3779b1), 0x85ebca6b) >>> 0;
  emit(s, {k: 'fx', fx: 'room', name, x, y, seed, a, b, color});
}

// The angle an enemy is drawn at (from simulation time, so a burst matches the body it replaces).
export function geoAngle(e: Enemy, g: GeoEnemy, t: number): number {
  if (e.type === 'geoSnake' || e.type === 'geoRepulsor') return e.heading;
  if (e.type === 'geoDiamond') return sin(t * 1.8 + e.seed) * 0.12;
  return g.age * (e.type === 'geoWander' ? 1.8 : e.type === 'geoWeaver' ? 0.8 : 2.4) + e.seed;
}

// The damageEnemy hook: a front shield stops a small minigun hit (bullets are judged earlier, in geoBulletStep);
// the first hit that lands switches a black hole on.
export function geoDamage(s: Sim, e: Enemy, dmg: number, kind: string, owner: number): number | null {
  const g = geoPart(e);
  if (!g) return dmg;
  if (kind === 'normal' && dmg < 4 && shieldUp(s, e, g) && rayBlocked(s, e, dmg, owner)) {
    shieldFx(s, e);
    return null;
  }
  if (e.type === 'geoBlackhole' && !g.active) {
    g.active = true;
    g.owner = owner;
    geoFx(s, 'holeOn', e.x, e.y, e.id);
    sound(s, 'warning');
  }
  return dmg;
}

// The hitFx hook: neon sparks in the shape's colour replace the shared hit sparks on every landed hit.
export function geoHitFx(s: Sim, e: Enemy): boolean {
  if (!geoPart(e)) return false;
  geoFx(s, 'hit', e.x, e.y, e.id, 0, 0, GEO_COLORS[e.type as GeoType]);
  return true;
}

// The canTarget hook (touch aim assist): a sleeping black hole is chosen only when nothing else is left to shoot, so
// auto-fire never wakes one by accident, yet the last enemies can still be cleared.
export function geoCanTarget(s: Sim, _p: Player, target: Enemy): boolean {
  if (target.type !== 'geoBlackhole' || geoPart(target)?.active) return true;
  return !s.w.enemies.some(e => !e.dead && !e.claimable && e.spawn <= GEO_SHOT_SAFE && e.type !== 'geoBlackhole');
}

// The enemyDeath hook: the burst, then what this type leaves behind.
export function geoDeath(s: Sim, e: Enemy, noDrop: boolean, kind: string, owner: number): boolean {
  const g = geoPart(e);
  if (!g) return false;
  const hole = e.type === 'geoBlackhole', wipe = kind === 'nuke' || kind === 'wipe';
  const radius = hole ? 80 : kind === 'gravity' ? 14 : e.type === 'geoSpinner' ? 30 : 24;
  const name = `burst:${e.type}:${Math.round(e.r * 10) / 10}`;
  geoFx(s, name, e.x, e.y, e.id, geoAngle(e, g, s.w.t), radius, GEO_COLORS[e.type as GeoType]);
  shake(s, radius >= 65 ? 3.5 : 0.65);
  for (let i = 2; i < g.tail.length; i += 4) {
    geoFx(s, 'link', g.tail[i] ?? e.x, g.tail[i + 1] ?? e.y, e.id + i, 0, 0, GEO_COLORS.geoSnake);
  }
  if (e.type === 'geoSpinner' && !noDrop && kind !== 'gravity') splitShards(s, e);
  if (hole) {
    sound(s, 'boom');
    if (!wipe) holeBlast(s, e, g, owner);
  }
  if (!noDrop && s.w.config.kind !== 'demo') dropLoot(s, e);
  return true;
}

// A splitter breaks into shards that fly outward at once and cannot hurt anyone for a moment.
function splitShards(s: Sim, e: Enemy): void {
  const n = tune(s, T.children), cap = tune(s, GEO_ROOM_TUNE.keys.cap);
  for (let i = 0; i < n && hostileCount(s) < cap; i++) {
    const a = e.seed + i * TAU / Math.max(1, n);
    const x = clamp(e.x + cos(a) * 15, BOUNDS.l + 7, BOUNDS.r - 7), y = clamp(e.y + sin(a) * 15, BOUNDS.t + 7,
      BOUNDS.b - 7);
    const c = spawnEnemy(s, 'geoShard', i % 4, {x, y, facing: a});
    if (!c) break;
    c.x = x; c.y = y; c.spawn = 0; c.heading = c.aim = a;
    const cg = geoPart(c);
    if (cg) { cg.placed = true; cg.gvx = cos(a) * 180; cg.gvy = sin(a) * 180; cg.grace = 0.3; }
  }
}

// A destroyed black hole hits everything near it; another hole caught in the blast chains on.
function holeBlast(s: Sim, e: Enemy, g: GeoEnemy, owner: number): void {
  const reach = tune(s, T.blast) + Math.min(g.eat, 10) * 7, dmg = 20 * healthScale(s);
  for (const q of s.w.enemies.slice()) {
    if (!q.dead && q !== e && distXY(q.x, q.y, e.x, e.y) < reach) {
      damageEnemy(s, q, dmg, {noDrop: true, kind: 'gravity', owner});
    }
  }
}

function dropLoot(s: Sim, e: Enemy): void {
  const n = rand(s, 'geometry-drop');
  if (n < GEO_DROPS.gun) spawnPickup(s, randPick(s, 'geometry-drop', GEO_GUNS), e.x, e.y);
  else if (n < GEO_DROPS.shield) spawnPickup(s, 'shield', e.x, e.y);
  else if (n < GEO_DROPS.wipe) spawnPickup(s, 'nuke', e.x, e.y);
  if (s.w.pickups.length >= GEO_DROPS.gemCap) return;
  spawnPickup(s, 'geom', e.x + randRange(s, 'geometry-drop', -7, 7), e.y + randRange(s, 'geometry-drop', -7, 7),
    GEO_DROPS.gemTtl);
}

// The spawnPickup hook: a gem lands where its enemy died (anywhere on the floor), not in the shared prize box.
export function geoPlaceGem(s: Sim, type: string, x: number, y: number, ttl: number): boolean {
  if (type !== 'geom') return false;
  if (s.w.pickups.length >= GEO_DROPS.gemCap) return true;
  const id = nextId(s);
  s.w.pickups.push({id, type, x: clamp(x, BOUNDS.l + 8, BOUNDS.r - 8), y: clamp(y, BOUNDS.t + 8, BOUNDS.b - 8), t: ttl,
    max: ttl, bob: (id * 2.399963229728653) % TAU, collected: false, owner: -1});
  return true;
}

// The collect hook: a gem pays $65 (plus the prize bonus) and counts like the shared money pickups; only its
// sparks are the room's own. Other pickups follow the shared rules.
export function geoCollect(s: Sim, p: Player, item: Pickup): boolean {
  if (item.type !== 'geom') return false;
  item.collected = true;
  p.stats.pickups++;
  roomRecord(s).prizes++;
  s.w.team.prizes++;
  addScore(s, Math.round(GEO_DROPS.gemValue * (1 + bonusValue(s, p, 'prize'))), p.pid);
  sound(s, 'cash');
  geoFx(s, 'gem', item.x, item.y, item.id, 0, 0, GEO_ART.gemSpark);
  return true;
}

// Whether a shot can be stopped by tails and shields (rockets and flames pass).
const stoppable = (b: Bullet) => b.weapon !== 'rocket' && b.weapon !== 'flame';
const shieldUp = (s: Sim, e: Enemy, g: GeoEnemy) =>
  !e.dead && e.type === 'geoRepulsor' && e.spawn <= GEO_SHOT_SAFE && e.tell <= 0 && g.dash <= 0 && tune(s, T.shield);

// The bulletStep hook, before the shot moves: its path this step may end on a tail link or a front shield.
export function geoBulletStep(s: Sim, b: Bullet): boolean {
  if (b.dead || !stoppable(b)) return false;
  const from = {x: b.x, y: b.y}, to = {x: b.x + b.vx * s.dt, y: b.y + b.vy * s.dt};
  for (const e of s.w.enemies) {
    const g = geoPart(e);
    if (!g || e.dead) continue;
    if (g.tail.length && e.spawn <= 0 && hitsTail(g.tail, from, to, b.r + 4)) {
      b.dead = true;
      geoFx(s, 'tail', to.x, to.y, b.id, 0, 0, GEO_COLORS.geoSnake);
      return true;
    }
    if (shieldUp(s, e, g) && b.damage < 4 && !b.hitIds.includes(e.id) &&
      segmentDistance(e, from, to) < e.r + b.r && facesShield(e, -b.vx, -b.vy)) return blockShot(s, e, b);
  }
  return false;
}

// Links 0-2 overlap the head, so the head keeps a clean hit box.
function hitsTail(tail: number[], from: {x: number; y: number}, to: {x: number; y: number}, reach: number): boolean {
  for (let i = 6; i < tail.length; i += 2) {
    if (segmentDistance({x: tail[i] ?? 0, y: tail[i + 1] ?? 0}, from, to) < reach) return true;
  }
  return false;
}

// Something coming from direction (dx, dy) meets the shield when it is within about 68 degrees of the heading.
function facesShield(e: Enemy, dx: number, dy: number): boolean {
  const l = Math.sqrt(dx * dx + dy * dy);
  return l > 0 && (dx * cos(e.heading) + dy * sin(e.heading)) / l >= 0.38;
}

function shieldFx(s: Sim, e: Enemy): void {
  geoFx(s, 'shield', e.x + cos(e.heading) * 16, e.y + sin(e.heading) * 16, e.id, e.heading, 0, GEO_ART.shieldSpark);
  sound(s, 'click');
}

function blockShot(s: Sim, e: Enemy, b: Bullet): boolean {
  shieldFx(s, e);
  if (b.pierce > 0 && b.hitIds.length < 32) { b.hitIds.push(e.id); return false; }
  b.dead = true;
  return true;
}

// The rayTargets hook, called as the minigun fires: remember the ray, so the damage it deals can be judged.
export function geoRayTargets(s: Sim, owner: number, x: number, y: number, angle: number, _reach: number,
  dmg: number): void {
  const r = geoRoom(s);
  if (r) r.ray = {x, y, dx: cos(angle), dy: sin(angle), tick: s.w.tick, pid: owner, dmg};
}

// Is this hit the ray's (this step, this shooter, this damage, and e sits on the ray's line, so every enemy it
// pierces is judged) and did it come in against the shield?
function rayBlocked(s: Sim, e: Enemy, dmg: number, owner: number): boolean {
  const ray = geoRoom(s)?.ray;
  if (!ray || ray.tick !== s.w.tick || ray.pid !== owner || ray.dmg !== dmg) return false;
  const ex = e.x - ray.x, ey = e.y - ray.y, t = ex * ray.dx + ey * ray.dy, px = ex - ray.dx * t, py = ey - ray.dy * t;
  if (t < -e.r || px * px + py * py > (e.r + 3) * (e.r + 3)) return false;
  return facesShield(e, -ray.dx, -ray.dy);
}

// The rayWall hook: hitscan (and the flame's line of sight) stops at the first tail link past the head.
export function geoRayWall(s: Sim, x: number, y: number, angle: number, reach: number): number {
  const dx = cos(angle), dy = sin(angle);
  let best = reach;
  for (const e of s.w.enemies) {
    const g = geoPart(e);
    if (!g || e.dead || e.spawn > 0) continue;
    for (let i = 6; i < g.tail.length; i += 2) {
      const cx = (g.tail[i] ?? 0) - x, cy = (g.tail[i + 1] ?? 0) - y, t = cx * dx + cy * dy;
      const px = cx - dx * t, py = cy - dy * t, d2 = px * px + py * py;
      if (t > -5 && d2 < 25) best = Math.min(best, Math.max(0, t - Math.sqrt(25 - d2)));
    }
  }
  return best;
}
