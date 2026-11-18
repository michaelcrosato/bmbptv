// Screens found wanting in play and fixed: menu navigation with arrows and the gamepad (D-pad, held directions, the
// left stick, folded sections), the settings column order, one arrow on a guide's practice button, Ringfall's place
// and icon among the featured maps, the mute announcement, touch wording of room prompts (their key tags name the
// touch buttons), and Player records' prize
// icons and steady size.
import {expect, test, type Page} from '@playwright/test';

interface Api {
  mode(): string; startPractice(room: string): void; steps(n: number): void;
  ui: {touch(on: boolean): void; endRun(won: boolean): void};
}
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;
const focusId = (page: Page) => page.evaluate(() => document.activeElement?.id ?? '');

// A standard gamepad the test holds buttons and the stick on.
interface FakePad { buttons: {pressed: boolean}[]; axes: number[] }
async function withPad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad = {connected: true, id: 'test pad', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0,
      buttons: Array.from({length: 17}, () => ({pressed: false, touched: false, value: 0}))};
    (window as unknown as {testPad: FakePad}).testPad = pad;
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
}
const hold = (page: Page, i: number, on: boolean) =>
  page.evaluate(([b, v]) => { (window as unknown as {testPad: FakePad}).testPad.buttons[b as number]!.pressed = !!v; },
    [i, on] as const);
const stick = (page: Page, y: number) =>
  page.evaluate(v => { (window as unknown as {testPad: FakePad}).testPad.axes[1] = v; }, y);
async function tap(page: Page, i: number): Promise<void> {
  await hold(page, i, true);
  await page.waitForTimeout(60);
  await hold(page, i, false);
  await page.waitForTimeout(60);
}
const PAD = {A: 0, down: 13};

async function boot(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeFocused();
}

test('Down on the title goes row by row: Circuit map, the menu row under it, then the footer', async ({page}) => {
  await boot(page);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#titleMap')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  expect(['titleSettings', 'titleFeatured']).toContain(await focusId(page));
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#devTitle')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#privacyOpen')).toBeFocused();
});

test('the pad moves through menus: a held direction repeats and the left stick steers', async ({page}) => {
  await withPad(page);
  await boot(page);
  await hold(page, PAD.down, true);                // held: one step at once, more while it stays down
  await expect.poll(() => focusId(page)).toBe('devTitle');
  await hold(page, PAD.down, false);
  await stick(page, -1);                           // stick up, held: back up the rows
  await expect.poll(() => focusId(page)).toBe('startBtn');
  await stick(page, 0);
  await page.locator('#titleSettings').focus();
  await tap(page, PAD.A);
  await expect(page.locator('#settingsHeading')).toBeVisible();
});

test('a stick still pushed when the run ends leaves focus on the default button until it is let go',
  async ({page}) => {
    await withPad(page);
    await boot(page);
    await api(page, t => t.startPractice('powder'));
    await expect(page.locator('#ruleCard')).toBeVisible();   // the card takes Enter once it is up
    await page.keyboard.press('Enter');
    await stick(page, 1);                            // running down when the show ends
    await page.waitForTimeout(150);
    await api(page, t => t.ui.endRun(false));
    const first = page.locator('.overlay-results button.primary');
    await expect(first).toBeFocused();
    const id = await focusId(page);
    await page.waitForTimeout(600);                  // longer than the first repeat: still not moved
    expect(await focusId(page)).toBe(id);
    await stick(page, 0);
    await page.waitForTimeout(100);
    await stick(page, 1);                            // a fresh push steers as usual
    await expect.poll(() => focusId(page)).not.toBe(id);
  });

test('Settings: Down from a tab walks its controls in order, and the pad steps a slider', async ({page}) => {
  await withPad(page);
  await boot(page);
  await page.locator('#titleSettings').click();
  await page.locator('#setAudioTab').click();
  const order: string[] = [];
  for (let i = 0; i < 5; i++) { await page.keyboard.press('ArrowDown'); order.push(await focusId(page)); }
  expect(order).toEqual(['set-volume', 'set-musicVolume', 'set-effectsVolume', 'set-captions', 'soundBtn']);
  await page.locator('#set-musicVolume').focus();
  await tap(page, 15);                              // D-pad right: 5% up
  await expect(page.locator('#set-musicVolume')).toHaveValue('60');
});

test('featured maps list Ringfall with its own icon; a guide has one arrow on its practice button', async ({page}) => {
  await boot(page);
  await page.locator('#titleFeatured').click();
  await expect(page.locator('.featured-card').nth(5)).toHaveId('featured-ringfall');
  const icon = page.locator('#featured-ringfall svg ellipse');
  await expect(icon.first()).toBeAttached();       // the ring, not the fallback arrow
  await page.locator('#featured-ringfall').click();
  await expect(page.locator('.guide-loadouts')).toBeVisible();
  const label = await page.locator('#guideStart').textContent();
  expect(label?.match(/→/g)?.length).toBe(1);
});

test('M says whether the sound is on or off, and touch prompts name the room button', async ({page}) => {
  await boot(page);
  await page.keyboard.press('KeyM');
  await expect(page.locator('#a11yStatus')).toHaveText('Sound off.');
  await page.keyboard.press('KeyM');
  await expect(page.locator('#a11yStatus')).toHaveText('Sound on.');
  await api(page, t => t.startPractice('ringfall'));
  await expect(page.locator('#ruleCard')).toBeVisible();   // the card takes Enter once it is up
  await page.keyboard.press('Enter');
  await api(page, t => { t.ui.touch(true); t.steps(30); });
  await expect(page.locator('#hudPrompt')).toContainText('THE ROOM BUTTON: GRENADE');
});

test('arrows in the pause menu walk the body, skip folded Developer tools and reach the footer', async ({page}) => {
  await boot(page);
  await api(page, t => { t.startPractice('powder'); t.steps(5); });
  await page.keyboard.press('Escape');
  await expect(page.locator('#resumeBtn')).toBeFocused();
  await page.locator('#pauseEditor').focus();
  const seen: string[] = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowDown'); seen.push(await focusId(page)); }
  expect(seen).not.toContain('pauseDev');           // inside the closed Developer tools: never a stop
  expect(['restartBtn', 'pauseHome', 'resumeBtn']).toContain(seen[3]);
});

test('Player records show each prize icon, and the dialog keeps its size across tabs', async ({page}) => {
  await boot(page);
  await page.locator('#titleRecords').click();
  const size = () => page.locator('.records-dlg').evaluate(e => Math.round(e.getBoundingClientRect().height));
  const first = await size();
  await page.locator('#recPrizesTab').click();
  await expect(page.locator('img.rec-prize-icon')).toHaveCount(12);
  await page.locator('#recAwardsTab').click();
  expect(await size()).toBe(first);
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

  test('it starts in touch mode, so room cards speak of buttons, and every records tab fits', async ({page}) => {
    await page.goto('/');
    await expect(page.locator('body')).toHaveClass(/touch-mode/);
    await page.locator('#titleRecords').scrollIntoViewIfNeeded();
    await page.locator('#titleRecords').tap();
    const tab = await page.locator('#recAwardsTab').boundingBox();
    expect((tab?.x ?? 999) + (tab?.width ?? 0)).toBeLessThanOrEqual(390);
    await page.locator('.dlg-back').tap();
    await api(page, t => t.startPractice('powder'));
    await expect(page.locator('#ruleCard .rule-foot')).toContainText('TAP LET\'S GO');
    await expect(page.locator('#ruleCard')).not.toContainText('T / Y');
    await expect(page.locator('#ruleCard')).toContainText('Plant a bomb with the room button.');
  });
});
