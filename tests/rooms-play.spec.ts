// Themed rooms found wanting in play and fixed: TILT's page boss bar stays off the table's dot-matrix display in the
// whole-table view (landscape, and turned on a portrait screen), and the pause screen names a room action only in a
// room that has one.
import {expect, test, type Page} from '@playwright/test';

interface Api { startPractice(room: string, loadout?: string): void; steps(n: number): void }
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;
const opacity = (page: Page, sel: string) => page.locator(sel).evaluate(e => getComputedStyle(e).opacity);

async function engine(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  await api(page, t => t.startPractice('tilt', 'engine'));
  await expect(page.locator('#ruleCard')).toBeVisible();   // the card takes Enter once it is up
  await page.keyboard.press('Enter');
  await expect(page.locator('#hudBoss')).toBeVisible();
}

for (const size of [{width: 1280, height: 760}, {width: 430, height: 860}]) {
  test(`TILT's page boss bar gives way to the table display in the whole-table view (${size.width} wide)`,
    async ({page}) => {
      await page.setViewportSize(size);
      await engine(page);
      const view = page.locator('#arenaView');
      if (await view.getAttribute('data-view') !== 'all') await view.click();
      await expect(page.locator('#arenaView')).toHaveAttribute('data-view', 'all');
      await expect.poll(() => opacity(page, '#hudBoss')).toBe('0');
      expect(await opacity(page, '#bossHint')).toBe('0');
      await page.locator('#arenaView').click();          // the close view keeps the page's bar
      await expect(page.locator('#arenaView')).toHaveAttribute('data-view', 'near');
      await expect.poll(() => opacity(page, '#hudBoss')).toBe('1');
    });
}

test('the pause screen names the room action only in a room that has one', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  for (const [room, action] of [['geometry', false], ['tilt', true]] as const) {
    await page.evaluate(r => (window as unknown as {__bmbp: Api}).__bmbp.startPractice(r), room);
    await expect(page.locator('#ruleCard')).toBeVisible();   // the card takes Enter once it is up
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await expect(page.locator('#runBoosts')).toContainText('earned sponsor stats stay active', {ignoreCase: true});
    if (action) await expect(page.locator('#runBoosts')).toContainText('use its room action');
    else await expect(page.locator('#runBoosts')).not.toContainText('room action');
    await page.locator('#resumeBtn').click();
  }
});
