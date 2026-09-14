import { readFile } from 'node:fs/promises';
import { test as base, expect } from '@playwright/test';

const source = await readFile(new URL('../../bmbptv.html', import.meta.url), 'utf8');
const marker = '/*TEST_HOOK*/';
if (source.split(marker).length !== 2) throw new Error('Expected one game test hook marker');

// Injected into intercepted test responses only. The shipped HTML exposes no test API.
const instrumented = source.replace(marker, `
  window.__gameTest = code => eval(code);
  render();
`);

export async function loadGame(page, { manual = true, saved, splash = false } = {}) {
  await page.addInitScript(({ manual, saved }) => {
    if (manual) window.requestAnimationFrame = () => 0;
    let seed = 42;
    Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
    localStorage.setItem('bmbp-tv-v1', saved ?? JSON.stringify({ muted: true, autoFullscreen: false }));
  }, { manual, saved });
  await page.route('http://127.0.0.1:3108/', route => route.fulfill({
    status: 200, contentType: 'text/html; charset=utf-8', body: instrumented,
  }));
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => typeof window.__gameTest)).toBe('function');
  if (!splash) await page.locator('#showEnter').click();
}

export const run = (page, fn) => page.evaluate(code => window.__gameTest(code), `(${fn.toString()})()`);

export async function combat(page, players = 1) {
  await page.evaluate(players => window.__gameTest(`
    coopDisconnect(false);
    coopBase.resetRun(false);
    state.perk='A'; state.nukes=1;
    state.phase='combat'; state.phaseT=0;
    startEncounter('money'); state.supplyT=999; p.invuln=999;
    if (${players} > 1) {
      coop.role='host'; coop.myId=0; coop.running=true;
      coopMakePlayers(Array.from({length:${players}},(_,pid)=>({
        pid,name:'Player '+pid,connected:true,ready:true,token:'A'.repeat(23)+pid,
        lives:3,nukes:1,nukeCD:0
      })));
      p.invuln=999;
    }
    setOverlay(null); updateHUD(true);
  `), players);
}

export const test = base.extend({
  game: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await loadGame(page);
    await use(page);
    expect(errors, 'Uncaught browser errors').toEqual([]);
  },
});
export { expect };
