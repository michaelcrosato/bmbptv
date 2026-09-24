import {describe, expect, it} from 'vitest';
import {
  bestScoreKey, cameraChoiceKey, cleanPlayerName, cloudSessionKey, coopSessionKey, createStore, devPresetsKey,
  memoryStorage, playerNameKey, recordsFileKey, roomLibraryKey, settingsKey, signInNoteKey, type SaveKey,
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
      roomLibraryKey, cloudSessionKey, coopSessionKey, signInNoteKey];
    expect(new Set(keys.map(k => k.name)).size).toBe(keys.length);
    for (const k of keys) expect(k.maxBytes).toBeGreaterThan(0);
    expect(keys.filter(k => k.session).map(k => k.name)).toEqual(['bmbp2-coop-session', 'bmbp2-signin']);
  });

  it('settings: each field is checked on its own', () => {
    const s = read(settingsKey(true), {volume: 7, muted: 'yes', crt: false, captions: true});
    expect(s).toMatchObject({volume: 1, muted: false, crt: false, captions: true, effects: false, glow: true});
    expect(read(settingsKey(false), [])).toBeUndefined();
    expect(roundTrip(settingsKey(false), {...settingsKey(false).defaults(), musicVolume: 0.2}).musicVolume).toBe(0.2);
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

  it('per-tab keys: co-op seat tokens and the sign-in note', () => {
    expect(read(coopSessionKey, {tokens: {ABCD2345: 'X'.repeat(24), 'bad code': 'X'.repeat(24)}}))
      .toEqual({tokens: {ABCD2345: 'X'.repeat(24)}});
    expect(read(signInNoteKey, {verifier: 'v'.repeat(43), openRecords: true})).toEqual({verifier: 'v'.repeat(43),
      openRecords: true});
    expect(read(signInNoteKey, {verifier: 'short'})).toBeUndefined();
    expect(read(signInNoteKey, null)).toBeNull();
  });

  it('cloud session: tokens and a valid account id', () => {
    const s = {access: 'a.b.c', refresh: 'r', expiresAt: 1790000000, user: UUID};
    expect(read(cloudSessionKey, s)).toEqual(s);
    expect(read(cloudSessionKey, {...s, user: 'nobody'})).toBeUndefined();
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
