// Scratch probe: boot the game under the replay environment and run JS against the test hook.
// Usage: node tools/probe.mjs <file-with-async-function-body>
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { installReplayEnv } from '../tests/replay/env.js';
import { spawn } from 'node:child_process';

const port = 47319;
// Builds the page (Vite) into dist/site-<port> and serves it.
const server = spawn(process.execPath, ['scripts/serve.mjs', '--build'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes('Serving') && r()));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`));
await page.addInitScript(installReplayEnv, { seed: 12345 });
await page.goto(`http://127.0.0.1:${port}/`);
const body = readFileSync(process.argv[2], 'utf8');
try {
  const fn = new Function('page', `return (async () => { ${body} })();`);
  const out = await fn(page);
  if (out !== undefined) console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 1));
} catch (e) {
  console.error('PROBE ERROR', e.message);
}
if (errors.length) console.log('PAGE ERRORS:', errors.slice(0, 10));
await browser.close();
server.kill();
