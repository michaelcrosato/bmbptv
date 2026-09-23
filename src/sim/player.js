import { C } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { dist } from '../core/math.js';
import { gAbsorbHit } from '../rooms/gauntlet/player.js';
import { hAbsorbHit } from '../rooms/halo/player.js';
import { activeRoom } from '../rooms/registry.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { audio } from '../audio/audio.js';
import { recordAlive, recordBump } from '../game/280-records.js';
import { dv } from '../game/415-dev-tools-b.js';
import { inputVector } from '../game/550-menu-input.js';
import { hitPlayer, leaveVehicle } from '../net/dispatch.js';
import { coopMoveHost } from '../net/motion.js';
import { coop } from '../net/state.js';
import { updateHUD } from '../render/hud.js';
import { AP } from './adaptive.js';
import { arcadeInputBlocked } from './arcade.js';
import { roomRecord } from './circuit.js';
import { clampPlayerToRoom } from './doors.js';
import { explode, floatText, spark } from './effects.js';
import { damageEnemy } from './enemies.js';
import { TACTICAL_ROLL_SPEED, bonusValue, currentPerk, startingPerksEnabled } from './perks.js';
import { FIRING_PHASES, world } from './state.js';
import { aimFromPlayer, firePlayer, resetWeaponInventory, tickSpecialWeapons } from './weapons.js';
// Pickup protection is separate from shield time and short hit protection.
// Vehicle entry protection belongs to the occupied vehicle, not to the player.
export function timedProtection(q = world.p) {
  return Math.max(q.invulnerabilityT || 0, q.vehicle?.entryInvulnT || 0);
}
export function grantInvulnerability(pl = world.p) {
  const duration = dv('pickup.invulnerabilitySeconds');
  pl.invulnerabilityT = Math.max(pl.invulnerabilityT || 0, duration);
  pl.invulnerabilityMax = Math.max(pl.invulnerabilityT, duration, 0.001);
  return pl.invulnerabilityT;
}
/** @param {number} dt */
export function updateTimedProtection(dt, pl = world.p) {
  const before = pl.invulnerabilityT || 0;
  const left = before - dt;
  pl.invulnerabilityT = left > 1e-7 ? left : 0;
  if (pl.vehicle) {
    const left = (pl.vehicle.entryInvulnT || 0) - dt;
    pl.vehicle.entryInvulnT = left > 1e-7 ? left : 0;
  }
  if (before > 0 && pl.invulnerabilityT === 0 && pl.deadT <= 0) {
    floatText('INVULNERABILITY ENDED', pl.x, pl.y - 42, C.gold, 1);
    audio.play('shield');
    if (!coop.running || pl.pid === coop.myId) $('a11yStatus').textContent = 'Invulnerability ended.';
  }
}
/** @param {Player} q The player hit (used in co-op). */
export function hurtPlayer(q, pl = world.p) {
  if (coop.running) hitPlayer(undefined, q);
  else hitPlayer(undefined, pl);
}
export function hitPlayerLocal(amount = 25, pl = world.p) {
  if (pl.rollT > 0 || arcadeInputBlocked()) return;
  // Count real impacts, including armor/shields, once. Protection and Halo's
  // recursive fatal-hit callback must not charge a second challenge hit.
  if (
    world.circuit &&
    !roomRecord().cleared &&
    world.state.mode === 'play' &&
    pl.lives > 0 &&
    pl.deadT <= 0 &&
    pl.invuln <= 0 &&
    timedProtection(pl) <= 0 &&
    !dv('player.god') &&
    !pl.hDying &&
    amount > 0 &&
    FIRING_PHASES.includes(world.state.phase) &&
    (activeRoom()?.countsHit?.() ?? true)
  )
    roomRecord().damageHits++;
  if (hAbsorbHit(amount, pl)) return;
  if (gAbsorbHit(amount, pl)) return;
  if (dv('player.god')) return;
  if (
    world.state.mode === 'title' ||
    pl.invuln > 0 ||
    timedProtection(pl) > 0 ||
    pl.deadT > 0 ||
    !FIRING_PHASES.includes(world.state.phase)
  )
    return;
  if (pl.vehicle) {
    audio.play('hit');
    pl.vehicle.hit = 0.08;
    world.state.shake = Math.max(world.state.shake, 4);
    spark(pl.x, pl.y, C.gold, 12, 150);
    if (--pl.vehicle.hp > 0) {
      pl.invuln = 0.6;
      return;
    }
    leaveVehicle(true, pl);
    return;
  }
  if (pl.shield > 0) {
    pl.shield = 0;
    pl.invuln = 1.2;
    explode(pl.x, pl.y, 48, C.cyan, true);
    audio.play('shield');
    floatText('SHIELD BROKEN', pl.x, pl.y - 28, C.cyan, 1);
    for (const e of world.enemies) if (dist(e, pl) < 65) damageEnemy(e, 3, true, undefined, undefined, pl);
    return;
  }
  pl.lives--;
  pl.rollT = 0;
  pl.inkOriginal = null;
  pl.themeOriginal = null;
  activeRoom()?.playerDeath?.(pl);
  world.state.deathTotal++;
  recordBump('deaths', undefined, pl);
  pl.lifeMs = 0;
  pl.invulnerabilityT = 0;
  if (world.circuit) roomRecord().deaths++;
  world.state.chain = 0;
  world.state.mult = 1;
  world.state.chainT = 0;
  pl.deadT = 0.85;
  pl.invuln = dv('player.respawnInvuln');
  resetWeaponInventory(undefined, pl);
  pl.hOriginal = null;
  world.state.freeze = 0.12;
  world.state.flash = 0.13;
  world.state.shake = 8;
  explode(pl.x, pl.y, 45, '#a9f5cf', true);
  audio.play('death');
  audio.say('death', true);
  floatText('CONTESTANT DOWN', pl.x, pl.y - 25, C.pink, 2);
  for (const e of world.enemies) if (dist(e, pl) < 90) damageEnemy(e, 20, true, undefined, undefined, pl);
  world.enemyBullets = world.enemyBullets.filter((b) => dist(b, pl) > 155);
  world.state.caption =
    pl.lives > 0 ? 'Walk it off. Your contract is not done yet.' : 'A brief pause for a new contestant.';
  world.state.captionT = 4;
  if (pl.lives <= 0 && !coop.running) {
    world.state.deathWait = 1.1;
  }
  updateHUD(true);
}
/** @param {number} dt */
export function updatePlayerLocal(dt, demo = false, pl = world.p) {
  if (!demo && pl.lives <= 0) return;
  updateTimedProtection(dt, pl);
  pl.fireT = Math.max(0, pl.fireT - dt);
  pl.invuln = Math.max(0, pl.invuln - dt);
  pl.shield = Math.max(0, pl.shield - dt);
  tickSpecialWeapons(dt, pl);
  if (pl.deadT > 0) {
    pl.deadT -= dt;
    if (pl.deadT <= 0 && pl.lives > 0) {
      let safe = { x: 480, y: 350 },
        rating = -1;
      const room = activeRoom();
      for (const spot of (
        room?.respawnSpots ?? [
          { x: 480, y: 380 },
          { x: 220, y: 290 },
          { x: 740, y: 290 },
          { x: 480, y: 170 },
          { x: 480, y: 435 },
        ]
      ).map(AP)) {
        let near = 400;
        for (const e of world.enemies) near = Math.min(near, dist(spot, e));
        if (world.boss && !world.boss.dead) near = Math.min(near, dist(spot, world.boss) - world.boss.r);
        if (near > rating) {
          rating = near;
          safe = spot;
        }
      }
      if (room?.safeSpot) safe = room.safeSpot(safe.x, safe.y, pl.r);
      pl.x = safe.x;
      pl.y = safe.y;
      room?.rescuePlayer?.(pl);
      grantInvulnerability(pl);
      spark(pl.x, pl.y, C.gold, 22, 130);
    }
    return;
  }
  if (demo) {
    pl.x = 480 + Math.sin(world.state.t * 0.65) * 250;
    pl.y = 287 + Math.sin(world.state.t * 0.97) * 118;
    pl.walk += dt * 10;
    pl.moving = true;
    let target = null,
      near = Infinity;
    for (const e of world.enemies) {
      const d = dist(e, pl);
      if (d < near) {
        near = d;
        target = e;
      }
    }
    if (target) firePlayer(aimFromPlayer(target.x, target.y, pl), true, pl);
    pl.invuln = 999;
    return;
  }
  recordAlive(dt, pl);
  const v = inputVector(undefined, pl);
  pl.aim = v.angle;
  if (pl.rollT > 0) v.firing = false;
  activeRoom()?.playerTick?.(dt, v, pl);
  recordBump(
    'distance',
    coop.running && coop.role === 'host' && pl.pid !== 0
      ? coopMoveHost(dt, v, pl)
      : stepPlayerMovement(dt, v, undefined, pl),
    pl,
  );
  if (v.firing && FIRING_PHASES.includes(world.state.phase)) firePlayer(v.angle, undefined, pl);
}
// Authoritative movement and guest replay share the same integrator and collisions.
// Records, weapons, damage, pickups and room actions remain with the host callers.
/** One step's movement input: stick direction (mx, my) and aim angle (inputVector, a guest's replayed command). */
/** @typedef {{ mx: number, my: number, angle: number, [field: string]: any }} MoveInput */
/**
 * @param {number} dt
 * @param {MoveInput} v
 * @param {{ worldEffects?: boolean }} [options]
 */
export function stepPlayerMovement(dt, v, { worldEffects = true } = {}, pl = world.p) {
  pl.aim = v.angle;
  let dx, dy;
  if (pl.vehicle) {
    const vehicle = pl.vehicle,
      speed = dv('vehicle.' + vehicle.type + '.drive', VEHICLE_STATS[vehicle.type].drive);
    if (vehicle.type === 'helicopter') {
      const tx = v.mx * speed,
        ty = v.my * speed,
        ax = tx - vehicle.vx,
        ay = ty - vehicle.vy,
        d = Math.hypot(ax, ay),
        limit = (Math.hypot(v.mx, v.my) > 0.04 ? 720 : 900) * dt;
      if (d <= limit) {
        vehicle.vx = tx;
        vehicle.vy = ty;
      } else {
        vehicle.vx += (ax / d) * limit;
        vehicle.vy += (ay / d) * limit;
      }
      dx = vehicle.vx * dt;
      dy = vehicle.vy * dt;
    } else {
      vehicle.vx = v.mx * speed;
      vehicle.vy = v.my * speed;
      dx = vehicle.vx * dt;
      dy = vehicle.vy * dt;
    }
  } else {
    const speed =
      (world.state.phase === 'bonus' || world.state.phase === 'secretBonus' ? 280 : dv('player.speed', pl.speed)) *
      (1 + bonusValue('speed', pl)) *
      (activeRoom()?.speedScale?.(pl) ?? 1);
    const own = activeRoom()?.playerMotion?.(v, speed, dt, pl);
    if (own) ({ dx, dy } = own);
    else {
      dx = v.mx * speed * dt;
      dy = v.my * speed * dt;
    }
  }
  if (pl.rollT > 0) {
    dx = Math.cos(pl.rollAim) * TACTICAL_ROLL_SPEED * dt;
    dy = Math.sin(pl.rollAim) * TACTICAL_ROLL_SPEED * dt;
  }
  const recordX = pl.x,
    recordY = pl.y;
  const room = activeRoom();
  if (!room?.movePlayer?.(pl, dx, dy, dt, worldEffects)) {
    pl.x += dx;
    pl.y += dy;
  }
  room?.afterPlayerMove?.(pl);
  const nx = pl.x,
    ny = pl.y;
  clampPlayerToRoom(pl);
  if (pl.vehicle) {
    if (nx !== pl.x) pl.vehicle.vx = 0;
    if (ny !== pl.y) pl.vehicle.vy = 0;
  }
  pl.moving = Math.hypot(dx, dy) > 0.03;
  if (pl.moving) {
    pl.walk += dt * 13;
    if (pl.vehicle) {
      pl.vehicle.heading = Math.atan2(dy, dx);
      pl.vehicle.walk = pl.walk;
    }
  }
  if (pl.vehicle) {
    pl.vehicle.x = pl.x;
    pl.vehicle.y = pl.y;
    pl.vehicle.aim = pl.aim;
  }
  return Math.hypot(pl.x - recordX, pl.y - recordY);
}
/** @param {number} dt */
export function updatePerkTimers(dt, pl = world.p) {
  if (!startingPerksEnabled()) return;
  const rollCooling = pl.rollCD > 0;
  pl.rollCD = Math.max(0, (pl.rollCD || 0) - dt);
  pl.rollT = Math.max(0, (pl.rollT || 0) - dt);
  if (rollCooling && pl.rollCD <= 1e-7) {
    pl.rollCD = 0;
    if (currentPerk(pl) === 'H' && pl.deadT <= 0) {
      floatText('ROLL READY', pl.x, pl.y - 34, C.gold, 1);
      if (!coop.running || pl.pid === coop.myId) $('a11yStatus').textContent = 'Tactical roll ready.';
    }
  }
  pl.nukeCD = Math.max(0, (pl.nukeCD || 0) - dt);
  const cooling = (pl.pullCD || 0) > 0;
  for (const key of ['pullCD', 'pullT', 'pullReadyT']) pl[key] = Math.max(0, (pl[key] || 0) - dt);
  if (currentPerk(pl) === 'C' && cooling && pl.pullCD <= 0) {
    pl.pullReadyT = 2.2;
    floatText('PULL READY', pl.x, pl.y - 34, C.cyan, 1.15);
    if (!coop.running || pl.pid === coop.myId) {
      world.state.caption = 'Pull is ready.';
      world.state.captionT = 2.5;
      audio.play('power');
    }
  }
}
