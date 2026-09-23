// Runs one replay scenario in a fresh page and compares it with its golden in tests/golden/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { installReplayEnv } from './env.js';
import { installBots } from './bot.js';

// Waits until `predicate` (run in the page) returns true, polling from here.
// WHY: not page.waitForFunction: it polls with the page's requestAnimationFrame and timers, which installReplayEnv
// replaces with a manual clock, so a check that misses once (the test hook still loading on a busy machine) never runs
// again and the test hangs until its timeout.
export async function waitInPage(page, predicate, timeout = 30_000) {
  for (const start = Date.now(); !(await page.evaluate(predicate)); ) {
    if (Date.now() - start > timeout) throw new Error(`waited ${timeout} ms for ${predicate}`);
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

export const GOLDEN_DIR = 'tests/golden';
export const goldenPath = (name) => `${GOLDEN_DIR}/${name}.json`;

export async function runScenario(page, sc) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console.error: ${m.text()}`));
  await page.addInitScript(installReplayEnv, { seed: sc.seed ?? 1 });
  await page.addInitScript(installBots);
  await page.goto(`/${sc.query ?? ''}`);
  await waitInPage(page, () => window.__bmbp && window.__env);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const every = sc.every ?? 60;
  // WHY: setup and every step run in ONE synchronous evaluate, so no async work (audio decoding, fetches)
  // can land between steps; the run depends only on the seed and the inputs.
  const run = await page.evaluate(
    ({ steps, every, bot, pixels, taps, setup, during, preferSecret, noGifts, args }) => {
      const B = window.__bmbp;
      window.__botPreferSecret = preferSecret;
      window.__botNoGifts = noGifts;
      if (setup) (0, eval)(`(${setup})`)(B, args);
      const duringFn = during ? (0, eval)(`(${during})`) : null;
      const checkpoints = [];
      for (let k = 1; k <= steps; k++) {
        if (duringFn) duringFn(k, B, args);
        const input = window.__bots[bot](k, B);
        if (taps[k]) input.tap = [...(input.tap || []), ...taps[k]];
        B.setInput(input);
        window.__env.frame();
        if (k % every === 0) checkpoints.push({ step: k, ...B.snapshot({ pixels }) });
      }
      return { checkpoints, draws: window.__env.draws() };
    },
    {
      steps: sc.steps,
      every,
      bot: sc.bot ?? 'hunter',
      pixels: sc.pixels ?? true,
      taps: sc.taps ?? {},
      setup: sc.setup ? sc.setup.toString() : null,
      during: sc.during ? sc.during.toString() : null,
      preferSecret: !!sc.preferSecret,
      noGifts: !!sc.noGifts,
      args: sc.args ?? {},
    },
  );
  return { name: sc.name, seed: sc.seed ?? 1, steps: sc.steps, every, ...run, errors };
}

export function writeGolden(result) {
  mkdirSync(GOLDEN_DIR, { recursive: true });
  writeFileSync(goldenPath(result.name), `${JSON.stringify(result, null, 1)}\n`);
}

export function readGolden(name) {
  return existsSync(goldenPath(name)) ? JSON.parse(readFileSync(goldenPath(name), 'utf8')) : null;
}

// Human-readable first difference, or null when identical.
export function compareToGolden(result, golden) {
  if (!golden) return `No golden for "${result.name}". Create it with: npm run bless -- --grep "${result.name}" -m "why"`;
  if (result.errors.length) return `Page errors:\n  ${result.errors.join('\n  ')}`;
  for (let i = 0; i < Math.max(result.checkpoints.length, golden.checkpoints.length); i++) {
    const a = golden.checkpoints[i];
    const b = result.checkpoints[i];
    if (!a || !b) return `Checkpoint count differs: golden ${golden.checkpoints.length}, now ${result.checkpoints.length}`;
    const diff = Object.keys({ ...a.parts, ...b.parts }).filter((k) => a.parts[k] !== b.parts[k]);
    if (diff.length) {
      return [
        `First divergence at step ${b.step} (checkpoint ${i + 1}/${golden.checkpoints.length}) in: ${diff.join(', ')}`,
        `  golden: ${JSON.stringify(a.summary)}`,
        `  now:    ${JSON.stringify(b.summary)}`,
        i > 0 ? `  (identical through step ${golden.checkpoints[i - 1].step})` : '',
      ].join('\n');
    }
  }
  if (result.draws !== golden.draws) return `Random draw count differs: golden ${golden.draws}, now ${result.draws}`;
  return null;
}

// For targeted tests (bug pins, feature checks): a fresh page under the replay environment, ready to drive
// through window.__bmbp (startRoom, get/set/call, setInput, tap) and window.__env.frame().
export async function openGame(page, { seed = 1 } = {}) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console.error: ${m.text()}`));
  await page.addInitScript(installReplayEnv, { seed });
  await page.addInitScript(installBots);
  await page.goto('/');
  await waitInPage(page, () => window.__bmbp && window.__env);
  return errors;
}
