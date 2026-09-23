import { TAU } from '../core/constants.js';
import { rnd } from '../core/math.js';
import { simRandom } from '../core/random.js';
import { hMagazine } from '../rooms/halo/player.js';
import { BOOSTS } from '../content/boosts.js';
import { audio } from '../audio/audio.js';
import { recordBump } from '../game/280-records.js';
import { coopEvent } from '../net/link.js';
import { coop } from '../net/state.js';
import { refreshBoostPanel, updateHUD } from '../render/hud.js';
import { layoutSponsorGifts } from '../render/room-hud.js';
import { roomRecord } from './circuit.js';
import { spark } from './effects.js';
import { bonusValue, currentPerk, selectedPerk } from './perks.js';
import { SECRETS } from './secrets.js';
import { setPhase, world } from './state.js';
import { weaponDurationValue } from './weapons.js';
import { announce } from '../ui/overlays.js';
/** @param {string} id */
export function grantGiftStat(id, tier = 1, q = world.p) {
  const amount = BOOSTS[id].tiers[tier - 1] * (currentPerk(q) === 'G' ? 2 : 1);
  q.bonuses ||= {};
  const before = q.bonuses[id] || 0;
  q.bonuses[id] = id === 'luck' ? Math.min(100, before + amount) : Math.round((before + amount) * 10000) / 10000;
  q.bonusCount = (q.bonusCount || 0) + 1;
  return q.bonuses[id] - before;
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
export const BONUS_TIERS = [
  { color: '#ffffff' },
  { color: '#66e58a' },
  { color: '#69a9ff' },
  { color: '#ffad55' },
  { color: '#ff6666' },
];
export function bonusTierOdds(luck = 0) {
  return luck >= 99
    ? [5, 20, 50, 20, 5]
    : luck >= 71
      ? [15, 40, 30, 12, 3]
      : luck >= 46
        ? [20, 45, 25, 8, 2]
        : luck >= 26
          ? [25, 50, 20, 4, 1]
          : luck >= 11
            ? [40, 40, 15, 4, 1]
            : luck > 0
              ? [55, 30, 10, 4, 1]
              : [65, 20, 10, 4, 1];
}
/**
 * @param {number} luck
 * @param {number} [random]
 */
export function rollBonusTier(luck, random = simRandom()) {
  let cutoff = 0;
  for (const [i, chance] of bonusTierOdds(luck).entries()) {
    cutoff += chance;
    if (random * 100 < cutoff) return i + 1;
  }
  return 5;
}
export function personalGifts(q = world.p) {
  return world.sponsorGifts.filter((gift) => gift.owner === (q.pid ?? 0));
}
export const SPONSORS = ['THE FAN CLUB', 'TITAN MOTORS', 'OCTANE TV', 'MIDNIGHT CLUB'];
export const GIFT_CHOICE_SECONDS = 10;
export function offerSponsorGifts(pl = world.p) {
  world.sponsorGifts = [];
  world.state.giftChosen = false;
  for (const q of coop.running ? coop.players : [pl]) {
    const pool = Object.keys(BOOSTS);
    for (let index = 0; index < 3; index++) {
      const type = pool.splice(Math.floor(simRandom() * pool.length), 1)[0];
      world.sponsorGifts.push({
        type,
        tier: rollBonusTier(bonusValue('luck', q)),
        owner: q.pid ?? 0,
        index,
        x: 480,
        y: 280,
        bob: rnd(0, TAU),
        lock: 0.9,
        sponsor: SPONSORS[world.state.round % SPONSORS.length],
      });
    }
  }
  layoutSponsorGifts();
  world.state.giftChoiceLeft = GIFT_CHOICE_SECONDS;
}
/** @param {Thing} gift */
export function chooseSponsorGift(gift, pl = world.p) {
  if (
    (coop.running && coop.role === 'client') ||
    world.state.phase !== 'intermission' ||
    world.state.giftChosen ||
    !world.sponsorGifts.includes(gift) ||
    gift.owner !== (pl.pid ?? 0) ||
    gift.lock > 0
  )
    return false;
  const delta = grantGiftStat(gift.type, gift.tier, pl);
  world.state.prizes++;
  recordBump('gifts', undefined, pl);
  if (gift.type === 'ammo' || gift.type === 'specialization') extendWeaponGift(pl, pl, false, delta, gift.type);
  // Consume only this contestant's choices before another collision or timeout.
  world.sponsorGifts = world.sponsorGifts.filter((item) => item.owner !== gift.owner);
  spark(gift.x, gift.y, BONUS_TIERS[gift.tier - 1].color, 28, 150);
  const label = 'TIER ' + gift.tier + ' / ' + giftDetail(gift.type, pl, gift.tier);
  if (!coop.running || pl.pid === coop.myId) announce(label, 'Your bonus lasts for this run.', '', 2.6);
  else coopEvent('notice', { text: pl.name + ' / ' + label });
  audio.say('powerup', true);
  audio.play('power');
  audio.crowd();
  if (!world.sponsorGifts.length) {
    world.state.giftChosen = true;
    roomRecord().gift = true;
    setPhase(SECRETS[world.circuit.current] ? 'secretExit' : 'exit');
    world.state.phaseT = 0;
    world.circuit.doorLock = 0.6;
  }
  refreshBoostPanel();
  updateHUD(true);
  return true;
}
