// Dev Mode in the browser: the F8 panel generated from the tuning declarations, starting a test, F9 frame stepping,
// recorded actions and tuning changes, presets and settings files, turning a run into a test, diagnostics, and a
// saved session that replays exactly.
import {expect, test, type Page} from '@playwright/test';

interface Api {
  mode(): string; startRoute(perk?: string): void; steps(n: number): void; devSession(): unknown;
  replaySession(data: unknown): {ok: boolean; problems?: string[]; errors?: string[]};
  summary(): {room: string; tick: number; enemies: number; hp: number[]} | null; world(): unknown;
}
const call = <T>(page: Page, fn: (api: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;
const mode = (page: Page) => call(page, api => api.mode());
const summary = (page: Page) => call(page, api => api.summary());
const kind = (page: Page) => call(page, api => (api.world() as {config: {kind: string}}).config.kind);

async function openPanel(page: Page): Promise<void> {
  await page.keyboard.press('F8');
  await expect(page.locator('#dmPanel')).toBeVisible();
}

async function startTest(page: Page, room = 'money'): Promise<void> {
  await openPanel(page);
  await page.locator('[data-tab="quick"]').click();
  await page.locator('#dev-f-test_room').selectOption(room);
  await page.locator('[data-foot="start"]').click();
  await expect(page.locator('#dmPanel')).toBeHidden();
  await expect.poll(() => mode(page)).toBe('play');
  expect(await kind(page)).toBe('dev');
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

test('F8 opens a panel generated from the settings, with search and a changed count', async ({page}) => {
  await openPanel(page);
  expect(await mode(page)).toBe('dev');
  await expect(page.locator('#dmTitle')).toHaveText('DEV MODE');
  await expect(page.locator('[role="tab"]').first()).toContainText('Quick Test');
  await page.locator('[data-tab="player"]').click();
  await expect(page.locator('[data-key="player.speed"]')).toBeVisible();
  await page.locator('#dmFind').fill('movement speed');
  await expect(page.locator('.dev-content')).toContainText('matching settings');
  const speed = page.locator('#dev-f-player_speed');
  await speed.fill('333');
  await speed.press('Enter');
  await expect(page.locator('[data-key="player.speed"]')).toHaveClass(/changed/);
  await expect(page.locator('.dev-changed')).toHaveText('1 changed setting');
  await expect(speed).toHaveValue('335');                  // snapped to its 5-unit step
  await page.locator('[data-key="player.speed"] .dev-reset-one').click();
  await expect(page.locator('.dev-status')).toHaveText('Movement speed is back to its default.');
  await expect(speed).toHaveValue('205');
  await page.locator('#dmFind').fill('');
  await page.locator('.dev-group', {hasText: 'Player settings'}).getByText('RESET THIS SECTION').click();
  await expect(page.locator('.dev-status')).toHaveText('Player settings reset.');
  await page.locator('[data-tab="weapons"]').click();          // a section that holds one setting is still a section
  await page.locator('.dev-group', {hasText: 'All weapons'}).getByText('RESET THIS SECTION').click();
  await expect(page.locator('.dev-status')).toHaveText('All weapons settings reset.');
  await page.keyboard.press('Escape');
  await expect(page.locator('#dmPanel')).toBeHidden();
  expect(await mode(page)).toBe('title');
});

test('a test runs, pauses with F9, steps frames and resumes', async ({page}) => {
  await startTest(page);
  await expect(page.locator('.dev-badge')).toBeVisible();
  await page.keyboard.press('F9');
  await expect(page.locator('.dev-dock')).toBeVisible();
  expect(await mode(page)).toBe('dev');
  const t0 = (await summary(page))?.tick ?? 0;
  await page.locator('[data-dock="step1"]').click();
  expect((await summary(page))?.tick).toBe(t0 + 1);
  await page.locator('[data-dock="step60"]').click();
  expect((await summary(page))?.tick).toBe(t0 + 61);
  await page.keyboard.press('Period');
  expect((await summary(page))?.tick).toBe(t0 + 62);
  await page.keyboard.press('F9');
  await expect(page.locator('.dev-dock')).toBeHidden();
  await expect.poll(() => mode(page)).toBe('play');
});

test('actions and tuning changes are recorded commands, and the session replays exactly', async ({page}) => {
  await startTest(page);
  await openPanel(page);
  await page.locator('[data-tab="enemies"]').click();
  await page.locator('#dmEnemy').selectOption('runner');
  await page.locator('#dmSpawnCount').fill('3');
  await page.locator('#dmSpawnDoor').selectOption('1');
  await page.locator('[data-action="spawn"]').click();
  await expect(page.locator('.dev-status')).toContainText('Spawned 3');
  expect((await summary(page))?.enemies).toBeGreaterThanOrEqual(3);
  await page.locator('[data-tab="player"]').click();
  await page.locator('#dev-f-player_speed').fill('400');
  await page.locator('#dev-f-player_speed').press('Enter');
  await page.locator('.dev-back').click();
  await call(page, api => api.steps(120));
  const session = await call(page, api => api.devSession()) as {count: number; steps: {c?: {c: string}[]}[]};
  const kinds = session.steps.flatMap(s => s.c ?? []).map(c => c.c);
  expect(kinds).toContain('dev');
  expect(kinds).toContain('tune');
  const report = await page.evaluate(s => (window as unknown as {__bmbp: Api}).__bmbp.replaySession(
    JSON.parse(JSON.stringify(s))), session);
  expect(report.ok, JSON.stringify(report)).toBe(true);
});

test('a running route becomes a test without losing its place', async ({page}) => {
  await call(page, api => { api.startRoute('deepPockets'); api.steps(90); });
  await openPanel(page);
  await page.locator('[data-foot="enable"]').click();
  await expect(page.locator('.dev-status')).toContainText('Current run is now a test');
  expect(await kind(page)).toBe('dev');
  await page.locator('.dev-back').click();
  await call(page, api => api.steps(60));
  const session = await call(page, api => api.devSession()) as {testFrom: number};
  expect(session.testFrom).toBeGreaterThan(0);
  const report = await page.evaluate(s => (window as unknown as {__bmbp: Api}).__bmbp.replaySession(s), session);
  expect(report.ok, JSON.stringify(report)).toBe(true);
});

test('presets save and survive a reload; settings files export and import', async ({page}) => {
  await openPanel(page);
  await page.locator('[data-tab="quick"]').click();
  await page.locator('#dev-f-test_lives').fill('7');
  await page.locator('#dev-f-test_lives').press('Enter');
  await page.locator('[data-tab="presets"]').click();
  await page.locator('#dmPresetName').fill('Seven lives');
  await page.locator('[data-preset-action="save"]').click();
  await expect(page.locator('.dev-status')).toHaveText('Preset saved: Seven lives.');
  const download = page.waitForEvent('download');
  await page.locator('[data-preset-action="export"]').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('bmbp-dev-settings.json');
  const path = await file.path();
  await page.reload();
  await expect(page.locator('#startBtn')).toBeVisible();
  await openPanel(page);
  await page.locator('[data-tab="presets"]').click();
  await expect(page.locator('#dmPresetList option')).toContainText(['Choose a saved preset', 'Seven lives']);
  await page.locator('summary', {hasText: 'Reset all settings'}).click();
  await page.locator('[data-preset="default"]').click();
  await expect(page.locator('.dev-changed')).toHaveText('0 changed settings');
  await page.locator('input[type="file"]').setInputFiles(path);
  await expect(page.locator('.dev-status')).toContainText('Imported settings loaded');
  await expect(page.locator('.dev-changed')).toHaveText('1 changed setting');
  await page.locator('input[type="file"]').setInputFiles({name: 'bad.json', mimeType: 'application/json',
    buffer: Buffer.from('{"version":2,"kind":"something-else","values":{}}')});
  await expect(page.locator('.dev-status')).toHaveText('This is not a Dev Mode settings file.');
});

test('saved Dev settings that cannot be read are left alone, and a new preset says why it is kept for this page',
  async ({page}) => {
    await page.evaluate(() => localStorage.setItem('bmbp2-dev', 'not json'));
    await page.reload();
    await expect(page.locator('#startBtn')).toBeVisible();
    await openPanel(page);
    await page.locator('[data-tab="presets"]').click();
    await expect(page.locator('#dmPanel')).toContainText('Saved Dev settings could not be read.');
    await page.locator('#dmPresetName').fill('Kept');
    await page.locator('[data-preset-action="save"]').click();
    await expect(page.locator('.dev-status')).toHaveText('Preset saved for this page only. The saved Dev settings ' +
      'could not be read, so they are left untouched.');
    expect(await page.evaluate(() => localStorage.getItem('bmbp2-dev'))).toBe('not json');
  });

test('diagnostics toggle during a test and the report downloads', async ({page}) => {
  await startTest(page);
  await page.keyboard.press('Backquote');
  await expect(page.locator('.dev-diag')).toBeVisible();
  await expect(page.locator('.dev-diag')).toContainText('Health');
  await page.keyboard.press('Backquote');
  await expect(page.locator('.dev-diag')).toBeHidden();
  await openPanel(page);
  await page.locator('[data-tab="presets"]').click();
  const download = page.waitForEvent('download');
  await page.locator('[data-preset-action="report"]').click();
  expect((await download).suggestedFilename()).toBe('bmbp-test-report.json');
  await page.locator('[data-foot="end"]').click();
  await expect.poll(() => mode(page)).toBe('title');
});
