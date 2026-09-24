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

test('keeps the privacy and terms links on the title', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('a[href="privacy.html"]')).toHaveText('PRIVACY');
  await expect(page.locator('a[href="privacy.html#terms"]')).toHaveText('TERMS');
});
