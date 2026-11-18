#!/usr/bin/env node
// The gate's lines stage (AI Hub Languages v1; decision 0017):
// - the line block builds (ids well formed, none in two tables);
// - every id a t('…') call names exists, and every line is used somewhere (by its id, or by a t(`prefix.${…}`) call,
//   or a lineRef(`prefix.${…}`) the simulation hands on);
// - words players read are not written straight into code: string literals passed to the page's text sinks, or kept
//   in data files outside the line tables, are counted against a ceiling (LITERAL_CEILING below) that only ever comes
//   down as areas move into lines. A literal that is not for players (a CSS class, a key code) is marked on its line
//   with `// lines-ok` and a reason, or its whole file with `// lines-ok-file` and a reason.
//   node tools/lines-check.mjs [--list]   (--list prints every literal still counted)
import {readFileSync} from 'node:fs';
import {listFiles, root} from './files.mjs';

// The literals still to move into lines. Lower it when an area moves; it may never rise. Zero ends plan Phase 3.
const LITERAL_CEILING = 0;

const list = process.argv.includes('--list');
const problems = [];
let block;
try {
  ({LINE_BLOCK: block} = await import('../src/lines.ts'));
} catch (e) {
  console.log(`lines: the line block does not build: ${e.message}`);
  process.exit(1);
}

const files = listFiles('src', f => f.endsWith('.ts') && !f.endsWith('.test.ts'));
const text = Object.fromEntries(files.map(f => [f, readFileSync(`${root}/${f}`, 'utf8')]));
const code = Object.entries(text).filter(([f]) => !f.endsWith('.lines.data.ts'));
// The page's own HTML names its lines in data-line and data-line-label attributes (filled at boot by fillPage).
const page = readFileSync(`${root}/index.html`, 'utf8');
for (const m of page.matchAll(/data-line(?:-label)?="([^"]*)"/g)) {
  if (!(m[1] in block.lines)) problems.push(`index.html: data-line "${m[1]}" names no line`);
}

// Ids named in t('…') (or a screen's capitals helper, cap('…')) and prefixes of t(`….${…}`) and lineRef(`….${…}`)
// (lines the simulation hands on).
const used = new Set(), prefixes = new Set();
for (const [file, src] of code) {
  for (const m of src.matchAll(/\b(?:t|cap)\(\s*'([a-z0-9_.]+)'/g)) {
    used.add(m[1]);
    if (!(m[1] in block.lines)) problems.push(`${file}: t('${m[1]}') names no line`);
  }
  for (const m of src.matchAll(/\b(?:t|lineRef)\(\s*`([a-z0-9_.]*)\$\{/g)) prefixes.add(m[1]);
}
// A line is used when its id appears in code (a t() call, or an id handed on) or a t() prefix covers it.
const all = [...code.map(([, src]) => src), page.replace(/data-line(?:-label)?="([^"]*)"/g, "'$1'")].join('\n');
for (const id of Object.keys(block.lines)) {
  if (used.has(id) || all.includes(`'${id}'`) || [...prefixes].some(p => p && id.startsWith(p))) continue;
  problems.push(`line ${id} is not used`);
}

// Text written straight into code: literals given to the page's text sinks, and words in data files.
const SINK = /(?:\btext:\s*|setText\([^,]+,\s*|uiButton\(doc,\s*|showButton\(doc,\s*|\b(?:title|eyebrow|label|kicker|note|aria-label'?):\s*|\.(?:fillText|strokeText|draw)\(\s*|pxText\([^,]+,\s*)'([^']*[A-Za-z]{2}[^']*)'/g;
// Words in a data file: capitalised words with spaces between them, never across the quotes of two strings.
const WORDS = /'((?:[A-Z][a-z]+|[A-Z]{3,})(?:[\s.,!?:·/-]+[A-Za-z][A-Za-z]*)+[.!?]?|[A-Z][a-z]+ [a-z]+[^']*)'/g;
const literals = [];
for (const [file, src] of code) {
  // Dev Mode, tuning and test helpers are developer text, which stays out of the line list.
  if (src.includes('// lines-ok-file') || /\/(dev|tuning|testing|lang)\//.test(file) ||
    /-(tuning|tuning\.data|dev)\.ts$/.test(file)) {
    continue;
  }
  src.split('\n').forEach((line, i) => {
    if (line.includes('// lines-ok') || /^\s*(\/\/|\*|import )/.test(line)) return;
    if (/\btype: '\w+'.*\b(min|def|unit|when|options):|\bwhen: '|\bunit: '/.test(line)) return; // a tuning declaration
    const found = new Set();
    for (const m of line.matchAll(SINK)) found.add(m[1]);
    if (file.endsWith('.data.ts')) for (const m of line.matchAll(WORDS)) found.add(m[1]);
    for (const s of found) {
      if (s in block.lines || /^#[0-9a-f]{3,8}$/i.test(s)) continue;   // a line id or a colour is no literal
      literals.push(`${file}:${i + 1}: '${s}'`);
    }
  });
}

for (const p of problems.slice(0, 5)) console.log(`  ${p}`);
if (list) for (const l of literals) console.log(`  ${l}`);
if (literals.length > LITERAL_CEILING) {
  problems.push('ceiling');
  console.log(`  ${literals.length} player-facing literals outside lines, above the ceiling of ${LITERAL_CEILING}: ` +
    'move them into lines (node tools/lines-check.mjs --list)');
}
if (problems.length) {
  console.log(`lines: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`lines ok (${Object.keys(block.lines).length} lines; ${literals.length} literals still outside lines)`);
