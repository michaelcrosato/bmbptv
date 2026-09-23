// Every screen the style tools visit: menus, dialogs and their tabs, the HUD in every kind of room, the room rule
// cards, the end screens. Shared by tools/style-snapshot.mjs (computed styles, screenshots) and
// tools/cascade-check.mjs (which rule wins for every element and property). Also builds a site from any commit and
// serves it to the browser without a port (siteFor).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TYPES, inside } from '../../scripts/dev-endpoints.mjs';
import { installReplayEnv } from '../../tests/replay/env.js';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));

export const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  // Short and wide (max-height breakpoints, the side arena layout) and a large touch screen (touch mode at desktop widths).
  landscape: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true },
};

const THEMED = ['geometry', 'gauntlet', 'tilt', 'robotron', 'halo', 'powder', 'haunted', 'paint', 'drift', 'train'];
const DEV_TABS = [
  ...['quick', 'diagnostics', 'player', 'weapons', 'enemies', 'rooms'],
  ...['gauntlet', 'tilt', 'robotron', 'halo', 'boss', 'effects', 'presets'],
];
const RECORD_TABS = ['stats', 'prizes', 'achievements', 'leaderboard', 'account'];

// Each state starts from a fresh boot (seed 7, manual clock). The source runs in the page with B = window.__bmbp and
// $ = document.getElementById. Keep them to test-hook calls and clicks a player could make.
const title = "$('showEnter').click();";
const pause = "B.startRoom('motor'); B.call('pauseGame');";
const openDetails = (overlay) => `document.querySelectorAll('#${overlay} details').forEach((d) => (d.open = true));`;
const setting = (key, value) => `B.set('${key}', ${value}); B.call('syncSettings');`;
export const STATES = {
  splash: '',
  title,
  featured: `${title} $('menuFeaturedTitle').click();`,
  perk: `${title} $('startBtn').click();`,
  coop: `${title} $('coopOpen').click();`,
  ...Object.fromEntries(
    RECORD_TABS.map((t) => [
      `records-${t}`,
      `${title} $('titleRecords').click(); document.querySelector('[data-record-tab=${t}]').click();`,
    ]),
  ),
  settings: `${title} $('menuSettingsTitle').click();`,
  'settings-display': `${title} $('menuSettingsTitle').click(); $('menuDisplayPanelTab').click();`,
  'settings-controls': `${title} $('menuSettingsTitle').click(); $('menuControlPanelTab').click();`,
  'help-title': `${title} $('howBtn').click();`,
  'map-title': `${title} $('titleMap').click();`,
  ...Object.fromEntries(THEMED.map((id) => [`guide-${id}`, `${title} B.call('menuThemeGuide', '${id}');`])),
  'play-money': "B.startRoom('money');",
  'play-motor': "B.startRoom('motor');",
  'play-house': "B.startRoom('house');",
  'play-secret': "B.startRoom('fanclub');",
  ...Object.fromEntries(THEMED.map((id) => [`play-${id}`, `B.startRoom('${id}');`])),
  ...Object.fromEntries(THEMED.map((id) => [`countdown-${id}`, `B.startRoom('${id}', { skipIntro: false });`])),
  'class-choice': "B.startRoom('gauntlet', { hero: null });",
  pause,
  'pause-tilt': "B.startRoom('tilt'); B.call('pauseGame');",
  'guide-from-pause': "B.startRoom('tilt'); B.call('pauseGame'); B.call('menuThemeGuide', 'tilt');",
  help: `${pause} $('pauseHowBtn').click();`,
  'help-rules': `${pause} $('pauseHowBtn').click(); $('menuHowRulesTab').click();`,
  'help-rooms': `${pause} $('pauseHowBtn').click(); $('menuHowRoomsTab').click();`,
  map: "B.startRoom('motor'); B.call('openMap');",
  confirm: `${pause} $('menuPauseHome').click();`,
  ...Object.fromEntries(
    DEV_TABS.map((t) => [`dev-${t}`, `B.startRoom('motor'); B.call('devOpen'); B.call('devSelectTab', '${t}');`]),
  ),
  'room-editor': `${title} $('roomEditorTitle').click();`,
  'room-editor-test': `${title} $('roomEditorTitle').click(); B.call('roomEditorPlay');`,
  'end-lost': "B.startRoom('motor'); B.call('endRun', false);",
  'end-won': "B.startRoom('house'); B.call('endRun', true);",
  // Variants of the same screens: settings, open <details>, the entrance cut-scene, dev runs, editor tabs.
  'play-entrance': `${title} $('startBtn').click(); $('perkA').click();`,
  'play-hud-hidden': `B.startRoom('motor'); ${setting('showHud', false)}`,
  'play-no-crt': `B.startRoom('motor'); ${setting('crt', false)}`,
  'play-bonuses-open': "B.startRoom('motor'); $('hudBonuses').open = true;",
  'pause-geometry': "B.startRoom('geometry'); B.call('pauseGame');",
  'pause-details-open': `${pause} ${openDetails('pauseOverlay')}`,
  'help-rooms-details-open': `${pause} $('pauseHowBtn').click(); $('menuHowRoomsTab').click(); ${openDetails('howOverlay')}`,
  'guide-halo-details-open': `${title} B.call('menuThemeGuide', 'halo'); ${openDetails('haloGuide')}`,
  'coop-details-open': `${title} $('coopOpen').click(); ${openDetails('coopOverlay')}`,
  'end-details-open': `B.startRoom('motor'); B.call('endRun', false); ${openDetails('endOverlay')}`,
  'map-house': "B.startRoom('motor'); B.call('openMap'); B.call('selectMapRoom', 'house');",
  'dev-run': "B.call('devStart', 'motor');",
  'dev-inspect': "B.call('devStart', 'motor'); B.call('devInspect');",
  'dev-inspect-bonuses-open': "B.call('devStart', 'motor'); B.call('devInspect'); $('hudBonuses').open = true;",
  ...Object.fromEntries(
    ['layout', 'spawning', 'share'].map((t) => [
      `room-editor-${t}`,
      `${title} $('roomEditorTitle').click(); B.call('roomEditorSetTab', '${t}');`,
    ]),
  ),
};

// Opens one state in a page of its own browser context (at viewport `vp`) and freezes it: 30 frames, fonts loaded, CSS
// animations stopped. Close it with closeState(page).
// WHY: one context per state: pages of a context share storage, and a state that saves a setting (HUD off) or a record
// would leak into states running beside it.
export async function openState(browser, vp, site, state) {
  const context = await browser.newContext(VIEWPORTS[vp]);
  await site.attach(context);
  const baseURL = site.url;
  const page = await context.newPage();
  page.stateContext = context;
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(installReplayEnv, { seed: 7 });
  const pending = new Set();
  const failed = [];
  page.on('request', (r) => pending.add(r.url()));
  page.on('requestfinished', (r) => pending.delete(r.url()));
  page.on('requestfailed', (r) => failed.push(`${r.url()} ${r.failure()?.errorText}`));
  await page.goto(baseURL);
  // WHY: polled from here, not with page.waitForFunction: that polls with the page's requestAnimationFrame and timers,
  // which the replay environment replaces with a manual clock, so a first miss is never checked again.
  const booted = () => page.evaluate(() => !!(window.__bmbp && window.__env));
  for (let t = Date.now(); !(await booted());) {
    if (Date.now() - t > 60_000)
      throw new Error(
        `${baseURL} ${vp}/${state}: the game did not boot in 60 s; pending: ${[...pending].join(' ')}; ` +
          `failed: ${failed.join(' ')}; page errors: ${errors.join('; ')}`,
      );
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  await page.evaluate((src) => {
    const B = window.__bmbp;
    const $ = (id) => document.getElementById(id);
    (0, eval)(`(B, $) => { ${src} }`)(B, $);
  }, STATES[state]);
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
  // WHY: smooth scrolling (the map scrolls its detail panel into view on phones) runs on the real clock: wait until no
  // scroll position moves any more.
  const scrolls = () =>
    page.evaluate(() =>
      [document.scrollingElement, ...document.querySelectorAll('*')]
        .filter((el) => el.scrollTop || el.scrollLeft)
        .map((el) => `${el.scrollTop},${el.scrollLeft}`)
        .join(' '),
    );
  for (let last = null, i = 0; i < 40; i++) {
    const now = await scrolls();
    if (now === last) break;
    last = now;
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  if (errors.length) throw new Error(`${state}: page errors: ${errors.join('; ')}`);
  return page;
}
export const closeState = (page) => page.stateContext.close();

// A built site served to the browser by request interception at http://<name>.bmbp.test/: no port, no sockets.
// WHY: hundreds of fresh browser contexts against a real local server exhaust Windows socket buffers
// (net::ERR_NO_BUFFER_SPACE), and a port could collide with a test server or another checkout.
export function siteFor(dir, name) {
  const url = `http://${name}.bmbp.test/`;
  const files = new Map();
  const handler = async (route) => {
    const file = inside(dir, new URL(route.request().url()).pathname);
    if (file && !files.has(file)) files.set(file, await readFile(file).catch(() => null));
    const body = file && files.get(file);
    if (!body) return route.fulfill({ status: 404, body: 'Not found' });
    return route.fulfill({ status: 200, body, contentType: TYPES[extname(file)] ?? 'application/octet-stream' });
  };
  return { url, attach: (context) => context.route(`${url}**`, handler) };
}

// Builds the page in `srcDir` (a checkout with its own vite.config.js) into `outDir` with Vite, in a child process so
// the checkout's relative paths resolve against it. The checkout must sit inside this repository so that `vite`
// resolves from the repository's node_modules.
export function buildSite(srcDir, outDir) {
  const r = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "const { build } = await import('vite'); await build({ mode: 'test', logLevel: 'warn' });",
    ],
    { cwd: srcDir, env: { ...process.env, BMBP_OUT_DIR: outDir }, stdio: ['ignore', 'inherit', 'inherit'] },
  );
  if (r.status !== 0) throw new Error(`vite build failed in ${srcDir}`);
  return outDir;
}

// Extracts a commit into dist/checkouts/<sha> (reused if it exists) and returns { sha, dir }.
export function checkoutRef(ref) {
  const sha = execFileSync('git', ['rev-parse', '--short=12', `${ref}^{commit}`], {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim();
  const dir = join(ROOT, 'dist', 'checkouts', sha);
  if (!existsSync(join(dir, 'index.html'))) {
    mkdirSync(dir, { recursive: true });
    const tar = execFileSync('git', ['archive', '--format=tar', sha], { cwd: ROOT, maxBuffer: 1 << 30 });
    const x = spawnSync('tar', ['-xf', '-'], { cwd: dir, input: tar });
    if (x.status !== 0) throw new Error(`tar failed: ${x.stderr}`);
  }
  return { sha, dir };
}

// Runs `fn(item)` for every item with at most `limit` running at once; resolves to the results in order.
export async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}
