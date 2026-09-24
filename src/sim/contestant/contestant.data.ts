// Contestant upgrades (docs/game_prompt_instructions.md, sections 3, 6 and 7): the five paired stats and their
// sliders, the independent upgrades, perk point costs, prices in Prize Money, and the Veteran's guns. Percent
// bonuses are fractions (0.25 is +25%); Weapon Duration is seconds; RRRR is re-rolls per run; Luck is points.
import type {BoostId, PerkId, WeaponId} from '../world/world-types.ts';

// A stat is a sponsor-gift bonus (the eight BoostIds), or Health (HP) or RRRR (room reward re-rolls).
export type StatId = BoostId | 'health' | 'rrrr';
export type PairId = 'vitality' | 'firepower' | 'arsenal' | 'mobility' | 'fortune';
export type SoloId = 'perkSlots' | 'perkPoints' | 'cardSlots' | 'discount';

// Each pair: left and right stat, as on the contestant screen (the slider sits between them).
export const STAT_PAIRS: readonly {id: PairId; left: StatId; right: StatId}[] = [
  {id: 'vitality', left: 'health', right: 'prize'},
  {id: 'firepower', left: 'damage', right: 'rate'},
  {id: 'arsenal', left: 'ammo', right: 'specialization'},
  {id: 'mobility', left: 'speed', right: 'magnet'},
  {id: 'fortune', left: 'rrrr', right: 'luck'},
];

// levels: the value at levels 0-3, bought one side at a time. Once both sides of a pair are at level 3, the pair's
// 4th, 5th and 6th upgrades each widen the slider by one step each way. up[k]: this stat with the slider k steps
// toward it; down[k]: this stat with the slider k steps toward the other side (up[0] = down[0] = level 3).
export const STAT_TABLE: Readonly<Record<StatId, {name: string; unit: 'hp' | 'pct' | 's' | 'n';
  levels: readonly number[]; up: readonly number[]; down: readonly number[]}>> = {
  health: {name: 'HEALTH', unit: 'hp', levels: [3, 4, 5, 6], up: [6, 7, 8, 10], down: [6, 4, 2, 1]},
  prize: {name: 'PRIZE BONUS', unit: 'pct', levels: [0, 0.25, 0.5, 0.75], up: [0.75, 1.25, 1.75, 2.5],
    down: [0.75, 0.25, -0.33, -0.66]},
  damage: {name: 'DAMAGE BONUS', unit: 'pct', levels: [0, 0.1, 0.2, 0.3], up: [0.3, 0.4, 0.55, 0.75],
    down: [0.3, 0.1, -0.2, -0.4]},
  rate: {name: 'FIRE RATE BONUS', unit: 'pct', levels: [0, 0.1, 0.2, 0.3], up: [0.3, 0.4, 0.55, 0.75],
    down: [0.3, 0.1, -0.2, -0.4]},
  ammo: {name: 'WEAPON DURATION', unit: 's', levels: [0, 1, 2, 3], up: [3, 4, 5, 6], down: [3, 1, -1, -3]},
  specialization: {name: 'WEAPON SPECIALIZATION', unit: 'pct', levels: [0, 0.15, 0.3, 0.45],
    up: [0.45, 0.6, 0.8, 1.1], down: [0.45, 0.15, -0.2, -0.45]},
  speed: {name: 'MOVEMENT SPEED BONUS', unit: 'pct', levels: [0, 0.1, 0.2, 0.3], up: [0.3, 0.4, 0.55, 0.75],
    down: [0.3, 0.1, -0.15, -0.35]},
  magnet: {name: 'PULL RANGE BONUS', unit: 'pct', levels: [0, 0.33, 0.66, 1], up: [1, 1.33, 1.75, 2.5],
    down: [1, 0.33, -0.1, -0.25]},
  rrrr: {name: 'RRRR (ROOM REWARD RE-ROLL)', unit: 'n', levels: [0, 1, 2, 3], up: [3, 4, 5, 6], down: [3, 2, 1, 0]},
  luck: {name: 'LUCK', unit: 'n', levels: [0, 5, 10, 15], up: [15, 20, 25, 30], down: [15, 10, 5, 0]},
};

// Independent upgrades: the value at each level (level 0 is the starting contestant's).
export const SOLO_TABLE: Readonly<Record<SoloId, {name: string; unit: 'n' | 'pct'; values: readonly number[]}>> = {
  perkSlots: {name: 'PERK SLOTS', unit: 'n', values: [0, 1, 2, 3, 4, 5]},
  perkPoints: {name: 'PERK POINTS', unit: 'n', values: [0, 25, 50, 100, 125, 150, 175]},
  cardSlots: {name: 'CHALLENGE CARD SLOTS', unit: 'n', values: [0, 1]},
  discount: {name: 'DISCOUNT', unit: 'pct', values: [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5]},
};

export const MAX_TIER = 3;               // the 4th, 5th and 6th upgrades of a pair

// Perk points each perk takes up when equipped. A, B, C and H share the action button, so one of them at a time.
export const PERK_POINTS: Readonly<Record<PerkId, number>> = {A: 25, B: 25, C: 25, D: 75, E: 50, F: 50, G: 50, H: 25};
export const ACTION_PERKS: readonly PerkId[] = ['A', 'B', 'C', 'H'];

// Prices in Prize Money, before the Discount. levels[i]: a stat side's level i+1; tiers[i]: a pair's upgrade 4+i;
// solo[id][i]: that upgrade's level i+1.
export const PRICES = {
  levels: [15000, 40000, 90000],
  tiers: [200000, 400000, 750000],
  solo: {
    perkSlots: [25000, 75000, 150000, 300000, 500000],
    perkPoints: [20000, 50000, 100000, 175000, 250000, 350000],
    cardSlots: [100000],
    discount: [50000, 100000, 150000, 225000, 325000, 450000, 650000],
  } satisfies Record<SoloId, readonly number[]>,
  perks: {A: 40000, B: 30000, C: 30000, D: 90000, E: 70000, F: 60000, G: 60000, H: 40000} satisfies
    Record<PerkId, number>,
} as const;

// Every contestant starts with the handgun; the Veteran (the testing contestant) with four guns.
export const STARTING_GUNS: readonly WeaponId[] = ['blaster'];
export const VETERAN_GUNS: readonly WeaponId[] = ['blaster', 'shotgun', 'smg', 'rifle'];
export const MAX_GUNS = 4;
