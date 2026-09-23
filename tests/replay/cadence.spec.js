// The game must play the same at any frame rate: rendering (screen shake) and sound draw from their own random
// streams, and nothing in the simulation may depend on how many frames were drawn. (The dev panel's FPS meter
// counts drawn frames and the records autosave runs on a 5 s wall-clock timer, so 'dev' and 'records' are not
// compared: neither affects play.)
import { test, expect } from '@playwright/test';
import { installReplayEnv } from './env.js';
import { waitInPage } from './harness.js';

const RATES = [
  { hz: 60, frameMs: 1000 / 60 + 1e-6, framesPerCheck: 120 },
  { hz: 30, frameMs: 2000 / 60 + 1e-6, framesPerCheck: 60 },
  { hz: 144, frameMs: 1000 / 144 + 1e-5, framesPerCheck: 288 },
];
const ROOMS = ['motor', 'tilt', 'halo', 'robotron', 'gauntlet', 'paint'];

async function run(browser, baseURL, room, rate) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, baseURL });
  await page.addInitScript(installReplayEnv, { seed: 77, frameMs: rate.frameMs });
  await page.goto('/');
  await waitInPage(page, () => window.__bmbp && window.__env);
  const hashes = await page.evaluate(
    ({ room, framesPerCheck }) => {
      const B = window.__bmbp;
      // The first frame after load has no elapsed time; run it first so every rate counts steps from zero.
      window.__env.frame();
      B.startRoom(room);
      const out = [];
      for (let check = 0; check < 5; check++) {
        for (let f = 0; f < framesPerCheck; f++) {
          B.setInput({});
          window.__env.frame();
        }
        const snap = B.snapshot({ pixels: false });
        out.push(Object.fromEntries(B.parts.sim.filter((n) => !['coop', 'dev', 'records'].includes(n)).map((n) => [n, snap.parts[n]])));
      }
      return out;
    },
    { room, framesPerCheck: rate.framesPerCheck },
  );
  await page.close();
  return hashes;
}

for (const room of ROOMS) {
  test(`${room} plays the same at 30, 60 and 144 frames per second`, async ({ browser, baseURL }) => {
    test.setTimeout(300_000);
    const [base, ...others] = await Promise.all(RATES.map((rate) => run(browser, baseURL, room, rate)));
    others.forEach((h, i) => {
      const diff = h.flatMap((c, k) => Object.keys(c).filter((n) => c[n] !== base[k][n]).map((n) => `check ${k + 1}: ${n}`));
      expect(diff, `${RATES[i + 1].hz} Hz differs from 60 Hz`).toEqual([]);
    });
  });
}
