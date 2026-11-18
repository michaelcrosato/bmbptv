import {describe, expect, it} from 'vitest';
import {EXTRA_LIFE_SCORE} from '../world/world-new.ts';
import {addScore, creditEnemy, damageEnemy, igniteEnemy, splash} from './combat.ts';
import {advance, combatSim, kitEvents, kitRoom, placeEnemy} from './combat-test-kit.ts';
import {addHazard} from './hazards.ts';
import {stepEnemies} from '../enemies/enemies.ts';

describe('damage to enemies', () => {
  it('takes hit points, flashes and reports the damage', () => {
    const s = combatSim(), e = placeEnemy(s, 'gunner', 300, 200);
    damageEnemy(s, e, 1, {owner: 0});
    expect(e.hp).toBe(2);
    expect(e.hit).toBeGreaterThan(0);
    expect(kitEvents(s, 'fx').some(f => f.fx === 'damage')).toBe(true);
  });
  it('ignores enemies in their first 0.21 s, except a wipe', () => {
    const s = combatSim(), e = placeEnemy(s, 'gunner', 300, 200);
    e.spawn = 0.5;
    damageEnemy(s, e, 1);
    expect(e.hp).toBe(3);
    e.spawn = 0.3;
    damageEnemy(s, e, 1);
    expect(e.hp).toBe(2);
    e.spawn = 0.5;
    damageEnemy(s, e, 1, {kind: 'nuke'});
    expect(e.hp).toBe(1);
  });
  it('every landed hit sparks, unless the room draws its own', () => {
    const sparks = (s: ReturnType<typeof combatSim>) => kitEvents(s, 'fx').filter(f => f.fx === 'spark').length;
    const plain = combatSim({room: kitRoom('test-room', {damageEnemy: (_s, _e, dmg) => dmg})});
    damageEnemy(plain, placeEnemy(plain, 'gunner', 300, 200), 1);
    expect(sparks(plain)).toBe(1);
    const own = combatSim({room: kitRoom('test-room', {hitFx: () => true})});
    damageEnemy(own, placeEnemy(own, 'gunner', 300, 200), 1);
    expect(sparks(own)).toBe(0);
  });
  it('burns zombies for 1.5x fire damage', () => {
    const s = combatSim(), z = placeEnemy(s, 'zbrute', 300, 200);
    damageEnemy(s, z, 2, {kind: 'fire'});
    expect(z.hp).toBeCloseTo(3);
  });
  it('lets the room absorb or change damage', () => {
    const room = kitRoom('test-room', {damageEnemy: (_s, e, dmg) => (e.type === 'tank' ? null : dmg * 2)});
    const s = combatSim({room}), tank = placeEnemy(s, 'tank', 300, 200), grunt = placeEnemy(s, 'gunner', 400, 200);
    damageEnemy(s, tank, 5);
    damageEnemy(s, grunt, 1);
    expect(tank.hp).toBe(9);
    expect(grunt.hp).toBe(1);
  });
  it('a burn deals its damage per second in 0.2 s ticks', () => {
    const s = combatSim(), e = placeEnemy(s, 'tank', 200, 100);
    e.hp = e.maxHp = 100;
    e.speed = 0;
    igniteEnemy(s, e, 1, 5, 0);
    advance(s, 70);
    expect(e.hp).toBeCloseTo(95, 6);
    expect(e.burnDmg).toBe(0);
  });
  it('a stronger flame takes over a burn; once it ends, the next flame starts fresh', () => {
    const s = combatSim(), e = placeEnemy(s, 'tank', 200, 100);
    e.hp = e.maxHp = 100;
    e.speed = 0;
    igniteEnemy(s, e, 1, 5, 0);
    igniteEnemy(s, e, 0.5, 2, 1);
    expect([e.burnT, e.burnDmg, e.burnOwner]).toEqual([1, 5, 0]);
    advance(s, 70);
    igniteEnemy(s, e, 1, 2, 1);
    expect([e.burnDmg, e.burnOwner]).toEqual([2, 1]);
  });
});

describe('kill credit', () => {
  it('scores value x chain multiplier; the 10th kill in a chain pays x2', () => {
    const s = combatSim();
    for (let i = 0; i < 10; i++) damageEnemy(s, placeEnemy(s, 'grunt', 100 + i * 30, 100), 5, {owner: 0});
    expect(s.w.team.kills).toBe(10);
    expect(s.w.team.mult).toBe(2);
    expect(s.w.team.score).toBe(9 * 100 + 200);
    expect(s.w.team.chainT).toBeCloseTo(2.4);
    expect(s.w.players[0]?.stats.kills).toBe(10);
    expect(kitEvents(s, 'fx').some(f => f.fx === 'float' && f.text.id === 'combat.multiplier'
      && f.text.values?.mult === 2)).toBe(true);
  });
  it('credits a kill only once and to the shooter', () => {
    const s = combatSim({players: 2}), e = placeEnemy(s, 'runner', 300, 200);
    damageEnemy(s, e, 5, {owner: 1});
    creditEnemy(s, e);
    expect(s.w.team.kills).toBe(1);
    expect(s.w.players[1]?.stats.kills).toBe(1);
    expect(s.w.players[0]?.stats.kills).toBe(0);
  });
  it('fills the room record: kills, best chain, vehicles, air and zombies burned', () => {
    const s = combatSim();
    damageEnemy(s, placeEnemy(s, 'helicopter', 300, 200), 99);
    damageEnemy(s, placeEnemy(s, 'jeep', 400, 200), 99);
    damageEnemy(s, placeEnemy(s, 'zombie', 500, 200), 99, {kind: 'fire'});
    damageEnemy(s, placeEnemy(s, 'zombie', 600, 200), 99);
    const rec = s.w.circuit.records.money;
    expect(rec).toMatchObject({kills: 4, chain: 4, vehicles: 2, air: 1, fire: 1});
  });
  it('every $250,000 gives every connected player a life', () => {
    const s = combatSim({players: 2});
    addScore(s, EXTRA_LIFE_SCORE, 0);
    expect(s.w.players.map(p => p.hp)).toEqual([4, 4]);
    expect(s.w.team.extraAt).toBe(2 * EXTRA_LIFE_SCORE);
  });
});

describe('drops', () => {
  it('drops about what the table says: 16% cash, 4.5% gold, 3.4% prizes', () => {
    const s = combatSim({tuning: {'pickup.invulnerabilityDrop': 0}});
    const counts: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) {
      damageEnemy(s, placeEnemy(s, 'grunt', 300, 200), 5);
      for (const item of s.w.pickups) counts[item.type] = (counts[item.type] ?? 0) + 1;
      s.w.pickups.length = 0;
      s.w.enemies.length = 0;
    }
    expect((counts.cash ?? 0) / 4000).toBeGreaterThan(0.13);
    expect((counts.cash ?? 0) / 4000).toBeLessThan(0.19);
    expect((counts.gold ?? 0) / 4000).toBeGreaterThan(0.03);
    expect((counts.gold ?? 0) / 4000).toBeLessThan(0.06);
  });
  it('drops nothing with noDrop, and the gold star at its tuned chance', () => {
    const s = combatSim({tuning: {'pickup.invulnerabilityDrop': 1}});
    damageEnemy(s, placeEnemy(s, 'grunt', 300, 200), 5, {noDrop: true});
    expect(s.w.pickups.length).toBe(0);
    damageEnemy(s, placeEnemy(s, 'grunt', 300, 200), 5);
    expect(s.w.pickups.some(p => p.type === 'invulnerability')).toBe(true);
  });
  it('a destroyed vehicle explodes and drops its gun or gold', () => {
    const s = combatSim({tuning: {'pickup.invulnerabilityDrop': 0}});
    damageEnemy(s, placeEnemy(s, 'tank', 300, 200), 99);
    expect(['rocket', 'gold']).toContain(s.w.pickups[0]?.type);
    expect(kitEvents(s, 'fx').some(f => f.fx === 'explode' && f.r === 39)).toBe(true);
  });
});

describe('splash and hazards', () => {
  it('splash hurts every enemy within its radius plus theirs, never players', () => {
    const s = combatSim(), near = placeEnemy(s, 'tank', 300, 200), far = placeEnemy(s, 'tank', 400, 200);
    splash(s, 300, 260, 61, 3, 0);
    expect(near.hp).toBe(6);
    expect(far.hp).toBe(9);
    expect(s.w.players[0]?.hp).toBe(3);
  });
  it('a hazard warns for its fuse, then strikes ground players inside it once', () => {
    const s = combatSim({players: 2});
    const [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    addHazard(s, {x: a.x, y: a.y, r: 35, fuse: 1});
    advance(s, 59);
    expect(a.hp).toBe(3);
    advance(s, 2);
    expect(a.hp).toBe(2);
    expect(b.hp).toBe(3);
    expect(s.w.hazards.length).toBe(0);
  });
});

describe('frozen enemies', () => {
  it('Dev Mode freeze stops enemy movement', () => {
    const s = combatSim({tuning: {'sim.freezeAI': true}}), e = placeEnemy(s, 'grunt', 100, 100);
    stepEnemies(s);
    expect([e.x, e.y]).toEqual([100, 100]);
  });
});
