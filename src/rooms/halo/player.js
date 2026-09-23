import { BOUNDS } from '../../core/constants.js';
import { H_GUNS } from './data.js';
import { hDamage } from './enemies.js';
import { hBurst, hRing, hSound } from './render.js';
import {
  hAction,
  hBlast,
  hBlock,
  hInside,
  hLiving,
  hSetNotice,
  hStat,
  hState,
  hStrike,
  hTrack,
  hTravel,
  isHalo,
} from './room.js';
import { clamp, coop, dist, norm, rnd, settings } from '../../game/010-core.js';
import { ENTITY_CAPS, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { BASE_WEAPON_SECONDS, bonusValue, currentPerk } from '../../game/040-weapons-perks.js';
import { floatText } from '../../game/080-camera-combat-a.js';
import { canUsePerkAction } from '../../game/085-camera-combat-b.js';
import { hitPlayerLocal, timedProtection } from '../../game/090-pickups-damage.js';
import { rayCircle } from '../../game/190-combat-systems.js';
import { recordBump } from '../../game/280-records.js';
import { hitPlayer } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
/** @typedef {import('./room.js').HaloBody} HaloBody */
/** @typedef {import('./room.js').HaloMarine} HaloMarine */
/** @typedef {import('./room.js').HaloState} HaloState */
/** @typedef {keyof typeof H_GUNS} HaloGunId A RINGFALL gun id, a key of H_GUNS: 'assault', 'battle', 'magnum', ... 'sword'. */
/** @typedef {(typeof H_GUNS)[HaloGunId]} HaloGunSpec A gun's base stats (H_GUNS). */
/**
 * @typedef {{ id: HaloGunId, level: number, fireT: number, ammo: number, reload: number, heat: number, lock: number,
 *   charge: number, burst: number, burstT: number }} HaloGun A gun a player carries (hNewGun; player.hGuns).
 */
/** @typedef {{ e: Enemy, t: number, marine: false } | { e: HaloMarine, t: number, marine: true }} HaloShotHit */
/** @param {HaloGun} gun */
export function hGunLevel(gun, q = world.p) {
  return currentPerk(q) === 'F' ? clamp(gun.level || 1, 1, 3) : 1;
}
/** @param {HaloGun} gun */
export function hMagazine(gun, q = world.p, seconds = bonusValue('ammo', q)) {
  return Math.max(
    1,
    Math.round(H_GUNS[gun.id].mag * (currentPerk(q) === 'E' ? 0.5 : 1) * (1 + seconds / BASE_WEAPON_SECONDS)),
  );
}
/** @param {number} seconds */
export function hFireInterval(seconds, q = world.p) {
  return seconds / (1 + bonusValue('rate', q)) / dv('player.fireRate');
}
export function hInfiniteAmmo(q = world.p) {
  return currentPerk(q) === 'D' || dv('player.infiniteWeapon');
}
/** @param {HaloGun} gun */
export function hChargeTime(gun, q = world.p) {
  return dv('halo.overchargeTime') / (1 + 0.25 * (hGunLevel(gun, q) - 1));
}
/** @param {HaloGunId} id An unknown id gets the assault rifle. */
export function hNewGun(id, q = world.p) {
  /** @type {HaloGun} */
  const gun = {
    id: H_GUNS[id] ? id : 'assault',
    level: 1,
    fireT: 0,
    ammo: 0,
    reload: 0,
    heat: 0,
    lock: 0,
    charge: 0,
    burst: 0,
    burstT: 0,
  };
  gun.ammo = hMagazine(gun, q);
  return gun;
}
export function hSyncFire(q = world.p) {
  if (currentPerk(q) === 'E' && q.hGuns?.length)
    q.fireT = Math.min(...q.hGuns.map(/** @param {HaloGun} gun */ (gun) => gun.fireT || 0));
}
/**
 * @param {Player} q
 * @param {boolean} [reset]
 */
export function hPlayerInit(q, reset = false) {
  if (!q.hOriginal)
    q.hOriginal = {
      weapon: q.weapon,
      weaponT: q.weaponT,
      weaponMax: q.weaponMax,
      weaponLevel: q.weaponLevel || 1,
      weaponSlots: (q.weaponSlots || []).map(
        /** @param {{ type: string, t: number, max: number, fireT: number }} slot */ (slot) => ({ ...slot }),
      ),
      storedWeapon: q.storedWeapon,
      storedWeaponT: q.storedWeaponT,
      storedWeaponMax: q.storedWeaponMax,
    };
  q.weapon = 'blaster';
  q.weaponT = 0;
  q.weaponLevel = 1;
  q.weaponSlots = [];
  q.storedWeapon = null;
  q.storedWeaponT = 0;
  q.storedWeaponMax = 0;
  if (reset || !q.hGuns) {
    q.hGuns = [hNewGun(dv('halo.primary'), q), hNewGun(dv('halo.secondary'), q)];
    if (currentPerk(q) === 'E')
      q.hGuns = q.hGuns.filter(
        /**
         * @param {HaloGun} gun
         * @param {number} i
         * @param {HaloGun[]} all
         */
        (gun, i, all) => all.findIndex((other) => other.id === gun.id) === i,
      );
    q.hSlot = 0;
    q.hHP = dv('halo.health');
    q.hShield = dv('halo.shield');
    q.hGrenades = [dv('halo.frags'), dv('halo.stickies')];
    q.hGrenadeKind = 0;
    q.hHitT = 0;
    q.hGrenadeCD = 0;
    q.hMeleeCD = 0;
    q.hSwapCD = 0;
    q.hSwing = 0;
    q.hSwingAim = 0;
    q.hFireHeld = false;
    q.hFlash = 0;
  }
}
/** @param {HaloMarine} m */
export function hHitMarine(m) {
  if (
    m.dead ||
    m.hp <= 0 ||
    world.state.mode !== 'play' ||
    world.state.phase !== 'combat' ||
    /** @type {HaloState} */ (hState()).ready > 0
  )
    return false;
  m.hp = Math.max(0, m.hp - 1);
  m.hitT = 0.2;
  hBurst(m.x, m.y, '#e6c897', 0.3);
  if (m.hp === 0) {
    m.dead = true;
    m.fireT = 0;
    hStat('marineDeaths');
    hSetNotice(
      'MARINE ' +
        (m.id + 1) +
        ' DOWN / ' +
        /** @type {HaloState} */ (hState()).marines.filter((q) => !q.dead).length +
        ' SURVIVORS',
      4,
    );
    floatText('MARINE DOWN', m.x, m.y - 25, '#ffa8a0', 2);
  }
  return true;
}
/**
 * @param {HaloBody} q
 * @param {number} dx
 * @param {number} dy
 * @param {boolean} [clamped]
 */
export function hMove(q, dx, dy, clamped = true) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 7));
  const cover = hState()?.cover || [];
  for (let i = 0; i < steps; i++) {
    const nx = q.x + dx / steps,
      ny = q.y + dy / steps;
    if (!cover.some((b) => hInside(nx, q.y, b, q.r))) q.x = nx;
    if (!cover.some((b) => hInside(q.x, ny, b, q.r))) q.y = ny;
  }
  if (clamped) {
    q.x = clamp(q.x, BOUNDS.l + q.r, BOUNDS.r - q.r);
    q.y = clamp(q.y, BOUNDS.t + q.r, BOUNDS.b - q.r);
  }
}
export function hAbsorbHit(amount = 25, pl = world.p) {
  if (!isHalo() || pl.hDying) return false;
  if (!pl.hGuns) hPlayerInit(pl);
  if (
    dv('player.god') ||
    world.state.mode !== 'play' ||
    pl.invuln > 0 ||
    timedProtection(pl) > 0 ||
    pl.deadT > 0 ||
    world.state.phase !== 'combat' ||
    /** @type {HaloState} */ (hState()).ready > 0
  )
    return true;
  if (pl.vehicle || pl.shield > 0) return false;
  amount = Math.max(0, amount) * dv('halo.incomingDamage');
  pl.hHitT = dv('halo.shieldDelay');
  pl.invuln = 0.3;
  pl.hFlash = 0.22;
  const soak = Math.min(pl.hShield, amount);
  pl.hShield -= soak;
  amount -= soak;
  if (soak > 0) {
    hRing(pl.x, pl.y, '#8bdcff', 30, 0.22);
    hBurst(pl.x, pl.y, '#a0e6ff', 0.35);
    if (pl.hShield <= 0) {
      hSetNotice('SHIELD DOWN / BREAK LINE OF SIGHT TO RECHARGE', 3);
      audio.play('shield');
      hBurst(pl.x, pl.y, '#a8e5ff', 1);
    }
  }
  pl.hHP = Math.max(0, pl.hHP - amount);
  audio.play('hit');
  if (settings.fx) world.state.shake = Math.max(world.state.shake, 2.5);
  if (pl.hHP <= 0) {
    pl.invuln = 0;
    pl.hDying = true;
    hitPlayerLocal(amount, pl);
    pl.hDying = false;
    pl.hHP = dv('halo.health');
    pl.hShield = dv('halo.shield');
    pl.hHitT = 0;
    for (const gun of pl.hGuns) {
      gun.level = 1;
      gun.ammo = hMagazine(gun, pl);
      gun.reload = gun.heat = gun.lock = gun.burst = gun.charge = gun.fireT = 0;
    }
    pl.hGrenades = pl.hGrenades.map(/** @param {number} n */ (n) => Math.max(1, n));
  }
  return true;
}
export function hGun(q = world.p) {
  return q.hGuns?.[q.hSlot || 0];
}
/**
 * @param {HaloGun} g
 * @param {'damage' | 'rate' | 'speed' | 'spread' | 'reload'} key
 */
export function hWeaponValue(g, key, q = world.p) {
  const value = dv('halo.weapon.' + g.id + '.' + key, H_GUNS[g.id][key]),
    upgrade = hGunLevel(g, q) - 1;
  if (key === 'damage' && ['magnum', 'sniper', 'rocket', 'sword'].includes(g.id)) return value * (1 + 0.25 * upgrade);
  if (g.id === 'assault' && key === 'rate') return value / (1 + 0.15 * upgrade);
  if (g.id === 'assault' && key === 'spread') return value / (1 + 0.5 * upgrade);
  return value;
}
/**
 * @param {Player} q
 * @param {HaloGun} gun
 * @param {number} a
 * @param {string | null} [kind]
 * @param {number | null} [damage]
 * @param {Player} [pl]
 */
export function hShot(q, gun, a, kind = null, damage = null, pl = world.p) {
  const w = H_GUNS[gun.id],
    k = kind || w.kind,
    speed = hWeaponValue(gun, 'speed', q) * dv('halo.shotSpeed'),
    life = w.life,
    level = hGunLevel(gun, q);
  const bullet = {
    x: q.x + Math.cos(a) * 15,
    y: q.y + Math.sin(a) * 15,
    px: q.x,
    py: q.y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    angle: a,
    t: life,
    r: k === 'rocket' ? 5 : k === 'overcharge' ? 7 : k === 'needle' ? 3 : 2,
    damage: (damage ?? hWeaponValue(gun, 'damage', q)) * (1 + bonusValue('damage', q)) * dv('player.damage'),
    type: 'hShot',
    hKind: k,
    hWeapon: gun.id,
    weaponLevel: level > 1 ? level : undefined,
    owner: q.pid ?? 0,
    dead: false,
    hitIds: new Set(),
    hSpeed: speed,
  };
  if (k === 'overcharge') {
    bullet.damage = 4 * (1 + 0.25 * (level - 1)) * (1 + bonusValue('damage', q)) * dv('player.damage');
    bullet.vx = Math.cos(a) * 350;
    bullet.vy = Math.sin(a) * 350;
    bullet.hSpeed = 350;
    bullet.t = 2;
  }
  world.bullets.push(bullet);
  world.state.shots++;
  recordBump('shots', undefined, pl);
  q.hFlash = 0.055;
  if (world.bullets.length > ENTITY_CAPS.bullets) world.bullets.splice(0, world.bullets.length - ENTITY_CAPS.bullets);
}
/** @param {number} a */
export function hFire(a, pl = world.p) {
  if (currentPerk(pl) !== 'E') return hFireSingle(a, pl);
  if (!pl.hGuns) hPlayerInit(pl);
  const selected = pl.hSlot;
  try {
    for (let i = 0; i < pl.hGuns.length; i++) {
      const gun = pl.hGuns[i];
      if (gun.fireT > 0) continue;
      pl.hSlot = i;
      pl.fireT = 0;
      hFireSingle(a, pl);
      gun.fireT = pl.fireT;
    }
  } finally {
    pl.hSlot = selected;
    hSyncFire(pl);
  }
}
/** @param {number} a */
export function hFireSingle(a, pl = world.p) {
  const h = hState();
  if (!h || h.ready > 0 || h.stage === 'clear' || world.state.phase !== 'combat' || pl.deadT > 0) return;
  if (!pl.hGuns) hPlayerInit(pl);
  const gun = hGun(pl),
    level = hGunLevel(gun, pl);
  if (gun.burst > 0) return;
  if (gun.reload > 0 || gun.lock > 0 || pl.hSwapCD > 0) return;
  if (gun.ammo <= 0 && !hInfiniteAmmo(pl)) {
    hReload(pl);
    return;
  }
  pl.aim = a;
  if (gun.id === 'plasmaPistol') {
    gun.charge += 0.05;
    pl.fireT = hFireInterval(0.05, pl);
    if (gun.charge < hChargeTime(gun, pl)) return;
    hShot(pl, gun, a, 'overcharge', undefined, pl);
    gun.charge = 0;
    if (!hInfiniteAmmo(pl)) gun.ammo = Math.max(0, gun.ammo - 14);
    gun.heat += 0.34;
    pl.fireT = hFireInterval(0.55, pl);
    hSound('overcharge');
    return;
  }
  pl.fireT = hFireInterval(hWeaponValue(gun, 'rate', pl), pl);
  if (gun.id === 'battle') {
    gun.burst = 2 + level;
    gun.burstT = 0;
    return;
  }
  if (gun.id === 'sword') {
    hStrike(true, pl);
    if (!hInfiniteAmmo(pl)) gun.ammo = Math.max(0, gun.ammo - 7);
    return;
  }
  const count = gun.id === 'shotgun' ? 6 + 2 * level : gun.id === 'needler' ? level : 1;
  const spreadMax = hWeaponValue(gun, 'spread', pl);
  for (let i = 0; i < count; i++) {
    const spread = gun.id === 'shotgun' ? (i - (count - 1) / 2) * 0.065 : rnd(-spreadMax, spreadMax);
    hShot(pl, gun, a + spread, undefined, undefined, pl);
  }
  if (!hInfiniteAmmo(pl)) gun.ammo--;
  if (gun.id === 'plasmaRifle') {
    gun.heat = Math.min(1.2, gun.heat + 0.092 / (1 + 0.5 * (level - 1)));
    if (gun.heat >= 1) {
      gun.lock = dv('halo.overheatTime');
      hSetNotice('PLASMA RIFLE OVERHEATED / SWAP WEAPONS OR LET IT COOL', 2);
    }
  }
  hSound(gun.id);
}
/**
 * @param {Player} [q]
 * @param {HaloGun} [gun]
 */
export function hReload(q = world.p, gun = hGun(q)) {
  if (!gun || gun.reload > 0 || q.hSwapCD > 0 || (hInfiniteAmmo(q) && gun.heat <= 0)) return false;
  if (gun.ammo >= hMagazine(gun, q) && gun.heat <= 0) return false;
  gun.charge = 0;
  gun.burst = 0;
  gun.reload = hWeaponValue(gun, 'reload', q) * dv('halo.reloadScale');
  if (gun.id.startsWith('plasma') || gun.id === 'sword') gun.lock = Math.max(gun.lock, gun.reload);
  hSound('reload');
  return true;
}
/**
 * @param {number} dt
 * @param {{ firing: boolean }} v This step's controls (inputVector).
 * @param {Player} [pl]
 */
export function hPlayerTick(dt, v, pl = world.p) {
  if (!pl.hGuns) hPlayerInit(pl);
  for (const key of ['hHitT', 'hGrenadeCD', 'hMeleeCD', 'hSwapCD', 'hSwing', 'hFlash', 'hThrowCD'])
    pl[key] = Math.max(0, (pl[key] || 0) - dt);
  const h = /** @type {HaloState} */ (hState()),
    bonus = h.relays.find((r) => r.id === 'shield')?.captured;
  if (pl.hHitT <= 0 && pl.deadT <= 0)
    pl.hShield = Math.min(dv('halo.shield'), pl.hShield + dv('halo.shieldRate') * (bonus ? 1.35 : 1) * dt);
  for (const gun of pl.hGuns) {
    const before = gun.reload;
    gun.fireT = Math.max(0, (gun.fireT || 0) - dt);
    gun.reload = Math.max(0, gun.reload - dt);
    gun.lock = Math.max(0, gun.lock - dt);
    gun.heat = Math.max(0, gun.heat - dt * 0.23);
    if (before > 0 && gun.reload === 0) {
      gun.ammo = hMagazine(gun, pl);
      gun.heat = 0;
      audio.play('power');
    }
  }
  for (const gun of currentPerk(pl) === 'E' ? pl.hGuns : [hGun(pl)]) {
    if (gun.burst > 0) {
      gun.burstT -= dt;
      if (gun.burstT <= 0) {
        if (gun.ammo > 0 || hInfiniteAmmo(pl)) {
          hShot(pl, gun, pl.aim + rnd(-0.009, 0.009), undefined, undefined, pl);
          if (!hInfiniteAmmo(pl)) gun.ammo--;
          hSound('battle');
        }
        gun.burst--;
        gun.burstT = hFireInterval(0.065, pl);
      }
    }
    if (!v.firing && pl.hFireHeld && gun.id === 'plasmaPistol' && gun.charge > 0) {
      if (
        (gun.ammo > 0 || hInfiniteAmmo(pl)) &&
        gun.reload <= 0 &&
        gun.lock <= 0 &&
        h.ready <= 0 &&
        world.state.phase === 'combat'
      ) {
        hShot(pl, gun, pl.aim, undefined, undefined, pl);
        if (!hInfiniteAmmo(pl)) gun.ammo--;
        gun.fireT = hFireInterval(0.15, pl);
        if (currentPerk(pl) !== 'E') pl.fireT = gun.fireT;
        hSound('plasmaPistol');
      }
      gun.charge = 0;
    }
    if (gun.ammo <= 0 && gun.reload <= 0 && !hInfiniteAmmo(pl)) hReload(pl, gun);
  }
  hSyncFire(pl);
  pl.hFireHeld = v.firing;
  if (h.ready <= 0 && world.state.phase === 'combat') {
    if (pl.hPickupSpot && dist(pl, pl.hPickupSpot) > 62) pl.hPickupSpot = null;
    const rack = hNearestRack(pl);
    if (!pl.hPickupSpot && rack && dist(pl, rack) < 23 * (1 + bonusValue('magnet', pl))) {
      hAction('take', pl);
      pl.hPickupSpot = { x: rack.x, y: rack.y };
    }
  }
}
export function hNearestRack(q = world.p) {
  return (
    hState()
      ?.racks.filter(
        (r) =>
          !r.locked && r.t >= 0 && dist(q, r) < dv('halo.pickupRange') * (1 + bonusValue('magnet', q)) && !hBlock(q, r),
      )
      .sort((a, b) => dist(a, q) - dist(b, q))[0] || null
  );
}
/** @param {number} dt */
export function hGrenadeStep(dt) {
  const h = /** @type {HaloState} */ (hState());
  for (const g of h.grenades) {
    g.age += dt;
    g.t -= dt;
    if (g.attach) {
      const e = g.hostile
        ? hLiving().find((q) => (q.pid ?? 0) + 1 === g.attach)
        : world.enemies.find((e) => e.id === g.attach && !e.dead);
      if (e) {
        g.x = e.x;
        g.y = e.y;
      } else g.attach = 0;
    }
    if (!g.attach) {
      const before = { x: g.x, y: g.y };
      const tmp = { x: g.x, y: g.y, r: 5 };
      hMove(tmp, g.vx * dt, g.vy * dt);
      if (Math.abs(tmp.x - g.x) < Math.abs(g.vx * dt) * 0.4) g.vx *= -0.55;
      if (Math.abs(tmp.y - g.y) < Math.abs(g.vy * dt) * 0.4) g.vy *= -0.55;
      g.x = tmp.x;
      g.y = tmp.y;
      const drag = Math.exp(-1.25 * dt);
      g.vx *= drag;
      g.vy *= drag;
      if (g.kind === 'sticky' && g.age > 0.04) {
        const units = g.hostile ? hLiving() : world.enemies.filter((e) => !e.dead && e.spawn <= 0);
        for (const e of units)
          if (hSegmentHit({ px: before.x, py: before.y, x: g.x, y: g.y, r: 6 }, e) !== null) {
            g.x = e.x;
            g.y = e.y;
            g.attach = g.hostile ? (e.pid ?? 0) + 1 : e.id;
            g.t = Math.min(g.t, 1.05);
            g.vx = g.vy = 0;
            hSetNotice(
              g.hostile ? 'STUCK / SHIELD PROTECTION CAN BLOCK THE BLAST' : 'PLASMA STUCK / KEEP CLEAR OF THE BLAST',
              2,
            );
            break;
          }
      }
    }
    if (g.t <= 0)
      hBlast(
        g.x,
        g.y,
        g.r,
        g.hostile ? 36 : g.kind === 'sticky' ? dv('halo.stickyDamage') : dv('halo.fragDamage'),
        g.kind,
        g.owner,
        true,
        g.hostile,
      );
  }
  h.grenades = h.grenades.filter((g) => g.t > 0);
}
/**
 * @param {Thing} b A shot (x/y now, px/py last step, r).
 * @param {HaloBody} e
 * @param {number} [r]
 */
export function hSegmentHit(b, e, r = e.r) {
  const dx = b.x - b.px,
    dy = b.y - b.py,
    len = Math.hypot(dx, dy);
  if (len < 0.001) return dist(b, e) < r + b.r ? 0 : null;
  const t = rayCircle(b.px, b.py, dx / len, dy / len, e.x, e.y, r + b.r);
  return t !== null && t <= len ? t : null;
}
/** @param {number} dt */
export function hUpdateShots(dt) {
  const marines = /** @type {HaloState} */ (hState()).marines;
  for (const b of world.bullets) {
    if (b.dead) continue;
    if (!b.hitIds) b.hitIds = new Set();
    if (b.hKind === 'needle' || b.hKind === 'overcharge')
      hTrack(b, world.enemies, dt, b.hKind === 'needle' ? dv('halo.needleTurn') : 1.5);
    const wall = hTravel(b, dt),
      hits = /** @type {HaloShotHit[]} */ ([]);
    for (const e of world.enemies) {
      if (e.dead || e.spawn > 0 || b.hitIds.has(e.id)) continue;
      const t = hSegmentHit(b, e);
      if (t !== null) hits.push({ e, t, marine: false });
    }
    // Marines do not shoot each other. Player shots stop at the first recruit,
    // including sniper rounds; cover truncates the segment before this search.
    if (b.hKind !== 'marine')
      for (const e of marines) {
        if (e.dead) continue;
        const t = hSegmentHit(b, e);
        if (t !== null) hits.push({ e, t, marine: true });
      }
    hits.sort((a, b) => a.t - b.t);
    for (const { e, t, marine } of hits) {
      if (b.dead) break;
      if (!marine) world.state.hits++;
      if (b.hKind === 'rocket') {
        const n = norm(b.x - b.px, b.y - b.py);
        b.x = b.px + n.x * t;
        b.y = b.py + n.y * t;
        hBlast(b.x, b.y, 96 * (1 + 0.3 * ((b.weaponLevel || 1) - 1)), b.damage, 'rocket', b.owner, true);
        b.dead = true;
      } else if (marine) {
        hHitMarine(e);
        b.dead = true;
      } else {
        b.hitIds.add(e.id);
        hDamage(e, b.damage, b.hKind === 'marine' ? 'kinetic' : b.hKind || 'kinetic', b.owner, { x: b.px, y: b.py });
        if (b.hWeapon !== 'sniper' || b.hitIds.size >= 2 + (b.weaponLevel || 1)) b.dead = true;
      }
    }
    if (!b.dead && (wall || b.t <= 0)) {
      b.dead = true;
      if (b.hKind === 'rocket')
        hBlast(b.x, b.y, 96 * (1 + 0.3 * ((b.weaponLevel || 1) - 1)), b.damage, 'rocket', b.owner, true);
      else if (wall)
        hBurst(b.x, b.y, b.hKind === 'needle' ? '#e6a9f8' : b.hKind === 'plasma' ? '#80e4ff' : '#dccaa0', 0.22, false);
    }
  }
  world.bullets = world.bullets.filter((b) => !b.dead);
  const living = hLiving();
  for (const b of world.enemyBullets) {
    if (b.dead) continue;
    if (b.hKind === 'needle') hTrack(b, living, dt, 0.95);
    const wall = hTravel(b, dt);
    let hit = null,
      marine = false,
      first = Infinity;
    for (const q of living) {
      const d = hSegmentHit(b, q, q.r - 1);
      if (d !== null && d < first) {
        first = d;
        hit = q;
      }
    }
    for (const m of marines) {
      if (m.dead) continue;
      const d = hSegmentHit(b, m);
      if (d !== null && d < first) {
        first = d;
        hit = m;
        marine = true;
      }
    }
    if (hit) {
      b.dead = true;
      if (b.hKind === 'fuel') {
        const n = norm(b.x - b.px, b.y - b.py);
        b.x = b.px + n.x * first;
        b.y = b.py + n.y * first;
        hBlast(b.x, b.y, 62, b.damage || 30, 'fuel', -1, false, true);
      } else if (marine) hHitMarine(/** @type {HaloMarine} */ (hit));
      else if (coop.running) hitPlayer(b.damage || 17, /** @type {Player} */ (hit));
      else hitPlayer(b.damage || 17);
    } else if (wall || b.t <= 0) {
      b.dead = true;
      if (b.hKind === 'fuel' && wall) hBlast(b.x, b.y, 62, b.damage || 30, 'fuel', -1, false, true);
      else if (wall) hBurst(b.x, b.y, '#84d8ed', 0.18, false);
    }
  }
  world.enemyBullets = world.enemyBullets.filter((b) => !b.dead);
}
/** @param {Thing} item */
export function hCollect(item, pl = world.p) {
  if (!isHalo()) return false;
  if (item.type === 'hMed') {
    item.collected = true;
    pl.hHP = Math.min(dv('halo.health'), pl.hHP + 40);
    pl.hGrenades = pl.hGrenades.map(/** @param {number} n */ (n) => Math.min(4, n + 1));
    floatText('MEDKIT + GRENADES', pl.x, pl.y - 24, '#b9e7a9', 1);
    audio.play('power');
    return true;
  }
  return false;
}
export function hThrowSwap(pl = world.p) {
  if (!isHalo() || currentPerk(pl) !== 'B' || !canUsePerkAction(pl)) return false;
  const gun = hGun(pl),
    a = pl.aim;
  if (!hAction('swap', pl)) return false;
  world.bullets.push({
    x: pl.x,
    y: pl.y,
    px: pl.x,
    py: pl.y,
    vx: Math.cos(a) * 540,
    vy: Math.sin(a) * 540,
    angle: a,
    type: 'hShot',
    hKind: 'kinetic',
    hWeapon: gun.id,
    hThrown: true,
    t: 0.8,
    r: 9,
    damage: dv('ability.throwDamage') * dv('player.damage'),
    owner: pl.pid ?? 0,
    dead: false,
    hitIds: new Set(),
  });
  pl.hThrowCD = 1.2;
  return true;
}
