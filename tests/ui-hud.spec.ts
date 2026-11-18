// The HUD and the screens the game opens by itself: status and objective, the rule card, the gift choice, the
// results, the touch buttons, a room's choice screen, and menu control with a gamepad.
import {expect, test, type Page} from '@playwright/test';

interface Api {
  mode(): string; startRoute(perk?: string): void; startPractice(room: string): void; steps(n: number): void;
  world(): {team: {giftChosen: boolean}; room: {marines?: {saved: boolean}[]} | null};
  ui: {endRun(won: boolean): void; offerGifts(): void; touch(on: boolean): void};
}
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;
const mode = (page: Page) => api(page, t => t.mode());
interface Pad { __pad: {buttons: {pressed: boolean}[]} }

async function boot(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  return errors;
}

test('the HUD shows score, HP, weapon and the objective line during play', async ({page}) => {
  const errors = await boot(page);
  await api(page, t => t.startRoute('deepPockets'));
  await api(page, t => t.steps(320));
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#hudScore')).toHaveText('$0');
  await expect(page.locator('#hudHp')).toHaveAttribute('aria-label', '3 of 3 HP');
  await expect(page.locator('#hudWeapon')).not.toBeEmpty();
  await expect(page.locator('#hudObjective')).toContainText('1/9 MONEY PIT');
  // On a dark plate, so it reads over the room's own name sign under it at small 16:9 windows.
  expect(await page.locator('#hudObjective').evaluate(e => getComputedStyle(e).backgroundColor))
    .not.toBe('rgba(0, 0, 0, 0)');
  await page.locator('#hudBonusSummary').click();
  await expect(page.locator('#hudBonusTotals .hud-bonus-row')).toHaveCount(8);
  expect(errors).toEqual([]);
});

test('a themed room shows its rule card over the paused room', async ({page}) => {
  await boot(page);
  await api(page, t => t.startPractice('robotron'));
  await expect(page.locator('#ruleCard')).toBeVisible();
  await expect(page.locator('#ruleCard .rule-title')).not.toBeEmpty();
  await expect(page.locator('#ruleCard .rule-step')).toHaveCount(3);
  await expect(page.locator('#ruleCardGo')).toBeFocused();
  await expect(page.locator('#hudPrompt')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(page.locator('#ruleCardGo')).toBeFocused();
});

test('the gift choice lists your three gifts and picks one', async ({page}) => {
  await boot(page);
  await api(page, t => t.startRoute('deepPockets'));
  await api(page, t => t.steps(320));
  await api(page, t => t.ui.offerGifts());
  await expect(page.locator('#hudGifts')).toBeVisible();
  await expect(page.locator('#hudGifts .hud-gift')).toHaveCount(3);
  await expect(page.locator('.hud-gifts-timer')).toContainText('AUTO: LEFT GIFT IN');
  await expect(page.locator('#hudObjective')).toContainText('PICK YOUR BONUS');
  await page.locator('#hudGifts .hud-gift').nth(1).click();
  await api(page, t => t.steps(2));
  expect(await api(page, t => t.world().team.giftChosen)).toBe(true);
  await expect(page.locator('#hudGifts')).toBeHidden();
});

test('losing shows the results with BACK ON AIR, and a new contestant goes to the contestants', async ({page}) => {
  await boot(page);
  await api(page, t => t.startRoute('deepPockets'));
  await api(page, t => t.steps(320));
  await api(page, t => t.ui.endRun(false));
  await expect(page.locator('#resultsHeading')).toHaveText('OFF THE AIR.');
  await expect(page.locator('#continueBtn')).toBeFocused();
  await expect(page.locator('#continueBtn')).toContainText('BACK ON AIR');
  await expect(page.locator('#a11yStatus')).toContainText('Game over. Total winnings: $0');
  await page.locator('#againBtn').click();
  await expect(page.locator('#contestantsHeading')).toBeVisible();
  expect(await mode(page)).toBe('contestants');
});

test('winning a practice run says nothing was saved and offers the full show', async ({page}) => {
  await boot(page);
  await api(page, t => t.startPractice('tilt'));
  await api(page, t => t.ui.endRun(true));
  await expect(page.locator('#resultsHeading')).toHaveText('ROOM CLEARED.');
  await expect(page.locator('#endNote')).toHaveText('Practice only. Winnings and player records were not saved.');
  await expect(page.locator('#againBtn')).toBeFocused();
  await page.locator('#fullShowBtn').click();
  await expect(page.locator('#contestantsHeading')).toBeVisible();
});

test('a notice from one run does not carry over into a restarted run', async ({page}) => {
  await boot(page);
  await api(page, t => t.startPractice('ringfall'));
  await expect(page.locator('#ruleCard')).toBeVisible();   // the card takes Enter once it is up
  await page.keyboard.press('Enter');
  await expect(page.locator('#ruleCard')).toBeHidden();
  await page.keyboard.down('KeyW');                // walk north from the south door to Marine 2
  await expect.poll(() => api(page, t => {
    t.steps(20);
    return t.world().room?.marines?.[1]?.saved;
  })).toBe(true);
  await page.keyboard.up('KeyW');
  await expect(page.locator('#hudNotice')).toContainText('MARINE RALLIED');
  await api(page, t => t.startPractice('ringfall'));
  await expect(page.locator('#ruleCard')).toBeVisible();
  await expect(page.locator('#hudNotice')).toBeHidden();
});

test('touch players get the pause, perk and room buttons', async ({page}) => {
  await boot(page);
  await api(page, t => t.startRoute('samus'));
  await api(page, t => t.steps(320));
  await api(page, t => t.ui.touch(true));
  await expect(page.locator('#touchPulse')).toBeVisible();
  await expect(page.locator('#touchPulse')).toHaveText('ROLL');
  await page.locator('#touchPause').click();
  await expect.poll(() => mode(page)).toBe('paused');
});

test('a room choice screen shows its options, and pausing over it brings it back', async ({page}) => {
  await boot(page);
  await api(page, t => t.startPractice('gauntlet'));
  await expect(page.locator('#ruleCard')).toBeVisible();          // the room's rule card comes first
  await expect(page.locator('#choiceHeading')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.locator('#choiceHeading')).toBeVisible();
  await expect(page.locator('.choice-card')).toHaveCount(4);
  await expect(page.locator('.choice-card').first()).toBeFocused();
  await expect(page.locator('.choice-card .perk-kicker').nth(1)).toHaveText('PRESS 2');
  await expect(page.locator('#choiceTimer')).not.toBeEmpty();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pauseHeading')).toBeVisible();
  await page.locator('#resumeBtn').click();
  await expect(page.locator('#choiceHeading')).toBeVisible();
});

test('a gamepad moves through menus, presses buttons and goes back', async ({page}) => {
  await page.addInitScript(() => {
    const buttons = Array.from({length: 17}, () => ({pressed: false, touched: false, value: 0}));
    const pad = {buttons, axes: [0, 0, 0, 0], connected: true, id: 'test pad', index: 0, mapping: 'standard',
      timestamp: 0};
    (window as unknown as {__pad: typeof pad}).__pad = pad;
    Object.defineProperty(navigator, 'getGamepads', {value: () => [pad]});
  });
  await boot(page);
  const tap = async (i: number) => {
    await page.evaluate(b => { (window as unknown as Pad).__pad.buttons[b]!.pressed = true; }, i);
    await page.waitForTimeout(80);
    await page.evaluate(b => { (window as unknown as Pad).__pad.buttons[b]!.pressed = false; }, i);
    await page.waitForTimeout(80);
  };
  await expect(page.locator('#startBtn')).toBeFocused();
  await tap(13);
  const moved = await page.evaluate(() => document.activeElement?.id);
  expect(moved).not.toBe('startBtn');
  await page.locator('#titleSettings').focus();
  await tap(0);
  await expect(page.locator('#settingsHeading')).toBeVisible();
  await tap(1);
  await expect(page.locator('#settingsHeading')).toHaveCount(0);
  await expect(page.locator('#titleSettings')).toBeFocused();
});
