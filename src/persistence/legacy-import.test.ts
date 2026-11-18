import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {
  bestScoreKey, cameraChoiceKey, createStore, devPresetsKey, importLegacySaves, memoryStorage, playerNameKey,
  recordsFileKey, roomLibraryKey, settingsKey,
} from './persistence-api.ts';

const sample = (file: string) => readFileSync(new URL(`./fixtures/${file}`, import.meta.url), 'utf8');
const LEGACY = {
  'bmbp-tv-v1': sample('legacy-tv-v1.json'), 'bmbp5-name': sample('legacy-name.txt'),
  'bmbp-records-v1': sample('legacy-records-v1.json'), 'bmbp-dev-tools-v1': sample('legacy-dev-tools-v1.json'),
  'bmbp-camera-v1': sample('legacy-camera-v1.json'), 'bmbp-room-editor-v1': sample('legacy-room-editor-v1.json'),
};
let ids = 0;
const opts = {reducedMotion: false, uuid: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`};
const USER = '5b0c6f1e-2a44-4c1b-9d3e-7f2a1c0b9e88';

function importFrom(saved: Record<string, string>) {
  const local = memoryStorage(saved), store = createStore(local, memoryStorage());
  const report = importLegacySaves(store, opts);
  return {local, store, report, fresh: createStore(local, memoryStorage())};
}

describe('legacy import', () => {
  it('reads all six legacy keys into the new keys and leaves them untouched', () => {
    const {local, report, fresh} = importFrom(LEGACY);
    expect(report.problems).toEqual([]);
    expect(report.imported).toHaveLength(7);
    for (const [name, text] of Object.entries(LEGACY)) expect(local.getItem(name)).toBe(text);
    expect(fresh.load(settingsKey(false))).toMatchObject({muted: false, crt: false, effects: false, glow: false,
      volume: 0.4, musicVolume: 0.3, effectsVolume: 1, captions: true, touchAuto: false, showHud: true,
      autoFullscreen: false, best: 184250});   // no announcer now: the host's lines show as captions
    expect(fresh.load(bestScoreKey)).toBe(184250);
    expect(fresh.load(playerNameKey)).toBe('Dr. Zap of the Y');
    expect(fresh.load(cameraChoiceKey)).toEqual({portrait: 'all', landscape: 'near'});
  });

  it('records: rows, owners and team shows come across; bad rows are kept aside', () => {
    const records = importFrom(LEGACY).fresh.load(recordsFileKey);
    expect(Object.keys(records.rows)).toHaveLength(2);
    const guest = records.rows['0f8c2d3e-1a2b-4c5d-8e9f-0a1b2c3d4e5f'];
    expect(guest?.owner).toBe('guest');
    expect(guest?.local).toBe(false); // legacy rows may come from other devices: never reused
    expect(guest?.progress.stats).toMatchObject({runs: 12, kills: 1450, bestSolo: 184250, longestLifeMs: 190500});
    expect(guest?.progress.prizes).toEqual({toaster: 11, tv: 2, fridge: 1, couch: 1});
    expect(Object.keys(records.kept).sort()).toEqual(['11111111-2222-4333-8444-555555555555', 'not-a-uuid']);
    // Team shows get the one signed-in owner the legacy rows name; seats clamp to 2..4; empty scores drop.
    expect(Object.values(records.teams).map(t => [t.owner, t.score, t.seats, t.won])).toEqual([
      [USER, 402000, 3, true], [USER, 125500, 4, false]]);
  });

  it('dev presets and the room library keep what the legacy game kept', () => {
    const {fresh} = importFrom(LEGACY);
    const dev = fresh.load(devPresetsKey);
    expect(dev.values).toMatchObject({'player.speed': 245, 'test.weapon': 'rocket', 'inspect.damageNumbers': false});
    expect(Object.keys(dev.presets)).toEqual(['Fast rockets']);
    const lib = fresh.load(roomLibraryKey);
    expect(lib.rooms.map(r => r.version)).toEqual([2, 2]);
    expect((lib.rooms[0]?.room as {name: string}).name).toBe('PIT OF DOOM');
    expect(lib.rooms[1]?.room).toEqual({id: 'unloadable', weird: true});
    const old = importFrom({'bmbp-room-editor-v1': sample('legacy-room-editor-v1-old.json')}).fresh;
    expect(old.load(roomLibraryKey).rooms[0]?.version).toBe(1);
  });

  it('runs once: a second start changes nothing, and new keys are never overwritten', () => {
    const {local, store} = importFrom(LEGACY);
    store.save(bestScoreKey, 999999);
    const before = JSON.stringify(Object.fromEntries(Object.keys(LEGACY).map(k => [k, local.getItem(k)])));
    local.removeItem('bmbp2-camera'); // a key the player later reset stays reset
    const again = importLegacySaves(createStore(local, memoryStorage()), opts);
    expect(again.imported).toEqual([]);
    expect(createStore(local, null).load(bestScoreKey)).toBe(999999);
    expect(local.getItem('bmbp2-camera')).toBeNull();
    expect(JSON.stringify(Object.fromEntries(Object.keys(LEGACY).map(k => [k, local.getItem(k)])))).toBe(before);
  });

  it('corrupted legacy keys are reported, left alone, and retried next time', () => {
    const broken = {
      'bmbp-tv-v1': sample('legacy-tv-v1-corrupt.txt'), 'bmbp-records-v1': sample('legacy-records-v1-corrupt.txt'),
      'bmbp-dev-tools-v1': sample('legacy-dev-tools-v1-corrupt.txt'),
      'bmbp-camera-v1': sample('legacy-camera-v1-corrupt.txt'),
      'bmbp-room-editor-v1': sample('legacy-room-editor-v1-corrupt.txt'),
    };
    const {local, report} = importFrom(broken);
    expect(report.problems.sort()).toEqual(Object.keys(broken).sort());
    for (const [name, text] of Object.entries(broken)) expect(local.getItem(name)).toBe(text);
    expect(local.getItem('bmbp2-settings')).toBeNull();
    expect(local.getItem('bmbp2-records')).toBeNull();
    // The legacy game repairs its settings; the next start imports them.
    local.setItem('bmbp-tv-v1', LEGACY['bmbp-tv-v1']);
    expect(importLegacySaves(createStore(local, null), opts).imported).toContain('bmbp2-settings');
  });

  it('odd but readable legacy values follow the legacy reading rules', () => {
    const {fresh, report} = importFrom({'bmbp-tv-v1': sample('legacy-tv-v1-partial.json'),
      'bmbp-camera-v1': sample('legacy-camera-v1-odd.json'), 'bmbp-room-editor-v1': 'null'});
    expect(report.problems).toEqual([]);
    expect(fresh.load(roomLibraryKey)).toEqual({rooms: []}); // the legacy editor read null as an empty library
    expect(fresh.load(settingsKey(false))).toMatchObject({best: 0, muted: false, crt: true, effects: true,
      volume: 1, musicVolume: 0.55, captions: true, touchAuto: true, glow: true});
    expect(fresh.load(cameraChoiceKey)).toEqual({portrait: null, landscape: null});
  });

  it('a records file from a newer legacy version, or too many rooms, is not imported', () => {
    const {report, local} = importFrom({'bmbp-records-v1': sample('legacy-records-v1-future.json'),
      'bmbp-room-editor-v1': sample('legacy-room-editor-v1-toomany.json')});
    expect(report.problems.sort()).toEqual(['bmbp-records-v1', 'bmbp-room-editor-v1']);
    expect(local.getItem('bmbp2-records')).toBeNull();
  });

  it('legacy settings that are JSON but not an object read as all defaults, as the legacy game read them', () => {
    const {fresh, report} = importFrom({'bmbp-tv-v1': '[1,2]'});
    expect(report.problems).toEqual([]);
    expect(fresh.load(settingsKey(false))).toMatchObject({best: 0, effects: true, volume: 0.65, crt: true});
    expect(fresh.load(bestScoreKey)).toBe(0);
  });

  it('a legacy best score with no records becomes the first best solo show', () => {
    const records = importFrom({'bmbp-tv-v1': LEGACY['bmbp-tv-v1']}).fresh.load(recordsFileKey);
    const rows = Object.values(records.rows);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({owner: 'guest', local: true, progress: {stats: {bestSolo: 184250}}});
  });

  it('a player with no legacy saves gets nothing written but the marker', () => {
    const {local, report} = importFrom({});
    expect(report).toEqual({imported: [], problems: []});
    expect(local.length).toBe(1);
    expect(local.getItem('bmbp2-imported')).toContain('bmbp2-records');
  });
});
