// Save replay without Dev Mode: the pause menu (on a phone) and the results save the run's recording as a file that
// replays exactly, and say so.
import {readFile} from 'node:fs/promises';
import {expect, test, type Download, type Page} from '@playwright/test';

interface Api {
  mode(): string; startPractice(room: string): void; steps(n: number): void;
  replaySession(data: unknown): {ok: boolean};
  ui: {endRun(won: boolean): void};
}
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;

async function practice(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  await api(page, t => { t.startPractice('powder'); t.steps(120); });
}

// The saved file is a session that `npm run replay` reads and that plays back the same in this build.
async function expectReplay(page: Page, file: Download): Promise<void> {
  expect(file.suggestedFilename()).toMatch(/^bmbp-replay-powder-\d+\.json$/);
  const session = JSON.parse(await readFile(await file.path(), 'utf8')) as {count: number};
  expect(session.count).toBeGreaterThanOrEqual(120);
  const report = await page.evaluate(s => (window as unknown as {__bmbp: Api}).__bmbp.replaySession(s), session);
  expect(report.ok, JSON.stringify(report)).toBe(true);
}

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

  test('the pause menu saves the replay', async ({page}) => {
    await practice(page);
    await page.locator('#touchPause').tap();
    await expect.poll(() => api(page, t => t.mode())).toBe('paused');
    const replay = page.locator('#pauseReplay');
    await expect(replay).toBeVisible();
    await expect(page.locator('#pauseReplayNote')).toBeHidden();
    const download = page.waitForEvent('download');
    await replay.tap();
    await expectReplay(page, await download);
    await expect(page.locator('#pauseReplayNote')).toHaveText('Replay saved.');
  });
});

test('the results save the replay', async ({page}) => {
  await practice(page);
  await api(page, t => t.ui.endRun(false));
  await expect(page.locator('#endReplay')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.locator('#endReplay').click();
  await expectReplay(page, await download);
  await expect(page.locator('#endReplayNote')).toHaveText('Replay saved.');
  await expect(page.locator('#a11yStatus')).toHaveText('Replay saved.');
});
