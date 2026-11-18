// Challenge Cards (the owner's design brief): a card's award, stat bonuses and penalties apply to
// the whole team, and each card can be in play once. `stats` add to every contestant's bonuses (fractions, seconds
// for ammo); `hp` adds to their Health; the rest of each card's rule is code that asks cardOn(s, id). A card's name
// and what it says are lines (card.<id>.name, .text: contestant.lines.data.ts).
import type {BoostId} from '../world/world-types.ts';

export type CardId = 'bingoName' | 'tooYoung' | 'invincible' | 'notInvincible' | 'rumble' | 'toughCrowd' |
  'stickMud' | 'volatile' | 'harshLanguage' | 'shadyVendors' | 'lockedLoaded' | 'healingFactor' | 'coherency' |
  'droppedSomething' | 'rollOut' | 'roided' | 'fasterEnemies' | 'downNotOut' | 'pissedOff' | 'garageSale' |
  'toysRUs';

export interface CardSpec {
  stats: Readonly<Partial<Record<BoostId, number>>>;
  hp: number;
  price: number;                     // Prize Money to unlock it
}

export const CARDS: Readonly<Record<CardId, CardSpec>> = {
  bingoName: {price: 40000, hp: 0, stats: {prize: -0.5}},
  tooYoung: {price: 50000, hp: 0, stats: {prize: 0.75}},
  invincible: {price: 40000, hp: 0, stats: {prize: -0.5}},
  notInvincible: {price: 50000, hp: 0, stats: {prize: 0.75}},
  rumble: {price: 80000, hp: 3, stats: {}},
  toughCrowd: {price: 60000, hp: 0, stats: {damage: 0.25, rate: 0.25}},
  stickMud: {price: 50000, hp: 0, stats: {speed: -0.33, prize: 1}},
  volatile: {price: 60000, hp: 0, stats: {prize: 1}},
  harshLanguage: {price: 75000, hp: 0, stats: {damage: 0.5, rate: 0.5, prize: 2}},
  shadyVendors: {price: 40000, hp: 0, stats: {ammo: -3, prize: 0.75}},
  lockedLoaded: {price: 40000, hp: 0, stats: {ammo: 5, prize: -0.5}},
  healingFactor: {price: 60000, hp: 0, stats: {prize: -0.25}},
  coherency: {price: 60000, hp: 0, stats: {prize: 0.5}},
  droppedSomething: {price: 50000, hp: 0, stats: {damage: -0.6}},
  rollOut: {price: 60000, hp: 0, stats: {prize: -0.5}},
  roided: {price: 50000, hp: 0, stats: {prize: 1}},
  fasterEnemies: {price: 50000, hp: 0, stats: {prize: 1}},
  downNotOut: {price: 60000, hp: 0, stats: {}},
  pissedOff: {price: 60000, hp: 0, stats: {prize: 1}},
  garageSale: {price: 50000, hp: 0, stats: {prize: 1}},
  toysRUs: {price: 40000, hp: 0, stats: {prize: -0.5}},
};

// The numbers the card rules use.
export const CARD_RULES = {
  bingoReach: 1.25, invincibleTime: 1.25, extraHpScore: 2, volatileDamage: 2, coherenceRange: 240,
  coherence: {rate: 0.25, damage: 0.25, ammo: 2.5}, dropCash: 20, rollOutGap: 46, enemyHp: 2, enemySpeed: 1.33,
  reviveTime: 2.5, jamChance: 0.01, jamPresses: 3,
} as const;
