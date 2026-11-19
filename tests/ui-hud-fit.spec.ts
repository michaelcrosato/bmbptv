// The HUD's words fit at the window shapes where they are tightest (4:3, and a phone either way up): in the route and
// in every themed room and The House, no line is cut short or runs off screen, and none lies on another. Two bugs this
// caught: a boss's hint covered the objective and secret lines (4:3 and phones), and on an upright phone the boss bar
// ran into the BONUSES button and the camera button, while the objective lines were cut short ("…").
import {expect, test} from '@playwright/test';
import {textMisfits} from './text-fit.ts';

interface Api { startRoute(): void; startPractice(room: string): void; steps(n: number): void; rooms(): string[] }
const bmbp = 'window.__bmbp';

for (const [width, height] of [[1024, 768], [844, 390], [390, 844]] as const) {
  test(`every room's HUD fits at ${width}x${height}`, async ({page}) => {
    test.setTimeout(180_000);
    await page.setViewportSize({width, height});
    await page.goto('/');
    await expect(page.locator('#startBtn')).toBeVisible();
    const rooms = ['route', ...await page.evaluate(() => (window as unknown as {__bmbp: Api}).__bmbp.rooms())];
    const misfits: string[] = [];
    for (const room of rooms) {
      await page.goto('/');
      await expect(page.locator('#startBtn')).toBeVisible();
      if (room === 'route') await page.evaluate(`${bmbp}.startRoute()`);
      else {
        await page.evaluate(`${bmbp}.startPractice('${room}')`);
        await page.waitForTimeout(250);
        await page.keyboard.press('Enter');
      }
      await page.evaluate(`${bmbp}.steps(300)`);
      await page.waitForTimeout(250);
      for (const m of await textMisfits(page)) misfits.push(`${room}: ${m}`);
    }
    expect(rooms.length).toBeGreaterThan(10);
    await page.evaluate(`${bmbp}.startPractice('house')`);
    await page.waitForTimeout(250);
    await page.keyboard.press('Enter');
    await page.evaluate(`${bmbp}.steps(300)`);
    await expect(page.locator('#bossHint')).toBeVisible();   // the House really has its bar and hint up
    expect(misfits).toEqual([]);
  });
}
