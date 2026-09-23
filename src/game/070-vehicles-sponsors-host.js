import { irnd, simRandom } from './010-core.js';
import { world } from './018-state.js';
// Dead Air expansion. Vehicle bodies keep the existing small-tank scale.
export const VEHICLE_TYPES = ['jeep', 'helicopter', 'tank'];
export const GUN_DROPS = ['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'];
export const randomGun = () => GUN_DROPS[irnd(0, GUN_DROPS.length - 1)];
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
/** @type {Record<string, string>} */
export const HOST_LINES = {
  'dollar': "I'd buy that for a dollar!",
  'warranty': 'That voids the warranty!',
  'expense': 'Put it on the company card!',
  'premium': 'Your insurance premium just went up!',
  'helicopter': 'Here comes the traffic report!',
  'jeep': 'The company cars are here!',
  'tankline': 'Heavy metal. Light on safety!',
  'deadAir': 'Dead air! The audience wants your brains!',
  'zombieLine': 'They came back for the cash!',
  'graveyard': 'Welcome to the graveyard shift!',
  'boardReady': 'The keys are in it! Take the ride!',
  'boarded': 'You are now the designated driver!',
  'vehicleLost': 'Please return your rental in one piece!',
  'fanGift': 'A gift from a fan! Pick one. Keep it!',
  'sponsorGift': 'Our sponsor has a gift. Choose wisely!',
  'killerDeal': 'Now that is a killer deal!',
  'cleanup': 'Cleanup in every aisle!',
  'overtime': 'Our legal team is working overtime!',
  'reunion': 'Look at that crowd! A family reunion!',
  bigMoney: 'Big money!',
  bigPrizes: 'Big prizes!',
  loveIt: 'I love it!',
};
/** @type {Record<string, string[]>} */
export const HOST_POOLS = {
  prizes: ['dollar', 'bigMoney', 'bigPrizes', 'loveIt', 'killerDeal', 'expense'],
  streak: ['loveIt', 'warranty', 'cleanup', 'overtime', 'premium'],
  zombies: ['zombieLine', 'graveyard', 'reunion'],
  gifts: ['fanGift', 'sponsorGift'],
};
