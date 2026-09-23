// The flight recorder (F10) must capture a run exactly: record a bot session at 30, 60 and 144 frames per second,
// replay each recording in a fresh page at 60, and require every gameplay hash to match.
import { test, expect } from '@playwright/test';
import { installReplayEnv } from './env.js';
import { waitInPage } from './harness.js';
import { installBots } from './bot.js';

const RATES = [
  { hz: 30, frameMs: 2000 / 60 + 1e-6, frames: 450 },
  { hz: 60, frameMs: 1000 / 60 + 1e-6, frames: 900 },
  { hz: 144, frameMs: 1000 / 144 + 1e-5, frames: 2160 },
];

async function open(browser, baseURL, seed, frameMs) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, baseURL });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(installReplayEnv, { seed, frameMs });
  await page.addInitScript(installBots);
  await page.goto('/');
  await waitInPage(page, () => window.__bmbp && window.__env);
  return { page, errors };
}

for (const rate of RATES) {
  test(`a run recorded at ${rate.hz} frames per second replays exactly`, { tag: '@gate' }, async ({ browser, baseURL }) => {
    test.setTimeout(300_000);
    const live = await open(browser, baseURL, 11, rate.frameMs);
    const rec = await live.page.evaluate((frames) => {
      const B = window.__bmbp;
      window.__env.frame();
      for (const id of ['showEnter', 'startBtn', 'perkB']) document.getElementById(id).click();
      for (let k = 1; k <= frames; k++) {
        const input = window.__bots.hunter(k, B);
        if (k % 150 === 75) input.tap = ['Space'];
        if (k % 400 === 200) input.tap = [...(input.tap || []), 'KeyP'];
        if (k % 400 === 230) input.tap = [...(input.tap || []), 'KeyP'];
        B.setInput(input);
        window.__env.frame();
      }
      const flight = B.get('flight');
      return JSON.parse(JSON.stringify({ ...flight.rec, steps: B.call('flightStep'), final: B.call('gameplayHash') }));
    }, rate.frames);
    await live.page.close();
    expect(rec.checks.length).toBeGreaterThan(10);
    expect(rec.start.kind).toBe('normal');
    const again = await open(browser, baseURL, 99, null);
    const replay = await again.page.evaluate((r) => {
      window.__env.frame();
      return window.__bmbp.replay(r);
    }, rec);
    await again.page.close();
    expect(live.errors).toEqual([]);
    expect(again.errors).toEqual([]);
    expect(replay.checks).toEqual(rec.checks);
    expect(replay.final).toBe(rec.final);
  });
}
