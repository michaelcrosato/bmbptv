// The contestant shop: what the next level of a stat side, a pair's next upgrade, an independent upgrade, a perk or
// a Challenge Card costs (less the Discount, to the nearest $500), buying it with Prize Money, the pair sliders, and
// equipping perks and picking cards. Pure: each change returns a new contestant, or null when it is not allowed.
import {ACTION_PERKS, allowedPerks, CARDS, MAX_TIER, PERK_POINTS, PRICES, sliderRange, SOLO_TABLE, soloValue,
  type CardId, type PairId, type PerkId, type SoloId, type StatId} from '../../../sim/sim-api.ts';
import {fitChoices, type Contestant} from './contestant-model.ts';

export type ShopItem =
  | {kind: 'level'; stat: StatId}      // a stat side's next level (to 3)
  | {kind: 'tier'; pair: PairId}       // a pair's 4th, 5th or 6th upgrade (both sides at level 3 first)
  | {kind: 'solo'; id: SoloId}         // Perk Slots, Perk Points, Challenge Card Slots, Discount
  | {kind: 'perk'; id: PerkId}
  | {kind: 'card'; id: CardId};

export const TOP_LEVEL = 3;

export function discounted(price: number, discount: number): number {
  return Math.max(0, Math.round(price * (1 - discount) / 500) * 500);
}

// The price before the Discount, or null when the item cannot be bought now (at its top, locked, or owned).
function listPrice(c: Contestant, item: ShopItem): number | null {
  const b = c.build;
  switch (item.kind) {
    case 'level': return PRICES.levels[b.levels[item.stat]] ?? null;
    case 'tier': return sliderRange(b, item.pair) < 0 ? null : PRICES.tiers[b.tiers[item.pair]] ?? null;
    case 'solo': return PRICES.solo[item.id][b.solo[item.id]] ?? null;
    case 'perk': return c.perks.includes(item.id) ? null : PRICES.perks[item.id];
    case 'card': return c.cards.includes(item.id) ? null : CARDS[item.id].price;
  }
}

// What the item costs this contestant, or null when there is nothing to buy (the Veteran buys nothing).
export function priceOf(c: Contestant, item: ShopItem): number | null {
  const price = c.veteran ? null : listPrice(c, item);
  return price === null ? null : discounted(price, soloValue(c.build, 'discount'));
}

// Whether the item is at its top already (every level bought, or owned).
export function maxedOut(c: Contestant, item: ShopItem): boolean {
  const b = c.build;
  switch (item.kind) {
    case 'level': return b.levels[item.stat] >= TOP_LEVEL;
    case 'tier': return b.tiers[item.pair] >= MAX_TIER;
    case 'solo': return b.solo[item.id] >= SOLO_TABLE[item.id].values.length - 1;
    case 'perk': return c.perks.includes(item.id);
    case 'card': return c.cards.includes(item.id);
  }
}

// The item given (bought, or out of the Prize Box): one level up, or unlocked.
export function grantItem(c: Contestant, item: ShopItem): Contestant {
  const b = c.build, up = <K extends string>(rec: Record<K, number>, k: K): Record<K, number> =>
    ({...rec, [k]: rec[k] + 1});
  switch (item.kind) {
    case 'level': return fitChoices({...c, build: {...b, levels: up(b.levels, item.stat)}});
    case 'tier': return fitChoices({...c, build: {...b, tiers: up(b.tiers, item.pair)}});
    case 'solo': return fitChoices({...c, build: {...b, solo: up(b.solo, item.id)}});
    case 'perk': return {...c, perks: [...c.perks, item.id]};
    case 'card': return {...c, cards: [...c.cards, item.id]};
  }
}

export function buyItem(c: Contestant, item: ShopItem): Contestant | null {
  const price = priceOf(c, item);
  if (price === null || price > c.money) return null;
  return {...grantItem(c, item), money: c.money - price};
}

// Move a pair's slider (negative leans to the left stat), within its reach; nothing moves while it is locked.
export function setSlider(c: Contestant, pair: PairId, pos: number): Contestant {
  const reach = sliderRange(c.build, pair);
  if (reach < 0) return c;
  const to = Math.max(-reach, Math.min(reach, Math.round(pos)));
  return {...c, build: {...c.build, sliders: {...c.build.sliders, [pair]: to}}};
}

export const perkPointsUsed = (c: Contestant): number => c.equipped.reduce((n, id) => n + PERK_POINTS[id], 0);

// Why this perk cannot be equipped now, or '' when it can (or is equipped already).
export function perkProblem(c: Contestant, id: PerkId): string {
  if (!c.perks.includes(id)) return 'LOCKED';
  if (c.equipped.includes(id)) return '';
  const slots = soloValue(c.build, 'perkSlots');
  if (!slots) return 'BUY A PERK SLOT FIRST';
  if (c.equipped.length >= slots) return 'EVERY PERK SLOT IS FULL';
  if (perkPointsUsed(c) + PERK_POINTS[id] > soloValue(c.build, 'perkPoints')) return 'NOT ENOUGH PERK POINTS';
  if (ACTION_PERKS.includes(id) && c.equipped.some(q => ACTION_PERKS.includes(q))) return 'ONE ACTION PERK AT A TIME';
  return '';
}

// Equip an unlocked perk, or take off an equipped one.
export function toggleEquip(c: Contestant, id: PerkId): Contestant | null {
  if (c.equipped.includes(id)) return {...c, equipped: c.equipped.filter(q => q !== id)};
  if (perkProblem(c, id)) return null;
  const equipped = allowedPerks(c.build, [...c.equipped, id]);
  return equipped.includes(id) ? {...c, equipped} : null;
}

// Pick an unlocked card for the next show, or put it back. With every card slot full, the newest pick replaces the
// oldest (one slot: picking another card swaps it).
export function toggleCard(c: Contestant, id: CardId): Contestant | null {
  if (c.chosen.includes(id)) return {...c, chosen: c.chosen.filter(q => q !== id)};
  const slots = soloValue(c.build, 'cardSlots');
  if (!c.cards.includes(id) || slots < 1) return null;
  return {...c, chosen: [...c.chosen, id].slice(-slots)};
}

// Why a card cannot be picked, or ''.
export function cardProblem(c: Contestant, id: CardId): string {
  if (!c.cards.includes(id)) return 'LOCKED';
  return soloValue(c.build, 'cardSlots') < 1 && !c.chosen.includes(id) ? 'BUY A CHALLENGE CARD SLOT FIRST' : '';
}
