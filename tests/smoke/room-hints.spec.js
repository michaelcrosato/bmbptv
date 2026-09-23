// Themed rooms explain themselves the way 90s arcade games did: a short countdown, then one hint at a time on screen,
// without pausing the game. Standard rooms have no hints, and there is no rules card or prompt box anywhere.
import { test, expect } from '@playwright/test';
import { openGame } from '../replay/harness.js';

test('a themed room opens with a short countdown while the room waits, then plays', async ({ page }) => {
  const errors = await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('tilt', { skipIntro: false });
    B.setInput({});
    const tilt = () => B.call('tState');
    const start = { counting: !!B.get('state').roomIntro, time: tilt().time };
    for (let i = 0; i < 120; i++) window.__env.frame();
    const during = { counting: !!B.get('state').roomIntro, time: tilt().time };
    for (let i = 0; i < 120; i++) window.__env.frame();
    const after = { counting: !!B.get('state').roomIntro, time: tilt().time };
    return {
      start,
      during,
      after,
      card: !!document.getElementById('arcadeRules'),
      box: !!document.getElementById('arcadePrompt'),
    };
  });
  expect(r.start.counting).toBe(true);
  expect(r.during).toEqual({ counting: true, time: r.start.time });
  expect(r.after.counting).toBe(false);
  expect(r.after.time).toBeGreaterThan(r.start.time);
  expect(r.card).toBe(false);
  expect(r.box).toBe(false);
  expect(errors).toEqual([]);
});

test("a themed room's hints show one at a time, 5 seconds each, over its first 30 seconds", async ({ page }) => {
  await openGame(page);
  const seen = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('robotron', { skipIntro: false });
    const at = (t) => {
      B.get('state').roomHints.t = t;
      return B.call('currentRoomHint')?.text ?? null;
    };
    return [0.1, 4.9, 6, 7.6, 14, 15.1, 22.6, 27, 29.9].map(at);
  });
  expect(seen).toEqual([
    'SAVE THE HUMANS',
    'SAVE THE HUMANS',
    null,
    'Touch humans before robots reach them.',
    null,
    'Rescues charge your T / Y: EMP.',
    'Clear 5 waves. Hulks cannot be killed.',
    'Clear 5 waves. Hulks cannot be killed.',
    null,
  ]);
});

test('the hints clock runs during the countdown and the hints are gone after 30 seconds', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('halo', { skipIntro: false });
    const firstDuringCountdown = !!B.get('state').roomIntro && B.call('currentRoomHint')?.i === 0;
    B.get('state').roomHints.t = 29.99;
    window.__env.frame();
    window.__env.frame();
    return { firstDuringCountdown, gone: B.get('state').roomHints === null };
  });
  expect(r).toEqual({ firstDuringCountdown: true, gone: true });
});

test('standard rooms start straight away, without a countdown or hints', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    const out = {};
    for (const id of ['motor', 'fanclub', 'vault']) {
      B.startRoom(id, { skipIntro: false });
      out[id] = [B.get('state').roomIntro, B.get('state').roomHints];
    }
    return out;
  });
  expect(r).toEqual({ motor: [null, null], fanclub: [null, null], vault: [null, null] });
});
