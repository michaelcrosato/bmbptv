// Frame cost: how long one frame (simulation steps + drawing) takes in a busy room, on the production build.
// Usage: node tools/bench.mjs [room] [frames]      (default: dead, 900 frames after a 120-frame warm-up)
// Uses the replay environment's manual clock, so every run simulates the same frames; only the timing varies.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { installReplayEnv } from '../tests/replay/env.js';

const room = process.argv[2] || 'dead';
const frames = Number(process.argv[3] || 900);
const port = 47318;
// BENCH_URL measures a page served elsewhere (e.g. an older build) instead of building this one.
const url = process.env.BENCH_URL || `http://127.0.0.1:${port}/`;
const server = process.env.BENCH_URL
  ? null
  : spawn(process.execPath, ['scripts/serve.mjs', '--build'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
if (server) await new Promise((r) => server.stdout.on('data', (d) => String(d).includes('Serving') && r()));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(installReplayEnv, { seed: 4242 });
  await page.goto(url);
  await page.waitForFunction(() => window.__bmbp && window.__env);
  const r = await page.evaluate(
    ({ room, frames }) => {
      const B = window.__bmbp;
      const now = () => Performance.prototype.now.call(performance);
      B.startRoom(room);
      const times = [];
      for (let i = 0; i < 120 + frames; i++) {
        B.setInput({ hold: i % 90 < 45 ? ['KeyA'] : ['KeyD'], aim: (i / 30) % (Math.PI * 2), fire: true });
        const t = now();
        window.__env.frame();
        if (i >= 120) times.push(now() - t);
      }
      times.sort((a, b) => a - b);
      const mean = times.reduce((s, x) => s + x, 0) / times.length;
      return { mean, p50: times[times.length >> 1], p95: times[Math.floor(times.length * 0.95)], enemies: B.get('enemies').length };
    },
    { room, frames },
  );
  console.log(`${room}: mean ${r.mean.toFixed(3)} ms, median ${r.p50.toFixed(3)} ms, p95 ${r.p95.toFixed(3)} ms per frame (${frames} frames, ${r.enemies} enemies at the end)`);
} finally {
  await browser.close();
  server?.kill();
}
