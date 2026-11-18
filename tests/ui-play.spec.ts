// The UI during play: the arena view button and Z (also behind the pause menu), the pause menu's questions, the
// touch stick hint, rule cards (LET'S GO, or ending by themselves, with focus back on the arena) and class picks.
import {expect, test, type Page} from '@playwright/test';

interface Api {
  mode(): string; startRoute(perk?: string): void; startPractice(room: string): void; steps(n: number): void;
  ui: {touch(on: boolean): void};
}
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;
const mode = (page: Page) => api(page, t => t.mode());

async function play(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  await api(page, t => t.startRoute('deepPockets'));
  await api(page, t => t.steps(320));
  return errors;
}

test('the view button names the other view, and Z switches it in play and behind the pause menu', async ({page}) => {
  const errors = await play(page);
  const view = page.locator('#arenaView');
  await expect(view).toHaveAttribute('data-view', 'all');
  await expect(view).toHaveText('NEAR');
  await expect(view).toHaveAttribute('aria-label', 'Full arena view. Switch to close view.');
  await view.click();
  await expect(view).toHaveAttribute('data-view', 'near');
  await expect(view).toHaveText('ALL');
  await expect(page.locator('#a11yStatus')).toHaveText('Close view follows your player.');
  await expect(page.locator('#game')).toBeFocused();
  await page.keyboard.press('KeyZ');
  await expect(view).toHaveAttribute('data-view', 'all');
  await expect(page.locator('#a11yStatus')).toHaveText('Full arena view.');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bmbp2-camera') ?? '{}').data))
    .toMatchObject({landscape: 'all'});
  await page.keyboard.press('Escape');
  await expect.poll(() => mode(page)).toBe('paused');
  await page.keyboard.press('KeyZ');
  await expect(view).toHaveAttribute('data-view', 'near');
  await expect(page.locator('#resumeBtn')).toBeFocused();
  expect(errors).toEqual([]);
});

test('pause asks before restarting, and Q opens the map from the pause menu and back', async ({page}) => {
  await play(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pauseHeading')).toHaveText('BROADCAST PAUSED');
  await expect(page.locator('.pause-keys')).toContainText('Q OPENS THE MAP');
  await page.keyboard.press('KeyQ');
  await expect(page.locator('#mapHeading')).toBeVisible();
  await expect(page.locator('.map-instruction')).toContainText('The game is paused.');
  await page.keyboard.press('KeyQ');
  await expect(page.locator('#resumeBtn')).toBeFocused();
  await page.locator('#restartBtn').click();
  await expect(page.locator('#confirmHeading')).toHaveText('RESTART THIS RUN?');
  await page.locator('#confirmAccept').click();
  await expect(page.locator('#contestantsHeading')).toBeVisible();
  expect(await mode(page)).toBe('contestants');
});

test('touch players get a short hint about the sticks when play begins', async ({page}) => {
  await play(page);
  await api(page, t => t.ui.touch(true));
  await expect(page.locator('#touchHint')).toBeVisible();
  await expect(page.locator('#touchHint')).toHaveText('LEFT: MOVE + AUTO-FIRE · RIGHT: MANUAL AIM');
  await api(page, t => t.steps(600));
  await expect(page.locator('#touchHint')).toBeHidden();
});

test('when a rule card starts the room by itself, focus goes back to the arena', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  await api(page, t => t.startPractice('robotron'));
  await expect(page.locator('#ruleCardGo')).toBeFocused();
  await api(page, t => t.steps(400));
  await expect(page.locator('#ruleCard')).toBeHidden();
  await expect(page.locator('#game')).toBeFocused();
});

test("LET'S GO starts a themed room at once", async ({page}) => {
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  await api(page, t => t.startPractice('robotron'));
  await expect(page.locator('#ruleCardGo')).toBeFocused();
  await page.keyboard.press('Enter');
  await api(page, t => t.steps(2));
  await expect(page.locator('#ruleCard')).toBeHidden();
  await expect(page.locator('#game')).toBeFocused();
});

test('a class picked with its number key closes the choice screen', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  await api(page, t => t.startPractice('gauntlet'));
  await expect(page.locator('#ruleCard')).toBeVisible();   // the card takes Enter once it is up
  await page.keyboard.press('Enter');                               // past the room's rule card
  await expect(page.locator('#choiceHeading')).toBeVisible();
  await page.keyboard.press('Digit2');
  await api(page, t => t.steps(2));
  await expect(page.locator('#choiceHeading')).toHaveCount(0);
  expect(await mode(page)).toBe('play');
});
