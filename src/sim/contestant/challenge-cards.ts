// Challenge Cards in play: whether a card is on this run, and what the team's cards add to every contestant.
import type {Sim} from '../sim-types.ts';
import {CARDS, type CardId} from './challenge-cards.data.ts';

export function cardOn(s: Sim, id: CardId): boolean { return s.w.config.cards.includes(id); }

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
