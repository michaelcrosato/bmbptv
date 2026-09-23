// Pins for fixed combat bugs. Each test drives the real game through the test hook (see tests/replay/harness.js).
import { test, expect } from '@playwright/test';
import { openGame } from '../replay/harness.js';

test('a screen wipe does not set off black-hole chain blasts (S03-6)', async ({ page }) => {
  const errors = await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('geometry');
    B.set('enemies', []);
    const hole = B.call('spawnEnemy', 'geoBlackhole', 0);
    const near = B.call('spawnEnemy', 'geoWander', 0);
    Object.assign(hole, { x: 480, y: 280, spawn: 0 });
    Object.assign(near, { x: 540, y: 280, spawn: 0, hp: 100, maxHp: 100 });
    B.set('enemies', [hole, near]);
    const ok = B.call('useNuke', true);
    return { ok, holeDead: hole.dead, hp: near.hp };
  });
  expect(r.ok).toBe(true);
  expect(r.holeDead).toBe(true);
  // The wipe itself does 30; a black-hole gravity blast would add 20 more.
  expect(r.hp).toBeGreaterThan(60);
  expect(errors).toEqual([]);
});

test('enemies from other rooms are drawn in Wars of Geometry (S02-m)', async ({ page }) => {
  const errors = await openGame(page);
  const drawn = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('geometry');
    for (let i = 0; i < 3; i++) window.__env.frame();
    B.get('state').shake = 0;
    B.set('enemies', []);
    const c = document.getElementById('game');
    const x = c.getContext('2d');
    const hash = () => {
      const d = new Uint32Array(x.getImageData(0, 0, c.width, c.height).data.buffer);
      let h = 2166136261;
      for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619);
      return h >>> 0;
    };
    B.call('renderScene');
    const empty = hash();
    const g = B.call('spawnEnemy', 'grunt', 0);
    Object.assign(g, { x: 480, y: 300, spawn: 0 });
    B.set('enemies', [g]);
    B.call('renderScene');
    return empty !== hash();
  });
  expect(drawn).toBe(true);
  expect(errors).toEqual([]);
});

test('the pixel font has every character used by room names and pop-ups (S01-15)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    const font = B.get('FONT');
    const labels = [
      'PULL! ×3',
      ...Object.values(B.get('ROOMS')).map((q) => q.short),
      ...Object.values(B.get('SECRETS')).map((q) => q.short),
    ];
    const missing = labels.flatMap((s) => [...String(s).toUpperCase()].filter((ch) => ch !== ' ' && !font[ch]));
    const c = document.createElement('canvas');
    c.width = 20;
    c.height = 10;
    B.call('pxText', '×', 0, 0, 1, '#fff', 'left', false, c.getContext('2d'));
    const d = c.getContext('2d').getImageData(0, 0, 20, 10).data;
    let inked = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) inked++;
    return { missing, inked };
  });
  expect(r.missing).toEqual([]);
  expect(r.inked).toBeGreaterThan(0);
});

test('prize odds add up to 100% and every prize has art (S01-13)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const P = window.__bmbp.get('PRIZES');
    const I = window.__bmbp.get('ICONS');
    return {
      sum: Object.values(P).reduce((a, q) => a + q.weight, 0),
      missing: Object.keys(P).filter((k) => !I[k] || I[k].width !== 16 || I[k].height !== 16),
    };
  });
  expect(r).toEqual({ sum: 100, missing: [] });
});

test('Robotron tank shells bounce off the real walls, so edges are not safe (S10-5)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('robotron');
    const shell = (x, vx) => ({
      x,
      y: 280,
      px: x,
      py: 280,
      vx,
      vy: 0,
      t: 6,
      r: 5,
      type: 'rShell',
      dead: false,
      rAge: 0,
      rBounces: 0,
      rSpeed: 150,
    });
    const a = shell(40, -150);
    const b = shell(15, -150);
    B.call('rShotStep', a, 1 / 60);
    B.call('rShotStep', b, 1 / 60);
    return { a: [Math.round(a.x), a.rBounces], b: [Math.round(b.x), b.vx > 0, b.rBounces] };
  });
  expect(r.a).toEqual([40, 0]); // well inside the arena: no bounce, no jump inward
  expect(r.b).toEqual([17, true, 1]);
});

test('a co-op Robotron EMP sends guests one ring, not two (S10-14)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('robotron');
    for (let i = 0; i < 5; i++) window.__env.frame();
    const st = B.get('state');
    const coop = B.get('coop');
    Object.assign(st.robotron, { ready: 0, emp: 1, empCD: 0 });
    st.arcadeInputLock = 0;
    coop.role = 'host';
    coop.running = true;
    coop.events = [];
    let ok;
    try {
      ok = B.call('rEMP');
    } finally {
      coop.running = false;
      coop.role = 'solo';
    }
    return {
      ok,
      rings: coop.events.filter((e) => e.type === 'rEMP' || (e.type === 'rRing' && e.radius === 1000)).length,
      hostRings: B.get('rLocal').rings.length,
    };
  });
  expect(r).toEqual({ ok: true, rings: 1, hostRings: 1 });
});

test('a vehicle waits parked at the door of a themed room, then can be boarded again', async ({ page }) => {
  const errors = await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('money');
    B.setInput({});
    const world = B.get('world');
    world.p.r = 18;
    world.p.vehicle = { type: 'jeep', hp: 3, maxHp: 5, ttl: 20, entryInvulnT: 0, entryInvulnMax: 0, vx: 0, vy: 0 };
    Object.assign(world.p.vehicle, {
      heading: 0,
      aim: 0,
      x: world.p.x,
      y: world.p.y,
      walk: 0,
      flash: 0,
      hit: 0,
      shootT: 1,
    });
    B.call('enterCircuitRoom', 'tilt', 2);
    const inside = { vehicle: world.p.vehicle, rides: world.abandonedRides.map((v) => [v.room, v.parked, v.ttl]) };
    for (let i = 0; i < 60; i++) window.__env.frame();
    const ttlAfter = world.abandonedRides[0]?.ttl;
    B.call('enterCircuitRoom', 'money', 0);
    const ride = world.abandonedRides[0];
    world.p.x = ride.x;
    world.p.y = ride.y;
    window.__env.frame();
    return {
      inside,
      ttlAfter,
      back: world.p.vehicle && [world.p.vehicle.type, world.p.vehicle.hp, world.p.vehicle.ttl],
      left: world.abandonedRides.length,
    };
  });
  expect(r.inside).toEqual({ vehicle: null, rides: [['money', true, 20]] });
  expect(r.ttlAfter).toBe(20);
  expect(r.back?.slice(0, 2)).toEqual(['jeep', 3]);
  expect(r.back?.[2]).toBeGreaterThan(19);
  expect(r.left).toBe(0);
  expect(errors).toEqual([]);
});

test('your gun comes into themed rooms that use normal guns; Ringfall and the Gauntlet keep it until you leave', async ({
  page,
}) => {
  const errors = await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    const world = B.get('world');
    const out = {};
    for (const room of ['tilt', 'robotron', 'geometry', 'paint']) {
      B.startRoom(room, { weapon: 'spread' });
      out[room] = world.p.weapon;
    }
    B.startRoom('gauntlet', { weapon: 'laser' });
    out.gauntletInside = world.p.weapon;
    const lives = world.p.lives;
    world.p.invuln = 0;
    world.p.gHP = 1;
    world.state.arcadeInputLock = 0;
    B.call('hitPlayer', 25);
    out.died = world.p.lives === lives - 1;
    world.p.deadT = 0;
    B.call('enterCircuitRoom', 'money', 0);
    out.afterLeaving = world.p.weapon;
    return out;
  });
  expect(r).toEqual({
    tilt: 'spread',
    robotron: 'spread',
    geometry: 'spread',
    paint: 'spread',
    gauntletInside: 'blaster',
    died: true,
    afterLeaving: 'laser',
  });
  expect(errors).toEqual([]);
});
