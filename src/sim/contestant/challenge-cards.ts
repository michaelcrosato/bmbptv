// Challenge Cards in play: whether a card is on this run, and what the team's cards add to every contestant.
import type {Sim} from '../sim-types.ts';
import {CARD_RULES, CARDS, type CardId} from './challenge-cards.data.ts';

export function cardOn(s: Sim, id: CardId): boolean { return s.w.config.cards.includes(id); }

// Roided-Up Baddies: enemy and boss health; Faster Enemies: enemy speed.
export function enemyHealthFactor(s: Sim): number { return cardOn(s, 'roided') ? CARD_RULES.enemyHp : 1; }
export function enemySpeedFactor(s: Sim): number { return cardOn(s, 'fasterEnemies') ? CARD_RULES.enemySpeed : 1; }

// How often a kind of pickup spawns under the cards: 0 (never), 1 or 2 (twice as often).
export function spawnFactor(s: Sim, kind: 'gun' | 'nuke' | 'invulnerability'): number {
  const [none, twice] = kind === 'gun' ? ['harshLanguage', 'toysRUs'] as const
    : kind === 'nuke' ? ['tooYoung', 'bingoName'] as const : ['notInvincible', 'invincible'] as const;
  return cardOn(s, none) ? 0 : cardOn(s, twice) ? 2 : 1;
}

// The cards' Health and stat bonuses, added up (the same for every contestant on the team).
export function cardBonuses(cards: readonly CardId[]): {hp: number; stats: Record<string, number>} {
  const stats: Record<string, number> = {};
  let hp = 0;
  for (const id of cards) {
    const card = CARDS[id];
    hp += card.hp;
    for (const [k, v] of Object.entries(card.stats)) stats[k] = Math.round(((stats[k] ?? 0) + v) * 10000) / 10000;
  }
  return {hp, stats};
}
