import {describe, expect, it} from 'vitest';
import {HALF_PI} from '../../core/core-api.ts';
import {stepBullets} from '../bullets/bullets.ts';
import {frame, stepN, testEnemy, testSim} from '../players/player-test-kit.ts';
import {pickupSpecialWeapon, rocketBlast} from '../weapons/weapons.ts';
import type {Bullet} from '../world/world-types.ts';

const fire = (aim = 0) => frame({aim, fire: true});

describe('Dual Wield Starter Guns', () => {
  it('fires your own guns from both hands, side by side; specials fire as usual', () => {
    const s = testSim({perks: ['dualWield', null]}), [d, n] = s.w.players;
    if (!d || !n) throw new Error('players');
    stepN(s, 1, [fire(), fire()]);
    const mine = s.w.bullets.filter(b => b.owner === 0);
    expect(mine.map(b => b.y)).toEqual([273, 287]);
    expect(s.w.bullets.filter(b => b.owner === 1)).toHaveLength(1);
    expect(d.stats.shots).toBe(2);
    s.w.bullets.length = 0;
    pickupSpecialWeapon(s, d, 'spread');
    stepN(s, 10, [fire(), frame()]);
    expect(s.w.bullets.filter(b => b.owner === 0)).toHaveLength(5);
  });
});

describe('the perks for one special', () => {
  it('Pyromaniac: the flame thrower lasts 3 s longer and reaches 50% farther', () => {
    const s = testSim({perks: ['pyromaniac', null]}), [f, n] = s.w.players;
    if (!f || !n) throw new Error('players');
    n.y = 480;
    const far = testEnemy(s, 480 + 230, 280, 100), low = testEnemy(s, 480 + 230, 480, 100);
    pickupSpecialWeapon(s, f, 'flame'); pickupSpecialWeapon(s, n, 'flame');
    expect([f.weaponMax, n.weaponMax]).toEqual([10, 7]);
    stepN(s, 1, [fire(), fire()]);
    expect([far.hp < 100, low.hp]).toEqual([true, 100]);
  });

  it('Rocketeer: rockets last 3 s longer and blast 50% wider; AOE Farmer adds another 50%', () => {
    const s = testSim({perks: ['rocketeer', null]}), [r, n] = s.w.players;
    if (!r || !n) throw new Error('players');
    r.perks = ['rocketeer', 'aoeFarmer'];
    pickupSpecialWeapon(s, r, 'rocket'); pickupSpecialWeapon(s, n, 'rocket');
    expect([r.weaponMax, n.weaponMax]).toEqual([10, 7]);
    stepN(s, 1, [fire(), fire(HALF_PI)]);
    const blast = (pid: number) => rocketBlast(s, s.w.bullets.find(b => b.owner === pid) as Bullet);
    expect(blast(0)).toBeCloseTo(61 * 2);
    expect(blast(1)).toBeCloseTo(61);
  });

  it('Spread: 3 s longer, and half its shots fire 2 extra pellets', () => {
    const s = testSim({perks: ['spreadShot']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'spread');
    expect(p.weaponMax).toBe(10);
    const counts: number[] = [];
    for (let i = 0; i < 40; i++) {
      s.w.bullets.length = 0;
      p.fireT = 0;
      stepN(s, 1, [fire()]);
      counts.push(s.w.bullets.length);
    }
    expect(new Set(counts)).toEqual(new Set([5, 7]));
    expect(counts.filter(n => n === 7).length).toBeGreaterThan(8);
    expect(counts.filter(n => n === 7).length).toBeLessThan(32);
  });

  it('Laser: 3 s longer, and beams 50% wider', () => {
    const s = testSim({perks: ['laserBeam']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    pickupSpecialWeapon(s, p, 'laser');
    stepN(s, 1, [fire()]);
    expect([p.weaponMax, s.w.bullets[0]?.r]).toEqual([10, 4.5]);
  });
});

describe('shots that bounce and pierce', () => {
  it('Bank Shot: a bullet comes back off the arena wall once, then leaves at the next', () => {
    const s = testSim({perks: ['bankShot']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    p.x = 900;
    stepN(s, 1, [fire()]);
    const b = s.w.bullets[0] as Bullet;
    expect(b.bounce).toBe(1);
    for (let i = 0; i < 10; i++) stepBullets(s);
    expect([b.vx < 0, b.bounce, b.dead, b.x < 948]).toEqual([true, 0, false, true]);
    for (let i = 0; i < 120 && !b.dead; i++) stepBullets(s);
    expect(b.dead).toBe(true);
  });

  it('Penetrator Rounds: each shot passes through one more enemy, the minigun\'s ray too', () => {
    const s = testSim({perks: ['penetrator']}), p = s.w.players[0];
    if (!p) throw new Error('player');
    const a = testEnemy(s, 560, 280, 10), b = testEnemy(s, 620, 280, 10), c = testEnemy(s, 680, 280, 10);
    stepN(s, 1, [fire()]);
    for (let i = 0; i < 30; i++) stepBullets(s);
    expect([a.hp, b.hp, c.hp]).toEqual([9, 9, 10]);
    pickupSpecialWeapon(s, p, 'minigun');
    p.fireT = 0;
    stepN(s, 1, [fire()]);
    expect([a.hp, b.hp, c.hp].map(hp => Math.round(hp * 100) / 100)).toEqual([7.88, 7.88, 10]);
  });
});
