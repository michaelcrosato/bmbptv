// Dev Mode flows around a running test: values changed while the panel holds the game, restarting a test from the
// pause menu, the run ending under the panel, room tabs, the room editor, the map tour's NEXT MAP, and keyboard use of
// the panel and the paused-test controls.
import {expect, test, type Page} from '@playwright/test';

interface Api {
  mode(): string; steps(n: number): void; tuning(): Record<string, unknown>; world(): unknown;
  summary(): {room: string; tick: number; hp: number[]} | null; ui: {endRun(won: boolean): void};
}
const call = <T>(page: Page, fn: (api: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;
const mode = (page: Page) => call(page, api => api.mode());
const summary = (page: Page) => call(page, api => api.summary());
const player = (page: Page) => call(page, api => (api.world() as {players: {shield: number}[]}).players[0]);
const focused = (page: Page, attr: string) => page.evaluate(a => document.activeElement?.getAttribute(a) ?? null, attr);

async function openPanel(page: Page): Promise<void> {
  await page.keyboard.press('F8');
  await expect(page.locator('#dmPanel')).toBeVisible();
}

// Set one setting through the search box (it finds settings in collapsed groups too).
async function setting(page: Page, words: string, id: string, value: string): Promise<void> {
  await page.locator('#dmFind').fill(words);
  await page.locator(id).fill(value);
  await page.locator(id).press('Enter');
  await page.locator('#dmFind').fill('');
}

async function startTest(page: Page, room = 'money', tour = false): Promise<void> {
  await openPanel(page);
  await page.locator('[data-tab="quick"]').click();
  await page.locator('#dev-f-test_room').selectOption(room);
  if (tour) await page.locator('#dev-f-test_mode').selectOption('all');
  await page.locator('[data-foot="start"]').click();
  await expect(page.locator('#dmPanel')).toBeHidden();
  await expect.poll(() => mode(page)).toBe('play');
}

test.beforeEach(async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  (page as unknown as {errors: string[]}).errors = errors;
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
});
test.afterEach(async ({page}) => {
  expect((page as unknown as {errors: string[]}).errors).toEqual([]);
});

test('a value changed twice while the panel holds a test ends with the last value in the run', async ({page}) => {
  await startTest(page);
  await openPanel(page);
  await page.locator('[data-tab="player"]').click();
  const speed = page.locator('#dev-f-player_speed');
  await speed.fill('300');
  await speed.press('Enter');
  await speed.fill('205');                                   // back to the default before the game moved on
  await speed.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.locator('#dmPanel')).toBeHidden();
  await call(page, api => api.steps(2));
  expect((await call(page, api => api.tuning()))['player.speed']).toBeUndefined();
});

test('restarting a test from the pause menu brings the selected loadout back', async ({page}) => {
  await openPanel(page);
  await setting(page, 'starting shield', '#dev-f-test_shield', '20');
  await setting(page, 'starting health', '#dev-f-test_lives', '99');   // standing still for 10 s costs a few HP
  await page.keyboard.press('Escape');
  await startTest(page);
  await call(page, api => api.steps(5));
  expect((await player(page)).shield).toBeGreaterThan(15);
  await call(page, api => api.steps(600));                 // the shield runs down
  expect((await player(page)).shield).toBeLessThan(15);
  await page.keyboard.press('Escape');
  await page.locator('#restartBtn').click();
  await page.locator('#confirmAccept').click();
  await expect.poll(() => mode(page)).toBe('play');
  await expect.poll(async () => (await player(page)).shield).toBeGreaterThan(15);
  expect(await call(page, api => (api.world() as {config: {kind: string}}).config.kind)).toBe('dev');
});

test('when the run ends under the panel, closing it leaves the results in place', async ({page}) => {
  await startTest(page);
  await openPanel(page);
  await call(page, api => api.ui.endRun(false));
  await expect.poll(() => mode(page)).toBe('ended');
  await page.locator('.dev-back').click();
  await expect(page.locator('#dmPanel')).toBeHidden();
  expect(await mode(page)).toBe('ended');
  await expect(page.locator('#againBtn')).toBeVisible();
});

test('the panel keeps keyboard focus on the control just used, and arrow keys move between tabs', async ({page}) => {
  await startTest(page);
  await openPanel(page);
  await page.locator('[data-tab="quick"]').click();
  await page.locator('[data-action="heal"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dev-status')).toContainText('Applied: restore health and shield');
  expect(await focused(page, 'data-action')).toBe('heal');
  await page.locator('[data-tab="quick"]').focus();
  await page.keyboard.press('ArrowDown');
  expect(await focused(page, 'data-tab')).toBe('diagnostics');
  await expect(page.locator('[data-tab="diagnostics"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#dmContent')).toHaveAttribute('aria-labelledby', 'dmTab-diagnostics');
});

test('a room tab starts its room, and its actions say where they work', async ({page}) => {
  await startTest(page);
  await openPanel(page);
  await page.locator('[data-tab="robotron"]').click();
  await page.locator('.dev-box', {hasText: 'Room actions'}).locator('[data-action]').first().click();
  await expect(page.locator('.dev-status')).toContainText(/^Enter .+ first\.$/);
  await page.locator('[data-start^="robotron:"]').first().click();
  await expect(page.locator('#dmPanel')).toBeHidden();
  await expect.poll(async () => (await summary(page))?.room).toBe('robotron');
});

test('the map tour covers every room a test can start in', async ({page}) => {
  await openPanel(page);
  await page.locator('[data-tab="quick"]').click();
  const rooms = await page.locator('#dev-f-test_room option').count();
  expect(rooms).toBeGreaterThanOrEqual(37);                 // the route, its secrets, the themed rooms and theirs
  await expect(page.locator('[data-start="tour"]')).toHaveText(`PLAY ALL ${rooms} MAPS`);
});

test('the map tour moves to the next map from the on-screen bar', async ({page}) => {
  await startTest(page, 'money', true);
  const next = page.locator('.dev-bar button', {hasText: 'NEXT MAP'});
  await expect(next).toBeVisible({timeout: 10_000});
  await expect(page.locator('.dev-tour')).toContainText('Map 1 /');
  await next.click();
  await expect.poll(async () => (await summary(page))?.room).toBe('fanclub');
  await expect(page.locator('.dev-tour')).toContainText('Map 2 /', {timeout: 10_000});
});

test('while a test is paused, Tab stays on the on-screen controls and "." steps', async ({page}) => {
  await startTest(page);
  await page.keyboard.press('F9');
  await expect(page.locator('.dev-dock')).toBeVisible();
  const inLayer = () => page.evaluate(() => !!document.activeElement?.closest('#dmLayer'));
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press(i % 3 === 2 ? 'Shift+Tab' : 'Tab');
    expect(await inLayer()).toBe(true);
  }
  const t0 = (await summary(page))?.tick ?? 0;
  await page.keyboard.press('Period');
  expect((await summary(page))?.tick).toBe(t0 + 1);
});

test('the Rooms tab opens the room editor, which returns to the title when it closes', async ({page}) => {
  await openPanel(page);
  await page.locator('[data-tab="rooms"]').click();
  await page.locator('[data-start="editor"]').click();
  await expect(page.locator('#dmPanel')).toBeHidden();
  await expect(page.locator('#roomEditor')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'editor');
  await page.keyboard.press('Escape');
  await expect.poll(() => mode(page)).toBe('title');
});

test('keys pressed on the on-screen bar work the bar, not the game; a click hands focus back', async ({page}) => {
  await startTest(page);
  const stats = page.locator('.dev-bar button').first();
  await expect(stats).toBeVisible({timeout: 10_000});
  const wipes = () => call(page, api => (api.world() as {players: {wipes: number}[]}).players[0]?.wipes);
  expect(await wipes()).toBe(1);
  await stats.focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.dev-diag')).toBeVisible();     // Space pressed the STATS button...
  await call(page, api => api.steps(5));
  expect(await wipes()).toBe(1);                              // ...and did not also use the stored wipe
  await stats.click();
  await expect(page.locator('.dev-diag')).toBeHidden();
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('game');
});

test('tool choices stay after an action, and a picker chooses which settings show', async ({page}) => {
  await startTest(page);
  await openPanel(page);
  await page.locator('[data-tab="enemies"]').click();
  await expect(page.locator('.dev-group summary', {hasText: /^Tank$/})).toHaveCount(0);
  await page.locator('#dmEnemy').selectOption('tank');
  await expect(page.locator('.dev-group[open] summary', {hasText: /^Tank$/})).toBeVisible();
  await expect(page.locator('.dev-group summary', {hasText: /^Grunt$/})).toHaveCount(0);
  await page.locator('#dmSpawnCount').fill('2');
  await page.locator('#dmSpawnCount').press('Tab');
  await page.locator('[data-action="spawn"]').click();
  await expect(page.locator('.dev-status')).toContainText('Spawned 2 Tank');
  await expect(page.locator('#dmEnemy')).toHaveValue('tank');         // ready to spawn the same again
  await expect(page.locator('#dmSpawnCount')).toHaveValue('2');
  await page.locator('[data-tab="weapons"]').click();
  await page.locator('#dmWeapon').selectOption('rocket');
  await page.locator('[data-action="equip"]').click();
  await expect(page.locator('#dmWeapon')).toHaveValue('rocket');
  await expect(page.locator('.dev-group summary', {hasText: 'Rockets'})).toBeVisible();
});

test('"apply values to live enemies" uses a speed changed just before it', async ({page}) => {
  await startTest(page);
  await openPanel(page);
  await page.locator('[data-tab="enemies"]').click();
  await page.locator('#dmEnemy').selectOption('grunt');
  await page.locator('#dmSpawnCount').fill('6');
  await page.locator('[data-action="spawn"]').click();
  await expect(page.locator('.dev-status')).toContainText('Spawned 6');
  await setting(page, 'enemy.grunt.speed', '#dev-f-enemy_grunt_speed', '200');
  await page.locator('[data-action="applyEnemies"]').click();
  const speeds = await call(page, api => (api.world() as {enemies: {type: string; speed: number}[]}).enemies
    .filter(e => e.type === 'grunt').map(e => e.speed));
  expect(speeds.length).toBeGreaterThanOrEqual(6);
  expect(Math.min(...speeds)).toBeGreaterThanOrEqual(194);  // the new speed, each with its own small difference
  expect(Math.max(...speeds)).toBeLessThanOrEqual(206);
  expect(new Set(speeds).size).toBeGreaterThan(1);
});
