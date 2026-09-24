// Enemies in kit rooms: placing them, the shared AI (chase, strafe, boss drift, telegraphed attacks, contact
// damage), the bullet fan every attack ends with, arrival waves and supply drops.
import {atan2, clamp, cos, distXY, sin, type Vec} from '../../../core/core-api.ts';
import {
  emitShot, hitPlayer, livingPlayers, nearestLiving, spawnEnemy, spawnPickup, tune, type Enemy, type Player,
  type Sim,
} from '../../../sim/sim-api.ts';
import type {AnyKitDef, KitEnemy, KitState} from '../kit-types.ts';
import {moveBody, positionSafe} from './kit-geom.ts';
import {kitEnemy, kitState, liveEnemies, SHARED_KEYS, typeTune} from './kit-state.ts';

const STRAFE_RANGE = 220, STRAFE_SLOW = 0.55;
const WINDUP = 0.55, BOSS_WINDUP = 0.8;
const FAN_STEP = 0.14, SHOT_SPEED = 155, BOSS_SHOT_SPEED = 12; // boss shots gain 12 speed per phase
const SHOT_CAP = 190;
const ARRIVAL_FADE = 0.65;

// Place a room enemy at (x, y); it fades in for 0.65 s (immune and idle meanwhile).
export function spawnAt(s: Sim, type: string, x: number, y: number): Enemy | null {
  const e = spawnEnemy(s, type, 0, {x, y, facing: 0});
  if (e) e.spawn = ARRIVAL_FADE;
  return e;
}

const isBoss = (def: AnyKitDef, e: Enemy) => e.type === def.boss;
const isGhost = (def: AnyKitDef, e: Enemy) => def.ghosts.includes(e.type);

// One enemy's step (the enemyUpdate hook). Always handles the enemy.
export function kitEnemyUpdate(s: Sim, def: AnyKitDef, e: Enemy): boolean {
  const k = kitEnemy(e), dt = s.dt, st = kitState(s);
  k.age += dt;
  k.pause = Math.max(0, k.pause - dt);
  k.hitCD = Math.max(0, k.hitCD - dt);
  if (!st || e.spawn > 0 || st.ready > 0 || s.w.phase !== 'combat' || k.pause > 0) return true;
  if (tune(s, SHARED_KEYS.freezeAI)) return true;
  if (isGhost(def, e) && k.held >= 0) return true;
  if (isGhost(def, e) && k.weak > 0) {
    k.weak = Math.max(0, k.weak - dt);
    if (k.weak === 0) e.hp = Math.max(e.hp, e.maxHp * 0.5);
    return true;
  }
  const target = nearestLiving(s, e.x, e.y);
  if (!target) return true;
  e.target = target.pid;
  const a = atan2(target.y - e.y, target.x - e.x), d = distXY(e.x, e.y, target.x, target.y);
  e.aim = a;
  moveEnemy(s, def, e, k, target, a, d);
  attackClock(s, def, e, k, target, a);
  if (d < e.r + target.r && !def.dodges?.(s, target)) hitPlayer(s, target);
  return true;
}

function moveEnemy(s: Sim, def: AnyKitDef, e: Enemy, k: KitEnemy, target: Player, a: number, d: number): void {
  let speed = e.speed * (def.enemyTick?.(s, e, target) ?? 1);
  let dir: Vec = {x: cos(a), y: sin(a)};
  if (isBoss(def, e)) {
    const [fa, fb, amp] = def.bossPath;
    dir = {x: cos(k.age * fa), y: amp * sin(k.age * fb)};
  } else {
    if (def.strafers.includes(e.type) && d < STRAFE_RANGE) { dir = {x: -sin(a), y: cos(a)}; speed *= STRAFE_SLOW; }
    if (def.steer) {
      const steered = def.steer(s, e, target, dir);
      if (steered) dir = steered; else speed = 0;
    }
  }
  const dx = dir.x * speed * s.dt, dy = dir.y * speed * s.dt;
  if (def.moveEnemy?.(s, e, dx, dy)) return;
  if (isGhost(def, e)) { e.x = clamp(e.x + dx, 65, 895); e.y = clamp(e.y + dy, 80, 470); return; }
  moveBody(s, def, e, dx, dy);
  e.x = clamp(e.x, 50 + e.r, 910 - e.r);
  e.y = clamp(e.y, 66 + e.r, 494 - e.r);
}

// The attack clock: when it runs out the enemy locks its aim and winds up; the attack fires when the windup ends.
function attackClock(s: Sim, def: AnyKitDef, e: Enemy, k: KitEnemy, target: Player, a: number): void {
  e.shootT -= s.dt * tune(s, SHARED_KEYS.frequency) * typeTune(s, e.type, 'frequency');
  if (k.windup > 0) {
    k.windup = Math.max(0, k.windup - s.dt);
    if (k.windup === 0) kitAttack(s, def, e, target);
  } else if (e.shootT <= 0) {
    const boss = isBoss(def, e);
    k.windup = boss ? BOSS_WINDUP : WINDUP;
    e.heading = a;
    e.shootT = boss ? tune(s, def.keys.bossReload) - 0.55 * k.phase : def.reload[e.type] ?? 2.8;
  }
}

// An attack: the room's own part first, then a fan of shots along the locked aim.
export function kitAttack(s: Sim, def: AnyKitDef, e: Enemy, target: Player): void {
  const st = kitState(s);
  if (!st || st.stage === 'clear' || !tune(s, SHARED_KEYS.enemyFire)) return;
  if (def.attack?.(s, e, target)) return;
  const phase = kitEnemy(e).phase, boss = isBoss(def, e);
  const count = boss ? 3 + 2 * phase : def.volley[e.type] ?? 1;
  fireFan(s, e, e.heading, count, FAN_STEP, boss ? SHOT_SPEED + BOSS_SHOT_SPEED * phase : SHOT_SPEED);
}

// `count` shots spread `step` radians apart around `angle`.
export function fireFan(s: Sim, e: Enemy, angle: number, count: number, step: number, speed: number): void {
  const v = speed * tune(s, SHARED_KEYS.bulletSpeed) * typeTune(s, e.type, 'bulletSpeed');
  for (let i = 0; i < count; i++) {
    if (s.w.shots.length > SHOT_CAP) return;
    const a = angle + (i - (count - 1) / 2) * step;
    emitShot(s, e.x, e.y, cos(a) * v, sin(a) * v, 'normal', e.type);
  }
}

// Arrival waves: every waveEvery seconds (bossWaveEvery once the boss is up) while fewer than `cap` enemies live.
export function stepWaves(s: Sim, def: AnyKitDef, st: KitState): void {
  if (st.spawnStopped || tune(s, SHARED_KEYS.spawnStop) || tune(s, SHARED_KEYS.freezeAI)) return;
  st.spawnT -= s.dt;
  if (st.spawnT > 0 || liveEnemies(s) >= tune(s, def.keys.cap)) return;
  const boss = st.stage === 'boss';
  st.wave++;
  const count = Math.round(tune(s, boss ? def.keys.bossWaveSize : def.keys.waveSize));
  for (let i = 0; i < count; i++) {
    const spot = def.waveSpot ? def.waveSpot(s, st.wave, i)
      : {x: 90 + ((st.wave * 197 + i * 227) % 770), y: i % 2 ? 100 : 450};
    if (!spot) continue;
    const e = spawnAt(s, def.waves[i === count - 1 ? 1 : 0], spot.x, spot.y);
    if (e) def.afterSpawn?.(s, e, st.wave, i);
  }
  st.spawnT = tune(s, boss ? def.keys.bossWaveEvery : def.keys.waveEvery);
}

// Supply drops: beside a living player every supplyEvery seconds; every third is a shield, the rest the room gun.
export function stepSupplies(s: Sim, def: AnyKitDef, st: KitState): void {
  if (!tune(s, SHARED_KEYS.supplies)) return;
  st.supplyT -= s.dt;
  const living = livingPlayers(s);
  if (st.supplyT > 0 || !living.length) return;
  const n = st.supplies++, q = living[n % living.length] as Player;
  let spot = {x: clamp(q.x + 54, 80, 880), y: clamp(q.y, 100, 460)};
  if (!positionSafe(s, def, spot.x, spot.y, 12)) spot = {x: q.x, y: q.y};
  const type = n % 3 === 0 ? 'shield' : def.supply?.(s, n) ?? tune(s, def.keys.gun);
  spawnPickup(s, type, spot.x, spot.y, 25);
  st.supplyT = tune(s, def.keys.supplyEvery);
}
