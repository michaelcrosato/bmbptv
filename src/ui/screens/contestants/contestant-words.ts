// Contestant values in plain words: "3 HP", "+25%", "+2 s", "RRRR 2", "LUCK 10", "PERK SLOTS 1", and the name of
// something bought or won ("HEALTH 4 HP", "PERK · WEAPON HOG", "CHALLENGE CARD · TOUGH CROWD"), in the player's
// language: the names are the shared lines stat.<id>, upgrade.<id>, perk.<id> and card.<id>.
import {t} from '../../../lang/lang-api.ts';
import {SOLO_TABLE, soloValue, STAT_PAIRS, STAT_TABLE, statValue, type CardId, type PairId, type PerkId,
  type SoloId, type StatId} from '../../../sim/sim-api.ts';
import type {Contestant} from './contestant-model.ts';
import type {ShopItem} from './contestant-shop.ts';

const pct = (v: number): string => (Math.abs(v) < 1e-9 ? t('stat.value.pct_zero') :
  t(v > 0 ? 'stat.value.pct_up' : 'stat.value.pct_down', {value: Math.round(Math.abs(v) * 100)}));
const COUNTED: readonly StatId[] = ['rrrr', 'luck'];

export function statText(stat: StatId, v: number): string {
  switch (STAT_TABLE[stat].unit) {
    case 'hp': return t('stat.value.hp', {value: v});
    case 'pct': return pct(v);
    case 's': return t(v < 0 ? 'stat.value.seconds_down' : 'stat.value.seconds_up', {value: Math.abs(v)});
    default: return COUNTED.includes(stat) ? t(`stat.${stat}.value`, {value: v}) : t('stat.value.count', {value: v});
  }
}

export const soloText = (id: SoloId, v: number): string =>
  (SOLO_TABLE[id].unit === 'pct' ? pct(v) : t('stat.value.count', {value: v}));

// Names for the screen: a stat, an independent upgrade, a pair of stats, a pair's 4th to 6th upgrade, a perk, a card.
export const statName = (stat: StatId): string => t(`stat.${stat.toLowerCase()}.name`);
export const soloName = (id: SoloId): string => t(`upgrade.${id.toLowerCase()}.name`);
export const pairName = (pair: PairId): string => {
  const p = STAT_PAIRS.find(q => q.id === pair);
  return p ? t('upgrade.pair', {left: statName(p.left), right: statName(p.right)}) : pair;
};
export const tierName = (tier: number): string => t(tier >= 0 && tier <= 2 ? `upgrade.tier_${tier + 4}` :
  'upgrade.tier_next');
export const perkName = (id: PerkId): string => t(`perk.${id.toLowerCase()}.name`);
export const perkLines = (id: PerkId): string[] => t(`perk.${id.toLowerCase()}.text`).split('\n');
export const cardName = (id: CardId): string => t(`card.${id.toLowerCase()}.name`);
export const cardLines = (id: CardId): string[] => t(`card.${id.toLowerCase()}.text`).split('\n');

// What this item is, as it stands in the contestant now (after it was given: the level it reached).
export function itemName(c: Contestant, item: ShopItem): string {
  switch (item.kind) {
    case 'level': return t('upgrade.item.level', {stat: statName(item.stat),
      value: statText(item.stat, statValue(c.build, item.stat))});
    case 'tier': return t('upgrade.item.tier', {pair: pairName(item.pair),
      tier: tierName(c.build.tiers[item.pair] - 1)});
    case 'solo': return t('upgrade.item.solo', {name: soloName(item.id),
      value: soloText(item.id, soloValue(c.build, item.id))});
    case 'perk': return t('upgrade.item.perk', {name: perkName(item.id)});
    case 'card': return t('upgrade.item.card', {name: cardName(item.id)});
  }
}
