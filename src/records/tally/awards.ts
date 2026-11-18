// The 12 awards: how each is measured on a contestant's totals, and which ones a checkpoint unlocks. An award counts
// as done when it is flagged or its value reached the goal, so a goal reached by merging online streams shows as
// done before any checkpoint flags it (legacy 4238-4251, 4350).
import {awardLine} from '../records-format.ts';
import {AWARDS, RECORD_PRIZES} from '../records.data.ts';
import type {AwardCard, AwardNews, Progress} from '../records-types.ts';

export type AwardId = (typeof AWARDS)[number]['id'];
export type Award = (typeof AWARDS)[number];

const countOf = (section: Record<string, number>) => Object.values(section).filter(n => n > 0).length;

export function awardValue(id: AwardId, r: Progress): number {
  switch (id) {
    case 'firstPrize': return RECORD_PRIZES.reduce((sum, p) => sum + (r.prizes[p.key] ?? 0), 0);
    case 'toast': return r.prizes.toaster ?? 0;
    case 'car': return r.prizes.car ?? 0;
    case 'home': return ['dishwasher', 'fridge', 'couch'].filter(k => (r.prizes[k] ?? 0) > 0).length;
    case 'collector': return countOf(r.prizes);
    case 'kills': return r.stats.kills;
    case 'deaths': return r.stats.deaths;
    case 'airtime': return r.stats.aliveMs;
    case 'survivor': return r.stats.longestLifeMs;
    case 'secret': return countOf(r.secrets);
    case 'driver': return r.stats.vehicles;
    case 'winner': return r.stats.wins;
  }
}

export function awardDone(award: Award, r: Progress): boolean {
  return (r.achievements[award.id] ?? 0) > 0 || awardValue(award.id, r) >= award.goal;
}

export function awardNews(award: Award): AwardNews {
  return {id: award.id, name: awardLine(award.id, 'name'), detail: awardLine(award.id, 'detail')};
}

// Awards whose goal the totals reach but that are not flagged yet, in award order.
export function awardsToUnlock(total: Progress): Award[] {
  return AWARDS.filter(a => !(total.achievements[a.id] ?? 0) && awardValue(a.id, total) >= a.goal);
}

export function awardCards(r: Progress, percentText: (n: number) => string, doneText: string): AwardCard[] {
  return AWARDS.map(a => {
    const value = awardValue(a.id, r), done = awardDone(a, r);
    const label = done ? doneText : percentText(Math.min(100, Math.floor(value / a.goal * 100)));
    return {id: a.id, name: awardLine(a.id, 'name'), detail: awardLine(a.id, 'detail'), goal: a.goal,
      value: Math.min(a.goal, value), done, label};
  });
}

export function awardsDoneCount(r: Progress): number { return AWARDS.filter(a => awardDone(a, r)).length; }

// The open award closest to its goal (highest value/goal, values capped at the goal); ties keep award order.
export function nextAward(r: Progress): {award: Award; value: number} | null {
  let best: {award: Award; value: number} | null = null;
  for (const award of AWARDS) {
    const value = Math.min(award.goal, awardValue(award.id, r));
    if ((r.achievements[award.id] ?? 0) || value >= award.goal) continue;
    if (!best || value / award.goal > best.value / best.award.goal) best = {award, value};
  }
  return best;
}
