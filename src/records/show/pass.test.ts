import {describe, expect, it} from 'vitest';
import {passFacts, passSpotlights, passView, type PassAccount} from './pass.ts';
import {progressClean} from '../tally/progress.ts';
import {recordsScreen} from './records-screen.ts';
import type {AccountView} from '../records-types.ts';

const local: PassAccount = {signedIn: false, name: null, online: false, busy: false, listed: null};

describe('contestant pass', () => {
  it('a new player sees the heaviest line first, then the rotation moves one step per title visit', () => {
    const empty = progressClean({});
    expect(passView(empty, local, 0).spot.kicker).toBe('No shows on record');
    expect(passView(empty, local, 1).spot.kicker).toBe('Rookie stripe');
    expect(passView(empty, local, 2).spot.kicker).toBe('No shows on record');
  });

  it('rotates through the top three lines, heaviest first', () => {
    const r = progressClean({stats: {runs: 5, kills: 900, deaths: 21, bestSolo: 125000}});
    const kickers = [0, 1, 2, 3].map(v => passView(r, local, v).spot.kicker);
    expect(kickers).toEqual(['Almost: Ratings through the roof', 'The House is undefeated', '900 takedowns',
      'Almost: Ratings through the roof']);
    expect(passView(r, local, 0).spot).toMatchObject({line: '100 to go. The ratings adore this. Our insurer has ' +
      'stopped returning calls.', meter: 90});
  });

  it('shows the four numbers and where the record is saved', () => {
    const r = progressClean({stats: {runs: 1, bestSolo: 5000, bestCoop: 7500, kills: 1234}, rooms: {money: 1, house: 1},
      achievements: {kills: 1}});
    const v = passView(r, local, 0);
    expect(v.stats.map(s => s.value)).toEqual(['$7,500', '1,234', '2 / 9', '1 / 12']);
    expect(v.state).toBe('SAVED IN THIS BROWSER');
    expect(passView(r, {...local, online: true}, 0).state).toBe('SAVED ON THIS DEVICE ONLY');
    const signedIn = passView(r, {...local, online: true, signedIn: true, name: 'ZAP', listed: false}, 0);
    expect(signedIn).toMatchObject({name: 'ZAP', state: 'SAVED TO YOUR ACCOUNT', saved: true});
    expect(signedIn.spot.kicker).toBe('Your winnings are private');
  });

  it('never claims the record is saved when the saved records cannot be used', () => {
    const r = progressClean({stats: {runs: 3, kills: 40}});
    const held = passView(r, {...local, storage: 'unreadable'}, 1);
    expect(held).toMatchObject({state: 'RECORDS NOT SAVING', saved: false,
      spot: {kicker: 'Records on hold', meter: null}});
    expect(held.spot.line).toContain('Open Player records');
    expect(passView(r, {...local, signedIn: true, name: 'ZAP', storage: 'newer'}, 0).state)
      .toBe('RECORDS NOT SAVING');
    expect(passView(r, {...local, storage: 'blocked'}, 0)).toMatchObject({state: 'SAVED FOR THIS PAGE ONLY',
      spot: {kicker: 'Records for this page only'}});
    const signedIn = passView(r, {...local, online: true, signedIn: true, storage: 'blocked'}, 0);
    expect(signedIn).toMatchObject({state: 'SAVED TO YOUR ACCOUNT', saved: true});
    expect(signedIn.spot.kicker).not.toBe('Records for this page only');
  });

  it('keeps the spotlight next to the sign-in offer', () => {
    const v = passView(progressClean({}), {...local, online: true, busy: true}, 0);
    expect(v.signIn).toEqual({show: true, disabled: true});
    expect(v.spot.kicker).toBe('No shows on record');
  });

  it('one prize short names the missing prize, and small meters stay visible', () => {
    const prizes = {toaster: 1, tv: 1, dvd: 1, phone: 1, dishwasher: 1, fridge: 1, hotTub: 1, mower: 1, couch: 1,
      knives: 1, gift: 1};
    const v = passView(progressClean({stats: {runs: 1}, prizes, achievements: {firstPrize: 1, home: 1}}), local, 0);
    expect(v.spot).toMatchObject({kicker: 'One prize short', meter: 92});
    expect(v.spot.line).toContain('Everything but the Car.');
    const tiny = passView(progressClean({stats: {runs: 1, aliveMs: 1000}}), local, 0);
    expect(tiny.spot).toMatchObject({kicker: 'Almost: Regular programming', meter: 3});
    expect(tiny.spot.line.startsWith('29m 59s to go.')).toBe(true);
  });
});

describe('spotlight lines', () => {
  it('every line that applies, heaviest first, with the legacy wording', () => {
    const prizes = Object.fromEntries(['toaster', 'tv', 'dvd', 'phone', 'dishwasher', 'fridge', 'hotTub', 'mower',
      'couch', 'knives', 'car', 'gift'].map(k => [k, 1]));
    const r = progressClean({stats: {runs: 4, wins: 2, bestCoop: 50000, longestLifeMs: 125000, kills: 300},
      secrets: {fanclub: 1, garage: 1, coldstore: 1}, prizes});
    const spots = passSpotlights(passFacts(r), local);
    expect(spots.map(x => [x.weight, x.kicker])).toEqual([[86, 'Almost: Uninterrupted broadcast'],
      [72, 'You broke the bank x2'], [64, 'Prize shelf complete'], [40, 'Backstage: 3 of 9 secrets'],
      [34, '300 takedowns'], [32, 'Longest life: 2m 5s'], [30, 'Team best: $50,000'], [26, 'Best show: $50,000'],
      [1, 'Rookie stripe']]);
    expect(spots[0]?.line).toBe('0m 55s to go. Three untouched minutes. The medics get bored, and that is the dream.');
    expect(spots[1]?.line).toBe('The House paid out 2 times. Legal has asked you, politely, to stop.');
    expect(spots[3]).toMatchObject({now: 3, goal: 9});
    const once = passSpotlights(passFacts(progressClean({stats: {runs: 1, wins: 1}})), local);
    expect(once.find(x => x.weight === 72)?.line).toBe('The House paid out. Legal has asked you, politely, to stop.');
  });
});

describe('records screen', () => {
  const account = {error: false} as AccountView;
  it('formats the stats as the legacy screen did', () => {
    const r = progressClean({stats: {aliveMs: 3725000, deaths: 3, kills: 12345, distance: 98765, winnings: 1500000,
      longestLifeMs: 61000}, prizes: {toaster: 2, car: 1}, rooms: {money: 1, motor: 1},
      secrets: {fanclub: 1, sanctuary: 1}});
    const s = recordsScreen(r, account, false);
    expect(s.hero.map(t => t.value)).toEqual(['1h 2m', '3', '12,345', '2 / 12']);
    const rows = Object.fromEntries(s.groups.flatMap(g => g.rows.map(t => [t.label, t.value])));
    expect(rows).toMatchObject({'Longest life': '1m 1s', 'Distance travelled': '98,765 px',
      'Lifetime winnings': '$1,500,000', 'Levels cleared': '2 / 9', 'Secrets discovered': '1 / 9',
      'Secret rooms entered': '2 / 18', 'Toasters taken home': '2'});
    expect(s.prizes.find(p => p.key === 'car')).toMatchObject({rare: true, tag: 'RARE · 1% OF PRIZE DROPS',
      label: '1 COLLECTED', each: '$20,000 each'});
    expect(s.prizes.find(p => p.key === 'tv')?.label).toBe('NOT FOUND YET');
    expect(s.awards.find(a => a.id === 'kills')?.label).toBe('UNLOCKED');
    expect(s.footnote).toContain('Lifetime stats');
    expect(recordsScreen(r, account, true).footnote).toBe('Your team is still playing while this record is open.');
  });
});
