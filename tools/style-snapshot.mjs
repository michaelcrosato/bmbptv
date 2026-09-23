// Proof that a change left every on-screen style alone. Builds the working tree and a base commit with Vite, boots
// both (seeded, manual clock) at a desktop and a phone size, visits every screen in tools/lib/ui-states.mjs (menus and
// each of their tabs, every dialog, the HUD in every kind of room, each room's rule card and guide, the end screens),
// and compares every computed property (all ~500, custom properties included) and the box of every rendered element,
// plus its ::before/::after/::marker/::placeholder/::backdrop, and a screenshot of each screen, pixel for pixel.
// Usage: npm run check:styles                                  -> working tree vs HEAD
//        npm run check:styles -- --base <ref>                  -> working tree vs any commit (after the Vite switch)
//        npm run check:styles -- --states pause,map --viewports phone   -> only some screens
//        node tools/style-snapshot.mjs --out file.json         -> only write the working tree's snapshot (hashes)
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, STATES, VIEWPORTS, buildSite, checkoutRef, openState, pool, serveDir } from './lib/ui-states.mjs';

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const OUT = flag('--out');
const BASE = OUT ? flag('--base') : (flag('--base') ?? 'HEAD');
const pick = (list, all) => (list ? list.split(',').filter((s) => all.includes(s) || fail(`unknown: ${s}`)) : all);
const fail = (msg) => {
  throw new Error(msg);
};
const states = pick(flag('--states'), Object.keys(STATES));
const viewports = pick(flag('--viewports'), Object.keys(VIEWPORTS));

// Runs in the page: records every rendered element (and each display:none element whose parent is rendered).
// Keeps the full values in the page and returns one hash per element; styleDetail() hands out the full values.
function capture() {
  const hash = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16);
  };
  const key = (el) => {
    if (el === document.documentElement) return 'html';
    if (el.id) return `#${el.id}`;
    const parent = el.parentElement;
    const index = [...parent.children].indexOf(el) + 1;
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '';
    return `${key(parent)} > ${el.localName}${cls}:nth-child(${index})`;
  };
  const props = (cs) => {
    const out = {};
    for (let i = 0; i < cs.length; i++) out[cs[i]] = cs.getPropertyValue(cs[i]);
    return out;
  };
  const data = {};
  const hashes = {};
  for (const el of [document.documentElement, document.body, ...document.body.querySelectorAll('*')]) {
    if (!el.checkVisibility() && !el.parentElement?.checkVisibility()) continue;
    let k = key(el);
    while (k in data) k += "'";
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const entry = { box: [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 100) / 100).join(' '), ...props(cs) };
    const pseudos = [];
    for (const p of ['::before', '::after']) {
      const ps = getComputedStyle(el, p);
      if (ps.content !== 'none' && ps.content !== 'normal') pseudos.push(p);
    }
    if (cs.display === 'list-item') pseudos.push('::marker');
    if (el.hasAttribute('placeholder')) pseudos.push('::placeholder');
    if (el.matches(':modal')) pseudos.push('::backdrop');
    for (const p of pseudos) for (const [name, value] of Object.entries(props(getComputedStyle(el, p)))) entry[p + name] = value;
    data[k] = entry;
    hashes[k] = hash(Object.entries(entry).join('\n'));
  }
  window.__styleData = data;
  const open = [...document.querySelectorAll('.overlay,[role=dialog]')].filter(
    (e) => !e.hidden && !e.classList.contains('hidden') && getComputedStyle(e).display !== 'none',
  );
  return { hashes, mode: `${document.body.dataset.mode}${open.map((e) => ' #' + e.id).join('')}` };
}

async function snapState(context, url, state) {
  const page = await openState(context, url, state);
  const { hashes, mode } = await page.evaluate(capture);
  return { page, hashes, mode, screen: await page.screenshot() };
}

const short = (v) => (v === undefined ? '(none)' : v.length > 90 ? `${v.slice(0, 60)}...(${v.length} chars)` : v || '""');

// Builds the working tree (and the base commit), serves both builds, then visits the screens in pairs.
const browser = await chromium.launch();
const closers = [];
try {
  const nowDir = buildSite(ROOT, join(ROOT, 'dist', 'style-now'));
  const now = await serveDir(nowDir);
  closers.push(now.close);
  let base = null;
  if (BASE) {
    const { sha, dir } = checkoutRef(BASE);
    base = await serveDir(buildSite(dir, join(dir, 'dist', 'site')));
    base.sha = sha;
    closers.push(base.close);
  }
  const jobs = viewports.flatMap((vp) => states.map((state) => ({ vp, state, name: `${vp}/${state}` })));
  const contexts = {};
  for (const vp of viewports) {
    contexts[vp] = { now: await browser.newContext(VIEWPORTS[vp]), base: base && (await browser.newContext(VIEWPORTS[vp])) };
  }
  const diffs = [];
  const changedScreens = [];
  const screenDir = join(ROOT, 'dist', 'style-diff');
  let elements = 0;
  let values = 0;
  const written = {};
  await pool(jobs, 6, async ({ vp, state, name }) => {
    const a = await snapState(contexts[vp].now, now.url, state);
    elements += Object.keys(a.hashes).length;
    if (OUT) written[name] = { mode: a.mode, hashes: a.hashes };
    if (base) {
      const b = await snapState(contexts[vp].base, base.url, state);
      if (a.mode !== b.mode) diffs.push(`${name} screen: ${b.mode} -> ${a.mode}`);
      const keys = [...new Set([...Object.keys(a.hashes), ...Object.keys(b.hashes)])];
      const changed = keys.filter((k) => a.hashes[k] !== b.hashes[k]);
      for (const k of changed.filter((k) => !a.hashes[k] || !b.hashes[k]))
        diffs.push(`${name} ${k}: ${a.hashes[k] ? 'new element' : 'missing now'}`);
      const both = changed.filter((k) => a.hashes[k] && b.hashes[k]);
      if (both.length) {
        const detail = (page) => page.evaluate((ks) => ks.map((k) => window.__styleData[k]), both);
        const [da, db] = await Promise.all([detail(a.page), detail(b.page)]);
        both.forEach((k, i) => {
          for (const p of new Set([...Object.keys(da[i]), ...Object.keys(db[i])]))
            if (da[i][p] !== db[i][p]) diffs.push(`${name} ${k} ${p}: ${short(db[i][p])} -> ${short(da[i][p])}`);
        });
      }
      // WHY: not `values += await ...`: that reads `values` before the await and loses the other jobs' counts.
      const count = await a.page.evaluate(() => Object.values(window.__styleData).reduce((n, e) => n + Object.keys(e).length, 0));
      values += count;
      if (!a.screen.equals(b.screen)) {
        changedScreens.push(name);
        mkdirSync(screenDir, { recursive: true });
        writeFileSync(join(screenDir, `${vp}-${state}-before.png`), b.screen);
        writeFileSync(join(screenDir, `${vp}-${state}-now.png`), a.screen);
      }
      await b.page.close();
    }
    await a.page.close();
  });
  console.log(`${jobs.length} screens (${states.length} states x ${viewports.join('+')}), ${elements} rendered elements.`);
  if (OUT) {
    writeFileSync(OUT, `${JSON.stringify(written, null, 1)}\n`);
    console.log(`Snapshot written to ${OUT}.`);
  }
  if (base) {
    const label = `${BASE} (${base.sha})`;
    if (diffs.length) {
      console.error(`Computed styles differ from ${label} (${diffs.length} values):`);
      for (const d of diffs.sort().slice(0, 80)) console.error(`  ${d}`);
      if (diffs.length > 80) console.error(`  ... and ${diffs.length - 80} more`);
      process.exitCode = 1;
    } else console.log(`Computed styles identical to ${label}: ${values} values.`);
    if (changedScreens.length) {
      console.error(`Screenshots differ from ${label}: ${changedScreens.sort().join(', ')} (before/now PNGs in ${screenDir})`);
      process.exitCode = 1;
    } else console.log(`Screenshots identical to ${label}, pixel for pixel.`);
  }
} finally {
  for (const close of closers) close();
  await browser.close();
}
