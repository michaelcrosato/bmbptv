// One step of The House in its intro and fight: rolling in, the three phases' attacks, drifting, body contact and
// infantry reinforcements. Each phase replaces the previous pattern; the team size never changes the pattern.
import {atan2, clamp, cos, dist, norm, PI, sin, TAU} from '../../core/core-api.ts';
import {
  emitShot, hitPlayer, hostileCount, livingPlayers, nearestLiving, nextId, shake, sound, spark, spawnEnemy, tune,
} from '../../sim/sim-api.ts';
import type {Boss, Player, Sim} from '../../sim/sim-api.ts';
import {houseAttacks, syncHouseHealth, type HouseAttacks} from './house-boss.ts';
import {HOUSE_BOSS} from './house-tuning.ts';
import {HOUSE_SHARED_KEYS} from './house-tuning.data.ts';
import {HOUSE_BOX, HOUSE_FIRE_SCALE, HOUSE_MARK_CAP, HOUSE_PULSE_SLOTS as PULSE_SLOTS, HOUSE_RAM_SECONDS, HOUSE_TEMPO}
  from './house.data.ts';

const K = HOUSE_BOSS.keys;

export function houseTempo(b: Boss): number { return HOUSE_TEMPO[clamp(b.phase, 1, 3) - 1] ?? 1; }

// How fast attack timers run: shot frequency tuning times the phase tempo.
export function houseFireScale(s: Sim, b: Boss): number {
  return HOUSE_FIRE_SCALE * tune(s, HOUSE_SHARED_KEYS.enemyFrequency) * tune(s, K.frequency) * houseTempo(b);
}

// A warning's length: the tuned time divided by the tempo, but never under the floor (or the tuned time itself).
export function houseTell(s: Sim, b: Boss, base: number): number {
  return Math.max(Math.min(base, tune(s, K.tellFloor)), base / houseTempo(b));
}

// Where a ram that starts now in the current direction stops: its full length or the edge of the House's box.
export function houseChargeEnd(s: Sim, b: Boss): {x: number; y: number} {
  const d = b.chargeDir;
  let travel = tune(s, K.ramSpeed) * HOUSE_RAM_SECONDS;
  if (d.x > 0) travel = Math.min(travel, (HOUSE_BOX.r - b.x) / d.x);
  else if (d.x < 0) travel = Math.min(travel, (HOUSE_BOX.l - b.x) / d.x);
  if (d.y > 0) travel = Math.min(travel, (HOUSE_BOX.b - b.y) / d.y);
  else if (d.y < 0) travel = Math.min(travel, (HOUSE_BOX.t - b.y) / d.y);
  travel = Math.max(0, travel);
  return {x: b.x + d.x * travel, y: b.y + d.y * travel};
}

// One step of The House (the phase machine calls this in bossIntro and boss).
export function stepHouse(s: Sim, b: Boss): void {
  if (b.dead) return;
  syncHouseHealth(s, b);
  if (tune(s, HOUSE_SHARED_KEYS.freezeAI)) return;
  const dt = s.dt;
  b.t += dt; b.hit = Math.max(0, b.hit - dt);
  if (s.w.phase === 'bossIntro') { b.y = 71 + Math.min(1, s.w.phaseT / 3) * 93; return; }
  if (s.w.phase !== 'boss') return;
  if (b.transitionT > 0) { b.transitionT = Math.max(0, b.transitionT - dt); return; }
  const a = houseAttacks(b);
  a.combatT += dt; b.phaseT += dt;
  a.shotT -= dt * houseFireScale(s, b);
  a.addsT -= dt * tune(s, K.addRate);
  damageSmoke(s, b, a);
  const target = nearestLiving(s, b.x, b.y);
  const moving = b.phase === 1 ? cannons(s, b, a, target) : b.phase === 2 ? breach(s, b, a, target)
    : meltdown(s, b, a, target);
  if (moving) drift(s, b);
  b.x = clamp(b.x, HOUSE_BOX.l, HOUSE_BOX.r); b.y = clamp(b.y, HOUSE_BOX.t, HOUSE_BOX.b);
  for (const p of livingPlayers(s)) if (dist(b, p) < b.r + p.r - 5) hitPlayer(s, p);
  reinforcements(s, b, a);
}

function damageSmoke(s: Sim, b: Boss, a: HouseAttacks): void {
  a.damageFxT -= s.dt;
  if (b.phase < 2 || a.damageFxT > 0) return;
  const wreck = b.phase === 3;
  spark(s, b.x + (wreck ? 34 : -38), b.y - 32, wreck ? '#ffa269' : '#ba9278', wreck ? 3 : 1, 42);
  a.damageFxT = wreck ? 0.18 : 0.55;
}

// Both Dev shot-speed multipliers apply, as in the legacy emitBullet (emitShot scales nothing itself).
function houseShot(s: Sim, x: number, y: number, angle: number, speed: number, type: string): void {
  const v = speed * tune(s, K.bulletSpeed) * tune(s, HOUSE_SHARED_KEYS.enemyBulletSpeed);
  emitShot(s, x, y, cos(angle) * v, sin(angle) * v, type, 'house');
}

// Phase 1: the twin cannons lock onto the nearest player, warn, then each fires a three-shot fan.
function cannons(s: Sim, b: Boss, a: HouseAttacks, target: Player | undefined): boolean {
  if (a.volleyTell > 0) {
    a.volleyTell = Math.max(0, a.volleyTell - s.dt);
    if (a.volleyTell === 0) fireVolley(s, b, a);
    return false;
  }
  if (a.shotT > 0) return true;
  if (!tune(s, K.attacks) || !target) { a.shotT = tune(s, K.volley); return true; }
  a.volleyTell = houseTell(s, b, tune(s, K.volleyTell));
  // Each lock is a muzzle and its aim; t holds the locked angle.
  b.aimLocks = [-1, 1].map(side => {
    const x = b.x + side * 48, y = b.y + 19;
    return {x, y, t: atan2(target.y - y, target.x - x)};
  });
  return false;
}

function fireVolley(s: Sim, b: Boss, a: HouseAttacks): void {
  for (const lock of b.aimLocks) {
    for (const off of [-0.14, 0, 0.14]) houseShot(s, lock.x, lock.y, lock.t + off, 145, 'big');
    spark(s, lock.x, lock.y, '#ffd766', 6, 90);
  }
  b.aimLocks = [];
  a.shotT = tune(s, K.volley);
  sound(s, 'rocket');
}

// Phase 2: a two-armed spiral of shots, plus three marked strikes around the nearest player.
function breach(s: Sim, b: Boss, a: HouseAttacks, target: Player | undefined): boolean {
  const attacks = tune(s, K.attacks);
  a.sweepAngle += s.dt * tune(s, K.spiralTurn);
  a.mortarT -= s.dt * houseFireScale(s, b);
  if (a.shotT <= 0) {
    if (attacks) for (const off of [0, PI]) houseShot(s, b.x, b.y, a.sweepAngle + off, 138, 'spiral');
    a.shotT = tune(s, K.spiral);
  }
  if (a.mortarT <= 0) {
    if (attacks && target) placeMarks(s, b, target);
    a.mortarT = tune(s, K.mortar);
  }
  return true;
}

// Three separated marks. Never multiply this count by the player count.
function placeMarks(s: Sim, b: Boss, target: Player): void {
  const x = clamp(target.x, 210, 750), y = clamp(target.y, 148, 415);
  const r = tune(s, K.mortarRadius), fuse = houseTell(s, b, tune(s, K.mortarTell));
  for (const off of [-1, 0, 1]) {
    if (s.w.hazards.length >= HOUSE_MARK_CAP) break; // under the World's cap, so the push always lands
    const my = clamp(y + (off === 0 ? -28 : 28), 115, 445);
    s.w.hazards.push({id: nextId(s), type: 'bossMark', x: x + off * 88, y: my, r, t: fuse, max: fuse, warn: fuse,
      damage: 25, hit: false, source: 'house'});
  }
  sound(s, 'warning');
}

// Phase 3: core pulses with two gaps, and rams toward the nearest player. The first matching branch acts.
function meltdown(s: Sim, b: Boss, a: HouseAttacks, target: Player | undefined): boolean {
  const dt = s.dt;
  a.ringT -= dt * houseFireScale(s, b); a.chargeT -= dt; a.recovery = Math.max(0, a.recovery - dt);
  if (a.tell > 0) {
    a.tell = Math.max(0, a.tell - dt);
    if (a.tell === 0) { a.charge = HOUSE_RAM_SECONDS; sound(s, 'rocket'); }
    return false;
  }
  if (a.charge > 0) { ram(s, b, a); return false; }
  if (a.coreTell > 0) {
    a.coreTell = Math.max(0, a.coreTell - dt);
    if (a.coreTell === 0) firePulse(s, b, a);
    return false;
  }
  if (a.recovery > 0) return false;
  if (a.ringT <= 0) return warnPulse(s, b, a, target);
  if (a.chargeT <= 0) return warnRam(s, b, a, target);
  return true;
}

function warnPulse(s: Sim, b: Boss, a: HouseAttacks, target: Player | undefined): boolean {
  if (!tune(s, K.attacks) || !target) { a.ringT = tune(s, K.pulse); return true; }
  a.coreTell = houseTell(s, b, tune(s, K.pulseTell));
  a.gapAngle = atan2(target.y - b.y, target.x - b.x);
  sound(s, 'warning');
  return false;
}

function warnRam(s: Sim, b: Boss, a: HouseAttacks, target: Player | undefined): boolean {
  a.chargeT = tune(s, K.ramGap);
  if (!tune(s, K.ram) || !target) return true;
  a.tell = houseTell(s, b, tune(s, K.ramTell));
  b.chargeDir = norm(target.x - b.x, target.y - b.y);
  const end = houseChargeEnd(s, b);
  a.endX = end.x; a.endY = end.y;
  sound(s, 'warning');
  return false;
}

function ram(s: Sim, b: Boss, a: HouseAttacks): void {
  a.charge = Math.max(0, a.charge - s.dt);
  const left = Math.sqrt((a.endX - b.x) * (a.endX - b.x) + (a.endY - b.y) * (a.endY - b.y));
  const stride = Math.min(left, tune(s, K.ramSpeed) * s.dt);
  b.x = clamp(b.x + b.chargeDir.x * stride, HOUSE_BOX.l, HOUSE_BOX.r);
  b.y = clamp(b.y + b.chargeDir.y * stride, HOUSE_BOX.t, HOUSE_BOX.b);
  if (left <= stride + 0.01) a.charge = 0;
  if (a.charge > 0) return;
  a.recovery = tune(s, K.ramRest);
  shake(s, 5);
  sound(s, 'boom');
}

// Eighteen slots around the core; three slots are skipped at the warned gap and three opposite it.
function firePulse(s: Sim, b: Boss, a: HouseAttacks): void {
  for (let i = 0; i < PULSE_SLOTS; i++) {
    const offset = Math.min(i, PULSE_SLOTS - i), opposite = Math.abs(i - PULSE_SLOTS / 2);
    if (offset <= 1 || opposite <= 1) continue;
    houseShot(s, b.x, b.y, a.gapAngle + i * TAU / PULSE_SLOTS, 155, 'core');
  }
  a.ringT = tune(s, K.pulse);
  a.recovery = Math.max(a.recovery, 0.7);
  sound(s, 'warning');
}

function drift(s: Sim, b: Boss): void {
  const move = tune(s, K.move), dt = s.dt;
  const tx = 480 + sin(b.t * (b.phase === 2 ? 0.65 : 0.52)) * 235;
  const ty = (b.phase === 3 ? 225 : 178) + sin(b.t * 0.74) * 37;
  b.x += (tx - b.x) * dt * (b.phase === 2 ? 0.6 : 0.74) * move;
  b.y += (ty - b.y) * dt * 0.55 * move;
}

// Infantry from all four doors: 4 in phase 1, then 6, for the first 90 s of fighting (phase breaks don't count).
function reinforcements(s: Sim, b: Boss, a: HouseAttacks): void {
  if (a.addsT > 0) return;
  a.addsT = b.phase === 1 ? 10 : 8;
  if (!tune(s, K.adds) || tune(s, HOUSE_SHARED_KEYS.spawnStop) || a.combatT >= tune(s, K.addDuration)) return;
  const count = Math.max(1, Math.round((b.phase === 1 ? 4 : 6) * tune(s, K.addCount)));
  for (let i = 0; i < count && hostileCount(s) < 200; i++) spawnEnemy(s, i % 3 === 0 ? 'runner' : 'grunt', i % 4);
}
