// Steel ball physics: held balls, gravity, and movement sliced so no substep moves more than 4 units (a fast ball
// can't pass through a target); walls, the centre drain, bumpers, return flippers, square targets and enemies.
import {clamp, cos, fromAngle, HALF_PI, keepWhere, lineRef, sin} from '../../../core/core-api.ts';
import {addScore, BOUNDS, damageEnemy, isAlive, roomRecord, sound, spark, tune, type Enemy, type Sim, type Vec}
  from '../../../sim/sim-api.ts';
import {TILT_BUMPERS, TILT_COLORS, TILT_TARGETS} from '../tilt.data.ts';
import {
  liveEngine, tBurst, tenemy, TILT_BALL_R, TILT_ENGINE, tNotice, type TiltBall, type TiltState,
} from '../tilt-state.ts';
import {aimFor, bankHit, launch} from './tilt-table.ts';
import {TILT_KEYS as K} from '../tilt-tuning.ts';

const BUMPER_R = 28, TARGET_HALF = 17, FLIP_Y = BOUNDS.b - 42, FLIP_LEN = 108;
const flipTip = (side: number, raised: boolean): Vec => {
  const a = side * (raised ? 0.5 : -0.1);
  return {x: 480 + side * 163 - side * FLIP_LEN * cos(a), y: FLIP_Y - side * FLIP_LEN * sin(a)};
};
const FLIPPERS = [-1, 1].map(side => ({side, pivot: 480 + side * 163, rest: flipTip(side, false),
  up: flipTip(side, true), out: fromAngle(-HALF_PI - side * 0.42)}));

// Move a moving circle out along the normal (nx, ny) to (px, py), reflect its velocity and add a kick.
function bounceOff(b: TiltBall, nx: number, ny: number, px: number, py: number, kick: number): void {
  b.x = px; b.y = py;
  const dot = b.vx * nx + b.vy * ny;
  if (dot < 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; }
  b.vx += nx * kick; b.vy += ny * kick;
}

export function reflectCircle(b: TiltBall, x: number, y: number, r: number, kick = 0): boolean {
  const dx = b.x - x, dy = b.y - y, d = Math.sqrt(dx * dx + dy * dy), rr = r + TILT_BALL_R;
  if (d >= rr) return false;
  const nx = d > 0.001 ? dx / d : 0, ny = d > 0.001 ? dy / d : 1;
  bounceOff(b, nx, ny, x + nx * (rr + 0.1), y + ny * (rr + 0.1), kick);
  return true;
}

// Targets collide as the squares they are drawn as (legacy used a circle, so corners never collided).
function reflectBox(b: TiltBall, x: number, y: number, h: number, kick: number): boolean {
  const cx = clamp(b.x, x - h, x + h), cy = clamp(b.y, y - h, y + h), dx = b.x - cx, dy = b.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= TILT_BALL_R * TILT_BALL_R) return false;
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
    bounceOff(b, nx, ny, cx + nx * (TILT_BALL_R + 0.1), cy + ny * (TILT_BALL_R + 0.1), kick);
  } else if (h - Math.abs(b.x - x) < h - Math.abs(b.y - y)) {
    const nx = b.x < x ? -1 : 1;
    bounceOff(b, nx, 0, x + nx * (h + TILT_BALL_R + 0.1), b.y, kick);
  } else {
    const ny = b.y < y ? -1 : 1;
    bounceOff(b, 0, ny, b.x, y + ny * (h + TILT_BALL_R + 0.1), kick);
  }
  return true;
}

// Push a player or enemy out of the bumpers and the live Engine's core.
export function pushFromBumpers(s: Sim, q: Vec & {r: number}): void {
  const core = liveEngine(s);
  const solids = core && core.spawn <= 0 ? [...TILT_BUMPERS, core] : TILT_BUMPERS;
  for (const o of solids) {
    const r = q.r + ('r' in o ? o.r : BUMPER_R), dx = q.x - o.x, dy = q.y - o.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d >= r) continue;
    q.x = o.x + (d > 0.001 ? dx / d : 1) * r;
    q.y = o.y + (d > 0.001 ? dy / d : 0) * r;
  }
}

function capSpeed(s: Sim, b: TiltBall): void {
  const cap = tune(s, K.maxSpeed), v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  if (v > cap) { b.vx *= cap / v; b.vy *= cap / v; }
}

// A held ball rides in front of its holder until launched. False when the holder is gone (the ball drops).
function holdBall(s: Sim, t: TiltState, b: TiltBall): boolean {
  const q = s.w.players.find(p => p.pid === b.held && isAlive(p));
  if (!q) { b.held = -1; b.vy = 140; return false; }
  b.x = clamp(q.x + cos(q.aim) * 26, BOUNDS.l + 10, BOUNDS.r - 10);
  b.y = clamp(q.y + sin(q.aim) * 26, BOUNDS.t + 10, BOUNDS.b - 10);
  b.aim = aimFor(s, t, q, b);
  b.holdT -= s.dt;
  if (b.holdT <= 0) launch(s, t, q, b, true);
  return true;
}

// The Engine can fall mid-step (the jackpot clears the table); a function keeps TypeScript from narrowing the stage.
const cleared = (t: TiltState): boolean => t.stage === 'clear';

export function stepBalls(s: Sim, t: TiltState): void {
  for (const b of t.balls) {
    if (cleared(t)) return;
    b.bumpCD = Math.max(0, b.bumpCD - s.dt);
    b.hitCD = Math.max(0, b.hitCD - s.dt);
    if (b.held >= 0 && holdBall(s, t, b)) continue;
    b.vy += tune(s, K.gravity) * s.dt;
    capSpeed(s, b);
    const steps = Math.max(1, Math.ceil(Math.sqrt(b.vx * b.vx + b.vy * b.vy) * s.dt / 4)), h = s.dt / steps;
    for (let j = 0; j < steps && !b.dead && !cleared(t); j++) substep(s, t, b, h);
    if (b.dead || cleared(t)) continue;
    // Free balls are shields: they swallow enemy shots.
    for (const shot of s.w.shots) {
      const r = TILT_BALL_R + shot.r;
      if (shot.dead || (shot.x - b.x) * (shot.x - b.x) + (shot.y - b.y) * (shot.y - b.y) >= r * r) continue;
      shot.dead = true;
      spark(s, shot.x, shot.y, '#fff0b7', 2, 40);
    }
  }
  keepWhere(t.balls, b => !b.dead);
  keepWhere(s.w.shots, shot => !shot.dead);
}

function substep(s: Sim, t: TiltState, b: TiltBall, h: number): void {
  b.x += b.vx * h; b.y += b.vy * h;
  if (walls(s, t, b)) return;
  for (let i = 0; i < 3; i++) {
    const bp = TILT_BUMPERS[i] as Vec;
    if (reflectCircle(b, bp.x, bp.y, BUMPER_R, t.lockT > 0 ? 0 : tune(s, K.bumperKick)) && b.bumpCD <= 0) {
      bumperHit(s, t, b, i);
    }
  }
  if (b.vy > 0 && t.lockT <= 0) flippers(s, t, b);
  for (let i = 0; i < TILT_TARGETS.length; i++) {
    const g = TILT_TARGETS[i] as Vec;
    if (!t.targets[i] && reflectBox(b, g.x, g.y, TARGET_HALF, 25)) { bankHit(s, t, i, b.owner); break; }
  }
  for (const e of s.w.enemies) if (hitEnemy(s, t, b, e)) return;
  capSpeed(s, b);
}

// Side walls set the sign (a flip could stick a ball kicked into the wall); the centre of the floor drains.
function walls(s: Sim, t: TiltState, b: TiltBall): boolean {
  const l = BOUNDS.l + 8, r = BOUNDS.r - 8, top = BOUNDS.t + 8, bottom = BOUNDS.b - 8;
  if (b.x < l) { b.x = l; b.vx = Math.abs(b.vx); } else if (b.x > r) { b.x = r; b.vx = -Math.abs(b.vx); }
  if (b.y < top) { b.y = top; b.vy = Math.abs(b.vy); }
  if (b.y <= bottom) return false;
  if (Math.abs(b.x - 480) >= 52) { b.y = bottom; b.vy = -Math.abs(b.vy) * 0.95; return false; }
  b.dead = true;
  t.drains++;
  t.combo = 0; t.comboT = 0;
  tBurst(s, b.x, BOUNDS.b - 4, '#ed9b94', 0.7);
  tNotice(s, t, lineRef('room.tilt.lost'), 2);
  return true;
}

function bumperHit(s: Sim, t: TiltState, b: TiltBall, i: number): void {
  const bp = TILT_BUMPERS[i] as Vec;
  b.bumpCD = 0.09;
  b.charge = Math.min(3, b.charge + 1);
  b.mask |= 1 << i;
  tBurst(s, bp.x, bp.y, TILT_COLORS[i] as string, 0.55, 'bumper', i);
  addScore(s, (i + 1) * 100 * (t.banks[1] ? 2 : 1) * (t.stage === 'multiball' ? 2 : 1), b.owner);
  sound(s, 'cash');
  if (b.mask !== 7) return;
  b.mask = 0;
  b.circuits++;
  const extra = roomRecord(s).extra;
  extra.circuits = Math.max(extra.circuits ?? 0, b.circuits);
  if (!extra.circuitPaid) { extra.circuitPaid = 1; addScore(s, 2500, b.owner); }
  tNotice(s, t, lineRef('room.tilt.circuit', {circuits: b.circuits}), 3);
}

// Automatic return paddles: a falling ball that touches one is sent back up the table.
function flippers(s: Sim, t: TiltState, b: TiltBall): void {
  for (const f of FLIPPERS) {
    const tip = t.flipper > 0 ? f.up : f.rest, dx = tip.x - f.pivot, dy = tip.y - FLIP_Y;
    const u = clamp(((b.x - f.pivot) * dx + (b.y - FLIP_Y) * dy) / (dx * dx + dy * dy), 0, 1);
    const cx = f.pivot + u * dx, cy = FLIP_Y + u * dy;
    if ((b.x - cx) * (b.x - cx) + (b.y - cy) * (b.y - cy) >= (TILT_BALL_R + 8) * (TILT_BALL_R + 8)) continue;
    const v = tune(s, K.launchSpeed);
    b.vx = f.out.x * v; b.vy = f.out.y * v; b.y = cy - TILT_BALL_R - 9;
    t.flipper = 0.2;
    tBurst(s, b.x, b.y, '#b3e7dd', 0.3);
  }
}

// A thief grabs an uncharged ball; anything else takes damage. A ball smashes through what it kills and bounces
// off what survives, so a fast ball carves a path through a crowd while each kill slows it.
function hitEnemy(s: Sim, t: TiltState, b: TiltBall, e: Enemy): boolean {
  const rr = e.r + TILT_BALL_R;
  if (e.dead || e.spawn > 0.34 || (e.x - b.x) * (e.x - b.x) + (e.y - b.y) * (e.y - b.y) >= rr * rr) return false;
  const er = tenemy(e);
  if (e.type === 'tThief' && er && !er.carry && b.charge < 1) {
    er.carry = true; er.owner = b.owner; b.dead = true;
    tNotice(s, t, lineRef('room.tilt.thief'), 3);
    return true;
  }
  if (b.lastHit === e.id && b.hitCD > 0) { reflectCircle(b, e.x, e.y, e.r, 0); return false; }
  b.lastHit = e.id; b.hitCD = 0.12;
  damageEnemy(s, e, tune(s, K.ballDamage) + b.charge * 2 + (t.banks[0] ? 3 : 0), {kind: 'pinball', owner: b.owner});
  if (t.stage === 'clear') return true;
  b.charge = Math.max(0, b.charge - 0.4);
  if (e.dead && e.type !== TILT_ENGINE) { b.vx *= 0.9; b.vy *= 0.9; } else reflectCircle(b, e.x, e.y, e.r, 15);
  return false;
}
