import { BOUNDS } from '../../core/constants.js';
import { rBurst } from './render.js';
import { isRobotron, rLiving, rState } from './room.js';
import { clamp, dist } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { bonusValue } from '../../game/040-weapons-perks.js';
import { nearby, rocketBlast, splash } from '../../game/200-player-enemies.js';
import { recordBump } from '../../game/280-records.js';
import { dv } from '../../game/415-dev-tools-b.js';
/**
 * @param {Thing} b
 * @param {number} [dt] always passed (the plugin contract's enemyBulletStep marks it optional)
 */
export function rShotStep(b, dt) {
  if (!isRobotron() || !b.type?.startsWith('r')) return;
  b.rAge = (b.rAge || 0) + /** @type {number} */ (dt);
  if (b.type === 'rCruise' && rState().stage === 'wave') {
    const live = rLiving();
    if (live.length) {
      const q = live.reduce((a, q) => (dist(q, b) < dist(a, b) ? q : a), live[0]),
        a = Math.atan2(b.vy, b.vx),
        wanted = Math.atan2(q.y - b.y, q.x - b.x) + Math.sin(b.rAge * 8) * 0.32,
        delta = Math.atan2(Math.sin(wanted - a), Math.cos(wanted - a)),
        turn = dv('rob.cruiseTurn') * /** @type {number} */ (dt),
        heading = a + clamp(delta, -turn, turn);
      b.vx = Math.cos(heading) * b.rSpeed;
      b.vy = Math.sin(heading) * b.rSpeed;
    }
  }
  if (b.type === 'rShell') {
    let bounced = false;
    if (b.x < BOUNDS.l + b.r) {
      b.x = BOUNDS.l + b.r;
      b.vx = Math.abs(b.vx);
      bounced = true;
    } else if (b.x > BOUNDS.r - b.r) {
      b.x = BOUNDS.r - b.r;
      b.vx = -Math.abs(b.vx);
      bounced = true;
    }
    if (b.y < BOUNDS.t + b.r) {
      b.y = BOUNDS.t + b.r;
      b.vy = Math.abs(b.vy);
      bounced = true;
    } else if (b.y > BOUNDS.b - b.r) {
      b.y = BOUNDS.b - b.r;
      b.vy = -Math.abs(b.vy);
      bounced = true;
    }
    if (bounced) {
      b.rBounces = (b.rBounces || 0) + 1;
      if (b.rBounces > dv('rob.shellBounces')) b.dead = true;
      else rBurst(b.x, b.y, '#87bdff', 0.25, false);
    }
  }
  // Hulks are moving cover. Player shots and EMP can also clear these attacks.
  for (const e of nearby(b.x, b.y))
    if (!e.dead && e.type === 'rHulk' && e.spawn <= 0 && dist(e, b) < e.r + b.r) {
      b.dead = true;
      rBurst(b.x, b.y, '#7bff9e', 0.25, false);
      break;
    }
}
/** @param {Thing} b */
export function rClearShot(b) {
  if (b.dead) return;
  b.dead = true;
  const r = rState();
  if (r) r.shotDown++;
  rBurst(b.x, b.y, '#fff2bd', 0.32, false);
}
/** @param {Thing} b */
export function rBulletContact(b) {
  if (!isRobotron()) return false;
  const vx = b.x - b.px,
    vy = b.y - b.py,
    len2 = vx * vx + vy * vy || 1;
  for (const shot of world.enemyBullets) {
    if (shot.dead) continue;
    const t = clamp(((shot.x - b.px) * vx + (shot.y - b.py) * vy) / len2, 0, 1);
    if (Math.hypot(shot.x - b.px - vx * t, shot.y - b.py - vy * t) < shot.r + b.r + 2) {
      rClearShot(shot);
      if (b.type === 'rocket') {
        b.dead = true;
        splash(b.x, b.y, rocketBlast(b), b.damage, b.owner ?? 0);
      } else if (b.type !== 'laser') b.dead = true;
      if (b.dead) return true;
    }
  }
  return false;
}
/** @param {number} a */
export function rFire(a, demo = false, pl = world.p) {
  const r = rState();
  if (!r || r.stage !== 'wave' || r.ready > 0) return;
  pl.aim = a;
  pl.fireT =
    dv('rob.blasterInterval') / (1 + bonusValue('rate', pl)) / dv('player.fireRate') / (r.overdrive > 0 ? 1.55 : 1);
  const speed = dv('rob.blasterSpeed'),
    damage = dv('rob.blasterDamage') * (1 + bonusValue('damage', pl)) * dv('player.damage'),
    cx = Math.cos(a),
    cy = Math.sin(a);
  world.bullets.push({
    x: pl.x + cx * 12,
    y: pl.y + cy * 12,
    px: pl.x,
    py: pl.y,
    vx: cx * speed,
    vy: cy * speed,
    angle: a,
    type: 'blaster',
    t: 1.3,
    r: 3,
    damage,
    owner: pl.pid ?? 0,
    hitIds: new Set(),
    dead: false,
  });
  if (!demo) {
    world.state.shots++;
    recordBump('shots', undefined, pl);
  }
  audio.play('shot');
}
