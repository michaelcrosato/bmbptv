import {describe, expect, it} from 'vitest';
import {awardCards, awardDone, awardsToUnlock, awardValue, nextAward} from './awards.ts';
import {
  progressAddRun, progressClean, progressEmpty, progressMerge, progressSparse, progressTotals,
} from './progress.ts';
import {AWARDS} from '../records.data.ts';
import type {Progress} from '../records-types.ts';
import {teamClaim, teamMerge, teamSignature, teamTrim, type TeamRuns} from './team-runs.ts';

const with_ = (f: (p: Progress) => void) => { const p = progressEmpty(); f(p); return p; };

describe('progress', () => {
  it('keeps every allowed key in the saved order, cleans numbers and caps flags', () => {
    const p = progressClean({stats: {kills: 12.9, deaths: -4, runs: 'lots', bogus: 7}, prizes: {car: 2, yacht: 1},
      rooms: {money: 5}, secrets: {fanclub: true}, achievements: {kills: 1}});
    expect(Object.keys(p.stats).slice(0, 3)).toEqual(['runs', 'wins', 'aliveMs']);
    expect(Object.keys(p.stats)).toHaveLength(18);
    expect(Object.keys(p.prizes)).toHaveLength(12);
    expect(Object.keys(p.rooms)).toHaveLength(37);
    expect(Object.keys(p.secrets)).toHaveLength(18);
    expect(p.stats).toMatchObject({kills: 12, deaths: 0, runs: 0});
    expect('bogus' in p.stats || 'yacht' in p.prizes).toBe(false);
    expect([p.prizes.car, p.rooms.money, p.secrets.fanclub, p.achievements.kills]).toEqual([2, 1, 0, 1]);
    expect(progressClean({stats: {kills: 1e20}}).stats.kills).toBe(9e12);
    expect(progressClean('junk')).toEqual(progressEmpty());
  });

  it('merges two copies of one stream by the larger value', () => {
    const m = progressMerge({stats: {kills: 5, deaths: 9}}, {stats: {kills: 7, deaths: 2}, rooms: {money: 1}});
    expect([m.stats.kills, m.stats.deaths, m.rooms.money]).toEqual([7, 9, 1]);
  });

  it('totals add counters and prizes across streams, and keep the best bests and flags', () => {
    const a = progressClean({stats: {kills: 10, bestSolo: 500, runs: 2}, prizes: {toaster: 3}, secrets: {garage: 1}});
    const b = progressClean({stats: {kills: 4, bestSolo: 900, runs: 1}, prizes: {toaster: 1}, secrets: {garage: 1}});
    const t = progressTotals([a, b]);
    expect([t.stats.kills, t.stats.runs, t.stats.bestSolo, t.prizes.toaster, t.secrets.garage])
      .toEqual([14, 3, 900, 4, 1]);
  });

  it('adds a run once however many checkpoints and continues there are', () => {
    const row = progressEmpty();
    let last = progressEmpty();
    const commit = (now: Progress) => { progressAddRun(row, last, now); last = progressMerge(last, now); };
    const now = with_(p => { p.stats.runs = 1; p.stats.kills = 10; p.stats.winnings = 5000; p.prizes.tv = 1; });
    commit(now); commit(now); commit(now);
    expect([row.stats.runs, row.stats.kills, row.stats.winnings, row.prizes.tv]).toEqual([1, 10, 5000, 1]);
    // A continue: the same run goes on, so only what is new counts.
    commit(with_(p => { p.stats.runs = 1; p.stats.kills = 25; p.stats.winnings = 9000; p.stats.continues = 1;
      p.prizes.tv = 1; }));
    expect([row.stats.runs, row.stats.kills, row.stats.winnings, row.stats.continues]).toEqual([1, 25, 9000, 1]);
  });

  it('stores sparsely', () => {
    expect(progressSparse(with_(p => { p.stats.kills = 3; p.rooms.money = 1; }))).toEqual({stats: {kills: 3},
      prizes: {}, rooms: {money: 1}, secrets: {}, achievements: {}});
  });
});

describe('awards', () => {
  const find = (id: string) => AWARDS.find(a => a.id === id) as (typeof AWARDS)[number];

  it('measures each award as the legacy game did', () => {
    const r = progressClean({stats: {kills: 1000, deaths: 25, aliveMs: 1800000, longestLifeMs: 179999, vehicles: 10,
      wins: 1}, prizes: {toaster: 10, car: 1, dishwasher: 1, fridge: 2}, secrets: {fanclub: 1, garage: 1}});
    const values = Object.fromEntries(AWARDS.map(a => [a.id, awardValue(a.id, r)]));
    expect(values).toEqual({firstPrize: 14, toast: 10, car: 1, home: 2, collector: 4, kills: 1000, deaths: 25,
      airtime: 1800000, survivor: 179999, secret: 2, driver: 10, winner: 1});
    expect(awardsToUnlock(r).map(a => a.id)).toEqual(['firstPrize', 'toast', 'car', 'kills', 'deaths', 'airtime',
      'driver', 'winner']);
  });

  it('counts an award done when flagged or reached, and never unlocks it twice', () => {
    const flagged = progressClean({achievements: {survivor: 1}});
    expect(awardDone(find('survivor'), flagged)).toBe(true);
    expect(awardsToUnlock(flagged)).toEqual([]);
    const reached = progressClean({stats: {kills: 1200}, achievements: {kills: 1}});
    expect(awardsToUnlock(reached)).toEqual([]);
  });

  it('shows progress on each card', () => {
    const cards = awardCards(progressClean({stats: {kills: 333}}), n => `${n}%`, 'DONE');
    expect(cards.find(c => c.id === 'kills')).toMatchObject({value: 333, goal: 1000, done: false, label: '33%'});
  });

  it('picks the open award closest to its goal, earlier awards first on a tie', () => {
    const r = progressClean({stats: {kills: 900, vehicles: 9}});
    expect(nextAward(r)?.award.id).toBe('kills');
    expect(nextAward(progressEmpty())?.award.id).toBe('firstPrize');
  });
});

describe('team shows', () => {
  const U = '5b0c6f1e-2a44-4c1b-9d3e-7f2a1c0b9e88';
  const run = (i: number) => `aaaaaaaa-bbbb-4ccc-8ddd-${String(i).padStart(12, '0')}`;
  const entry = (seq: number, acked = true, owner = U) => {
    const t = {owner, score: 1000 + seq, seats: 2, won: false, seq, ack: ''};
    if (acked) t.ack = teamSignature(t);
    return t;
  };

  it('merges copies: best score and seats, won if either won, a named owner over guest', () => {
    const a: TeamRuns = {[run(1)]: {owner: 'guest', score: 500, seats: 2, won: true, seq: 1, ack: ''}};
    const b: TeamRuns = {[run(1)]: {owner: U, score: 900, seats: 3, won: false, seq: 2, ack: ''}};
    expect(teamMerge(a, b)[run(1)]).toEqual({owner: U, score: 900, seats: 3, won: true, seq: 2, ack: ''});
  });

  it('keeps the 40 newest, but never drops a show not yet sent online', () => {
    const teams: TeamRuns = {};
    for (let i = 1; i <= 50; i++) teams[run(i)] = entry(i, i !== 3);
    const kept = teamTrim(teams);
    expect(Object.keys(kept)).toHaveLength(41);
    expect(kept[run(3)]).toBeDefined();
    expect(kept[run(4)]).toBeUndefined();
  });

  it('a sign-in claims guest shows and marks them unsent', () => {
    const teams: TeamRuns = {[run(1)]: entry(1, true, 'guest')};
    teamClaim(teams, U);
    expect(teams[run(1)]).toMatchObject({owner: U, ack: ''});
  });
});
