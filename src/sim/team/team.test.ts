import {describe, expect, it} from 'vitest';
import {hitPlayer} from '../players/players.ts';
import {eventsOf, frame, stepN, testEnemy, testSim} from '../players/player-test-kit.ts';
import type {Sim} from '../world/sim-context.ts';
import {checkCommand} from '../commands.ts';
import {applyCommand} from '../step/commands-apply.ts';
import {awardTeamHealth, continueTeam, healTeam, healthScale, reviveInfo, rejoinPlayer, stepTeam} from './team.ts';

// Step players and team rules together, as the step order does. Returns the step on which the run would end.
function play(s: Sim, n: number, action = 0): number {
  for (let i = 0; i < n; i++) {
    stepN(s, 1, s.w.players.map(() => frame({action})));
    if (stepTeam(s)) return i + 1;
  }
  return -1;
}

function knockOut(s: Sim, pid: number): void {
  const p = s.w.players[pid];
  if (!p) throw new Error('player');
  p.hp = 1;
  p.invuln = 0; p.invulnerabilityT = 0; p.shield = 0;
  hitPlayer(s, p);
}

describe('team rules', () => {
  it('scales enemy health with the connected team and rescales when someone leaves', () => {
    const s = testSim({perks: [null, null, null]});
    expect(healthScale(s)).toBe(3);
    stepTeam(s);
    const e = testEnemy(s, 700, 300, 30);
    e.baseHp = 10; e.hpScale = 3; e.hp = 15;
    const third = s.w.players[2];
    if (!third) throw new Error('player');
    third.connected = false;
    stepTeam(s);
    expect(e.maxHp).toBe(20);
    expect(e.hp).toBe(10);
    expect(healthScale(testSim({tuning: {'test.healthScale': 2}}))).toBe(2);
  });

  it('gives a player whose connection comes back a moment of hit grace, where they stood', () => {
    const s = testSim({perks: [null, null]});
    const p = s.w.players[1];
    if (!p) throw new Error('player');
    Object.assign(p, {connected: false, invuln: 0, x: 300, y: 200});
    rejoinPlayer(p, 'Back');
    expect(p).toMatchObject({connected: true, name: 'Back', x: 300, y: 200});
    expect(p.invuln).toBeGreaterThanOrEqual(3);
  });

  it('moves a guest by a catch-up\'s older frames as far as separate steps would, but not in the hit freeze', () => {
    const one = testSim({perks: [null, null]}), caught = testSim({perks: [null, null]}), f = frame({mx: 1});
    stepN(one, 3, [frame(), f]);                 // three steps with one frame each
    applyCommand(caught, {c: 'moves', pid: 1, frames: [f, f]});  // one catch-up step: the older two, then the newest
    stepN(caught, 1, [frame(), f]);
    const x = caught.w.players[1]!.x;
    expect(x).toBeGreaterThan(490);
    expect(x).toBeCloseTo(one.w.players[1]!.x, 9);
    caught.w.team.freeze = 0.1;
    applyCommand(caught, {c: 'moves', pid: 1, frames: [f, f]});
    expect(caught.w.players[1]!.x).toBe(x);
    expect(checkCommand({c: 'moves', pid: 1, frames: [f, f]})).toEqual({c: 'moves', pid: 1, frames: [f, f]});
    expect(checkCommand({c: 'moves', pid: 1, frames: [f, f, f, f, f]})).toBeNull();
  });

  it('ends the run 1.1 s after the whole team is down, and not while anyone is standing', () => {
    const solo = testSim();
    knockOut(solo, 0);
    expect(play(solo, 120)).toBe(66);
    const duo = testSim({perks: [null, null]});
    knockOut(duo, 0);
    expect(play(duo, 120)).toBe(-1);
  });

  it('revives a downed contestant after a teammate stands over them 5 s: half Health, 3 s of protection each', () => {
    const s = testSim({perks: [null, null]}), [down, mate] = s.w.players;
    if (!down || !mate) throw new Error('players');
    down.maxHp = 5;
    knockOut(s, 0);
    mate.x = 700;                                // far away: nothing happens
    play(s, 120);
    expect(down.hp).toBe(0);
    expect(reviveInfo(s, down)).toEqual({down: true, progress: 0, helper: -1});
    mate.x = down.x + 10; mate.y = down.y;
    play(s, 4 * 60);
    expect(down.hp).toBe(0);
    expect(reviveInfo(s, down).helper).toBe(1);
    expect(reviveInfo(s, down).progress).toBeCloseTo(0.8, 1);
    play(s, 61);
    expect(down.hp).toBe(3);
    expect(down.outSince).toBe(-1);
    expect(down.invuln).toBeGreaterThan(2.9);
    expect(mate.invuln).toBeGreaterThan(2.9);
    expect(eventsOf(s, 'notice').some(n => n.text.id === 'team.revived_by' &&
      n.text.values?.helper === 'P2' && n.text.values.player === 'P1')).toBe(true);
  });

  it('drains a revive when the teammate steps off, and Down but Not Out halves the time', () => {
    const s = testSim({perks: [null, null]}), [down, mate] = s.w.players;
    if (!down || !mate) throw new Error('players');
    knockOut(s, 0);
    mate.x = down.x; mate.y = down.y + 10;
    play(s, 120);
    mate.x = 800;
    play(s, 60);
    expect(down.reviveT).toBeCloseTo(0.2, 2);
    const fast = testSim({perks: [null, null], cards: ['downNotOut']}), [d2, m2] = fast.w.players;
    if (!d2 || !m2) throw new Error('players');
    knockOut(fast, 0);
    m2.x = d2.x; m2.y = d2.y;
    play(fast, 151);
    expect(d2.hp).toBe(2);
  });

  it('gives everyone standing 1 extra HP at each milestone, and revives the downed', () => {
    const s = testSim({perks: [null, null]}), [down, mate] = s.w.players;
    if (!down || !mate) throw new Error('players');
    knockOut(s, 0);
    play(s, 60);
    awardTeamHealth(s);
    expect(down.hp).toBe(2);                      // revived with half of 3, rounded up
    expect([mate.hp, mate.maxHp]).toEqual([4, 4]); // full Health grows
    mate.hp = 1;
    healTeam(s, 1);
    expect(mate.hp).toBe(2);
    healTeam(s, 5);
    expect(mate.hp).toBe(4);                     // healing never goes past Health
  });

  it('continues the whole team side by side with full Health, a spread gun and a shield', () => {
    const s = testSim({perks: ['deepPockets', 'samus']}), [a, c] = s.w.players;
    if (!a || !c) throw new Error('players');
    a.hp = 0; c.hp = 0; a.wipes = 1; c.wipes = 1;
    const spots = continueTeam(s);
    expect(spots).toEqual([{x: 461, y: 408}, {x: 499, y: 408}]);
    expect([a.hp, c.hp]).toEqual([3, 3]);
    expect([a.wipes, c.wipes]).toEqual([1, 0]);
    expect(a.weapon).toBe('spread');
    expect(c.shield).toBe(6);
    expect(c.invulnerabilityT).toBe(6);
  });

  it('continues away from the House when it looms over the continue spot', () => {
    const s = testSim();
    s.w.boss = {x: 480, y: 380, r: 56, dead: false} as NonNullable<typeof s.w.boss>;
    expect(continueTeam(s)).toEqual([{x: 220, y: 290}]);
  });

  it('rescales an enemy made without a base health from its maximum', () => {
    const s = testSim({perks: [null, null]}), second = s.w.players[1];
    if (!second) throw new Error('player');
    stepTeam(s);
    const e = testEnemy(s, 700, 300, 20);
    e.baseHp = 0; e.hpScale = 2; e.hp = 10;
    second.connected = false;
    stepTeam(s);
    expect([e.baseHp, e.maxHp, e.hp, e.hpScale]).toEqual([10, 10, 5, 1]);
  });
});
