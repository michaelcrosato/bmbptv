// The simulation is deterministic end to end. The route (solo and two-player teams), a Dev Mode tour of every room with
// its test actions, the title demo and editor room tests are played by a bot for thousands of steps: twice, and once
// more with the World copied through JSON every 500 steps (as a co-op snapshot, a save or a replay start would copy
// it). The three runs must give the same World and the same events at every check, and the first run's recorded
// session must replay exactly. The World also never holds a value JSON would change: NaN, Infinity, -0, an undefined
// list slot, a shared object, or anything that isn't plain data. The themed rooms: determinism-rooms.test.ts.
import {describe, expect, it} from 'vitest';
import {demoConfig, devRunConfig, editorConfig, routeConfig, runPlayer} from '../src/sim/sim-api.ts';
import {check, ROOM_STEPS, showCommands, tourCommands} from './determinism-kit.ts';

const LONG = 180_000;
const loadout = {weapon: 'blaster' as const, health: 99, shield: 0, stored: null, third: null, level: 1,
  perk: 'ripleys' as const, skipIntro: false};
const editorRoom = {id: 'editor-test', name: 'MY ROOM', arena: 'pit', color: '#123456', weapon: 'spread', entry: 2,
  hazard: 'air', hazardInterval: 6.8, supplies: true, supplyInterval: 11.5, duration: 30, cap: 20, burst: 4,
  interval: 0.8, startDelay: 0.12, warning: 0.5, surge: true, adaptivePace: true, doors: [1, 3], doorMode: 'random',
  doorBatch: 2, avoidPlayer: true, cycle: 5, target: [3, 6], overrides: [{type: 'tank', at: 8}],
  mix: [{type: 'runner', weight: 1, from: 0}, {type: 'gunner', weight: 2, from: 5}],
  waves: [{at: 1, every: 2, until: 12, type: 'zombie', count: 3, doors: [0, 2]}],
  initialEnemies: [{type: 'gunner', x: 300, y: 200, facing: 90}]};

// Simulated time: a busy machine may take longer, so the guard against hangs is generous (plan 0.4; 60 s ran out
// at a load of 15, with several agents testing at once).
const SLOW = {timeout: 180_000};

describe('determinism', SLOW, () => {
  it('plays the route solo and as a team the same way every time, and after JSON copies', () => {
    const solo = check({name: 'route solo', config: routeConfig([runPlayer('P1', ['deepPockets'])]), seed: 5,
      steps: 8000, commands: showCommands});
    expect(solo.circuit.roomsCleared).toBeGreaterThan(0);
    for (const [perk, seed] of [['bankShot', 71], ['samus', 72], ['particular', 73]] as const) {
      const team = routeConfig([runPlayer('P1', [perk, 'timeWarp']), runPlayer('P2', ['heretic', 'sneaky'])], true);
      check({name: `route team ${perk}`, config: team, seed, steps: 4000, commands: showCommands});
    }
    const kits = [['weaponHog', 'gigantaur'], ['ripleys', 'tinyTim'], ['ripAndTear', 'retribution'],
      ['deepPockets', 'dualWield', 'penetrator']] as const;
    const four = routeConfig(kits.map((perks, i) => runPlayer(`P${i + 1}`, [...perks])), true);
    check({name: 'route four', config: four, seed: 74, steps: 3000, commands: showCommands});
  }, LONG);

  it('tours every room in Dev Mode with its test actions the same way every time, and after JSON copies', () => {
    const config = devRunConfig({room: 'money', entry: 2, tour: true, loadout});
    const w = check({name: 'tour', config, seed: 31, steps: 38 * ROOM_STEPS, commands: tourCommands});
    expect(w.circuit.path).toContain('train');
  }, LONG);

  it('plays the title demo and editor room tests the same way every time, and after JSON copies', () => {
    check({name: 'demo', config: demoConfig(), seed: 3, steps: 3000});
    for (const mode of ['adaptive', 'schedule', 'layout']) {
      const room = {...editorRoom, mode};
      check({name: `editor ${mode}`, config: editorConfig(room, 'P1'), seed: 9, steps: 2500, commands: showCommands});
    }
  }, LONG);
});
