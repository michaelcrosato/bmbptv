import {describe, expect, it} from 'vitest';
import {roomRecord} from '../circuit/circuit.ts';
import {circuitKit, eventsOfKind, stepUntil} from '../circuit/circuit-test-kit.ts';
import {newEnemyBase} from '../world/world-new.ts';
import {demoConfig, editorConfig, practiceConfig, routeConfig} from './run-config.ts';
import {continueRun, endRun} from './run.ts';

const solo = () => routeConfig([{name: 'P1', perk: null}]);

describe('ending the show', () => {
  it('cashing out wins; losing offers a credit while any are left', () => {
    const kit = circuitKit(solo()), s = kit.sim();
    kit.step();
    endRun(s, false);
    expect(s.w.team.ended).toBe(true);
    expect(eventsOfKind(s.events, 'run').some(e => e.what === 'ended' && !e.won)).toBe(true);
    expect(s.w.broadcast.caption).toBe('Signal lost. Use a free credit to return to this room.');
    const out = circuitKit(solo()), t = out.sim();
    out.step();
    t.w.team.continues = 0;
    endRun(t, false);
    expect(t.w.broadcast.caption).toBe("Signal lost. That's the show.");
  });
  it('ends once', () => {
    const kit = circuitKit(solo()), s = kit.sim();
    kit.step();
    endRun(s, true);
    endRun(s, false);
    expect(s.w.team.win).toBe(true);
  });
});

describe('continues', () => {
  it('bring the whole team back in the same room, spend a credit and fail the room secret', () => {
    const kit = circuitKit(routeConfig([{name: 'A', perk: 'A'}, {name: 'B', perk: null}]));
    stepUntil(kit, () => kit.w.phase === 'combat', 600);
    const s = kit.sim(), w = s.w;
    for (const p of w.players) { p.lives = 0; p.wipes = 1; }
    const near = newEnemyBase(9001, 'grunt', 480, 400), far = newEnemyBase(9002, 'grunt', 100, 100);
    w.enemies.push(near, far);
    endRun(s, false);
    continueRun(s);
    expect(w.team.ended).toBe(false);
    expect(w.team.continues).toBe(1);
    expect(w.team.usedContinues).toBe(1);
    expect(roomRecord(s, 'money').continues).toBe(1);
    expect(w.players.every(p => p.lives > 0)).toBe(true);
    expect(w.players[0]?.x).not.toBe(w.players[1]?.x);
    expect(w.enemies.map(e => e.id)).toEqual([9002]);
    expect(w.circuit.current).toBe('money');
    expect(w.players[0]?.wipes).toBe(1);
    expect(w.players[1]?.wipes).toBe(0);
  });
  it('need a lost show and a credit', () => {
    const kit = circuitKit(solo()), s = kit.sim();
    kit.step();
    continueRun(s);
    expect(s.w.team.continues).toBe(2);
    endRun(s, false);
    s.w.team.continues = 0;
    continueRun(s);
    expect(s.w.team.ended).toBe(true);
  });
});

describe('other runs', () => {
  it('practice goes straight into its room', () => {
    const kit = circuitKit(practiceConfig('dead', 'P1'));
    kit.step();
    expect(kit.w.broadcast.entrance).toBeNull();
    expect(kit.w.circuit.current).toBe('dead');
    expect(kit.w.phase).toBe('combat');
  });
  it('a test that starts in a secret room counts its parent as cleared', () => {
    const kit = circuitKit({...solo(), kind: 'dev', startRoom: 'goldroom', entry: 2, records: false});
    kit.step();
    const r = kit.w.circuit.records.vault;
    expect(r?.cleared && r.gift && r.secretUnlocked).toBe(true);
    expect(kit.w.phase).toBe('secretBonus');
  });
  it('an editor test ends through its finish door', () => {
    const room = {id: 'test-room', name: 'TEST ROOM', mode: 'layout', entry: 1, doors: [0], cycle: 4,
      mix: [{type: 'grunt', weight: 1, from: 0}], initialEnemies: []};
    const kit = circuitKit(editorConfig(room, 'P1'));
    kit.step();
    expect(kit.w.circuit.current).toBe('test-room');
    expect(kit.w.circuit.entry).toBe(1);
    kit.step(3);
    expect(kit.w.phase).toBe('intermission');
    for (const p of kit.w.players) { p.x = 900; p.y = 500; }
    stepUntil(kit, () => kit.w.phase === 'exit', 900);
    expect(kit.w.circuit.portals[0]).toMatchObject({to: 'finish', label: 'FINISH ROOM TEST'});
  });
  it('the title demo fills the floor and plays silently', () => {
    const kit = circuitKit(demoConfig());
    const events = kit.step(120);
    expect(kit.w.enemies.length).toBeGreaterThanOrEqual(20);
    expect(kit.w.enemies.every(e => e.x > 20 && e.x < 940)).toBe(true);
    expect(eventsOfKind(events, 'sound')).toHaveLength(0);
  });
});
