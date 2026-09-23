/** @type {Record<string, { name: string, icon: string, stat: string, tiers: number[] }>} */
export const BOOSTS = {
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
