// Shots in kit rooms. Player bullets and enemy shots are swept along their whole step, so nothing passes through a
// wall, a prop or a thin enemy: a bullet stops at the first wall or prop and hits every enemy before it in order.
// Rockets blast on impact, on timeout and at the arena edge (80% there), as in every room. Splash damage only reaches
// what the blast can see. Rays (minigun) and cones (flame) touch props as well.
import {clamp, cos, distXY, len, pushCapped, sin} from '../../../core/core-api.ts';
import {
  BOUNDS, damageEnemy, explodeFx, hitPlayer, isAlive, tune, type Bullet, type Enemy, type Shot, type Sim,
} from '../../../sim/sim-api.ts';
import type {AnyKitDef, Surface} from '../kit-types.ts';
import {rayToCircle, raySurface, visible} from './kit-geom.ts';
import {kitState, SHARED_KEYS, SPAWN_IMMUNE} from './kit-state.ts';

const HIT_IDS = 32;          // a bullet remembers this many enemies it passed through
const EDGE_BLAST = 48 / 61;  // a rocket that times out or leaves the arena blasts smaller and weaker
const EDGE_DAMAGE = 0.8;

const isRocket = (b: Bullet) => b.weapon === 'rocket' || b.type === 'rocket';
const outside = (x: number, y: number) => x < BOUNDS.l || x > BOUNDS.r || y < BOUNDS.t || y > BOUNDS.b;

export function rocketRadius(s: Sim, b: Bullet): number {
  return tune(s, SHARED_KEYS.rocketBlast) * (1 + 0.3 * (b.level - 1)) * (b.blastScale || 1);
}

// A player bullet's step (the bulletStep hook). Always handles the bullet.
export function kitBulletStep(s: Sim, def: AnyKitDef, b: Bullet): boolean {
  if (b.dead) return true;
  b.px = b.x; b.py = b.y;
  const speed = len(b.vx, b.vy), reach = speed * s.dt, pad = b.r || 2;
  const nx = speed ? b.vx / speed : 0, ny = speed ? b.vy / speed : 0;
  const surface = raySurface(s, def, b.x, b.y, nx, ny, reach, pad);
  const hits: {e: Enemy; t: number}[] = [];
  for (const e of s.w.enemies) {
    if (e.dead || e.claimable || e.spawn > SPAWN_IMMUNE || b.hitIds.includes(e.id)) continue;
    if (s.room?.shootable && !s.room.shootable(s, e)) continue;
    const t = rayToCircle(b.x, b.y, nx, ny, e.x, e.y, e.r + pad);
    if (t !== null && t <= surface.t) hits.push({e, t});
  }
  hits.sort((a, c) => a.t - c.t);
  for (const {e, t} of hits) {
    if (b.dead) break;
    moveAlong(b, nx, ny, t);
    if (!b.hitIds.length) countHit(s, b.owner); // one hit per shot, however many it pierces
    if (isRocket(b)) {
      b.dead = true;
      kitBlast(s, def, b.x, b.y, rocketRadius(s, b), b.damage, b.owner);
    } else {
      damageEnemy(s, e, b.damage, {kind: 'normal', owner: b.owner});
      pushCapped(b.hitIds, e.id, HIT_IDS);
      if (b.pierce > 0) b.pierce--; else b.dead = true;
    }
    trail(s, def, b.px, b.py, b.x, b.y, false, true); // after the damage: a hit is judged on the floor as it was
  }
  if (b.dead) return true;
  moveAlong(b, nx, ny, surface.t);
  trail(s, def, b.px, b.py, b.x, b.y, false, !!(surface.box || surface.prop));
  if (surface.box || surface.prop) {
    b.dead = true;
    hitSurface(s, def, surface, b.damage || 1, b.owner, nx, ny);
    if (isRocket(b)) kitBlast(s, def, b.x, b.y, rocketRadius(s, b), b.damage, b.owner);
    return true;
  }
  b.t -= s.dt;
  if (b.t <= 0 || outside(b.x, b.y)) {
    b.dead = true;
    if (isRocket(b)) {
      kitBlast(s, def, clamp(b.x, 65, 895), clamp(b.y, 75, 482), rocketRadius(s, b) * EDGE_BLAST,
        b.damage * EDGE_DAMAGE, b.owner);
    }
  }
  return true;
}

// Move along the step's ray from the step's start (px, py).
function moveAlong(b: {px: number; py: number; x: number; y: number}, nx: number, ny: number, t: number): void {
  b.x = b.px + nx * t;
  b.y = b.py + ny * t;
}

// The room marks a shot's path (Paint the Town inks it); nothing is marked once the room is clear.
function trail(s: Sim, def: AnyKitDef, x0: number, y0: number, x1: number, y1: number, hostile: boolean,
  hit: boolean): void {
  if (def.trail && kitState(s)?.stage !== 'clear') def.trail(s, x0, y0, x1, y1, hostile, hit);
}

function countHit(s: Sim, owner: number): void {
  s.w.team.hits++;
  const p = s.w.players[owner];
  if (p) p.stats.hits++;
}

// An enemy shot's step (the shotStep hook): it stops at walls and props and hits the first player on its path.
export function kitShotStep(s: Sim, def: AnyKitDef, shot: Shot): boolean {
  if (shot.dead) return true;
  const x0 = shot.x, y0 = shot.y, speed = len(shot.vx, shot.vy), reach = speed * s.dt, pad = shot.r || 2;
  const nx = speed ? shot.vx / speed : 0, ny = speed ? shot.vy / speed : 0;
  const surface = raySurface(s, def, x0, y0, nx, ny, reach, pad);
  let near = surface.t, target = null;
  for (const p of s.w.players) {
    if (!isAlive(p) || def.dodges?.(s, p)) continue;
    const t = rayToCircle(x0, y0, nx, ny, p.x, p.y, p.r + pad);
    if (t !== null && t <= near) { near = t; target = p; }
  }
  shot.x = x0 + nx * near;
  shot.y = y0 + ny * near;
  trail(s, def, x0, y0, shot.x, shot.y, true, !!(target || surface.box || surface.prop));
  if (target) {
    shot.dead = true;
    if (!def.guard?.(s, target, shot, x0, y0)) hitPlayer(s, target);
    return true;
  }
  if (surface.box || surface.prop) { shot.dead = true; return true; }
  shot.t -= s.dt;
  if (shot.t <= 0 || outside(shot.x, shot.y)) shot.dead = true;
  return true;
}

// A shot, ray or flame reached a wall or prop.
export function hitSurface(s: Sim, def: AnyKitDef, hit: Surface, dmg: number, owner: number, dx: number,
  dy: number): void {
  if (hit.prop) def.hitProp?.(s, hit.prop, dmg, owner, dx, dy);
}

// A player's blast (the splash hook): its look and sound, then every enemy it can see, then the room's reaction.
export function kitBlast(s: Sim, def: AnyKitDef, x: number, y: number, r: number, dmg: number,
  owner: number): boolean {
  explodeFx(s, x, y, r);
  const at = {x, y};
  for (const e of [...s.w.enemies]) {
    if (e.dead || distXY(e.x, e.y, x, y) >= r + e.r || !visible(s, def, at, e)) continue;
    damageEnemy(s, e, dmg, {kind: 'normal', owner});
  }
  if (kitState(s)?.stage !== 'clear') def.onSplash?.(s, x, y, r, dmg, owner); // not once the blast cleared the room
  return true;
}

// How far a ray travels before a wall or prop (the rayWall hook; the minigun and the flame's line of sight).
export function kitRayWall(s: Sim, def: AnyKitDef, x: number, y: number, angle: number, reach: number): number {
  return raySurface(s, def, x, y, cos(angle), sin(angle), reach, 2).t;
}

// A minigun ray ended at `reach`: the prop it stopped at takes the hit (the rayTargets hook).
export function kitRayTargets(s: Sim, def: AnyKitDef, owner: number, x: number, y: number, angle: number,
  reach: number, dmg: number): void {
  const dx = cos(angle), dy = sin(angle), hit = raySurface(s, def, x, y, dx, dy, reach + 0.1, 2);
  hitSurface(s, def, hit, dmg, owner, dx, dy);
}

// A flame cone licks the first prop along its centre and both edges, for a small flat hit (the coneTargets hook).
export function kitConeTargets(s: Sim, def: AnyKitDef, owner: number, x: number, y: number, angle: number,
  half: number, reach: number): void {
  for (const off of [-half * 0.85, 0, half * 0.85]) {
    const dx = cos(angle + off), dy = sin(angle + off), hit = raySurface(s, def, x, y, dx, dy, reach);
    hitSurface(s, def, hit, FLAME_PROP_DAMAGE, owner, dx, dy);
  }
}

const FLAME_PROP_DAMAGE = 0.6;
