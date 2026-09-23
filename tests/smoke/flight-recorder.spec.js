import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { openGame } from '../replay/harness.js';

test('pressing F10 saves a replay of the current run', async ({ page }) => {
  const before = existsSync('recordings') ? readdirSync('recordings') : [];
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
  await expect(page.locator('#recordToast')).toContainText('REPLAY SAVED');
  const added = readdirSync('recordings').filter((f) => !before.includes(f));
  expect(added.length).toBe(1);
  const rec = JSON.parse(readFileSync(`recordings/${added[0]}`, 'utf8'));
  rmSync(`recordings/${added[0]}`);
  expect(rec.start.kind).toBe('normal');
  expect(rec.steps).toBeGreaterThanOrEqual(120);
  expect(rec.checks.length).toBe(2);
});

test('on a phone, the pause menu has a button that saves a replay', async ({ page }) => {
  const before = existsSync('recordings') ? readdirSync('recordings') : [];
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
  await expect(page.locator('#recordToast')).toContainText('REPLAY SAVED');
  const added = readdirSync('recordings').filter((f) => !before.includes(f));
  expect(added.length).toBe(1);
  const rec = JSON.parse(readFileSync(`recordings/${added[0]}`, 'utf8'));
  rmSync(`recordings/${added[0]}`);
  expect(rec.events.some((e) => e.id === 'pauseSaveReplay')).toBe(false);
});
