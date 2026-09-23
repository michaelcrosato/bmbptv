// Which declaration wins, for every element, pseudo-element and property, on every screen (tools/lib/ui-states.mjs),
// at every viewport the stylesheets distinguish (every @media breakpoint, pointer, reduced motion) and in every
// hover/focus/active combination. Compares the working tree's stylesheets with a base commit's, on the working tree's
// DOM: any element whose winning declaration changes in any of those situations is reported. It proves a CSS refactor
// (cascade layers, dropped selector prefixes, dropped !important) changed nothing, including hover and breakpoint
// styles the screenshots of tools/style-snapshot.mjs cannot see. Every element in the DOM is checked on every screen,
// shown or not.
// Usage: node tools/cascade-check.mjs [--base <ref>]       (default HEAD)
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cascadeKey, cmpKey, linkedStylesheets, mediaRegions, parsePage, prepareAlternative, splitList } from './lib/css-model.mjs';
import { ROOT, STATES, VIEWPORTS, buildSite, openState, pool, serveDir } from './lib/ui-states.mjs';

// Model of the stylesheets at a git ref (or the working tree when ref is null), with prepared selector alternatives.
export function loadModel(ref = null) {
  const read = (path) =>
    ref === null
      ? readFileSync(join(ROOT, path), 'utf8')
      : execFileSync('git', ['show', `${ref}:${path}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  const model = parsePage(linkedStylesheets(ROOT, read('index.html')), read);
  for (const r of model.rules) r.alts = splitList(r.selector).map(prepareAlternative);
  return model;
}

// In the page: which selectors are valid, which longhands each declaration sets (none = the browser drops it).
function probeDeclarations({ selectors, decls }) {
  const valid = selectors.map((s) => {
    const sheet = new CSSStyleSheet();
    try {
      sheet.replaceSync(`${s}{}`);
    } catch {
      return false;
    }
    return sheet.cssRules.length === 1;
  });
  const probe = document.createElement('div').style;
  const longhands = decls.map(([prop, value]) => {
    probe.cssText = '';
    probe.setProperty(prop, value);
    // [longhand, value]; the value is '' when it depends on var() (resolved only on an element).
    return [...probe].map((l) => [l, probe.getPropertyValue(l)]);
  });
  return { valid, longhands };
}

// In the page: every element (html, body and below) with a stable key, the elements each prepared selector matches,
// and inline style declarations.
function collectDom(matchStrings) {
  const els = [document.documentElement, document.body, ...document.body.querySelectorAll('*')];
  const index = new Map(els.map((el, i) => [el, i]));
  const keys = new Map();
  const key = (el) => {
    if (keys.has(el)) return keys.get(el);
    let k;
    if (el === document.documentElement) k = 'html';
    else if (el.id) k = `#${el.id}`;
    else {
      const parent = el.parentElement;
      const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '';
      k = `${key(parent)} > ${el.localName}${cls}:nth-child(${[...parent.children].indexOf(el) + 1})`;
    }
    keys.set(el, k);
    return k;
  };
  const matches = matchStrings.map((s) => {
    try {
      return [...document.querySelectorAll(s)].map((el) => index.get(el)).filter((i) => i !== undefined);
    } catch {
      return [];
    }
  });
  const inline = {};
  els.forEach((el, i) => {
    if (!el.style?.length) return;
    inline[i] = [...el.style].map((p) => [p, el.style.getPropertyValue(p), el.style.getPropertyPriority(p) === 'important']);
  });
  return { keys: els.map(key), matches, inline };
}

// Compares the winners of two models on one collected screen. `sides` = [{ model, matchIndex, longhands, valid }] for
// old and new; returns differences as { key, pseudo, prop, scenario, old, now }.
export function compareScreen(dom, sides, media, cache = new Map()) {
  const targets = new Map();
  sides.forEach((side, s) => {
    for (const r of side.model.rules) {
      if (!side.valid[r.order]) continue;
      r.alts.forEach((alt, a) => {
        for (const el of dom.matches[side.matchIndex[r.order][a]]) {
          const t = `${el}|${alt.pseudo}`;
          if (!targets.has(t)) targets.set(t, [[], [], []]);
          const entry = targets.get(t);
          entry[s].push([r, alt]);
          entry[2].push(s, r.order, a);
        }
      });
    }
  });
  const diffs = [];
  for (const [t, perSide] of targets) {
    const [el, pseudo] = t.split('|');
    const inline = pseudo === '' ? (dom.inline[el] ?? []) : [];
    // Elements with the same matching rules and inline style have the same winners: decide once.
    const targetSig = `${pseudo}|${perSide[2].join(',')}|${JSON.stringify(inline)}`;
    let found = cache.get(targetSig);
    if (!found) {
      found = compareTarget(perSide, inline, sides, media, cache);
      cache.set(targetSig, found);
    }
    for (const f of found) diffs.push({ key: dom.keys[el], pseudo, ...f });
  }
  return diffs;
}

// Candidates per longhand, per side; then the first scenario (if any) where each longhand's winner differs.
function compareTarget(perSide, inline, sides, media, cache) {
  const byProp = new Map();
  for (const s of [0, 1]) {
    const side = sides[s];
    for (const [r, alt] of perSide[s]) {
      const ruleLayer = r.layer === null ? null : side.model.layers.indexOf(r.layer);
      const altIndex = r.alts.indexOf(alt);
      for (const [declIndex, d] of r.decls.entries())
        for (const [prop, value] of side.longhands.get(`${d.prop}\u0000${d.value}`) ?? []) {
          if (!byProp.has(prop)) byProp.set(prop, [[], []]);
          byProp.get(prop)[s].push({
            // Same longhand value = same result, whichever rule supplies it.
            id: value ? `=${value}` : `${d.prop}:${d.value}`,
            decl: `${d.prop}:${d.value}`,
            important: d.important,
            // A planning tool may place one declaration in another layer than its rule (as if the rule were split).
            layer: d.layer === undefined ? ruleLayer : d.layer === null ? null : side.model.layers.indexOf(d.layer),
            spec: alt.spec,
            order: r.order,
            conds: alt.conds,
            media: r.media,
            where: `${r.file}: ${r.selector.length > 80 ? r.selector.slice(0, 77) + '...' : r.selector}`,
            ref: [r.order, altIndex, declIndex],
          });
        }
    }
    for (const [prop, value, important] of inline) {
      if (!byProp.has(prop)) byProp.set(prop, [[], []]);
      const id = value.includes('var(') ? `inline:${value}` : `=${value}`;
      byProp.get(prop)[s].push({ id, decl: `${prop}:${value}`, inline: true, important, conds: [], media: [], where: 'style attribute' });
    }
  }
  const out = [];
  for (const [prop, [a, b]] of byProp) {
    const sig = JSON.stringify([
      a.map((c) => [c.id, c.important, c.layer, c.spec, c.order, c.conds, c.media, c.inline]),
      b.map((c) => [c.id, c.important, c.layer, c.spec, c.order, c.conds, c.media, c.inline]),
    ]);
    let found = cache.get(sig);
    if (found === undefined) {
      found = firstDifference(a, b, sides, media);
      cache.set(sig, found);
    }
    if (found) out.push({ prop, ...found });
  }
  return out;
}

// Enumerates every combination of the conditions the candidates depend on (dynamic pseudo-classes freely, media
// queries only as the sample viewports allow) and returns the first where the winners differ, or null.
function firstDifference(a, b, sides, media) {
  const dyn = [...new Set([...a, ...b].flatMap((c) => c.conds))];
  const mq = [...new Set([...a, ...b].flatMap((c) => c.media))];
  if (dyn.length > 12) throw new Error(`too many conditions: ${dyn.join(', ')}`);
  const cols = mq.map((q) => media.index.get(q));
  const projections = [...new Map(media.regions.map((v) => [cols.map((c) => +v[c]).join(''), cols.map((c) => v[c])])).values()];
  const keyA = a.map((c) => cascadeKey(c, sides[0].model.layers.length));
  const keyB = b.map((c) => cascadeKey(c, sides[1].model.layers.length));
  const winner = (cands, keys, on, mOn) => {
    let best = -1;
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      if (!c.conds.every((k) => on.has(k)) || !c.media.every((q) => mOn.has(q))) continue;
      if (best < 0 || cmpKey(keys[i], keys[best]) > 0) best = i;
    }
    return best < 0 ? null : cands[best];
  };
  for (let bits = 0; bits < 1 << dyn.length; bits++) {
    const on = new Set(dyn.filter((_, i) => bits & (1 << i)));
    for (const proj of projections) {
      const mOn = new Set(mq.filter((_, i) => proj[i]));
      const wa = winner(a, keyA, on, mOn);
      const wb = winner(b, keyB, on, mOn);
      if ((wa?.id ?? null) !== (wb?.id ?? null))
        return {
          scenario: [...on, ...[...mOn].map((q) => `@media ${q}`)].join(' + ') || 'always',
          old: wa ? `${wa.decl}${wa.important ? ' !important' : ''} (${wa.where})` : '(no author value)',
          now: wb ? `${wb.decl}${wb.important ? ' !important' : ''} (${wb.where})` : '(no author value)',
          refs: [wa?.ref ?? null, wb?.ref ?? null],
        };
    }
  }
  return null;
}

// Boots every screen once per viewport and runs `fn(dom, name)` on each collected DOM. Returns [{name, dom}] when fn is
// omitted. `models` lists every model whose selectors must be matched.
export async function collectScreens(models, { states = Object.keys(STATES), viewports = Object.keys(VIEWPORTS) } = {}) {
  const matchStrings = [...new Set(models.flatMap((m) => m.rules.flatMap((r) => r.alts.map((a) => a.match))))];
  const matchId = new Map(matchStrings.map((s, i) => [s, i]));
  const site = await serveDir(buildSite(ROOT, join(ROOT, 'dist', 'cascade-site')));
  const browser = await chromium.launch();
  try {
    // Selector validity and longhand expansion, once.
    const page = await (await browser.newContext()).newPage();
    await page.goto(site.url);
    const declList = [...new Set(models.flatMap((m) => m.rules.flatMap((r) => r.decls.map((d) => `${d.prop}\u0000${d.value}`))))];
    const selectors = [...new Set(models.flatMap((m) => m.rules.map((r) => r.selector)))];
    const probed = await page.evaluate(probeDeclarations, { selectors, decls: declList.map((d) => d.split('\u0000')) });
    const validSel = new Map(selectors.map((s, i) => [s, probed.valid[i]]));
    const longhands = new Map(declList.map((d, i) => [d, probed.longhands[i]]));
    const sides = models.map((model) => ({
      model,
      longhands,
      valid: model.rules.map((r) => validSel.get(r.selector)),
      matchIndex: model.rules.map((r) => r.alts.map((a) => matchId.get(a.match))),
    }));
    const screens = [];
    for (const vp of viewports) {
      const context = await browser.newContext(VIEWPORTS[vp]);
      const got = await pool(states, 6, async (state) => {
        const p = await openState(context, site.url, state);
        const dom = await p.evaluate(collectDom, matchStrings);
        await p.close();
        return { name: `${vp}/${state}`, dom };
      });
      screens.push(...got);
      await context.close();
    }
    return { screens, sides };
  } finally {
    await browser.close();
    site.close();
  }
}

export function mediaIndex(models) {
  const queries = [...new Set(models.flatMap((m) => m.rules.flatMap((r) => r.media)))];
  return { index: new Map(queries.map((q, i) => [q, i])), regions: mediaRegions(queries) };
}

// Differences between two models over collected screens, merged across screens.
export function compareModels(screens, sides, media) {
  const merged = new Map();
  const cache = new Map();
  for (const { name, dom } of screens)
    for (const d of compareScreen(dom, sides, media, cache)) {
      const k = `${d.key}${d.pseudo ? '::' + d.pseudo : ''} ${d.prop}: ${d.old} -> ${d.now}`;
      if (!merged.has(k)) merged.set(k, { ...d, screens: [] });
      merged.get(k).screens.push(name);
    }
  return [...merged.values()];
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'HEAD';
  const oldModel = loadModel(base);
  const newModel = loadModel(null);
  const t0 = Date.now();
  const { screens, sides } = await collectScreens([oldModel, newModel]);
  const t1 = Date.now();
  const media = mediaIndex([oldModel, newModel]);
  const diffs = compareModels(screens, sides, media);
  const elements = screens.reduce((n, s) => n + s.dom.keys.length, 0);
  console.log(
    `${screens.length} screens, ${elements} elements, ${oldModel.rules.length} -> ${newModel.rules.length} rules, ` +
      `${media.regions.length} viewport classes; collected in ${((t1 - t0) / 1000).toFixed(1)} s, ` +
      `compared in ${((Date.now() - t1) / 1000).toFixed(1)} s.`,
  );
  if (diffs.length) {
    const groups = new Map();
    for (const d of diffs) {
      const k = `when ${d.scenario}\n      was ${d.old}\n      now ${d.now}`;
      if (!groups.has(k)) groups.set(k, { elements: new Set(), props: new Set(), screens: new Set() });
      const g = groups.get(k);
      g.elements.add(d.key + (d.pseudo ? '::' + d.pseudo : ''));
      g.props.add(d.prop);
      for (const s of d.screens) g.screens.add(s);
    }
    console.error(`Winning declarations differ from ${base}: ${diffs.length} element properties, ${groups.size} causes:`);
    for (const [k, g] of [...groups].slice(0, 40)) {
      const els = [...g.elements];
      console.error(
        `  ${els.slice(0, 3).join(', ')}${els.length > 3 ? ` (+${els.length - 3} more)` : ''}: ${[...g.props].slice(0, 6).join(', ')}` +
          `${g.props.size > 6 ? ` (+${g.props.size - 6})` : ''} on ${g.screens.size} screens\n      ${k}`,
      );
    }
    if (groups.size > 40) console.error(`  ... and ${groups.size - 40} more causes`);
    process.exitCode = 1;
  } else console.log(`Every winning declaration is identical to ${base}.`);
}
