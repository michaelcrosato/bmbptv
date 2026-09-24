import {describe, expect, it} from 'vitest';
import {roomRecord} from '../circuit/circuit.ts';
import {hitPlayer} from '../players/players.ts';
import {eventsOf, fakeRoom, frame, stepN, testEnemy, testSim} from '../players/player-test-kit.ts';
import {pickupSpecialWeapon} from '../weapons/weapons.ts';
import type {Pickup} from '../world/world-types.ts';
import {canUsePerkAction, giftMultiplier, perkStatus, STARTING_PERKS, useWipe} from './perks.ts';

const press = () => frame({action: 1});

function item(id: number, x: number, y: number, type = 'cash'): Pickup {
  return {id, type, x, y, t: 10, max: 10, bob: 0, collected: false, owner: -1};
}

describe('Wipe Pocket (A)', () => {
  it('starts with one wipe; Space clears the screen, counts against the room and cools down', () => {
    const s = testSim({perks: ['A']}), p = s.w.players[0], e = testEnemy(s, 700, 400, 9, 'tank');
    if (!p) throw new Error('player');
    expect(p.wipes).toBe(1);
    expect(perkStatus(s, p)).toEqual({status: 'WIPE 1/1', button: 'USE WIPE', aria: 'Use stored screen wipe'});
    s.w.shots.push({id: 99, x: 500, y: 300, vx: 0, vy: 0, t: 5, r: 4, type: 'normal', source: 'enemy', dead: false});
    stepN(s, 1, [press()]);
    expect(p.wipes).toBe(0);
    expect(e.dead).toBe(true);
    expect(s.w.shots[0]?.dead).toBe(true);
    expect(roomRecord(s).wipes).toBe(1);
    expect(p.wipeCD).toBeCloseTo(0.8);
    expect(p.invuln).toBeGreaterThanOrEqual(1.1);
  });

  it('stores a wipe pickup while the pocket has room and sets it off when full; other perks always set it off', () => {
    const s = testSim({perks: ['A', 'C']}), [a, c] = s.w.players;
    if (!a || !c) throw new Error('players');
    a.wipes = 0;
    expect(useWipe(s, a, true)).toBe(true);
    expect(a.wipes).toBe(1);
    expect(a.stats.wipes).toBe(0);
    useWipe(s, a, true);
    expect(a.wipes).toBe(1);
    expect(a.stats.wipes).toBe(1);
    useWipe(s, c, true);
    expect(c.stats.wipes).toBe(1);
  });

  it('hits as hard in co-op as in solo: the damage scales with the team', () => {
    const s = testSim({perks: ['A', null, null]}), p = s.w.players[0], e = testEnemy(s, 700, 400, 60, 'tank');
    if (!p) throw new Error('player');
    stepN(s, 1, [press(), frame(), frame()]);
    expect(e.dead).toBe(true);
  });
});

describe('Two-Gun Act (B), Pull (C), Tactical Roll (H)', () => {
  it('throws the equipped special and swaps in the reserve', () => {
    const s = testSim({perks: ['B']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'laser');
    pickupSpecialWeapon(s, p, 'rocket');
    stepN(s, 1, [press()]);
    expect(p.weapon).toBe('rocket');
    expect(p.storedWeapon).toBeNull();
    const thrown = s.w.bullets.find(b => b.type === 'tossed');
    expect(thrown?.weapon).toBe('laser');
    expect(thrown?.damage).toBe(9);
  });

  it('pulls every item in range at once, with a range that grows with PULL RANGE, then recharges in 10 s', () => {
    const s = testSim({perks: ['C', 'C']}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    b.x = 200; b.bonuses.magnet = 0.5;
    s.w.pickups.push(item(1, 540, 280), item(2, 700, 280), item(3, 300, 280));
    stepN(s, 1, [press(), press()]);
    expect(s.w.pickups.filter(i => i.collected).map(i => i.id)).toEqual([1, 3]);
    expect(a.pullCD).toBeCloseTo(10);
    expect(perkStatus(s, a).button).toBe('10s');
    stepN(s, 601, [frame(), frame()]);
    expect(a.pullCD).toBe(0);
    expect(a.pullReadyT).toBeGreaterThan(0);
  });

  it('rolls 23 steps at 560 units a second, untouchable, without firing', () => {
    const s = testSim({perks: ['H']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    p.x = 200;
    stepN(s, 1, [frame({action: 1, mx: 1, fire: true})]);
    stepN(s, 30, [frame({fire: true})]);
    expect(p.x).toBeCloseTo(200 + 23 * 560 / 60, 0);
    expect(p.stats.shots).toBeGreaterThan(0);
    expect(p.rollCD).toBeCloseTo(2.5, 5);
    expect(canUsePerkAction(s, p)).toBe(false);
  });
});

describe('perks switched off, Double Deal', () => {
  it('does nothing in a themed room and freezes the timers there', () => {
    const themed = fakeRoom('tilt', {perksOff: true});
    const s = testSim({perks: ['H'], rooms: [themed], room: 'tilt'}), p = s.w.players[0];
    if (!p) throw new Error('player');
    s.room = themed;
    p.rollCD = 2;
    stepN(s, 30, [press()]);
    expect(p.rollT).toBe(0);
    expect(p.rollCD).toBe(2);
    expect(perkStatus(s, p).status).toBe('STARTING PERKS OFF');
    expect(giftMultiplier(s, p)).toBe(1);
  });

  it('doubles sponsor gifts with perk G', () => {
    const s = testSim({perks: ['G', null]}), [g, n] = s.w.players;
    if (!g || !n) throw new Error('players');
    expect(giftMultiplier(s, g)).toBe(2);
    expect(giftMultiplier(s, n)).toBe(1);
  });
});

describe('perk rules the owner would notice', () => {
  it('throws only where thrown guns fly, with the DAMAGE gift and the Dev multiplier', () => {
    const s = testSim({perks: ['B'], phase: 'bonus', tuning: {'player.damage': 2}}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'laser');
    pickupSpecialWeapon(s, p, 'rocket');
    expect(canUsePerkAction(s, p)).toBe(false);
    stepN(s, 1, [press()]);
    expect(p.storedWeapon).toBe('rocket');   // nothing thrown in a prize room
    s.w.phase = 'combat';
    p.bonuses.damage = 0.5;
    stepN(s, 1, [press()]);
    expect(p.weapon).toBe('rocket');
    expect(s.w.bullets.find(b => b.type === 'tossed')?.damage).toBeCloseTo(9 * 1.5 * 2);
  });

  it('pulls past the magnet everywhere: prize rooms reach farther, and the flash ring shows the reach', () => {
    const s = testSim({perks: ['C'], phase: 'bonus'}), p = s.w.players[0];
    if (!p) throw new Error('player');
    s.w.pickups.push(item(1, 480 + 85, 280), item(2, 480 + 95, 280));
    stepN(s, 1, [press()]);
    expect(s.w.pickups.filter(i => i.collected).map(i => i.id)).toEqual([1]);
    expect(p.pullReach).toBeCloseTo(71.25 * 69 / 55);
  });

  it('a wipe while the House rolls in does not fail the no-wipe secret', () => {
    const s = testSim({perks: ['A'], phase: 'bossIntro'}), p = s.w.players[0];
    if (!p) throw new Error('player');
    stepN(s, 1, [press()]);
    expect(p.wipes).toBe(0);
    expect(p.stats.wipes).toBe(1);
    expect(roomRecord(s).wipes).toBe(0);
  });

  it('greys the perk button while the controls are held, and labels it for screen readers', () => {
    const s = testSim({perks: ['C', 'D']}), [c, d] = s.w.players;
    if (!c || !d) throw new Error('players');
    expect(canUsePerkAction(s, c)).toBe(true);
    s.w.broadcast.lock = 5;
    expect(canUsePerkAction(s, c)).toBe(false);
    stepN(s, 1, [press(), frame()]);
    expect(c.pullCD).toBe(0);
    expect(perkStatus(s, c).aria).toBe('Instantly pull in items inside the flash range');
    expect(perkStatus(s, d).aria).toBe(STARTING_PERKS.D.hint);
  });

  it('rolls away from a hit without it counting, and the roll-ready call goes to the roller only', () => {
    const s = testSim({perks: ['H', null]}), [h] = s.w.players;
    if (!h) throw new Error('player');
    stepN(s, 1, [frame({action: 1, mx: 1}), frame()]);
    hitPlayer(s, h);
    expect(h.lives).toBe(3);
    expect(roomRecord(s).damageHits).toBe(0);
    expect(eventsOf(s, 'sound').find(e => e.id === 'click')?.pid).toBe(0);
    stepN(s, 180, [frame(), frame()]);
    expect(eventsOf(s, 'a11y').filter(e => e.text === 'Tactical roll ready.').map(e => e.pid)).toEqual([0]);
  });
});
