import {describe, expect, it} from 'vitest';
import {lineText} from '../../lang/lang-api.ts';
import {emitShot} from '../bullets/bullets.ts';
import {damageEnemy} from '../combat/combat.ts';
import {spawnEnemy} from '../enemies/enemies.ts';
import {collect, pickupRange, prizePayout, spawnPickup, stepPickups} from '../pickups/pickups.ts';
import {walkSpeed} from '../players/movement.ts';
import {fakeRoom, testEnemy, testSim} from '../players/player-test-kit.ts';
import {giveVehicle, stepVehicles} from '../vehicles/vehicles.ts';
import {pickupSpecialWeapon, weaponLabel} from '../weapons/weapons.ts';
import type {Pickup, Player} from '../world/world-types.ts';

function take(s: ReturnType<typeof testSim>, p: Player, type: string): void {
  collect(s, p, spawnPickup(s, type, p.x, p.y) as Pickup);
}

describe('Pilot', () => {
  it('a vehicle never runs out of time and takes 1 more hit; vehicles it damages leave the keys more often', () => {
    const s = testSim({perks: ['pilot', null], tuning: {'vehicle.chance': 0, 'ability.pilotChance': 1}});
    const [p, n] = s.w.players;
    if (!p || !n) throw new Error('players');
    giveVehicle(s, p, 'jeep'); giveVehicle(s, n, 'jeep');
    expect([p.vehicle?.hp, n.vehicle?.hp]).toEqual([4, 3]);
    for (let i = 0; i < 120; i++) stepVehicles(s);
    expect(p.vehicle?.ttl).toBe(20);
    expect(n.vehicle?.ttl).toBeCloseTo(18);
    expect(lineText(weaponLabel(s, p))).toBe('JEEP / ∞');
    const a = testEnemy(s, 700, 280, 5, 'jeep'), b = testEnemy(s, 700, 420, 5, 'jeep');
    damageEnemy(s, a, 3, {owner: 0}); damageEnemy(s, b, 3, {owner: 1});
    expect([a.claimable, b.claimable]).toEqual([true, false]);
  });
});

describe('Time, What Is Time?', () => {
  it('vehicles, shields, the gold star and special weapons last 5 s longer', () => {
    const s = testSim({perks: ['timeWarp', null]}), [t, n] = s.w.players;
    if (!t || !n) throw new Error('players');
    giveVehicle(s, t, 'jeep');
    expect(t.vehicle?.ttl).toBe(25);
    t.vehicle = null;
    for (const q of [t, n]) { take(s, q, 'shield'); take(s, q, 'invulnerability'); }
    expect([t.shield - n.shield, t.invulnerabilityT - n.invulnerabilityT]).toEqual([5, 5]);
    pickupSpecialWeapon(s, t, 'laser');
    expect(t.weaponMax).toBe(12);
  });

  it('slows enemies and their shots by a quarter while its wearer is in the show, and not where perks are off', () => {
    const plain = testSim(), slow = testSim({perks: ['timeWarp']});
    const [a, b] = [spawnEnemy(plain, 'grunt', 0), spawnEnemy(slow, 'grunt', 0)];
    expect((b?.speed ?? 0) / (a?.speed ?? 1)).toBeCloseTo(0.75);
    emitShot(slow, 100, 100, 100, 40);
    expect([slow.w.shots[0]?.vx, slow.w.shots[0]?.vy]).toEqual([75, 30]);
    const themed = fakeRoom('tilt', {perksOff: true});
    const off = testSim({perks: ['timeWarp'], rooms: [themed], room: 'tilt'});
    off.room = themed;
    emitShot(off, 100, 100, 100, 0);
    expect(off.w.shots[0]?.vx).toBe(100);
  });
});

describe('reach, speed and payouts', () => {
  it('Magneto pulls from six times as far; Deep Pockets draws a Bingo in from 25% farther', () => {
    const s = testSim({perks: ['magneto', 'deepPockets', null]}), [m, d, n] = s.w.players;
    if (!m || !d || !n) throw new Error('players');
    Object.assign(m, {x: 100, y: 450}); Object.assign(d, {x: 200, y: 280}); Object.assign(n, {x: 700, y: 280});
    expect([pickupRange(s, m), pickupRange(s, n)]).toEqual([330, 55]);
    const near = spawnPickup(s, 'nuke', 200, 340) as Pickup, other = spawnPickup(s, 'nuke', 700, 340) as Pickup;
    stepPickups(s);
    expect([near.y < 340, other.y]).toEqual([true, 340]);
  });

  it('speed and prize perks change walking speed and every payout', () => {
    const s = testSim({perks: ['speedster', 'speedrunner', 'crowdFavorite', 'coliseum']});
    const [a, b, c, d] = s.w.players as [Player, Player, Player, Player];
    expect([walkSpeed(s, a), walkSpeed(s, b)]).toEqual([246, 410]);
    expect([prizePayout(s, c, 1000), prizePayout(s, d, 1000), prizePayout(s, a, 1000)]).toEqual([1500, 3000, 1000]);
    d.perks = ['iAmHim'];
    expect(prizePayout(s, d, 1000)).toBe(500);
  });
});
