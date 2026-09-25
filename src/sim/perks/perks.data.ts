// The perks a contestant can equip (the owner's perk list): what each costs in perk slots and perk points, its
// price in Prize Money, what it says, and the numbers behind it. Stat bonuses and penalties are fractions (0.25 is
// +25%), seconds for ammo (Weapon Duration), points for luck; they count only where perks work (not in themed rooms).
// Health counts from the start of a show, as upgrades do. The rest of each perk's rule is code that asks hasPerk.
import type {BoostId, PerkId, SpecialWeaponId} from '../world/world-types.ts';

export interface PerkSpec {
  name: string;
  slots: number;                 // perk slots it takes
  points: number;                // perk points it takes
  price: number;                 // Prize Money to unlock it (points × $1,000)
  action?: boolean;              // uses the action button (Space): one such perk at a time
  lines: readonly string[];      // what the perk says, one rule per line
  stats?: Readonly<Partial<Record<BoostId, number>>>;
  hp?: number;                   // Health (a contestant keeps 1 HP at least)
  // One special weapon lasts `seconds` longer and grows `boost` its own way: the flame's reach, the rocket's blast,
  // the spread's chance of 2 extra pellets, the laser's width.
  gun?: {type: SpecialWeaponId; seconds: number; boost: number};
  aoe?: number;                  // flame reach, rocket blasts and Bingo Radius
  bingo?: number;                // Bingo Radius: how close a Bingo is picked up from, and Retribution's blast
  size?: 'giant' | 'tiny';       // one size perk at a time; neither can ride vehicles
}

const RADIUS = 'Bingo Radius +25%: Bingos are easier to reach';

export const PERKS: Readonly<Record<PerkId, PerkSpec>> = {
  samus: {name: 'I AM SAMUS', slots: 2, points: 50, price: 50000, action: true,
    lines: ['Space rolls you a short way. Nothing can hurt you mid-roll.', 'Recharges in 3 seconds.']},
  weaponHog: {name: 'WEAPON HOG', slots: 3, points: 100, price: 100000, stats: {rate: -0.5, damage: -0.25},
    lines: ['Special weapons never run out.', 'Fire Rate -50%.', 'Damage -25%.']},
  ripleys: {name: "RIPLEY'S BELIEVE IT OR NOT", slots: 3, points: 100, price: 100000, stats: {ammo: -4},
    lines: ['Pick up several special weapons and fire them all at once.', 'Weapon Duration -4 s.']},
  particular: {name: 'PARTICULAR', slots: 3, points: 75, price: 75000,
    lines: ['Pick up the special you hold again before it runs out: it refills with 3 more seconds and upgrades.',
      'Each special upgrades up to 3 times.']},
  dualWield: {name: 'DUAL WIELD STARTER GUNS', slots: 3, points: 75, price: 75000,
    lines: ['Your own guns fire from both hands: twice the shots.']},
  pyromaniac: {name: 'PYROMANIAC', slots: 2, points: 50, price: 50000, gun: {type: 'flame', seconds: 3, boost: 0.5},
    lines: ['Flame thrower lasts 3 s longer.', 'Flame reaches 50% farther.']},
  rocketeer: {name: 'ROCKETEER', slots: 2, points: 50, price: 50000, gun: {type: 'rocket', seconds: 3, boost: 0.5},
    lines: ['Rockets last 3 s longer.', 'Rocket blasts are 50% wider.']},
  spreadShot: {name: 'SPREAD', slots: 2, points: 50, price: 50000, gun: {type: 'spread', seconds: 3, boost: 0.5},
    lines: ['Spread shot lasts 3 s longer.', 'Each shot has a 50% chance to fire 2 extra pellets.']},
  laserBeam: {name: 'LASER', slots: 2, points: 50, price: 50000, gun: {type: 'laser', seconds: 3, boost: 0.5},
    lines: ['Laser lasts 3 s longer.', 'Laser beams are 50% wider.']},
  pilot: {name: 'PILOT', slots: 4, points: 100, price: 100000,
    lines: ['Vehicles never run out of time.', 'Your vehicles take 1 more hit.',
      'Enemy vehicles you damage are 10% likelier to leave the keys inside.']},
  magneto: {name: 'MAGNETO', slots: 2, points: 75, price: 75000, stats: {magnet: 5, speed: -0.25},
    lines: ['Pull Range +500%.', 'Movement Speed -25%.']},
  ripAndTear: {name: 'RIP AND TEAR', slots: 2, points: 100, price: 100000,
    lines: ['Chained kills fill your Adrenaline: +2 a kill, full at 20.',
      'Without a kill for 2.4 s it drains 5 a second.', 'Full Adrenaline absorbs one hit, then empties.']},
  crowdFavorite: {name: 'CROWD FAVORITE', slots: 1, points: 25, price: 25000, stats: {prize: 0.5},
    lines: ['Prize Bonus +50%.']},
  coliseum: {name: 'COLISEUM CHAMPION', slots: 3, points: 100, price: 100000, stats: {prize: 2},
    lines: ['Prize Bonus +200%.']},
  speedster: {name: 'SPEEDSTER', slots: 1, points: 50, price: 50000, stats: {speed: 0.2, rate: 0.1},
    lines: ['Movement Speed +20%.', 'Fire Rate +10%.']},
  speedrunner: {name: 'SPEEDRUNNER', slots: 1, points: 50, price: 50000, stats: {speed: 1}, hp: -2,
    lines: ['Movement Speed +100%.', 'Health -2 HP (1 HP at least).']},
  healthy: {name: 'HEALTHY', slots: 1, points: 25, price: 25000, hp: 3, lines: ['Health +3 HP.']},
  retribution: {name: 'RETRIBUTION', slots: 2, points: 50, price: 50000, bingo: 0.25,
    lines: ['Losing HP sets off a Bingo around you.', `${RADIUS}, and your blast reaches farther.`]},
  deepPockets: {name: 'DEEP POCKETS', slots: 2, points: 50, price: 50000, action: true, bingo: 0.25,
    lines: ['A Bingo you pick up is stored when your pocket is empty.', 'Space sets off the stored Bingo.',
      `${RADIUS}.`]},
  timeWarp: {name: 'TIME, WHAT IS TIME?', slots: 5, points: 150, price: 150000,
    stats: {ammo: 5, speed: 0.25, rate: 0.25},
    lines: ['Everything lasts 5 s longer: special weapons, vehicles, shields and the gold star.',
      'Movement Speed +25%.', 'Fire Rate +25%.', 'Enemies and their shots move 25% slower.']},
  iAmHim: {name: 'I AM HIM', slots: 5, points: 150, price: 150000, hp: 5,
    stats: {damage: 1, rate: 1, speed: 0.5, prize: -0.5},
    lines: ['Damage +100%.', 'Fire Rate +100%.', 'Health +5 HP.', 'Movement Speed +50%.', 'Prize Bonus -50%.']},
  gigantaur: {name: 'GIGANTAUR', slots: 2, points: 75, price: 75000, hp: 5, stats: {speed: -0.25}, size: 'giant',
    lines: ['You grow 4 times bigger, and so does your hitbox.', 'Health +5 HP.', 'Heal 3 HP after every room.',
      'Movement Speed -25%.', 'You cannot ride vehicles.']},
  heretic: {name: 'HERETIC', slots: 2, points: 50, price: 50000, action: true,
    lines: ['Space casts chain lightning: it jumps from enemy to enemy, hurting each and stunning it for 1 s.',
      'Recharges in 10 seconds.']},
  tinyTim: {name: 'TINY TIM', slots: 2, points: 75, price: 75000, hp: -1, stats: {damage: -0.25}, size: 'tiny',
    lines: ['You shrink to a quarter of your size, and so does your hitbox.', 'Health -1 HP (1 HP at least).',
      'Damage -25%.', 'You cannot ride vehicles.']},
  itchyFinger: {name: 'ITCHY FINGER', slots: 1, points: 25, price: 25000, stats: {rate: 0.33},
    lines: ['Fire Rate +33%.']},
  sneaky: {name: 'SNEAKY', slots: 2, points: 50, price: 50000,
    lines: ['Stand still for 1 s without shooting and enemies lose sight of you. You can move unseen.',
      'A shield covers you while unseen.', 'Shooting shows you again.']},
  aoeFarmer: {name: 'AOE FARMER', slots: 1, points: 25, price: 25000, aoe: 0.5, stats: {magnet: 0.5},
    lines: ['AOE +50%: flame reach, rocket blasts and Bingo Radius.', 'Pull Range +50%.']},
  bankShot: {name: 'BANK SHOT', slots: 3, points: 75, price: 75000,
    lines: ['Your shots bounce off the walls once.']},
  lucky: {name: 'LUCKY', slots: 1, points: 25, price: 25000, stats: {luck: 20}, lines: ['Luck +20.']},
  sevens: {name: '777', slots: 5, points: 150, price: 150000, stats: {luck: 100}, lines: ['Luck 100.']},
  penetrator: {name: 'PENETRATOR ROUNDS', slots: 3, points: 75, price: 75000,
    lines: ['Your shots pass through 1 more enemy.']},
  makeEmCount: {name: "MAKE 'EM COUNT", slots: 2, points: 50, price: 50000, stats: {rate: -0.8, damage: 5},
    lines: ['Fire Rate -80%.', 'Damage +500%.']},
};

export const PERK_IDS = Object.keys(PERKS) as PerkId[];

// Floating text and captions.
export const PERK_TEXT = {
  wipeStored: 'BINGO STORED', wipeStoredCaption: 'Bingo stored. Press Space to set it off.',
  wipe: 'SCREEN WIPE!', wipeCaption: 'Bingo! Screen cleared.', retribution: 'RETRIBUTION!',
  rollReady: 'ROLL READY', rollReadyA11y: 'Roll ready.', zap: 'CHAIN LIGHTNING', zapNothing: 'No enemy in reach.',
  zapReady: 'LIGHTNING READY', zapReadyA11y: 'Chain lightning ready.',
  rage: 'ADRENALINE FULL', rageA11y: 'Adrenaline full: the next hit is absorbed.', rageSpent: 'ADRENALINE!',
  hidden: 'UNSEEN', seen: 'SEEN', guard: 'SHIELD BROKEN',
  hudHidden: 'UNSEEN', hudHiddenGuard: 'UNSEEN / SHIELD', hudRage: 'ADRENALINE ', hudRageFull: 'ADRENALINE FULL',
};

// The touch perk button and its accessible label, for the action perks.
export const PERK_BUTTON = {deepPockets: 'BINGO', samus: 'ROLL', heretic: 'ZAP'} as const;
export const PERK_ARIA = {deepPockets: 'Set off your stored Bingo', samus: 'Invincible roll',
  heretic: 'Cast chain lightning'} as const;

// Phases in which the roll and the lightning work.
export const ROLL_PHASES = ['combat', 'boss', 'bossIntro', 'bonus', 'bonusEnd', 'secretBonus', 'exit', 'intermission',
  'secretExit', 'victoryExit'];
export const ZAP_PHASES = ['combat', 'boss'];
// A wipe fails the room's no-wipe secret only where it can hit something (not while the House rolls in, when it
// is immune and there is nothing else to clear).
export const WIPE_RECORD_PHASES = ['combat', 'boss'];
