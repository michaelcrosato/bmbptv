// Pins for fixed co-op bugs that need a real host and guest (loopback, see coop.js).
import { test, expect } from '@playwright/test';
import { startCoop } from './coop.js';

test.describe.configure({ timeout: 600_000 });
// These run in every checkpoint's gate: they are the only tests of these co-op rules.
const gate = { tag: '@gate' };

test('guests never put a host-supplied player number into the page as HTML (S08-x)', gate, async ({ browser, baseURL }) => {
  const s = await startCoop(browser, baseURL, { args: { idle: true } });
  await s.stepTo(100);
  const take = s.relay.take;
  s.relay.take = (i) =>
    take(i).map((m) => {
      if (i === 1 && m.type === 'RELAY' && m.payload?.t === 'state')
        m.payload.players.push({ ...m.payload.players[0], pid: '0</b><img id="pwn" src="data:,">' });
      return m;
    });
  await s.stepTo(140);
  const r = await s.pages[1].evaluate(() => ({
    injected: !!document.getElementById('pwn'),
    numeric: window.__bmbp.get('coop').players.every((q) => Number.isInteger(q.pid)),
  }));
  await s.close();
  expect(r).toEqual({ injected: false, numeric: true });
});

test('a guest that cannot use the host updates is told why, and the host sees too much on screen (S08-2)', gate, async ({ browser, baseURL }) => {
  const s = await startCoop(browser, baseURL, { args: { idle: true } });
  await s.stepTo(100);
  await s.pages[0].evaluate(() => {
    const bullets = window.__bmbp.get('bullets');
    for (let i = 0; i < 3000; i++)
      bullets.push({ owner: 0, x: 300.123 + (i % 30) * 5.01, y: 200.456 + Math.floor(i / 30) * 1.01, px: 0, py: 0, vx: 0, vy: 0, angle: 0, type: 'spread', t: 100, r: 3, damage: 0, dead: false, hitIds: new Set() });
  });
  await s.stepTo(130);
  const host = await s.pages[0].evaluate(() => {
    const coop = window.__bmbp.get('coop');
    const notice = document.getElementById('coopNotice');
    return { bytes: coop.packetBytes, oversize: coop.stats.oversize || 0, notice: notice && !notice.hidden ? notice.textContent : '' };
  });
  await s.pages[0].evaluate(() => {
    const bullets = window.__bmbp.get('bullets');
    bullets.length = 0;
    for (let i = 0; i < 900; i++)
      bullets.push({ owner: 0, x: 300 + (i % 30) * 5, y: 200 + Math.floor(i / 30) * 5, px: 0, py: 0, vx: 0, vy: 0, angle: 0, type: 'spread', t: 100, r: 3, damage: 0, dead: false, hitIds: new Set() });
  });
  await s.stepTo(400);
  const guest = await s.pages[1].evaluate(() => ({
    rejected: window.__bmbp.get('coop').stats.rejected || 0,
    mode: window.__bmbp.get('state').mode,
    text: document.getElementById('coopWaitText')?.textContent || '',
  }));
  await s.close();
  expect(host.bytes).toBeGreaterThan(65000);
  expect(host.oversize).toBeGreaterThan(0);
  expect(host.notice).toContain('TOO MUCH ON SCREEN');
  expect(guest.rejected).toBeGreaterThan(0);
  expect(guest.mode).toBe('netwait');
  expect(guest.text).toContain('cannot use');
});

test('after a team continue, a teammate in the Gauntlet comes back with full health (S09-4)', gate, async ({ browser, baseURL }) => {
  const s = await startCoop(browser, baseURL, { args: { idle: true, room: 'gauntlet' } });
  await s.stepTo(800);
  const r = await s.pages[0].evaluate(() => {
    const B = window.__bmbp;
    const q = B.get('coop').players.find((x) => x.pid === 1);
    q.gHP = 0.5;
    B.call('endRun', false);
    B.call('continueGame');
    return { mode: B.get('state').mode, full: q.gHP === q.gHPMax };
  });
  await s.close();
  expect(r).toEqual({ mode: 'play', full: true });
});

test('after a team continue, a teammate in an experiment room respawns at the start point (S09-4)', gate, async ({ browser, baseURL }) => {
  const s = await startCoop(browser, baseURL, { args: { idle: true, room: 'powder' } });
  await s.stepTo(400);
  const r = await s.pages[0].evaluate(() => {
    const B = window.__bmbp;
    const q = B.get('coop').players.find((x) => x.pid === 1);
    q.xTether = 3;
    q.xVX = 50;
    B.call('endRun', false);
    B.call('continueGame');
    return { tether: q.xTether, vx: q.xVX };
  });
  await s.close();
  expect(r).toEqual({ tether: -1, vx: 0 });
});

test("a teammate's vehicle stops flashing white after a hit (S07-8)", gate, async ({ browser, baseURL }) => {
  const s = await startCoop(browser, baseURL, { args: { idle: true } });
  await s.stepTo(700);
  await s.pages[0].evaluate(() => {
    for (const q of window.__bmbp.get('coop').players) {
      q.vehicle = { type: 'jeep', hp: 5, maxHp: 5, ttl: 30, entryInvulnT: 0, entryInvulnMax: 0, vx: 0, vy: 0, heading: 0, aim: 0, x: q.x, y: q.y, walk: 0, flash: 0, hit: 0.08, shootT: 1 };
      q.r = 18;
    }
  });
  await s.stepTo(730);
  const hits = await s.pages[0].evaluate(() => window.__bmbp.get('coop').players.map((q) => q.vehicle?.hit ?? 0));
  await s.close();
  expect(hits).toEqual([0, 0]);
});

test('if the host leaves during the Gauntlet class choice, guests are told instead of playing on alone (S13-6)', gate, async ({ browser, baseURL }) => {
  const s = await startCoop(browser, baseURL, { args: { idle: true, room: 'gauntlet' } });
  await s.stepTo(110);
  const before = await s.pages[1].evaluate(() => window.__bmbp.get('state').mode);
  await s.pages[0].evaluate(() => window.__bmbp.call('coopDisconnect', false));
  await s.stepTo(140);
  const r = await s.pages[1].evaluate(() => ({
    mode: window.__bmbp.get('state').mode,
    waitShown: !document.getElementById('coopWait').hidden,
    title: document.getElementById('coopWaitTitle').textContent,
    classPickerHidden: document.getElementById('gClassOverlay').classList.contains('hidden'),
  }));
  await s.close();
  expect(before).toBe('classChoice');
  expect(r).toEqual({ mode: 'netwait', waitShown: true, title: 'HOST LEFT THE SHOW', classPickerHidden: true });
});
