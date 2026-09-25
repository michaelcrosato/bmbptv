// After a show: the winnings go into the contestant's Prize Money, and a win opens the Prize Box (two for an S-rank
// show): one random unlock the contestant does not have yet, a perk, a character upgrade (the next level of a stat
// side, a pair's next upgrade or an independent upgrade, free) or a Challenge Card. Pure: the caller passes the
// random source.
import {PERK_IDS, sliderRange, SOLO_TABLE, STAT_PAIRS, STAT_TABLE, type PairId, type SoloId, type StatId}
  from '../../../sim/sim-api.ts';
import {CARD_IDS, type Contestant} from './contestant-model.ts';
import {grantItem, maxedOut, type ShopItem} from './contestant-shop.ts';
import {itemName} from './contestant-words.ts';

const MONEY_CAP = 9e12;

export function bankWinnings(c: Contestant, amount: number, newRun: boolean): Contestant {
  const n = Math.max(0, Math.floor(amount));
  return {...c, money: Math.min(MONEY_CAP, c.money + n), earned: Math.min(MONEY_CAP, c.earned + n),
    runs: c.runs + (newRun ? 1 : 0)};
}

const STATS = Object.keys(STAT_TABLE) as StatId[];
const SOLOS = Object.keys(SOLO_TABLE) as SoloId[];
const PAIRS: PairId[] = STAT_PAIRS.map(p => p.id);

// What the Prize Box can hold for this contestant, in three groups: perks, character upgrades, cards. An upgrade
// counts when it could be bought now (a pair's upgrade needs both sides at level 3).
export function prizeChoices(c: Contestant): ShopItem[][] {
  const open = (item: ShopItem) =>
    !maxedOut(c, item) && (item.kind !== 'tier' || sliderRange(c.build, item.pair) >= 0);
  const perks: ShopItem[] = PERK_IDS.map(id => ({kind: 'perk', id}));
  const cards: ShopItem[] = CARD_IDS.map(id => ({kind: 'card', id}));
  const upgrades: ShopItem[] = [...STATS.map(stat => ({kind: 'level', stat}) as const),
    ...PAIRS.map(pair => ({kind: 'tier', pair}) as const), ...SOLOS.map(id => ({kind: 'solo', id}) as const)];
  return [perks, upgrades, cards].map(group => group.filter(open));
}

// One Prize Box: a group at random (among those with something left), then an item in it.
export function openPrizeBox(c: Contestant, rand: () => number): {contestant: Contestant; prize: string} | null {
  const groups = prizeChoices(c).filter(g => g.length);
  const at = <T>(list: readonly T[]): T | undefined =>
    list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
  const item = at(at(groups) ?? []);
  if (!item) return null;
  const contestant = grantItem(c, item);
  return {contestant, prize: itemName(contestant, item)};
}
