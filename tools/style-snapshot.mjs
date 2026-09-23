// Proof that a change left every on-screen style alone. Builds the working tree and a base commit with Vite, boots
// both (seeded, manual clock) at desktop, phone, landscape-phone and tablet sizes, visits every screen in
// tools/lib/ui-states.mjs (menus and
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
import { ROOT, STATES, VIEWPORTS, buildSite, checkoutRef, closeState, openState, pool, siteFor } from './lib/ui-states.mjs';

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
  // The whole DOM, shown or hidden: one line per element (attributes sorted) or text node, indented by depth. A change
  // to how the page is built (markup moved from scripts to index.html) must leave it identical. An empty class
  // attribute counts as none (no stylesheet or script tells them apart).
  const lines = [];
  const walk = (node, depth) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) lines.push(`${' '.repeat(depth)}"${child.data}"`);
      else if (child.nodeType === Node.ELEMENT_NODE && child.localName !== 'template') {
        const attrs = [...child.attributes].filter((a) => a.name !== 'class' || a.value).map((a) => `${a.name}="${a.value}"`).sort();
        lines.push(`${' '.repeat(depth)}<${child.localName}${attrs.length ? ' ' + attrs.join(' ') : ''}>`);
        walk(child, depth + 1);
      }
    }
  };
  walk(document.body, 0);
  window.__domLines = lines;
  return { hashes, mode: `${document.body.dataset.mode}${open.map((e) => ' #' + e.id).join('')}`, dom: hash(lines.join('\n')) };
}

async function snapState(browser, vp, site, state) {
  const page = await openState(browser, vp, site, state);
  const { hashes, mode, dom } = await page.evaluate(capture);
  // WHY: caret hidden: a focused text field's caret blinks on the real clock.
  return { page, hashes, mode, dom, screen: await page.screenshot({ caret: 'hide' }) };
}

// First differing lines of two DOM dumps (after skipping the common start and end).
function domDiff(a, b) {
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let ea = a.length - 1;
  let eb = b.length - 1;
  while (ea >= s && eb >= s && a[ea] === b[eb]) ea--, eb--;
  const cut = (l) => (l.length > 160 ? l.slice(0, 157) + '...' : l);
  return [
    `line ${s + 1}: ${eb - s + 1} lines before, ${ea - s + 1} lines now`,
    ...b.slice(s, Math.min(eb + 1, s + 4)).map((l) => `    - ${cut(l)}`),
    ...a.slice(s, Math.min(ea + 1, s + 4)).map((l) => `    + ${cut(l)}`),
  ];
}

const short = (v) => (v === undefined ? '(none)' : v.length > 90 ? `${v.slice(0, 60)}...(${v.length} chars)` : v || '""');

// Builds the working tree (and the base commit), serves both builds, then visits the screens in pairs.
const browser = await chromium.launch();
try {
  const now = siteFor(buildSite(ROOT, join(ROOT, 'dist', 'style-now')), 'now');
  let base = null;
  if (BASE) {
    const { sha, dir } = checkoutRef(BASE);
    base = { ...siteFor(buildSite(dir, join(dir, 'dist', 'site')), 'base'), sha };
  }
  const jobs = viewports.flatMap((vp) => states.map((state) => ({ vp, state, name: `${vp}/${state}` })));
  const diffs = [];
  const domDiffs = [];
  const changedScreens = [];
  const screenDir = join(ROOT, 'dist', 'style-diff');
  let elements = 0;
  let values = 0;
  const written = {};
  await pool(jobs, 6, async ({ vp, state, name }) => {
    const a = await snapState(browser, vp, now, state);
    elements += Object.keys(a.hashes).length;
    if (OUT) written[name] = { mode: a.mode, hashes: a.hashes };
    if (base) {
      const b = await snapState(browser, vp, base, state);
      if (a.mode !== b.mode) diffs.push(`${name} screen: ${b.mode} -> ${a.mode}`);
      if (a.dom !== b.dom) {
        const [la, lb] = await Promise.all([a.page, b.page].map((p) => p.evaluate(() => window.__domLines)));
        domDiffs.push(`${name} DOM ${domDiff(la, lb).join('\n')}`);
      }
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
      await closeState(b.page);
    }
    await closeState(a.page);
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
    if (domDiffs.length) {
      console.error(`DOM differs from ${label} on ${domDiffs.length} screens (first ${Math.min(6, domDiffs.length)}):`);
      for (const d of domDiffs.sort().slice(0, 6)) console.error(`  ${d}`);
      process.exitCode = 1;
    } else console.log(`DOM identical to ${label} on every screen (every element, attribute and text).`);
  }
} finally {
  await browser.close();
}
