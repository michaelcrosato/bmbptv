// The one-file game (bmbptv.html, `npm run build`) opened straight from disk: no server, nothing beside it.
import {pathToFileURL} from 'node:url';
import {expect, test} from '@playwright/test';

const pageUrl = pathToFileURL('bmbptv.html').href;

test('the one-file game plays from disk with its font, sounds and privacy screen', async ({page}) => {
  const problems: string[] = [];
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') problems.push(m.text()); });
  await page.goto(pageUrl);
  await expect(page.locator('#startBtn')).toBeVisible();
  expect(await page.evaluate(async () => (await document.fonts.load('16px Showtime')).length)).toBe(1);
  await page.locator('#privacyOpen').click();
  await expect(page.locator('[data-screen="privacy"]')).toContainText('sends nothing anywhere');
  await page.keyboard.press('Escape');

  // The first press switches sound on: every voice and the music are read from inside the page.
  await page.locator('#startBtn').click();
  await expect(page.locator('#slotCreate0')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(problems).toEqual([]);
});
