import {expect, test, type Page} from '@playwright/test';

// The room editor in the browser: open it from the title, edit, validate, save, reload, lay out starting enemies,
// test-play with the test bar, import legacy files, and keep saved rooms that cannot be read.

const LIBRARY = 'bmbp2-rooms';
const api = (page: Page) => page.evaluate(() => {
  const b = (window as unknown as {__bmbp: {mode(): string; summary(): {tick: number} | null}}).__bmbp;
  return {mode: b.mode(), tick: b.summary()?.tick ?? -1};
});
const world = (page: Page) => page.evaluate(() =>
  (window as unknown as {__bmbp: {world(): {config: {kind: string; editorRoom: Record<string, unknown>}}}}).__bmbp
    .world().config);

async function openEditor(page: Page): Promise<void> {
  await page.locator('#titleEditor').click();
  await expect(page.locator('#roomEditor')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'editor');
}

function legacyRoom(id: string, name: string): Record<string, unknown> {
  return {id, source: 'money', name, arena: 'cold', color: '#a2ded6', weapon: 'flame', entry: 2, hazard: 'none',
    hazardInterval: 6.8, supplies: true, supplyInterval: 11.5, mode: 'schedule', duration: 30, cap: 30, burst: 4,
    interval: 0.8, startDelay: 0.12, warning: 0.5, surge: true, adaptivePace: true, doors: [0, 1, 2, 3],
    doorMode: 'cycle', doorBatch: 5, avoidPlayer: true, cycle: 44, target: [10, 20],
    mix: [{type: 'grunt', weight: 82, from: 0}], overrides: [],
    waves: [{at: 1, every: 5, until: 26, type: 'zombie', count: 4, doors: [0, 2]}]};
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

test('edits and saves a copy of a game room, which survives a reload', async ({page}) => {
  await openEditor(page);
  await expect(page.locator('#reLibrary')).toHaveValue('money');
  await expect(page.locator('#reDirty')).toHaveText('GAME DEFAULT');
  await expect(page.locator('#reSave')).toHaveText('Save a copy');
  await page.locator('#re-name').fill('MY TEST ROOM');
  await expect(page.locator('#reDirty')).toHaveText('UNSAVED CHANGES');
  await page.locator('#reSave').click();
  await expect(page.locator('#reStatus')).toHaveText('Saved on this device.');
  await expect(page.locator('#reDirty')).toHaveText('SAVED LOCALLY');
  await expect(page.locator('#reSave')).toHaveText('Save room');
  const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), LIBRARY);
  expect(stored.data.rooms).toHaveLength(1);
  expect(stored.data.rooms[0]).toMatchObject({version: 3, room: {name: 'MY TEST ROOM', source: 'money'}});
  expect(stored.data.rooms[0].room.id).toMatch(/^room-/);

  await page.reload();
  await openEditor(page);
  await page.locator('#reLibrary').selectOption({label: 'MY TEST ROOM'});
  await expect(page.locator('#re-name')).toHaveValue('MY TEST ROOM');
  await page.locator('#reClose').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'title');
  await expect(page.locator('#titleEditor')).toBeFocused();
});

test('names the field in validation, blocks play, and undoes the edit', async ({page}) => {
  await openEditor(page);
  await page.locator('#reTab-spawning').click();
  await page.locator('#re-target-0').fill('999');
  await expect(page.locator('#reValidation')).toHaveText('Early target count must be a whole number from 1 to 58.');
  await expect(page.locator('#re-target-0')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#rePlay')).toBeDisabled();
  await page.locator('#reTab-room').click();
  await page.locator('#reShowIssue').click();
  await expect(page.locator('#re-target-0')).toBeFocused();
  await page.locator('#reUndo').click();
  await expect(page.locator('#reStatus')).toHaveText('Edit undone.');
  await expect(page.locator('#re-target-0')).toHaveValue('16');
  await expect(page.locator('#rePlay')).toBeEnabled();
  // A mistake in a section the mode does not use never blocks the room.
  await page.locator('#re-mode').selectOption('schedule');
  await page.locator('#re-mode').selectOption('adaptive');
  await expect(page.locator('#reValidation')).toHaveText('');
});

test('places starting enemies, tests the room and returns to the draft', async ({page}) => {
  await openEditor(page);
  await page.locator('#reTab-layout').click();
  await page.locator('#rePlaceCenter').click();
  await expect(page.locator('#rePlacedCount')).toHaveText('1 / 58 placed');
  await expect(page.locator('#reStatus')).toHaveText('1 starting enemy placed.');
  await page.locator('#reLayout').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#rePlacedList option').nth(1)).toHaveText('1. Grunt · 500, 280');
  await expect(page.locator('#reLayout')).toBeFocused();
  await page.locator('#reTab-spawning').click();
  await page.locator('#re-mode').selectOption('layout');
  await expect(page.locator('#rePlay')).toBeEnabled();
  await page.locator('#rePlay').click();

  await expect.poll(async () => (await api(page)).mode).toBe('play');
  const config = await world(page);
  expect(config.kind).toBe('editor');
  expect(config.editorRoom).toMatchObject({id: 'editor-test', mode: 'layout', watch: false,
    initialEnemies: [{type: 'grunt', x: 500, y: 280, facing: 90}]});
  await expect(page.locator('#reTestBar')).toBeVisible();
  await expect(page.locator('#reTestStats')).toContainText('ROOM TEST');

  await page.locator('#reTestPause').click();
  await expect.poll(async () => (await api(page)).mode).toBe('paused');
  const before = (await api(page)).tick;
  await page.locator('#reTestFrame').click();
  expect((await api(page)).tick).toBe(before + 1);
  await page.locator('#reTestEdit').click();
  await expect(page.locator('#roomEditor')).toBeVisible();
  await page.locator('#reClose').click();
  await expect.poll(async () => (await api(page)).mode).toBe('paused');
  await page.locator('#reTestEnd').click();
  await expect(page.locator('#roomEditor')).toBeVisible();
  await expect(page.locator('#reStatus')).toHaveText('Returned to your draft. Change the setup and play it again.');
  await expect(page.locator('#re-mode')).toHaveValue('layout');
  await page.locator('#reClose').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'title');
});

test('drags a marker as one undo step; shortcuts save and undo', async ({page}) => {
  await openEditor(page);
  await page.locator('#reTab-layout').click();
  await page.locator('#rePlaceCenter').click();
  const box = await page.locator('#reLayout').boundingBox();
  if (!box) throw new Error('no canvas');
  // The map keeps its 960x560 shape inside the canvas box (letterboxed).
  const scale = Math.min(box.width / 960, box.height / 560);
  const left = box.x + (box.width - 960 * scale) / 2, top = box.y + (box.height - 560 * scale) / 2;
  const at = (x: number, y: number) => ({x: left + x * scale, y: top + y * scale});
  const from = at(480, 280), to = at(600, 380);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, {steps: 4});
  await page.mouse.move(to.x, to.y, {steps: 4});
  await page.mouse.up();
  await expect(page.locator('#rePlacedList option').nth(1)).toHaveText('1. Grunt · 600, 380');
  await page.keyboard.press('Control+z');
  await expect(page.locator('#rePlacedList option').nth(1)).toHaveText('1. Grunt · 480, 280');
  await page.keyboard.press('Control+Shift+z');
  await expect(page.locator('#rePlacedList option').nth(1)).toHaveText('1. Grunt · 600, 380');
  await page.keyboard.press('Control+s');
  await expect(page.locator('#reStatus')).toHaveText('Saved on this device.');
  await page.locator('#reLayout').focus();
  await page.keyboard.press('Delete');
  await expect(page.locator('#rePlacedCount')).toHaveText('0 / 58 placed');
});

test('inspects the start of a watch-mode test, paused', async ({page}) => {
  await openEditor(page);
  await page.locator('#reTab-layout').click();
  await page.locator('#rePlaceCenter').click();
  await page.locator('#reInspectStart').click();
  await expect.poll(async () => (await api(page)).mode).toBe('paused');
  expect((await world(page)).editorRoom).toMatchObject({watch: true});
  await expect(page.locator('#reTestStats')).toContainText('WATCHING');
  await expect(page.locator('#reTestStats')).toContainText('PAUSED');
  await expect(page.locator('#reTestPause')).toBeFocused();
  const before = (await api(page)).tick;
  await page.locator('#reTestSecond').click();
  expect((await api(page)).tick).toBeGreaterThanOrEqual(before + 60);
  await page.locator('#reTestPause').click();
  await expect.poll(async () => (await api(page)).mode).toBe('play');
});

test('imports a legacy room file as a new draft and exports version 3', async ({page}) => {
  await openEditor(page);
  await page.locator('#reTab-share').click();
  const file = JSON.stringify({format: 'bmbp-room', version: 2, room: legacyRoom('room-legacy', 'LEGACY ROOM')});
  await page.locator('#reJSON').fill(file);
  await page.locator('#reImportJSON').click();
  await expect(page.locator('#reStatus')).toHaveText('Imported as a new draft. Save to keep this room.');
  await expect(page.locator('#reLibrary option:checked')).toHaveText('LEGACY ROOM · Draft');
  await page.locator('#reTab-room').click();
  await expect(page.locator('#re-name')).toHaveValue('LEGACY ROOM');
  const download = page.waitForEvent('download');
  await page.locator('#reExport').click();
  const saved = await download;
  expect(saved.suggestedFilename()).toBe('legacy-room.room.json');
  const text = await page.locator('#reJSON').inputValue();
  expect(JSON.parse(text)).toMatchObject({format: 'bmbp-room', version: 3, room: {name: 'LEGACY ROOM'}});
});

test('asks before discarding edits', async ({page}) => {
  await openEditor(page);
  await page.locator('#re-name').fill('CHANGED');
  await page.locator('#reLibrary').selectOption('motor');
  await expect(page.locator('#confirmCopy')).toHaveText(
    'Your unsaved edits will be replaced. Saved rooms stay in your library.');
  await page.locator('#confirmCancel').click();
  await expect(page.locator('#re-name')).toHaveValue('CHANGED');
  await page.locator('#reLibrary').selectOption('motor');
  await page.locator('#confirmAccept').click();
  await expect(page.locator('#re-name')).toHaveValue('MOTOR POOL');
});

test.describe('saved rooms that cannot be read', () => {
  test('keeps a room it cannot load and writes it back with every save', async ({page}) => {
    const good = legacyRoom('room-good', 'GOOD ROOM');
    const bad = {version: 2, room: {id: 'room-bad', name: 7}};
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [LIBRARY,
      JSON.stringify({v: 1, data: {rooms: [bad, {version: 2, room: good}]}})]);
    await page.reload();
    await openEditor(page);
    await expect(page.locator('#reStatus'))
      .toHaveText('1 saved room could not be loaded. It stays saved on this device.');
    await expect(page.locator('#reLibrary option[disabled]')).toHaveText('Unreadable saved room 1');
    await page.locator('#reLibrary').selectOption({label: 'GOOD ROOM'});
    await page.locator('#re-name').fill('GOOD ROOM 2');
    await page.locator('#reSave').click();
    await expect(page.locator('#reStatus')).toHaveText('Saved on this device.');
    const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), LIBRARY);
    expect(stored.data.rooms).toContainEqual(bad);
    expect(stored.data.rooms.map((r: {room: {name: unknown}}) => r.room.name)).toEqual(['GOOD ROOM 2', 7]);
  });

  test('never saves over a library it could not read', async ({page}) => {
    const broken = '{"v":1,"data":{"rooms":"broken"}}';
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [LIBRARY, broken]);
    await page.reload();
    await openEditor(page);
    await expect(page.locator('#reStatus')).toContainText('could not be read, so saving is off');
    await page.locator('#reSave').click();
    await expect(page.locator('#reStatus')).toContainText('could not be read, so saving is off');
    expect(await page.evaluate(k => localStorage.getItem(k), LIBRARY)).toBe(broken);
    await expect(page.locator('#reStartFresh')).toBeVisible();
  });
});
