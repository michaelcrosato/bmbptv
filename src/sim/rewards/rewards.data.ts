// Sponsor gifts: the eight stats, their five tiers, the tier odds by luck, tier colours and sponsors (the words are
// lines: rewards.lines.data.ts).
import type {BoostId} from '../world/world-types.ts';

// Each stat's gift icon (a glyph drawn on the gift) and its five tiers. Names are lines (boost.<id>.name, .stat).
export const BOOST_TABLE: Readonly<Record<BoostId, {icon: string; tiers: readonly number[]}>> = {
  damage: {icon: '+', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  rate: {icon: '>', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  ammo: {icon: 'T', tiers: [1, 1.5, 2.5, 4, 6]},
  speed: {icon: '>>', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  prize: {icon: '$', tiers: [0.20, 0.30, 0.50, 0.80, 1.20]},
  specialization: {icon: 'W', tiers: [0.10, 0.15, 0.25, 0.40, 0.60]},
  luck: {icon: '?', tiers: [5, 10, 15, 25, 40]},
  magnet: {icon: 'O', tiers: [0.20, 0.30, 0.50, 0.75, 1]},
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

// The sponsors taking turns room by room, by key (their names are lines: gift.sponsor.<key>).
export const SPONSORS: readonly string[] = ['fan_club', 'titan_motors', 'octane_tv', 'midnight_club'];

// Three gifts per contestant float in a row; each contestant sees and takes only their own.
export const GIFT_LAYOUT = {perPlayer: 3, x0: 329, dx: 151, y: 280, reach: 25} as const;

// RRRR (Room Reward Re-Roll): the pad near the room's bottom-right corner, and the least choice time left after one.
export const REROLL_PAD = {x: 868, y: 468, r: 28, choiceLeft: 5} as const;
