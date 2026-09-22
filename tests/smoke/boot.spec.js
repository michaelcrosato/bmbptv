import { test, expect } from '@playwright/test';

function watchForProblems(page) {
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console.error: ${m.text()}`));
  page.on('response', (r) => {
    if (r.url().startsWith('http://127.0.0.1:4317') && r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`);
  });
  return problems;
}

test('game boots, starts a show, and runs without errors', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.goto('/');
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForTimeout(1500);
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(3000);
  expect(problems).toEqual([]);
});

test('title screen art is drawn by the game, with no image files', async ({ page }) => {
  const images = [];
  page.on('request', (r) => r.resourceType() === 'image' && images.push(r.url()));
  await page.goto('/');
  for (const selector of ['canvas.show-stage', 'canvas.show-splash-logo', 'canvas.show-logo']) {
    const painted = await page.locator(selector).evaluate((c) => {
      const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let opaque = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) opaque++;
      return opaque / (data.length / 4);
    });
    expect(painted, `${selector} should have artwork on it`).toBeGreaterThan(0.2);
  }
  await expect(page.locator('#showEnter')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#startBtn')).toBeVisible();
  expect(images.filter((u) => !u.startsWith('data:'))).toEqual([]);
});
