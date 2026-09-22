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
