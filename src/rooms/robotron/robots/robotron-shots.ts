// Enemy shots (Enforcer sparks, bouncing Tank shells, homing Brain cruise missiles) and shooting them down: player
// bullets, rocket blasts, minigun rays and flame cones clear them; Hulks soak them up like moving cover.
import {angleDiff, atan2, clamp, cos, dist, distXY, pushCapped, segmentDistance, sin} from '../../../core/core-api.ts';
import {
  BOUNDS, emitShot, hitPlayer, livingPlayers, nearbyEnemies, splash, tune, type Bullet, type Enemy, type Shot,
  type Sim,
} from '../../../sim/sim-api.ts';
import {robBurst, robNearest} from '../play/robotron-arena.ts';
import {ROB_FX, ROB_SHOTS} from '../robotron.data.ts';
import {ROB_LIMITS, robState, type RobotronState} from '../play/robotron-state.ts';
import {ROB_KEYS, ROB_SHARED, ROB_TYPE_KEYS} from '../robotron-tuning.ts';

type RobShotType = keyof typeof ROB_SHOTS;

export function isRobShot(type: string): type is RobShotType { return Object.hasOwn(ROB_SHOTS, type); }

export function robEmitShot(s: Sim, e: Enemy, angle: number, type: RobShotType): void {
  if (!tune(s, ROB_SHARED.enemyFire) || s.w.shots.length >= ROB_LIMITS.shots) return;
  const base = type === 'rShell' ? tune(s, ROB_KEYS.shellSpeed) : type === 'rCruise' ? tune(s, ROB_KEYS.cruiseSpeed) :
    tune(s, ROB_KEYS.sparkSpeed);
  const n = s.w.shots.length, k = ROB_TYPE_KEYS[e.type];
  const speed = base * tune(s, ROB_SHARED.enemyBulletSpeed) * (k ? tune(s, k.bulletSpeed) : 1);
  emitShot(s, e.x, e.y, cos(angle) * speed, sin(angle) * speed, type, e.type);
  const shot = s.w.shots[n];
  if (!shot) return;
  shot.r = ROB_SHOTS[type].r;
  shot.t = ROB_SHOTS[type].life;
}

// The shotStep hook: the room moves its own shots, then homes, bounces, blocks and hits. True: handled.
export function robShotStep(s: Sim, shot: Shot): boolean {
  const r = robState(s);
  if (!r || !isRobShot(shot.type)) return false;
  if (shot.dead) return true;
  const dt = s.dt, from = {x: shot.x, y: shot.y};
  shot.x += shot.vx * dt;
  shot.y += shot.vy * dt;
  shot.t -= dt;
  if (shot.type === 'rCruise' && r.stage === 'wave') home(s, shot);
  if (shot.type === 'rShell') bounce(s, r, shot);
  if (shot.dead) return true;
  for (const e of nearbyEnemies(s, shot.x, shot.y)) {
    if (e.dead || e.type !== 'rHulk' || e.spawn > 0 || dist(e, shot) >= e.r + shot.r) continue;
    shot.dead = true;
    robBurst(s, r, shot.x, shot.y, ROB_FX.block, 0.25);
    return true;
  }
  const pad = 5;
  if (shot.t <= 0 || shot.x < BOUNDS.l - pad || shot.x > BOUNDS.r + pad || shot.y < BOUNDS.t - pad ||
    shot.y > BOUNDS.b + pad) { shot.dead = true; return true; }
  for (const q of livingPlayers(s)) {
    if (segmentDistance(q, from, shot) < q.r + shot.r - 2) { shot.dead = true; hitPlayer(s, q); break; }
  }
  return true;
}

// Cruise missiles turn toward the nearest player at a limited rate, weaving as they come.
function home(s: Sim, shot: Shot): void {
  const q = robNearest(livingPlayers(s), shot.x, shot.y);
  if (!q) return;
  const age = ROB_SHOTS.rCruise.life - shot.t, speed = Math.sqrt(shot.vx * shot.vx + shot.vy * shot.vy);
  const a = atan2(shot.vy, shot.vx), wanted = atan2(q.y - shot.y, q.x - shot.x) + sin(age * 8) * 0.32;
  const turn = tune(s, ROB_KEYS.cruiseTurn) * s.dt, heading = a + clamp(angleDiff(a, wanted), -turn, turn);
  shot.vx = cos(heading) * speed;
  shot.vy = sin(heading) * speed;
}

// Shells bounce off the arena walls (the shell's own radius inside the bounds) and burst after their last bounce.
function bounce(s: Sim, r: RobotronState, shot: Shot): void {
  const l = BOUNDS.l + shot.r, rt = BOUNDS.r - shot.r, t = BOUNDS.t + shot.r, b = BOUNDS.b - shot.r;
  let hit = false;
  if (shot.x < l) { shot.x = l; shot.vx = Math.abs(shot.vx); hit = true; }
  else if (shot.x > rt) { shot.x = rt; shot.vx = -Math.abs(shot.vx); hit = true; }
  if (shot.y < t) { shot.y = t; shot.vy = Math.abs(shot.vy); hit = true; }
  else if (shot.y > b) { shot.y = b; shot.vy = -Math.abs(shot.vy); hit = true; }
  if (!hit) return;
  let rec = r.shells.find(x => x.id === shot.id);
  if (!rec) { rec = {id: shot.id, n: 0}; if (!pushCapped(r.shells, rec, ROB_LIMITS.shells)) return; }
  rec.n++;
  if (rec.n > tune(s, ROB_KEYS.shellBounces)) shot.dead = true;
  else robBurst(s, r, shot.x, shot.y, ROB_FX.bounce, 0.25);
}

export function robClearShot(s: Sim, r: RobotronState, shot: Shot): void {
  if (shot.dead) return;
  shot.dead = true;
  r.shotDown++;
  robBurst(s, r, shot.x, shot.y, ROB_FX.shotDown, 0.32);
}

// The bulletContact hook, after the bullet moved: a bullet whose path this step crossed an enemy shot clears it.
// Rockets burst there, lasers carry on, anything else stops. True: the bullet is done for this step.
export function robBulletContact(s: Sim, b: Bullet): boolean {
  const r = robState(s);
  if (!r || b.dead) return false;
  const from = {x: b.px, y: b.py}, to = {x: b.x, y: b.y};
  for (const shot of s.w.shots) {
    if (shot.dead || !isRobShot(shot.type) || segmentDistance(shot, from, to) >= shot.r + b.r + 2) continue;
    robClearShot(s, r, shot);
    if (b.weapon === 'laser') continue;
    b.dead = true;
    if (b.weapon === 'rocket') {
      const blast = tune(s, ROB_SHARED.rocketBlast) * (1 + 0.3 * (b.level - 1)) * b.blastScale;
      splash(s, shot.x, shot.y, blast, b.damage, b.owner);
    }
    return true;
  }
  return false;
}

// The splash hook: blasts clear the room's shots inside them. False: the shared blast still deals its damage.
export function robSplash(s: Sim, x: number, y: number, radius: number): boolean {
  const r = robState(s);
  if (!r) return false;
  for (const shot of s.w.shots) {
    if (!shot.dead && isRobShot(shot.type) && distXY(shot.x, shot.y, x, y) < radius + shot.r) robClearShot(s, r, shot);
  }
  return false;
}

// Minigun rays clear the nearest enemy shot along them.
export function robRayTargets(s: Sim, x: number, y: number, angle: number, reach: number): void {
  const r = robState(s);
  if (!r) return;
  const to = {x: x + cos(angle) * reach, y: y + sin(angle) * reach};
  let best: Shot | null = null, bestD = Infinity;
  for (const shot of s.w.shots) {
    if (shot.dead || !isRobShot(shot.type) || segmentDistance(shot, {x, y}, to) >= shot.r + 2) continue;
    const d = distXY(shot.x, shot.y, x, y);
    if (d < bestD) { bestD = d; best = shot; }
  }
  if (best) robClearShot(s, r, best);
}

// Flame cones clear the enemy shots inside them.
export function robConeTargets(s: Sim, x: number, y: number, angle: number, half: number, reach: number): void {
  const r = robState(s);
  if (!r) return;
  for (const shot of s.w.shots) {
    if (shot.dead || !isRobShot(shot.type)) continue;
    const d = distXY(shot.x, shot.y, x, y);
    if (d < reach + shot.r && Math.abs(angleDiff(angle, atan2(shot.y - y, shot.x - x))) < half + 0.1) {
      robClearShot(s, r, shot);
    }
  }
}
