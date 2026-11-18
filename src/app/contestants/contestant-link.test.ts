import {describe, expect, it} from 'vitest';
import {contestantsKey, createStore, memoryStorage, type ContestantRoster, type SavedContestant,
  type Store} from '../../persistence/persistence-api.ts';
import type {World} from '../../sim/sim-api.ts';
import type {GameApp} from '../game-app.ts';
import {openContestants, startShow} from './contestant-flow.ts';
import {ContestantLink} from './contestant-link.ts';

const ann: SavedContestant = {name: 'Ann', money: 0, earned: 0, runs: 0, perks: [], equipped: [], cards: [],
  chosen: [], build: {levels: {}, tiers: {}, sliders: {}, solo: {}, guns: ['blaster']}};
const roster = (selected: ContestantRoster['selected'] = 0): ContestantRoster =>
  ({slots: [ann, null, null], selected, veteran: {sliders: {}, equipped: [], chosen: []}});
const world = (seed: number, score: number, win = false, usedContinues = 0, kind = 'route') =>
  ({seed, config: {kind, records: kind === 'route'}, team: {score, win, usedContinues, deathTotal: 0}}) as World;
const setup = (r = roster()): {store: Store; link: ContestantLink} => {
  const store = createStore(memoryStorage(), memoryStorage());
  store.save(contestantsKey, r);
  return {store, link: new ContestantLink(store)};
};
const saved = (store: Store) => store.load(contestantsKey).slots[0];

describe('banking a route show', () => {
  it('banks the winnings once per show; a continue banks only the rest, and the Prize Box opens once', () => {
    const {store, link} = setup();
    expect(link.runEnded(world(7, 1000))).toEqual({earned: 1000, balance: 1000, prizes: [], veteran: false});
    expect(saved(store)).toMatchObject({money: 1000, earned: 1000, runs: 1});
    const won = link.runEnded(world(7, 3000, true, 1), () => 0);
    expect(won).toMatchObject({earned: 2000, balance: 3000, prizes: ['PERK · I AM SAMUS']});
    expect(saved(store)).toMatchObject({money: 3000, runs: 1, perks: ['samus']});
    expect(link.runEnded(world(7, 3000, true, 1))).toMatchObject({earned: 0, prizes: []});
    const next = link.runEnded(world(8, 500, true), () => 0.99);
    expect(next?.prizes).toHaveLength(2);                   // an S-rank show: two boxes
    expect(saved(store)).toMatchObject({money: 3500, runs: 2});
  });

  it('banks nothing outside the route, for the Veteran, or with nobody selected', () => {
    const {store, link} = setup();
    expect(link.runEnded(world(1, 900, true, 0, 'practice'))).toBeNull();
    expect(saved(store)?.money).toBe(0);
    const vet = setup(roster('veteran'));
    expect(vet.link.runEnded(world(1, 900, true))).toEqual({earned: 0, balance: 0, prizes: [], veteran: true});
    expect(vet.store.load(contestantsKey)).toEqual(roster('veteran'));
    expect(setup(roster(null)).link.runEnded(world(1, 900, true))).toBeNull();
  });
});

describe('banking a same-screen show', () => {
  it('banks each seated contestant by its slot, once per show, and leaves this tab\'s selection as it was', () => {
    const {store, link} = setup({...roster(), slots: [ann, {...ann, name: 'Bo', money: 50}, null]});
    expect(link.runEnded(world(4, 800), () => 0, 1)).toMatchObject({earned: 800, balance: 850});
    expect(link.runEnded(world(4, 800), () => 0, 0)).toMatchObject({earned: 800, balance: 800});
    expect(link.runEnded(world(4, 800), () => 0, 1)).toMatchObject({earned: 0, balance: 850}); // already banked
    const saved = store.load(contestantsKey);
    expect(saved.slots.map(c => c?.money)).toEqual([800, 850, undefined]);
    expect([saved.selected, link.roster().selected]).toEqual([0, 0]);
  });
});

describe('the roster in this tab', () => {
  it('keeps this tab\'s selection when another tab saves another one, and says when it changes', () => {
    const {store, link} = setup();
    let changes = 0;
    link.onChange(() => { changes++; });
    store.save(contestantsKey, {...roster(), slots: [ann, {...ann, name: 'Bo'}, null], selected: 1});
    expect(link.roster().selected).toBe(0);
    expect(link.local()?.player.name).toBe('Ann');
    link.save({...link.roster(), selected: 1});
    expect([link.local()?.player.name, changes, link.lastName()]).toEqual(['Bo', 1, 'Bo']);
    link.runEnded(world(3, 100));
    expect(changes).toBe(2);
    store.save(contestantsKey, {...roster(), slots: [ann, null, null]});   // Bo deleted elsewhere
    expect(link.roster().selected).toBeNull();
  });
});

describe('into a show', () => {
  const fakeApp = (link: ContestantLink) => {
    const log: string[] = [];
    const app = {contestants: link, setMode: (m: string) => log.push(`mode ${m}`),
      ui: {close: () => log.push('close'), open: (id: string) => log.push(`open ${id}`)},
      startRun: (c: {players: {name: string}[]; cards: string[]}) => log.push(`run ${c.players[0]?.name} ${c.cards}`)};
    return {app: app as unknown as GameApp, log};
  };

  it('opens the choice (and the hub when someone is selected), and starts the route as the contestant', () => {
    const {app, log} = fakeApp(setup().link);
    openContestants(app, true);
    startShow(app);
    expect(log).toEqual(['close', 'mode contestants', 'open contestants', 'open hub', 'run Ann ']);
    const none = fakeApp(setup(roster(null)).link);
    startShow(none.app);
    expect(none.log).toEqual(['close', 'mode contestants', 'open contestants']);
  });
});
