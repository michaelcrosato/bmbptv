import { BOUNDS, STEP } from '../../core/constants.js';
import { isXEnemy, xBoss } from './enemies.js';
import { inkBurst, xPaintDisk, xPaintLine } from './paint.js';
import { isX, xBoxes, xBreakRock, xCarAt, xCellAt, xData, xNotice, xRaySurface, xSplash } from './room.js';
import { clamp, coop, dist, norm } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { playerMuzzle, specialistLevel } from '../../game/040-weapons-perks.js';
import { explode, floatDamage } from '../../game/080-camera-combat-a.js';
import { damageEnemy, hurtPlayer } from '../../game/090-pickups-damage.js';
import { rayCircle } from '../../game/190-combat-systems.js';
import { rocketBlast } from '../../game/200-player-enemies.js';
import { coopLiving } from '../../game/240-coop-base.js';
import { hitPlayer } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
/** @typedef {import('../../game/985-flight-recorder.js').InputVector} InputVector */
/** @typedef {import('./room.js').XRock} XRock */
/**
 * The players still in the fight (alive, not waiting to respawn).
 * @param {Player} [pl]
 * @returns {Player[]}
 */
export function xPlayers(pl = world.p) {
  return coop.running ? coopLiving(pl) : pl.lives > 0 && pl.deadT <= 0 ? [pl] : [];
}
/**
 * @param {InputVector} v
 * @param {number} speed
 * @param {number} dt
 * @param {Player} [q]
 */
export function xMotion(v, speed, dt, q = world.p) {
  const x = xData();
  if (!x || world.state.phase !== 'combat') return { dx: v.mx * speed * dt, dy: v.my * speed * dt };
  if (x.id === 'drift') {
    q.xVX = (q.xVX || 0) * Math.exp(-0.18 * dt) + v.mx * 510 * dt;
    q.xVY = (q.xVY || 0) * Math.exp(-0.18 * dt) + v.my * 510 * dt;
    const chief = xBoss();
    if (chief?.xPhase === 3) {
      const n = norm(chief.x - q.x, chief.y - q.y);
      q.xVX += n.x * 75 * dt;
      q.xVY += n.y * 75 * dt;
    }
    const len = Math.hypot(q.xVX, q.xVY),
      limit = speed * 1.55;
    if (len > limit) {
      q.xVX *= limit / len;
      q.xVY *= limit / len;
    }
    return { dx: q.xVX * dt, dy: q.xVY * dt };
  }
  if (x.id === 'paint') {
    const i = xCellAt(q.x, q.y);
    if (i >= 0 && x.paint[i] === 1) speed *= 1.35;
    if (q.xDashT > 0) {
      q.xDashT = Math.max(0, q.xDashT - dt);
      return { dx: Math.cos(q.xDashAim) * 540 * dt, dy: Math.sin(q.xDashAim) * 540 * dt };
    }
  }
  if (x.id === 'haunted' && q.xTether >= 0) speed *= 0.83;
  return { dx: v.mx * speed * dt, dy: v.my * speed * dt };
}
/**
 * Moves a player or an experiment enemy `q` through the room (boxes, rocks, carriage roofs, vaults).
 * @param {Player | Enemy} q
 * @param {number} dx
 * @param {number} dy
 * @param {number} [dt]
 * @param {boolean} [worldEffects]
 * @param {Player} [pl]
 */
export function xMove(q, dx, dy, dt = STEP, worldEffects = coop.role !== 'client', pl = world.p) {
  const x = xData();
  if (q.xLeap && world.state.phase === 'combat') {
    const j = q.xLeap,
      car = x.cars.find((c) => c.id === j.car);
    if (car) {
      j.tx = car.x + j.ox;
      j.ty = car.y + j.oy;
    }
    j.t = Math.min(1, j.t + dt / 0.38);
    q.x = j.x + (j.tx - j.x) * j.t;
    q.y = j.y + (j.ty - j.y) * j.t;
    if (j.t >= 1) {
      const car = xCarAt(q.x, q.y);
      if (car) {
        if (car.id >= 3 && q.xLandCar !== car.id && worldEffects) x.stats.vaults++;
        q.xLandCar = car.id;
      }
      q.xLeap = null;
    }
    return;
  }
  const boxes = xBoxes();
  /**
   * @param {'x' | 'y'} axis
   * @param {number} delta
   */
  const move = (axis, delta) => {
    q[axis] += delta;
    for (const b of boxes)
      if (Math.abs(q.x - b.x) < b.w / 2 + q.r && Math.abs(q.y - b.y) < b.h / 2 + q.r)
        q[axis] =
          b[axis] + Math.sign(q[axis] - delta - b[axis] || -delta || 1) * ((axis === 'x' ? b.w : b.h) / 2 + q.r);
  };
  move('x', dx);
  move('y', dy);
  if (x.id === 'drift' && world.state.phase === 'combat') {
    for (const rock of x.rocks) {
      const n = norm(q.x - rock.x, q.y - rock.y),
        d = dist(q, rock),
        over = q.r + rock.r - d;
      if (over > 0) {
        q.x += n.x * over;
        q.y += n.y * over;
        const dot = (q.xVX - rock.vx) * n.x + (q.xVY - rock.vy) * n.y;
        if (dot < 0) {
          q.xVX -= dot * n.x * 1.5;
          q.xVY -= dot * n.y * 1.5;
          if (worldEffects) {
            rock.vx += dot * n.x * 0.2;
            rock.vy += dot * n.y * 0.2;
            if (!isXEnemy(q)) rock.owner = q.pid ?? 0;
          }
        }
      }
    }
    if (q.x < BOUNDS.l + q.r || q.x > BOUNDS.r - q.r) q.xVX *= -0.7;
    if (q.y < BOUNDS.t + q.r || q.y > BOUNDS.b - q.r) q.xVY *= -0.7;
  }
  if (x.id === 'paint' && q.xDashT > 0 && worldEffects) xPaintDisk(q.x, q.y, 30, 1);
  if (
    x.id === 'train' &&
    !isXEnemy(q) &&
    world.state.phase === 'combat' &&
    !xCarAt(q.x, q.y) &&
    !(q.y > 319 && q.y < 369 && q.x > 100 && q.x < 860)
  ) {
    q.x = clamp(q.x, 100, 860);
    q.y = 344;
    if (worldEffects) {
      hurtPlayer(/** @type {Player} */ (q), pl);
      xNotice('MISSED THE ROOF / AIM AT A CARRIAGE, THEN VAULT', pl);
    }
    q.xLeap = null;
  }
}
/**
 * @param {string} type
 * @param {number} a
 */
export function xWeaponFire(type, a, pl = world.p) {
  if (!isX() || world.state.phase !== 'combat') return;
  const x = xData();
  if (x.id === 'drift') {
    const recoil = type === 'rocket' ? 25 : type === 'spread' ? 12 : 5;
    pl.xVX = (pl.xVX || 0) - Math.cos(a) * recoil;
    pl.xVY = (pl.xVY || 0) - Math.sin(a) * recoil;
  }
  if (type === 'flame') {
    const level = specialistLevel(pl, type),
      reach = dv('weapon.flame.range') * (1 + 0.25 * (level - 1)),
      spread = dv('weapon.flame.angle') * (1 + 0.15 * (level - 1)),
      m = playerMuzzle(pl);
    for (const off of [-spread * 0.85, 0, spread * 0.85]) {
      const d = xRaySurface(m.x, m.y, Math.cos(a + off), Math.sin(a + off), reach);
      if (d.target) xHitSurface(d, 0.6, pl.pid ?? 0, Math.cos(a + off), Math.sin(a + off));
    }
  }
}
/**
 * A shot or blast hit a bomb (lights its fuse), a rock (pushes and damages it) or a satellite; walls just stop it.
 * @param {{ target: Thing | null, kind: string }} hit
 * @param {number} damage
 * @param {number} owner
 */
export function xHitSurface(hit, damage, owner, dx = 0, dy = 0) {
  const q = hit.target;
  if (!q) return;
  if (hit.kind === 'bomb' && q.fuse > 0.25) {
    q.fuse = 0.02;
    q.owner = owner;
  }
  if (hit.kind === 'rock') {
    q.vx += dx * 28;
    q.vy += dy * 28;
    q.owner = owner;
    floatDamage(q, Math.min(q.hp, damage));
    q.hp -= damage;
    if (q.hp <= 0) xBreakRock(/** @type {XRock} */ (q));
  }
  if (hit.kind === 'satellite') {
    floatDamage(q, Math.min(q.hp, damage));
    q.hp -= damage;
    if (q.hp <= 0) {
      q.dead = true;
      explode(q.x, q.y, 27, '#a9c7e7', true);
    }
  }
}
/** @param {number} dt */
export function xBullets(dt) {
  const x = xData(),
    living = xPlayers();
  /**
   * @param {Thing[]} list
   * @param {boolean} hostile enemy shots (they hit players) rather than the players' shots
   */
  const advance = (list, hostile) => {
    for (const b of list) {
      if (b.dead) continue;
      b.hitIds ??= new Set();
      b.px = b.x;
      b.py = b.y;
      const len = Math.hypot(b.vx, b.vy) * dt,
        n = norm(b.vx, b.vy),
        surface = xRaySurface(b.x, b.y, n.x, n.y, len, b.r || 2);
      let limit = surface.t;
      const targets = hostile ? living : world.enemies,
        hits = [];
      for (const e of targets) {
        if (e.dead || e.deadT > 0 || e.spawn > 0.34 || b.hitIds.has(e.id) || (hostile && e.xLeap)) continue;
        const t = rayCircle(b.x, b.y, n.x, n.y, e.x, e.y, e.r + (b.r || 2));
        if (t !== null && t <= limit) hits.push({ e, t });
      }
      hits.sort((a, b) => a.t - b.t);
      for (const { e, t } of hits) {
        if (b.dead) break;
        b.x = b.px + n.x * t;
        b.y = b.py + n.y * t;
        if (hostile) {
          const incoming = Math.atan2(b.py - e.y, b.px - e.x),
            blocked =
              x.id === 'paint' &&
              e.inkGuardT > 0 &&
              Math.abs(Math.atan2(Math.sin(incoming - e.aim), Math.cos(incoming - e.aim))) < 1;
          if (!blocked) {
            if (coop.running) hitPlayer(undefined, /** @type {Player} */ (e));
            else hitPlayer();
          }
          if (x.id === 'paint') inkBurst(b.x, b.y, blocked ? '#b3fff0' : '#f34aab', 6);
          b.dead = true;
        } else {
          world.state.hits++;
          if (b.type === 'rocket') {
            xSplash(b.x, b.y, rocketBlast(b), b.damage, b.owner ?? 0);
            b.dead = true;
          } else {
            damageEnemy(/** @type {Enemy} */ (e), b.damage, false, 'normal', b.owner ?? 0);
            b.hitIds.add(e.id);
            if (b.type !== 'laser' || !dv('weapon.laser.pierce')) b.dead = true;
          }
        }
        // WHY: after the hit, so the Colour Director's armor judges the floor it stood on, not this shot's splash.
        if (x.id === 'paint') {
          xPaintLine({ x: b.px, y: b.py }, b, hostile ? 2 : 1, hostile ? 22 : 16);
          xPaintDisk(b.x, b.y, hostile ? 28 : 48, hostile ? 2 : 1);
        }
      }
      if (!b.dead) {
        b.x = b.px + n.x * limit;
        b.y = b.py + n.y * limit;
        if (x.id === 'paint') xPaintLine({ x: b.px, y: b.py }, b, hostile ? 2 : 1, hostile ? 20 : 16);
        if (surface.target) {
          if (!hostile) xHitSurface(surface, b.damage || 1, b.owner ?? 0, n.x, n.y);
          if (b.type === 'rocket') xSplash(b.x, b.y, rocketBlast(b), b.damage, b.owner ?? 0);
          b.dead = true;
        }
      }
      b.t -= dt;
      if (b.t <= 0 || b.x < BOUNDS.l || b.x > BOUNDS.r || b.y < BOUNDS.t || b.y > BOUNDS.b) b.dead = true;
    }
    return list.filter((b) => !b.dead);
  };
  world.bullets = advance(world.bullets, false);
  world.enemyBullets = advance(world.enemyBullets, true);
}
