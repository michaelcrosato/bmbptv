// Flying in Star Drift: movement is thrust on a drifting body (damped, capped), every shot kicks its shooter back,
// wrecks are solid (bumping one pushes it and makes it yours, so it can ram enemies), the arena edge bounces you back
// in, and in the Collector's last phase its gravity pulls. BRAKE stops dead and pulls nearby salvage in. A contestant
// who goes down drops their cargo.
import {clamp, cos, distXY, exp, len, moveVector, sin, type InputFrame, type Vec} from '../../../core/core-api.ts';
import {BOUNDS, spark, tune, type Enemy, type Player, type Sim} from '../../../sim/sim-api.ts';
import {bump, kitPlayer, type AnyKitDef} from '../../kit/kit-api.ts';
import {DRIFT_COLORS, DRIFT_RECOIL, DRIFT_RECOIL_DEFAULT} from '../drift.data.ts';
import {collectorPull} from './drift-field.ts';
import {addSalvage, driftState, liveRocks, type DriftPlayer, type DriftState} from './drift-state.ts';
import {DRIFT_KEYS} from './drift-tuning.ts';

const ROCK_BOUNCE = 1.5, ROCK_SHOVE = 0.2, DROP_SPREAD = 8, DROP_SPEED = 30;
const SPILL_WAIT = 1.5;                  // seconds before spilled cargo can be grabbed again
const flier = (s: Sim, def: AnyKitDef, p: Player) => kitPlayer<DriftPlayer>(s, def, p);

// Thrust adds to the drift; the drift decays slowly and is capped at 1.55 x walking speed.
export function driftMotion(s: Sim, def: AnyKitDef, p: Player, input: InputFrame, speed: number): Vec {
  const q = flier(s, def, p), v = moveVector(input), dt = s.dt;
  const keep = exp(-tune(s, DRIFT_KEYS.damping) * dt), thrust = tune(s, DRIFT_KEYS.thrust) * dt;
  q.vx = q.vx * keep + v.x * thrust;
  q.vy = q.vy * keep + v.y * thrust;
  const boss = collectorPull(s);
  if (boss) {
    const d = distXY(boss.x, boss.y, p.x, p.y), pull = tune(s, DRIFT_KEYS.pull) * dt;
    if (d > 1) { q.vx += (boss.x - p.x) / d * pull; q.vy += (boss.y - p.y) / d * pull; }
  }
  const limit = speed * tune(s, DRIFT_KEYS.speedCap), now = len(q.vx, q.vy);
  if (now > limit) { q.vx *= limit / now; q.vy *= limit / now; }
  return {x: q.vx * dt, y: q.vy * dt};
}

// After moving (in combat): wrecks push back and take some of the momentum; the edge bounces you in. A bounce only
// reverses motion into the edge and puts you back inside it, so nobody sticks to a wall (legacy N2).
export function driftAfterMove(s: Sim, def: AnyKitDef, p: Player): void {
  const st = driftState(s);
  if (!st || s.w.phase !== 'combat' || st.stage === 'clear') return;
  const q = flier(s, def, p);
  bumpRocks(st, p, q);
  const e = tune(s, DRIFT_KEYS.bounce), r = p.r;
  if (p.x < BOUNDS.l + r) { p.x = BOUNDS.l + r; if (q.vx < 0) q.vx = -q.vx * e; }
  if (p.x > BOUNDS.r - r) { p.x = BOUNDS.r - r; if (q.vx > 0) q.vx = -q.vx * e; }
  if (p.y < BOUNDS.t + r) { p.y = BOUNDS.t + r; if (q.vy < 0) q.vy = -q.vy * e; }
  if (p.y > BOUNDS.b - r) { p.y = BOUNDS.b - r; if (q.vy > 0) q.vy = -q.vy * e; }
}

function bumpRocks(st: DriftState, p: Player, q: DriftPlayer): void {
  for (const rock of liveRocks(st)) {
    const d = distXY(p.x, p.y, rock.x, rock.y), over = p.r + rock.r - d;
    if (over <= 0) continue;
    const nx = d > 0.001 ? (p.x - rock.x) / d : 0, ny = d > 0.001 ? (p.y - rock.y) / d : -1;
    p.x += nx * over;
    p.y += ny * over;
    const dot = (q.vx - rock.vx) * nx + (q.vy - rock.vy) * ny;
    if (dot >= 0) continue;
    q.vx -= ROCK_BOUNCE * dot * nx;
    q.vy -= ROCK_BOUNCE * dot * ny;
    rock.vx += ROCK_SHOVE * dot * nx;
    rock.vy += ROCK_SHOVE * dot * ny;
    rock.owner = p.pid;
  }
}

// Enemies drift through space but are pushed out of wrecks, and stay in the field.
export function driftMoveEnemy(s: Sim, e: Enemy, dx: number, dy: number): boolean {
  e.x += dx;
  e.y += dy;
  const st = driftState(s);
  for (const rock of st ? liveRocks(st) : []) {
    const d = distXY(e.x, e.y, rock.x, rock.y), over = e.r + rock.r - d;
    if (over <= 0 || d < 0.001) continue;
    e.x += (e.x - rock.x) / d * over;
    e.y += (e.y - rock.y) / d * over;
  }
  e.x = clamp(e.x, 50 + e.r, 910 - e.r);
  e.y = clamp(e.y, 66 + e.r, 494 - e.r);
  return true;
}

// Every shot kicks its shooter backwards (the normal gun then fires).
export function driftRecoil(s: Sim, def: AnyKitDef, p: Player, angle: number): boolean {
  const st = driftState(s);
  if (!st || s.w.phase !== 'combat' || st.stage === 'clear') return false;
  const q = flier(s, def, p), kick = (DRIFT_RECOIL[p.weapon] ?? DRIFT_RECOIL_DEFAULT) * tune(s, DRIFT_KEYS.recoil);
  q.vx -= cos(angle) * kick;
  q.vy -= sin(angle) * kick;
  return false;
}

// BRAKE: stop dead, and pull every piece of salvage in reach toward you.
export function driftBrake(s: Sim, def: AnyKitDef, p: Player, ready: boolean): number | null {
  const st = driftState(s);
  if (!st || !ready) return null;
  const q = flier(s, def, p), reach = tune(s, DRIFT_KEYS.brakeReach), pull = tune(s, DRIFT_KEYS.brakePull);
  q.vx = 0;
  q.vy = 0;
  bump(st, 'brakes');
  for (const piece of st.salvage) {
    const d = distXY(p.x, p.y, piece.x, piece.y);
    if (d >= reach || d < 0.001) continue;
    piece.vx = (p.x - piece.x) / d * pull;
    piece.vy = (p.y - piece.y) / d * pull;
  }
  spark(s, p.x, p.y, DRIFT_COLORS.brake, 14, 120);
  return tune(s, DRIFT_KEYS.brakeCooldown);
}

// A hit, a continue and the clear stop the drift; a hit spills the cargo as salvage.
export function driftReset(s: Sim, def: AnyKitDef, p: Player, died: boolean): void {
  const q = flier(s, def, p), st = driftState(s);
  if (died && st) {
    for (let i = 0; i < q.cargo; i++) {
      addSalvage(st, p.x + i * DROP_SPREAD, p.y, DROP_SPEED * cos(i * 2), DROP_SPEED * sin(i * 2), SPILL_WAIT);
    }
  }
  if (died) q.cargo = 0;
  q.vx = 0;
  q.vy = 0;
}
