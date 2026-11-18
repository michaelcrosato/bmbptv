import {describe, expect, it} from 'vitest';
import {advance, combatSim, kitEvents, placeEnemy} from '../combat/combat-test-kit.ts';
import {damageEnemy} from '../combat/combat.ts';
import {stepEnemies} from '../enemies/enemies.ts';
import type {Sim} from '../world/sim-context.ts';
import type {Enemy, Player} from '../world/world-types.ts';
import {boardVehicle, giveVehicle, leaveVehicle, stepVehicles} from './vehicles.ts';

function first(s: Sim): Player {
  const p = s.w.players[0];
  if (!p) throw new Error('player');
  return p;
}

// A jeep far from the player with the keys inside.
function wreck(s: Sim): Enemy {
  const e = placeEnemy(s, 'jeep', 150, 120);
  damageEnemy(s, e, e.hp - 1.5, {owner: 0});
  return e;
}

describe('keys inside', () => {
  it('a vehicle knocked into the last 2 hit points may become boardable (one roll)', () => {
    const s = combatSim({tuning: {'vehicle.chance': 1}}), e = wreck(s);
    expect(e.claimable).toBe(true);
    expect(e.claimT).toBe(14);
    expect(e.hp).toBe(2);
    damageEnemy(s, e, 5);
    expect(e.dead).toBe(false);
    expect(kitEvents(s, 'fx').some(f => f.fx === 'float' && f.text.id === 'vehicle.keys_inside')).toBe(true);
  });
  it('never rolls on a lethal hit, and a failed roll is final', () => {
    const lucky = combatSim({tuning: {'vehicle.chance': 1}}), e = placeEnemy(lucky, 'tank', 200, 120);
    damageEnemy(lucky, e, 99);
    expect(e.claimable).toBe(false);
    const unlucky = combatSim({tuning: {'vehicle.chance': 0}}), f = wreck(unlucky);
    expect(f.claimRolled).toBe(true);
    expect(f.claimable).toBe(false);
  });
  it('walking onto it boards it: a kill at the current multiplier, a fresh vehicle', () => {
    const s = combatSim({tuning: {'vehicle.chance': 1}}), e = wreck(s), p = first(s);
    p.x = e.x + 30; p.y = e.y;
    stepEnemies(s);
    expect(e.dead).toBe(true);
    expect(s.w.team.kills).toBe(1);
    expect(s.w.team.score).toBe(700);
    expect(p.vehicle).toMatchObject({type: 'jeep', hp: 3, maxHp: 3, ttl: 20, entryInvulnT: 1.5});
    expect(p.r).toBe(18);
    expect(p.stats.vehicles).toBe(1);
    expect(s.w.circuit.records.money?.vehicles).toBe(1);
  });
  it('scraps itself (still credited) when nobody boards it in time', () => {
    const s = combatSim({tuning: {'vehicle.chance': 1, 'vehicle.claimTime': 1}}), e = wreck(s);
    for (let i = 0; i < 61; i++) stepEnemies(s);
    expect(e.dead).toBe(true);
    expect(e.credited).toBe(true);
    expect(first(s).vehicle).toBeNull();
  });
  it('the nearest player on foot gets in', () => {
    const s = combatSim({players: 2, tuning: {'vehicle.chance': 1}}), e = wreck(s), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    a.x = e.x + 34; a.y = e.y; b.x = e.x + 20; b.y = e.y;
    stepEnemies(s);
    expect(b.vehicle?.type).toBe('jeep');
    expect(a.vehicle).toBeNull();
    expect(boardVehicle(s, a, e)).toBe(false);
  });
});

describe('driving', () => {
  it('the life timer ejects the driver with a blast', () => {
    const s = combatSim({tuning: {'vehicle.time': 1}}), p = first(s);
    giveVehicle(s, p, 'tank');
    advance(s, 61);
    expect(p.vehicle).toBeNull();
    expect(p.invuln).toBeGreaterThan(1.9);
    expect(p.r).toBe(10);
    expect(p.hp).toBe(3);
  });
  it('warns the driver 5 seconds before the end', () => {
    const s = combatSim({tuning: {'vehicle.time': 6}}), p = first(s);
    giveVehicle(s, p, 'jeep');
    advance(s, 61);
    expect(kitEvents(s, 'fx').some(f => f.fx === 'float' && f.text.id === 'vehicle.warning' &&
      f.text.values?.count === 5)).toBe(true);
  });
  it('the Dev switch freezes the timer', () => {
    const s = combatSim({tuning: {'vehicle.time': 1, 'vehicle.freezeTimer': true}}), p = first(s);
    giveVehicle(s, p, 'jeep');
    advance(s, 120);
    expect(p.vehicle?.ttl).toBe(1);
  });
});

describe('parked rides', () => {
  it('getting out parks the ride with its armor and time left', () => {
    const s = combatSim(), p = first(s);
    giveVehicle(s, p, 'helicopter');
    advance(s, 30);
    leaveVehicle(s, p);
    expect(p.vehicle).toBeNull();
    expect(p.invuln).toBeGreaterThanOrEqual(1.5);
    expect(s.w.rides).toHaveLength(1);
    expect(s.w.rides[0]).toMatchObject({type: 'helicopter', room: 'money', hp: 3, ready: false});
    expect(s.w.rides[0]?.ttl).toBeCloseTo(19.5);
    expect(kitEvents(s, 'fx').some(f => f.fx === 'float' && f.text.id === 'vehicle.parked')).toBe(true);
  });
  it('can be boarded again after stepping away, keeping its time', () => {
    const s = combatSim(), p = first(s);
    giveVehicle(s, p, 'jeep');
    leaveVehicle(s, p);
    advance(s, 10);
    expect(p.vehicle).toBeNull();
    p.x += 80;
    advance(s, 1);
    expect(s.w.rides[0]?.ready).toBe(true);
    p.x -= 80;
    advance(s, 1);
    expect(p.vehicle?.type).toBe('jeep');
    expect(p.vehicle?.ttl).toBeCloseTo(20 - 12 / 60);
    expect(s.w.rides).toHaveLength(0);
  });
  it('is not boarded while the team travels between rooms', () => {
    const s = combatSim(), p = first(s);
    giveVehicle(s, p, 'jeep');
    leaveVehicle(s, p);
    p.x += 80; advance(s, 1); p.x -= 80;
    s.w.phase = 'transition';
    advance(s, 2);
    expect(p.vehicle).toBeNull();
    s.w.phase = 'combat';
    advance(s, 1);
    expect(p.vehicle?.type).toBe('jeep');
  });
  it('waits only in its own room and is gone when its timer ends', () => {
    const s = combatSim({tuning: {'vehicle.time': 2}}), p = first(s);
    giveVehicle(s, p, 'tank');
    leaveVehicle(s, p);
    s.w.circuit.current = 'motor';
    p.x += 80; advance(s, 1); p.x -= 80; advance(s, 1);
    expect(p.vehicle).toBeNull();
    advance(s, 120);
    expect(s.w.rides).toHaveLength(0);
  });
  it('a player who leaves the game leaves the ride behind', () => {
    const s = combatSim({players: 2}), b = s.w.players[1];
    if (!b) throw new Error('player');
    giveVehicle(s, b, 'jeep');
    b.connected = false;
    stepVehicles(s);
    expect(b.vehicle).toBeNull();
    expect(s.w.rides[0]?.type).toBe('jeep');
  });
});
