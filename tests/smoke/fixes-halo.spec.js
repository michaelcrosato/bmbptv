// Pins for fixed Ringfall (Halo) bugs.
import { test, expect } from '@playwright/test';
import { openGame } from '../replay/harness.js';

test('the Ringfall hint follows the mission stage (S04-4)', async ({ page }) => {
  const errors = await openGame(page, { seed: 7 });
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('halo');
    for (let i = 0; i < 5; i++) window.__env.frame();
    const out = { relays: B.call('arcadeContextPrompt') };
    B.get('enemies').length = 0;
    B.call('hHunters');
    out.hunters = B.call('arcadeContextPrompt');
    B.call('hBoss');
    out.zealot = B.call('arcadeContextPrompt');
    B.call('hExtract');
    out.extract = B.call('arcadeContextPrompt');
    return out;
  });
  expect(r.relays).toContain('CAPTURE THE 3 RELAYS');
  expect(r.hunters).toContain('HUNTERS');
  expect(r.zealot).toContain('SHIELD');
  expect(r.extract).toContain('LANDING PAD');
  expect(errors).toEqual([]);
});

test('leaving Ringfall drops its room state, and coming back still works (S11-14)', async ({ page }) => {
  const errors = await openGame(page, { seed: 5 });
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('halo');
    for (let k = 0; k < 120; k++) window.__env.frame();
    B.call('hFinish');
    for (let k = 0; k < 120; k++) window.__env.frame();
    if (!B.call('roomRecord', 'halo').cleared) B.call('finishRoom');
    B.call('enterCircuitRoom', 'last', 2);
    const stale = B.get('state').halo ?? null;
    for (let k = 0; k < 30; k++) window.__env.frame();
    B.call('enterCircuitRoom', 'halo', 0);
    for (let k = 0; k < 60; k++) window.__env.frame();
    const h = B.get('state').halo;
    return { stale, stage: h.stage, relays: h.relays.every((x) => x.captured), phase: B.get('state').phase };
  });
  expect(r.stale).toBeNull();
  expect(r).toMatchObject({ stage: 'clear', relays: true, phase: 'exit' });
  expect(errors).toEqual([]);
});

test('a co-op death in Ringfall announces the downed player once (S11-3)', async ({ page }) => {
  await openGame(page, { seed: 7 });
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('halo');
    B.setInput({});
    for (let i = 0; i < 200; i++) window.__env.frame();
    const coop = B.get('coop');
    const p = B.get('p');
    const s = B.get('state');
    s.halo.ready = 0;
    s.arcadeInputLock = 0;
    Object.assign(p, { hHP: 1, hShield: 0, invuln: 0, invulnerabilityT: 0, connected: true, pid: 0 });
    const saved = { running: coop.running, role: coop.role, players: coop.players };
    Object.assign(coop, { running: true, role: 'host', players: [p] });
    const before = coop.events.length;
    B.call('hitPlayer', 50);
    const notices = coop.events.slice(before).filter((e) => e.type === 'notice').map((e) => e.text);
    Object.assign(coop, saved);
    return { lives: p.lives, notices };
  });
  expect(r.lives).toBe(2);
  expect(r.notices).toEqual(['P1 DOWN / 2 LIVES LEFT']);
});
