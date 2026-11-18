#!/usr/bin/env node
// `npm run hub:check`: the AI Hub Session Protocol's own test, as 52in1 runs it when a game joins the library
// (scripts/hub-check.mjs there), against the package's page, in 52in1's own harness (tools/hub-file.mjs finds it; its
// bridge.js and round.js are vendored in tools/hub/):
// - the pasted session client is a released one, unmodified;
// - every online mode the page's hub:multiplayer names, on a poor network (150 ± 50 ms, 5% loss), at 1, 2, 3 and 4
//   players (each within the mode's own range); once more with the host leaving; a shared world once more at 2
//   hosted by a copy with no player of its own; the harness itself checks time-up, results and the end;
// - on its own, outside a session, the page draws with no errors, the client inactive and Math.random left alone.
// Dialogs, new windows and sockets in a session frame are caught, as the hub catches them.
//   npm run hub:check [-- --mode parallel] [--players 2] [--no-build]
// It serves on HUB_CHECK_PORT (27184 when unset), so agents working side by side can each run it.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {extname, join} from 'node:path';
import {root} from './files.mjs';
import {hubFile} from './hub-file.mjs';
import {isOnline, modesOf, SELF_REPORTED} from './hub/round.js';

const PORT = Number(process.env.HUB_CHECK_PORT) || 27184, PAGE_MS = 300_000;
const RELEASED = {'1.4.0': '529eac78c54cfff0e60d375a9c63f66d1a594327ddcc262a2bdf9b1f2fb6582a'};
const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : null; };
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json'};

if (!args.includes('--no-build')) execFileSync(process.execPath, ['tools/package.mjs', '--no-covers'], {cwd: root, stdio: 'inherit'});
const games = join(root, 'dist/52in1/games');
const file = existsSync(games) ? readdirSync(games).find(f => f.endsWith('.html')) : null;
if (!file) { console.log('hub:check: no package page in dist/52in1/games (npm run package)'); process.exit(1); }
const html = readFileSync(join(games, file), 'utf8');
const game = `/games/${encodeURIComponent(file)}`;

// The hub:* tags of the page's head, as 52in1 reads them.
function head(text) {
  const tags = {}, moments = [];
  for (const m of text.slice(0, 512 * 1024).matchAll(/<meta name="hub:([\w-]+)" content="([^"]*)"/g)) {
    const value = m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    if (m[1] === 'moment') moments.push(value); else tags[m[1]] ??= value;
  }
  return {multiplayer: tags.multiplayer, sessionMode: tags['session-mode'], session: tags.session, moments,
    tags: (tags.tags ?? '').split(',').map(t => t.trim()).filter(Boolean)};
}

function clientCheck() {
  const banner = '/*! aihub-session ', end = "})(typeof window !== 'undefined' ? window : globalThis);";
  const starts = [...html.matchAll(/\/\*! aihub-session /g)];
  const name = 'the session client is pasted unmodified';
  if (starts.length !== 1) return {name, pass: false, detail: `${starts.length} copies of the client`};
  const s = starts[0].index, e = html.indexOf(end, s) + end.length;
  const version = html.slice(s + banner.length).match(/^\d+\.\d+\.\d+/)?.[0];
  const hash = createHash('sha256').update(html.slice(s, e).replace(/\r\n/g, '\n')).digest('hex');
  return {name, pass: !!version && RELEASED[version] === hash, detail: version ?? 'no version'};
}

// The hub's watch (scripts/hub-check.mjs): in a session frame, dialogs, windows and sockets are noted, not opened.
function watch() {
  if (!/[?&]aihub=/.test(location.search)) return;
  const seen = (window.__hubViolations = []);
  for (const name of ['alert', 'confirm', 'prompt', 'open']) {
    window[name] = () => { seen.push(`${name}() called`); return name === 'confirm' ? false : null; };
  }
  for (const name of ['WebSocket', 'RTCPeerConnection', 'EventSource']) {
    const Original = window[name];
    if (!Original) continue;
    window[name] = function (...a) { seen.push(`${name} opened in a session (${String(a[0]).slice(0, 80)})`); return new Original(...a); };
  }
  addEventListener('error', e => seen.push(`error: ${e.message}`));
  addEventListener('unhandledrejection', e => seen.push(`unhandled rejection: ${e.reason?.message || e.reason}`));
}

async function serve() {
  const harness = await hubFile('harness.html');
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const local = path === '/harness.html' ? harness : path.startsWith('/games/') ? join(games, path.slice(7)) :
      join(root, 'tools/hub', path.replace(/^\/+/, ''));
    if ((local !== harness && !local.startsWith(root)) || !existsSync(local)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {'content-type': TYPES[extname(local)] ?? 'application/octet-stream', 'cache-control': 'no-store'});
    res.end(readFileSync(local));
  });
  return new Promise(ok => server.listen(PORT, '127.0.0.1', () => ok(server)));
}

function planFor(modes) {
  const asked = option('players'), only = option('mode'), plan = [];
  let served = false;
  for (const m of modes.filter(m => !only || m.where === only || m.key === only)) {
    const counts = (asked ?? '1,2,3,4').split(',').map(Number).filter(n => n >= m.seats[0] && n <= m.seats[1]);
    for (const n of counts) plan.push({mode: m, n, scenario: 'standard'});
    const leaving = Math.max(2, Math.min(3, Math.max(...counts, 0)));
    if (leaving <= m.seats[1]) plan.push({mode: m, n: leaving, scenario: 'host-leave'});
    if (!served && !SELF_REPORTED.includes(m.where) && m.seats[0] <= 2 && m.seats[1] >= 2) {
      plan.push({mode: m, n: 2, scenario: 'server'});
      served = true;
    }
  }
  return plan;
}

async function run(browser, {mode, n, scenario}) {
  const context = await browser.newContext({viewport: {width: 1280, height: 860}});
  await context.addInitScript(watch);
  const page = await context.newPage(), pageErrors = [], warnings = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('console', m => m.text().startsWith('[AIHub]') && warnings.push(m.text()));
  const query = {game, players: n, latency: 150, jitter: 50, loss: 5, auto: 1, scenario, play: 8000, mode: mode.where,
    ...(mode.play ? {how: mode.play} : {})};
  await page.goto(`http://127.0.0.1:${PORT}/harness.html?${new URLSearchParams(query)}`);
  const finished = await page.waitForSelector('body[data-complete="true"]', {timeout: PAGE_MS}).then(() => true, () => false);
  const report = (await page.evaluate(() => window.__hubCheck).catch(() => null)) || {pass: false, checks: []};
  if (!finished) report.checks.push({name: `the harness finished within ${PAGE_MS / 1000} s`, pass: false});
  report.checks.push({name: 'no client warnings', pass: !warnings.length, detail: [...new Set(warnings)].slice(0, 4).join('; ')},
    {name: 'harness page has no errors', pass: !pageErrors.length, detail: pageErrors.join('; ')});
  await context.close();
  return {pass: finished && report.pass && report.checks.every(c => c.pass), checks: report.checks};
}

// Outside a session: it opens, Enter and Space are pressed, it draws with no errors, the client idle.
async function alone(browser) {
  const context = await browser.newContext({viewport: {width: 1280, height: 800}});
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://127.0.0.1:${PORT}${game}`);
  await page.waitForTimeout(2500);
  for (const key of ['Enter', 'Space', 'Enter', 'Space']) { await page.keyboard.press(key); await page.waitForTimeout(500); }
  await page.waitForTimeout(1500);
  const hub = await page.evaluate(() => (window.AIHub ? {active: window.AIHub.active, seeded: window.AIHub.seeded} : null));
  await context.close();
  const checks = [{name: 'on its own: the client is there and inactive', pass: hub?.active === false, detail: JSON.stringify(hub)},
    {name: 'on its own: Math.random is left alone', pass: !!hub && hub.seeded !== true},
    {name: 'on its own: no errors', pass: !errors.length, detail: errors.slice(0, 3).join('; ')}];
  return {pass: checks.every(c => c.pass), checks};
}

const modes = modesOf(head(html)).filter(isOnline);
const plan = planFor(modes);
const server = await serve();
const {chromium} = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const results = [];
const show = (label, r) => {
  results.push(r.pass);
  console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${label}`);
  for (const c of r.checks) if (!c.pass) console.log(`        ✗ ${c.name}${c.detail ? ` — ${c.detail}` : ''}`);
};
try {
  const client = clientCheck();
  show('session client', {pass: client.pass, checks: [client]});
  if (!plan.length) show('online modes', {pass: false, checks: [{name: 'hub:multiplayer or hub:session-mode names an online mode', pass: false}]});
  for (const step of plan) show(`${step.mode.key}  ${step.n} players  ${step.scenario}`, await run(browser, step));
  if (!option('mode')) show('on its own', await alone(browser));
} finally {
  await browser.close();
  server.close();
}
const passed = results.filter(Boolean).length;
console.log(`hub:check: ${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
