// Contestants: create one, buy upgrades with Prize Money (given by the test API), the slider locked until both sides
// reach level 3, start the show with the build; the Veteran; banking a show on the results (a continue banks only the
// rest) with the Prize Box; deleting a contestant; and the phone layout of the select screen and the hub.
import {expect, test, type Page} from '@playwright/test';

interface Api {
  mode(): string; steps(n: number): void;
  world(): {config: {cards: string[]}; players: {name: string; hp: number; maxHp: number; guns: string[];
    perks: string[]}[]};
  ui: {endRun(won: boolean): void; score(n: number): void};
  contestants: {give(amount: number): void; roster(): {slots: (Saved | null)[]}};
}
interface Saved {
  money: number; runs: number; perks: string[]; cards: string[];
  build: {levels: Record<string, number>; tiers: Record<string, number>; solo: Record<string, number>};
}
// How many things a saved contestant owns: levels, pair upgrades, independent upgrades, perks and cards.
const owned = (c: Saved | null | undefined): number => !c ? 0 : c.perks.length + c.cards.length +
  [c.build.levels, c.build.tiers, c.build.solo].flatMap(r => Object.values(r)).reduce((a, b) => a + b, 0);
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;
const mode = (page: Page) => api(page, t => t.mode());

async function boot(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  return errors;
}

// Title → Start Show → a new contestant in a slot → their hub.
async function create(page: Page, name: string, slot = 0): Promise<void> {
  await page.locator('#startBtn').click();
  await expect(page.locator('#contestantsHeading')).toHaveText('CHOOSE YOUR CONTESTANT');
  await page.locator(`#slotCreate${slot}`).click();
  await page.locator('#contestantName').fill(name);
  await page.locator('#namingCreate').click();
  await expect(page.locator('#hubHeading')).toHaveText(name);
}

const buy = async (page: Page, id: string, times = 1) => {
  for (let i = 0; i < times; i++) await page.locator(`#${id}`).click();
};

test('a new contestant buys a stat level, opens the slider and plays the show with the build', async ({page}) => {
  const errors = await boot(page);
  await create(page, 'Ann');
  await expect(page.locator('#hubMoney')).toHaveText('PRIZE MONEY $0 · 0 SHOWS · $0 WON IN ALL');
  await expect(page.locator('#hubValue-health')).toHaveText('3 HP');
  await expect(page.locator('#hubValue-prize')).toHaveText('0%');
  await expect(page.locator('#hubValue-ammo')).toHaveText('+0 s');
  await expect(page.locator('#hubValue-rrrr')).toHaveText('RRRR 0');
  await expect(page.locator('#hubBuy-health')).toHaveAttribute('aria-disabled', 'true');
  await page.locator('#hubBuy-health').click({force: true});
  await expect(page.locator('#hubStatus')).toHaveText('Not enough Prize Money: $15,000 needed, $0 in the bank.');

  await api(page, t => t.contestants.give(2_000_000));
  await expect(page.locator('#hubMoney')).toContainText('PRIZE MONEY $2,000,000');
  await buy(page, 'hubBuy-health');
  await expect(page.locator('#hubValue-health')).toHaveText('4 HP');
  await expect(page.locator('#hubMoney')).toContainText('PRIZE MONEY $1,985,000');
  await expect(page.locator('#hubSlider-vitality')).toBeDisabled();
  await expect(page.locator('#hubReach-vitality')).toHaveText('SLIDER LOCKED · BOTH SIDES TO LEVEL 3');
  await expect(page.locator('#hubTier-vitality')).toHaveAttribute('aria-disabled', 'true');
  await buy(page, 'hubBuy-health', 2);
  await buy(page, 'hubBuy-prize', 3);
  await expect(page.locator('#hubBuy-health')).toHaveText('MAX');
  await expect(page.locator('#hubReach-vitality')).toHaveText('SLIDER OPEN · THE 4TH UPGRADE MOVES IT');
  await expect(page.locator('#hubSlider-vitality')).toBeDisabled();   // open, but nothing to slide yet
  await expect(page.locator('#hubSlider-vitality')).toHaveValue('0');
  await buy(page, 'hubTier-vitality');
  await expect(page.locator('#hubSlider-vitality')).toBeEnabled();
  await expect(page.locator('#hubReach-vitality')).toHaveText('SLIDE 1 STEP EITHER WAY');
  await page.locator('#hubSlider-vitality').focus();
  await page.keyboard.press('ArrowLeft');            // toward Health
  await expect(page.locator('#hubValue-health')).toHaveText('7 HP');
  await expect(page.locator('#hubValue-prize')).toHaveText('+25%');

  await page.locator('#hubStart').click();
  await expect.poll(() => mode(page)).toBe('play');
  const me = await api(page, t => t.world().players[0]);
  expect(me).toMatchObject({name: 'Ann', hp: 7, maxHp: 7, guns: ['blaster']});
  expect(errors).toEqual([]);
});

test('the Veteran has everything, pays nothing, and takes its perks and card into the show', async ({page}) => {
  await boot(page);
  await page.locator('#startBtn').click();
  await page.locator('#slotVeteran').click();
  await expect(page.locator('#hubHeading')).toHaveText('VETERAN');
  await expect(page.locator('#hubMoney')).toHaveText('VETERAN (TEST) · EVERYTHING UNLOCKED · BANKS NO PRIZE MONEY');
  await expect(page.locator('#hubBuy-health')).toHaveText('MAX');
  await expect(page.locator('#hubSlider-vitality')).toBeEnabled();
  await page.locator('#hubPerksTab').click();
  await page.locator('#hubPerk-weaponHog').click();
  await page.locator('#hubCardsTab').click();
  await page.locator('#hubCard-rumble').click();
  await expect(page.locator('#hubCard-rumble')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#hubStart').click();
  await expect.poll(() => mode(page)).toBe('play');
  const w = await api(page, t => t.world());
  expect(w.players[0]).toMatchObject({name: 'VETERAN', guns: ['blaster', 'shotgun', 'smg', 'rifle'],
    perks: ['weaponHog']});
  expect(w.players[0]?.maxHp).toBe(9);               // 6 HP with the slider centred, +3 from the card
  expect(w.config.cards).toEqual(['rumble']);
  await api(page, t => t.ui.endRun(true));
  await expect(page.locator('#endBank')).toHaveText('VETERAN (TEST) · NO PRIZE MONEY BANKED');
});

test('the results bank the winnings and open the Prize Box; a continue banks only the rest', async ({page}) => {
  await boot(page);
  await create(page, 'Bo');
  await page.locator('#hubStart').click();
  await expect.poll(() => mode(page)).toBe('play');
  await api(page, t => { t.steps(60); t.ui.score(1000); t.ui.endRun(false); });
  await expect(page.locator('#endBank')).toHaveText('PRIZE MONEY +$1,000 · BALANCE $1,000');
  await expect(page.locator('#endPrizeBox')).toHaveCount(0);
  await page.locator('#continueBtn').click();
  await expect.poll(() => mode(page)).toBe('play');
  await api(page, t => { t.steps(60); t.ui.score(250_000); t.ui.endRun(true); });
  await expect(page.locator('#endBank')).toHaveText('PRIZE MONEY +$249,000 · BALANCE $250,000');
  await expect(page.locator('#endRank')).toHaveText('B · CROWD FAVORITE');   // continued: one Prize Box
  await expect(page.locator('#endPrizeBox')).toHaveText(/^PRIZE BOX: .+$/);
  const saved = await api(page, t => t.contestants.roster().slots[0]);
  expect(saved).toMatchObject({money: 250_000, runs: 1});
  expect(owned(saved)).toBe(1);
  await page.locator('#againBtn').click();
  await expect(page.locator('#hubHeading')).toHaveText('Bo');
  await expect(page.locator('#hubMoney')).toHaveText('PRIZE MONEY $250,000 · 1 SHOW · $250,000 WON IN ALL');
  await page.keyboard.press('Escape');
  await expect(page.locator('#contestantsHeading')).toBeVisible();
  await expect(page.locator('#slotFacts0')).toHaveText('PRIZE MONEY $250,000 · 1 SHOW');
});

test('an S-rank win opens two Prize Boxes; practice runs bank nothing', async ({page}) => {
  await boot(page);
  await create(page, 'Cy');
  await page.locator('#hubStart').click();
  await expect.poll(() => mode(page)).toBe('play');
  await api(page, t => { t.steps(60); t.ui.score(5000); t.ui.endRun(true); });
  await expect(page.locator('#endRank')).toHaveText('S · PRIME TIME');
  await expect(page.locator('#endPrizeBox')).toHaveText(/^PRIZE BOX: .+ · .+$/);
  expect(owned(await api(page, t => t.contestants.roster().slots[0]))).toBe(2);
  await page.locator('#endHome').click();
  await page.locator('#titleMap').waitFor();
  await page.evaluate(() => (window as unknown as {__bmbp: {startPractice(r: string): void}}).__bmbp
    .startPractice('tilt'));
  await api(page, t => { t.ui.score(9000); t.ui.endRun(true); });
  await expect(page.locator('#resultsHeading')).toHaveText('ROOM CLEARED.');
  await expect(page.locator('#endBank')).toBeHidden();
  expect(await api(page, t => t.contestants.roster().slots[0]?.money)).toBe(5000);
});

test('deleting a contestant asks first, then empties the slot', async ({page}) => {
  await boot(page);
  await create(page, 'Dee', 1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#slotName1')).toHaveText('Dee');
  await page.locator('#slotDelete1').click();
  await expect(page.locator('#confirmHeading')).toHaveText('DELETE Dee?');
  await expect(page.locator('#confirmCancel')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#slotName1')).toHaveText('Dee');
  await page.locator('#slotDelete1').click();
  await page.locator('#confirmAccept').click();
  await expect(page.locator('#slotName1')).toHaveText('EMPTY SLOT');
  await expect(page.locator('#slotCreate1')).toBeFocused();
  expect(await api(page, t => t.contestants.roster().slots[1])).toBeNull();
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true});

  // Nothing wider than the screen: no sideways scrolling, and every visible control inside it.
  async function fits(page: Page): Promise<void> {
    const over = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const wide = document.documentElement.scrollWidth > width;
      const out = [...document.querySelectorAll<HTMLElement>('[data-overlay] button, [data-overlay] input')]
        .filter(e => e.getClientRects().length && !e.closest('[hidden]'))
        .filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > width + 1; })
        .map(e => e.id || e.textContent);
      return {wide, out};
    });
    expect(over).toEqual({wide: false, out: []});
  }

  test('the contestant screens fit the screen', async ({page}) => {
    await boot(page);
    await page.locator('#startBtn').click();
    await expect(page.locator('#contestantsHeading')).toBeVisible();
    await fits(page);
    await page.locator('#slotCreate0').click();
    await page.locator('#contestantName').fill('WWWWWWWWWWWWWWWW');
    await page.locator('#namingCreate').click();
    await expect(page.locator('#hubStart')).toBeInViewport();
    await fits(page);
    for (const tab of ['#hubUpgradesTab', '#hubPerksTab', '#hubCardsTab']) {
      await page.locator(tab).click();
      await fits(page);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#slotPlay0')).toBeVisible();
    await fits(page);
  });
});
