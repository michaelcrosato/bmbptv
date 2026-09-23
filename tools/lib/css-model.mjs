// A model of the page's author stylesheets, precise enough to decide "which declaration wins" the way the browser does:
// source positions (so tools can rewrite the text), cascade layers, @media conditions, !important, specificity and
// order of appearance. tools/cascade-check.mjs pairs it with the real DOM of every screen.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The stylesheets in cascade order, as index.html links them.
export function linkedStylesheets(root, html = readFileSync(join(root, 'index.html'), 'utf8')) {
  return [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
}

// Skips a comment or string starting at i; returns the index after it (or i if there is none).
function skipAtom(text, i) {
  if (text[i] === '/' && text[i + 1] === '*') {
    const end = text.indexOf('*/', i + 2);
    return end < 0 ? text.length : end + 2;
  }
  if (text[i] === '"' || text[i] === "'") {
    const q = text[i];
    let j = i + 1;
    while (j < text.length && text[j] !== q) j += text[j] === '\\' ? 2 : 1;
    return j + 1;
  }
  return i;
}

// Index of the first of `chars` at depth 0 (outside comments, strings, (), []) from i, or -1.
function findTop(text, i, chars, end = text.length) {
  let depth = 0;
  while (i < end) {
    const j = skipAtom(text, i);
    if (j !== i) {
      i = j;
      continue;
    }
    const c = text[i];
    if (depth === 0 && chars.includes(c)) return i;
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    i++;
  }
  return -1;
}

// Index of the '}' closing the block whose '{' is at `open`.
function blockEnd(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; ) {
    const j = skipAtom(text, i);
    if (j !== i) {
      i = j;
      continue;
    }
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return i;
    i++;
  }
  throw new Error(`unclosed block at ${open}`);
}

const stripComments = (s) => {
  let out = '';
  for (let i = 0; i < s.length; ) {
    const j = skipAtom(s, i);
    if (j !== i && s[i] === '/') i = j;
    else if (j !== i) (out += s.slice(i, j)), (i = j);
    else out += s[i++];
  }
  return out;
};
export const squash = (s) => stripComments(s).replace(/\s+/g, ' ').trim();

// Declarations of a block body: [{ prop, value, important, start, end }] with absolute text positions.
function parseDecls(text, start, end, file) {
  const decls = [];
  let i = start;
  while (i < end) {
    let semi = findTop(text, i, ';', end);
    if (semi < 0) semi = end;
    const raw = text.slice(i, semi);
    if (raw.includes('{')) throw new Error(`${file}: nested rule inside a declaration block near "${squash(raw).slice(0, 60)}"`);
    const body = squash(raw);
    if (body) {
      const colon = body.indexOf(':');
      if (colon < 0) throw new Error(`${file}: bad declaration "${body}"`);
      let value = body.slice(colon + 1).trim();
      const important = /!\s*important\s*$/i.test(value);
      if (important) value = value.replace(/\s*!\s*important\s*$/i, '');
      const lead = raw.length - raw.trimStart().length;
      decls.push({ prop: body.slice(0, colon).trim().toLowerCase(), value, important, start: i + lead, end: i + raw.trimEnd().length });
    }
    i = semi + 1;
  }
  return decls;
}

// Parses one stylesheet. Rules: { kind: 'style', file, selector, selStart, selEnd, open, close, decls, media: [..],
// layer: name|null }. Layer names are collected in order of first appearance (statements and blocks).
export function parseCss(text, file, into = { rules: [], layers: [], files: {} }) {
  into.files[file] = text;
  const walk = (start, end, ctx) => {
    let i = start;
    while (i < end) {
      const j = skipAtom(text, i);
      if (j !== i || /\s/.test(text[i])) {
        i = j !== i ? j : i + 1;
        continue;
      }
      const stop = findTop(text, i, '{;}', end);
      if (stop < 0) break;
      const prelude = squash(text.slice(i, stop));
      if (text[stop] === ';') {
        const m = prelude.match(/^@layer\s+(.+)$/);
        if (!m) throw new Error(`${file}: unsupported statement "${prelude}"`);
        for (const name of m[1].split(',').map((s) => s.trim())) addLayer(ctx.layer ? `${ctx.layer}.${name}` : name);
        i = stop + 1;
        continue;
      }
      if (text[stop] === '}') throw new Error(`${file}: stray "}" at ${stop}`);
      const close = blockEnd(text, stop);
      if (prelude.startsWith('@media')) walk(stop + 1, close, { ...ctx, media: [...ctx.media, squash(prelude.slice(6))] });
      else if (prelude.startsWith('@layer')) {
        const name = prelude.slice(6).trim();
        if (!name) throw new Error(`${file}: anonymous @layer blocks are not supported`);
        const full = ctx.layer ? `${ctx.layer}.${name}` : name;
        addLayer(full);
        walk(stop + 1, close, { ...ctx, layer: full });
      } else if (prelude.startsWith('@font-face') || prelude.startsWith('@keyframes')) {
        // Not style rules: nothing here competes in the cascade of an element.
      } else if (prelude.startsWith('@')) throw new Error(`${file}: unsupported at-rule "${prelude.slice(0, 40)}"`);
      else {
        const lead = text.slice(i, stop).length - text.slice(i, stop).trimStart().length;
        into.rules.push({
          kind: 'style',
          file,
          selector: prelude,
          selStart: i + lead,
          selEnd: i + text.slice(i, stop).trimEnd().length,
          open: stop,
          close,
          decls: parseDecls(text, stop + 1, close, file),
          media: ctx.media,
          layer: ctx.layer,
        });
      }
      i = close + 1;
    }
  };
  const addLayer = (name) => {
    if (!into.layers.includes(name)) into.layers.push(name);
  };
  walk(0, text.length, { media: [], layer: null });
  return into;
}

// The whole page: every linked stylesheet in order. `read(path)` returns a file's text.
export function parsePage(files, read) {
  const model = { rules: [], layers: [], files: {} };
  for (const f of files) parseCss(read(f), f, model);
  model.rules.forEach((r, i) => (r.order = i));
  for (const l of model.layers) if (l.includes('.')) throw new Error(`nested layer ${l} is not supported by the model`);
  return model;
}

// Splits at top-level commas (selector lists, :is() arguments).
export function splitList(s) {
  const out = [];
  let i = 0;
  for (;;) {
    const c = findTop(s, i, ',');
    if (c < 0) {
      out.push(s.slice(i).trim());
      return out;
    }
    out.push(s.slice(i, c).trim());
    i = c + 1;
  }
}

const LEGACY_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);
export const DYNAMIC = new Set(['hover', 'active', 'focus', 'focus-visible', 'focus-within']);

// Reads `(...)` starting at s[i] === '('; returns [inner, indexAfter].
function parens(s, i) {
  const close = findTop(s, i + 1, ')');
  return [s.slice(i + 1, close), close + 1];
}
const ident = (s, i) => {
  let j = i;
  while (j < s.length && /[\w-]/.test(s[j])) j++;
  return [s.slice(i, j), j];
};

// Specificity [ids, classes, types] of one complex selector.
export function specificity(sel) {
  let a = 0,
    b = 0,
    c = 0;
  const addMax = (list) => {
    const best = splitList(list)
      .map(specificity)
      .reduce((m, s) => (cmpSpec(s, m) > 0 ? s : m), [0, 0, 0]);
    a += best[0];
    b += best[1];
    c += best[2];
  };
  for (let i = 0; i < sel.length; ) {
    const ch = sel[i];
    if (ch === '#') {
      a++;
      i = ident(sel, i + 1)[1];
    } else if (ch === '.') {
      b++;
      i = ident(sel, i + 1)[1];
    } else if (ch === '[') {
      b++;
      i = findTop(sel, i + 1, ']') + 1;
    } else if (ch === ':' && sel[i + 1] === ':') {
      c++;
      const [, j] = ident(sel, i + 2);
      i = sel[j] === '(' ? parens(sel, j)[1] : j;
    } else if (ch === ':') {
      const [name, j] = ident(sel, i + 1);
      let arg = null;
      i = j;
      if (sel[j] === '(') [arg, i] = parens(sel, j);
      if (LEGACY_ELEMENTS.has(name)) c++;
      else if (name === 'where') {
        // zero
      } else if (['is', 'not', 'has', 'matches'].includes(name)) addMax(arg);
      else if ((name === 'nth-child' || name === 'nth-last-child') && arg && / of /.test(arg)) {
        b++;
        addMax(arg.slice(arg.indexOf(' of ') + 4));
      } else b++;
    } else if (ch === '*') i++;
    else if (/[\w-]/.test(ch)) {
      c++;
      i = ident(sel, i)[1];
    } else i++;
  }
  return [a, b, c];
}
export const cmpSpec = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];

// One selector alternative, ready to match in the browser: the pseudo-element it targets (or ''), dynamic pseudo-classes
// replaced by :is(*) (they are conditions, not structure) and the condition keys: 'hover@self' for the element itself,
// 'hover@<compound>' for an ancestor or sibling.
export function prepareAlternative(alt) {
  let pseudo = '';
  let text = alt;
  const conds = [];
  const m = text.match(/::?([\w-]+)$/);
  if (m && (text.endsWith('::' + m[1]) ? true : LEGACY_ELEMENTS.has(m[1]))) {
    pseudo = m[1];
    text = text.slice(0, -m[0].length) || '*';
  }
  if (/::/.test(text)) throw new Error(`pseudo-element in the middle of "${alt}"`);
  // Positions of top-level combinators, to know which compound a pseudo-class belongs to.
  const lastCompoundStart = (() => {
    let depth = 0;
    let start = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (depth === 0 && /[\s>+~]/.test(ch)) start = i + 1;
    }
    return start;
  })();
  let out = '';
  let depth = 0;
  let negated = 0;
  const stack = [];
  for (let i = 0; i < text.length; ) {
    const ch = text[i];
    if (ch === ':' && text[i + 1] !== ':') {
      const [name, j] = ident(text, i + 1);
      if (DYNAMIC.has(name)) {
        if (negated) throw new Error(`dynamic pseudo-class inside :not() in "${alt}" is not supported`);
        let where = 'self';
        if (depth > 0) where = `nested:${alt}`;
        else if (i < lastCompoundStart) {
          let s = i;
          while (s > 0 && !/[\s>+~]/.test(text[s - 1])) s--;
          let e = j;
          while (e < text.length && !/[\s>+~]/.test(text[e])) e++;
          where = (text.slice(s, i) + text.slice(j, e)).replace(/:is\(\*\)/g, '') || '*';
        }
        conds.push(`${name}@${where}`);
        out += ':is(*)';
        i = j;
        continue;
      }
      if (name === 'not' && text[j] === '(') {
        stack.push('not');
        negated++;
        depth++;
        out += text.slice(i, j + 1);
        i = j + 1;
        continue;
      }
    }
    if (ch === '(') {
      stack.push('(');
      depth++;
    } else if (ch === ')') {
      if (stack.pop() === 'not') negated--;
      depth--;
    }
    out += ch;
    i++;
  }
  return { match: out.trim() || '*', pseudo, conds, spec: specificity(alt) };
}

// ---- Media queries -------------------------------------------------------------------------------------------------
// Evaluated at sample viewports: every width/height breakpoint in the sheets, both sides of it, and both sides of every
// aspect-ratio line, crossed with pointer, hover and reduced-motion settings. Two rules can apply together only if some
// sample makes both queries true.
const FEATURE = /^\(\s*([a-z-]+)\s*(?::\s*([^)]+?))?\s*\)$/;
function evalQuery(q, env) {
  let t = q.trim();
  let negate = false;
  if (/^not\s/.test(t)) (negate = true), (t = t.slice(4).trim());
  if (/^only\s/.test(t)) t = t.slice(5).trim();
  const parts = t.split(/\s+and\s+/);
  let ok = true;
  for (const part of parts) {
    if (part === 'screen' || part === 'all') continue;
    if (part === 'print') {
      ok = false;
      continue;
    }
    const m = part.match(FEATURE);
    if (!m) throw new Error(`unsupported media query part "${part}"`);
    ok = evalFeature(m[1], m[2], env) && ok;
  }
  return negate ? !ok : ok;
}
const px = (v) => {
  const m = v.match(/^([\d.]+)px$/);
  if (!m) throw new Error(`unsupported media length ${v}`);
  return Number(m[1]);
};
const ratio = (v) => {
  const [x, y] = v.split('/').map(Number);
  return x / (y || 1);
};
function evalFeature(name, value, env) {
  switch (name) {
    case 'min-width':
      return env.w >= px(value);
    case 'max-width':
      return env.w <= px(value);
    case 'min-height':
      return env.h >= px(value);
    case 'max-height':
      return env.h <= px(value);
    case 'min-aspect-ratio':
      return env.w / env.h >= ratio(value);
    case 'max-aspect-ratio':
      return env.w / env.h <= ratio(value);
    case 'orientation':
      return value === 'landscape' ? env.w > env.h : env.h >= env.w;
    case 'pointer':
    case 'any-pointer':
      return value === env.pointer;
    case 'hover':
    case 'any-hover':
      return value === (env.pointer === 'fine' ? 'hover' : 'none');
    case 'prefers-reduced-motion':
      return value === (env.reduce ? 'reduce' : 'no-preference');
    default:
      throw new Error(`unsupported media feature ${name}`);
  }
}
export function evalMedia(text, env) {
  return splitList(text).some((q) => evalQuery(q, env));
}

// Distinct truth vectors of `queries` over the sample viewports: [[bool...]...].
export function mediaRegions(queries) {
  const ws = new Set([200, 2600]);
  const hs = new Set([200, 2000]);
  const ratios = new Set([1]);
  for (const q of queries)
    for (const m of q.matchAll(/(min|max)-(width|height|aspect-ratio)\s*:\s*([\d./]+)(px)?/g)) {
      if (m[2] === 'aspect-ratio') ratios.add(ratio(m[3]));
      else for (const d of [-0.5, 0, 0.5]) (m[2] === 'width' ? ws : hs).add(Number(m[3]) + d);
    }
  const sorted = (s) => [...s].sort((x, y) => x - y);
  const W = sorted(ws);
  const H = sorted(hs);
  const mids = (a) => a.slice(1).map((v, i) => (v + a[i]) / 2);
  const wAll = [...W, ...mids(W)];
  const hAll = [...H, ...mids(H)];
  const points = [];
  for (const w of wAll) {
    for (const h of hAll) points.push([w, h]);
    for (const r of ratios) for (const d of [-0.25, 0, 0.25]) points.push([w, w / r + d]);
  }
  const seen = new Map();
  for (const [w, h] of points)
    for (const pointer of ['fine', 'coarse'])
      for (const reduce of [false, true]) {
        const v = queries.map((q) => evalMedia(q, { w, h, pointer, reduce }));
        seen.set(v.map(Number).join(''), v);
      }
  return [...seen.values()];
}

// ---- Cascade -------------------------------------------------------------------------------------------------------
// Tier order (CSS Cascade 5, author origin): normal author < normal inline < animations < important author < important
// inline. Within author tiers: layers (normal: later layer wins and unlayered beats all layers; important: reversed),
// then specificity, then order of appearance.
export function cascadeKey(c, layerCount) {
  const layer = c.layer === null || c.layer === undefined ? -1 : c.layer;
  let tier;
  let layerRank = 0;
  if (c.inline) tier = c.important ? 5 : 2;
  else if (c.animation) tier = 3;
  else if (c.important) {
    tier = 4;
    layerRank = layer < 0 ? 0 : layerCount - layer;
  } else {
    tier = 1;
    layerRank = layer < 0 ? layerCount : layer;
  }
  return [tier, layerRank, c.spec?.[0] ?? 0, c.spec?.[1] ?? 0, c.spec?.[2] ?? 0, c.order ?? 0];
}
export function cmpKey(x, y) {
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}
