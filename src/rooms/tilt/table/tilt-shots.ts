// Weapons against the table. Player bullets bounce off walls and bumpers (20% more damage per bounce), push steel
// balls and stop on unbroken targets; bank shots bounce once; rays, flames and blasts push balls too.
import {angleDiff, atan2, clamp, cos, distXY, lineRef, segmentDistance, sin} from '../../../core/core-api.ts';
import {BOUNDS, floatText, spark, tune, type Bullet, type Shot, type Sim} from '../../../sim/sim-api.ts';
import {TILT_BUMPERS, TILT_TARGETS} from '../tilt.data.ts';
import {TILT_BALL_R, type TiltBall, type TiltState} from '../tilt-state.ts';
import {TILT_KEYS as K} from '../tilt-tuning.ts';

const BUMPER_R = 28;

function nudge(b: TiltBall, dx: number, dy: number, push: number, charge: number, owner: number): void {
  b.vx += dx * push; b.vy += dy * push;
  b.charge = Math.min(3, b.charge + charge);
  b.owner = owner;
}

// Keep a point inside the walls, turning the velocity inward. True when it bounced.
function wallBounce(o: {x: number; y: number; vx: number; vy: number}): boolean {
  const {l, r, t, b} = BOUNDS, out = o.x < l || o.x > r || o.y < t || o.y > b;
  if (o.x < l || o.x > r) { o.vx = o.x < l ? Math.abs(o.vx) : -Math.abs(o.vx); o.x = clamp(o.x, l, r); }
  if (o.y < t || o.y > b) { o.vy = o.y < t ? Math.abs(o.vy) : -Math.abs(o.vy); o.y = clamp(o.y, t, b); }
  return out;
}

// After the shared move: walls bounce the bullet back in; a free ball in its path takes the push; a bumper bounces
// it; an unbroken target stops it. True when the table used the bullet up or bounced it (no enemy hits this step).
export function tiltBulletContact(s: Sim, t: TiltState, b: Bullet): boolean {
  if (wallBounce(b) && bounced(s, t, b)) return true;
  const from = {x: b.px, y: b.py};
  for (const ball of t.balls) {
    if (ball.held >= 0 || segmentDistance(ball, from, b) >= TILT_BALL_R + b.r + 1) continue;
    const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1;
    nudge(ball, b.vx / v, b.vy / v, tune(s, K.shotImpulse), 0.12, b.owner);
    b.dead = true;
    spark(s, ball.x, ball.y, '#94e9dc', 3, 65);
    return true;
  }
  const bumper = TILT_BUMPERS.find(o => distXY(b.x, b.y, o.x, o.y) < BUMPER_R + b.r);
  if (bumper) {
    const dx = b.x - bumper.x, dy = b.y - bumper.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
    b.x = bumper.x + ux * (BUMPER_R + b.r + 0.1); b.y = bumper.y + uy * (BUMPER_R + b.r + 0.1);
    const dot = b.vx * ux + b.vy * uy;
    if (dot < 0) { b.vx -= 2 * dot * ux; b.vy -= 2 * dot * uy; }
    spark(s, b.x, b.y, '#e8d28d', 3, 65);
    bounced(s, t, b);
    return true;
  }
  for (let i = 0; i < TILT_TARGETS.length; i++) {
    const g = TILT_TARGETS[i];
    if (!g || t.targets[i] || distXY(b.x, b.y, g.x, g.y) >= 19 + b.r) continue;
    b.dead = true;
    if (t.hintT <= s.w.t) { t.hintT = s.w.t + 3; floatText(s, lineRef('room.tilt.balls_break'), g.x, g.y + 24,
      '#e8d28d', 1); }
    return true;
  }
  return false;
}

// Count a bounce: each one adds 20% damage and lets the bullet hit the same enemy again. True when it is used up.
function bounced(s: Sim, t: TiltState, b: Bullet): boolean {
  const key = String(b.id), n = (t.bounces[key] ?? 0) + 1;
  t.bounces[key] = n;
  if (n > tune(s, K.shotBounces)) { b.dead = true; return true; }
  b.damage *= 1.2; b.hitIds.length = 0; b.angle = atan2(b.vy, b.vx);
  return false;
}

// Forget bounce counts of bullets that are gone.
export function pruneBounces(s: Sim, t: TiltState): void {
  const keys = Object.keys(t.bounces);
  if (!keys.length) return;
  const live: Record<string, true> = {};
  for (const b of s.w.bullets) live[String(b.id)] = true;
  for (const k of keys) if (!live[k]) delete t.bounces[k];
}

// A bank shot's one bounce off a wall: it turns into a plain shot that leaves through the next wall.
export function tiltShotContact(shot: Shot): boolean {
  if (shot.type === 'tiltBank' && wallBounce(shot)) shot.type = 'tilt';
  return false;
}

// Distance along a ray to the first steel ball, bumper or unbroken target (hitscan stops there).
export function tiltRayWall(t: TiltState, x: number, y: number, angle: number, reach: number): number {
  const dx = cos(angle), dy = sin(angle);
  let best = reach;
  const test = (cx: number, cy: number, r: number) => {
    const proj = (cx - x) * dx + (cy - y) * dy, perp2 = (cx - x) * (cx - x) + (cy - y) * (cy - y) - proj * proj;
    if (proj <= 0 || perp2 >= r * r) return;
    const hit = proj - Math.sqrt(r * r - perp2);
    if (hit >= 0 && hit < best) best = hit;
  };
  for (const b of t.balls) if (b.held < 0) test(b.x, b.y, TILT_BALL_R + 2);
  for (const o of TILT_BUMPERS) test(o.x, o.y, BUMPER_R);
  TILT_TARGETS.forEach((g, i) => { if (!t.targets[i]) test(g.x, g.y, 19); });
  return best;
}

// A hitscan ray pushes the first free ball it reaches.
export function tiltRayTargets(s: Sim, t: TiltState, owner: number, x: number, y: number, angle: number,
  reach: number): void {
  const hit = tiltRayWall(t, x, y, angle, reach + 1), dx = cos(angle), dy = sin(angle);
  const ball = t.balls.find(b => b.held < 0 && distXY(x + dx * hit, y + dy * hit, b.x, b.y) <= TILT_BALL_R + 2.5);
  if (ball) nudge(ball, dx, dy, tune(s, K.shotImpulse) * 0.55, 0.08, owner);
}

// Flames push balls inside the cone along the aim.
export function tiltCone(t: TiltState, owner: number, x: number, y: number, angle: number, half: number,
  reach: number): void {
  for (const b of t.balls) {
    if (b.held >= 0 || distXY(b.x, b.y, x, y) >= reach + TILT_BALL_R) continue;
    if (Math.abs(angleDiff(angle, atan2(b.y - y, b.x - x))) >= half + 0.1) continue;
    nudge(b, cos(angle), sin(angle), 70, 0.18, owner);
  }
}

// Blasts throw balls outward and charge them.
export function tiltSplash(t: TiltState, x: number, y: number, r: number, owner: number): void {
  for (const b of t.balls) {
    const d = distXY(b.x, b.y, x, y);
    if (b.held < 0 && d < r + TILT_BALL_R) nudge(b, d ? (b.x - x) / d : 0, d ? (b.y - y) / d : -1, 240, 1, owner);
  }
}
