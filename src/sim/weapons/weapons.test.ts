import {describe, expect, it} from 'vitest';
import {HALF_PI} from '../../core/core-api.ts';
import {switchRoomPerks} from '../perks/perks.ts';
import {hitPlayer} from '../players/players.ts';
import {eventsOf, fakeRoom, frame, stepN, testEnemy, testSim} from '../players/player-test-kit.ts';
import type {Bullet} from '../world/world-types.ts';
import {extendWeaponGift, pickupSpecialWeapon, rocketBlast, tickSpecialWeapons, weaponLabel} from './weapons.ts';

const fire = (aim = 0) => frame({aim, fire: true});

describe('cadence and shot patterns', () => {
  it('fires the blaster every 7 steps (9 shots in a second), faster with FIRE RATE', () => {
    const s = testSim({perks: [null, null]}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    b.bonuses.rate = 0.4;
    stepN(s, 60, [fire(), fire()]);
    expect(a.stats.shots).toBe(9);
    expect(b.stats.shots).toBe(12);
  });

  it('spreads 5 pellets evenly, 7 at Specialist level 2', () => {
    const s = testSim({perks: ['F']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'spread');
    stepN(s, 1, [fire()]);
    const angles = s.w.bullets.map(b => b.angle);
    expect(angles.length).toBe(5);
    expect(angles[0]).toBeCloseTo(-0.26);
    expect(angles[4]).toBeCloseTo(0.26);
    s.w.bullets.length = 0;
    expect(pickupSpecialWeapon(s, p, 'spread')).toBe('SPREAD SHOT / LV 2');
    stepN(s, 1, [fire()]);
    expect(s.w.bullets.length).toBe(7);
  });

  it('alternates the rapid-fire barrels for each player on their own', () => {
    const s = testSim({perks: [null, null]}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    pickupSpecialWeapon(s, a, 'rapid'); pickupSpecialWeapon(s, b, 'rapid');
    stepN(s, 8, [fire(HALF_PI), fire(HALF_PI)]);
    const mine = s.w.bullets.filter(q => q.owner === 0).map(q => Math.sign(q.x - 480));
    expect(mine.length).toBe(2);
    expect(mine[0]).toBe(-mine[1]!);
  });

  it('makes piercing lasers and rockets whose blast grows with the level', () => {
    const s = testSim({perks: ['F']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'laser');
    pickupSpecialWeapon(s, p, 'laser');
    stepN(s, 1, [fire()]);
    expect(s.w.bullets.length).toBe(2);
    expect(s.w.bullets[0]?.pierce).toBeGreaterThan(100);
    const rocket = {level: 2, blastScale: 1} as Bullet;
    expect(rocketBlast(s, rocket)).toBeCloseTo(61 * 1.3);
  });

  it('hits the first enemy along the minigun ray; level 2 pierces a second', () => {
    const s = testSim({perks: ['F']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    const near = testEnemy(s, 560, 280, 100), far = testEnemy(s, 700, 280, 100);
    pickupSpecialWeapon(s, p, 'minigun');
    stepN(s, 1, [fire()]);
    expect(near.hp).toBeCloseTo(100 - 1.12);
    expect(far.hp).toBe(100);
    pickupSpecialWeapon(s, p, 'minigun');
    stepN(s, 3, [fire()]);
    expect(far.hp).toBeCloseTo(100 - 1.12);
    expect(eventsOf(s, 'fx').filter(e => e.fx === 'tracer').length).toBe(3);
  });

  it('burns enemies inside the flame cone and misses the ones behind', () => {
    const s = testSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    const front = testEnemy(s, 600, 300, 100), back = testEnemy(s, 380, 280, 100);
    pickupSpecialWeapon(s, p, 'flame');
    stepN(s, 1, [fire()]);
    expect(front.hp).toBeCloseTo(100 - 0.62);
    expect(front.burnT).toBeCloseTo(1.65);
    expect(front.burnDmg).toBeCloseTo(2.4);
    expect(back.hp).toBe(100);
    expect(p.stats.hits).toBe(1);
  });
});

describe('special weapon time', () => {
  it('lasts 7 s of fighting, freezes between fights, then falls back to the blaster', () => {
    const s = testSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'spread');
    stepN(s, 300, [frame()]);
    expect(p.weaponT).toBeCloseTo(2, 5);
    s.w.phase = 'intermission';
    stepN(s, 600, [frame()]);
    expect(p.weaponT).toBeCloseTo(2, 5);
    s.w.phase = 'combat';
    stepN(s, 121, [frame()]);
    expect(p.weapon).toBe('blaster');
  });

  it('Forever Armed never runs out; the GUN TIME gift tops up what you hold', () => {
    const s = testSim({perks: ['D', null]}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    pickupSpecialWeapon(s, a, 'laser'); pickupSpecialWeapon(s, b, 'laser');
    stepN(s, 60, [frame(), frame()]);
    expect(a.weaponT).toBe(7);
    expect(weaponLabel(s, a)).toBe('LASER ∞');
    b.bonuses.ammo = 2.5;
    extendWeaponGift(s, b, 'ammo', 2.5);
    expect(b.weaponT).toBeCloseTo(8.5, 5);
    expect(b.weaponMax).toBeCloseTo(9.5, 5);
  });

  it('Triple Threat: three specials at half time fire together; a fourth replaces the oldest', () => {
    const s = testSim({perks: ['E']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    expect(pickupSpecialWeapon(s, p, 'spread')).toBe('SPREAD SHOT ADDED');
    pickupSpecialWeapon(s, p, 'rapid');
    pickupSpecialWeapon(s, p, 'laser');
    expect(p.weaponSlots.map(q => q.max)).toEqual([3.5, 3.5, 3.5]);
    stepN(s, 1, [fire()]);
    expect(new Set(s.w.bullets.map(q => q.weapon))).toEqual(new Set(['spread', 'rapid', 'laser']));
    expect(pickupSpecialWeapon(s, p, 'rapid')).toBe('RAPID FIRE REFRESHED');
    pickupSpecialWeapon(s, p, 'rocket');
    expect(p.weaponSlots.map(q => q.type)).toEqual(['rapid', 'laser', 'rocket']);
    expect(weaponLabel(s, p)).toBe('RAPID 4s + LASER 4s + ROCKETS 4s');
  });

  it('Two-Gun Act stores a second special and brings it out when the first runs out', () => {
    const s = testSim({perks: ['B']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'spread');
    expect(pickupSpecialWeapon(s, p, 'rocket')).toBe('ROCKETS STORED');
    for (let i = 0; i < 421; i++) tickSpecialWeapons(s, p);
    expect(p.weapon).toBe('rocket');
    expect(p.weaponT).toBe(7);
    expect(p.storedWeapon).toBeNull();
  });

  it('keeps the gun in hand through a perks-off room\'s door, and puts Triple Threat\'s other slots aside', () => {
    const themed = fakeRoom('tilt', {perksOff: true});
    const s = testSim({perks: ['E'], rooms: [themed]}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'spread'); pickupSpecialWeapon(s, p, 'laser');
    s.w.circuit.current = 'tilt'; s.room = themed;
    switchRoomPerks(s, 'money');
    expect(p.weapon).toBe('spread');
    expect(p.weaponT).toBe(3.5);
    expect(p.weaponSlots).toEqual([]);
    s.w.circuit.current = 'motor'; s.room = null;
    switchRoomPerks(s, 'tilt');
    expect(p.weaponSlots.map(q => q.type)).toEqual(['spread', 'laser']);
    expect(p.savedInventory).toBeNull();
  });
});

describe('weapon rules the owner would notice', () => {
  it('Two-Gun Act refreshes the gun in hand instead of storing a second copy', () => {
    const s = testSim({perks: ['B']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'laser');
    stepN(s, 120, [frame()]);
    expect(pickupSpecialWeapon(s, p, 'laser')).toBe('LASER');
    expect(p.storedWeapon).toBeNull();
    expect(p.weaponT).toBe(7);
  });

  it('Two-Gun Act restocks the reserve when the pickup matches it, keeping the gun in hand', () => {
    const s = testSim({perks: ['B']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'rocket');
    pickupSpecialWeapon(s, p, 'spread');
    p.storedWeaponT = 2;
    stepN(s, 60, [frame()]);
    expect(pickupSpecialWeapon(s, p, 'spread')).toBe('SPREAD SHOT RESTOCKED');
    expect(p.weapon).toBe('rocket');
    expect(p.weaponT).toBeCloseTo(6);
    expect([p.storedWeapon, p.storedWeaponT]).toEqual(['spread', 7]);
    expect(pickupSpecialWeapon(s, p, 'laser')).toBe('LASER');    // a third gun still replaces the one in hand
    expect(p.storedWeapon).toBe('spread');
  });

  it('rockets hit harder per Specialist level; DAMAGE, FIRE RATE and SPECIALIST shape every gun', () => {
    const s = testSim({perks: ['F', null]}), [f, n] = s.w.players, e = testEnemy(s, 700, 280, 100);
    if (!f || !n) throw new Error('players');
    pickupSpecialWeapon(s, f, 'rocket');
    pickupSpecialWeapon(s, f, 'rocket');
    Object.assign(n.bonuses, {damage: 0.5, rate: 0.25, specialization: 0.25});
    pickupSpecialWeapon(s, n, 'minigun');
    expect(n.weaponMax).toBeCloseTo(7 * 1.25);
    stepN(s, 1, [fire(), fire()]);
    expect(s.w.bullets.find(b => b.owner === f.pid)?.damage).toBeCloseTo(5.5 * 1.25);
    expect(n.fireT).toBeCloseTo(0.042 / 1.25 / 1.25);
    expect(e.hp).toBeCloseTo(100 - 1.12 * 1.5);
  });

  it('the minigun ray passes through enemies the room says cannot be shot', () => {
    const room = fakeRoom('fog', {}, {shootable: (_s, e) => e.type !== 'ghost'});
    const s = testSim({rooms: [room], room: 'fog'}), p = s.w.players[0];
    if (!p) throw new Error('player');
    const ghost = testEnemy(s, 560, 280, 100, 'ghost'), real = testEnemy(s, 700, 280, 100);
    pickupSpecialWeapon(s, p, 'minigun');
    stepN(s, 1, [fire()]);
    expect(ghost.hp).toBe(100);
    expect(real.hp).toBeCloseTo(100 - 1.12);
  });

  it('the House blocks the minigun ray, except during a phase break (as it does bullets)', () => {
    const s = testSim({phase: 'boss'}), p = s.w.players[0], e = testEnemy(s, 760, 280, 100);
    if (!p) throw new Error('player');
    const boss = {x: 600, y: 280, r: 56, dead: false, transitionT: 0} as NonNullable<typeof s.w.boss>;
    s.w.boss = boss;
    pickupSpecialWeapon(s, p, 'minigun');
    stepN(s, 1, [fire()]);
    expect(e.hp).toBe(100);
    boss.transitionT = 1;
    stepN(s, 3, [fire()]);
    expect(e.hp).toBeCloseTo(100 - 1.12);
  });

  it('fires silently in the title demo', () => {
    const s = testSim({phase: 'demo'});
    Object.assign(s.w.config, {kind: 'demo'});
    stepN(s, 1, [fire()]);
    expect(s.w.bullets.length).toBe(1);
    expect(eventsOf(s, 'sound').length).toBe(0);
  });

  it('going down in a perks-off room forfeits the extras put aside at its door', () => {
    const themed = fakeRoom('tilt', {perksOff: true});
    const s = testSim({perks: ['B'], rooms: [themed]}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'spread'); pickupSpecialWeapon(s, p, 'rocket');
    s.w.circuit.current = 'tilt'; s.room = themed;
    switchRoomPerks(s, 'money');
    expect([p.weapon, p.storedWeapon, p.savedInventory?.storedWeapon]).toEqual(['spread', null, 'rocket']);
    p.hp = 1;
    hitPlayer(s, p);
    s.w.circuit.current = 'motor'; s.room = null;
    switchRoomPerks(s, 'tilt');
    expect([p.weapon, p.storedWeapon]).toEqual(['blaster', null]);
  });
});
