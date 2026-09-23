// Every imported F10 flight recording (tests/recordings/*.json) must replay exactly, with no page errors.
import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { installReplayEnv } from './env.js';
import { waitInPage } from './harness.js';

const files = existsSync('tests/recordings') ? readdirSync('tests/recordings').filter((f) => f.endsWith('.json')) : [];

for (const file of files) {
  test(`recording ${file} replays exactly`, async ({ page }) => {
    test.setTimeout(600_000);
    const rec = JSON.parse(readFileSync(`tests/recordings/${file}`, 'utf8'));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(installReplayEnv, { seed: 1 });
    await page.goto('/');
    await waitInPage(page, () => window.__bmbp && window.__env);
    const replay = await page.evaluate((r) => {
      window.__env.frame();
      return window.__bmbp.replay(r);
    }, rec);
    expect(errors).toEqual([]);
    expect(replay.checks).toEqual(rec.checks);
  });
}
