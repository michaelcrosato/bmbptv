// The menus: the title, focus handling (trap, return, arrows), contestants and perks, pause and its confirmations, the
// map from play,
// settings, help, featured maps and room guides.
import {expect, test, type Page} from '@playwright/test';

interface Api {
  mode(): string; startRoute(perk?: string): void; startPractice(room: string): void; steps(n: number): void;
  summary(): {room: string; phase: string} | null; world(): {players: {perks: string[]}[]};
  contestants: {give(amount: number): void};
}
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;
const mode = (page: Page) => api(page, t => t.mode());
const focusId = (page: Page) => page.evaluate(() => document.activeElement?.id ?? '');

async function boot(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeFocused();
  return errors;
}

test('the title opens menus and Escape brings focus back to the button you used', async ({page}) => {
  const errors = await boot(page);
  await expect(page.locator('#titleHeading')).toHaveText('Big Money Big Prizes TV — The Broadcast Circuit');
  await page.locator('#titleSettings').click();
  await expect(page.locator('#settingsHeading')).toHaveText('SETTINGS');
  await expect(page.locator('.dlg[data-screen="settings"]')).toHaveAttribute('role', 'dialog');
  await expect(page.locator('.dlg[data-screen="settings"]')).toHaveAttribute('aria-modal', 'true');
  await expect(page.locator('#game')).toHaveJSProperty('inert', true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#settingsHeading')).toHaveCount(0);
  await expect(page.locator('#titleSettings')).toBeFocused();
  expect(errors).toEqual([]);
});

test('Tab stays inside the open screen and arrows move between buttons', async ({page}) => {
  await boot(page);
  await page.locator('#howBtn').click();
  await expect(page.locator('#helpDone')).toBeFocused();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[data-overlay="help"]'))).toBe(true);
  }
  await page.locator('#helpControlsTab').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#helpRulesTab')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#helpRules')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('ArrowDown');
  expect(await focusId(page)).not.toBe('howBtn');
});

test('from the keyboard: a new contestant, a perk bought and equipped in the hub, then the show', async ({page}) => {
  await boot(page);
  await page.keyboard.press('Enter');
  await expect(page.locator('#contestantsHeading')).toHaveText('CHOOSE YOUR CONTESTANT');
  expect(await mode(page)).toBe('contestants');
  await expect(page.locator('#slotCreate0')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#contestantName')).toBeFocused();
  await page.keyboard.type('Keys');
  await page.keyboard.press('Enter');
  await expect(page.locator('#hubHeading')).toHaveText('Keys');
  await expect(page.locator('#hubStart')).toBeFocused();
  await api(page, t => t.contestants.give(1_000_000));
  await page.locator('#hubPerksTab').click();
  await expect(page.locator('.hub-pick[data-perk]')).toHaveCount(32);
  await page.locator('#hubPerk-healthy').focus();
  await page.keyboard.press('Enter');                  // unlock
  await expect(page.locator('#hubPerkState-healthy')).toHaveText('BUY A PERK SLOT FIRST');
  await page.keyboard.press('Enter');                  // no slot yet: it says why
  await expect(page.locator('#hubStatus')).toHaveText('BUY A PERK SLOT FIRST');
  await page.locator('#hubUpgradesTab').click();
  await page.locator('#hubBuy-perkSlots').click();
  await page.locator('#hubBuy-perkPoints').click();
  await page.locator('#hubPerksTab').click();
  await page.locator('#hubPerk-healthy').focus();
  await page.keyboard.press('Enter');                  // equip
  await expect(page.locator('#hubPerk-healthy')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#hubPerkUse')).toContainText('PERK SLOTS 1/1 · PERK POINTS 25/25');
  await page.locator('#hubStart').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => mode(page)).toBe('play');
  expect(await api(page, t => t.world().players[0]?.perks)).toEqual(['healthy']);
});

test('pause, resume with P, and confirm before leaving the run', async ({page}) => {
  await boot(page);
  await api(page, t => t.startRoute('deepPockets'));
  await api(page, t => t.steps(320));
  await page.keyboard.press('Escape');
  await expect.poll(() => mode(page)).toBe('paused');
  await expect(page.locator('#pauseHeading')).toHaveText('BROADCAST PAUSED');
  await expect(page.locator('#resumeBtn')).toBeFocused();
  await page.keyboard.press('KeyP');
  await expect.poll(() => mode(page)).toBe('play');
  await page.keyboard.press('KeyP');
  await page.locator('#pauseHome').click();
  await expect(page.locator('#confirmHeading')).toHaveText('RETURN TO MAIN MENU?');
  await expect(page.locator('#confirmCancel')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pauseHome')).toBeFocused();
  await page.locator('#pauseHome').click();
  await page.locator('#confirmAccept').click();
  await expect(page.locator('#startBtn')).toBeVisible();
  expect(await mode(page)).toBe('title');
});

test('Q opens the map during play, holding the game, and closes it again', async ({page}) => {
  await boot(page);
  await api(page, t => t.startRoute('deepPockets'));
  await api(page, t => t.steps(320));
  await page.locator('#game').focus();
  await page.keyboard.press('KeyQ');
  await expect(page.locator('#mapHeading')).toBeVisible();
  expect(await mode(page)).toBe('menu');
  await expect(page.locator('.map-node[data-room="money"]')).toHaveClass(/current/);
  await page.locator('.map-node[data-room="dead"]').click();
  await expect(page.locator('#mapDetail h3')).toHaveText('3. DEAD AIR');
  await page.keyboard.press('KeyQ');
  await expect(page.locator('#mapHeading')).toHaveCount(0);
  expect(await mode(page)).toBe('play');
});

test('settings apply at once and are saved on this device', async ({page}) => {
  await boot(page);
  await page.locator('#titleSettings').click();
  await page.locator('#set-captions').check();
  await page.locator('#setDisplayTab').click();
  await page.locator('#set-crt').uncheck();
  await expect(page.locator('body')).toHaveClass(/no-crt/);
  await page.keyboard.press('KeyM');
  await page.locator('#setAudioTab').click();
  await expect(page.locator('#soundBtn')).toHaveText('SOUND OFF');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bmbp2-settings') ?? '{}'));
  expect(saved.data).toMatchObject({captions: true, crt: false, muted: true});
});

test('featured maps open a room guide, and its practice button starts that room', async ({page}) => {
  const errors = await boot(page);
  await page.locator('#titleFeatured').click();
  const first = page.locator('.featured-card').first();
  const room = (await first.getAttribute('id'))?.replace('featured-', '') ?? '';
  await first.click();
  await expect(page.locator('#guideHeading')).toBeVisible();
  await expect(page.locator('#guideStart')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(first).toBeFocused();
  await first.click();
  await page.locator('#guideStart').click();
  await expect.poll(() => mode(page)).toBe('play');
  expect(await api(page, t => t.summary()?.room)).toBe(room);
  expect(errors).toEqual([]);
});
