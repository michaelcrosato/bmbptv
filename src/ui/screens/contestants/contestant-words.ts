// Contestant values in plain words: "3 HP", "+25%", "+2 s", "RRRR 2", "LUCK 10", "PERK SLOTS 1", and the name of
// something bought or won ("HEALTH 4 HP", "PERK D · FOREVER ARMED", "CHALLENGE CARD · TOUGH CROWD").
import {CARDS, SOLO_TABLE, soloValue, STARTING_PERKS, STAT_PAIRS, STAT_TABLE, statValue, type PairId, type SoloId,
  type StatId} from '../../../sim/sim-api.ts';
import type {Contestant} from './contestant-model.ts';
import type {ShopItem} from './contestant-shop.ts';

const pct = (v: number): string =>
  (Math.abs(v) < 1e-9 ? '0%' : `${v > 0 ? '+' : '-'}${Math.round(Math.abs(v) * 100)}%`);
const COUNT_LABEL: Partial<Record<StatId, string>> = {rrrr: 'RRRR', luck: 'LUCK'};
const ORDINAL = ['4TH', '5TH', '6TH'];

export function statText(stat: StatId, v: number): string {
  switch (STAT_TABLE[stat].unit) {
    case 'hp': return `${v} HP`;
    case 'pct': return pct(v);
    case 's': return `${v < 0 ? '-' : '+'}${Math.abs(v)} s`;
    default: return `${COUNT_LABEL[stat] ?? ''} ${v}`.trim();
  }
}

export const soloText = (id: SoloId, v: number): string => (SOLO_TABLE[id].unit === 'pct' ? pct(v) : String(v));

// A stat's name for the screen (the table's, without the explanation in brackets).
export const statName = (stat: StatId): string => STAT_TABLE[stat].name.replace(/\s*\(.*\)$/, '');
export const pairName = (pair: PairId): string => {
  const p = STAT_PAIRS.find(q => q.id === pair);
  return p ? `${statName(p.left)} + ${statName(p.right)}` : pair;
};
export const tierName = (tier: number): string => `${ORDINAL[tier] ?? 'NEXT'} UPGRADE`;
export const perkName = (id: keyof typeof STARTING_PERKS): string =>
  `${id} · ${STARTING_PERKS[id].name.toUpperCase()}`;

// What this item is, as it stands in the contestant now (after it was given: the level it reached).
export function itemName(c: Contestant, item: ShopItem): string {
  switch (item.kind) {
    case 'level': return `${statName(item.stat)} ${statText(item.stat, statValue(c.build, item.stat))}`;
    case 'tier': return `${pairName(item.pair)}: ${tierName(c.build.tiers[item.pair] - 1)}`;
    case 'solo': return `${SOLO_TABLE[item.id].name} ${soloText(item.id, soloValue(c.build, item.id))}`;
    case 'perk': return `PERK ${perkName(item.id)}`;
    case 'card': return `CHALLENGE CARD · ${CARDS[item.id].name}`;
  }
}
