// The one-file game (bmbptv.html, `npm run build`) opened straight from disk: no server, nothing beside it.
import {pathToFileURL} from 'node:url';
import {expect, test} from '@playwright/test';

const pageUrl = pathToFileURL('bmbptv.html').href;

test('the one-file game plays from disk with its font, sounds and privacy page', async ({page, context}) => {
  const problems: string[] = [];
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') problems.push(m.text()); });
  await page.goto(pageUrl);
  await expect(page.locator('#startBtn')).toBeVisible();
  expect(await page.evaluate(async () => (await document.fonts.load('16px Showtime')).length)).toBe(1);
  const [privacy] = await Promise.all([context.waitForEvent('page'), page.locator('#policyLinks a').first().click()]);
  await expect(privacy.locator('h1')).toContainText('Privacy');

  // The first press switches sound on: every voice and the music are read from inside the page.
  await page.locator('#startBtn').click();
  await expect(page.locator('#slotCreate0')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(problems).toEqual([]);
});
