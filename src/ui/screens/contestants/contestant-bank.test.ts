import {describe, expect, it} from 'vitest';
import {contestantsKey} from '../../../persistence/persistence-api.ts';
import {PERK_IDS, veteranBuild} from '../../../sim/sim-api.ts';
import {bankWinnings, openPrizeBox, prizeChoices} from './contestant-bank.ts';
import {CARD_IDS, createContestant, pickedContestant, selectPick, withPicked, type Contestant}
  from './contestant-model.ts';
import {prizeBoxes, settleRoster} from './contestant-show.ts';

const roster = () => createContestant(contestantsKey.defaults(), 0, 'Ann');
const ann = () => pickedContestant(roster()) as Contestant;
const team = (win: boolean, usedContinues = 0, deathTotal = 0) => ({win, usedContinues, deathTotal});
// A random source that returns these numbers in turn.
const seq = (...xs: number[]) => { let i = 0; return () => xs[i++ % xs.length] as number; };

describe('banking a show', () => {
  it('adds the winnings to Prize Money and lifetime winnings, counting the show once', () => {
    let c = bankWinnings(ann(), 12_345.9, true);
    expect([c.money, c.earned, c.runs]).toEqual([12_345, 12_345, 1]);
    c = bankWinnings(c, 500, false);
    expect([c.money, c.earned, c.runs]).toEqual([12_845, 12_845, 1]);
    expect(bankWinnings(c, -50, false).money).toBe(12_845);
  });

  it('earns a Prize Box for a win and a second for an S-rank win', () => {
    expect(prizeBoxes(team(false))).toBe(0);
    expect(prizeBoxes(team(true, 1))).toBe(1);
    expect(prizeBoxes(team(true, 0, 3))).toBe(1);
    expect(prizeBoxes(team(true, 0, 2))).toBe(2);
  });

  it('settles the selected contestant: money, prizes, and the roster written back', () => {
    const got = settleRoster(roster(), {amount: 250_000, newRun: true, boxes: 2}, seq(0, 0, 0.99, 0.99));
    expect(got?.bank).toEqual({earned: 250_000, balance: 250_000, veteran: false,
      prizes: ['PERK · I AM SAMUS', 'CHALLENGE CARD · TOYS R US']});
    const saved = got?.roster.slots[0];
    expect(saved).toMatchObject({money: 250_000, earned: 250_000, runs: 1, perks: ['samus'], cards: ['toysRUs']});
  });

  it('banks nothing for the Veteran or when nobody is selected', () => {
    const vet = settleRoster(selectPick(roster(), 'veteran'), {amount: 9000, newRun: true, boxes: 2}, Math.random);
    expect(vet?.bank).toEqual({earned: 0, balance: 0, prizes: [], veteran: true});
    expect(settleRoster(selectPick(roster(), null), {amount: 9000, newRun: true, boxes: 1}, Math.random)).toBeNull();
  });
});

describe('the Prize Box', () => {
  it('holds only what the contestant does not have yet', () => {
    const c = ann();
    const [perks, upgrades, cards] = prizeChoices(c);
    expect(perks).toHaveLength(32);
    expect(cards).toHaveLength(21);
    expect(upgrades?.map(u => u.kind)).toEqual([...Array(10).fill('level'), ...Array(4).fill('solo')]);
    const upgraded = prizeChoices({...c, build: veteranBuild(), perks: [...PERK_IDS], cards: [...CARD_IDS]});
    expect(upgraded.flat()).toEqual([]);
    expect(openPrizeBox({...c, build: veteranBuild(), perks: [...PERK_IDS], cards: [...CARD_IDS]}, Math.random))
      .toBeNull();
  });

  it('gives a free character upgrade, a pair upgrade once both sides are at level 3', () => {
    const c = ann();
    const lv = openPrizeBox(c, seq(0.5, 0));
    expect(lv?.prize).toBe('HEALTH 4 HP');
    expect(lv?.contestant.build.levels.health).toBe(1);
    expect(lv?.contestant.money).toBe(0);
    const open = {...c, build: {...c.build, levels: {...c.build.levels, health: 3, prize: 3}}};
    const tier = prizeChoices(open)[1]?.find(i => i.kind === 'tier');
    expect(tier).toEqual({kind: 'tier', pair: 'vitality'});
    const r = withPicked(roster(), open);
    expect(pickedContestant(r)?.build.levels.prize).toBe(3);
  });
});
