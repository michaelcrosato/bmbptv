import {describe, expect, it} from 'vitest';
import {lineText} from '../../lang/lang-api.ts';
import {roomRecord} from '../circuit/circuit.ts';
import {stepEnemies} from '../enemies/enemies.ts';
import {hitPlayer} from '../players/players.ts';
import {eventsOf, fakeRoom, frame, stepN, testEnemy, testSim} from '../players/player-test-kit.ts';
import {bonusValue} from '../rewards/rewards.ts';
import type {Sim} from '../sim-types.ts';
import type {BoostId, Player} from '../world/world-types.ts';
import {canUsePerkAction, perkButton, useWipe} from './perks.ts';
import {PERK_IDS, PERKS} from './perks.data.ts';

// The touch perk button as players read it.
function button(s: Sim, p: Player): {label: string; aria: string; enabled: boolean} | null {
  const b = perkButton(s, p);
  return b && {label: lineText(b.label), aria: lineText(b.aria), enabled: b.enabled};
}

const press = () => frame({action: 1});
const shot = (id: number, x: number, y: number) =>
  ({id, x, y, vx: 0, vy: 0, t: 5, r: 4, type: 'normal', source: 'enemy', dead: false});

describe('every perk\'s stats and Health', () => {
  it('adds each perk\'s bonuses and penalties to the totals, and its Health from the start (1 HP at least)', () => {
    const boosts: BoostId[] = ['damage', 'rate', 'ammo', 'speed', 'prize', 'specialization', 'luck', 'magnet'];
    for (const id of PERK_IDS) {
      const s = testSim({perks: [id]}), p = s.w.players[0]!, spec = PERKS[id];
      for (const k of boosts) {
        const want = spec.stats?.[k] ?? 0;
        expect([id, k, bonusValue(s, p, k)]).toEqual([id, k, k === 'luck' ? Math.min(100, want) : want]);
      }
      expect([id, p.maxHp]).toEqual([id, Math.max(1, 3 + (spec.hp ?? 0))]);
    }
  });
});

describe('Deep Pockets', () => {
  it('stores a Bingo picked up while its pocket is empty; a full pocket, or no pocket, sets it off', () => {
    const s = testSim({perks: ['deepPockets', null]}), [a, n] = s.w.players;
    if (!a || !n) throw new Error('players');
    expect(a.wipes).toBe(0);
    expect(button(s, a)).toMatchObject({label: 'BINGO 0', enabled: false});
    expect(useWipe(s, a, true)).toBe(true);
    expect([a.wipes, a.stats.wipes]).toEqual([1, 0]);
    useWipe(s, a, true);
    expect([a.wipes, a.stats.wipes]).toEqual([1, 1]);
    useWipe(s, n, true);
    expect(n.stats.wipes).toBe(1);
  });

  it('Space sets off the stored Bingo: the screen clears, it counts against the room and cools down', () => {
    const s = testSim({perks: ['deepPockets']}), p = s.w.players[0], e = testEnemy(s, 700, 400, 9, 'tank');
    if (!p) throw new Error('player');
    p.wipes = 1;
    expect(button(s, p)).toEqual({label: 'BINGO 1', aria: 'Set off your stored Bingo', enabled: true});
    s.w.shots.push(shot(99, 500, 300));
    stepN(s, 1, [press()]);
    expect([p.wipes, e.dead, s.w.shots[0]?.dead, roomRecord(s).wipes]).toEqual([0, true, true, 1]);
    expect(p.wipeCD).toBeCloseTo(0.8);
    expect(p.invuln).toBeGreaterThanOrEqual(1.1);
  });

  it('hits as hard in co-op as in solo, and a Bingo while the House rolls in fails no secret', () => {
    const s = testSim({perks: ['deepPockets', null, null]}), p = s.w.players[0], e = testEnemy(s, 700, 400, 60, 'tank');
    if (!p) throw new Error('player');
    p.wipes = 1;
    stepN(s, 1, [press(), frame(), frame()]);
    expect(e.dead).toBe(true);
    const h = testSim({perks: ['deepPockets'], phase: 'bossIntro'}), q = h.w.players[0];
    if (!q) throw new Error('player');
    q.wipes = 1;
    stepN(h, 1, [press()]);
    expect([q.wipes, q.stats.wipes, roomRecord(h).wipes]).toEqual([0, 1, 0]);
  });
});

describe('I am Samus', () => {
  it('rolls 23 steps at 560 units a second, untouchable, without firing, then recharges in 3 s', () => {
    const s = testSim({perks: ['samus']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    p.x = 200;
    stepN(s, 1, [frame({action: 1, mx: 1, fire: true})]);
    stepN(s, 30, [frame({fire: true})]);
    expect(p.x).toBeCloseTo(200 + 23 * 560 / 60, 0);
    expect(p.stats.shots).toBeGreaterThan(0);
    expect(p.rollCD).toBeCloseTo(2.5, 5);
    expect(canUsePerkAction(s, p)).toBe(false);
    expect(button(s, p)?.label).toBe('2.5s');
  });

  it('rolls away from a hit without it counting, and the roll-ready call goes to the roller only', () => {
    const s = testSim({perks: ['samus', null]}), [h] = s.w.players;
    if (!h) throw new Error('player');
    stepN(s, 1, [frame({action: 1, mx: 1}), frame()]);
    hitPlayer(s, h);
    expect(h.hp).toBe(3);
    expect(roomRecord(s).damageHits).toBe(0);
    expect(eventsOf(s, 'sound').find(e => e.id === 'click')?.pid).toBe(0);
    stepN(s, 180, [frame(), frame()]);
    expect(eventsOf(s, 'a11y').filter(e => e.text.id === 'perk.fx.roll_ready_a11y').map(e => e.pid)).toEqual([0]);
  });
});

describe('Heretic', () => {
  it('chains lightning from enemy to enemy, hurting and stunning each, then recharges in 10 s', () => {
    const s = testSim({perks: ['heretic']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    const a = testEnemy(s, 650, 280, 50), b = testEnemy(s, 800, 280, 50), far = testEnemy(s, 200, 280, 50);
    stepN(s, 1, [press()]);
    expect([a.hp, b.hp, far.hp]).toEqual([44, 44, 50]);
    expect([a.stunT, b.stunT, far.stunT]).toEqual([1, 1, 0]);
    expect(eventsOf(s, 'fx').filter(e => e.fx === 'bolt')).toHaveLength(2);
    expect(p.zapCD).toBeCloseTo(10);
    expect(button(s, p)).toMatchObject({label: '10s', aria: 'Cast chain lightning', enabled: false});
    stepN(s, 601, [frame()]);
    expect(button(s, p)).toMatchObject({label: 'ZAP', enabled: true});
  });

  it('waits when no enemy is in reach, and a stunned enemy stands still and holds its fire', () => {
    const s = testSim({perks: ['heretic']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    stepN(s, 1, [press()]);
    expect(p.zapCD).toBe(0);
    expect(eventsOf(s, 'caption').some(e => e.text.id === 'perk.fx.zap_nothing')).toBe(true);
    const g = testEnemy(s, 700, 280, 50, 'gunner');
    Object.assign(g, {speed: 60, shootT: 0});
    stepN(s, 1, [press()]);
    for (let i = 0; i < 50; i++) stepEnemies(s);
    expect([g.x, s.w.shots.length]).toEqual([700, 0]);
    for (let i = 0; i < 30; i++) stepEnemies(s);
    expect(g.x).not.toBe(700);
  });
});

describe('perks switched off', () => {
  it('do nothing in a themed room and freeze their timers; their stats go too, their Health stays', () => {
    const themed = fakeRoom('tilt', {perksOff: true});
    const s = testSim({perks: ['samus'], rooms: [themed], room: 'tilt'}), p = s.w.players[0];
    if (!p) throw new Error('player');
    s.room = themed;
    p.rollCD = 2;
    stepN(s, 30, [press()]);
    expect([p.rollT, p.rollCD, perkButton(s, p)]).toEqual([0, 2, null]);
    p.perks = ['iAmHim'];
    expect(bonusValue(s, p, 'damage')).toBe(0);
    s.w.circuit.current = 'money'; s.room = null;
    expect(bonusValue(s, p, 'damage')).toBe(1);
  });

  it('greys the button while the controls are held', () => {
    const s = testSim({perks: ['samus']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    expect(canUsePerkAction(s, p)).toBe(true);
    s.w.broadcast.lock = 5;
    expect(button(s, p)).toMatchObject({label: 'ROLL', enabled: false});
    stepN(s, 1, [press()]);
    expect(p.rollCD).toBe(0);
  });
});
