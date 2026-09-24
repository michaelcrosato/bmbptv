// How each ordinary enemy type moves and shoots, toward its target (the nearest living player): grunts chase,
// runners weave, zombies lurch, gunners and tanks hold their range and orbit, jeeps circle with a turning body,
// helicopters circle and bob, and mines arm and blow. Shooters lock their aim for a moment (the tell line) before
// every volley.
import {angleDiff, atan2, cos, dist2, sin, wrapAngle} from '../../core/core-api.ts';
import {shootAt} from '../bullets/bullets.ts';
import {hitPlayer, isAlive} from '../players/players.ts';
import {decal, explodeFx, spark} from '../world/fx.ts';
import {randRange, tune, type Sim} from '../world/sim-context.ts';
import type {Enemy, Player} from '../world/world-types.ts';
import {
  ENEMY_FIRE_SCALE, ENEMY_MOTION as M, ENEMY_SHOOTERS, ENEMY_SPARKS, ENEMY_SPECS, MINE_RULES,
} from './enemies.data.ts';
import {ENEMY_KEYS, enemyTypeKeys} from './enemies-tuning.ts';

// A step's wanted motion: a direction (not always unit length) and a speed.
export interface Steer { vx: number; vy: number; speed: number }

// The target as seen from the enemy: unit direction, distance and angle.
interface Sight { ux: number; uy: number; len: number; aim: number }

type ShooterType = keyof typeof ENEMY_SHOOTERS;
type ShooterSpec = (typeof ENEMY_SHOOTERS)[ShooterType];
const isShooter = (type: string): type is ShooterType => Object.hasOwn(ENEMY_SHOOTERS, type);

// Where an ordinary enemy moves this step, and its shooting. Null when it is gone (a mine went off).
export function steerEnemy(s: Sim, e: Enemy, target: Player, demo: boolean): Steer | null {
  const dx = target.x - e.x, dy = target.y - e.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
  const sight: Sight = {ux: dx / len, uy: dy / len, len, aim: atan2(dy, dx)};
  const m: Steer = {vx: sight.ux, vy: sight.uy, speed: e.speed};
  switch (e.type) {
    case 'jeep': case 'helicopter': circleTarget(s, e, sight, m); break;
    case 'gunner': case 'tank': holdRange(s, e, sight, m); break;
    case 'runner': case 'zrunner': weave(s, e, sight, m); break;
    case 'zombie': case 'zbrute': m.speed *= M.lurch[0] + Math.max(0, sin(s.w.t * M.lurch[2] + e.seed)) * M.lurch[1];
      break;
    case 'mine': if (stepMine(s, e, sight, m, demo)) return null; break;
    default: break;
  }
  if (isShooter(e.type)) shootCycle(s, e, sight, m, ENEMY_SHOOTERS[e.type], demo);
  else e.aim = sight.aim;
  return m;
}

// Jeeps and helicopters circle the target inside their reach (a fixed side per vehicle) and back off when close.
// A jeep's body turns toward where it wants to go and always drives along it; a helicopter moves freely, turns its
// nose to the target and bobs its speed.
function circleTarget(s: Sim, e: Enemy, t: Sight, m: Steer): void {
  const air = e.type === 'helicopter', reach = ENEMY_SHOOTERS[air ? 'helicopter' : 'jeep'].reach;
  const side = sin(e.seed) > 0 ? 1 : -1;
  if (t.len < reach + M.circle) {
    m.vx = -t.uy * side; m.vy = t.ux * side;
    if (t.len < reach - M.backOff) { m.vx -= t.ux * M.backOffPush; m.vy -= t.uy * M.backOffPush; }
  }
  if (!air) {
    const wanted = atan2(m.vy, m.vx);
    e.heading = wrapAngle(e.heading + angleDiff(e.heading, wanted) * Math.min(1, s.dt * M.jeepTurn));
    m.vx = cos(e.heading); m.vy = sin(e.heading);
    return;
  }
  e.heading = wrapAngle(e.heading + angleDiff(e.heading, t.aim) * Math.min(1, s.dt * M.noseTurn));
  m.speed *= M.heliBob[0] + M.heliBob[1] * sin(s.w.t * M.heliBob[2] + e.seed);
}

// Gunners and tanks chase from afar, orbit (sometimes reversing) inside their reach, and back off when close.
function holdRange(s: Sim, e: Enemy, t: Sight, m: Steer): void {
  const spec = ENEMY_SHOOTERS[e.type === 'tank' ? 'tank' : 'gunner'];
  if (t.len < spec.reach && t.len > spec.near) {
    const k = sin(e.seed + s.w.t) * M.gunnerOrbit;
    m.vx = -t.uy * k; m.vy = t.ux * k;
  } else if (t.len < spec.near) {
    m.vx = -t.ux * M.gunnerRetreat; m.vy = -t.uy * M.gunnerRetreat;
  }
}

function weave(s: Sim, e: Enemy, t: Sight, m: Steer): void {
  const side = sin(s.w.t * (e.type === 'zrunner' ? M.zrunnerWeave : M.runnerWeave) + e.seed) * M.weave;
  m.vx += -t.uy * side; m.vy += t.ux * side;
}

// The shot timer runs at ENEMY_FIRE_SCALE times the frequency tuning. For the last `tell` seconds the enemy locks
// its aim (the warning line) and slows; then it fires once it has fully arrived. With enemy fire switched off in Dev
// Mode there is no lock and no warning line (the title demo still aims, but never fires).
function shootCycle(s: Sim, e: Enemy, t: Sight, m: Steer, spec: ShooterSpec, demo: boolean): void {
  const keys = enemyTypeKeys(e.type, ENEMY_SPECS[e.type as ShooterType]);
  const scale = ENEMY_FIRE_SCALE * tune(s, ENEMY_KEYS.frequency) * tune(s, keys.frequency);
  const armed = demo || tune(s, ENEMY_KEYS.fire);
  if (!armed && e.lock) { e.lock = false; e.tell = 0; }
  e.shootT -= s.dt * scale;
  if (armed && e.shootT < spec.tell * scale && !e.lock) { e.lock = true; e.tell = spec.tell; e.aim = t.aim; }
  if (e.lock) { e.tell -= s.dt; m.speed *= spec.lockSpeed; } else e.aim = t.aim;
  if (e.shootT > 0 || e.spawn > 0) return;
  if (!demo && armed) fireVolley(s, e, spec);
  const [lo, hi] = spec.reload;
  e.shootT = lo === hi ? lo : randRange(s, 'enemies', lo, hi);
  e.lock = false;
  e.tell = 0;
}

function fireVolley(s: Sim, e: Enemy, spec: ShooterSpec): void {
  for (const off of spec.spread) shootAt(s, e.x, e.y, e.aim + off, spec.shotSpeed, spec.shot, e.type);
  spark(s, e.x + cos(e.aim) * spec.muzzle, e.y + sin(e.aim) * spec.muzzle, ENEMY_SPARKS.muzzle, spec.flash[0],
    spec.flash[1]);
}

// A mine arms (and stops for good) when its target comes close, then blows after its fuse. Returns true when it went
// off. While armed it can still be pushed, rammed and shot (a mine shot dead never blasts).
function stepMine(s: Sim, e: Enemy, t: Sight, m: Steer, demo: boolean): boolean {
  if (t.len < MINE_RULES.trigger && e.mineT < 0) { e.mineT = MINE_RULES.fuse; e.speed = 0; }
  if (e.mineT < 0) return false;
  e.mineT -= s.dt;
  m.speed = 0;
  if (e.mineT > 0) return false;
  detonateMine(s, e, demo);
  return true;
}

// The blast hurts every ground player whose centre is within reach (never other enemies). No kill credit.
export function detonateMine(s: Sim, e: Enemy, demo: boolean): void {
  e.dead = true;
  explodeFx(s, e.x, e.y, MINE_RULES.fxRadius, MINE_RULES.color);
  decal(s, e.x, e.y, 1);
  if (demo) return;
  const reach2 = MINE_RULES.blast * MINE_RULES.blast;
  for (const q of s.w.players) {
    if (isAlive(q) && q.vehicle?.type !== 'helicopter' && dist2(q, e) < reach2) hitPlayer(s, q);
  }
}
