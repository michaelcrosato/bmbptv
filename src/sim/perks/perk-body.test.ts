import {describe, expect, it} from 'vitest';
import {finishRoom} from '../circuit/circuit.ts';
import {damageEnemy} from '../combat/combat.ts';
import {enemyTarget, stepEnemies} from '../enemies/enemies.ts';
import {emitShot, stepShots} from '../bullets/bullets.ts';
import {touchRadius} from '../pickups/pickups.ts';
import {hitPlayer} from '../players/players.ts';
import {eventsOf, fakeRoom, frame, stepN, testEnemy, testSim} from '../players/player-test-kit.ts';
import {giveVehicle, makeClaimable} from '../vehicles/vehicles.ts';
import {perkReadout} from './perks.ts';

const still = frame(), fire = frame({fire: true}), walk = frame({mx: 1});

describe('Gigantaur and Tiny Tim', () => {
  it('draw and hit four times bigger, or a quarter the size, and normal where perks are off', () => {
    const themed = fakeRoom('tilt', {perksOff: true});
    const s = testSim({perks: ['gigantaur', 'tinyTim', null], rooms: [themed]}), [g, t, n] = s.w.players;
    if (!g || !t || !n) throw new Error('players');
    stepN(s, 1, [still, still, still]);
    expect([g.r, t.r, n.r]).toEqual([40, 2.5, 10]);
    s.w.circuit.current = 'tilt'; s.room = themed;
    stepN(s, 1, [still, still, still]);
    expect([g.r, t.r]).toEqual([10, 10]);
  });

  it('a Gigantaur touches items farther off and heals 3 HP after every room; a grazing shot misses Tiny Tim', () => {
    const s = testSim({perks: ['gigantaur', 'tinyTim']}), [g, t] = s.w.players;
    if (!g || !t) throw new Error('players');
    g.x = 200; t.x = 700;
    stepN(s, 1, [still, still]);
    expect([touchRadius(g), touchRadius(t), g.maxHp]).toEqual([52, 22, 8]);
    g.hp = 2;
    finishRoom(s);
    expect(g.hp).toBe(5);
    emitShot(s, 690, 275, 600, 0);                       // passes 5 units from Tiny Tim's centre
    stepShots(s);
    expect(t.hp).toBe(2);                                // 3 HP - 1 (Tiny Tim), untouched
  });

  it('cannot ride: a wreck with the keys inside waits for someone who can', () => {
    const s = testSim({perks: ['gigantaur', null]}), [g, n] = s.w.players;
    if (!g || !n) throw new Error('players');
    n.x = 900;
    const jeep = testEnemy(s, 480, 280, 5, 'jeep');
    makeClaimable(s, jeep);
    stepEnemies(s);
    expect([g.vehicle, jeep.dead]).toEqual([null, false]);
    n.x = 480;
    stepEnemies(s);
    expect([n.vehicle?.type, jeep.dead]).toEqual(['jeep', true]);
    expect(giveVehicle(s, g, 'tank')).toBe(false);
  });
});

describe('Sneaky', () => {
  it('standing still 1 s without shooting hides the player, with a shield; enemies look for someone else', () => {
    const s = testSim({perks: ['sneaky', null]}), [k, n] = s.w.players, e = testEnemy(s, 480, 200);
    if (!k || !n) throw new Error('players');
    n.x = 900;
    stepN(s, 30, [still, still]);
    expect(k.hidden).toBe(false);
    stepN(s, 31, [still, still]);
    expect([k.hidden, k.hideGuard, enemyTarget(s, e)?.pid]).toEqual([true, true, 1]);
    expect(perkReadout(s, k)).toBe('UNSEEN / SHIELD');
    stepN(s, 30, [walk, still]);                          // moving keeps them unseen
    expect(k.hidden).toBe(true);
    hitPlayer(s, k);
    expect([k.hp, k.hidden, k.hideGuard]).toEqual([3, true, false]);   // the shield took it
    k.invuln = 0;
    stepN(s, 1, [fire, still]);
    expect([k.hidden, k.stillT]).toEqual([false, 0]);
    expect(eventsOf(s, 'fx').some(ev => ev.fx === 'float' && ev.text === 'SEEN')).toBe(true);
  });

  it('with everyone unseen, enemies hold where they are', () => {
    const s = testSim({perks: ['sneaky']}), p = s.w.players[0], e = testEnemy(s, 480, 200);
    if (!p) throw new Error('player');
    p.hidden = true;
    expect(enemyTarget(s, e)).toBeUndefined();
  });
});

describe('Rip and Tear', () => {
  const kill = (s: ReturnType<typeof testSim>, pid: number) =>
    damageEnemy(s, testEnemy(s, 700, 280, 1), 5, {owner: pid});

  it('each kill adds 2 Adrenaline; 10 chained kills fill it, and full it absorbs a hit and empties', () => {
    const s = testSim({perks: ['ripAndTear', null]}), [r, n] = s.w.players;
    if (!r || !n) throw new Error('players');
    for (let i = 0; i < 9; i++) kill(s, 0);
    kill(s, 1);
    expect([r.adrenaline, n.adrenaline, perkReadout(s, r)]).toEqual([18, 0, 'ADRENALINE 18/20']);
    kill(s, 0);
    expect(perkReadout(s, r)).toBe('ADRENALINE FULL');
    hitPlayer(s, r);
    expect([r.hp, r.adrenaline]).toEqual([3, 0]);
    r.invuln = 0;
    hitPlayer(s, r);
    expect(r.hp).toBe(2);
  });

  it('drains 5 a second once 2.4 s pass without a kill', () => {
    const s = testSim({perks: ['ripAndTear']}), r = s.w.players[0];
    if (!r) throw new Error('player');
    for (let i = 0; i < 5; i++) kill(s, 0);
    stepN(s, 140, [still]);
    expect(r.adrenaline).toBe(10);
    stepN(s, 64, [still]);
    expect(r.adrenaline).toBeCloseTo(5, 0);
  });
});

describe('Retribution', () => {
  it('losing HP sets off a Bingo around the player: shots and enemies inside it go, the ones outside stay', () => {
    const s = testSim({perks: ['retribution']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    const near = testEnemy(s, 480 + 180, 280, 20), far = testEnemy(s, 480 + 260, 280, 20);
    emitShot(s, 480, 100, 0, 0); emitShot(s, 480, 20, 0, 0);
    hitPlayer(s, p);
    expect([p.hp, near.dead, far.dead]).toEqual([2, true, false]);     // 150 × 1.25 = 187.5 units
    expect(s.w.shots.map(q => q.dead)).toEqual([true, false]);
    expect(p.stats.wipes).toBe(0);                                      // not a used Bingo
  });
});
