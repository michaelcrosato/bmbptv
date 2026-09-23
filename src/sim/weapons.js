import { BOUNDS, C } from '../core/constants.js';
import { clamp, dist, irnd, rayCircle, rnd } from '../core/math.js';
import { simRandom } from '../core/random.js';
import { gBulletWall, gFoodHit } from '../rooms/gauntlet/player.js';
import { gMagicImpact } from '../rooms/gauntlet/room.js';
import { geoTailBlocks } from '../rooms/geometry/room.js';
import { activeRoom } from '../rooms/registry.js';
import { rBulletContact } from '../rooms/robotron/player.js';
import { tBulletContact } from '../rooms/tilt/player.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { WEAPONS } from '../content/weapons.js';
import { audio } from '../audio/audio.js';
import { recordBump } from '../game/280-records.js';
import { dv } from '../game/415-dev-tools-b.js';
import { devWeaponTime } from '../game/420-dev-tools-2.js';
import { hitPlayer } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { updateHUD } from '../render/hud.js';
import { AX, AY } from './adaptive.js';
import { arcadeInputBlocked } from './arcade.js';
import { damageBoss } from './boss.js';
import { explode, floatText, spark } from './effects.js';
import { damageEnemy } from './enemies.js';
import { nearby } from './grid.js';
import { bonusValue, currentPerk, specializationScale } from './perks.js';
import { ENTITY_CAPS, world } from './state.js';
import { coopLiving } from './team.js';
export const BASE_WEAPON_SECONDS = 7;
export const WEAPON_TIME_BOOST = 0.125;
export function extraSpreadPellets(q = world.p) {
  const value = bonusValue('specialization', q),
    whole = Math.floor(value);
  return 2 * (whole + (simRandom() < value - whole ? 1 : 0));
}
/** @param {string} type */
export function weaponDurationValue(
  type,
  q = world.p,
  linked = currentPerk(q) === 'E',
  ammo = bonusValue('ammo', q),
  specialization = bonusValue('specialization', q),
) {
  return (
    (dv('weapon.' + type + '.seconds', BASE_WEAPON_SECONDS) * dv('weapon.durationScale') + ammo) *
    (linked ? 0.5 : 1) *
    (type === 'minigun' ? 1 + specialization : 1)
  );
}
/** @param {string} [type] Default: the player's current weapon. */
export function weaponTime(type, q = world.p) {
  if (type === undefined) type = q?.weapon;
  return devWeaponTime(type, q);
}
export function specialistLevel(q = world.p, type = q.weapon) {
  return currentPerk(q) === 'F' && !q.vehicle && type !== 'blaster' ? clamp(q.weaponLevel || 1, 1, 3) : 1;
}
export function syncTripleLoadout(q = world.p) {
  const slots = q.weaponSlots || [],
    first = slots[0];
  q.weapon = first?.type || 'blaster';
  q.weaponT = first?.t || 0;
  q.weaponMax = first?.max || BASE_WEAPON_SECONDS;
  if (slots.length && !q.vehicle) q.fireT = Math.min(...slots.map((slot) => slot.fireT));
}
export function resetWeaponInventory(type = 'blaster', q = world.p) {
  q.weapon = type;
  q.weaponLevel = 1;
  q.weaponMax = weaponTime(type, q);
  q.weaponT = type === 'blaster' ? 0 : q.weaponMax;
  q.fireT = 0;
  q.storedWeapon = null;
  q.storedWeaponT = 0;
  q.storedWeaponMax = 0;
  q.weaponSlots = [];
  q.hOriginal = null;
  if (currentPerk(q) === 'E' && type !== 'blaster')
    q.weaponSlots.push({ type, t: q.weaponT, max: q.weaponMax, fireT: 0 });
}
/** @param {string} type */
export function pickupSpecialWeapon(type, pl = world.p) {
  const max = weaponTime(type, pl),
    name = weaponDisplayName(type);
  if (currentPerk(pl) === 'E') {
    const slots = pl.weaponSlots || (pl.weaponSlots = []);
    let slot = slots.find((q) => q.type === type);
    if (slot) {
      slot.t = slot.max = max;
    } else {
      if (slots.length === 3) slots.shift();
      slots.push({ type, t: max, max, fireT: 0 });
    }
    syncTripleLoadout(pl);
    world.state.caption = name + ' / ' + slots.length + ' of 3 specials. Each lasts ' + max.toFixed(1) + ' seconds.';
    return name + (slot ? ' REFRESHED' : ' ADDED');
  }
  if (currentPerk(pl) === 'B' && pl.weapon !== 'blaster' && !pl.storedWeapon) {
    pl.storedWeapon = type;
    pl.storedWeaponMax = max;
    pl.storedWeaponT = max;
    world.state.caption = name + ' stored. Press Space to throw your equipped special and swap.';
    return name + ' STORED';
  }
  const level =
    currentPerk(pl) === 'F' && pl.weapon === type && pl.weaponT > 0 ? Math.min(3, (pl.weaponLevel || 1) + 1) : 1;
  pl.weapon = type;
  pl.weaponLevel = level;
  pl.weaponMax = max;
  pl.weaponT = type === 'blaster' ? 0 : max;
  pl.fireT = 0;
  const label = name + (currentPerk(pl) === 'F' ? ' / LV ' + level : '');
  world.state.caption =
    currentPerk(pl) === 'D'
      ? label + ' / No time limit.'
      : currentPerk(pl) === 'F'
        ? label +
          ' / ' +
          max.toFixed(1) +
          ' seconds. ' +
          (level === 3 ? 'Maximum upgrade.' : 'Collect it again to upgrade.')
        : label + ' / ' + max.toFixed(1) + ' seconds.';
  return label;
}
/** @param {number} dt */
export function tickSpecialWeapons(dt, pl = world.p) {
  const active = !pl.vehicle && ['combat', 'boss', 'demo'].includes(world.state.phase),
    infinite = currentPerk(pl) === 'D' || dv('player.infiniteWeapon');
  if (currentPerk(pl) === 'E') {
    const before = pl.weaponSlots?.length || 0;
    for (const slot of pl.weaponSlots || []) {
      slot.fireT = Math.max(0, slot.fireT - dt);
      if (active && !infinite) slot.t = Math.max(0, slot.t - dt);
    }
    pl.weaponSlots = (pl.weaponSlots || []).filter((slot) => slot.t > 0);
    syncTripleLoadout(pl);
    if (before && !pl.weaponSlots.length) {
      pl.fireT = 0;
      floatText(activeRoom()?.defaultGunPopup?.(pl) ?? 'BLASTER', pl.x, pl.y - 30, C.cyan, 1);
    }
    return;
  }
  if (pl.weaponT <= 0 || !active || infinite) return;
  pl.weaponT = Math.max(0, pl.weaponT - dt);
  if (pl.weaponT > 0) return;
  if (currentPerk(pl) === 'B' && pl.storedWeapon) {
    const next = pl.storedWeapon,
      nextT = pl.storedWeaponT,
      nextMax = pl.storedWeaponMax || weaponTime(next, pl);
    resetWeaponInventory(next, pl);
    pl.weaponT = nextT;
    pl.weaponMax = nextMax;
    floatText(weaponDisplayName(next), pl.x, pl.y - 30, WEAPONS[next].color, 1.2);
    world.state.caption = weaponDisplayName(next) + ' moved from inventory.';
    world.state.captionT = 2.5;
    updateHUD(true);
  } else {
    resetWeaponInventory(undefined, pl);
    const room = activeRoom();
    floatText(room?.defaultGunPopup?.(pl) ?? 'BLASTER', pl.x, pl.y - 30, room?.defaultGunColor?.(pl) ?? C.cyan, 1);
  }
}
// A weapon's name as the current room calls it (the Paint room renames the guns).
/** @param {string} type */
export function weaponDisplayName(type) {
  return activeRoom()?.weaponName?.(type) ?? WEAPONS[type].name;
}
export function specialWeaponLabel(pl = world.p) {
  const own = activeRoom()?.weaponLabelText?.(pl);
  if (own !== undefined) return own;
  if (currentPerk(pl) === 'E' && pl.weaponSlots?.length)
    return pl.weaponSlots
      .map(
        (slot) =>
          /** @type {Record<string, string>} */ ({
            minigun: 'MINIGUN',
            flame: 'FLAME',
            spread: 'SPREAD',
            rocket: 'ROCKETS',
            laser: 'LASER',
            rapid: 'RAPID',
          })[slot.type] +
          ' ' +
          Math.ceil(slot.t) +
          's',
      )
      .join(' + ');
  return pl.weapon === 'blaster'
    ? (activeRoom()?.defaultGunName?.(pl) ?? 'BLASTER')
    : WEAPONS[pl.weapon].name +
        (currentPerk(pl) === 'F' ? ' LV ' + specialistLevel(pl) : '') +
        (currentPerk(pl) === 'D' ? ' ∞' : pl.weaponT > 0 ? ' ' + Math.ceil(pl.weaponT) + 's' : '');
}
export function playerMuzzle(pl = world.p) {
  return { x: pl.x, y: pl.y };
}
/**
 * @param {number} x
 * @param {number} y
 */
export function aimFromPlayer(x, y, pl = world.p) {
  const o = playerMuzzle(pl);
  return Math.atan2(y - o.y, x - o.x);
}
export const GUN_DROPS = ['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'];
export const randomGun = () => GUN_DROPS[irnd(0, GUN_DROPS.length - 1)];
export function throwEquippedWeapon(pl = world.p) {
  if (currentPerk(pl) !== 'B' || !pl.storedWeapon || pl.vehicle || pl.deadT > 0 || world.state.mode !== 'play')
    return false;
  const thrown = pl.weapon,
    stored = pl.storedWeapon,
    storedT = pl.storedWeaponT,
    storedMax = pl.storedWeaponMax || weaponTime(undefined, pl),
    a = pl.aim ?? -Math.PI / 2,
    m = playerMuzzle(pl),
    speed = dv('ability.throwSpeed');
  world.bullets.push({
    owner: pl.pid ?? 0,
    x: m.x,
    y: m.y,
    px: m.x,
    py: m.y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    angle: a,
    type: 'tossed',
    weaponKind: thrown,
    t: dv('ability.throwLife'),
    r: 10,
    damage: dv('ability.throwDamage') * (1 + bonusValue('damage', pl)),
    dead: false,
    hitIds: new Set(),
  });
  pl.weapon = stored;
  pl.weaponT = storedT;
  pl.weaponMax = storedMax;
  pl.storedWeapon = null;
  pl.storedWeaponT = 0;
  pl.storedWeaponMax = 0;
  pl.fireT = 0.12;
  audio.play('power');
  floatText('THROW + SWAP', pl.x, pl.y - 33, WEAPONS[pl.weapon].color, 1.2);
  updateHUD(true);
  return true;
}
/** @param {number} a The aim angle. */
export function firePlayer(a, demo = false, pl = world.p) {
  if (!demo && (pl.rollT > 0 || arcadeInputBlocked())) return;
  const room = activeRoom();
  if (room?.fireAll?.(a, demo, pl)) return;
  if (currentPerk(pl) !== 'E' || room?.singleGun || pl.vehicle || !pl.weaponSlots?.length)
    return fireSinglePlayer(a, demo, pl);
  for (const slot of pl.weaponSlots) {
    if (slot.fireT > 0) continue;
    pl.weapon = slot.type;
    pl.fireT = 0;
    fireSinglePlayer(a, demo, pl);
    slot.fireT = pl.fireT;
  }
  syncTripleLoadout(pl);
}
/** @param {string} type */
export function weaponBaseDamage(type) {
  return dv('weapon.' + type + '.baseDamage', WEAPONS[type].damage);
}
/**
 * @param {string} type
 * @param {number} level
 */
export function weaponLevelDamageScale(type, level) {
  return type === 'rocket' ? 1 + 0.25 * (level - 1) : 1;
}
/** @param {number} a The aim angle. */
export function fireSinglePlayer(a, demo = false, pl = world.p) {
  if (pl.fireT > 0 || pl.deadT > 0) return;
  const room = activeRoom();
  if (room?.fire?.(a, demo, pl)) return;
  const type = pl.vehicle ? VEHICLE_STATS[pl.vehicle.type].gun : pl.weapon,
    w = WEAPONS[type],
    level = specialistLevel(pl, type);
  const power = (1 + bonusValue('damage', pl)) * dv('player.damage') * dv('weapon.' + type + '.damage', 1);
  const damage = weaponBaseDamage(type) * weaponLevelDamageScale(type, level) * power;
  pl.fireT =
    dv('weapon.' + type + '.interval', w.rate) /
    (1 + bonusValue('rate', pl)) /
    specializationScale(type, pl) /
    dv('player.fireRate');
  pl.aim = a;
  const cx = Math.cos(a),
    cy = Math.sin(a),
    muzzle = playerMuzzle(pl);
  room?.weaponFired?.(type, a, pl);
  if (type === 'minigun') {
    // Hitscan: find the first ray/circle intersection and apply damage now.
    // The short line below is only a flash. There is no projectile entity.
    const dx = cx,
      dy = cy;
    // Test from the weapon origin, not past nearby enemies at the barrel tip.
    const origin = muzzle;
    const range = dv('weapon.minigun.range');
    const pierced = new Set();
    for (let n = 0; n < level; n++) {
      let nearest = rayWallDistance(origin.x, origin.y, dx, dy),
        target = null;
      if (range > 0) nearest = Math.min(nearest, range);
      for (const e of world.enemies) {
        if (e.dead || e.claimable || e.spawn > 0.34 || pierced.has(e)) continue;
        const t = rayCircle(origin.x, origin.y, dx, dy, e.x, e.y, e.r + 2);
        if (t !== null && t < nearest) {
          nearest = t;
          target = e;
        }
      }
      // Room things that stop or take the ray (snake tails, food, enemy shots, steel balls).
      if (room?.rayTargets) ({ nearest, target } = room.rayTargets(origin, dx, dy, nearest, target));
      if (world.boss && !world.boss.dead && world.state.phase === 'boss') {
        const t = rayCircle(origin.x, origin.y, dx, dy, world.boss.x, world.boss.y, world.boss.r);
        if (t !== null && t < nearest) {
          nearest = t;
          target = world.boss;
        }
      }
      const start = { x: origin.x + dx * Math.min(19, nearest), y: origin.y + dy * Math.min(19, nearest) };
      const end = { x: origin.x + dx * nearest, y: origin.y + dy * nearest };
      room?.rayImpact?.(origin, end, damage, pl);
      if (target) {
        if (room?.rayHit?.(target, dx, dy, pl)) {
          // the room took it (a shot cleared, a ball pushed, food broken)
        } else if (target === world.boss) damageBoss(damage, pl);
        else damageEnemy(target, damage, undefined, undefined, undefined, pl);
        if (!demo) world.state.hits++;
        spark(end.x, end.y, '#fff2b0', 4, 115);
      } else spark(end.x, end.y, '#e6cc80', 2, 75);
      world.shotLines.push({ x: start.x, y: start.y, ex: end.x, ey: end.y, t: 0.055, max: 0.055, color: '#f6e3a0' });
      if (world.shotLines.length > 12) world.shotLines.shift();
      if (!target || !world.enemies.includes(target)) break;
      pierced.add(target);
    }
    if (!demo) {
      world.state.shots++;
      recordBump('shots', undefined, pl);
    }
  } else if (type === 'flame') {
    const reach = dv('weapon.flame.range') * (1 + 0.25 * (level - 1)) * (1 + bonusValue('specialization', pl)),
      halfAngle = dv('weapon.flame.angle') * (1 + 0.15 * (level - 1));
    for (const e of world.enemies) {
      if (e.dead || e.claimable || e.spawn > 0.34) continue;
      const dx = e.x - muzzle.x,
        dy = e.y - muzzle.y,
        d = Math.hypot(dx, dy),
        angle = Math.atan2(dy, dx);
      const off = Math.atan2(Math.sin(angle - a), Math.cos(angle - a));
      if (
        d < reach + e.r &&
        Math.abs(off) < halfAngle + Math.asin(Math.min(1, e.r / Math.max(d, 1))) &&
        (room?.visible?.(muzzle, e) ?? true)
      ) {
        e.burnT = dv('weapon.flame.burn') * (1 + 0.25 * (level - 1));
        const burn = dv('weapon.flame.burnDamage', w.burnDamage) * power * dv('weapon.flame.burnPower');
        if (burn >= e.burnDmg) e.burnOwner = pl.pid ?? 0;
        e.burnDmg = Math.max(e.burnDmg, burn);
        damageEnemy(e, damage, false, 'fire', undefined, pl);
        if (!demo) world.state.hits++;
      }
    }
    if (world.boss && !world.boss.dead && world.state.phase === 'boss') {
      const d = dist(muzzle, world.boss),
        angle = Math.atan2(world.boss.y - muzzle.y, world.boss.x - muzzle.x);
      if (
        d < reach + world.boss.r &&
        Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a))) <
          halfAngle + Math.asin(Math.min(1, world.boss.r / Math.max(d, 1)))
      ) {
        damageBoss(dv('weapon.flame.bossDamage', w.bossDamage) * power, pl);
        if (!demo) world.state.hits++;
      }
    }
    room?.flameHits?.(muzzle, a, reach, halfAngle, pl);
    for (let i = 0; i < 7; i++) {
      const off = rnd(-halfAngle, halfAngle),
        v = (rnd(300, 410) * reach) / 172,
        life = rnd(0.28, 0.43);
      world.flames.push({
        x: muzzle.x + cx * 22,
        y: muzzle.y + cy * 22,
        vx: Math.cos(a + off) * v,
        vy: Math.sin(a + off) * v,
        t: life,
        max: life,
        size: rnd(5, 10),
        seed: simRandom(),
      });
    }
    if (world.flames.length > ENTITY_CAPS.flames) world.flames.splice(0, world.flames.length - ENTITY_CAPS.flames);
    if (!demo) {
      world.state.shots++;
      recordBump('shots', undefined, pl);
    }
  } else {
    const shot = /** @param {number} angle */ (angle, side = 0) => {
      const c = Math.cos(angle),
        s = Math.sin(angle),
        speed = dv('weapon.' + type + '.speed', type === 'rocket' ? 410 : type === 'laser' ? 880 : 680);
      world.bullets.push({
        owner: pl.pid ?? 0,
        x: muzzle.x + cx * 19 - cy * side,
        y: muzzle.y + cy * 19 + cx * side,
        px: muzzle.x,
        py: muzzle.y,
        vx: c * speed,
        vy: s * speed,
        angle,
        type,
        t: dv('weapon.' + type + '.life', 1.7),
        r: type === 'rocket' ? 5 : type === 'laser' ? 3 * (1 + bonusValue('specialization', pl)) : 3,
        damage,
        blastScale: type === 'rocket' ? Math.sqrt(1 + bonusValue('specialization', pl)) : undefined,
        weaponLevel: level > 1 ? level : undefined,
        dead: false,
        hitIds: new Set(),
      });
      if (!demo) {
        world.state.shots++;
        recordBump('shots', undefined, pl);
      }
    };
    if (type === 'spread') {
      const n = dv('weapon.spread.pellets') + 2 * (level - 1) + extraSpreadPellets(pl),
        half = dv('weapon.spread.angle');
      for (let i = 0; i < n; i++) shot(a + (n === 1 ? 0 : ((i / (n - 1)) * 2 - 1) * half));
    } else if (type === 'rapid') {
      for (let i = 0; i < level; i++)
        shot(a + rnd(-0.025, 0.025), level === 1 ? (world.state.shots % 2 ? 4 : -4) : (i - (level - 1) / 2) * 8);
    } else if (type === 'laser') {
      for (let i = 0; i < level; i++) shot(a, (i - (level - 1) / 2) * 10);
    } else shot(a);
    // Guests reject snapshots with more than 800 bullets; the ink and Ringfall guns cap at 600 too.
    if (world.bullets.length > ENTITY_CAPS.bullets) world.bullets.splice(0, world.bullets.length - ENTITY_CAPS.bullets);
  }
  if (pl.vehicle) {
    pl.vehicle.aim = a;
    pl.vehicle.flash = 0.06;
  }
  if (!demo)
    audio.play(
      type === 'minigun'
        ? 'minigun'
        : type === 'flame'
          ? 'flame'
          : type === 'rocket'
            ? 'rocket'
            : type === 'laser'
              ? 'laser'
              : 'shot',
    );
  spark(muzzle.x + cx * 26, muzzle.y + cy * 26, w.color, type === 'flame' ? 1 : 2, 60);
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} dx
 * @param {number} dy
 */
export function rayWallDistance(x, y, dx, dy) {
  // World bounds stay the same when the camera zooms or turns.
  let d = Math.hypot(BOUNDS.r - BOUNDS.l, BOUNDS.b - BOUNDS.t);
  if (dx > 0.0001) d = Math.min(d, (BOUNDS.r - x) / dx);
  else if (dx < -0.0001) d = Math.min(d, (BOUNDS.l - x) / dx);
  if (dy > 0.0001) d = Math.min(d, (BOUNDS.b - y) / dy);
  else if (dy < -0.0001) d = Math.min(d, (BOUNDS.t - y) / dy);
  return Math.max(0, activeRoom()?.rayWall?.(x, y, dx, dy, d) ?? d);
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} a
 */
export function emitBullet(x, y, a, speed = 150, type = 'normal', source = 'house') {
  if (
    !dv('enemy.fire') ||
    (source === 'house' && !dv('boss.attacks')) ||
    world.enemyBullets.length >= ENTITY_CAPS.enemyBullets
  )
    return;
  speed *=
    dv('enemy.bulletSpeed') * (source === 'house' ? dv('boss.bulletSpeed') : dv('enemy.' + source + '.bulletSpeed', 1));
  world.enemyBullets.push({
    x,
    y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    t: 7,
    r: type === 'big' ? 6 : 4,
    type,
    dead: false,
  });
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} dmg
 */
export function splash(x, y, r, dmg, owner = world.p.pid ?? 0) {
  const room = activeRoom();
  if (room?.splash?.(x, y, r, dmg, owner)) return;
  explode(x, y, r);
  room?.splashHits?.(x, y, r, owner);
  for (const e of world.enemies)
    if (!e.dead && Math.hypot(e.x - x, e.y - y) < r + e.r && (room?.visible?.({ x, y }, e) ?? true))
      damageEnemy(e, dmg, false, 'normal', owner);
  if (world.boss && !world.boss.dead && Math.hypot(world.boss.x - x, world.boss.y - y) < r + world.boss.r)
    damageBoss(dmg);
}
// The bonus scales blast area; square-root radius scaling keeps +100% = twice the area.
// Capture it on the shot so delayed blasts retain the firing contestant's benefit.
/** @param {Thing} b */
export function rocketBlast(b) {
  return dv('weapon.rocket.blast') * (1 + 0.3 * ((b.weaponLevel || 1) - 1)) * (b.blastScale || 1);
}
/** @param {number} dt */
export function updateBullets(dt) {
  const room = activeRoom();
  if (room?.updateBullets?.(dt)) return;
  for (const b of world.bullets) {
    if (b.dead) continue;
    b.px = b.x;
    b.py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.t -= dt;
    if (b.type === 'rocket' && simRandom() < 0.6)
      world.particles.push({
        x: b.px,
        y: b.py,
        vx: rnd(-10, 10),
        vy: rnd(-10, 10),
        t: 0.3,
        max: 0.3,
        c: '#84978a',
        size: 4,
        gravity: 0,
      });
    room?.bulletStep?.(b);
    if (b.dead) continue;
    if (b.t <= 0 || b.x < BOUNDS.l - 5 || b.x > BOUNDS.r + 5 || b.y < BOUNDS.t - 5 || b.y > BOUNDS.b + 5) {
      if (b.type === 'rocket')
        splash(
          clamp(b.x, AX(65), AX(895)),
          clamp(b.y, AY(75), AY(482)),
          (rocketBlast(b) * 48) / 61,
          b.damage * 0.8,
          b.owner ?? 0,
        );
      else spark(b.x, b.y, C.gold, 3, 80);
      b.dead = true;
      continue;
    }
    if (rBulletContact(b) || tBulletContact(b) || gBulletWall(b) || gFoodHit(b) || geoTailBlocks(b)) continue;
    let hit = null;
    for (const e of b.type === 'laser' ? world.enemies : nearby(b.x, b.y)) {
      if (e.dead || e.claimable || e.spawn > 0.34 || b.hitIds.has(e.id)) continue;
      if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) {
        hit = e;
        break;
      }
    }
    const bossHit =
      world.boss &&
      !world.boss.dead &&
      world.state.phase === 'boss' &&
      !b.hitIds.has('boss') &&
      Math.hypot(b.x - world.boss.x, b.y - world.boss.y) < world.boss.r + b.r;
    if (hit || bossHit) {
      world.state.hits++;
      if (b.type === 'rocket') {
        b.dead = true;
        splash(b.x, b.y, rocketBlast(b), b.damage, b.owner ?? 0);
      } else {
        if (hit) {
          damageEnemy(hit, b.damage, false, 'normal', b.owner ?? 0);
          gMagicImpact(b, hit);
          b.hitIds.add(hit.id);
        }
        if (bossHit) {
          damageBoss(b.damage);
          b.hitIds.add('boss');
          spark(b.x, b.y, '#ffc59a', 5, 90);
        }
        if (b.type !== 'laser' || !dv('weapon.laser.pierce')) b.dead = true;
      }
    }
  }
  world.bullets = world.bullets.filter((b) => !b.dead);
  const coopTargets = coop.running ? coopLiving() : null;
  for (const b of world.enemyBullets) {
    if (b.dead) continue;
    b.px = b.x;
    b.py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.t -= dt;
    if (room?.enemyBulletStep?.(b, dt)) continue;
    if (b.dead) continue;
    if (b.t <= 0 || b.x < BOUNDS.l - 5 || b.x > BOUNDS.r + 5 || b.y < BOUNDS.t - 5 || b.y > BOUNDS.b + 5) {
      b.dead = true;
      continue;
    }
    if (coopTargets) {
      const q = coopTargets.find((q) => Math.hypot(b.x - q.x, b.y - q.y) < q.r + b.r - 2);
      if (q) {
        b.dead = true;
        hitPlayer(undefined, q);
      }
    } else if (world.p.deadT <= 0 && Math.hypot(b.x - world.p.x, b.y - world.p.y) < world.p.r + b.r - 2) {
      b.dead = true;
      hitPlayer();
    }
  }
  world.enemyBullets = world.enemyBullets.filter((b) => !b.dead);
}
