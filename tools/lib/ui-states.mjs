// Every screen the style tools visit: menus, dialogs and their tabs, the HUD in every kind of room, the room rule
// cards, the end screens. Shared by tools/style-snapshot.mjs (computed styles, screenshots) and
// tools/cascade-check.mjs (which rule wins for every element and property). Also builds a site from any commit and
// serves a directory on a free port, so the tools never collide with a test server or another checkout.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inside, sendFile } from '../../scripts/dev-endpoints.mjs';
import { installReplayEnv } from '../../tests/replay/env.js';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));

export const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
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
export const STATES = {
  splash: '',
  title,
  featured: `${title} $('menuFeaturedTitle').click();`,
  perk: `${title} $('startBtn').click();`,
  coop: `${title} $('coopOpen').click();`,
  ...Object.fromEntries(
    RECORD_TABS.map((t) => [`records-${t}`, `${title} $('titleRecords').click(); document.querySelector('[data-record-tab=${t}]').click();`]),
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
  ...Object.fromEntries(THEMED.map((id) => [`rules-${id}`, `B.startRoom('${id}', { skipBriefing: false });`])),
  'class-choice': "B.startRoom('gauntlet', { hero: null });",
  pause,
  'pause-tilt': "B.startRoom('tilt'); B.call('pauseGame');",
  'guide-from-pause': "B.startRoom('tilt'); B.call('pauseGame'); B.call('menuThemeGuide', 'tilt');",
  help: `${pause} $('pauseHowBtn').click();`,
  'help-rules': `${pause} $('pauseHowBtn').click(); $('menuHowRulesTab').click();`,
  'help-rooms': `${pause} $('pauseHowBtn').click(); $('menuHowRoomsTab').click();`,
  map: "B.startRoom('motor'); B.call('openMap');",
  confirm: `${pause} $('menuPauseHome').click();`,
  ...Object.fromEntries(DEV_TABS.map((t) => [`dev-${t}`, `B.startRoom('motor'); B.call('devOpen'); B.call('devSelectTab', '${t}');`])),
  'room-editor': `${title} $('roomEditorTitle').click();`,
  'room-editor-test': `${title} $('roomEditorTitle').click(); B.call('roomEditorPlay');`,
  'end-lost': "B.startRoom('motor'); B.call('endRun', false);",
  'end-won': "B.startRoom('house'); B.call('endRun', true);",
};

// Opens one state in a fresh page of `context` and freezes it: 30 frames, fonts loaded, CSS animations stopped.
export async function openState(context, baseURL, state) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(installReplayEnv, { seed: 7 });
  await page.goto(baseURL);
  await page.waitForFunction(() => window.__bmbp && window.__env);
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
  if (errors.length) throw new Error(`${state}: page errors: ${errors.join('; ')}`);
  return page;
}

// Serves a built site on a free port (port 0: the OS picks one, so nothing else on the machine can collide).
export async function serveDir(dir) {
  const server = createServer(async (req, res) => {
    const file = inside(dir, new URL(req.url, 'http://x').pathname);
    if (!file || !(await sendFile(res, file))) res.writeHead(404).end('Not found');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

// Builds the page in `srcDir` (a checkout with its own vite.config.js) into `outDir` with Vite, in a child process so
// the checkout's relative paths resolve against it. The checkout must sit inside this repository so that `vite`
// resolves from the repository's node_modules.
export function buildSite(srcDir, outDir) {
  const r = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', "const { build } = await import('vite'); await build({ mode: 'test', logLevel: 'warn' });"],
    { cwd: srcDir, env: { ...process.env, BMBP_OUT_DIR: outDir }, stdio: ['ignore', 'inherit', 'inherit'] },
  );
  if (r.status !== 0) throw new Error(`vite build failed in ${srcDir}`);
  return outDir;
}

// Extracts a commit into dist/checkouts/<sha> (reused if it exists) and returns { sha, dir }.
export function checkoutRef(ref) {
  const sha = execFileSync('git', ['rev-parse', '--short=12', `${ref}^{commit}`], { cwd: ROOT, encoding: 'utf8' }).trim();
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
