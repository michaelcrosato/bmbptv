// One player's input for one simulation step, quantized where it leaves the device so the host, guests and
// replays all feed the step exactly the same numbers. Presses are counts, so exactly one step uses each press.
import {atan2, cos, sin, TAU} from './exact-math.ts';
import {bool, num, obj, type Schema} from './schema.ts';

export const AIM_STEPS = 4096;       // aim is a whole number of 1/4096 turns
export const MOVE_STEPS = 127;       // each movement axis is a whole number in -127..127

export interface InputFrame {
  mx: number;        // movement, -127..127 (world direction: +x right, +y down)
  my: number;
  aim: number;       // 0..4095, world direction
  fire: boolean;
  action: number;    // presses of the action button (Space / left trigger): perk, wipe, roll...
  exit: number;      // presses of leave-vehicle (E)
  room: number;      // presses of the room action (T)
  extra: number;     // bit i set: the active room's key i was pressed since the last frame (its own bindings)
  auto: boolean;     // touch auto-fire: the simulation picks the target
}

export const NEUTRAL_INPUT: Readonly<InputFrame> = Object.freeze({mx: 0, my: 0, aim: 0, fire: false, action: 0, exit: 0,
  room: 0, extra: 0, auto: false});

// Never -0 or NaN (`|| 0`): a recorded or sent frame carries them as 0, and -0 steers differently (atan2(-0, -1)).
export function quantizeAxis(v: number): number {
  return Math.max(-MOVE_STEPS, Math.min(MOVE_STEPS, Math.round(v * MOVE_STEPS))) || 0;
}
export function quantizeAim(radians: number): number {
  const turns = radians / TAU;
  return (((Math.round((turns - Math.floor(turns)) * AIM_STEPS) % AIM_STEPS) + AIM_STEPS) % AIM_STEPS) || 0;
}
export function aimAngle(aim: number): number { return aim * TAU / AIM_STEPS; }
export function aimFromVector(x: number, y: number): number { return quantizeAim(atan2(y, x)); }
export function aimVector(aim: number): {x: number; y: number} {
  const a = aimAngle(aim);
  return {x: cos(a), y: sin(a)};
}

// Movement as a vector of length at most 1. A -0 axis (a frame not made by quantizeAxis) reads as 0, as after JSON.
export function moveVector(f: InputFrame): {x: number; y: number} {
  let x = f.mx / MOVE_STEPS + 0, y = f.my / MOVE_STEPS + 0;
  const l2 = x * x + y * y;
  if (l2 > 1) { const l = Math.sqrt(l2); x /= l; y /= l; }
  return {x, y};
}

const count = num({min: 0, max: 8, int: true});
export const INPUT_FRAME_SCHEMA: Schema<InputFrame> = obj({
  mx: num({min: -MOVE_STEPS, max: MOVE_STEPS, int: true}), my: num({min: -MOVE_STEPS, max: MOVE_STEPS, int: true}),
  aim: num({min: 0, max: AIM_STEPS - 1, int: true}), fire: bool(),
  action: count, exit: count, room: count, extra: num({min: 0, max: 255, int: true}), auto: bool(),
});
