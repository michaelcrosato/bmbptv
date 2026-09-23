// Pins for fixed dev-tool, tuning and sound bugs.
import { test, expect } from '@playwright/test';
import { openGame } from '../replay/harness.js';

test('Tilt enemies make a sound when they fire (S01-4)', async ({ page }) => {
  await openGame(page);
  const calls = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('tilt');
    B.set('muted', false);
    const a = B.get('audio');
    if (!a.ctx) a.ctx = { currentTime: 0 };
    let n = 0;
    a.tone = () => n++;
    a.hiss = () => n++;
    a.crowd = () => n++;
    a.playLocal('enemyShot');
    return n;
  });
  expect(calls).toBeGreaterThan(0);
});

test('dev settings save only what the tester changed (S12-1)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.call('devStart', 'motor');
    const s = JSON.parse(localStorage.getItem('bmbp-dev-tools-v1'));
    return { keys: Object.keys(s.values), changed: B.call('devChanged'), version: s.version };
  });
  expect(r.keys.length).toBe(r.changed);
  expect(r.keys).not.toContain('boss.volley');
  expect(r.version).toBe(2);
});

test('an old dev save with frozen defaults no longer overrides a retuned default (S12-1)', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('bmbp-dev-tools-v1', JSON.stringify({ version: 1, values: { 'boss.volley': 1.3 }, presets: {} }));
  });
  await openGame(page);
  const [value, tuned] = await page.evaluate(() => [window.__bmbp.get('dev').values['boss.volley'], window.__bmbp.get('TUNING')['boss.volley']]);
  expect(value).toBe(tuned);
});

test('dev mode keeps the small random speed differences enemies have in real play (S12-12)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.call('devStart', 'motor');
    const plain = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => B.call('spawnEnemy', 'grunt', i % 4).speed);
    B.get('dev').values['enemy.grunt.speed'] = 100;
    const tuned = [0, 1, 2, 3].map((i) => B.call('spawnEnemy', 'grunt', i).speed);
    return { plain, tuned };
  });
  expect(new Set(r.plain).size).toBeGreaterThan(1);
  for (const s of r.plain) expect(s).toBeGreaterThanOrEqual(61), expect(s).toBeLessThanOrEqual(73);
  for (const s of r.tuned) expect(s).toBeGreaterThanOrEqual(94), expect(s).toBeLessThanOrEqual(106);
});

test("dev 'Complete room' in the Gauntlet records what the Relic Vault secret needs (S12-missed)", async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.get('dev').values['gnt.skipClassChoice'] = true;
    B.call('devStart', 'gauntlet');
    const g = B.call('gState');
    g.chests = 4;
    B.call('roomRecord').gChests = 4;
    B.call('devAction', 'finishRoom');
    const rec = B.call('roomRecord');
    return { summary: rec.gSummary ?? null, unlocked: rec.secretUnlocked };
  });
  expect(r.summary).toEqual({ bossDead: true, foodLost: 0, potionsUsed: 0 });
  expect(r.unlocked).toBe(true);
});

test('each timed secret prize room has its own dev timer (S06-9)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.get('dev').values['room.goldroom.bonus'] = 30;
    B.call('devStart', 'fusebox');
    return { t: B.get('state').bonusT, key: !!B.get('DEV_SCHEMA')['room.fusebox.bonus'] };
  });
  expect(r).toEqual({ t: 12, key: true });
});

test('the Reclaimer Cache has the supplies it promises (S06-9)', async ({ page }) => {
  await openGame(page);
  const counts = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('reclaimer');
    const out = {};
    for (const q of B.get('pickups')) out[q.type] = (out[q.type] || 0) + 1;
    return out;
  });
  expect(counts).toMatchObject({ heart: 1, invulnerability: 1, shield: 1 });
});
