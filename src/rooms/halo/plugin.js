import { $ } from '../../core/dom.js';
import { clamp } from '../../core/math.js';
import { H_GUNS, H_SPECS } from './data.js';
import { hDev, hDevSchema, hPractice } from './dev.js';
import { hDamage, hDeath, hEnemyUpdate, hInitEnemy, isHEnemy } from './enemies.js';
import { hPollPad, hSetup } from './input.js';
import {
  hAbsorbHit,
  hChargeTime,
  hCollect,
  hFire,
  hFireInterval,
  hGun,
  hGunLevel,
  hInfiniteAmmo,
  hMagazine,
  hMove,
  hPlayerInit,
  hPlayerTick,
  hThrowSwap,
  hUpdateShots,
  hWeaponValue,
} from './player.js';
import { hBurst, hDrawWorld, hFX, hLocal, hSound, hSurround } from './render.js';
import { hAction, hBlock, hFinish, hInit, hIsCloaked, hLeave, hSafe, hStart, hState, hStep } from './room.js';
import { WEAPONS } from '../../content/weapons.js';
import { dev, dv } from '../../dev/state.js';
import { hudText } from '../../render/hud.js';
import { AX, AY } from '../../sim/adaptive.js';
import { currentPerk } from '../../sim/perks.js';
import { world } from '../../sim/state.js';
/** @typedef {import('./player.js').HaloGun} HaloGun */
/** @typedef {import('./player.js').HaloGunId} HaloGunId */
/** @typedef {import('./room.js').HaloState} HaloState */
// RINGFALL (the Halo homage): what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
/** @type {RoomPlugin} */
export const haloRoom = {
  id: 'halo',
  // Normal guns don't exist here: a player's gun waits at the door (themePerkTransition).
  ownWeapons: true,
  action: (hold) => hAction(hold ? 'melee' : 'grenade'),
  actionButton: () => ({
    label: world.p.hGrenadeKind ? 'PLASMA' : 'FRAG',
    aria: 'Tap to throw a grenade. Hold to strike.',
  }),
  actionCount: () => world.p.hGrenades?.[world.p.hGrenadeKind ?? 0],
  // The HUD weapon line shows the Ringfall guns (and swaps them when tapped).
  weaponLabel: (el) => hWeaponLabelHUD(el),
  weaponTap: () => hAction('swap'),
  weaponHold: () => hAction('type'),
  holdAction: true,
  // Undefined (not '') lets the shared objective line speak between stages.
  objective() {
    const h = hState();
    if (!h) return '';
    if (h.stage === 'relays') return 'RELAYS ' + h.relays.filter((q) => q.captured).length + '/3';
    if (h.stage === 'hunters') return 'HUNTERS ' + world.enemies.filter((e) => !e.dead && e.type === 'hHunter').length;
    if (h.stage === 'zealot') return 'SILENT JUDGMENT';
    if (h.stage === 'extract') return 'HOLD / ' + Math.ceil(Math.max(0, dv('halo.evacSeconds') - h.extraction)) + 's';
    return undefined;
  },
  idleBossHint: () => (hState()?.stage === 'hunters' ? 'FLANK HUNTERS / SHOOT THEIR BACKS' : ''),
  // WHY: outside RINGFALL the readiness is undefined, and undefined > 0 is false.
  bossPhasePause: () => /** @type {number} */ (hState()?.ready) > 0,
  healthBar: (q) => ({ hp: q.hHP, max: dv('halo.health'), shield: q.hShield, shieldMax: dv('halo.shield') }),
  markers(targets) {
    const h = hState();
    for (const r of h?.relays || []) if (!r.captured) targets.push({ x: r.x, y: r.y, label: r.name, priority: 2 });
    if (h?.stage === 'extract') targets.push({ x: 480, y: 300, label: 'EVAC', priority: 1 });
  },
  giftRow: 365,
  giftSpot: (gift) => Object.assign(gift, hSafe(gift.x, gift.y, 23)),
  // Dropped guns become Ringfall weapon racks.
  spawnPickup(type, x, y, ttl) {
    if (!world.state.halo || !WEAPONS[type]) return null;
    const id = {
      blaster: 'assault',
      spread: 'shotgun',
      rapid: 'plasmaRifle',
      minigun: 'assault',
      laser: 'sniper',
      rocket: 'rocket',
      flame: 'needler',
    }[type];
    const rack = {
      id: ++world.uid,
      x: clamp(x, AX(100), AX(861)),
      y: clamp(y, AY(103), AY(454)),
      gun: id,
      t: ttl,
      dropped: true,
    };
    world.state.halo.racks.push(rack);
    return rack;
  },
  takeDamage(e, dmg, kind, owner, noDrop, pl) {
    if (!isHEnemy(e) || kind === 'hRaw') return false;
    hDamage(e, dmg, kind, owner, null, noDrop, pl);
    return true;
  },
  enemyDeath(e, noDrop, kind, owner, pl) {
    if (!isHEnemy(e)) return false;
    hDeath(e, noDrop, pl);
    return true;
  },
  // Hits taken before the fight starts (or while a stage is getting ready) do not count against the secret.
  countsHit: () => world.state.phase === 'combat' && /** @type {HaloState} */ (hState()).ready <= 0,
  respawnPlayer(q) {
    hPlayerInit(q, true);
    Object.assign(q, hSafe(q.x, q.y, q.r));
  },
  singleGun: true,
  fire(a, demo, pl) {
    hFire(a, pl);
    return true;
  },
  movePlayer(pl, dx, dy) {
    hMove(pl, dx, dy, false);
    return true;
  },
  updateEnemy(e, dt, pl) {
    if (!isHEnemy(e)) return false;
    hEnemyUpdate(e, dt, pl);
    return true;
  },
  updateBullets(dt) {
    hUpdateShots(dt);
    return true;
  },
  fx: (dt) => hFX(dt),
  // Dev panel
  devWeapons(power) {
    if (!world.p.hGuns) return null;
    return world.p.hGuns.map(
      /**
       * @param {HaloGun} gun
       * @param {number} i
       */
      (gun, i) => ({
        id: gun.id,
        name: H_GUNS[gun.id].name,
        family: 'Ringfall',
        active: i === (world.p.hSlot || 0) || currentPerk() === 'E',
        level: hGunLevel(gun),
        ammo: gun.ammo,
        magazine: hMagazine(gun),
        reload: gun.reload,
        heat: gun.heat,
        lock: gun.lock,
        charge: gun.charge,
        cooldown: currentPerk() === 'E' ? gun.fireT : world.p.fireT,
        interval: gun.id === 'plasmaPistol' ? null : hFireInterval(hWeaponValue(gun, 'rate')),
        baseDamage: hWeaponValue(gun, 'damage'),
        damage: hWeaponValue(gun, 'damage') * power,
        damageMultiplier: power,
        damageBasis:
          gun.id === 'shotgun'
            ? 'Per pellet'
            : gun.id === 'sword'
              ? 'Per strike'
              : gun.id === 'plasmaPistol'
                ? 'Normal shot; overcharge uses separate damage'
                : 'Per projectile',
        speed: hWeaponValue(gun, 'speed') * dv('halo.shotSpeed'),
        cadence:
          gun.id === 'plasmaPistol'
            ? 'Tap release / charge ' + hChargeTime(gun).toFixed(2) + ' s'
            : gun.id === 'battle'
              ? 'Burst cycle'
              : 'Fire interval',
      }),
    );
  },
  devPlayerRows: (num) => [
    ['Health', num(world.p.hHP, 0) + ' / ' + dv('halo.health')],
    ['Energy shield', num(world.p.hShield, 1) + ' / ' + dv('halo.shield')],
  ],
  devAbilityRows: (sec) => [
    ['Grenades', (world.p.hGrenades || []).join(' / ')],
    ['Melee cooldown', sec(world.p.hMeleeCD || 0)],
  ],
  devLoadout() {
    hPlayerInit(world.p, true);
    if (currentPerk() === 'F') for (const gun of world.p.hGuns) gun.level = Math.round(dev.values['test.weaponLevel']);
  },
  ownsEnemy: (type) => isHEnemy({ type }),
  devNeedsRoom: 'Halo enemies require RINGFALL.',
  devAction(action) {
    if (action === 'refill') hDev('refill');
    if (action === 'clearAttacks') /** @type {HaloState} */ (hState()).grenades = [];
    if (action === 'endArrivals') {
      /** @type {HaloState} */ (hState()).spawnStopped = true;
      /** @type {HaloState} */ (hState()).drops = [];
    }
    if (action === 'finishRoom') {
      hFinish();
      return true;
    }
    return false;
  },
  // A co-op guest replays the host's room events.
  netEvent(e) {
    if (e.type === 'hSound' && [...Object.keys(H_GUNS), 'overcharge', 'melee', 'reload'].includes(e.sound))
      hSound(e.sound, false);
    else if (e.type === 'hBurst' && Number.isFinite(e.x) && Number.isFinite(e.y) && /^#[0-9a-fA-F]{6}$/.test(e.color))
      hBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
    else return false;
    return true;
  },
  leave(id) {
    if (id !== 'halo') hLeave();
  },
  step: (dt) => hStep(dt),
  drawWorld: () => hDrawWorld(),
  ownsWeaponLine: () => !!world.p.hGuns,
  loadoutText: (pl) =>
    pl.hGuns
      ? pl.hGuns
          .map(
            /** @param {HaloGun} gun */
            (gun) =>
              H_GUNS[gun.id].name +
              (currentPerk(pl) === 'F' ? ' LV ' + hGunLevel(gun, pl) : '') +
              (hInfiniteAmmo(pl) ? ' ∞' : ' / ' + gun.ammo + ' rounds'),
          )
          .join(' + ')
      : undefined,
  safeSpot: (x, y, r) => hSafe(x, y, r),
  playerTick: (dt, v, pl) => hPlayerTick(dt, v, pl),
  onWipe: () => {
    /** @type {HaloState} */ (hState()).grenades = [];
  },
  storedGunReady: (pl) => world.state.phase === 'combat' && !!pl.hGuns && !(pl.hThrowCD > 0 || pl.hSwapCD > 0),
  throwSwap: (pl) => hThrowSwap(pl),
  dismissRules() {
    if (hState()) /** @type {HaloState} */ (hState()).ready = 0;
  },
  ownCombat: true,
  drawSurround: () => hSurround(),
  // Touch aiming skips cloaked enemies and enemies behind cover.
  skipTarget: (target, pl) => hIsCloaked(target) || hBlock(pl, target, 2),
  // The shoulder buttons swap guns and throw grenades here, so they are not the wipe.
  padShouldersBusy: true,
  extendedFloor: { palette: ['#273c35', '#728e7b'] },
  initEnemy: (e) => hInitEnemy(e),
  reenter: () => hInit(true),
  start: () => hStart(),
  newRun() {
    hLocal.fx = [];
    hLocal.rings = [];
    hLocal.paths.clear();
  },
  guestAction(action, q) {
    if (typeof action !== 'string' || !action.startsWith('halo-')) return false;
    hAction(action.slice(5), q);
    return true;
  },
  collect: (item, pl) => hCollect(item, pl),
  absorbHit: (amount, pl) => hAbsorbHit(amount, pl),
  setup: () => hSetup(),
  overlays: () => ['haloGuide'],
  practice: () => hPractice('relays', $('haloPrimary').value, $('haloSecondary').value),
  // The ring is drawn every frame; there is no floor to prepare.
  paintFloor() {},
  combatPrompt: (key) =>
    key +
    ': GRENADE · ' +
    // WHY (cast): the other stages, and no mission, find no entry and fall through to the relay prompt.
    ({ hunters: 'FLANK THE HUNTERS', zealot: 'PLASMA BREAKS HIS SHIELD', extract: 'HOLD THE LANDING PAD' }[
      /** @type {'hunters' | 'zealot' | 'extract'} */ (hState()?.stage)
    ] || 'CAPTURE THE 3 RELAYS'),
  devSchema: () => hDevSchema(),
  devButton(action) {
    if (!action.startsWith('halo-')) return false;
    hDev(action.slice(5));
    return true;
  },
  devState: () => ({ ringfall: hState() ? { ...hState() } : null }),
  pollPad: () => hPollPad(),
  // An ammo gift fills each Ringfall gun's magazine by the capacity it adds.
  ammoGift(q, ammo, delta) {
    if (!q.hGuns) return;
    for (const gun of q.hGuns) {
      const capacity = hMagazine(gun, q),
        previous = hMagazine(gun, q, Math.max(0, ammo - delta));
      gun.ammo = Math.min(capacity, gun.ammo + capacity - previous);
    }
  },
  spawnRoom: (type) => (H_SPECS[type] ? 'halo' : undefined),
};

// The weapon line in the HUD: every carried gun with its state (perk E), or the current one with its level (perk F).
/** @param {HTMLElement} gunLabel */
export function hWeaponLabelHUD(gunLabel) {
  if (!world.p.hGuns) return false;
  const gun = /** @type {HaloGun} */ (hGun(world.p)),
    w = H_GUNS[gun.id];
  const gunStatus = /** @param {HaloGun} g */ (g) =>
      g.reload > 0
        ? 'RELOAD'
        : g.lock > 0
          ? 'COOLING'
          : g.charge > 0
            ? 'CHARGING'
            : hInfiniteAmmo(world.p)
              ? '∞'
              : String(g.ammo),
    status = gunStatus(gun);
  /** @type {Record<HaloGunId, string>} */
  const short = {
    assault: 'ASSAULT',
    battle: 'BURST',
    magnum: 'MAGNUM',
    plasmaPistol: 'PLASMA P',
    plasmaRifle: 'PLASMA R',
    needler: 'NEEDLER',
    shotgun: 'SHOTGUN',
    sniper: 'SNIPER',
    rocket: 'ROCKETS',
    sword: 'SWORD',
  };
  hudText(
    gunLabel,
    currentPerk(world.p) === 'E'
      ? world.p.hGuns.map(/** @param {HaloGun} g */ (g) => short[g.id] + ' ' + gunStatus(g)).join(' + ')
      : w.short + (currentPerk(world.p) === 'F' ? ' LV ' + hGunLevel(gun, world.p) : '') + ' / ' + status,
  );
  gunLabel.style.color = w.color;
  gunLabel.setAttribute('role', 'button');
  gunLabel.tabIndex = 0;
  gunLabel.setAttribute(
    'aria-label',
    (currentPerk(world.p) === 'E'
      ? world.p.hGuns.map(/** @param {HaloGun} g */ (g) => H_GUNS[g.id].name + '. ' + gunStatus(g)).join('. ') +
        '. All guns fire together'
      : w.name + (currentPerk(world.p) === 'F' ? ' level ' + hGunLevel(gun, world.p) : '') + '. ' + status) +
      '. Tap to swap. Hold to change grenade type.',
  );
  $('compactLives').setAttribute(
    'aria-label',
    world.p.lives + ' lives. ' + Math.ceil(world.p.hHP) + ' health. ' + Math.ceil(world.p.hShield) + ' shield.',
  );
  return true;
}
