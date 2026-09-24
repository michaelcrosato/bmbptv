import {describe, expect, it} from 'vitest';
import {hitPlayer} from '../players/players.ts';
import {eventsOf, frame, stepN, testEnemy, testSim} from '../players/player-test-kit.ts';
import type {Sim} from '../world/sim-context.ts';
import {checkCommand} from '../commands.ts';
import {applyCommand} from '../step/commands-apply.ts';
import {awardTeamLife, claimLife, continueTeam, healthScale, lifeClaimInfo, rejoinPlayer, stepTeam} from './team.ts';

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
  p.lives = 1;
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

  it('ends the run 1.1 s after the whole team is out, and not while anyone has a life', () => {
    const solo = testSim();
    knockOut(solo, 0);
    expect(play(solo, 120)).toBe(66);
    const duo = testSim({perks: [null, null]});
    knockOut(duo, 0);
    expect(play(duo, 120)).toBe(-1);
  });

  it('lets an out player claim a spare life after 30 s of play from the teammate with the most', () => {
    const s = testSim({perks: [null, null, null]}), [out, rich, poor] = s.w.players;
    if (!out || !rich || !poor) throw new Error('players');
    rich.lives = 4; poor.lives = 2;
    knockOut(s, 0);
    play(s, 60, 1);
    expect(out.lives).toBe(0);
    expect(lifeClaimInfo(s, out).wait).toBeCloseTo(29, 0);
    expect(lifeClaimInfo(s, out).donor).toBe(1);
    play(s, 29 * 60 + 5);
    play(s, 1, 1);                               // the action press claims it
    expect(claimLife(s, out)).toBe(false);
    expect([out.lives, rich.lives, poor.lives]).toEqual([1, 3, 2]);
    expect(eventsOf(s, 'notice').some(n => n.text === 'P1 CLAIMED A SPARE LIFE FROM P2 / 3 LEFT')).toBe(true);
    play(s, 60);
    expect(out.deadT).toBe(0);
    expect(out.invulnerabilityT).toBeGreaterThan(5);
  });

  it('never takes a teammate\'s last life', () => {
    const s = testSim({perks: [null, null]}), [out, mate] = s.w.players;
    if (!out || !mate) throw new Error('players');
    mate.lives = 1;
    knockOut(s, 0);
    play(s, 31 * 60);
    expect(claimLife(s, out)).toBe(false);
    expect(mate.lives).toBe(1);
  });

  it('brings an out player back when the team earns an extra life', () => {
    const s = testSim({perks: [null, null]}), out = s.w.players[0];
    if (!out) throw new Error('player');
    knockOut(s, 0);
    play(s, 120);
    awardTeamLife(s);
    expect(out.outSince).toBe(-1);               // the return starts at once: no step standing where they fell
    expect(out.deadT).toBeCloseTo(0.85);
    play(s, 60);
    expect(out.lives).toBe(1);
    expect(out.outSince).toBe(-1);
    expect(out.deadT).toBe(0);
  });

  it('continues the whole team side by side with full lives, a spread gun and a shield', () => {
    const s = testSim({perks: ['A', 'C']}), [a, c] = s.w.players;
    if (!a || !c) throw new Error('players');
    a.lives = 0; c.lives = 0; a.wipes = 1; c.wipes = 1;
    const spots = continueTeam(s);
    expect(spots).toEqual([{x: 461, y: 408}, {x: 499, y: 408}]);
    expect([a.lives, c.lives]).toEqual([3, 3]);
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
