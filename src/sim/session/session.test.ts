import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {buildTuningTable, type TuningDecl} from '../../tuning/tuning-api.ts';
import {checkSession, devMarkRanges, devRunConfig, editorConfig, makeDevRun, makeRoomRegistry, newRunWorld,
  packLoadout, replaySession, routeConfig, runPlayer, SessionRecorder, SIM_TUNING, step, unpackLoadout, type Command,
  type DevLoadout, type RunConfig, type Session} from '../sim-api.ts';

const rooms = makeRoomRegistry([]);
const decls: readonly TuningDecl[] = SIM_TUNING;
const loadout: DevLoadout = {weapon: 'spread', health: 5, shield: 3, stored: null, third: null, level: 1,
  perk: 'deepPockets', skipIntro: true};
const input = (i: number): InputFrame => i % 50 < 20 ? NEUTRAL_INPUT : {...NEUTRAL_INPUT, mx: (i % 90) - 45,
  my: ((i * 7) % 90) - 45, aim: (i * 37) % 4096, fire: i % 3 !== 0};

// Play a run while recording it; commands[i] go with step i. makeTestAt turns the run into a test before that step.
function record(config: RunConfig, steps: number, commands: Record<number, Command[]> = {}, makeTestAt = -1,
  overrides: Record<string, unknown> = {}): Session {
  const tuning = buildTuningTable(decls, overrides);
  const w = newRunWorld(config, 99), ctx = {tuning, rooms};
  const rec = new SessionRecorder({build: 'test', seed: 99, config, tuning});
  for (let i = 0; i < steps; i++) {
    if (i === makeTestAt && makeDevRun(w)) rec.markTest();
    const frames = [input(i)], cmds = commands[i] ?? [];
    step(w, frames, cmds, ctx);
    rec.record(frames, cmds, w);
  }
  return rec.session();
}

const devConfig = () => devRunConfig({room: 'money', entry: 2, tour: false, loadout});

describe('sessions', () => {
  it('replay a Dev Mode test with tuning changes and dev actions exactly', () => {
    const session = record(devConfig(), 900, {
      0: [{c: 'dev', action: 'loadout', arg: packLoadout(loadout)}],
      200: [{c: 'tune', key: 'player.speed', value: '320'}, {c: 'dev', action: 'spawn', arg: 'runner:4:-1'}],
      400: [{c: 'dev', action: 'clearEnemies', arg: ''}, {c: 'dev', action: 'heal', arg: packLoadout(loadout)}],
    });
    expect(session.count).toBe(900);
    expect(session.prints.length).toBe(15);
    expect(session.steps.length).toBeLessThan(900); // idle stretches are stored once with a count
    const report = replaySession(session, decls, rooms);
    expect(report).toMatchObject({ok: true, steps: 900, checked: 15, mismatch: null});
  });

  it('survive a JSON round trip and the import check', () => {
    const session = record(devConfig(), 300);
    const checked = checkSession(JSON.parse(JSON.stringify(session)));
    expect(checked.ok).toBe(true);
    if (checked.ok) expect(replaySession(checked.session, decls, rooms).ok).toBe(true);
  });

  it('name the first fingerprint that differs', () => {
    const session = record(devConfig(), 600);
    // Change one recorded input frame (step 250) so the replay moves differently from there.
    let at = 0;
    for (const entry of session.steps) {
      if (at <= 250 && 250 < at + entry.n) { entry.n = 1; entry.f = ['127,127,0,1,0,0,0,0,0']; break; }
      at += entry.n;
    }
    const tampered = {...session, count: session.steps.reduce((n, e) => n + e.n, 0)};
    const report = replaySession(tampered, decls, rooms);
    expect(report.ok).toBe(false);
    expect(report.mismatch?.step).toBeGreaterThan(250);
    expect(report.mismatch?.lastGood).toBeLessThanOrEqual(250);
  });

  it('replay a run that became a test midway, with the same tuning', () => {
    const route = routeConfig([runPlayer('P1')]);
    const session = record(route, 400, {120: [{c: 'dev', action: 'spawn', arg: 'grunt:3:0'}]}, 120,
      {'player.speed': 250});
    expect(session.testFrom).toBe(120);
    expect(session.tuning.values).toEqual(decls.some(d => d.key === 'player.speed') ? {'player.speed': 250} : {});
    expect(replaySession(session, decls, rooms).ok).toBe(true);
  });

  it('load and replay a room test with as many starting enemies as the editor allows (200)', () => {
    // The config check once allowed 64 items per list, so such a room test's session could not be loaded.
    const initialEnemies = Array.from({length: 200}, (_, i) => ({type: 'grunt', x: 100 + (i % 20) * 38,
      y: 100 + Math.floor(i / 20) * 36, facing: 90}));
    const room = {id: 'editor-test', name: 'CROWD', mode: 'layout', cap: 200, initialEnemies};
    const checked = checkSession(JSON.parse(JSON.stringify(record(editorConfig(room, 'P1'), 120))));
    expect(checked.ok).toBe(true);
    if (checked.ok) expect(replaySession(checked.session, decls, rooms)).toMatchObject({ok: true, steps: 120});
  });

  it('start a replay with the tuning the run had, even from a Dev value typed as -0', () => {
    // The session carries its tuning as JSON, where -0 is 0; the run's own table must hold the same value.
    const d = decls.find(k => k.type === 'num' && k.min === 0 && k.def !== 0);
    if (!d) throw new Error('no such tuning key');
    const live = buildTuningTable(decls, {[d.key]: -0}).values[d.key];
    const recorded = buildTuningTable(decls, JSON.parse(JSON.stringify({[d.key]: live}))).values[d.key];
    expect(Object.is(live, recorded), d.key).toBe(true);
  });

  it('reject data that is not a session', () => {
    expect(checkSession({kind: 'bmbp-session'}).ok).toBe(false);
    expect(checkSession('nope').ok).toBe(false);
    const bad = {...record(devConfig(), 60)};
    bad.steps = [{n: 1, f: ['0,0,0,0,0,0,0,0,0'], c: [{c: 'hack'} as unknown as Command]}];
    expect(checkSession(JSON.parse(JSON.stringify(bad))).ok).toBe(false);
    bad.steps = [{n: 1, f: ['0,0,<b>,0,0,0,0,0,0']}];
    expect(checkSession(JSON.parse(JSON.stringify(bad))).ok).toBe(false);
  });
});

describe('Dev Mode runs', () => {
  it('pack and unpack a loadout within a command argument', () => {
    const text = packLoadout({...loadout, stored: 'rocket', third: 'laser', perk: 'ripleys', level: 3});
    expect(text.length).toBeLessThanOrEqual(80);
    expect(unpackLoadout(text)).toEqual({...loadout, stored: 'rocket', third: 'laser', perk: 'ripleys', level: 3});
    expect(unpackLoadout('bazooka,3')).toBeNull();
    expect(unpackLoadout('blaster,999,-5,x,y,9,Z,1')).toMatchObject({health: 99, shield: 0, stored: null, level: 4,
      perk: null});
  });

  it('turn only local solo runs into tests', () => {
    const solo = newRunWorld(routeConfig([runPlayer('P1', ['deepPockets'])]), 1);
    expect(makeDevRun(solo)).toBe(true);
    expect(solo.config).toMatchObject({kind: 'dev', records: false});
    expect(makeDevRun(newRunWorld(routeConfig([runPlayer('P1', ['deepPockets'])], true), 1))).toBe(false);
    expect(makeDevRun(newRunWorld(routeConfig([runPlayer('A'), runPlayer('B')]), 1))).toBe(false);
  });

  it('apply shared test actions only in Dev Mode runs', () => {
    const ctx = {tuning: buildTuningTable(decls), rooms};
    const route = newRunWorld(routeConfig([runPlayer('P1')]), 5);
    step(route, [NEUTRAL_INPUT], [{c: 'dev', action: 'spawn', arg: 'grunt:6:1'}], ctx);
    expect(route.enemies.filter(e => e.type === 'grunt' && e.x > 900).length).toBe(0);
    const dev = newRunWorld(devConfig(), 5);
    step(dev, [NEUTRAL_INPUT], [{c: 'dev', action: 'loadout', arg: packLoadout(loadout)}], ctx);
    expect(dev.players[0]).toMatchObject({hp: 5, weapon: 'spread'});
    expect(dev.players[0]?.shield).toBeGreaterThan(2.9); // the step then ran: timers count down
    step(dev, [NEUTRAL_INPUT], [{c: 'dev', action: 'spawn', arg: 'grunt:6:1'}], ctx);
    expect(dev.enemies.filter(e => e.type === 'grunt').length).toBeGreaterThanOrEqual(6);
    step(dev, [NEUTRAL_INPUT], [{c: 'dev', action: 'clearEnemies', arg: ''}], ctx);
    expect(dev.enemies.length).toBe(0);
  });

  it('measure the inspection ranges: Retribution\'s blast only while it works, the magnet always', () => {
    const tuning = buildTuningTable(decls, {'player.magnet': 2});
    const blast = newRunWorld(devRunConfig({room: 'money', entry: 2, tour: false,
      loadout: {...loadout, perk: 'retribution'}}), 1);
    expect(devMarkRanges(blast, tuning, rooms)).toEqual({blast: 187.5, magnet: 110});
    const wipe = newRunWorld(devConfig(), 1);
    expect(devMarkRanges(wipe, buildTuningTable(decls), rooms)).toEqual({blast: 0, magnet: 55});
  });

  it('jump, complete, unlock and tour through rooms as commands', () => {
    const ctx = {tuning: buildTuningTable(decls), rooms};
    const w = newRunWorld(devRunConfig({room: 'money', entry: 2, tour: true, loadout}), 8);
    const run = (action: string, arg = '') => step(w, [NEUTRAL_INPUT], [{c: 'dev', action, arg}], ctx);
    run('loadout', packLoadout(loadout));
    run('finishRoom');
    expect(w.circuit.records.money?.cleared).toBe(true);
    const notices = run('unlock').filter(e => e.k === 'notice');
    expect(notices).toEqual([]);
    expect(w.circuit.records.money?.secretUnlocked).toBe(true);
    const toured = run('tourNext');
    expect(w.circuit.current).toBe('fanclub');         // each secret room follows its parent
    expect(toured.filter(e => e.k === 'banner')).toEqual([]);   // introductions skipped in every room entered
    expect(w.broadcast.banner).toBeNull();
    expect(run('jump', 'garage').filter(e => e.k === 'banner')).toEqual([]);
    expect(w.circuit.current).toBe('garage');
    expect(w.circuit.records.motor).toMatchObject({cleared: true, gift: true, secretUnlocked: true});
    run('jump', 'nowhere');
    expect(w.circuit.current).toBe('garage');
    const refused = run('spawn', 'geoDiamond:3:0').filter(e => e.k === 'notice');
    expect(refused.length).toBe(1);                      // not an enemy of this room
  });
});


describe('sessions from before health points', () => {
  it('read an old config: lives become health, one perk becomes the list, no cards', () => {
    const old = {...newRunWorld(routeConfig([runPlayer('P1')]), 1).config} as Record<string, unknown>;
    delete old.health; delete old.cards;
    old.lives = 5;
    old.players = [{name: 'P1', perk: 'H'}, {name: 'P2', perk: 'bogus', build: {levels: {health: 9}}}];
    const got = checkSession({kind: 'bmbp-session', version: 1, build: 'old', gameplay: 1, seed: 1, config: old,
      tuning: {hash: 'x', values: {}}, testFrom: -1, count: 0, truncated: false, steps: [], prints: []});
    if (!got.ok) throw new Error(got.errors.join());
    expect(got.session.config).toMatchObject({health: 5, cards: []});
    expect(got.session.config.players.map(p => [p.name, p.perks, p.build?.levels.health ?? null]))
      .toEqual([['P1', ['samus'], null], ['P2', [], 3]]);
    expect(() => newRunWorld(got.session.config, 1)).not.toThrow();
  });

  it('read lettered perks from before the perk list as the perks they grew into (three have none)', () => {
    const old = {...newRunWorld(routeConfig([runPlayer('P1')]), 1).config} as Record<string, unknown>;
    old.players = [{name: 'P1', perks: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'A', 'sneaky', 'nope']}];
    const got = checkSession({kind: 'bmbp-session', version: 1, build: 'old', gameplay: 2, seed: 1, config: old,
      tuning: {hash: 'x', values: {}}, testFrom: -1, count: 0, truncated: false, steps: [], prints: []});
    if (!got.ok) throw new Error(got.errors.join());
    expect(got.session.config.players[0]?.perks).toEqual(['deepPockets', 'weaponHog', 'ripleys', 'particular',
      'samus', 'sneaky']);
  });
});
