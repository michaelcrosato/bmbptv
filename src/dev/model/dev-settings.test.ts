import {describe, expect, it} from 'vitest';
import {createStore, devPresetsKey, memoryStorage} from '../../persistence/persistence-api.ts';
import {defineTuning, type TuningDecl} from '../../tuning/tuning-api.ts';
import {buildDevSchema, fieldCount, roomTabName, searchDev} from './dev-schema.ts';
import {DevSettings, MAX_IMPORT_BYTES} from './dev-settings.ts';

const DECLS: readonly TuningDecl[] = defineTuning('player', {
  speed: {type: 'num', def: 205, min: 20, max: 650, step: 5, unit: 'units/s', label: 'Movement speed', tab: 'player',
    group: 'Player settings'},
  god: {type: 'check', def: false, label: 'Invulnerable player', tab: 'quick', group: 'Test controls'},
  drop: {type: 'num', def: 0.015, min: 0, max: 1, step: 0.005, label: 'Drop chance', tab: 'player',
    group: 'Player settings', help: 'Chance per defeated enemy.'},
  mode: {type: 'select', def: 'a', options: {a: 'A', b: 'B'}, label: 'Mode', tab: 'zany', group: 'Odd'},
}).decls;

describe('Dev Mode values', () => {
  it('keep only changed values, checked against their declarations', () => {
    const v = new DevSettings(DECLS, createStore(memoryStorage(), null));
    expect(v.set('player.speed', 333)).toBeNull();
    expect(v.get('player.speed')).toBe(335);            // snapped to the 5-unit step
    expect(v.set('player.speed', 9999)).toBeNull();
    expect(v.get('player.speed')).toBe(650);            // clamped
    expect(v.set('player.drop', 0.0153)).toBeNull();
    expect(v.get('player.drop')).toBe(0.015);
    expect(v.isChanged('player.drop')).toBe(false);     // back at its default: not stored
    expect(v.set('player.god', 'yes')).toBe('Use true or false for Invulnerable player.');
    expect(v.set('player.mode', 'z')).toBe('Invalid option for Mode.');
    expect(v.set('player.speed', Number.NaN)).toBe('Enter a finite number for Movement speed.');
    expect(v.changed()).toEqual({'player.speed': 650});
    expect(v.changedCount()).toBe(1);
  });

  it('persist values and presets, and read them back', () => {
    const storage = memoryStorage();
    const a = new DevSettings(DECLS, createStore(storage, null));
    a.set('player.god', true);
    expect(a.savePreset('  God mode  ')).toBe('saved');
    expect(a.savePreset('__proto__')).toBe('name');     // storage refuses this name, so the panel does too
    a.set('player.god', false);
    const b = new DevSettings(DECLS, createStore(storage, null));
    expect(b.presetNames()).toEqual(['God mode']);
    expect(b.loadPreset('God mode')).toBe(true);
    expect(b.get('player.god')).toBe(true);
    expect(b.chosenPreset).toBe('God mode');            // the list keeps it selected
    expect(b.deletePreset('God mode')).toBe(true);
    expect(b.chosenPreset).toBe('');
    expect(b.presetNames()).toEqual([]);
    expect(b.savePreset('   ')).toBe('name');
    for (let i = 0; i < 20; i++) b.savePreset(`p${i}`);
    expect(b.savePreset('one too many')).toBe('limit');
  });

  it('keep unreadable saved data untouched', () => {
    const storage = memoryStorage({[devPresetsKey.name]: '{"v":1,"data":{"values":[1,2]}}'});
    const v = new DevSettings(DECLS, createStore(storage, null));
    expect(v.storage).toBe('bad');
    v.set('player.god', true);
    expect(storage.getItem(devPresetsKey.name)).toBe('{"v":1,"data":{"values":[1,2]}}');
    expect(new DevSettings(DECLS, createStore(null, null)).storage).toBe('off');   // no storage is not "unreadable"
  });

  it('export and import settings files, refusing bad ones', () => {
    const v = new DevSettings(DECLS, createStore(memoryStorage(), null));
    v.set('player.speed', 300);
    const text = v.exportText();
    v.reset(['player.speed']);
    expect(v.importText(text)).toEqual({ignored: 0});
    expect(v.get('player.speed')).toBe(300);
    const legacy = JSON.stringify({version: 1, kind: 'bmbp-dev-settings', values: {'player.speed': 205,
      'player.god': true, 'gone.key': 4}});
    expect(v.importText(legacy)).toEqual({ignored: 1});
    expect(v.changed()).toEqual({'player.god': true});
    expect(() => v.importText('{"version":3,"kind":"bmbp-dev-settings","values":{}}')).toThrow('kind');
    expect(() => v.importText(JSON.stringify({version: 2, kind: 'bmbp-dev-settings',
      values: {'player.god': 1}}))).toThrow('Use true or false');
    expect(v.changed()).toEqual({'player.god': true}); // a refused file changes nothing
    expect(() => v.importText(' '.repeat(MAX_IMPORT_BYTES + 1))).toThrow('too large');
  });

  it('read legacy files leniently: values the new list no longer accepts are skipped and counted', () => {
    const v = new DevSettings(DECLS, createStore(memoryStorage(), null));
    const legacy = JSON.stringify({version: 1, kind: 'bmbp-dev-settings', values: {'player.mode': 'halo',
      'player.speed': 300, 'player.god': 'yes', 'inspect.key': 'F6'}});
    expect(v.importText(legacy)).toEqual({ignored: 3});
    expect(v.changed()).toEqual({'player.speed': 300});
  });
});

describe('the Dev Mode panel model', () => {
  it('builds tabs and groups from declarations and finds settings', () => {
    const own = defineTuning('test', {lives: {type: 'num', def: 3, min: 1, max: 99, step: 1, label: 'Starting lives',
      tab: 'quick', group: 'Start a test'}}).decls;
    const tabs = buildDevSchema(own, [...DECLS, ...own]);
    expect(tabs[0]?.id).toBe('quick');
    expect(tabs[0]?.groups.map(g => g.title)).toEqual(['Start a test', 'Test controls']);
    expect(tabs.at(-1)?.id).toBe('presets');
    expect(tabs.at(-2)?.label).toBe('Zany');           // an unknown tab follows the known ones
    expect(fieldCount(tabs)).toBe(5);                  // the repeated key is listed once
    expect(searchDev(tabs, 'enemy chance').map(r => r.field.key)).toEqual(['player.drop']);
    expect(searchDev(tabs, 'PLAYER').length).toBe(4);
    expect(searchDev(tabs, '  ')).toEqual([]);
  });

  it('orders the Quick Test groups, names short groups and names room tabs', () => {
    const decls = defineTuning('x', {
      pace: {type: 'num', def: 1, min: 0, max: 2, step: 1, label: 'Pace', tab: 'quick', group: 'show'},
      god: {type: 'check', def: false, label: 'God', tab: 'quick', group: 'Test controls'},
      life: {type: 'num', def: 3, min: 1, max: 9, step: 1, label: 'Lives', tab: 'quick', group: 'Start a test'},
      bell: {type: 'check', def: false, label: 'Bell', tab: 'hotel', group: 'Lobby'},
    }).decls;
    const tabs = buildDevSchema([], decls, {hotel: 'HAUNTED HOTEL'});
    expect(tabs[0]?.groups.map(g => g.title)).toEqual(['Start a test', 'Test controls', 'Show pacing']);
    expect(tabs.find(t => t.id === 'hotel')?.label).toBe('HAUNTED HOTEL');
    expect(['PAINT THE TOWN', 'HIGH NOON', "WINNER'S LOUNGE"].map(roomTabName))
      .toEqual(['Paint the Town', 'High Noon', "Winner's Lounge"]);
    expect(searchDev(tabs, 'pacing').map(r => r.field.key)).toEqual(['x.pace']);
  });
});
