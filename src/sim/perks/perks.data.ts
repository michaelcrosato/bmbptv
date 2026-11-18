// The perks a contestant can equip (the owner's perk list): what each costs in perk slots and perk points, its
// price in Prize Money, and the numbers behind it; what each is called and says are lines (perks.lines.data.ts).
// Stat bonuses and penalties are fractions (0.25 is +25%), seconds for ammo (Weapon Duration), points for luck; they
// count only where perks work (not in themed rooms). Health counts from the start of a show, as upgrades do. The rest
// of each perk's rule is code that asks hasPerk.
import type {BoostId, PerkId, SpecialWeaponId} from '../world/world-types.ts';

export interface PerkSpec {
  slots: number;                 // perk slots it takes
  points: number;                // perk points it takes
  price: number;                 // Prize Money to unlock it (points × $1,000)
  action?: boolean;              // uses the action button (Space): one such perk at a time
  stats?: Readonly<Partial<Record<BoostId, number>>>;
  hp?: number;                   // Health (a contestant keeps 1 HP at least)
  // One special weapon lasts `seconds` longer and grows `boost` its own way: the flame's reach, the rocket's blast,
  // the spread's chance of 2 extra pellets, the laser's width.
  gun?: {type: SpecialWeaponId; seconds: number; boost: number};
  aoe?: number;                  // flame reach, rocket blasts and Bingo Radius
  bingo?: number;                // Bingo Radius: how close a Bingo is picked up from, and Retribution's blast
  size?: 'giant' | 'tiny';       // one size perk at a time; neither can ride vehicles
}

export const PERKS: Readonly<Record<PerkId, PerkSpec>> = {
  samus: {slots: 2, points: 50, price: 50000, action: true},
  weaponHog: {slots: 3, points: 100, price: 100000, stats: {rate: -0.5, damage: -0.25}},
  ripleys: {slots: 3, points: 100, price: 100000, stats: {ammo: -4}},
  particular: {slots: 3, points: 75, price: 75000},
  dualWield: {slots: 3, points: 75, price: 75000},
  pyromaniac: {slots: 2, points: 50, price: 50000, gun: {type: 'flame', seconds: 3, boost: 0.5}},
  rocketeer: {slots: 2, points: 50, price: 50000, gun: {type: 'rocket', seconds: 3, boost: 0.5}},
  spreadShot: {slots: 2, points: 50, price: 50000, gun: {type: 'spread', seconds: 3, boost: 0.5}},
  laserBeam: {slots: 2, points: 50, price: 50000, gun: {type: 'laser', seconds: 3, boost: 0.5}},
  pilot: {slots: 4, points: 100, price: 100000},
  magneto: {slots: 2, points: 75, price: 75000, stats: {magnet: 5, speed: -0.25}},
  ripAndTear: {slots: 2, points: 100, price: 100000},
  crowdFavorite: {slots: 1, points: 25, price: 25000, stats: {prize: 0.5}},
  coliseum: {slots: 3, points: 100, price: 100000, stats: {prize: 2}},
  speedster: {slots: 1, points: 50, price: 50000, stats: {speed: 0.2, rate: 0.1}},
  speedrunner: {slots: 1, points: 50, price: 50000, stats: {speed: 1}, hp: -2},
  healthy: {slots: 1, points: 25, price: 25000, hp: 3},
  retribution: {slots: 2, points: 50, price: 50000, bingo: 0.25},
  deepPockets: {slots: 2, points: 50, price: 50000, action: true, bingo: 0.25},
  timeWarp: {slots: 5, points: 150, price: 150000, stats: {ammo: 5, speed: 0.25, rate: 0.25}},
  iAmHim: {slots: 5, points: 150, price: 150000, hp: 5, stats: {damage: 1, rate: 1, speed: 0.5, prize: -0.5}},
  gigantaur: {slots: 2, points: 75, price: 75000, hp: 5, stats: {speed: -0.25}, size: 'giant'},
  heretic: {slots: 2, points: 50, price: 50000, action: true},
  tinyTim: {slots: 2, points: 75, price: 75000, hp: -1, stats: {damage: -0.25}, size: 'tiny'},
  itchyFinger: {slots: 1, points: 25, price: 25000, stats: {rate: 0.33}},
  sneaky: {slots: 2, points: 50, price: 50000},
  aoeFarmer: {slots: 1, points: 25, price: 25000, aoe: 0.5, stats: {magnet: 0.5}},
  bankShot: {slots: 3, points: 75, price: 75000},
  lucky: {slots: 1, points: 25, price: 25000, stats: {luck: 20}},
  sevens: {slots: 5, points: 150, price: 150000, stats: {luck: 100}},
  penetrator: {slots: 3, points: 75, price: 75000},
  makeEmCount: {slots: 2, points: 50, price: 50000, stats: {rate: -0.8, damage: 5}},
};

export const PERK_IDS = Object.keys(PERKS) as PerkId[];

// Phases in which the roll and the lightning work.
export const ROLL_PHASES = ['combat', 'boss', 'bossIntro', 'bonus', 'bonusEnd', 'secretBonus', 'exit', 'intermission',
  'secretExit', 'victoryExit'];
export const ZAP_PHASES = ['combat', 'boss'];
// A wipe fails the room's no-wipe secret only where it can hit something (not while the House rolls in, when it
// is immune and there is nothing else to clear).
export const WIPE_RECORD_PHASES = ['combat', 'boss'];
