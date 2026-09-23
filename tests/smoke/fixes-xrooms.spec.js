// Pins for fixed bugs in the experiment rooms (Powder, Haunted, Paint, Drift, Train).
import { test, expect } from '@playwright/test';
import { openGame } from '../replay/harness.js';

test('all five Paint murals can be completed, so the Paint secret is earnable (S05-1)', async ({ page }) => {
  await openGame(page);
  const murals = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('paint');
    B.get('state').experiment.paint.fill(1);
    B.call('xFinish');
    return B.call('roomRecord').xSummary.murals;
  });
  expect(murals).toBe(5);
});

test('the Colour Director shrugs off hits while standing on enemy ink (S05-2)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('paint');
    B.call('xAwaken');
    B.setInput({});
    for (let i = 0; i < 90; i++) window.__env.frame();
    const d = B.get('enemies').find((e) => e.type === 'xDirector');
    B.set('enemies', [d]);
    const x = B.get('state').experiment;
    const ready = d.spawn <= 0.34 && d.xPause === 0 && B.get('state').phase === 'combat';
    const shoot = (floor) => {
      x.paint.fill(floor);
      const hp0 = d.hp;
      B.get('bullets').push({ x: d.x - 70, y: d.y, px: d.x - 70, py: d.y, vx: 480, vy: 0, angle: 0, type: 'inkShot', inkKind: 'shooter', t: 0.5, r: 5, damage: 1, owner: 0, dead: false, hitIds: new Set() });
      for (let i = 0; i < 12; i++) window.__env.frame();
      return hp0 - d.hp;
    };
    return { ready, enemyInk: shoot(2), playerInk: shoot(1) };
  });
  expect(r.ready).toBe(true);
  expect(r.enemyInk).toBeLessThan(0.1);
  expect(r.playerInk).toBeGreaterThan(0.9);
});

test('experiment-room kills can drop the invulnerability star like every other room (S03-x)', async ({ page }) => {
  await openGame(page);
  const types = await page.evaluate(() => {
    const B = window.__bmbp;
    // A 100% drop chance through the dev panel makes the 1.5% roll certain.
    B.get('dev').values['pickup.invulnerabilityDrop'] = 1;
    B.call('devStart', 'powder');
    B.set('pickups', []);
    B.setInput({});
    for (let i = 0; i < 5; i++) window.__env.frame();
    const e = B.call('xSpawn', 'xFuse', 480, 300);
    e.spawn = 0;
    B.call('damageEnemy', e, 999, false, 'normal', 0);
    return B.get('pickups').map((q) => q.type);
  });
  expect(types).toContain('invulnerability');
});

test('vaulting onto a train crate does not throw you off the roof (S05-14)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('train');
    const p = B.get('p');
    const x = B.get('state').experiment;
    B.setInput({});
    for (let i = 0; i < 30; i++) window.__env.frame();
    const car = x.cars.find((c) => c.id === 3);
    Object.assign(p, { x: car.x - 60, y: car.y + 13 + 210, invuln: 0, xCD: 0 });
    p.aim = -Math.PI / 2;
    const ok = B.call('xAction', 'train');
    const leap = { ox: Math.round(p.xLeap.ox), oy: Math.round(p.xLeap.oy) };
    for (let i = 0; i < 30; i++) {
      B.setInput({});
      window.__env.frame();
    }
    return { ok, leap, relX: p.x - car.x, dy: p.y - car.y };
  });
  expect(r.ok).toBe(true);
  expect(r.leap).toEqual({ ox: -60, oy: 13 });
  expect(Math.abs(r.dy - 13)).toBeLessThan(1);
  expect(Math.abs(r.relX + 44)).toBeLessThan(1);
});

test('starting perks stay switched off in the Paint room (why its perk branches were removed)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('paint', { perk: 'E' });
    B.setInput({});
    window.__env.frame();
    return { perk: B.call('currentPerk'), label: document.getElementById('compactWeapon').textContent };
  });
  expect(r.perk).toBeNull();
  expect(r.label).not.toContain(' + ');
});
