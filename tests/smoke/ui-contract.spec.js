// The menu contract every dialog keeps: it opens with focus inside, Tab stays inside, Escape closes it back to
// where it was opened from (with focus back on the opener), and the page never has two elements with one id.
import { test, expect } from '@playwright/test';
import { openGame } from '../replay/harness.js';

const DIALOGS = [
  { name: 'pause menu', overlay: 'pauseOverlay', open: "B.startRoom('motor'); B.call('pauseGame')", back: 'play' },
  { name: 'map', overlay: 'mapOverlay', open: "B.startRoom('motor'); B.call('openMap')", back: 'play' },
  { name: 'help', overlay: 'howOverlay', open: "B.startRoom('motor'); B.call('pauseGame'); $('pauseHowBtn').click()", back: 'pause', opener: 'pauseHowBtn' },
  { name: 'settings', overlay: 'menuSettingsOverlay', open: "B.startRoom('motor'); B.call('pauseGame'); $('menuPauseSettings').click()", back: 'pause', opener: 'menuPauseSettings' },
  { name: 'room guide', overlay: 'tiltGuide', open: "B.startRoom('motor'); B.call('pauseGame'); B.call('menuThemeGuide', 'tilt')", back: 'pause' },
  { name: 'dev panel', overlay: 'devOverlay', open: "B.startRoom('motor'); B.call('devOpen')", back: 'play' },
];

for (const d of DIALOGS) {
  test(`the ${d.name} keeps focus inside, and Escape closes it`, async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate((src) => {
      const B = window.__bmbp;
      const $ = (id) => document.getElementById(id);
      (0, eval)(`(B, $) => { ${src} }`)(B, $);
      window.__env.frame();
    }, d.open);
    const inside = () =>
      page.evaluate((id) => {
        const o = document.getElementById(id);
        return !!o && !o.classList.contains('hidden') && !o.hidden && o.contains(document.activeElement);
      }, d.overlay);
    expect(await inside(), 'focus starts inside the dialog').toBe(true);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      expect(await inside(), `focus is still inside after ${i + 1} Tab presses`).toBe(true);
    }
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.__env.frame());
    const after = await page.evaluate(
      ({ id }) => ({
        mode: window.__bmbp.get('state').mode,
        open: !document.getElementById(id).classList.contains('hidden'),
        focus: document.activeElement?.id || '',
      }),
      { id: d.overlay },
    );
    expect(after.mode).toBe(d.back);
    expect(after.open).toBe(false);
    if (d.opener) expect(after.focus).toBe(d.opener);
    expect(errors).toEqual([]);
  });
}

test('no two elements on the page share an id, in any menu', async ({ page }) => {
  await openGame(page);
  const dupes = await page.evaluate(() => {
    const B = window.__bmbp;
    const seen = new Set();
    const check = () => {
      const counts = {};
      for (const el of document.querySelectorAll('[id]')) counts[el.id] = (counts[el.id] || 0) + 1;
      for (const [id, n] of Object.entries(counts)) if (n > 1) seen.add(id);
    };
    check();
    B.startRoom('motor');
    check();
    B.call('pauseGame');
    document.getElementById('pauseHowBtn').click();
    check();
    B.call('openRecords');
    check();
    B.call('roomEditorOpen');
    check();
    return [...seen];
  });
  expect(dupes).toEqual([]);
});
