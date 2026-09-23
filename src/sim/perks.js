import { C } from '../core/constants.js';
import { dist } from '../core/math.js';
import { activeRoom, roomById } from '../rooms/registry.js';
import { BOOSTS } from '../content/boosts.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { audio } from '../audio/audio.js';
import { dv } from '../dev/state.js';
import { inputVector } from '../input/keys.js';
import { useNuke } from '../net/dispatch.js';
import { coopAction } from '../net/session.js';
import { coop } from '../net/state.js';
import { recordBump } from '../records/records.js';
import { updateHUD } from '../render/hud.js';
import { arcadeInputBlocked } from './arcade.js';
import { damageBoss } from './boss.js';
import { THEMED_ROOMS, roomRecord } from './circuit.js';
import { floatText, spark } from './effects.js';
import { damageEnemy } from './enemies.js';
import { collect } from './pickups.js';
import { SECRETS } from './secrets.js';
import { world } from './state.js';
import { coopClaimLife, coopInputFor } from './team.js';
import {
  BASE_WEAPON_SECONDS,
  WEAPON_INVENTORY_FIELDS,
  WEAPON_TIME_BOOST,
  resetWeaponInventory,
  throwEquippedWeapon,
} from './weapons.js';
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
// Rooms with their own weapons (Ringfall, the Gauntlet, and their secret rooms): normal guns don't exist there.
/** @param {string} id */
export function ownWeaponsRoom(id) {
  return !!(roomById(id)?.ownWeapons || roomById(SECRETS[id]?.parent)?.ownWeapons);
}
// Themed rooms switch starting perks off. A player's gun comes along wherever normal guns exist; rooms with their own
// weapons put it away at the door and give it back when the player leaves, even after losing a life inside.
/**
 * @param {string} from The room being left.
 * @param {string} id The room being entered.
 */
export function themePerkTransition(from, id) {
  const enabled = startingPerksEnabled(id),
    stash = ownWeaponsRoom(id),
    wasStash = ownWeaponsRoom(from);
  for (const q of coop.running ? coop.players : [world.p]) {
    if (stash && !wasStash) {
      if (!q.themeOriginal)
        q.themeOriginal = Object.fromEntries(
          WEAPON_INVENTORY_FIELDS.map((k) => [
            k,
            k === 'weaponSlots' ? (q[k] || []).map((slot) => ({ ...slot })) : q[k],
          ]),
        );
      resetWeaponInventory('blaster', q);
    } else if (!stash && wasStash) {
      if (q.themeOriginal) Object.assign(q, q.themeOriginal);
      else resetWeaponInventory('blaster', q);
      q.themeOriginal = null;
    }
    if (!enabled) {
      q.rollT = 0;
      q.pullT = 0;
      q.pullReadyT = 0;
    }
  }
}
export function wipeCapacity(pl = world.p) {
  return currentPerk(pl) === 'A' ? dv('ability.wipeCapacity') : 0;
}
export function detonateWipe(pl = world.p) {
  if (world.state.mode !== 'play' || pl.lives <= 0 || pl.deadT > 0 || world.state.phase === 'transition') return false;
  activeRoom()?.onWipe?.(pl);
  if (world.circuit && ['combat', 'boss', 'bossIntro'].includes(world.state.phase)) roomRecord().wipes++;
  recordBump('wipes', undefined, pl);
  pl.nukeCD = dv('ability.wipeCooldown');
  world.enemyBullets = [];
  world.hazards = [];
  world.explosions.push({ x: pl.x, y: pl.y, r: 1000, t: 0, max: 0.8, color: C.cyan, shock: true });
  for (const e of world.enemies) {
    e.spawn = 0;
    damageEnemy(
      e,
      activeRoom()?.wipeDamage?.(e) ?? (coop.running ? Math.max(30, e.hp + 1) : dv('ability.wipeDamage')),
      true,
      'nuke',
      undefined,
      pl,
    );
  }
  world.enemies = world.enemies.filter((e) => !e.dead);
  if (world.boss && !world.boss.dead && world.state.phase === 'boss') damageBoss(dv('ability.wipeBossDamage'), pl);
  pl.invuln = Math.max(pl.invuln, dv('ability.wipeProtection'));
  world.state.flash = 0.2;
  world.state.shake = 10;
  audio.play('nuke');
  audio.say('nuke', true);
  world.state.caption = 'Bingo! Screen cleared.';
  world.state.captionT = 3;
  floatText('SCREEN WIPE!', pl.x, pl.y - 35, C.cyan, 2);
  updateHUD(true);
  return true;
}
export function useNukeLocal(fromPickup = false, pl = world.p) {
  if (!fromPickup && (arcadeInputBlocked() || pl.rollT > 0)) return false;
  if (
    world.state.mode !== 'play' ||
    pl.lives <= 0 ||
    pl.deadT > 0 ||
    world.state.phase === 'transition' ||
    (!fromPickup && pl.nukeCD > 0)
  )
    return false;
  if (fromPickup === true) {
    if (wipeCapacity(pl) > 0 && pl.nukes < wipeCapacity(pl)) {
      pl.nukes++;
      audio.play('power');
      floatText('WIPE STORED', pl.x, pl.y - 35, C.cyan, 1.4);
      world.state.caption = 'Wipe stored. Press Space to use it.';
      world.state.captionT = 3;
      updateHUD(true);
      return true;
    }
    return detonateWipe(pl);
  }
  if (currentPerk(pl) !== 'A' || pl.nukes <= 0) return false;
  pl.nukes--;
  return detonateWipe(pl);
}
export function activateLongPull(pl = world.p) {
  if (currentPerk(pl) !== 'C' || world.state.mode !== 'play' || pl.pullCD > 0 || pl.deadT > 0) return false;
  pl.pullT = dv('ability.pullFlash');
  pl.pullCD = dv('ability.pullCooldown');
  pl.pullReadyT = 0;
  const pulled = [];
  for (const item of world.pickups) {
    if (item.collected || item.t <= 0 || dist(item, pl) > dv('ability.pullRange')) continue;
    pulled.push(item);
    spark(item.x, item.y, C.cyan, 4, 70);
    item.x = pl.x;
    item.y = pl.y;
    collect(item, pl);
  }
  world.pickups = world.pickups.filter((i) => !i.collected);
  audio.play('power');
  floatText(pulled.length ? 'PULL! ×' + pulled.length : 'PULL!', pl.x, pl.y - 32, C.cyan, 1.05);
  world.state.caption = pulled.length
    ? pulled.length + ' item' + (pulled.length === 1 ? '' : 's') + ' pulled in.'
    : 'Nothing in pull range.';
  world.state.captionT = 1.8;
  updateHUD(true);
  return true;
}
export function canUsePerkAction(pl = world.p) {
  if (!startingPerksEnabled() || world.state.mode !== 'play' || pl.lives <= 0 || pl.deadT > 0) return false;
  if (arcadeInputBlocked()) return false;
  if (currentPerk(pl) === 'H')
    return (
      !pl.vehicle &&
      !pl.xLeap &&
      !(pl.rollCD > 0 || pl.rollT > 0) &&
      [
        'combat',
        'boss',
        'bossIntro',
        'bonus',
        'bonusEnd',
        'secretBonus',
        'exit',
        'intermission',
        'secretExit',
        'victoryExit',
      ].includes(world.state.phase)
    );
  if (currentPerk(pl) === 'A') return world.state.phase !== 'transition' && pl.nukes > 0 && pl.nukeCD <= 0;
  if (currentPerk(pl) === 'B') return activeRoom()?.storedGunReady?.(pl) ?? (!pl.vehicle && !!pl.storedWeapon);
  return currentPerk(pl) === 'C' && pl.pullCD <= 0 && world.state.phase !== 'transition';
}
export function usePerkAction(pl = world.p) {
  if (coop.running && pl.lives <= 0) return coopClaimLife(undefined, pl);
  if (!canUsePerkAction(pl)) return false;
  if (coop.running && coop.role === 'client') return coopAction('perk');
  if (currentPerk(pl) === 'H') return activateTacticalRoll(pl);
  if (currentPerk(pl) === 'B' && activeRoom()?.throwSwap)
    return /** @type {Required<RoomPlugin>} */ (activeRoom()).throwSwap(pl);
  if (currentPerk(pl) === 'A') return useNuke(false, pl);
  if (currentPerk(pl) === 'B') return throwEquippedWeapon(pl);
  if (currentPerk(pl) === 'C') return activateLongPull(pl);
  return false;
}
export function activateTacticalRoll(pl = world.p) {
  if (!canUsePerkAction(pl) || currentPerk(pl) !== 'H') return false;
  const v = coop.running && pl.pid !== coop.myId ? coopInputFor(pl) : inputVector(false, pl);
  pl.rollAim = Math.hypot(v.mx, v.my) > 0.1 ? Math.atan2(v.my, v.mx) : pl.aim;
  pl.rollT = TACTICAL_ROLL_SECONDS;
  pl.rollCD = TACTICAL_ROLL_COOLDOWN;
  pl.xVX = pl.xVY = 0;
  audio.play('click');
  updateHUD(true);
  return true;
}
