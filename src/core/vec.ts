// Small exact helpers for positions, angles and numbers. Everything here is safe for the simulation.
import {atan2, cos, PI, sin, TAU} from './exact-math.ts';

export interface Vec { x: number; y: number }

export function clamp(n: number, lo: number, hi: number): number { return n < lo ? lo : n > hi ? hi : n; }
export function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }
export function approach(value: number, target: number, step: number): number {
  return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
}
export function dist(a: Vec, b: Vec): number {
  return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
}
export function dist2(a: Vec, b: Vec): number { return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y); }
export function distXY(ax: number, ay: number, bx: number, by: number): number {
  return Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
}
export function len(x: number, y: number): number { return Math.sqrt(x * x + y * y); }
// Unit vector, or zero for a zero input.
export function norm(x: number, y: number): Vec {
  const d = Math.sqrt(x * x + y * y);
  return d ? {x: x / d, y: y / d} : {x: 0, y: 0};
}
export function angleTo(from: Vec, to: Vec): number { return atan2(to.y - from.y, to.x - from.x); }
export function fromAngle(angle: number, length = 1): Vec { return {x: cos(angle) * length, y: sin(angle) * length}; }
// The signed difference b - a, wrapped to (-PI, PI].
export function angleDiff(a: number, b: number): number {
  let d = (b - a) % TAU;
  if (d > PI) d -= TAU;
  if (d <= -PI) d += TAU;
  return d;
}
export function wrapAngle(a: number): number { return a - TAU * Math.floor((a + PI) / TAU); }
// Turn `from` toward `to` by at most `step` radians.
export function turnToward(from: number, to: number, step: number): number {
  const d = angleDiff(from, to);
  return Math.abs(d) <= step ? to : from + Math.sign(d) * step;
}
// Distance from point p to the segment a-b.
export function segmentDistance(p: Vec, a: Vec, b: Vec): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1) : 0;
  return distXY(p.x, p.y, a.x + dx * t, a.y + dy * t);
}
export function circleHit(a: Vec & {r: number}, b: Vec & {r: number}): boolean {
  const r = a.r + b.r;
  return dist2(a, b) < r * r;
}
export function rectContains(r: {x: number; y: number; w: number; h: number}, p: Vec): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}
