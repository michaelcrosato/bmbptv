import {expect, test, type Page} from '@playwright/test';

// The room editor's test runs and keyboard flow in the browser: the test bar stays out of the game's dialogs, a
// finished test leads back to the editor, starting a test from a real run asks first, door lists read one letter per
// door, and focus never falls out of the editor.

interface Bmbp {
  mode(): string;
  startRoute(perk?: string): void;
  ui: {endRun(won: boolean): void};
  world(): {config: {kind: string; editorRoom: Record<string, unknown>}};
}
const mode = (page: Page) => page.evaluate(() => (window as unknown as {__bmbp: Bmbp}).__bmbp.mode());
const endRun = (page: Page, won: boolean) =>
  page.evaluate(w => (window as unknown as {__bmbp: Bmbp}).__bmbp.ui.endRun(w), won);
const runKind = (page: Page) =>
  page.evaluate(() => (window as unknown as {__bmbp: Bmbp}).__bmbp.world().config.kind);

async function openEditor(page: Page): Promise<void> {
  await page.locator('#titleEditor').click();
  await expect(page.locator('#roomEditor')).toBeVisible();
}

async function playRoom(page: Page): Promise<void> {
  await page.locator('#rePlay').click();
  await expect.poll(() => mode(page)).toBe('play');
  await expect(page.locator('#reTestBar')).toBeVisible();
}

test.beforeEach(async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  (page as unknown as {errors: string[]}).errors = errors;
  await page.goto('/');
  await expect(page.locator('#titleEditor')).toBeVisible();
});

test.afterEach(async ({page}) => {
  expect((page as unknown as {errors: string[]}).errors).toEqual([]);
});

test('the test bar hides under the pause menu and comes back on resume', async ({page}) => {
  await openEditor(page);
  await playRoom(page);
  await page.locator('#game').focus();
  await page.keyboard.press('Escape');
  await expect(page.locator('#resumeBtn')).toBeVisible();
  await expect(page.locator('#reTestBar')).toBeHidden();
  await page.locator('#resumeBtn').click();
  await expect.poll(() => mode(page)).toBe('play');
  await expect(page.locator('#reTestBar')).toBeVisible();
  // Edit room: the bar goes away while the editor is open, and Back plays on.
  await page.locator('#reTestEdit').click();
  await expect(page.locator('#roomEditor')).toBeVisible();
  await expect(page.locator('#reTestBar')).toBeHidden();
  await page.locator('#reClose').click();
  await expect.poll(() => mode(page)).toBe('play');
  await expect(page.locator('#reTestBar')).toBeVisible();
});

test('a finished test leads back to the draft; restarting keeps the test going', async ({page}) => {
  await openEditor(page);
  await page.locator('#re-name').fill('RESULTS ROOM');
  await playRoom(page);
  await endRun(page, true);
  await expect(page.locator('#endEyebrow')).toHaveText('ROOM TEST COMPLETE');
  await expect(page.locator('#reTestBar')).toBeHidden();
  await page.locator('#againBtn').click();
  await expect.poll(() => mode(page)).toBe('play');
  await expect(page.locator('#reTestBar')).toBeVisible();
  await endRun(page, false);
  await expect(page.locator('#endEyebrow')).toHaveText('ROOM TEST ENDED');
  await page.locator('#endEditor').click();
  await expect(page.locator('#roomEditor')).toBeVisible();
  await expect(page.locator('#reStatus')).toHaveText('Returned to your draft. Change the setup and play it again.');
  await expect(page.locator('#re-name')).toHaveValue('RESULTS ROOM');
  await expect(page.locator('#reHistory')).toBeVisible();
  await expect(page.locator('#reHistory')).toContainText('RESULTS ROOM');
  await page.locator('#reClose').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'title');
});

test('starting a test from a real run asks first', async ({page}) => {
  await page.evaluate(() => (window as unknown as {__bmbp: Bmbp}).__bmbp.startRoute('deepPockets'));
  await expect.poll(() => mode(page)).toBe('play');
  await page.locator('#game').focus();
  await page.keyboard.press('Escape');
  await page.locator('#pauseEditor').click();
  await expect(page.locator('#roomEditor')).toBeVisible();
  await page.locator('#rePlay').click();
  await expect(page.locator('#confirmCopy')).toHaveText('This ends your current run and starts a local room test. ' +
    'Test scores and records are not saved.');
  await page.locator('#confirmCancel').click();
  await expect(page.locator('#roomEditor')).toBeVisible();
  await expect(page.locator('#rePlay')).toBeFocused();
  await page.locator('#rePlay').click();
  await page.locator('#confirmAccept').click();
  await expect.poll(() => mode(page)).toBe('play');
  expect(await runKind(page)).toBe('editor');
});

test('door lists take one letter per door', async ({page}) => {
  await openEditor(page);
  await page.locator('#reTab-spawning').click();
  await page.locator('#re-doors').fill('NS');
  await page.locator('#re-burst').focus();
  await expect(page.locator('#re-doors')).toHaveValue('N, S');
  await page.locator('#re-doors').fill('NESWNESWNESWNESWN');
  await expect(page.locator('#re-doors-error')).toHaveText('Door order: use at most 16 doors.');
  await expect(page.locator('#re-doors')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#reSave')).toBeDisabled();
});

test('focus stays in the editor when rows go away, so shortcuts keep working', async ({page}) => {
  await openEditor(page);
  await page.locator('#reTab-spawning').click();
  await page.locator('#re-mix-add').click();
  await expect(page.locator('#re-mix-2-type')).toBeFocused();
  await page.locator('#re-mix-2-remove').click();
  await expect(page.locator('#re-mix-1-remove')).toBeFocused();
  await page.locator('#re-mix-1-remove').click();
  await expect(page.locator('#re-mix-0-remove')).toBeFocused();
  // A click on plain text keeps the keyboard in the editor: Ctrl+Z still undoes.
  await page.locator('#reHeading').click();
  await page.keyboard.press('Control+z');
  await expect(page.locator('#reStatus')).toHaveText('Edit undone.');
  await expect(page.locator('#re-mix-1-type')).toBeVisible();
  // Clearing the layout disables its button; focus moves to the enemy list.
  await page.locator('#reTab-layout').click();
  await page.locator('#rePlaceCenter').click();
  // Changing the selected enemy's type keeps focus on its field, and keeps it inside the arena for its size.
  await page.locator('#re-initialEnemies-0-x').fill('935');
  await page.locator('#re-initialEnemies-0-type').focus();
  await page.locator('#re-initialEnemies-0-type').selectOption('tank');
  await expect(page.locator('#re-initialEnemies-0-type')).toBeFocused();
  await expect(page.locator('#re-initialEnemies-0-x')).toHaveValue('930');
  await page.locator('#reClearLayout').click();
  await expect(page.locator('#rePlacedList')).toBeFocused();
});
