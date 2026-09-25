// The two guns without projectiles. The minigun is a ray that hits instantly (Particular levels and Penetrator
// Rounds pierce one more enemy each); the flame thrower is a cone that burns (Pyromaniac and AOE Farmer reach
// farther). Rooms join through rayWall (the first wall or blocking object along a direction, also used for the flame's
// line of sight), rayTargets and coneTargets (their own objects).
import {angleDiff, asin, atan2, cos, sin, type Vec} from '../../core/core-api.ts';
import {damageBoss, damageEnemy, igniteEnemy} from '../combat/combat.ts';
import {shootable} from '../combat/hit-tests.ts';
import {aoeBonus, gunBoost} from '../perks/perks.ts';
import {bonusValue} from '../rewards/rewards.ts';
import {emit, tune, type Sim} from '../world/sim-context.ts';
import {spark} from '../world/fx.ts';
import {BOUNDS} from '../world/world-new.ts';
import type {Boss, Enemy, Player, WeaponId} from '../world/world-types.ts';
import {WEAPON_KEYS} from './weapons-tuning.ts';
import {MUZZLE, RAY_COLORS} from './weapons.data.ts';

// One trigger pull of one gun: what it is, its level, damage per hit, the power behind it, where it starts and how
// many more enemies its shots pass through (Penetrator Rounds).
export interface GunShot { type: WeaponId; level: number; damage: number; power: number; angle: number; x: number;
  y: number; pierce: number }

const RAY_PAD = 2;                     // the ray's hit circle is this much larger than an enemy
const ARENA_W = BOUNDS.r - BOUNDS.l, ARENA_H = BOUNDS.b - BOUNDS.t;
const ARENA_DIAGONAL = Math.sqrt(ARENA_W * ARENA_W + ARENA_H * ARENA_H);

// Distance along a unit direction to a circle, 0 when starting inside it, null on a miss.
export function rayCircle(x: number, y: number, dx: number, dy: number, cx: number, cy: number,
  r: number): number | null {
  const ox = x - cx, oy = y - cy, b = ox * dx + oy * dy, c = ox * ox + oy * oy - r * r;
  if (c <= 0) return 0;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}

// Distance along a unit direction to the arena bounds.
export function rayWallDistance(x: number, y: number, dx: number, dy: number): number {
  let d = ARENA_DIAGONAL;
  if (dx > 0.0001) d = Math.min(d, (BOUNDS.r - x) / dx); else if (dx < -0.0001) d = Math.min(d, (BOUNDS.l - x) / dx);
  if (dy > 0.0001) d = Math.min(d, (BOUNDS.b - y) / dy); else if (dy < -0.0001) d = Math.min(d, (BOUNDS.t - y) / dy);
  return Math.max(0, d);
}

// The boss while it can be hit: in its fight phase and not during a phase break (shots pass through it then, as
// bullets do).
function bossTarget(s: Sim): Boss | null {
  const b = s.w.boss;
  return b && !b.dead && s.w.phase === 'boss' && b.transitionT <= 0 ? b : null;
}

// How far a ray from (x, y) travels before a wall: the arena, then the room's walls and blockers.
function rayReach(s: Sim, x: number, y: number, angle: number, reach: number): number {
  const room = s.room?.rayWall?.(s, x, y, angle, reach);
  return room === undefined ? reach : Math.max(0, Math.min(reach, room));
}

// The minigun. Returns 1 (one shot fired).
export function fireRay(s: Sim, p: Player, shot: GunShot): number {
  const {x, y, angle} = shot, dx = cos(angle), dy = sin(angle), range = tune(s, WEAPON_KEYS['minigun.range']);
  const reach = rayReach(s, x, y, angle, range > 0 ? Math.min(range, rayWallDistance(x, y, dx, dy))
    : rayWallDistance(x, y, dx, dy));
  const pierced: number[] = [];
  let hitAny = false;
  for (let n = 0; n < shot.level + shot.pierce; n++) {
    let nearest = reach, target: Enemy | null = null, boss = false;
    for (const e of s.w.enemies) {
      if (!shootable(s, e, pierced)) continue;
      const t = rayCircle(x, y, dx, dy, e.x, e.y, e.r + RAY_PAD);
      if (t !== null && t < nearest) { nearest = t; target = e; }
    }
    const b = bossTarget(s);
    if (b) {
      const t = rayCircle(x, y, dx, dy, b.x, b.y, b.r);
      if (t !== null && t < nearest) { nearest = t; target = null; boss = true; }
    }
    if (n === 0) s.room?.rayTargets?.(s, p.pid, x, y, angle, nearest, shot.damage);
    const ex = x + dx * nearest, ey = y + dy * nearest, start = Math.min(MUZZLE.tracer, nearest);
    if (target) damageEnemy(s, target, shot.damage, {kind: 'normal', owner: p.pid});
    else if (boss) damageBoss(s, shot.damage, p.pid);
    const hit = !!target || boss;
    hitAny ||= hit;
    spark(s, ex, ey, hit ? RAY_COLORS.hit : RAY_COLORS.miss, hit ? 4 : 2, hit ? 115 : 75);
    emit(s, {k: 'fx', fx: 'tracer', x: x + dx * start, y: y + dy * start, ex, ey, color: RAY_COLORS.tracer});
    if (!target) break;
    pierced.push(target.id);
  }
  if (hitAny) countHit(s, p);
  return 1;
}

// Is (tx, ty) with radius r inside the cone from (x, y) toward `angle`?
export function inCone(x: number, y: number, angle: number, half: number, reach: number, target: Vec,
  r: number): boolean {
  const dx = target.x - x, dy = target.y - y, d = Math.sqrt(dx * dx + dy * dy);
  if (d >= reach + r) return false;
  return Math.abs(angleDiff(angle, atan2(dy, dx))) < half + asin(Math.min(1, r / Math.max(d, 1)));
}

// The flame thrower. Returns 1 (one shot fired).
export function fireCone(s: Sim, p: Player, shot: GunShot): number {
  const {x, y, angle, level} = shot;
  const spec = bonusValue(s, p, 'specialization'), perks = 1 + gunBoost(s, p, 'flame') + aoeBonus(s, p);
  const reach = tune(s, WEAPON_KEYS['flame.range']) * (1 + 0.25 * (level - 1)) * (1 + spec) * perks;
  const half = tune(s, WEAPON_KEYS['flame.angle']) * (1 + 0.15 * (level - 1));
  let hitAny = false;
  for (const e of s.w.enemies) {
    if (!shootable(s, e) || !inCone(x, y, angle, half, reach, e, e.r) || !canSee(s, x, y, e)) continue;
    ignite(s, p, e, level, shot.power);
    damageEnemy(s, e, shot.damage, {kind: 'fire', owner: p.pid});
    hitAny = true;
  }
  const b = bossTarget(s);
  if (b && inCone(x, y, angle, half, reach, b, b.r)) {
    damageBoss(s, tune(s, WEAPON_KEYS['flame.bossDamage']) * shot.power, p.pid);
    hitAny = true;
  }
  s.room?.coneTargets?.(s, p.pid, x, y, angle, half, reach, shot.damage);
  emit(s, {k: 'fx', fx: 'flame', x: x + cos(angle) * MUZZLE.flame, y: y + sin(angle) * MUZZLE.flame, angle,
    spread: half, reach});
  if (hitAny) countHit(s, p);
  return 1;
}

// Flames stop at the room's walls: the enemy must be closer than the first wall in its direction.
function canSee(s: Sim, x: number, y: number, e: Enemy): boolean {
  if (!s.room?.rayWall) return true;
  const dx = e.x - x, dy = e.y - y, d = Math.sqrt(dx * dx + dy * dy);
  return s.room.rayWall(s, x, y, atan2(dy, dx), d) >= d - e.r;
}

// Set an enemy burning (combat owns the burn rule: a stronger flame takes over, a spent burn starts fresh).
function ignite(s: Sim, p: Player, e: Enemy, level: number, power: number): void {
  const time = tune(s, WEAPON_KEYS['flame.burn']) * (1 + 0.25 * (level - 1));
  const burn = tune(s, WEAPON_KEYS['flame.burnDamage']) * power * tune(s, WEAPON_KEYS['flame.burnPower']);
  igniteEnemy(s, e, time, burn, p.pid);
}

// A trigger pull that touched anything counts one hit (accuracy is hits per shot, never above 100%).
function countHit(s: Sim, p: Player): void {
  p.stats.hits++;
  s.w.team.hits++;
}
