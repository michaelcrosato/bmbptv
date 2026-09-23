// Moves top-level declarations (with the comments above them) from one module to another, then regenerates imports.
// Usage: node tools/move-decl.mjs <from.js> <to.js> <name...>
//   The target is created if it does not exist; moved declarations are appended in their original order.
// Names stay the same, so nothing else changes. Check the load order afterwards (npm run test:quick runs load-deps).
import * as acorn from 'acorn';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fixImports } from './fix-imports.mjs';

const [from, to, ...names] = process.argv.slice(2);
if (!from || !to || !names.length) {
  console.error('Usage: node tools/move-decl.mjs <from.js> <to.js> <name...>');
  process.exit(2);
}
const src = readFileSync(from, 'utf8');
const body = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' }).body;
const declared = (st) => {
  const d = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st;
  if (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') return [d.id.name];
  if (d.type === 'VariableDeclaration') return d.declarations.map((x) => x.id.name);
  return [];
};
const picked = [];
body.forEach((st, i) => {
  const own = declared(st);
  const hit = own.filter((n) => names.includes(n));
  if (!hit.length) return;
  if (hit.length !== own.length) throw new Error(`${own.join(', ')} are declared together; move them all`);
  // Leading comments belong to the statement: start right after the previous statement (or its line).
  const start = i ? body[i - 1].end : 0;
  picked.push([start, st.end]);
});
const missing = names.filter((n) => !body.some((st) => declared(st).includes(n)));
if (missing.length) throw new Error(`not declared at the top of ${from}: ${missing.join(', ')}`);
let rest = src;
let moved = '';
for (const [s, e] of [...picked].reverse()) {
  moved = src.slice(s, e) + moved;
  rest = rest.slice(0, s) + rest.slice(e);
}
writeFileSync(from, rest);
const target = existsSync(to) ? readFileSync(to, 'utf8') : '';
writeFileSync(to, target + (target && !target.endsWith('\n') ? '\n' : '') + moved.replace(/^\n+/, '') + '\n');
const stale = await fixImports();
console.log(`moved ${names.length} declaration(s) to ${to}; imports updated in ${stale.length} module(s)`);
