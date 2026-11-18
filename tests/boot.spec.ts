import {expect, test} from '@playwright/test';

test('boots to the title, creates a contestant, starts a run and plays', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  await page.locator('#startBtn').click();
  await page.locator('#slotCreate0').click();
  await page.locator('#contestantName').fill('Ann');
  await page.locator('#namingCreate').click();
  await expect(page.locator('#hubHeading')).toHaveText('Ann');
  await page.locator('#hubStart').click();
  const mode = () => page.evaluate(() => (window as unknown as {__bmbp: {mode(): string}}).__bmbp.mode());
  await expect.poll(mode).toBe('play');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyD');
  expect(errors).toEqual([]);
});

test('privacy and terms open inside the game, never a new tab', async ({page, context}) => {
  await page.goto('/');
  let tabs = 0;
  context.on('page', () => { tabs++; });
  await page.locator('#termsOpen').click();
  await expect(page.locator('#polTermsTab')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-screen="privacy"]')).toContainText('fictional');
  await page.keyboard.press('Escape');
  await page.locator('#privacyOpen').click();
  await expect(page.locator('[data-screen="privacy"]')).toContainText('sends nothing anywhere');
  expect(tabs).toBe(0);
});
