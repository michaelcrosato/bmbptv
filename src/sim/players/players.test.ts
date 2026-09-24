import {describe, expect, it} from 'vitest';
import {HALF_PI, NEUTRAL_INPUT, PI} from '../../core/core-api.ts';
import {roomRecord} from '../circuit/circuit.ts';
import {giveVehicle} from '../vehicles/vehicles.ts';
import {hitPlayer, placePlayersAtEntry, stepPlayers} from './players.ts';
import {eventsOf, fakeRoom, frame, stepN, testEnemy, testSim} from './player-test-kit.ts';

describe('movement', () => {
  it('walks 205 units a second, faster with the MOVE SPEED gift, and stops at the walls', () => {
    const s = testSim({perks: [null, null]}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    a.x = 100; b.x = 100; b.bonuses.speed = 0.1;
    stepN(s, 60, [frame({mx: 1}), frame({mx: 1})]);
    expect(a.x).toBeCloseTo(305, 0);
    expect(b.x).toBeCloseTo(325.5, 0);
    stepN(s, 600, [frame({mx: 1}), frame({mx: 1})]);
    expect(a.x).toBe(948);
    expect(a.stats.distance).toBeGreaterThan(800);
  });

  it('drives a jeep at once and eases a Huey up to speed', () => {
    const s = testSim({perks: [null, null]}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    const car = {hp: 1, maxHp: 1, vx: 0, vy: 0, heading: 0, aim: 0, walk: 0, hit: 0, flash: 0, ttl: 60,
      entryInvulnT: 0, entryInvulnMax: 1.5, shootT: 1};
    a.vehicle = {...car, type: 'jeep'}; b.vehicle = {...car, type: 'helicopter'};
    a.x = b.x = 200;
    stepN(s, 1, [frame({mx: 1}), frame({mx: 1})]);
    expect(a.vehicle.vx).toBe(230);
    expect(b.vehicle.vx).toBeCloseTo(12, 5);
    stepN(s, 60, [frame({mx: 1}), frame({mx: 1})]);
    expect(b.vehicle.vx).toBe(285);
  });

  it('lets a room change speed and collision through its hooks', () => {
    const room = fakeRoom('ice', {}, {playerSpeed: () => 0.5, afterMove: (_s, p) => { p.y = 100; }});
    const s = testSim({rooms: [room], room: 'ice'}), p = s.w.players[0];
    if (!p) throw new Error('player');
    p.x = 100;
    stepN(s, 60, [frame({mx: 1})]);
    expect(p.x).toBeCloseTo(202.5, 0);
    expect(p.y).toBe(100);
  });
});

describe('getting hit', () => {
  it('a shield takes one hit; the next real hit costs a life and resets the show', () => {
    const s = testSim(), p = s.w.players[0], e = testEnemy(s, 520, 280, 100);
    if (!p) throw new Error('player');
    p.shield = 12; p.weapon = 'rocket'; p.weaponT = 5; s.w.team.chain = 12; s.w.team.mult = 2;
    hitPlayer(s, p);
    expect(p.lives).toBe(3);
    expect(p.shield).toBe(0);
    expect(p.invuln).toBeCloseTo(1.2);
    hitPlayer(s, p);
    expect(p.lives).toBe(3);                     // hit grace
    p.invuln = 0;
    hitPlayer(s, p);
    expect(p.lives).toBe(2);
    expect(p.deadT).toBeCloseTo(0.85);
    expect(p.invuln).toBeCloseTo(3.8);
    expect(p.weapon).toBe('blaster');
    expect(s.w.team.chain).toBe(0);
    expect(s.w.team.mult).toBe(1);
    expect(s.w.team.freeze).toBeCloseTo(0.12);
    expect(e.hp).toBeCloseTo(100 - 3 - 20); // the shield's push-back, then the death blast
    expect(roomRecord(s).damageHits).toBe(2);
    expect(roomRecord(s).deaths).toBe(1);
  });

  it('ignores hits while protected, rolling or between fights, and does not count them', () => {
    const s = testSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    p.invulnerabilityT = 2;
    hitPlayer(s, p);
    p.invulnerabilityT = 0; p.rollT = 0.2;
    hitPlayer(s, p);
    p.rollT = 0; s.w.phase = 'intermission';
    hitPlayer(s, p);
    expect(p.lives).toBe(3);
    expect(roomRecord(s).damageHits).toBe(0);
  });

  it('lets the room absorb a hit after shields and armour', () => {
    const room = fakeRoom('halo', {}, {hitPlayer: () => true});
    const s = testSim({rooms: [room], room: 'halo'}), p = s.w.players[0];
    if (!p) throw new Error('player');
    hitPlayer(s, p);
    expect(p.lives).toBe(3);
    expect(roomRecord(s).damageHits).toBe(1);
  });

  it('respawns after the death pause at the spot farthest from enemies, with 6 s of protection', () => {
    const s = testSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    testEnemy(s, 480, 380); testEnemy(s, 220, 290); testEnemy(s, 480, 170); testEnemy(s, 480, 435);
    hitPlayer(s, p);
    stepN(s, 52, [frame()]);
    expect(p.deadT).toBeLessThanOrEqual(0);
    expect({x: p.x, y: p.y}).toEqual({x: 740, y: 290});
    expect(p.invulnerabilityT).toBeGreaterThan(5.9);
  });

  it('an out player waits, and the whole team out is noted', () => {
    const s = testSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    p.lives = 1;
    hitPlayer(s, p);
    expect(p.lives).toBe(0);
    expect(p.outSince).toBe(s.w.t);
  });
});

describe('vehicles and protection', () => {
  it('a vehicle takes the hit first: entry protection, then armour once, then the driver is ejected', () => {
    const s = testSim({tuning: {'vehicle.armor': 2}}), p = s.w.players[0];
    if (!p) throw new Error('player');
    giveVehicle(s, p, 'jeep');
    hitPlayer(s, p);
    expect(p.vehicle?.hp).toBe(2);                // 1.5 s of entry protection
    if (p.vehicle) p.vehicle.entryInvulnT = 0;
    hitPlayer(s, p);
    expect(p.vehicle?.hp).toBe(1);
    expect(p.invuln).toBeCloseTo(0.6);
    p.invuln = 0;
    hitPlayer(s, p);
    expect(p.vehicle).toBeNull();
    expect(p.lives).toBe(3);
    expect(p.invuln).toBeGreaterThanOrEqual(2);
    expect(roomRecord(s).damageHits).toBe(2);
  });

  it('tells only that player when the gold-star protection ends', () => {
    const s = testSim({perks: [null, null]}), a = s.w.players[0];
    if (!a) throw new Error('player');
    a.invulnerabilityT = 0.01;
    stepN(s, 1, [frame(), frame()]);
    expect(a.invulnerabilityT).toBe(0);
    expect(eventsOf(s, 'sound').filter(e => e.id === 'shield').map(e => e.pid)).toEqual([0]);
    expect(eventsOf(s, 'a11y').map(e => e.pid)).toEqual([0]);
    expect(eventsOf(s, 'fx').some(e => e.fx === 'float' && e.text === 'INVULNERABILITY ENDED')).toBe(true);
  });

  it('in a team, a lost life is a notice for everyone instead of the solo caption', () => {
    const s = testSim({perks: [null, null]}), b = s.w.players[1];
    if (!b) throw new Error('player');
    b.invuln = 0;
    hitPlayer(s, b);
    expect(eventsOf(s, 'notice').map(n => n.text)).toEqual(['P2 DOWN / 2 LIVES LEFT']);
    expect(eventsOf(s, 'caption').filter(c => !c.spoken).length).toBe(0); // only the crowd cheer's subtitle
  });
});

describe('touch aim assist', () => {
  it('with only the move stick, aims at the nearest target and fires', () => {
    const s = testSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    testEnemy(s, 480, 180); testEnemy(s, 700, 280);
    stepN(s, 1, [frame({auto: true})]);
    expect(p.aim).toBeCloseTo(-HALF_PI, 5);
    expect(s.w.bullets.length).toBe(1);
  });

  it('with the aim stick, pulls 65% toward a target inside the cone and ignores ones outside it', () => {
    const s = testSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    testEnemy(s, 680, 280 + 200 * Math.tan(0.1));
    stepN(s, 1, [frame({aim: 0, fire: true, auto: true})]);
    expect(p.aim).toBeCloseTo(0.065, 3);
    stepN(s, 1, [frame({aim: PI, fire: true, auto: true})]);
    expect(p.aim).toBeCloseTo(PI, 3);
  });

  it('skips targets the room hides', () => {
    const room = fakeRoom('dark', {}, {canTarget: (_s, _p, e) => e.type !== 'cloaked'});
    const s = testSim({rooms: [room], room: 'dark'}), p = s.w.players[0];
    if (!p) throw new Error('player');
    testEnemy(s, 480, 230, 5, 'cloaked'); testEnemy(s, 600, 280);
    stepN(s, 1, [frame({auto: true})]);
    expect(p.aim).toBeCloseTo(0, 5);
  });
});

describe('input frames and doors', () => {
  it('uses a press once even when later frames are missing', () => {
    const s = testSim({perks: ['H']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    stepPlayers(s, [frame({action: 1, mx: 1})]);
    expect(p.rollCD).toBe(3);
    for (let i = 0; i < 240; i++) stepPlayers(s, []);
    expect(p.rollCD).toBe(0);
    expect(p.rollT).toBe(0);
    expect(eventsOf(s, 'fx').some(e => e.fx === 'float' && e.text === 'ROLL READY')).toBe(true);
  });

  it('spreads the team along the door and revives out players there', () => {
    const s = testSim({perks: [null, null, null]}), [a, b, c] = s.w.players;
    if (!a || !b || !c) throw new Error('players');
    b.lives = 0; b.outSince = 1; b.weapon = 'rocket';
    placePlayersAtEntry(s, 0);
    expect([a.x, b.x, c.x]).toEqual([448, 480, 512]);
    expect([a.y, b.y, c.y]).toEqual([113, 113, 113]);
    expect(b.lives).toBe(1);
    expect(b.outSince).toBe(-1);
    expect(b.invulnerabilityT).toBe(6);
    expect(a.invuln).toBeGreaterThanOrEqual(2.5);
    expect(s.w.circuit.doorLock).toBe(1);
  });

  it('names the player whose gun made each shot sound, so co-op gun sounds are rate-limited per player', () => {
    const s = testSim({perks: [null, null]});
    stepN(s, 1, [frame({aim: 0, fire: true}), frame({aim: 0, fire: true})]);
    expect(eventsOf(s, 'sound').filter(e => e.id === 'shot').map(e => e.by)).toEqual([0, 1]);
  });
});

describe('the frame a player keeps', () => {
  it('is its own copy and never -0, whatever the caller passed (a recorded or sent frame carries 0)', () => {
    const s = testSim({perks: [null, null]}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    const shared = Object.freeze({...NEUTRAL_INPUT, mx: -0, my: -0, aim: -0}); // one frozen frame for both
    stepPlayers(s, [shared, shared]);
    expect([a.input.mx, a.input.my, a.input.aim, b.input.mx].every(v => Object.is(v, 0))).toBe(true);
    expect(a.input === shared || a.input === b.input || Object.isFrozen(a.input)).toBe(false);
  });
});
