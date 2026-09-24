import {describe, expect, it} from 'vitest';
import {advance, combatSim, kitEvents, placeEnemy} from '../combat/combat-test-kit.ts';
import {damageEnemy} from '../combat/combat.ts';
import {giveVehicle} from '../vehicles/vehicles.ts';
import type {Sim} from '../world/sim-context.ts';
import type {Enemy} from '../world/world-types.ts';
import {hostileCount, spawnEnemy, stepEnemies} from './enemies.ts';

const speedOf = (s: Sim, i = 0) => {
  const shot = s.w.shots[i];
  return shot ? Math.sqrt(shot.vx * shot.vx + shot.vy * shot.vy) : 0;
};

// Step until the enemy's next volley leaves; returns the steps taken and how many of them it spent locked on.
function untilVolley(s: Sim, e: Enemy, max = 400): {steps: number; locked: number} {
  let locked = 0;
  for (let i = 1; i <= max; i++) {
    stepEnemies(s);
    s.w.t += s.dt;
    if (s.w.shots.length) return {steps: i, locked};
    if (e.lock) locked++;
  }
  return {steps: -1, locked};
}

describe('spawning', () => {
  it('enters at a door with fade-in, and scales health with the team', () => {
    const s = combatSim({players: 2}), e = spawnEnemy(s, 'gunner', 0);
    if (!e) throw new Error('spawn');
    expect(e.y).toBe(34);
    expect(Math.abs(e.x - 480)).toBeLessThanOrEqual(25);
    expect(e.spawn).toBeCloseTo(0.55);
    expect(e.maxHp).toBe(6);
    expect(s.w.doors[0].timer).toBeCloseTo(0.8);
  });
  it('never cuts short a longer door warning', () => {
    const s = combatSim(), door = s.w.doors[0];
    door.timer = 2; door.warn = 1.5;
    spawnEnemy(s, 'grunt', 0);
    expect([door.timer, door.warn]).toEqual([2, 1.5]);
  });
  it('placed enemies start at once, facing the given degrees', () => {
    const s = combatSim(), e = placeEnemy(s, 'grunt', 200, 300);
    expect(e.spawn).toBe(0);
    expect(e.heading).toBe(0);
  });
  it('applies Dev Mode per-type and global values', () => {
    const s = combatSim({tuning: {'enemy.grunt.hp': 4, 'enemy.hp': 2, 'enemy.grunt.value': 900}});
    const e = placeEnemy(s, 'grunt', 200, 300);
    expect(e.maxHp).toBe(8);
    expect(e.value).toBe(900);
  });
  it('the first jeep of a run is introduced once', () => {
    const s = combatSim();
    placeEnemy(s, 'jeep', 200, 300);
    expect(s.w.broadcast.introduced.jeep).toBe(true);
  });
});

describe('shooters', () => {
  it('a gunner locks its aim for 0.48 s, then fires one shot at 170', () => {
    const s = combatSim(), e = placeEnemy(s, 'gunner', 480, 100);
    e.shootT = 1;
    const v = untilVolley(s, e);
    expect(Math.abs(v.locked - 0.48 * 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(v.steps - 80)).toBeLessThanOrEqual(1); // 1 s of timer at 0.75 speed
    expect(s.w.shots.length).toBe(1);
    expect(speedOf(s)).toBeCloseTo(170);
    expect(e.lock).toBe(false);
  });
  it('tanks fire three big shots, jeeps two, helicopters three', () => {
    for (const [type, n, big] of [['tank', 3, true], ['jeep', 2, false], ['helicopter', 3, false]] as const) {
      const s = combatSim(), e = placeEnemy(s, type, 480, 150);
      e.shootT = 0.2;
      untilVolley(s, e);
      expect(s.w.shots.length).toBe(n);
      expect(s.w.shots.every(shot => (shot.type === 'big') === big)).toBe(true);
    }
  });
  it('shot speed and frequency follow Dev Mode; enemy fire can be switched off', () => {
    const fast = combatSim({tuning: {'enemy.bulletSpeed': 2, 'enemy.gunner.frequency': 2}});
    const e = placeEnemy(fast, 'gunner', 480, 100);
    e.shootT = 1;
    expect(Math.abs(untilVolley(fast, e).steps - 40)).toBeLessThanOrEqual(1);
    expect(speedOf(fast)).toBeCloseTo(340);
    const quiet = combatSim({tuning: {'enemy.fire': false}}), q = placeEnemy(quiet, 'gunner', 480, 100);
    q.shootT = 0.1;
    advance(quiet, 120);
    expect(quiet.w.shots.length).toBe(0);
  });
  it('shows no aim lock while enemy fire is switched off', () => {
    const s = combatSim({tuning: {'enemy.fire': false}}), e = placeEnemy(s, 'gunner', 480, 100);
    e.shootT = 0.3;
    let locked = 0;
    for (let i = 0; i < 240; i++) { stepEnemies(s); s.w.t += s.dt; if (e.lock) locked++; }
    expect(locked).toBe(0);
  });
  it('does not fire until fully faded in', () => {
    const s = combatSim(), e = placeEnemy(s, 'gunner', 480, 100);
    e.shootT = 0.05;
    e.spawn = 0.5;
    for (let i = 0; i < 20; i++) stepEnemies(s);
    expect(s.w.shots.length).toBe(0);
  });
});

describe('mines', () => {
  it('arm within 85, blow after 0.9 s and hurt ground players within 62, with no kill credit', () => {
    const s = combatSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    const m = placeEnemy(s, 'mine', p.x + 50, p.y);
    stepEnemies(s);
    expect(m.mineT).toBeGreaterThan(0);
    for (let i = 0; i < 60 && !m.dead; i++) stepEnemies(s);
    expect(m.dead).toBe(true);
    expect(p.lives).toBe(2);
    expect(s.w.team.kills).toBe(0);
  });
  it('a mine shot dead while armed is credited and never blasts', () => {
    const s = combatSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    const m = placeEnemy(s, 'mine', p.x + 50, p.y);
    stepEnemies(s);
    damageEnemy(s, m, 5, {owner: 0});
    for (let i = 0; i < 90; i++) stepEnemies(s);
    expect(p.lives).toBe(3);
    expect(s.w.team.kills).toBe(1);
  });
  it('a helicopter pilot flies over the blast', () => {
    const s = combatSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    giveVehicle(s, p, 'helicopter');
    p.vehicle!.entryInvulnT = 0;
    const m = placeEnemy(s, 'mine', p.x + 40, p.y);
    for (let i = 0; i < 70 && !m.dead; i++) stepEnemies(s);
    expect(p.vehicle).not.toBeNull();
  });
});

describe('movement and contact', () => {
  it('chases the nearest living player', () => {
    const s = combatSim({players: 2}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    a.x = 100; a.y = 100; b.x = 800; b.y = 400;
    const e = placeEnemy(s, 'grunt', 700, 400);
    stepEnemies(s);
    expect(e.target).toBe(1);
    expect(e.x).toBeGreaterThan(700);
    a.lives = 0;
    const f = placeEnemy(s, 'grunt', 150, 150);
    stepEnemies(s);
    expect(f.target).toBe(1);
  });
  it('hurts a player on touch after the fade-in, not during it', () => {
    const s = combatSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    const e = placeEnemy(s, 'grunt', p.x + 15, p.y);
    e.spawn = 0.3;
    stepEnemies(s);
    expect(p.lives).toBe(3);
    e.spawn = 0;
    stepEnemies(s);
    expect(p.lives).toBe(2);
  });
  it('helicopters never hurt by touch', () => {
    const s = combatSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    placeEnemy(s, 'helicopter', p.x + 5, p.y);
    stepEnemies(s);
    expect(p.lives).toBe(3);
  });
  it('pushes crowded enemies apart', () => {
    const s = combatSim(), a = placeEnemy(s, 'grunt', 300, 100), b = placeEnemy(s, 'grunt', 305, 100);
    a.speed = b.speed = 0;
    stepEnemies(s);
    expect(b.x - a.x).toBeGreaterThan(5);
  });
  it('a driver rams small enemies for free; a survivor costs the vehicle one armor hit', () => {
    const s = combatSim(), p = s.w.players[0];
    if (!p) throw new Error('player');
    giveVehicle(s, p, 'jeep');
    p.vehicle!.entryInvulnT = 0;
    const grunt = placeEnemy(s, 'grunt', p.x + 20, p.y);
    stepEnemies(s);
    expect(grunt.credited).toBe(true);
    expect(p.vehicle).not.toBeNull();
    placeEnemy(s, 'gunner', p.x + 20, p.y);
    stepEnemies(s);
    expect(p.vehicle?.hp).toBe(2); // vehicles take three hits (the legacy game broke them on the first)
    expect(p.lives).toBe(3);
  });
  it('burning enemies shed embers and badly damaged vehicles smoke', () => {
    const s = combatSim(), burning = placeEnemy(s, 'zombie', 200, 100), jeep = placeEnemy(s, 'jeep', 700, 100);
    const healthy = placeEnemy(s, 'tank', 500, 100);
    Object.assign(burning, {burnT: 5, burnTick: 1, burnDmg: 0.01, hp: 50, maxHp: 50});
    jeep.hp = 2;
    healthy.hp = 8;
    for (let i = 0; i < 40; i++) { s.w.tick++; stepEnemies(s); }
    const fx = kitEvents(s, 'fx'), sparks = fx.filter(f => f.fx === 'spark'), puffs = fx.filter(f => f.fx === 'smoke');
    expect(sparks.filter(f => f.color === '#ffad55').length).toBe(8);
    expect(puffs.length).toBe(5);                                   // only the wrecked jeep, every 8 steps
    expect(puffs.every(f => f.fx === 'smoke' && f.color === '#839082' && f.rise > 0 && f.size === 5 &&
      Math.abs(f.x - jeep.x) < 20)).toBe(true);
  });
  it('counts only fighting enemies as hostile', () => {
    const s = combatSim();
    placeEnemy(s, 'grunt', 100, 100);
    const wreck = placeEnemy(s, 'jeep', 300, 100);
    wreck.claimable = true;
    expect(hostileCount(s)).toBe(1);
  });
});
