import {describe, expect, it} from 'vitest';
import {contestantsKey} from '../../../persistence/persistence-api.ts';
import {statValue} from '../../../sim/sim-api.ts';
import {createContestant, deleteContestant, fromSaved, pickedContestant, selectPick, toSaved, veteranOf, withPicked,
  type Contestant} from './contestant-model.ts';
import {showRun} from './contestant-show.ts';
import {buyItem, discounted, grantItem, perkProblem, priceOf, setSlider, toggleCard, toggleEquip,
  type ShopItem} from './contestant-shop.ts';
import {itemName, soloText, statText} from './contestant-words.ts';

const emptyRoster = () => contestantsKey.defaults();

const rich = (money = 10_000_000): Contestant => {
  const r = createContestant(emptyRoster(), 0, 'Ann');
  return {...(pickedContestant(r) as Contestant), money};
};
const buyAll = (c: Contestant, items: ShopItem[]): Contestant =>
  items.reduce((acc, item) => buyItem(acc, item) ?? acc, c);
const level = (stat: 'health' | 'prize'): ShopItem => ({kind: 'level', stat});

describe('the starting contestant', () => {
  it('shows the brief\'s starting stats in plain words', () => {
    const c = rich(0);
    expect(statText('health', statValue(c.build, 'health'))).toBe('3 HP');
    expect(statText('prize', statValue(c.build, 'prize'))).toBe('0%');
    expect(statText('ammo', statValue(c.build, 'ammo'))).toBe('+0 s');
    expect(statText('rrrr', statValue(c.build, 'rrrr'))).toBe('RRRR 0');
    expect(statText('luck', 10)).toBe('LUCK 10');
    expect(statText('prize', -0.33)).toBe('-33%');
    expect(statText('ammo', -1)).toBe('-1 s');
    expect(soloText('perkSlots', 0)).toBe('0');
    expect(soloText('discount', 0)).toBe('0%');
    expect(c.build.guns).toEqual(['blaster']);
    expect([c.money, c.perks, c.cards]).toEqual([0, [], []]);
  });
});

describe('prices and buying', () => {
  it('prices each next level, and nothing past level 3', () => {
    let c = rich();
    expect(priceOf(c, level('health'))).toBe(15000);
    c = buyItem(c, level('health')) as Contestant;
    expect(c.money).toBe(10_000_000 - 15000);
    expect(priceOf(c, level('health'))).toBe(40000);
    c = buyAll(c, [level('health'), level('health')]);
    expect(statText('health', statValue(c.build, 'health'))).toBe('6 HP');
    expect(priceOf(c, level('health'))).toBeNull();
    expect(buyItem(c, level('health'))).toBeNull();
  });

  it('never lets money go below zero', () => {
    const c = rich(14999);
    expect(buyItem(c, level('health'))).toBeNull();
    expect(buyItem({...c, money: 15000}, level('health'))?.money).toBe(0);
  });

  it('takes the Discount off every price, to the nearest $500', () => {
    expect(discounted(15000, 0.05)).toBe(14500);
    expect(discounted(40000, 0.5)).toBe(20000);
    const c = buyItem(rich(), {kind: 'solo', id: 'discount'}) as Contestant;
    expect(priceOf(c, level('health'))).toBe(14500);
    expect(priceOf(c, {kind: 'perk', id: 'D'})).toBe(85500);
  });

  it('opens a pair\'s upgrades and slider only when both sides reach level 3', () => {
    const tier: ShopItem = {kind: 'tier', pair: 'vitality'};
    let c = buyAll(rich(), [level('health'), level('health'), level('health')]);
    expect(priceOf(c, tier)).toBeNull();
    expect(setSlider(c, 'vitality', -1)).toBe(c);
    c = buyAll(c, [level('prize'), level('prize'), level('prize')]);
    expect(priceOf(c, tier)).toBe(200000);
    c = buyAll(c, [tier, tier]);
    expect(priceOf(c, tier)).toBe(750000);
    c = setSlider(c, 'vitality', -5);
    expect(c.build.sliders.vitality).toBe(-2);
    expect([statValue(c.build, 'health'), statValue(c.build, 'prize')]).toEqual([8, -0.33]);
    c = buyItem(c, tier) as Contestant;
    expect(priceOf(c, tier)).toBeNull();
    expect(itemName(c, tier)).toBe('HEALTH + PRIZE BONUS: 6TH UPGRADE');
  });

  it('the independent upgrades stop at the top of their tables', () => {
    let c = rich();
    const slot: ShopItem = {kind: 'solo', id: 'cardSlots'};
    expect(priceOf(c, slot)).toBe(100000);
    c = buyItem(c, slot) as Contestant;
    expect(priceOf(c, slot)).toBeNull();
    expect(itemName(c, slot)).toBe('CHALLENGE CARD SLOTS 1');
  });

  it('unlocks a perk or a card once', () => {
    let c = buyItem(rich(), {kind: 'perk', id: 'A'}) as Contestant;
    expect(c.perks).toEqual(['A']);
    expect(priceOf(c, {kind: 'perk', id: 'A'})).toBeNull();
    c = buyItem(c, {kind: 'card', id: 'rumble'}) as Contestant;
    expect(c.money).toBe(10_000_000 - 40000 - 80000);
    expect(buyItem(c, {kind: 'card', id: 'rumble'})).toBeNull();
  });
});

describe('perks and cards', () => {
  it('equips within the slots and points, one action perk at a time', () => {
    let c = buyAll(rich(), [{kind: 'perk', id: 'A'}, {kind: 'perk', id: 'H'}, {kind: 'perk', id: 'D'}]);
    expect(perkProblem(c, 'A')).toBe('BUY A PERK SLOT FIRST');
    c = buyAll(c, [{kind: 'solo', id: 'perkSlots'}, {kind: 'solo', id: 'perkSlots'}]);
    expect(perkProblem(c, 'A')).toBe('NOT ENOUGH PERK POINTS');
    c = buyAll(c, [{kind: 'solo', id: 'perkPoints'}, {kind: 'solo', id: 'perkPoints'}]);
    c = toggleEquip(c, 'A') as Contestant;
    expect(c.equipped).toEqual(['A']);
    expect(perkProblem(c, 'H')).toBe('ONE ACTION PERK AT A TIME');
    expect(toggleEquip(c, 'H')).toBeNull();
    expect(perkProblem(c, 'D')).toBe('NOT ENOUGH PERK POINTS');
    expect(perkProblem(c, 'B')).toBe('LOCKED');
    c = toggleEquip(c, 'A') as Contestant;
    expect(c.equipped).toEqual([]);
  });

  it('picks owned cards up to the card slots; another pick swaps the card', () => {
    let c = buyAll(rich(), [{kind: 'card', id: 'rumble'}, {kind: 'card', id: 'toughCrowd'}]);
    expect(toggleCard(c, 'rumble')).toBeNull();
    c = buyItem(c, {kind: 'solo', id: 'cardSlots'}) as Contestant;
    c = toggleCard(c, 'rumble') as Contestant;
    c = toggleCard(c, 'toughCrowd') as Contestant;
    expect(c.chosen).toEqual(['toughCrowd']);
    expect(toggleCard(c, 'roided')).toBeNull();
    expect(toggleCard(c, 'toughCrowd')?.chosen).toEqual([]);
  });
});

describe('the Veteran', () => {
  it('owns everything, pays nothing and keeps its own slider, perks and card', () => {
    const v = veteranOf({sliders: {fortune: 3, vitality: 9}, equipped: ['A', 'H', 'D'], chosen: ['rumble', 'x']});
    expect(v.perks).toHaveLength(8);
    expect(v.cards).toHaveLength(21);
    expect(v.build.guns).toEqual(['blaster', 'shotgun', 'smg', 'rifle']);
    expect(v.build.sliders.vitality).toBe(3);
    expect(v.equipped).toEqual(['A', 'D']);
    expect(v.chosen).toEqual(['rumble']);
    expect(priceOf(v, level('health'))).toBeNull();
    expect(buyItem(v, {kind: 'perk', id: 'A'})).toBeNull();
    const r = selectPick(emptyRoster(), 'veteran');
    const moved = withPicked(r, setSlider(v, 'fortune', -3));
    expect(moved.veteran.sliders.fortune).toBe(-3);
    expect(showRun(moved)?.player.name).toBe('VETERAN');
  });
});

describe('the roster', () => {
  it('creates, selects, writes back and deletes contestants', () => {
    let r = createContestant(emptyRoster(), 1, 'Bo');
    expect(r.selected).toBe(1);
    expect(createContestant(r, 1, 'Again')).toBe(r);
    const c = buyItem({...(pickedContestant(r) as Contestant), money: 20000}, level('health')) as Contestant;
    r = withPicked(r, c);
    expect(r.slots[1]?.build.levels.health).toBe(1);
    expect(fromSaved(toSaved(c))).toEqual(c);
    const run = showRun(r);
    expect(run?.player).toMatchObject({name: 'Bo', perks: []});
    expect(run?.player.build?.levels.health).toBe(1);
    r = deleteContestant(r, 1);
    expect([r.slots[1], r.selected, showRun(r)]).toEqual([null, null, null]);
  });

  it('drops unknown perks and cards and equipped perks that no longer fit', () => {
    const saved = {...toSaved(rich(5)), perks: ['A', 'Q', 'D'], equipped: ['D', 'A'], cards: ['rumble', 'nope'],
      chosen: ['rumble']};
    const c = fromSaved(saved);
    expect([c.perks, c.equipped, c.cards, c.chosen]).toEqual([['A', 'D'], [], ['rumble'], []]);
    expect(grantItem(c, {kind: 'solo', id: 'cardSlots'}).chosen).toEqual([]);
  });
});
