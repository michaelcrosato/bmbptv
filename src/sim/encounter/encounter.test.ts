import {describe, expect, it} from 'vitest';
import {enterRoom} from '../circuit/circuit.ts';
import {circuitKit, eventsOfKind, stepUntil} from '../circuit/circuit-test-kit.ts';
import {editorConfig, routeConfig, runPlayer} from '../run/run-config.ts';
import type {Sim} from '../sim-types.ts';
import type {Encounter} from '../world/world-types.ts';
import {chooseRoomEnemy, encounterDoor, mixEnemy, stepEncounter} from './encounter.ts';
import {spawnPlanFor} from './plan-builder.ts';

const solo = () => routeConfig([runPlayer('P1')]);
function roomSim(id: string, values: Record<string, unknown> = {}): Sim {
  const kit = circuitKit(solo(), [], values), s = kit.sim();
  kit.step();
  enterRoom(s, id, 2);
  return s;
}
const never = () => { throw new Error('no random draw expected'); };

describe('which enemy comes next', () => {
  it('fixed slots win: vehicles, brutes and mines arrive on schedule', () => {
    const s = roomSim('money');
    const motor = spawnPlanFor(s, 'motor'), dead = spawnPlanFor(s, 'dead'), cross = spawnPlanFor(s, 'cross');
    expect([9, 20, 31, 42, 53, 64].map(i => mixEnemy(motor, i, never))).toEqual(
      ['jeep', 'tank', 'jeep', 'tank', 'jeep', 'tank']);
    expect([12, 25, 38, 77, 12 + 88].map(i => mixEnemy(dead, i, never))).toEqual(
      ['zbrute', 'zbrute', 'zbrute', 'zbrute', 'zbrute']);
    expect([8, 17, 71].map(i => mixEnemy(cross, i, never))).toEqual(['mine', 'mine', 'mine']);
  });
  it('the Money Pit sends only grunts for its first 15 slots, then mixes in runners', () => {
    const s = roomSim('money'), plan = spawnPlanFor(s, 'money');
    for (let i = 0; i < 15; i++) expect(mixEnemy(plan, i, never)).toBe('grunt');
    expect(mixEnemy(plan, 15, () => 0.1)).toBe('runner');
    expect(mixEnemy(plan, 15, () => 0.5)).toBe('grunt');
    expect(mixEnemy(plan, 44, never)).toBe('grunt');
  });
  it('a one-type mix never draws a random number', () => {
    const s = roomSim('fanclub');
    expect(mixEnemy(spawnPlanFor(s, 'fanclub'), 7, never)).toBe('runner');
  });
  it("Dev Mode's override replaces the mix", () => {
    const s = roomSim('money', {'spawn.override': 'zombie'});
    expect(chooseRoomEnemy(s, spawnPlanFor(s, 'money'), 3)).toBe('zombie');
    const t = roomSim('money', {'room.money.mix': 'tank'});
    expect(chooseRoomEnemy(t, spawnPlanFor(t, 'money'), 3)).toBe('tank');
  });
});

describe('which door an arrival uses', () => {
  it('the Money Pit sends five arrivals through each door in turn', () => {
    const s = roomSim('money'), plan = spawnPlanFor(s, 'money');
    const p = s.w.players[0];
    if (p) { p.x = 480; p.y = 280; }
    expect([0, 4, 5, 9, 10, 15, 19, 20].map(i => encounterDoor(s, plan, i))).toEqual([0, 0, 1, 1, 2, 3, 3, 0]);
  });
  it('never opens the door a player stands beside when another is free', () => {
    const s = roomSim('rotor'), plan = spawnPlanFor(s, 'rotor');
    const p = s.w.players[0];
    if (p) { p.x = 480; p.y = 60; }
    expect(encounterDoor(s, plan, 0)).toBe(2);
  });
  it("Dev Mode's door choice replaces the pattern", () => {
    const s = roomSim('money', {'room.money.doors': 'west'}), plan = spawnPlanFor(s, 'money');
    expect(encounterDoor(s, plan, 7)).toBe(3);
  });
});

describe('arrivals', () => {
  it('stay under the cap, stop at the deadline and let the room clear', () => {
    const kit = circuitKit(solo(), [], {'room.money.seconds': 12, 'room.money.cap': 10});
    stepUntil(kit, () => kit.w.phase === 'combat', 600);
    let most = 0;
    const events = [];
    for (let i = 0; i < 60 * 13; i++) {
      events.push(...kit.step());
      most = Math.max(most, kit.w.enemies.filter(e => !e.dead && !e.claimable).length);
      for (const p of kit.w.players) { p.invuln = 99; p.hp = 3; }
    }
    expect(most).toBeLessThanOrEqual(10);
    expect(kit.w.encounter?.closed).toBe(true);
    expect(eventsOfKind(events, 'fx').some(e => e.fx === 'float' && e.text.id === 'wave.last_enemies')).toBe(true);
    for (const e of kit.w.enemies) e.dead = true;
    kit.step(2);
    expect(kit.w.phase).toBe('intermission');
  });
  it('warns a group at its doors before it appears', () => {
    const kit = circuitKit(solo());
    stepUntil(kit, () => kit.w.phase === 'combat', 600);
    stepUntil(kit, () => (kit.w.encounter?.pending.length ?? 0) > 0, 120);
    const side = kit.w.encounter?.pending[0] ?? 0;
    expect(kit.w.doors[side].warn).toBeGreaterThan(0.5);
    expect(kit.w.enemies.length).toBe(0);
    kit.step(31);
    expect(kit.w.enemies.length).toBeGreaterThan(0);
  });
});

describe('adaptive pacing', () => {
  it('the live-enemy target rises from early to late, plus 6 in a surge (4 s of every 12, and the last 10 s)', () => {
    const s = roomSim('money'), enc = s.w.encounter as Encounter;
    const at = (t: number) => {
      enc.t = t - s.dt; enc.pending.length = 0; enc.spawnT = 99;
      stepEncounter(s);
      return [enc.surge, enc.target];
    };
    expect(at(1)).toEqual([false, 16]);
    expect(at(9)).toEqual([true, 25]);
    expect(at(13)).toEqual([false, 20]);
    expect(at(40)).toEqual([true, 34]);
  });
  it('an empty room gets a bigger first group, and the Money Pit sends five arrivals per door in turn', () => {
    const s = roomSim('money'), enc = s.w.encounter as Encounter;
    for (let i = 0; i < 20 && !enc.pending.length; i++) stepEncounter(s);
    expect(enc.pending).toEqual([0, 0, 0, 0, 0, 1]);
  });
});

describe('room editor plans', () => {
  const base = {id: 'my-room', name: 'MY ROOM', arena: 'pit', color: '#123456', weapon: 'none', entry: 2,
    hazard: 'none', hazardInterval: 6.8, supplies: false, supplyInterval: 11.5, duration: 6, cap: 20, burst: 4,
    interval: 0.8, startDelay: 0.12, warning: 0.5, surge: false, adaptivePace: true, doors: [1], doorMode: 'cycle',
    doorBatch: 1, avoidPlayer: true, cycle: 5, target: [3, 6], mix: [{type: 'runner', weight: 1, from: 0}],
    overrides: [], waves: [], initialEnemies: []};
  it('layout plans place their enemies and send nobody else', () => {
    const room = {...base, mode: 'layout', initialEnemies: [{type: 'gunner', x: 300, y: 200, facing: 90}]};
    const kit = circuitKit(editorConfig(room, 'P1'));
    kit.step();
    expect(kit.w.circuit.current).toBe('my-room');
    expect(kit.w.enemies.map(e => e.type)).toEqual(['gunner']);
    expect(kit.w.encounter?.closed).toBe(true);
    kit.step(120);
    expect(kit.w.enemies.filter(e => !e.dead).length).toBeLessThanOrEqual(1);
  });
  it('schedule plans send each wave row on time, through its doors', () => {
    const waves = [{at: 1, every: 2, until: 3, type: 'zombie', count: 3, doors: [0, 2]}];
    const room = {...base, mode: 'schedule', duration: 4, waves};
    const kit = circuitKit(editorConfig(room, 'P1'));
    kit.step(55);
    expect(kit.w.enemies.length).toBe(0);
    kit.step(10);
    expect(kit.w.enemies.filter(e => e.type === 'zombie')).toHaveLength(3);
    kit.step(125);
    expect(kit.w.enemies.filter(e => e.type === 'zombie').length).toBeGreaterThanOrEqual(5);
    kit.step(120);
    expect(kit.w.encounter?.closed).toBe(true);
  });
});
