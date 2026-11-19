// Every screen at each test language (AI Hub Languages v1): no visible text is left in plain English, so every word
// players read comes from the line list, and every piece of text fits: none runs past a box that clips it, ends in an
// ellipsis, leaves the window or lies on other text. The test languages are longer than English (en-XA), taller
// (zh-XC) and right to left (ar-XB), so a screen that passes here has room for real translations. Canvas text is
// looked at in screenshots (plan 3.8); this reads the page's.
import {expect, test, type Page} from '@playwright/test';
import {textMisfits} from './text-fit.ts';

type Step = string | ((t: Api) => void);
interface Api {
  startRoute(): void; startPractice(room: string): void; steps(n: number): void; ui: {endRun(won: boolean): void};
  rooms(): string[];
}

const SCREENS: [string, Step[]][] = [
  ['title', []], ['settings audio', ['#titleSettings', '#setAudioTab']],
  ['settings display', ['#titleSettings', '#setDisplayTab']],
  ['settings controls', ['#titleSettings', '#setControlsTab']],
  ['settings controller', ['#titleSettings', '#setControllerTab']], ['help controls', ['#howBtn', '#helpControlsTab']],
  ['help rules', ['#howBtn', '#helpRulesTab']], ['help rooms', ['#howBtn', '#helpRoomsTab']],
  ['records stats', ['#titleRecords', '#recStatsTab']], ['records prizes', ['#titleRecords', '#recPrizesTab']],
  ['records awards', ['#titleRecords', '#recAwardsTab']], ['map', ['#titleMap']], ['featured', ['#titleFeatured']],
  ['guide', ['#titleFeatured', '#featured-ringfall']], ['privacy', ['#privacyOpen']],
  ['terms', ['#privacyOpen', '#polTermsTab']], ['play together', ['#togetherBtn']], ['contestants', ['#startBtn']],
  ['room editor', ['#titleEditor']], ['play', [t => { t.startRoute(); t.steps(320); }]],
  ['pause', [t => { t.startRoute(); t.steps(320); }, 'Escape']],
  ['results', [t => { t.startRoute(); t.steps(320); t.ui.endRun(false); }]],
  ['rule card', [t => t.startPractice('powder')]], ['class choice', [t => t.startPractice('gauntlet')]],
];

// Names and figures that read the same in every language.
const SAME = /^(BMBP|BIG MONEY|BIG PRIZES|TV|P[1-4]|\$[\d,.]*|[\d\s.,:%/×+\-–—$#()·]+)$/;
const plainEnglish = (lang: string, s: string): boolean => {
  if (SAME.test(s)) return false;
  if (lang === 'en-XA') return /[A-Za-z]{3,}/.test(s) && !/[[\]À-ɏ·]/.test(s);   // en-XA marks every line
  return /[A-Za-z]{3,}/.test(s.replace(/BMBP|Big Money Big Prizes TV/gi, ''));
};

async function visibleText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement, s = (n.textContent ?? '').trim();
      if (!s || !el || el.closest('script,style,[hidden],[aria-hidden="true"]')) continue;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      const shown = r.width && r.height && cs.visibility !== 'hidden' && cs.display !== 'none' &&
        Number(cs.opacity) > 0;
      if (shown) out.push(s);
    }
    return out;
  });
}

for (const lang of ['en-XA', 'zh-XC', 'ar-XB']) {
  test(`every screen at ?lang=${lang} shows no plain English and every word fits`, async ({page}) => {
    test.setTimeout(180_000);
    const found: string[] = [], misfits: string[] = [], errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const [name, steps] of SCREENS) {
      await page.goto(`/?lang=${lang}`);
      await expect(page.locator('#startBtn')).toBeVisible();
      for (const s of steps) {
        if (typeof s === 'function') await page.evaluate(`(${s})(window.__bmbp)`);
        else if (s === 'Escape') await page.keyboard.press('Escape');
        else await page.click(s);
        await page.waitForTimeout(250);
      }
      for (const s of await visibleText(page)) if (plainEnglish(lang, s)) found.push(`${name}: ${s.slice(0, 80)}`);
      for (const m of await textMisfits(page)) misfits.push(`${name}: ${m}`);
    }
    expect(found).toEqual([]);
    expect(misfits).toEqual([]);
    expect(errors).toEqual([]);
  });
}

// The route and every themed room and The House while playing (after the rule card), where the HUD, the room's own
// panels, the boss's hint and the captions share the screen: their words fit and lie on no other words.
for (const lang of ['en-XA', 'zh-XC', 'ar-XB']) {
  test(`every room at ?lang=${lang}: every word fits`, async ({page}) => {
    test.setTimeout(180_000);
    await page.goto(`/?lang=${lang}`);
    await expect(page.locator('#startBtn')).toBeVisible();
    const rooms = ['route', ...await page.evaluate(() => (window as unknown as {__bmbp: Api}).__bmbp.rooms())];
    const misfits: string[] = [];
    for (const room of rooms) {
      await page.goto(`/?lang=${lang}`);
      await expect(page.locator('#startBtn')).toBeVisible();
      if (room === 'route') await page.evaluate(() => (window as unknown as {__bmbp: Api}).__bmbp.startRoute());
      else {
        await page.evaluate(r => (window as unknown as {__bmbp: Api}).__bmbp.startPractice(r), room);
        await page.waitForTimeout(250);
        await page.keyboard.press('Enter');
      }
      await page.evaluate(() => (window as unknown as {__bmbp: Api}).__bmbp.steps(300));
      await page.waitForTimeout(250);
      for (const m of await textMisfits(page)) misfits.push(`${room}: ${m}`);
    }
    expect(rooms.length).toBeGreaterThan(10);
    expect(misfits).toEqual([]);
  });
}
