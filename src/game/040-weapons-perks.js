import { C } from '../core/constants.js';
import { INK_INVENTORY_FIELDS } from '../rooms/experiment/paint.js';
import { hMagazine } from '../rooms/halo/player.js';
import { activeRoom } from '../rooms/registry.js';
import { BOOSTS } from '../content/boosts.js';
import { STARTING_PERKS, WEAPONS } from '../content/weapons.js';
import { clamp, coop, simRandom } from './010-core.js';
import { PRIZE_PHASES, world } from './018-state.js';
import { floatText } from './080-camera-combat-a.js';
import { SECRETS } from './165-rooms-blueprints-b.js';
import { updateHUD } from './230-render-hud.js';
import { dv } from './415-dev-tools-b.js';
import { devWeaponTime } from './420-dev-tools-2.js';
// Combat balance, revision 2. Assets and vehicle rules are unchanged.
// Starting perk revision: one run perk changes wipe, weapon inventory, or item pull behavior.
export const TACTICAL_ROLL_SECONDS = 0.38,
  TACTICAL_ROLL_COOLDOWN = 3,
  TACTICAL_ROLL_SPEED = 560;
/**
 * @param {unknown} value A perk letter from a menu, a save or the network.
 * @returns {string}
 */
export function cleanStartingPerk(value) {
  return typeof value === 'string' && Object.hasOwn(STARTING_PERKS, value) ? value : 'A';
}
export const CLEAR_IDLE_SECONDS = 8,
  CLEAR_IDLE_REPEAT_SECONDS = 12;
export const BASE_WEAPON_SECONDS = 7;
export const WEAPON_TIME_BOOST = 0.125;
// Lower shot frequency by 25%. Movement and warning times use normal game time.
export const ENEMY_FIRE_SCALE = 0.75;
// Phase boundaries use fractions, so only health scales with the team size.
export const HOUSE_PHASES = Object.freeze([
  { name: 'ARMORED', title: 'HOUSE SECURITY', hint: 'DODGE THE TWIN CANNONS', color: '#f4cf61' },
  {
    name: 'BREACHED',
    title: 'ARMOR BREACH',
    hint: 'MOVE BETWEEN THE SPIRAL SHOTS / AVOID THE MARKS',
    color: '#f29c79',
  },
  { name: 'MELTDOWN', title: 'CORE MELTDOWN', hint: 'DODGE THE RAM / USE THE GAPS IN THE PULSE', color: '#ff7188' },
]);
// Later phases halve warning lengths and double projectile cadence each time.
export function houseTempo(b = world.boss) {
  return 2 ** (Math.max(1, Math.min(3, b?.phase || 1)) - 1);
}
/**
 * @param {string} key
 * @param {number} seconds
 */
export function houseTell(key, seconds, b = world.boss) {
  return dv(key, seconds) / houseTempo(b);
}

export const THEMED_ROOMS = new Set([
  'geometry',
  'gauntlet',
  'tilt',
  'robotron',
  'halo',
  'powder',
  'haunted',
  'paint',
  'drift',
  'train',
]);
export function startingPerksEnabled(id = world.circuit?.current) {
  return !THEMED_ROOMS.has(id) && !THEMED_ROOMS.has(SECRETS[id]?.parent);
}
export function selectedPerk(q = world.p) {
  return q === q ? q.perk : q?.perk;
}
export function currentPerk(q = world.p) {
  return startingPerksEnabled() ? selectedPerk(q) : null;
}
// Gifts record the benefit at collection time. A disabled Double Deal cannot
// double a theme reward later, and bonuses already earned never disappear.
/** @param {string} id A gift stat: damage, rate, speed, ammo, magnet, prize, luck, specialization... */
export function bonusValue(id, q = world.p) {
  const personal = Math.max(0, Number(q?.bonuses?.[id]) || 0);
  // Legacy stacks are only a developer tuning input. Collected gifts live on q.
  const legacy =
    /** @type {Record<string, number>} */ ({
      damage: 0.2,
      rate: 0.06,
      speed: 0.05,
      ammo: BASE_WEAPON_SECONDS * WEAPON_TIME_BOOST,
      magnet: 17.5 / 55,
    })[id] ??
    BOOSTS[id]?.tiers[0] ??
    0;
  // WHY cast: only damage, rate, speed, ammo and magnet have a dev stack; any other id reads undefined (the || 0).
  const value =
    personal +
    legacy * ((world.state.boosts?.[/** @type {keyof RunState['boosts']} */ (id)] || 0) + (q?.giftBonus?.[id] || 0));
  return id === 'luck' ? Math.min(100, value) : value;
}
/** @param {string} type */
export function specializationScale(type, q = world.p) {
  return type === 'minigun' ? 1 + bonusValue('specialization', q) : 1;
}
export function extraSpreadPellets(q = world.p) {
  const value = bonusValue('specialization', q),
    whole = Math.floor(value);
  return 2 * (whole + (simRandom() < value - whole ? 1 : 0));
}
export function pickupRange(q = world.p) {
  return (
    (world.state.phase === 'jackpot' ? 210 : PRIZE_PHASES.includes(world.state.phase) ? 69 : 55) *
    (1 + bonusValue('magnet', q)) *
    dv('player.magnet')
  );
}
/** @param {number} value */
export function prizePayout(value, q = world.p) {
  return Math.round(value * (1 + bonusValue('prize', q)));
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
/** @param {string} id */
export function grantGiftStat(id, tier = 1, q = world.p) {
  const amount = BOOSTS[id].tiers[tier - 1] * (currentPerk(q) === 'G' ? 2 : 1);
  q.bonuses ||= {};
  const before = q.bonuses[id] || 0;
  q.bonuses[id] = id === 'luck' ? Math.min(100, before + amount) : Math.round((before + amount) * 10000) / 10000;
  q.bonusCount = (q.bonusCount || 0) + 1;
  return q.bonuses[id] - before;
}
/**
 * @param {string} from The room being left.
 * @param {string} id The room being entered.
 */
export function themePerkTransition(from, id) {
  const enabled = startingPerksEnabled(id),
    wasEnabled = startingPerksEnabled(from);
  for (const q of coop.running ? coop.players : [world.p]) {
    if (!enabled) {
      if (wasEnabled && !q.themeOriginal)
        q.themeOriginal = Object.fromEntries(
          INK_INVENTORY_FIELDS.map((k) => [k, k === 'weaponSlots' ? (q[k] || []).map((slot) => ({ ...slot })) : q[k]]),
        );
      resetWeaponInventory('blaster', q);
      q.rollT = 0;
      q.pullT = 0;
      q.pullReadyT = 0;
      if (q === world.p) {
        world.p.pullT = 0;
        world.p.pullReadyT = 0;
      }
    } else if (!wasEnabled) {
      if (q.themeOriginal) Object.assign(q, q.themeOriginal);
      else resetWeaponInventory('blaster', q);
      q.themeOriginal = null;
    }
  }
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
export function extendWeaponGift(q = world.p, inventory = q, suspended = false, delta = 1, bonus = 'ammo') {
  if (inventory === q)
    for (const key of ['themeOriginal', 'inkOriginal', 'hOriginal'])
      if (q[key]) extendWeaponGift(q, q[key], true, delta, bonus);
  const linked = (suspended ? selectedPerk(q) : currentPerk(q)) === 'E',
    ammo = bonusValue('ammo', q),
    specialization = bonusValue('specialization', q);
  const max = /** @param {string} type */ (type) => weaponDurationValue(type, q, linked, ammo, specialization);
  const extra = /** @param {string} type */ (type) =>
    max(type) -
    weaponDurationValue(
      type,
      q,
      linked,
      Math.max(0, ammo - (bonus === 'ammo' ? delta : 0)),
      Math.max(0, specialization - (bonus === 'specialization' ? delta : 0)),
    );
  if (linked && inventory.weaponSlots?.length) {
    for (const slot of inventory.weaponSlots) {
      slot.t += extra(slot.type);
      slot.max = max(slot.type);
    }
    const first = inventory.weaponSlots[0];
    inventory.weaponT = first.t;
    inventory.weaponMax = first.max;
  } else if (inventory.weaponT > 0) {
    inventory.weaponT += extra(inventory.weapon);
    inventory.weaponMax = max(inventory.weapon);
  }
  if (inventory.storedWeapon) {
    inventory.storedWeaponT += extra(inventory.storedWeapon);
    inventory.storedWeaponMax = max(inventory.storedWeapon);
  }
  if (inventory === q && q.hGuns && bonus === 'ammo')
    for (const gun of q.hGuns) {
      const capacity = hMagazine(gun, q),
        previous = hMagazine(gun, q, Math.max(0, ammo - delta));
      gun.ammo = Math.min(capacity, gun.ammo + capacity - previous);
    }
}
/**
 * @param {string} type
 * @param {number} value
 */
export function bonusText(type, value) {
  return (
    '+' + (type === 'ammo' ? value.toFixed(1) + 's' : type === 'luck' ? value : Math.round(value * 10000) / 100 + '%')
  );
}
/** @param {string} type */
export function giftDetail(type, q = world.p, tier = 1) {
  return bonusText(type, BOOSTS[type].tiers[tier - 1] * (currentPerk(q) === 'G' ? 2 : 1)) + ' ' + BOOSTS[type].name;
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
