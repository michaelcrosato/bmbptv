import { BOUNDS } from '../../core/constants.js';
import { T_BUMPERS, T_TARGETS } from './data.js';
import { T_COLORS, tBurst, tLocal } from './render.js';
import { isTilt, tMultiball, tNotice, tReflect, tState } from './room.js';
import { clamp, coop, dist, norm } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { floatText, spark } from '../../game/080-camera-combat-a.js';
import { spawnPickup } from '../../game/090-pickups-damage.js';
import { arcadeInputBlocked } from '../../game/110-secrets-arcade-stage.js';
import { coopAction } from '../../game/265-coop-net-b.js';
import { addScore } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { AX, AY } from '../../game/460-adaptive-geometry.js';
/** @typedef {import('./room.js').TiltBall} TiltBall */
/** @typedef {import('./room.js').TiltState} TiltState */
/** @returns {TiltBall | null} */
export function tServe(x = AX(480), y = AY(424), angle = -Math.PI / 2, owner = 0) {
  /** @type {TiltState | null} */
  const t = tState();
  if (!t || t.stage === 'clear' || t.balls.length >= dv('tilt.ballCap')) return null;
  const speed = dv('tilt.launchSpeed'),
    b = {
      id: ++t.serial,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 10,
      charge: 0,
      mask: 0,
      owner,
      held: -1,
      holdT: 0,
      hitCD: 0,
      age: 0,
    };
  t.balls.push(b);
  tBurst(x, y, '#b2ede3', 0.6);
  return b;
}
/**
 * The launch angle for player q's held ball b: their aim, bent onto a nearby target or the Engine when aim assist is on.
 * @param {Player} q
 * @param {TiltBall} b
 */
export function tAim(q, b) {
  let a = Number.isFinite(q.aim) ? q.aim : -Math.PI / 2;
  /** @type {TiltState | null} */
  const t = tState();
  if (!dv('tilt.aimAssist') || !t) return a;
  /** @type {Point[]} */
  const options = T_TARGETS.filter((s, i) => !t.targets[i]);
  const engine = world.enemies.find((e) => e.type === 'tEngine' && !e.dead);
  if (engine) options.push(engine);
  let best = 0.24;
  for (const s of options) {
    const angle = Math.atan2(s.y - b.y, s.x - b.x),
      off = Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a)));
    if (off < best) {
      best = off;
      a = angle;
    }
  }
  return a;
}
/**
 * @param {Player} q
 * @param {TiltBall} b
 */
export function tLaunch(q, b, automatic = false) {
  /** @type {TiltState | null} */
  const t = tState();
  if (!t || !b) return false;
  const a = tAim(q, b),
    speed = dv('tilt.launchSpeed');
  b.held = -1;
  b.holdT = 0;
  b.owner = q.pid ?? 0;
  b.vx = Math.cos(a) * speed;
  b.vy = Math.sin(a) * speed;
  b.charge = Math.max(b.charge, 1);
  b.hitCD = 0.08;
  q.tMagnetCD = 0.28;
  t.flipper = 0.22;
  t.heat = clamp(t.heat + dv('tilt.heatPerLaunch'), 0, 100);
  tBurst(b.x, b.y, '#b4f6e5', 0.65);
  audio.play('laser');
  if (t.heat >= 100) {
    t.lockT = dv('tilt.lockSeconds');
    t.overheats = (t.overheats || 0) + 1;
    tNotice('TILT! / MAGNET COOLING / KEEP SHOOTING', 3.5);
    audio.play('warning');
  } else tNotice(automatic ? 'AUTO LAUNCH / MAGNET READY' : 'BALL LAUNCHED / BANK A SHOT', 1.7);
  return true;
}
export function tMagnet() {
  if (arcadeInputBlocked() || world.p.rollT > 0) return false;
  /** @type {TiltState | null} */
  const t = tState();
  if (!t || world.state.mode !== 'play' || world.state.phase !== 'combat' || world.p.deadT > 0 || world.p.lives <= 0)
    return false;
  if (coop.running && coop.role === 'client') {
    coopAction('tiltMagnet');
    return true;
  }
  if ((world.p.tMagnetCD || 0) > 0) return false;
  const held = t.balls.find((b) => b.held === (world.p.pid ?? 0));
  if (held) return tLaunch(world.p, held);
  if (t.lockT > 0) {
    tNotice('MAGNET COOLING / ' + Math.ceil(t.lockT) + 's', 1);
    return false;
  }
  const range = dv('tilt.magnetRange') * (t.banks[2] ? 1.4 : 1);
  let nearest = null,
    distance = range;
  for (const b of t.balls)
    if (b.held < 0 && dist(b, world.p) < distance) {
      distance = dist(b, world.p);
      nearest = b;
    }
  if (!nearest) {
    tNotice('MOVE CLOSER TO A STEEL BALL', 2);
    world.p.tMagnetCD = 0.2;
    return false;
  }
  nearest.held = world.p.pid ?? 0;
  nearest.holdT = dv('tilt.holdSeconds');
  nearest.vx = nearest.vy = 0;
  world.p.tMagnetCD = 0.25;
  tNotice('BALL HELD / AIM / T: LAUNCH', 4);
  audio.play('power');
  tBurst(nearest.x, nearest.y, '#84eed6', 0.4);
  return true;
}
/** @param {number} index */
export function tBankHit(index) {
  /** @type {TiltState | null} */
  const t = tState();
  if (!t || t.targets[index] || t.stage !== 'banks') return;
  t.targets[index] = true;
  const target = T_TARGETS[index];
  t.combo++;
  t.comboT = 3;
  addScore(250 * Math.min(6, t.combo));
  tBurst(target.x, target.y, T_COLORS[target.bank], 1.5);
  floatText('TARGET DOWN', target.x, target.y + 17, T_COLORS[target.bank], 0.8);
  audio.play('cash');
  const bank = target.bank;
  if (!t.banks[bank] && T_TARGETS.every((s, i) => s.bank !== bank || t.targets[i])) {
    t.banks[bank] = true;
    addScore(dv('tilt.bankValue'));
    spawnPickup(bank === 0 ? 'spread' : bank === 1 ? 'shield' : 'invulnerability', AX(480), AY(392), 25);
    tNotice(
      ['POWER BANK / BALL DAMAGE UP', 'CASH BANK / BUMPER PAYOUT DOUBLED', 'AIM BANK / MAGNET RANGE UP'][bank],
      4,
    );
    audio.play('clear');
  }
  if (t.targets.every(Boolean)) tMultiball();
}
/** @param {Thing} b */
export function tBulletContact(b) {
  /** @type {TiltState | null} */
  const t = tState();
  if (!t || b.dead) return false;
  for (const ball of t.balls)
    if (ball.held < 0) {
      const dx = b.x - b.px,
        dy = b.y - b.py,
        len = dx * dx + dy * dy,
        u = len ? clamp(((ball.x - b.px) * dx + (ball.y - b.py) * dy) / len, 0, 1) : 0;
      if (Math.hypot(b.px + dx * u - ball.x, b.py + dy * u - ball.y) < ball.r + b.r + 1) {
        const n = norm(b.vx, b.vy);
        ball.vx += n.x * dv('tilt.shotImpulse');
        ball.vy += n.y * dv('tilt.shotImpulse');
        ball.owner = b.owner ?? 0;
        ball.charge = Math.min(3, ball.charge + 0.12);
        b.dead = true;
        spark(ball.x, ball.y, '#94e9dc', 3, 65);
        return true;
      }
    }
  for (const s of T_BUMPERS)
    if (tReflect(b, s.x, s.y, s.r)) {
      b.tBounces = (b.tBounces || 0) + 1;
      b.damage *= 1.2;
      b.angle = Math.atan2(b.vy, b.vx);
      b.hitIds.clear();
      if (b.tBounces > dv('tilt.shotBounces')) b.dead = true;
      spark(b.x, b.y, '#e8d28d', 3, 65);
      return true;
    }
  for (let i = 0; i < T_TARGETS.length; i++) {
    const target = T_TARGETS[i];
    if (!t.targets[i] && Math.hypot(b.x - target.x, b.y - target.y) < 19 + b.r) {
      b.dead = true;
      if (tLocal.hitHint < world.state.t) {
        tLocal.hitHint = world.state.t + 3;
        floatText('STEEL BALLS BREAK TARGETS', target.x, target.y + 24, '#e8d28d', 0.7);
      }
      return true;
    }
  }
  return false;
}
/** @param {Thing} b */
export function tShotWall(b, hostile = false) {
  if (!isTilt()) return;
  let bounced = false;
  if (b.x < BOUNDS.l || b.x > BOUNDS.r) {
    b.x = clamp(b.x, BOUNDS.l, BOUNDS.r);
    b.vx *= -1;
    bounced = true;
  }
  if (b.y < BOUNDS.t || b.y > BOUNDS.b) {
    b.y = clamp(b.y, BOUNDS.t, BOUNDS.b);
    b.vy *= -1;
    bounced = true;
  }
  if (bounced) {
    b.tBounces = (b.tBounces || 0) + 1;
    if (b.tBounces > (hostile ? 1 : dv('tilt.shotBounces'))) b.dead = true;
    else if (!hostile) {
      b.damage *= 1.2;
      b.hitIds.clear();
    }
    b.angle = Math.atan2(b.vy, b.vx);
  }
}
