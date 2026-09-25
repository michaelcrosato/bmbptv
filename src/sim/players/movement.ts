// The one movement integrator: the host's step, a co-op guest's prediction and replays all move a player with
// movePlayer, so they agree whenever the inputs and the World agree. On foot, in a jeep or tank (instant), in a Huey
// (it accelerates and brakes), or rolling (I am Samus). Rooms join through playerSpeed, playerMotion, movePlayer and
// afterMove; the arena bounds clamp last.
import {atan2, clamp, cos, distXY, len, moveVector, sin, type InputFrame, type Vec} from '../../core/core-api.ts';
import {PERK_KEYS} from '../perks/perks-tuning.ts';
import {bonusFactor} from '../rewards/rewards.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import {BOUNDS} from '../world/world-new.ts';
import type {Phase, Player} from '../world/world-types.ts';
import {DRIVE_KEYS, PLAYER_KEYS} from './players-tuning.ts';

const PRIZE_ROOM_SPEED = 280;             // walking speed in timed prize rooms
const PRIZE_PHASES: readonly Phase[] = ['bonus', 'secretBonus'];
const HELI_ACCEL = 720, HELI_BRAKE = 900; // units/s² toward the stick's velocity; braking when the stick is centred
const HELI_STICK = 0.04;
const MOVING = 0.03;                      // below this a step counts as standing still
const WALK_RATE = 13;                     // walk-cycle speed while moving

// Move one player one step from its input frame. Returns the distance moved.
export function movePlayer(s: Sim, p: Player, input: InputFrame): number {
  const v = moveVector(input);
  const d = p.rollT > 0 ? rollStep(s, p) : p.vehicle ? driveStep(s, p, v) : walkStep(s, p, input, v);
  const x0 = p.x, y0 = p.y;
  if (!s.room?.movePlayer?.(s, p, d.x, d.y)) { p.x += d.x; p.y += d.y; }
  s.room?.afterMove?.(s, p);
  const nx = p.x, ny = p.y;
  clampToRoom(p);
  const car = p.vehicle;
  if (car) { if (nx !== p.x) car.vx = 0; if (ny !== p.y) car.vy = 0; }
  p.moving = len(d.x, d.y) > MOVING;
  if (p.moving) {
    p.walk += s.dt * WALK_RATE;
    if (car) { car.heading = atan2(d.y, d.x); car.walk = p.walk; }
  }
  if (car) car.aim = p.aim;
  return distXY(x0, y0, p.x, p.y);
}

export function clampToRoom(p: Player): void {
  p.x = clamp(p.x, BOUNDS.l, BOUNDS.r);
  p.y = clamp(p.y, BOUNDS.t, BOUNDS.b);
}

// Walking speed: the tuned speed (280 in prize rooms), the MOVE SPEED bonus and the room's multiplier.
export function walkSpeed(s: Sim, p: Player): number {
  const base = PRIZE_PHASES.includes(s.w.phase) ? PRIZE_ROOM_SPEED : tune(s, PLAYER_KEYS.speed);
  return base * bonusFactor(s, p, 'speed') * (s.room?.playerSpeed?.(s, p) ?? 1);
}

function walkStep(s: Sim, p: Player, input: InputFrame, v: Vec): Vec {
  const speed = walkSpeed(s, p);
  return s.room?.playerMotion?.(s, p, input, speed) ?? {x: v.x * speed * s.dt, y: v.y * speed * s.dt};
}

// A roll replaces all other motion: full speed along the roll direction, walls still stop it.
function rollStep(s: Sim, p: Player): Vec {
  const step = tune(s, PERK_KEYS.rollSpeed) * s.dt;
  return {x: cos(p.rollAim) * step, y: sin(p.rollAim) * step};
}

// Jeeps and tanks take the stick's velocity at once; the Huey eases toward it.
function driveStep(s: Sim, p: Player, v: Vec): Vec {
  const car = p.vehicle;
  if (!car) return {x: 0, y: 0};
  const speed = tune(s, DRIVE_KEYS[car.type]), dt = s.dt;
  if (car.type === 'helicopter') {
    const tx = v.x * speed, ty = v.y * speed, ax = tx - car.vx, ay = ty - car.vy, d = len(ax, ay);
    const limit = (len(v.x, v.y) > HELI_STICK ? HELI_ACCEL : HELI_BRAKE) * dt;
    if (d <= limit) { car.vx = tx; car.vy = ty; } else { car.vx += ax / d * limit; car.vy += ay / d * limit; }
  } else {
    car.vx = v.x * speed;
    car.vy = v.y * speed;
  }
  return {x: car.vx * dt, y: car.vy * dt};
}
