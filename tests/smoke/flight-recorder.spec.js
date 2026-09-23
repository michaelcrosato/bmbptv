import { test, expect } from '@playwright/test';
import { readFileSync, rmSync } from 'node:fs';
import { openGame } from '../replay/harness.js';

// The file this page's save wrote, named in its "REPLAY SAVED" message (tests run in parallel and share recordings/).
/** @param {import('@playwright/test').Page} page */
async function savedReplay(page) {
  const toast = page.locator('#recordToast');
  await expect(toast).toContainText('REPLAY SAVED');
  const name = /\d{4}-\d\d-\d\dT[\d-]+/.exec((await toast.textContent()) || '')?.[0];
  const path = `recordings/${name}.json`;
  const rec = JSON.parse(readFileSync(path, 'utf8'));
  rmSync(path);
  return rec;
}

test('pressing F10 saves a replay of the current run', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    const B = window.__bmbp;
    window.__env.frame();
    for (const id of ['showEnter', 'startBtn', 'perkA']) document.getElementById(id).click();
    for (let k = 0; k < 120; k++) {
      B.setInput(window.__bots.hunter(k, B));
      window.__env.frame();
    }
  });
  await page.keyboard.press('F10');
  const rec = await savedReplay(page);
  expect(rec.start.kind).toBe('normal');
  expect(rec.steps).toBeGreaterThanOrEqual(120);
  expect(rec.checks.length).toBe(2);
});

test('on a phone, the pause menu has a button that saves a replay', async ({ page }) => {
  await openGame(page);
  const shown = await page.evaluate(() => {
    const B = window.__bmbp;
    window.__env.frame();
    const hiddenOnDesktop = document.getElementById('pauseSaveReplay').hidden;
    B.call('setInputMode', true);
    for (const id of ['showEnter', 'startBtn', 'perkA']) document.getElementById(id).click();
    for (let k = 0; k < 60; k++) {
      B.setInput(window.__bots.hunter(k, B));
      window.__env.frame();
    }
    B.call('pauseGame');
    return { hiddenOnDesktop, hiddenOnPhone: document.getElementById('pauseSaveReplay').hidden };
  });
  expect(shown).toEqual({ hiddenOnDesktop: true, hiddenOnPhone: false });
  await page.locator('#pauseSaveReplay').click();
  const rec = await savedReplay(page);
  expect(rec.events.some((e) => e.id === 'pauseSaveReplay')).toBe(false);
});
