// The show around play: banners keep clear of the boss at the top of the arena on every screen shape, the HUD's live
// secret line, the "use an open door" reminder for a player who cannot hear it, and the menu sounds.
import {expect, test, type Page} from '@playwright/test';

interface Api { startRoute(perk?: string): void; startRun(config: unknown): void; steps(n: number): void }
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;
const box = async (page: Page, sel: string) => (await page.locator(sel).boundingBox())!;

async function boot(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  return errors;
}

// A show that starts in one room (The House, The Vault), entering by the south door.
function startIn(page: Page, room: string): Promise<void> {
  return page.evaluate(r => (window as unknown as {__bmbp: Api}).__bmbp.startRun({kind: 'route',
    players: [{name: 'P1', perks: ['deepPockets'], build: null}], online: false, startRoom: r, entry: 2, health: 3,
    weapon: 'blaster', cards: [], loadout: '', tour: false, skipIntro: false, editorRoom: null, records: false}), room);
}

for (const size of [{width: 1280, height: 720}, {width: 844, height: 390}, {width: 390, height: 844}]) {
  test(`The House's banner keeps clear of its boss bar and the arena's top centre (${size.width}x${size.height})`,
    async ({page}) => {
      await page.setViewportSize(size);
      const errors = await boot(page);
      await startIn(page, 'house');
      const shown = async () => { await api(page, t => t.steps(20)); return page.locator('#hudBanner').isVisible(); };
      await expect.poll(shown).toBe(true);
      await expect(page.locator('#hudBanner')).toContainText('MEET THE HOUSE');
      await expect(page.locator('#hudBoss')).toBeVisible();
      const banner = await box(page, '#hudBanner'), boss = await box(page, '#hudBoss');
      expect(banner.x).toBeGreaterThanOrEqual(0);
      expect(banner.x + banner.width).toBeLessThanOrEqual(size.width);
      if (size.width > size.height) {
        expect(banner.y + banner.height).toBeLessThanOrEqual(boss.y);  // above the bar, which sits over the boss
      } else {
        // Portrait's close view puts the arena's north end, where The House stands, in the top half: the banner
        // stands in the lower half, clear of a two-line caption (which starts 195px up).
        expect(banner.y).toBeGreaterThanOrEqual(size.height / 2);
        expect(banner.y + banner.height).toBeLessThanOrEqual(size.height - 250);
      }
      expect(errors).toEqual([]);
    });
}

test('the HUD shows live secret progress in a room with a secret', async ({page}) => {
  await boot(page);
  await api(page, t => t.startRoute('deepPockets'));
  await api(page, t => t.steps(320));
  await expect(page.locator('#hudSecret')).toBeVisible();
  await expect(page.locator('#hudSecret')).toContainText(/^SECRET · 0\/160 KILLS .* HITS/);
});

test('a muted player with captions off still reads the "use an open door" reminder', async ({page}) => {
  await boot(page);
  await page.locator('#titleSettings').click();
  await page.locator('#set-captions').uncheck();
  await page.locator('#soundBtn').click();
  await expect(page.locator('#soundBtn')).toHaveText('SOUND OFF');
  await page.locator('#settingsDone').click();
  await startIn(page, 'vault');
  const caption = async () => { await api(page, t => t.steps(120)); return page.locator('#hudCaption').textContent(); };
  await expect.poll(caption, {timeout: 20_000}).toContain('Then use an open door.');
  await expect(page.locator('#hudCaption')).toBeVisible();
  await expect(page.locator('#hudSecret')).toBeHidden();            // the Vault's secret was judged when time ran out
  await page.keyboard.press('KeyM');                                 // sound on: the voice says it, captions stay off
  await expect(page.locator('#hudCaption')).toBeHidden();
});

test('menus click, tick and go back, and stay quiet with the sound off', async ({page}) => {
  await page.addInitScript(() => {
    const w = window as unknown as {__tones: number};
    w.__tones = 0;
    // The title plays music (made of oscillators too): with music at zero, only the menu sounds are counted.
    localStorage.setItem('bmbp2-settings', JSON.stringify({v: 2, data: {musicVolume: 0}}));
    const make = BaseAudioContext.prototype.createOscillator;
    BaseAudioContext.prototype.createOscillator = function (this: BaseAudioContext) {
      w.__tones++;
      return make.call(this);
    };
  });
  await boot(page);
  const tones = () => page.evaluate(() => (window as unknown as {__tones: number}).__tones);
  await page.locator('#titleSettings').click();                       // the first press also starts the audio
  await expect.poll(tones).toBe(1);
  await page.keyboard.press('ArrowDown');
  await expect.poll(tones).toBe(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('#settingsHeading')).toHaveCount(0);
  await expect.poll(tones).toBe(3);
  await page.keyboard.press('KeyM');
  await page.keyboard.press('ArrowDown');
  await page.locator('#howBtn').click();
  await expect(page.locator('#helpHeading')).toBeVisible();
  expect(await tones()).toBe(3);
});
