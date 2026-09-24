// Challenge Cards (docs/game_prompt_instructions.md, section 8): a card's award, stat bonuses and penalties apply to
// the whole team, and each card can be in play once. `stats` add to every contestant's bonuses (fractions, seconds
// for ammo); `hp` adds to their Health; the rest of each card's rule is code that asks cardOn(s, id).
import type {BoostId} from '../world/world-types.ts';

export type CardId = 'bingoName' | 'tooYoung' | 'invincible' | 'notInvincible' | 'rumble' | 'toughCrowd' |
  'stickMud' | 'volatile' | 'harshLanguage' | 'shadyVendors' | 'lockedLoaded' | 'healingFactor' | 'coherency' |
  'droppedSomething' | 'rollOut' | 'roided' | 'fasterEnemies' | 'downNotOut' | 'pissedOff' | 'garageSale' |
  'toysRUs';

export interface CardSpec {
  name: string;
  lines: readonly string[];          // what the card says, one rule per line
  stats: Readonly<Partial<Record<BoostId, number>>>;
  hp: number;
  price: number;                     // Prize Money to unlock it
}

export const CARDS: Readonly<Record<CardId, CardSpec>> = {
  bingoName: {name: 'BINGO WAS HIS NAME-O', price: 40000, hp: 0, stats: {prize: -0.5},
    lines: ['Bingos spawn twice as often.', 'Bingos are 25% easier to reach.', 'Prize Bonus -50%.']},
  tooYoung: {name: "I'M TOO YOUNG FOR BINGO", price: 50000, hp: 0, stats: {prize: 0.75},
    lines: ['No Bingos spawn.', 'Prize Bonus +75%.']},
  invincible: {name: "I'M INVINCIBLE!", price: 40000, hp: 0, stats: {prize: -0.5},
    lines: ['Invincible power-ups spawn twice as often.', 'Invincible power-ups last 25% longer.',
      'Prize Bonus -50%.']},
  notInvincible: {name: 'I AM NOT INVINCIBLE!', price: 50000, hp: 0, stats: {prize: 0.75},
    lines: ['No Invincible power-ups spawn.', 'Prize Bonus +75%.']},
  rumble: {name: "LET'S GET READY TO RUMBLE!", price: 80000, hp: 3, stats: {},
    lines: ['Health +3 HP.']},
  toughCrowd: {name: 'TOUGH CROWD', price: 60000, hp: 0, stats: {damage: 0.25, rate: 0.25},
    lines: ['Extra HP takes twice the Score.', 'Damage Bonus +25%.', 'Fire Rate Bonus +25%.']},
  stickMud: {name: 'STICK IN THE MUD', price: 50000, hp: 0, stats: {speed: -0.33, prize: 1},
    lines: ['Movement Speed -33%.', 'Prize Bonus +100%.']},
  volatile: {name: 'VOLATILE ENVIRONMENT', price: 60000, hp: 0, stats: {prize: 1},
    lines: ['Everything deals double damage, contestants included.', 'A hit costs 2 HP.', 'Prize Bonus +100%.']},
  harshLanguage: {name: 'WHAT ARE WE SUPPOSED TO USE, HARSH LANGUAGE?', price: 75000, hp: 0,
    stats: {damage: 0.5, rate: 0.5, prize: 2},
    lines: ['No weapon power-ups spawn.', 'Damage Bonus +50%.', 'Fire Rate Bonus +50%.', 'Prize Bonus +200%.']},
  shadyVendors: {name: 'SHADY VENDORS', price: 40000, hp: 0, stats: {ammo: -3, prize: 0.75},
    lines: ['Weapon pickups last 3 seconds less.', 'Prize Bonus +75%.']},
  lockedLoaded: {name: 'LOCKED AND LOADED', price: 40000, hp: 0, stats: {ammo: 5, prize: -0.5},
    lines: ['Weapon pickups last 5 seconds more.', 'Prize Bonus -50%.']},
  healingFactor: {name: 'HEALING FACTOR', price: 60000, hp: 0, stats: {prize: -0.25},
    lines: ['Gain 1 HP after each room is completed.', 'Prize Bonus -25%.']},
  coherency: {name: 'COHERENCY', price: 60000, hp: 0, stats: {prize: 0.5},
    lines: ['Near a teammate (a quarter of the screen): Fire Rate +25%, Damage +25%, Weapon Duration +2.5 s, ' +
      'for each teammate close by. A glow shows who has it.',
    'Out of range: Fire Rate -25%, Damage -25%, Weapon Duration -2.5 s.', 'Prize Bonus +50%.']},
  droppedSomething: {name: 'YOU DROPPED SOMETHING', price: 50000, hp: 0, stats: {damage: -0.6},
    lines: ['Enemies give a little cash for every hit.', 'Damage -60%.']},
  rollOut: {name: 'CONTESTANTS! ROLL OUT!', price: 60000, hp: 0, stats: {prize: -0.5},
    lines: ['Every new room starts with one vehicle per contestant.', 'Prize Bonus -50%.']},
  roided: {name: 'ROIDED-UP BADDIES', price: 50000, hp: 0, stats: {prize: 1},
    lines: ['Enemy Health +100%.', 'Prize Bonus +100%.']},
  fasterEnemies: {name: 'FASTER ENEMIES', price: 50000, hp: 0, stats: {prize: 1},
    lines: ['Enemy Movement Speed +33%.', 'Prize Bonus +100%.']},
  downNotOut: {name: 'DOWN BUT NOT OUT', price: 60000, hp: 0, stats: {},
    lines: ['Reviving a contestant takes 2.5 seconds instead of 5.']},
  pissedOff: {name: 'WE PISSED THEM OFF', price: 60000, hp: 0, stats: {prize: 1},
    lines: ['Twice as many enemies in each room.', 'Prize Bonus +100%.']},
  garageSale: {name: 'GARAGE SALE WEAPONS', price: 50000, hp: 0, stats: {prize: 1},
    lines: ['Every gun has a 1% chance to jam on each shot.', 'Press any button 3 times to clear a jam.',
      'Prize Bonus +100%.']},
  toysRUs: {name: 'TOYS R US', price: 40000, hp: 0, stats: {prize: -0.5},
    lines: ['Weapon pickups spawn twice as often.', 'Prize Bonus -50%.']},
};

// The numbers the card rules use.
export const CARD_RULES = {
  bingoReach: 1.25, invincibleTime: 1.25, extraHpScore: 2, volatileDamage: 2, coherenceRange: 240,
  coherence: {rate: 0.25, damage: 0.25, ammo: 2.5}, dropCash: 20, rollOutGap: 46, enemyHp: 2, enemySpeed: 1.33,
  reviveTime: 2.5, jamChance: 0.01, jamPresses: 3,
} as const;
