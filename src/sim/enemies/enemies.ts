// Enemies: spawning at doors (or placed by the editor), the per-step update of every enemy (timers, boardable
// wrecks, burning, Heretic's stun, the room's own AI, the ordinary AI in enemy-ai.ts), separation, movement and
// contact with players (on foot they get hurt; drivers ram). Every enemy deals with the nearest living player it can
// see (a Sneaky player out of sight is not); with nobody in sight it waits where it is.
import {enemyHealthFactor, enemySpeedFactor} from '../contestant/challenge-cards.ts';
import {atan2, clamp, dist2, keepWhere, minBy, PI, pushCapped, TAU} from '../../core/core-api.ts';
import {vehicleIntro} from '../broadcast/broadcast.ts';
import {BURN_TICK, damageEnemy, isDemo, isVehicleType} from '../combat/combat.ts';
import {enemySlow} from '../perks/perks.ts';
import {hitPlayer, isAlive} from '../players/players.ts';
import {healthScale} from '../team/team.ts';
import {ramEnemy, stepClaimable} from '../vehicles/vehicles.ts';
import {COLORS, smoke, spark} from '../world/fx.ts';
import {LIMITS} from '../world/limits.ts';
import {nextId, randRange, tune, type Sim} from '../world/sim-context.ts';
import {BOUNDS, DOOR_SPOTS, newEnemyBase} from '../world/world-new.ts';
import type {EnemySpec} from '../rooms/room-contract.ts';
import type {Placement} from '../sim-types.ts';
import type {Enemy, Player} from '../world/world-types.ts';
import {ENEMY_MOTION, ENEMY_SPARKS, ENEMY_SPAWN, ENEMY_SPECS, ENEMY_WEAR} from './enemies.data.ts';
import {ENEMY_KEYS, enemyTypeKeys} from './enemies-tuning.ts';
import {steerEnemy, type Steer} from './enemy-ai.ts';
import {invalidateGrid, nearbyEnemies, rebuildGrid} from './grid.ts';

const ARENA_CENTRE = {x: 480, y: 280};

// [hp, speed, radius, value] for a type: the active room's own types first, then the ordinary ones (grunt if unknown).
export function enemySpec(s: Sim, type: string): EnemySpec {
  const own = s.room?.enemyTypes[type];
  if (own) return own;
  return (ENEMY_SPECS as Record<string, EnemySpec>)[type] ?? ENEMY_SPECS.grunt;
}

// Spawn an enemy at a door (0 N, 1 E, 2 S, 3 W), or at a placement (facing in degrees; no fade-in). Returns null when
// the list is full.
export function spawnEnemy(s: Sim, type: string, door = 0, placement: Placement | null = null): Enemy | null {
  const d = DOOR_SPOTS[door] ?? DOOR_SPOTS[0], vertical = door % 2 === 0;
  const offset = randRange(s, 'enemies', -25, 25);
  const e = newEnemyBase(nextId(s), type, d.sx + (vertical ? offset : 0), d.sy + (vertical ? 0 : offset));
  e.hpScale = isDemo(s) ? 1 : healthScale(s);
  applyEnemyStats(s, e, randRange(s, 'enemies', -6, 6));
  e.walk = randRange(s, 'enemies', 0, 10);
  e.shootT = randRange(s, 'enemies', 1.2, 2.1);
  e.seed = randRange(s, 'enemies', 0, TAU);
  e.spawn = ENEMY_SPAWN.time;
  if (placement) { e.x = placement.x; e.y = placement.y; e.spawn = 0; }
  e.heading = placement ? placement.facing * PI / 180 : atan2(ARENA_CENTRE.y - e.y, ARENA_CENTRE.x - e.x);
  e.aim = e.heading;
  e.room = s.room?.initEnemy?.(s, e) ?? null;
  if (!pushCapped(s.w.enemies, e, LIMITS.enemies)) return null;
  const doorState = s.w.doors[door as 0 | 1 | 2 | 3];
  // The door swings open and flashes, never cutting short a longer warning the arrivals already set.
  if (!placement && doorState) {
    doorState.timer = Math.max(doorState.timer, ENEMY_SPAWN.doorOpen);
    doorState.warn = Math.max(doorState.warn, ENEMY_SPAWN.doorWarn);
  }
  if (!isDemo(s) && isVehicleType(type)) vehicleIntro(s, type);
  invalidateGrid(s);
  return e;
}

// Base stats from the spec and tuning (enemy.<type>.hp/speed/radius/value and the enemy.hp/speed multipliers), the
// Challenge Cards that toughen or speed up enemies, and Time, What Is Time?, which slows them.
function applyEnemyStats(s: Sim, e: Enemy, speedJitter: number): void {
  const spec = enemySpec(s, e.type), k = enemyTypeKeys(e.type, spec);
  e.baseHp = tune(s, k.hp) * tune(s, ENEMY_KEYS.hp) * enemyHealthFactor(s);
  e.maxHp = e.baseHp * e.hpScale;
  e.hp = e.maxHp;
  e.speed = (tune(s, k.speed) + speedJitter) * tune(s, ENEMY_KEYS.speed) * enemySpeedFactor(s) * enemySlow(s);
  e.r = tune(s, k.radius);
  e.value = tune(s, k.value);
}

// Enemies still fighting (not dead, not a boardable wreck).
export function hostileCount(s: Sim): number {
  let n = 0;
  for (const e of s.w.enemies) if (!e.dead && !e.claimable) n++;
  return n;
}

export function stepEnemies(s: Sim): void {
  const demo = isDemo(s), frozen = !demo && tune(s, ENEMY_KEYS.freezeAI), list = s.w.enemies;
  rebuildGrid(s);
  for (let i = 0; i < list.length; i++) {
    const e = list[i] as Enemy;
    if (!e.dead) stepEnemy(s, e, demo, frozen);
  }
  keepWhere(list, e => !e.dead);
  invalidateGrid(s);
}

function stepEnemy(s: Sim, e: Enemy, demo: boolean, frozen: boolean): void {
  const dt = s.dt;
  e.hit = Math.max(0, e.hit - dt);
  e.spawn = Math.max(0, e.spawn - dt);
  e.ramT = Math.max(0, e.ramT - dt);
  e.walk += dt * e.speed * 0.16;
  if (e.claimable) { stepClaimable(s, e); return; }
  if (stepBurn(s, e) || frozen || stunned(s, e)) return;
  if (s.room?.enemyUpdate?.(s, e)) return;
  const target = enemyTarget(s, e);
  if (!target && !s.w.players.some(isAlive)) return;   // everyone is down: enemies wait
  if (target) e.target = target.pid;
  const m = target ? steerEnemy(s, e, target, demo) : {vx: 0, vy: 0, speed: 0};
  if (!m || e.dead) return;
  moveEnemy(s, e, m);
  smokeIfWrecked(s, e);
  if (!demo) touchPlayers(s, e);
}

// Heretic's lightning: a stunned enemy stands still, holds its fire and harms nobody, with sparks crackling over it.
function stunned(s: Sim, e: Enemy): boolean {
  if (e.stunT <= 0) return false;
  e.stunT = e.stunT - s.dt > 1e-9 ? e.stunT - s.dt : 0;
  if ((s.w.tick + e.id) % 9 === 0) spark(s, e.x, e.y - e.r, COLORS.cyan, 2, 45);
  return true;
}

// A badly damaged enemy vehicle smokes: close to destroyed, and to the band where the keys may be left inside.
function smokeIfWrecked(s: Sim, e: Enemy): void {
  if (!isVehicleType(e.type) || e.hp >= e.maxHp * ENEMY_WEAR.smokeBelow) return;
  if ((s.w.tick + e.id) % ENEMY_WEAR.smokeEvery) return;
  smoke(s, e.x - 5, e.y - 9, ENEMY_SPARKS.smoke, ENEMY_WEAR.smokeSize, ENEMY_WEAR.smokeLife, ENEMY_WEAR.smokeRise);
}

// The nearest living player in sight (a hidden Sneaky player is not), or none.
export function enemyTarget(s: Sim, e: Enemy): Player | undefined {
  return minBy(s.w.players.filter(p => isAlive(p) && !p.hidden), p => dist2(p, e));
}

// Burn ticks land every 0.2 s (every 12 steps) while the burn lasts. Returns true when the enemy died or was claimed.
function stepBurn(s: Sim, e: Enemy): boolean {
  if (e.burnT <= 0) return false;
  const n = s.w.tick + e.id;
  if (n % ENEMY_WEAR.emberEvery === 0) {
    spark(s, e.x + (n * 7) % 17 - 8, e.y - 2 - (n * 5) % 15, ENEMY_SPARKS.ember, 1, 35);
  }
  e.burnT = e.burnT - s.dt > 1e-9 ? e.burnT - s.dt : 0;
  e.burnTick -= s.dt;
  if (e.burnTick <= 1e-9) {
    e.burnTick = Math.max(e.burnTick + BURN_TICK, 0);
    damageEnemy(s, e, e.burnDmg * BURN_TICK, {kind: 'fire', owner: e.burnOwner, tick: true});
    if (e.dead || e.claimable) return true;
  }
  if (e.burnT <= 0) e.burnDmg = 0;
  return false;
}

// Enemies push apart from their neighbours (helicopters only from helicopters), then move; the room may move them
// itself (walls, mazes). Ordinary rooms keep them just inside the arena.
function moveEnemy(s: Sim, e: Enemy, m: Steer): void {
  let sx = 0, sy = 0;
  const air = e.type === 'helicopter';
  for (const o of nearbyEnemies(s, e.x, e.y)) {
    if (o === e || o.dead || o.claimable || (o.type === 'helicopter') !== air) continue;
    const ox = e.x - o.x, oy = e.y - o.y, d = Math.sqrt(ox * ox + oy * oy);
    const min = e.r + o.r + ENEMY_MOTION.separationGap;
    if (d > 0 && d < min) {
      const force = (min - d) / min * ENEMY_MOTION.separation;
      sx += ox / d * force; sy += oy / d * force;
    }
  }
  const dx = (m.vx * m.speed + sx) * s.dt, dy = (m.vy * m.speed + sy) * s.dt;
  if (s.room?.moveEnemy?.(s, e, dx, dy)) return;
  e.x = clamp(e.x + dx, BOUNDS.l - 2, BOUNDS.r + 2);
  e.y = clamp(e.y + dy, BOUNDS.t - 4, BOUNDS.b + 4);
}

// Contact once the fade-in is nearly over: every living ground player touching a ground enemy is hurt, or rams it
// when driving. Helicopters fly over everyone, and a helicopter pilot flies over everything.
function touchPlayers(s: Sim, e: Enemy): void {
  if (e.spawn > ENEMY_SPAWN.contact || e.type === 'helicopter') return;
  for (const q of s.w.players) {
    if (e.dead || e.claimable) return;
    if (!isAlive(q) || q.vehicle?.type === 'helicopter') continue;
    const reach = e.r + q.r;
    if (dist2(e, q) >= reach * reach) continue;
    if (q.vehicle) ramEnemy(s, q, e);
    else hitPlayer(s, q);
  }
}
