import {describe, expect, it} from 'vitest';
import {
  bestScoreKey, cameraChoiceKey, cleanPlayerName, contestantsKey, createStore, forgetRetiredKeys,
  devPresetsKey, memoryStorage, playerNameKey, recordsFileKey, roomLibraryKey, settingsKey,
  type SaveKey,
} from './persistence-api.ts';

const UUID = '5b0c6f1e-2a44-4c1b-9d3e-7f2a1c0b9e88';
const read = <T>(key: SaveKey<T>, data: unknown) => key.read(data, key.version);
const roundTrip = <T>(key: SaveKey<T>, value: T) => {
  const local = memoryStorage(), session = memoryStorage();
  expect(createStore(local, session).save(key, value)).toBe(true);
  return createStore(local, session).load(key);
};

describe('saved keys', () => {
  it('every key has its own name and a size limit', () => {
    const keys = [settingsKey(false), bestScoreKey, playerNameKey, recordsFileKey, devPresetsKey, cameraChoiceKey,
      roomLibraryKey, contestantsKey];
    expect(new Set(keys.map(k => k.name)).size).toBe(keys.length);
    for (const k of keys) expect(k.maxBytes).toBeGreaterThan(0);
    expect(keys.filter(k => k.session).map(k => k.name)).toEqual([]);
  });

  it('removes the retired keys (online account, sign-in note, co-op seats) and nothing else', () => {
    const local = memoryStorage({'bmbp2-account': '{"v":1,"data":{}}', 'other-game': 'keep', 'bmbp2-best': '9'});
    const session = memoryStorage({'bmbp2-signin': 'x', 'bmbp2-coop-session': '{"v":1,"data":{"tokens":{}}}'});
    expect(forgetRetiredKeys(createStore(local, session))).toBe(3);
    expect([local.getItem('bmbp2-account'), session.getItem('bmbp2-signin'), session.getItem('bmbp2-coop-session')])
      .toEqual([null, null, null]);
    expect([local.getItem('other-game'), local.getItem('bmbp2-best')]).toEqual(['keep', '9']);
    expect(forgetRetiredKeys(createStore(local, session))).toBe(0);
  });

  it('settings saved before version 2 (when the host had a voice) show the host\'s lines as captions', () => {
    const local = memoryStorage({'bmbp2-settings': JSON.stringify({v: 1, data: {captions: false, volume: 0.5}})});
    expect(createStore(local, memoryStorage()).load(settingsKey(false))).toMatchObject({captions: true, volume: 0.5});
    const now = memoryStorage({'bmbp2-settings': JSON.stringify({v: 2, data: {captions: false}})});
    expect(createStore(now, memoryStorage()).load(settingsKey(false)).captions).toBe(false);   // a choice since stays
  });

  it('settings: each field is checked on its own', () => {
    const s = read(settingsKey(true), {volume: 7, muted: 'yes', crt: false, captions: true});
    expect(s).toMatchObject({volume: 1, muted: false, crt: false, captions: true, effects: false, glow: true});
    expect(read(settingsKey(false), [])).toBeUndefined();
    expect(roundTrip(settingsKey(false), {...settingsKey(false).defaults(), musicVolume: 0.2}).musicVolume).toBe(0.2);
  });

  it('settings: the controller\'s switches start on, and odd values fall back to their defaults', () => {
    expect(settingsKey(false).defaults()).toMatchObject({vibration: true, vibrationStrength: 1, lightBar: true,
      triggerEffects: true, triggerStrength: 1, touchpadGestures: true, buttonPrompts: 'auto'});
    const s = read(settingsKey(false), {vibration: false, vibrationStrength: 3, triggerStrength: 0.4,
      buttonPrompts: 'nintendo', lightBar: 'off'});
    expect(s).toMatchObject({vibration: false, vibrationStrength: 1, triggerStrength: 0.4, buttonPrompts: 'auto',
      lightBar: true});
    expect(read(settingsKey(false), {buttonPrompts: 'playstation'})?.buttonPrompts).toBe('playstation');
  });

  it('best score: whole, never negative', () => {
    expect(read(bestScoreKey, 1234.9)).toBe(1234);
    expect(read(bestScoreKey, -5)).toBe(0);
    expect(read(bestScoreKey, 'high')).toBeUndefined();
  });

  it('player name: cleaned like the legacy co-op name', () => {
    expect(cleanPlayerName('  <b>Ann\u0007ie</b>  ')).toBe('bAnnie/b');
    expect(cleanPlayerName('   ')).toBe('Contestant');
    expect(cleanPlayerName('A'.repeat(30))).toHaveLength(16);
    expect(read(playerNameKey, 42)).toBeUndefined();
  });

  it('camera: unknown views count as not chosen', () => {
    expect(read(cameraChoiceKey, {portrait: 'near', landscape: 'wide'})).toEqual({portrait: 'near', landscape: null});
    expect(read(cameraChoiceKey, 'all')).toBeUndefined();
  });

  it('dev presets: limits on presets, names and values', () => {
    const presets = Object.fromEntries(Array.from({length: 25}, (_, i) => [`p${i}`, {a: i}]));
    const got = read(devPresetsKey, {values: {a: 1, b: true, c: 'x', d: {}, e: Infinity}, presets});
    expect(got?.values).toEqual({a: 1, b: true, c: 'x'});
    expect(Object.keys(got?.presets ?? {})).toHaveLength(20);
  });

  it('room library: rooms kept as saved, at most 50', () => {
    const lib = {rooms: [{version: 2, room: {id: 'r1', waves: [{at: 0}]}}, {version: 3, room: 'odd but kept'}]};
    expect(read(roomLibraryKey, lib)).toEqual(lib);
    expect(read(roomLibraryKey, {rooms: Array(51).fill({version: 2, room: {}})})).toBeUndefined();
    expect(read(roomLibraryKey, {rooms: [{version: 0, room: {}}]})).toBeUndefined();
  });

  it('contestants: three slots, each field cleaned on its own, unknown keys dropped', () => {
    const ann = {name: ' <Ann> ', money: 1500.7, earned: -4, runs: 2, extra: 'dropped',
      build: {levels: {health: 3, prize: 99, 'bad key': 1}, tiers: {vitality: 1}, sliders: {vitality: -1.4},
        solo: {perkSlots: 2}, guns: ['blaster', 'blaster', 'BAD', 7]},
      perks: ['samus', 'weaponHog', 'samus', '<b>'], equipped: ['weaponHog'], cards: ['toughCrowd', '<b>'],
      chosen: ['toughCrowd']};
    const r = read(contestantsKey, {slots: [ann, 'odd', null, ann], selected: 0, veteran: {sliders: {fortune: 2}}});
    expect(r?.slots).toHaveLength(3);
    expect(r?.slots[0]).toEqual({name: 'Ann', money: 1500, earned: 0, runs: 2,
      build: {levels: {health: 3, prize: 9}, tiers: {vitality: 1}, sliders: {vitality: -1}, solo: {perkSlots: 2},
        guns: ['blaster']}, perks: ['samus', 'weaponHog'], equipped: ['weaponHog'], cards: ['toughCrowd'],
      chosen: ['toughCrowd']});
    expect(r?.slots.slice(1)).toEqual([null, null]);
    expect(r?.selected).toBe(0);
    expect(r?.veteran).toEqual({sliders: {fortune: 2}, equipped: [], chosen: []});
    expect(read(contestantsKey, {slots: [null, null, null], selected: 1})?.selected).toBeNull();
    expect(read(contestantsKey, {slots: [], selected: 'veteran'})?.selected).toBe('veteran');
    expect(read(contestantsKey, {slots: 'none'})).toBeUndefined();
    expect(read(contestantsKey, [])).toBeUndefined();
  });

  it('contestants from version 1: lettered perks become the perks they grew into, the other three are refunded', () => {
    const old = {slots: [{name: 'Bo', money: 1000, perks: [...'ABCDEFGH'], equipped: ['H', 'B']}], selected: 0,
      veteran: {equipped: ['A', 'G']}};
    const r = contestantsKey.read(old, 1);
    expect(r?.slots[0]).toMatchObject({money: 1000 + 30000 + 30000 + 60000,
      perks: ['deepPockets', 'weaponHog', 'ripleys', 'particular', 'samus'], equipped: ['samus']});
    expect(r?.veteran.equipped).toEqual(['deepPockets']);
    expect(contestantsKey.read(old, 2)?.slots[0]).toMatchObject({money: 1000, perks: [...'ABCDEFGH']});
  });

  it('contestants: a full roster fits the size limit and survives a save and load', () => {
    const letters = 'abcdefghijklmnopqrstuvwxyzABCDEF';
    const many = <T>(n: number, f: (c: string) => T): T[] => [...letters.slice(0, n)].map(f);
    const full = {name: 'X'.repeat(16), money: 9e12, earned: 9e12, runs: 1e9,
      build: {levels: Object.fromEntries(many(16, c => [`stat${c}`, 3])), tiers: {vitality: 3},
        sliders: {vitality: -3}, solo: {discount: 7}, guns: ['blaster', 'shotgun', 'smg', 'rifle']},
      perks: many(32, c => `perkNamedAtLength${c}`), equipped: many(5, c => `perkNamedAtLength${c}`),
      cards: many(32, c => `card${c}`), chosen: ['cardA']};
    const roster = read(contestantsKey, {slots: [full, full, full], selected: 2, veteran: {}});
    expect(roster).toBeDefined();
    expect(roundTrip(contestantsKey, roster!)).toEqual(roster);
    expect(read(contestantsKey, contestantsKey.defaults())).toEqual(contestantsKey.defaults());
  });


  it('records file: bad rows are kept aside and written back, numbers are cleaned', () => {
    const file = read(recordsFileKey, {rows: {
      [UUID]: {owner: 'guest', local: true, progress: {stats: {kills: 12.7, deaths: -3, 'bad key': 4}}},
      broken: {owner: 'guest'},
    }, teams: {[UUID]: {owner: 'guest', score: 900, seats: 9, won: true, seq: 4, ack: ''}}});
    expect(file?.rows[UUID]).toEqual({owner: 'guest', local: true,
      progress: {stats: {kills: 12}, prizes: {}, rooms: {}, secrets: {}, achievements: {}}});
    expect(file?.kept).toEqual({broken: {owner: 'guest'}});
    expect(file?.teams[UUID]?.seats).toBe(4);
    expect(file?.seq).toBe(4);
    expect(read(recordsFileKey, {teams: {}})).toBeUndefined();
  });

  it('records file: run baselines are kept per run and player slot; odd kept ids survive', () => {
    const run = {owner: 'guest', device: UUID, last: {stats: {kills: 3}}, lifeStart: 0, lifeDeaths: 0, seq: 2};
    const file = read(recordsFileKey, {rows: {constructor: {owner: 'nobody'}}, kept: {toString: {owner: 'x'}},
      runs: {[`${UUID}:1`]: run, [`${UUID}:0`]: run, [UUID]: run, [`${UUID}:x`]: run}});
    expect(Object.keys(file?.runs ?? {}).sort()).toEqual([`${UUID}:0`, `${UUID}:1`]);
    expect(file?.kept).toEqual({constructor: {owner: 'nobody'}, toString: {owner: 'x'}});
  });
});
