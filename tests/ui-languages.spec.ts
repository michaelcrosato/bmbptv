// The game in other languages (AI Hub Languages v1, *Testing*; plan 3.5 and 3.8): the three test languages on the
// title, Settings, How to play, the HUD in play and the results; no plain English at en-XA (a word missing from the
// lines), right to left at ar-XB (menus mirror, the arena does not), and the title's Language menu when the page
// carries a translation. BMBP_LOOK_DIR=<folder> saves each screen's picture there, to look at.
import {expect, test, type Page} from '@playwright/test';

interface Api {
  startRoute(perk?: string): void; steps(n: number): void; ui: {endRun(won: boolean): void};
}
const api = <T>(page: Page, fn: (t: Api) => T) => page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;
const LOOK = process.env.BMBP_LOOK_DIR;

async function look(page: Page, lang: string, screen: string): Promise<void> {
  if (LOOK) await page.screenshot({path: `${LOOK}/${lang}-${screen}.png`});
}

// Visible text on the page that reads as plain English: a run of three or more ASCII letters in a text node with no
// accented letter and no [bracket] (an en-XA line has both). Art and names are left out by the caller's skip list.
function plainEnglish(page: Page, skip: readonly string[]): Promise<string[]> {
  return page.evaluate(skipped => {
    const out: string[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = n.textContent?.trim() ?? '', el = n.parentElement;
      if (!el || !/[A-Za-z]{3}/.test(text) || /[\[\]áéíóúñçÁÉÍÓÚÑ]/.test(text)) continue;
      if (el.closest('.sr-only, [hidden], [aria-hidden=true], canvas, script, style, noscript')) continue;
      const box = el.getBoundingClientRect(), style = getComputedStyle(el);
      if (!box.width || !box.height || style.visibility === 'hidden' || style.display === 'none') continue;
      if (skipped.some(s => text.includes(s))) continue;
      out.push(text);
    }
    return out;
  }, skip);
}

// The show's name on the title's fallback logo is art; contestant names are typed.
const NAMES = ['BIG MONEY', 'BIG PRIZES', 'BMBP'];

for (const lang of ['en-XA', 'zh-XC', 'ar-XB']) {
  test(`the title, Settings, How to play, the HUD and the results read in ${lang}`, async ({page}) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({width: 1280, height: 800});
    await page.goto(`/?lang=${lang}`);
    await expect(page.locator('#startBtn')).toBeVisible();
    expect(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir]))
      .toEqual([lang, lang === 'ar-XB' ? 'rtl' : 'ltr']);
    const english: string[] = [];
    const check = async (screen: string) => {
      await look(page, lang, screen);
      if (lang === 'en-XA') english.push(...(await plainEnglish(page, NAMES)).map(s => `${screen}: ${s}`));
    };
    await check('title');
    if (lang === 'en-XA') {
      // The page's own HTML takes its lines at boot: the canvas's description and the policy buttons.
      expect(await page.locator('#game').getAttribute('aria-label')).toMatch(/^\[Twíñ-stíçk/);
      await expect(page.locator('#privacyOpen')).toHaveText(/^\[PRÍVÁCY /);
    }
    await page.locator('#titleSettings').click();
    await expect(page.locator('#settingsHeading')).toBeVisible();
    await check('settings');
    if (lang === 'ar-XB') {
      // Menus mirror: the Back button sits at the start of the header, which is now its left edge.
      const back = await page.locator('.dlg-back').boundingBox();
      const head = await page.locator('#settingsHeading').boundingBox();
      expect(back && head && back.x < head.x).toBe(true);
    }
    await page.keyboard.press('Escape');
    await page.locator('#howBtn').click();
    await expect(page.locator('#helpHeading')).toBeVisible();
    await check('help');
    await page.keyboard.press('Escape');
    await api(page, t => t.startRoute('deepPockets'));
    await api(page, t => t.steps(320));
    await expect(page.locator('#hudObjective')).toBeVisible();
    await check('hud');
    await api(page, t => t.ui.endRun(false));
    await expect(page.locator('#resultsHeading')).toBeVisible();
    await check('results');
    expect(english).toEqual([]);
    expect(errors).toEqual([]);
  });
}

// A page carrying a French translation: a game-translations block written into the page's head, as a translation
// step would add it.
const FRENCH = {fr: {by: 'test', lines: {'title.start': 'Commencer', 'language.button': 'Langue',
  'menu.settings': 'Réglages'}}};

async function withFrench(page: Page): Promise<void> {
  await page.route(url => url.pathname === '/', async route => {
    // Asked afresh each time (a reload must not get an empty "not modified" answer).
    const headers = {...route.request().headers()};
    delete headers['if-none-match'];
    delete headers['if-modified-since'];
    const html = await (await route.fetch({headers})).text();
    const block = `<script type="application/json" id="game-translations">${JSON.stringify(FRENCH)}</script>`;
    await route.fulfill({status: 200, contentType: 'text/html', body: html.replace('</head>', `${block}</head>`)});
  });
}

test('the room editor and the pause menu read in en-XA, and the editor says it is built with a mouse or touch',
  async ({page}) => {
    await page.setViewportSize({width: 1280, height: 800});
    await page.goto('/?lang=en-XA');
    await page.locator('#titleEditor').click();
    await expect(page.locator('#rePointerNote')).toContainText('[Búíld róóms wíth á móúsé ór tóúçh.');
    await look(page, 'en-XA', 'editor');
    expect(await plainEnglish(page, [...NAMES, 'JSON'])).toEqual([]);
    await page.goto('/?lang=en-XA');
    await api(page, t => t.startRoute('deepPockets'));
    await api(page, t => t.steps(60));
    await page.keyboard.press('Escape');
    await expect(page.locator('#pauseHeading')).toBeVisible();
    await look(page, 'en-XA', 'pause');
    expect(await plainEnglish(page, NAMES)).toEqual([]);
  });

test('the Language menu offers the languages, each in itself, and restarts in the one chosen', async ({page}) => {
  await withFrench(page);
  await page.goto('/');
  await expect(page.locator('#startBtn')).toHaveText('Start Show');
  await page.locator('#titleLanguage').click();
  await expect(page.locator('#languageHeading')).toBeVisible();
  await expect(page.locator('[data-language="en"]')).toContainText('English');
  await expect(page.locator('[data-language="fr"]')).toHaveText('Français');
  await expect(page.locator('[data-language="en"]')).toBeFocused();
  // Keys and the pad move through it like any menu; Enter chooses.
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-language="fr"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#startBtn')).toHaveText('Commencer', {timeout: 20_000}); // the page loads again
  expect(await page.evaluate(() => localStorage.getItem(`lang:${location.pathname}`))).toBe('fr');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('fr');
  await expect(page.locator('#titleSettings')).toHaveText('Réglages');
  await expect(page.locator('#titleLanguage')).toHaveText('Langue');   // missing lines show the original
  await expect(page.locator('#howBtn')).toHaveText('How to play');
});

test('no Language menu when the address names the language or the page has only English', async ({page}) => {
  await withFrench(page);
  await page.goto('/?lang=fr');
  await expect(page.locator('#startBtn')).toHaveText('Commencer');
  await expect(page.locator('#titleLanguage')).toHaveCount(0);
  await page.unrouteAll();
  await page.goto('/');
  await expect(page.locator('#startBtn')).toBeVisible();
  await expect(page.locator('#titleLanguage')).toHaveCount(0);
});
