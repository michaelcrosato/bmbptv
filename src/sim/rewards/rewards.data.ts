// Sponsor gifts: the eight stats, their five tiers, the tier odds by luck, tier colours, sponsors and gift text.
import type {BoostId} from '../world/world-types.ts';

export const BOOST_TABLE: Readonly<Record<BoostId, {name: string; icon: string; stat: string;
  tiers: readonly number[]}>> = {
  damage: {name: 'DAMAGE', icon: '+', stat: 'Damage', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  rate: {name: 'FIRE RATE', icon: '>', stat: 'Fire rate', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  ammo: {name: 'GUN TIME', icon: 'T', stat: 'Weapon duration', tiers: [1, 1.5, 2.5, 4, 6]},
  speed: {name: 'MOVE SPEED', icon: '>>', stat: 'Movement speed', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  prize: {name: 'PRIZES', icon: '$', stat: 'Prize value', tiers: [0.20, 0.30, 0.50, 0.80, 1.20]},
  specialization: {name: 'SPECIALIST', icon: 'W', stat: 'Weapon specialization', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  luck: {name: 'LUCK', icon: '?', stat: 'Luck', tiers: [5, 10, 15, 25, 40]},
  magnet: {name: 'PULL RANGE', icon: 'O', stat: 'Item pull range', tiers: [0.20, 0.30, 0.50, 0.75, 1]},
};

// One Dev Mode stack of a stat adds this much (stats not listed add their tier-1 value).
export const BOOST_STACK: Readonly<Partial<Record<BoostId, number>>> = {
  damage: 0.2, rate: 0.06, speed: 0.05, ammo: 0.875, magnet: 17.5 / 55,
};

// Tier odds in percent (tier 1..5): the first row whose `atLeast` the luck reaches; no luck at all uses NO_LUCK_ODDS.
export const TIER_ODDS: readonly {atLeast: number; odds: readonly number[]}[] = [
  {atLeast: 99, odds: [5, 20, 50, 20, 5]},
  {atLeast: 71, odds: [15, 40, 30, 12, 3]},
  {atLeast: 46, odds: [20, 45, 25, 8, 2]},
  {atLeast: 26, odds: [25, 50, 20, 4, 1]},
  {atLeast: 11, odds: [40, 40, 15, 4, 1]},
  {atLeast: 0, odds: [55, 30, 10, 4, 1]},
];
export const NO_LUCK_ODDS: readonly number[] = [65, 20, 10, 4, 1];

export const GIFT_TIER_COLORS: readonly string[] = ['#ffffff', '#66e58a', '#69a9ff', '#ffad55', '#ff6666'];

export const SPONSORS: readonly string[] = ['THE FAN CLUB', 'TITAN MOTORS', 'OCTANE TV', 'MIDNIGHT CLUB'];

// Three gifts per contestant float in a row; each contestant sees and takes only their own.
export const GIFT_LAYOUT = {perPlayer: 3, x0: 329, dx: 151, y: 280, reach: 25} as const;

// RRRR (Room Reward Re-Roll): the pad near the room's bottom-right corner, and the least choice time left after one.
export const REROLL_PAD = {x: 868, y: 468, r: 28, choiceLeft: 5} as const;

export const GIFT_TEXT = {
  tier: 'TIER ', caption: 'Your bonus lasts for this run.',
  fansTitle: 'A GIFT FROM THE FANS',
  fansCaption: 'Pick one. Then walk through the cash-out door.',
  fansLoungeCaption: 'Pick one. Then walk through the cash-out door, or visit the secret lounge.',
  fansSub: 'YOUR RUN ENDS ONLY AT THE CASH-OUT DOOR',
} as const;
