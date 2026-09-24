import {describe, expect, it} from 'vitest';
import {fakeRoom, frame, stepN, testSim} from '../players/player-test-kit.ts';
import type {Sim} from '../world/sim-context.ts';
import {carryVehiclesIn, rollOut} from './vehicle-carry.ts';
import {giveVehicle, leaveVehicle, stepVehicles} from './vehicles.ts';

const tilt = () => fakeRoom('tilt', {perksOff: true}, {arms: {guns: [], vehicles: []}});
const tankOnly = () => fakeRoom('gauntlet', {perksOff: true}, {arms: {guns: [], vehicles: ['tank']}});

// Walk into another room: the room becomes current, as arriveInRoom does before the team stands at the door.
function enter(s: Sim, id: string): void {
  s.w.circuit.current = id;
  s.room = s.rooms.get(id) ?? null;
  carryVehiclesIn(s);
}

describe('vehicles and rooms', () => {
  it('last 20 seconds by default', () => {
    const s = testSim(), p = s.w.players[0]!;
    giveVehicle(s, p, 'jeep');
    expect(p.vehicle?.ttl).toBe(20);
  });

  it('keep going into a room that allows them', () => {
    const s = testSim({rooms: [tankOnly()]}), p = s.w.players[0]!;
    giveVehicle(s, p, 'tank');
    enter(s, 'gauntlet');
    expect(p.vehicle?.type).toBe('tank');
    expect(p.parked).toBeNull();
  });

  it('wait outside a room that does not allow them, timer paused, and are parked for their driver at the next ' +
    'room that does', () => {
    const s = testSim({rooms: [tilt(), tankOnly()]}), p = s.w.players[0]!;
    giveVehicle(s, p, 'tank');
    if (p.vehicle) { p.vehicle.hp = 2; p.vehicle.ttl = 12.5; }
    enter(s, 'tilt');
    expect(p.vehicle).toBeNull();
    expect(p.r).toBe(10);
    expect(p.parked).toEqual({type: 'tank', hp: 2, maxHp: 3, ttl: 12.5});
    stepN(s, 120, [frame()]);
    for (let i = 0; i < 120; i++) stepVehicles(s);
    expect(p.parked?.ttl).toBe(12.5);
    enter(s, 'gauntlet');
    expect(p.parked).toBeNull();
    expect(s.w.rides).toMatchObject([{type: 'tank', hp: 2, ttl: 12.5, room: 'gauntlet', owner: 0}]);
  });

  it('a jeep waiting outside skips a room that allows only tanks', () => {
    const s = testSim({rooms: [tilt(), tankOnly()]}), p = s.w.players[0]!;
    giveVehicle(s, p, 'jeep');
    enter(s, 'tilt');
    enter(s, 'gauntlet');
    expect(p.parked?.type).toBe('jeep');
    enter(s, 'money');
    expect(s.w.rides.map(r => [r.type, r.room, r.owner])).toEqual([['jeep', 'money', 0]]);
  });

  it('a ride kept for one contestant waits for them; the others walk over it', () => {
    const s = testSim({perks: [null, null]}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    giveVehicle(s, a, 'jeep');
    leaveVehicle(s, a);
    const ride = s.w.rides[0]!;
    ride.owner = 0;
    Object.assign(a, {x: 100, y: 100});
    Object.assign(b, {x: 700, y: 400});
    stepVehicles(s);
    Object.assign(b, {x: ride.x, y: ride.y});
    stepVehicles(s);
    expect(b.vehicle).toBeNull();
    Object.assign(b, {x: 700, y: 400});
    Object.assign(a, {x: ride.x, y: ride.y});
    stepVehicles(s);
    expect(a.vehicle?.type).toBe('jeep');
  });
});

describe('Contestants! Roll Out!', () => {
  it('parks a vehicle the room allows beside every standing contestant at a new room', () => {
    const s = testSim({perks: [null, null], cards: ['rollOut'], rooms: [tankOnly()]});
    s.room = s.rooms.get('gauntlet') ?? null;
    s.w.players[1]!.hp = 0;
    rollOut(s);
    expect(s.w.rides.map(r => [r.type, r.owner])).toEqual([['tank', 0]]);
    const none = testSim({cards: ['rollOut'], rooms: [tilt()]});
    none.room = none.rooms.get('tilt') ?? null;
    rollOut(none);
    expect(none.w.rides).toEqual([]);
    const off = testSim();
    rollOut(off);
    expect(off.w.rides).toEqual([]);
  });
});
