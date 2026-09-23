// CPU profile of a busy room on the production build: which functions take the time, and which frames are slow.
// Usage: node tools/profile.mjs [room] [frames] [top]      (default: halo, 600 frames, top 25 functions by self time)
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { installReplayEnv } from '../tests/replay/env.js';

const room = process.argv[2] || 'halo';
const frames = Number(process.argv[3] || 600);
const top = Number(process.argv[4] || 25);
const port = 47318;
const server = spawn(process.execPath, ['scripts/serve.mjs', '--build'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes('Serving') && r()));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(installReplayEnv, { seed: 4242 });
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => window.__bmbp && window.__env);
  await page.evaluate((room) => {
    window.__bmbp.startRoom(room);
    for (let i = 0; i < 120; i++) window.__env.frame();
  }, room);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
  await cdp.send('Profiler.start');
  const slow = await page.evaluate((frames) => {
    const B = window.__bmbp;
    const now = () => Performance.prototype.now.call(performance);
    const times = [];
    for (let i = 0; i < frames; i++) {
      B.setInput({ hold: i % 90 < 45 ? ['KeyA'] : ['KeyD'], aim: (i / 30) % (Math.PI * 2), fire: true });
      const t = now();
      window.__env.frame();
      times.push(now() - t);
    }
    return times.map((t, i) => [i, t]).filter(([, t]) => t > 8);
  }, frames);
  const { profile } = await cdp.send('Profiler.stop');
  const self = new Map();
  // Native canvas calls are charged to the game function that made them.
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const dt = profile.timeDeltas.reduce((s, x) => s + x, 0) / profile.samples.length / 1000;
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  for (const id of profile.samples) {
    let n = byId.get(id);
    while (!n.callFrame.url && parent.has(n.id) && byId.get(parent.get(n.id)).callFrame.url) n = byId.get(parent.get(n.id));
    const key = `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`;
    self.set(key, (self.get(key) || 0) + dt);
  }
  const total = [...self.values()].reduce((s, x) => s + x, 0);
  console.log(`${room}: ${frames} frames, ${total.toFixed(0)} ms sampled; ${slow.length} frames over 8 ms: ${slow.slice(0, 12).map(([i, t]) => `#${i} ${t.toFixed(1)}ms`).join(', ')}`);
  for (const [k, ms] of [...self].sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`${ms.toFixed(1).padStart(8)} ms  ${((ms / total) * 100).toFixed(1).padStart(5)}%  ${k}`);
} finally {
  await browser.close();
  server.kill();
}
