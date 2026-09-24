import {describe, expect, it} from 'vitest';
import {combatSim, kitEvents, kitRoom, placeEnemy} from '../combat/combat-test-kit.ts';
import type {BulletSpec} from '../sim-types.ts';
import type {Sim} from '../world/sim-context.ts';
import type {Boss} from '../world/world-types.ts';
import {addBullet, emitShot, shootAt, stepBullets, stepShots} from './bullets.ts';

function fire(s: Sim, o: Partial<BulletSpec> = {}) {
  const b = addBullet(s, {owner: 0, x: 100, y: 200, vx: 680, vy: 0, angle: 0, type: 'normal', weapon: 'blaster',
    t: 1.7, r: 3, damage: 1, ...o});
  if (!b) throw new Error('bullet list full');
  return b;
}

function flyAll(s: Sim, steps = 120): void {
  for (let i = 0; i < steps && s.w.bullets.length; i++) stepBullets(s);
}

describe('player bullets', () => {
  it('hit the first enemy in their path, then stop', () => {
    const s = combatSim(), a = placeEnemy(s, 'gunner', 300, 200), b = placeEnemy(s, 'gunner', 360, 200);
    fire(s);
    flyAll(s);
    expect(a.hp).toBe(2);
    expect(b.hp).toBe(3);
    expect(s.w.team.hits).toBe(1);
    expect(s.w.players[0]?.stats.hits).toBe(1);
  });
  it('never pass through a small enemy however fast they fly', () => {
    const s = combatSim(), runner = placeEnemy(s, 'runner', 311, 205);
    fire(s, {vx: 1800});
    flyAll(s);
    expect(runner.dead).toBe(true);
  });
  it('pierce through as many enemies as allowed, counting one hit', () => {
    const s = combatSim();
    const row = [300, 360, 420, 480].map(x => placeEnemy(s, 'gunner', x, 200));
    fire(s, {type: 'laser', weapon: 'laser', pierce: 2});
    flyAll(s);
    expect(row.map(e => e.hp)).toEqual([2, 2, 2, 3]);
    expect(s.w.team.hits).toBe(1);
  });
  it('a piercing shot hits everything it crosses in one step', () => {
    const s = combatSim();
    const stack = [195, 200, 205].map(y => placeEnemy(s, 'gunner', 300, y));
    fire(s, {type: 'laser', weapon: 'laser', pierce: 5, x: 250, vx: 3600});
    flyAll(s);
    expect(stack.map(e => e.hp)).toEqual([2, 2, 2]);
  });
  it('reach big enemies even when a fast shot only grazes them', () => {
    const room = kitRoom('test-room', {enemyTypes: {blob: [10, 0, 58, 100]}});
    const s = combatSim({room}), blob = placeEnemy(s, 'blob', 300, 200);
    fire(s, {x: 225, y: 260, vx: 1800});
    flyAll(s);
    expect(blob.hp).toBe(9);
  });
  it('still hit on the stretch where they run out', () => {
    const s = combatSim(), e = placeEnemy(s, 'gunner', 300, 200);
    fire(s, {x: 250, vx: 3000, t: 1 / 60});
    flyAll(s);
    expect(e.hp).toBe(2);
  });
  it('fly past enemies still fading in', () => {
    const s = combatSim(), fading = placeEnemy(s, 'gunner', 300, 200), behind = placeEnemy(s, 'gunner', 400, 200);
    fading.spawn = 0.5;
    fire(s);
    flyAll(s);
    expect(fading.hp).toBe(3);
    expect(behind.hp).toBe(2);
  });
  it('fly through enemies the room says cannot be shot', () => {
    const room = kitRoom('test-room', {shootable: (_s, e) => e.type !== 'tank'});
    const s = combatSim({room}), tank = placeEnemy(s, 'tank', 300, 200), gunner = placeEnemy(s, 'gunner', 400, 200);
    fire(s);
    flyAll(s);
    expect(tank.hp).toBe(9);
    expect(gunner.hp).toBe(2);
  });
  it('rockets blast everything in the radius when they hit', () => {
    const s = combatSim(), hit = placeEnemy(s, 'tank', 300, 200), near = placeEnemy(s, 'tank', 300, 260);
    const far = placeEnemy(s, 'tank', 300, 300);
    fire(s, {type: 'rocket', weapon: 'rocket', r: 5, damage: 5.5, vx: 410});
    flyAll(s);
    expect(hit.hp).toBeCloseTo(3.5);
    expect(near.hp).toBeCloseTo(3.5);
    expect(far.hp).toBe(9);
    expect(kitEvents(s, 'fx').some(f => f.fx === 'explode')).toBe(true);
  });
  it('a rocket leaves a grey smoke trail behind it; other shots do not', () => {
    const s = combatSim();
    fire(s, {type: 'rocket', weapon: 'rocket', r: 5, damage: 5.5, vx: 410, y: 100});
    fire(s, {y: 300});
    for (let i = 0; i < 10; i++) { s.w.tick++; stepBullets(s); }
    const puffs = kitEvents(s, 'fx').filter(f => f.fx === 'smoke');
    expect(puffs.length).toBe(6);                                    // 3 of every 5 steps
    expect(puffs.every(f => f.fx === 'smoke' && f.color === '#84978a' && f.size === 4 && f.rise === 0 &&
      f.y === 100 && f.x < 100 + 410 * 10 / 60)).toBe(true);
  });
  it('a rocket that runs out still goes off, smaller and weaker', () => {
    const s = combatSim(), e = placeEnemy(s, 'tank', 300, 240);
    fire(s, {type: 'rocket', weapon: 'rocket', r: 5, damage: 5, vx: 0, t: 0.05, x: 300, y: 200});
    flyAll(s);
    expect(e.hp).toBeCloseTo(5);
    const blast = kitEvents(s, 'fx').find(f => f.fx === 'explode');
    expect(blast && blast.fx === 'explode' ? blast.r : 0).toBeCloseTo(48);
  });
});

describe('the boss', () => {
  function withBoss(transitionT: number, vx = 680, guardX = 0) {
    const hits: number[] = [];
    const room = kitRoom('test-room', {damageBoss: (_s, dmg) => { hits.push(dmg); }});
    const s = combatSim({room, phase: 'boss'});
    if (guardX) placeEnemy(s, 'gunner', guardX, 200);
    s.w.boss = {kind: 'house', x: 400, y: 200, r: 56, hp: 100, maxHp: 100, baseHp: 100, hpScale: 1, t: 0, phase: 1,
      phaseT: 0, transitionT, hit: 0, dead: false, deathT: 0, deathBoom: 0, attacks: {}, aimLocks: [],
      chargeDir: {x: 0, y: 1}} as Boss;
    fire(s, {x: 250, vx});
    flyAll(s, 30);
    return {s, hits};
  }
  it('takes bullet damage through its room', () => {
    expect(withBoss(0).hits).toEqual([1]);
  });
  it('lets shots pass during a phase break', () => {
    expect(withBoss(1).hits).toEqual([]);
  });
  it('is shielded by an enemy standing in front of it (one shot, one hit)', () => {
    const {s, hits} = withBoss(0, 3000, 350);
    expect(s.w.enemies[0]?.hp).toBe(2);
    expect(hits).toEqual([]);
  });
});

describe('enemy shots', () => {
  it('hurt the first living player they reach and are used up', () => {
    const s = combatSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    emitShot(s, p.x - 60, p.y, 170, 0);
    for (let i = 0; i < 40; i++) stepShots(s);
    expect(p.lives).toBe(2);
    expect(s.w.shots.length).toBe(0);
  });
  it('hit the player they reach first, not the first in the list', () => {
    const s = combatSim({players: 2}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    emitShot(s, 600, a.y, -12000, 0);
    stepShots(s);
    expect([a.lives, b.lives]).toEqual([3, 2]);
  });
  it('leave the arena and vanish', () => {
    const s = combatSim();
    emitShot(s, 940, 100, 400, 0);
    for (let i = 0; i < 10; i++) stepShots(s);
    expect(s.w.shots.length).toBe(0);
  });
  it('ordinary enemy shots follow the speed tuning; raw shots keep their speed', () => {
    const s = combatSim({tuning: {'enemy.bulletSpeed': 2, 'enemy.tank.bulletSpeed': 1.5}});
    shootAt(s, 100, 100, 0, 100, 'big', 'tank');
    emitShot(s, 100, 100, 100, 0);
    expect(s.w.shots.map(shot => shot.vx)).toEqual([300, 100]);
    expect(s.w.shots[0]?.r).toBe(6);
  });
  it('the room can take over a shot after it moves', () => {
    const room = kitRoom('test-room', {shotContact: (_s, shot) => { shot.vx = -shot.vx; return false; }});
    const s = combatSim({room});
    emitShot(s, 300, 100, 60, 0);
    stepShots(s);
    stepShots(s);
    expect(s.w.shots[0]?.x).toBeCloseTo(300);
  });
});
