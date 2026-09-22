// One-off proof that the current build behaves exactly like the pre-refactor one when driven only from outside
// (clicks, key events on the canvas; observed through canvas pixels and on-screen text). Needs: npm run legacy.
// Usage: node tools/inert-check.mjs [steps]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { installReplayEnv } from '../tests/replay/env.js';

const STEPS = Number(process.argv[2] || 2400);
const port = 47320;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const browser = await chromium.launch();

async function observe(path) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(installReplayEnv, { seed: 7 });
  await page.goto(`http://127.0.0.1:${port}${path}`);
  await page.waitForFunction(() => window.__env);
  const trace = await page.evaluate((steps) => {
    for (const id of ['showEnter', 'startBtn', 'perkA']) document.getElementById(id).click();
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const key = (type, code) => canvas.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
    const moves = ['KeyD', 'KeyS', 'KeyA', 'KeyW'];
    const aims = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    const out = [];
    let h = 0;
    for (let k = 1; k <= steps; k++) {
      if (k % 45 === 1) {
        const i = Math.floor(k / 45);
        key('keyup', moves[(i + 3) % 4]);
        key('keyup', aims[(i + 1) % 4]);
        key('keydown', moves[i % 4]);
        key('keydown', aims[(i + 2) % 4]);
      }
      if (k % 400 === 200) {
        key('keydown', 'Space');
        key('keyup', 'Space');
      }
      window.__env.frame();
      if (k % 60 === 0) {
        const px = new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
        h = 2166136261;
        for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 16777619);
        out.push(`${k}:${(h >>> 0).toString(16)}:${document.body.innerText.length}:${document.body.className}`);
      }
    }
    return { out, draws: window.__env.draws() };
  }, STEPS);
  await page.close();
  return { ...trace, errors };
}

const legacy = await observe('/legacy/');
const current = await observe('/');
await browser.close();
server.kill();
const firstDiff = legacy.out.findIndex((x, i) => x !== current.out[i]);
console.log(`legacy draws ${legacy.draws}, current draws ${current.draws}, errors ${legacy.errors.length}/${current.errors.length}`);
if (firstDiff >= 0 || legacy.draws !== current.draws) {
  console.error(`DIFFERENT at checkpoint ${firstDiff}: ${legacy.out[firstDiff]} vs ${current.out[firstDiff]}`);
  process.exit(1);
}
console.log(`Identical over ${STEPS} steps (${legacy.out.length} pixel+text checkpoints).`);
