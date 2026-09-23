
// Dead Air expansion. Vehicle bodies keep the existing small-tank scale.
const VEHICLE_TYPES = ['jeep', 'helicopter', 'tank'];
const VEHICLE_STATS = {
  jeep: { label: 'JEEP', drive: 230, gun: 'rapid' },
  helicopter: { label: 'HUEY', drive: 285, gun: 'minigun' },
  tank: { label: 'TANK', drive: 185, gun: 'rocket' },
};
const GUN_DROPS = ['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'];
const randomGun = () => GUN_DROPS[irnd(0, GUN_DROPS.length - 1)];
const BOOSTS = {
  damage: { name: 'DAMAGE', icon: '+', stat: 'Damage', tiers: [0.1, 0.15, 0.25, 0.4, 0.6] },
  rate: { name: 'FIRE RATE', icon: '>', stat: 'Fire rate', tiers: [0.1, 0.15, 0.25, 0.4, 0.6] },
  ammo: { name: 'GUN TIME', icon: 'T', stat: 'Weapon duration', tiers: [1, 1.5, 2.5, 4, 6] },
  speed: {
    name: 'MOVE SPEED',
   
    icon: '>>',
    stat: 'Movement speed',
    tiers: [0.1, 0.15, 0.25, 0.4, 0.6],
  },
  prize: { name: 'PRIZES', icon: '$', stat: 'Prize value', tiers: [0.2, 0.3, 0.5, 0.8, 1.2] },
  specialization: {
    name: 'SPECIALIST',
   
    icon: 'W',
    stat: 'Weapon specialization',
    tiers: [0.1, 0.15, 0.25, 0.4, 0.6],
  },
  luck: { name: 'LUCK', icon: '?', stat: 'Luck', tiers: [5, 10, 15, 25, 40] },
  magnet: { name: 'PULL RANGE', icon: 'O', stat: 'Item pull range', tiers: [0.2, 0.3, 0.5, 0.75, 1] },
};
const BONUS_TIERS = [
  { color: '#ffffff' },
  { color: '#66e58a' },
  { color: '#69a9ff' },
  { color: '#ffad55' },
  { color: '#ff6666' },
];
function bonusTierOdds(luck = 0) {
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
function rollBonusTier(luck, random = simRandom()) {
  let cutoff = 0;
  for (const [i, chance] of bonusTierOdds(luck).entries()) {
    cutoff += chance;
    if (random * 100 < cutoff) return i + 1;
  }
  return 5;
}
function personalGifts(q = p) {
  return sponsorGifts.filter((gift) => gift.owner === (q.pid ?? 0));
}
const SPONSORS = ['THE FAN CLUB', 'TITAN MOTORS', 'OCTANE TV', 'MIDNIGHT CLUB'];
const HOST_LINES = {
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
};
Object.assign(HOST_LINES, { bigMoney: 'Big money!', bigPrizes: 'Big prizes!', loveIt: 'I love it!' });
const HOST_POOLS = {
  prizes: ['dollar', 'bigMoney', 'bigPrizes', 'loveIt', 'killerDeal', 'expense'],
  streak: ['loveIt', 'warranty', 'cleanup', 'overtime', 'premium'],
  zombies: ['zombieLine', 'graveyard', 'reunion'],
  gifts: ['fanGift', 'sponsorGift'],
};
let flames = [],
  shotLines = [],
  sponsorGifts = [],
  hostDeck = {};

FONT["'"] = ['00100', '00100', '00000', '00000', '00000', '00000', '00000'];
