import {describe, expect, it} from 'vitest';
import {allowedPerks, buildBonuses, checkBuild, checkCards, newBuild, sliderRange, soloValue, statValue,
  veteranBuild} from './contestant-build.ts';
import type {ContestantBuild, PairId, StatId} from './contestant-types.ts';
import {CARDS} from './challenge-cards.data.ts';
import {STAT_PAIRS} from './contestant.data.ts';
import {routeConfig, runPlayer} from '../run/run-config.ts';
import {createWorld} from '../world/world-new.ts';

// A build with both sides of every pair at level 3, the pair's upgrades bought up to `tier`, and one slider set.
function maxed(tier: number, pair?: PairId, slider = 0): ContestantBuild {
  const b = newBuild();
  for (const k of Object.keys(b.levels) as StatId[]) b.levels[k] = 3;
  for (const k of Object.keys(b.tiers) as PairId[]) b.tiers[k] = tier;
  if (pair) b.sliders[pair] = slider;
  return b;
}
const both = (b: ContestantBuild, pair: PairId): [number, number] => {
  const p = STAT_PAIRS.find(q => q.id === pair)!;
  return [statValue(b, p.left), statValue(b, p.right)];
};

describe('the starting contestant', () => {
  it('has the brief\'s starting stats, nothing unlocked and the handgun', () => {
    const b = newBuild();
    expect(STAT_PAIRS.map(p => both(b, p.id))).toEqual([[3, 0], [0, 0], [0, 0], [0, 0], [0, 0]]);
    const solos = ['perkSlots', 'perkPoints', 'cardSlots', 'discount'] as const;
    expect(solos.map(id => soloValue(b, id))).toEqual([0, 0, 0, 0]);
    expect(STAT_PAIRS.map(p => sliderRange(b, p.id))).toEqual([-1, -1, -1, -1, -1]);   // every slider greyed out
    expect(b.guns).toEqual(['blaster']);
  });

  it('levels each side on its own up to level 3; the slider opens only when both sides are at 3', () => {
    const b = newBuild();
    b.levels.health = 2; b.levels.prize = 3;
    expect(both(b, 'vitality')).toEqual([5, 0.75]);
    expect(sliderRange(b, 'vitality')).toBe(-1);
    b.levels.health = 3;
    expect(sliderRange(b, 'vitality')).toBe(0);
    expect(both(b, 'vitality')).toEqual([6, 0.75]);
  });
});

describe('the paired sliders, as the brief lists them', () => {
  it('Health and Prize Bonus: 4th, 5th and 6th upgrades', () => {
    expect([both(maxed(1, 'vitality', -1), 'vitality'), both(maxed(1, 'vitality', 1), 'vitality')])
      .toEqual([[7, 0.25], [4, 1.25]]);
    expect([both(maxed(2, 'vitality', -2), 'vitality'), both(maxed(2, 'vitality', 2), 'vitality')])
      .toEqual([[8, -0.33], [2, 1.75]]);
    expect([both(maxed(3, 'vitality', -3), 'vitality'), both(maxed(3, 'vitality', 3), 'vitality')])
      .toEqual([[10, -0.66], [1, 2.5]]);
  });

  it('Damage and Fire Rate reach +75% against -40%', () => {
    expect(both(maxed(1, 'firepower', -1), 'firepower')).toEqual([0.4, 0.1]);
    expect(both(maxed(2, 'firepower', 2), 'firepower')).toEqual([-0.2, 0.55]);
    expect(both(maxed(3, 'firepower', -3), 'firepower')).toEqual([0.75, -0.4]);
  });

  it('Weapon Duration and Specialization, Movement Speed and Pull Range, RRRR and Luck', () => {
    expect(both(maxed(3, 'arsenal', -3), 'arsenal')).toEqual([6, -0.45]);
    expect(both(maxed(3, 'arsenal', 3), 'arsenal')).toEqual([-3, 1.1]);
    expect(both(maxed(2, 'mobility', -2), 'mobility')).toEqual([0.55, -0.1]);
    expect(both(maxed(3, 'mobility', 3), 'mobility')).toEqual([-0.35, 2.5]);
    expect(both(maxed(1, 'fortune', -1), 'fortune')).toEqual([4, 10]);
    expect(both(maxed(1, 'fortune', 1), 'fortune')).toEqual([2, 20]);
    expect(both(maxed(3, 'fortune', -3), 'fortune')).toEqual([6, 0]);
    expect(both(maxed(3, 'fortune', 3), 'fortune')).toEqual([0, 30]);
  });

  it('a slider never reaches past its pair\'s upgrades', () => {
    expect(both(maxed(1, 'vitality', -3), 'vitality')).toEqual([7, 0.25]);
  });
});

describe('perks, cards and checks', () => {
  it('equips perks within the slots and points, one action perk at a time', () => {
    const b = newBuild();
    expect(allowedPerks(b, ['A'])).toEqual([]);
    b.solo.perkSlots = 2; b.solo.perkPoints = 3;     // 2 slots, 100 points
    expect(allowedPerks(b, ['A', 'H', 'G', 'D'])).toEqual(['A', 'G']);
    expect(allowedPerks(b, ['D', 'C', 'E'])).toEqual(['D', 'C']);
  });

  it('makes a build from outside safe: whole numbers in range, known guns, the handgun first', () => {
    const b = checkBuild({levels: {health: 9, prize: -2, damage: 1.6}, tiers: {vitality: 7}, sliders: {vitality: -9,
      firepower: 2}, solo: {discount: 99}, guns: ['rifle', 'bazooka', 'rifle', 'toString']});
    expect([b.levels.health, b.levels.prize, b.levels.damage]).toEqual([3, 0, 2]);
    expect([b.tiers.vitality, b.sliders.vitality, b.sliders.firepower]).toEqual([3, -3, 0]);
    expect(b.solo.discount).toBe(7);
    expect(b.guns).toEqual(['blaster', 'rifle']);
    expect(checkBuild('nonsense')).toEqual(newBuild());
    expect(checkCards(['roided', 'roided', 'bogus', 'constructor', 'volatile'], 4)).toEqual(['roided', 'volatile']);
  });

  it('the Veteran has every upgrade and four guns', () => {
    const v = veteranBuild();
    expect(v.guns).toEqual(['blaster', 'shotgun', 'smg', 'rifle']);
    expect(STAT_PAIRS.map(p => sliderRange(v, p.id))).toEqual([3, 3, 3, 3, 3]);
    expect(soloValue(v, 'perkSlots')).toBe(5);
    expect(buildBonuses(v)).toMatchObject({prize: 0.75, damage: 0.3, luck: 15});
    expect(Object.keys(CARDS)).toHaveLength(21);
  });
});

describe('a contestant at the start of a run', () => {
  it('starts with the build\'s Health, bonuses, re-rolls and guns, plus the cards; perks as the build allows', () => {
    const b = maxed(3, 'vitality', -2);
    b.solo.perkSlots = 1; b.solo.perkPoints = 1;     // one slot, 25 points
    const w = createWorld(routeConfig([runPlayer('V', ['D', 'H', 'A'], b), runPlayer('S', ['D'])], false,
      ['rumble', 'lockedLoaded']), 1);
    const [v, s] = w.players;
    if (!v || !s) throw new Error('players');
    expect([v.hp, v.maxHp, v.rerolls, v.perks]).toEqual([11, 11, 3, ['H']]);
    expect(v.base).toMatchObject({prize: -0.83, ammo: 8, damage: 0.3});
    expect([s.hp, s.perks, s.guns, s.base.ammo]).toEqual([6, ['D'], ['blaster'], 5]);   // no build: as before
  });
});
