// Proof that a change left every on-screen style alone: boots the game (seeded, manual clock) at a desktop and a
// phone size, visits title, perk choice, play, pause, help, map, settings and the room editor, and records the
// computed style and box of every element with an id or class. Compares the working tree with a git commit.
// Usage: npm run check:styles                          -> working tree vs HEAD
//        npm run check:styles -- --base <ref>           -> working tree vs any commit
//        node tools/style-snapshot.mjs --out file.json   -> only write the working tree's snapshot
import { chromium } from '@playwright/test';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installReplayEnv } from '../tests/replay/env.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const OUT = flag('--out');
const BASE = OUT ? flag('--base') : (flag('--base') ?? 'HEAD');

const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};
// Each state starts from a fresh boot; the functions run in the page with the test hook B.
const STATES = {
  title: () => {},
  perk: () => {
    document.getElementById('showEnter').click();
    document.getElementById('startBtn').click();
  },
  play: (B) => B.startRoom('motor'),
  pause: (B) => {
    B.startRoom('motor');
    B.call('pauseGame');
  },
  help: (B) => {
    B.startRoom('motor');
    B.call('pauseGame');
    B.call('openHow');
  },
  map: (B) => {
    B.startRoom('motor');
    B.call('openMap');
  },
  settings: () => document.getElementById('menuSettingsTitle').click(),
  roomEditor: () => document.getElementById('roomEditorTitle').click(),
};
const PROPS = ['display', 'visibility', 'position', 'width', 'height', 'color', 'background-color', 'font-family', 'font-size',
  'z-index', 'opacity', 'transform', 'background-image', 'font-weight', 'line-height', 'letter-spacing', 'margin', 'padding',
  'border', 'border-radius', 'box-shadow', 'outline', 'grid-template-columns', 'image-rendering', 'pointer-events',
  'text-align', 'backdrop-filter', '--show-paper'];
const PSEUDO_PROPS = ['content', 'display', 'position', 'width', 'height', 'color', 'background-color', 'opacity', 'transform'];

function record({ props, pseudoProps }) {
  const hash = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return `#${(h >>> 0).toString(16)}(${s.length})`;
  };
  const short = (v) => (v.length > 160 ? hash(v) : v);
  const key = (el) => {
    if (el.id) return `#${el.id}`;
    const parent = el.parentElement;
    const index = [...parent.children].indexOf(el) + 1;
    return `${parent === document.documentElement ? 'html' : key(parent)} > ${el.localName}${el.classList.length ? '.' + [...el.classList].join('.') : ''}:nth-child(${index})`;
  };
  const out = {};
  const els = [document.documentElement, document.body, ...document.body.querySelectorAll('[id],[class]')];
  for (const el of els) {
    let k = el === document.documentElement ? 'html' : key(el);
    while (k in out) k += "'";
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const entry = { box: [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 100) / 100).join(' ') };
    for (const p of props) entry[p] = short(cs.getPropertyValue(p).trim());
    for (const pseudo of ['::before', '::after']) {
      const ps = getComputedStyle(el, pseudo);
      if (ps.content === 'none' || ps.content === 'normal') continue;
      for (const p of pseudoProps) entry[pseudo + p] = short(ps.getPropertyValue(p).trim());
    }
    out[k] = entry;
  }
  return out;
}

async function snapshot(browser, baseURL) {
  const result = { styles: {}, screens: {}, modes: {} };
  for (const [vpName, options] of Object.entries(VIEWPORTS)) {
    const context = await browser.newContext(options);
    for (const [stateName, setup] of Object.entries(STATES)) {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(installReplayEnv, { seed: 7 });
      await page.goto(baseURL);
      await page.waitForFunction(() => window.__bmbp && window.__env);
      await page.evaluate(`(${setup})(window.__bmbp)`);
      await page.evaluate(async () => {
        for (let i = 0; i < 30; i++) window.__env.frame();
        document.body.offsetWidth;
        await document.fonts.load('400 16px Showtime');
        await document.fonts.ready;
        // WHY: CSS animations and transitions run on the real clock; freeze them so the values do not depend on timing.
        for (const a of document.getAnimations()) {
          if (a instanceof CSSTransition) a.finish();
          else {
            a.pause();
            a.currentTime = 0;
          }
        }
      });
      if (errors.length) throw new Error(`${vpName}/${stateName}: page errors: ${errors.join('; ')}`);
      result.styles[`${vpName}/${stateName}`] = await page.evaluate(record, { props: PROPS, pseudoProps: PSEUDO_PROPS });
      result.screens[`${vpName}/${stateName}`] = await page.screenshot();
      result.modes[`${vpName}/${stateName}`] = await page.evaluate(() => {
        const open = [...document.querySelectorAll('.overlay')].filter((e) => getComputedStyle(e).display !== 'none');
        return `${document.body.dataset.mode}${open.length ? ' #' + open.map((e) => e.id).join(' #') : ''}`;
      });
      await page.close();
    }
    await context.close();
  }
  return result;
}

// Serves a directory with its own scripts/serve.mjs on a free port; resolves to its address.
function serve(dir) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [join(dir, 'scripts', 'serve.mjs')], { cwd: dir, stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    child.stdout.on('data', (d) => {
      text += d;
      const m = text.match(/http:\/\/127\.0\.0\.1:(\d+)/);
      if (m) resolve({ url: `http://127.0.0.1:${m[1]}/`, stop: () => child.kill() });
    });
    child.on('exit', (code) => reject(new Error(`server in ${dir} exited (${code})`)));
  });
}

function checkout(ref) {
  const dir = mkdtempSync(join(tmpdir(), 'bmbp-style-'));
  const tar = execFileSync('git', ['archive', '--format=tar', ref], { cwd: ROOT, maxBuffer: 1 << 30 });
  const x = spawnSync('tar', ['-xf', '-'], { cwd: dir, input: tar });
  if (x.status !== 0) throw new Error(`tar failed: ${x.stderr}`);
  return dir;
}

function compare(a, b) {
  const diffs = [];
  let count = 0;
  for (const state of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const ea = a[state] ?? {};
    const eb = b[state] ?? {};
    for (const el of new Set([...Object.keys(ea), ...Object.keys(eb)])) {
      if (!ea[el] || !eb[el]) {
        diffs.push(`${state} ${el}: ${ea[el] ? 'missing now' : 'new element'}`);
        continue;
      }
      for (const p of new Set([...Object.keys(ea[el]), ...Object.keys(eb[el])])) {
        count++;
        if (ea[el][p] !== eb[el][p]) diffs.push(`${state} ${el} ${p}: ${ea[el][p]} -> ${eb[el][p]}`);
      }
    }
  }
  return { diffs, count };
}

const browser = await chromium.launch();
const stops = [];
let baseDir = null;
try {
  const here = await serve(ROOT);
  stops.push(here.stop);
  const now = await snapshot(browser, here.url);
  console.log(`Screens (mode + open overlay): ${Object.entries(now.modes).map(([s, m]) => `${s}=${m}`).join(', ')}`);
  if (OUT) writeFileSync(OUT, `${JSON.stringify(now.styles, null, 1)}\n`);
  if (BASE) {
    baseDir = checkout(BASE);
    const there = await serve(baseDir);
    stops.push(there.stop);
    const before = await snapshot(browser, there.url);
    const { diffs, count } = compare(before.styles, now.styles);
    const elements = Object.values(now.styles).reduce((n, s) => n + Object.keys(s).length, 0);
    const screens = Object.keys(now.screens);
    const changedScreens = screens.filter((s) => !before.screens[s]?.equals(now.screens[s]));
    for (const s of screens) if (before.modes[s] !== now.modes[s]) diffs.unshift(`${s} screen: ${before.modes[s]} -> ${now.modes[s]}`);
    if (diffs.length) {
      console.error(`Computed styles differ from ${BASE} (${diffs.length} of ${count} values):`);
      for (const d of diffs.slice(0, 40)) console.error(`  ${d}`);
      process.exitCode = 1;
    } else console.log(`Computed styles identical to ${BASE}: ${screens.length} screens, ${elements} elements, ${count} values.`);
    if (changedScreens.length) {
      const dir = mkdtempSync(join(tmpdir(), 'bmbp-screens-'));
      for (const s of changedScreens) {
        const name = s.replace('/', '-');
        writeFileSync(join(dir, `${name}-before.png`), before.screens[s]);
        writeFileSync(join(dir, `${name}-now.png`), now.screens[s]);
      }
      console.error(`Screenshots differ from ${BASE}: ${changedScreens.join(', ')} (before/now PNGs in ${dir})`);
      process.exitCode = 1;
    } else console.log(`Screenshots identical to ${BASE}: ${screens.length} screens, pixel for pixel.`);
  } else console.log(`Snapshot written to ${OUT}.`);
} finally {
  for (const stop of stops) stop();
  await browser.close();
  if (baseDir) rmSync(baseDir, { recursive: true, force: true });
}
