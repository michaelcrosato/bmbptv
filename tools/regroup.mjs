// Moves top-level declarations between modules by a manifest, keeping each declaration's comments and the original
// order, then regenerates imports. Used for the S2 regroup of the numbered src/game files into folders by job.
//   node tools/regroup.mjs <manifest.mjs> <source-dir>
// The manifest exports DEFAULT ({ 'file.js': 'target/path.js' } per source file; files without one stay put) and NAMES
// ({ name: 'target/path.js' }). A statement declaring several names goes where its first mapped name says. Source files
// are deleted; moved declarations are appended to targets that already exist. Paths are relative to src/.
import * as acorn from 'acorn';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fixImports } from './fix-imports.mjs';

const [manifestPath, dir] = process.argv.slice(2);
const { DEFAULT, NAMES } = await import(pathToFileURL(manifestPath).href);
const all = readdirSync(dir).filter((f) => f.endsWith('.js'));
const files = all.filter((f) => DEFAULT[f]).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const skipped = all.filter((f) => !DEFAULT[f]);
if (skipped.length) console.log(`left in place (no DEFAULT target): ${skipped.join(' ')}`);
const targets = new Map();
const used = new Set();
for (const f of files) {
  const src = readFileSync(`${dir}/${f}`, 'utf8');
  const body = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' }).body;
  const firstCode = body.findIndex((st) => st.type !== 'ImportDeclaration');
  body.forEach((st, i) => {
    if (st.type === 'ImportDeclaration') return;
    const d = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st;
    const names = d.type === 'VariableDeclaration' ? d.declarations.map((x) => x.id.name) : d.id ? [d.id.name] : [];
    const mapped = names.find((n) => NAMES[n]);
    if (mapped) used.add(mapped);
    const target = mapped ? NAMES[mapped] : DEFAULT[f];
    // Leading comments belong to the statement: it starts right after the previous one.
    const start = i === firstCode ? (firstCode ? body[firstCode - 1].end : 0) : body[i - 1].end;
    if (!targets.has(target)) targets.set(target, []);
    targets.get(target).push(src.slice(start, st.end).replace(/^\n+/, '\n'));
  });
}
const stale = Object.keys(NAMES).filter((n) => !used.has(n));
if (stale.length) console.warn(`manifest names not found (ignored): ${stale.join(' ')}`);
for (const f of files) rmSync(`${dir}/${f}`);
for (const [target, parts] of targets) {
  const path = `src/${target}`;
  mkdirSync(dirname(path), { recursive: true });
  const existing = existsSync(path) ? readFileSync(path, 'utf8').replace(/\n*$/, '\n') : '';
  writeFileSync(path, existing + parts.join('').replace(/^\n+/, '') + '\n');
}
await fixImports();
for (const [target] of [...targets].sort())
  console.log(`${String(readFileSync(`src/${target}`, 'utf8').split('\n').length).padStart(5)}  src/${target}`);
