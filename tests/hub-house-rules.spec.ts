// 52in1's house rules (catalogue.md, *In the hub*; plan 4.3): the game opens no windows, tabs or browser dialogs,
// keeps its saves under its own names (`bmbp…` and the Languages spec's `lang:`), never clears or touches another
// game's keys or the hub's `ai-hub:` ones, loads nothing from other sites, follows ?lang= and ignores the rest of its
// address, and shows no console error while it loads and plays.
import {expect, test, type Page} from '@playwright/test';

interface Api { startRoute(perk?: string): void; bot(on: boolean): void; steps(n: number): void; mode(): string }
const api = <T>(page: Page, fn: (t: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__bmbp)`) as Promise<T>;

test('a show in the hub: no dialogs or windows, only its own keys, nothing from other sites, no console errors',
  async ({page, baseURL}) => {
    const problems: string[] = [], requests: string[] = [];
    page.on('pageerror', e => problems.push(`page error: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
    page.on('dialog', d => { problems.push(`dialog: ${d.message()}`); void d.dismiss(); });
    page.on('popup', () => problems.push('a new window'));
    page.on('request', r => {
      if (!r.url().startsWith(baseURL ?? '') && !r.url().startsWith('data:')) requests.push(r.url());
    });
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('ai-hub:volume', '0.4');          // the hub's own
      localStorage.setItem('other-game-save', '{"level":9}'); // another game on the same site
    });
    await page.goto('/?lang=en&room=3&mode=parallel&debug=1');
    await expect(page.locator('#startBtn')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
    await page.locator('#titleSettings').click();             // a few saves: settings, a show, the records
    await page.locator('#set-captions').uncheck();
    await page.locator('#settingsDone').click();
    await api(page, t => { t.startRoute(); t.bot(true); t.steps(1200); });
    await page.waitForTimeout(500);
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys).toContain('ai-hub:volume');
    expect(keys).toContain('other-game-save');
    expect(await page.evaluate(() => [localStorage.getItem('ai-hub:volume'), localStorage.getItem('other-game-save')]))
      .toEqual(['0.4', '{"level":9}']);
    const own = keys.filter(k => k !== 'ai-hub:volume' && k !== 'other-game-save');
    expect(own.length).toBeGreaterThan(0);
    for (const k of own) expect(k).toMatch(/^(bmbp|lang:)/);
    expect(await page.evaluate(() => Object.keys(sessionStorage).filter(k => k !== 'seeded' && !k.startsWith('bmbp'))))
      .toEqual([]);
    expect(requests).toEqual([]);
    expect(problems).toEqual([]);
  });
