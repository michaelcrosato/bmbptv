// Which top-level bindings are reassigned (not just mutated) and from which fragments? ES modules cannot reassign
// an imported binding, so each of these needs one owner module (or a container object) before modules exist.
// Usage: node tools/mutable-bindings.mjs
import * as walk from 'acorn-walk';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FRAGMENT_DIR, fragmentNames } from '../scripts/build.mjs';
import { parse } from './codemod.mjs';

const decl = new Map(); // name -> fragment declaring it (top-level)
const files = fragmentNames();
const asts = new Map(files.map((f) => [f, parse(readFileSync(join(FRAGMENT_DIR, f), 'utf8'))]));
for (const [f, ast] of asts)
  for (const st of ast.body) {
    if (st.type === 'VariableDeclaration') for (const d of st.declarations) if (d.id.type === 'Identifier') decl.set(d.id.name, { file: f, kind: st.kind });
    if (st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') decl.set(st.id.name, { file: f, kind: 'function' });
  }
const writes = new Map(); // name -> Set of fragments assigning it
for (const [f, ast] of asts)
  walk.fullAncestor(ast, (n, _s, anc) => {
    let target = null;
    if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier') target = n.left.name;
    if (n.type === 'UpdateExpression' && n.argument.type === 'Identifier') target = n.argument.name;
    if (!target || !decl.has(target) || decl.get(target).kind !== 'let') return;
    // skip names shadowed by a local declaration in an enclosing function (rough: params and top-level lets of that function)
    const shadow = anc.some((a) => /Function/.test(a.type) && (a.params || []).some((p) => p.type === 'Identifier' && p.name === target));
    if (shadow) return;
    (writes.get(target) || writes.set(target, new Set()).get(target)).add(f);
  });
const rows = [...writes].map(([name, fs]) => ({ name, owner: decl.get(name).file, writers: [...fs].filter((f) => f !== decl.get(name).file) })).sort((a, b) => b.writers.length - a.writers.length);
for (const r of rows) console.log(`${r.name.padEnd(20)} declared ${r.owner.padEnd(30)} also written in ${r.writers.length}: ${r.writers.join(' ')}`);
console.log(`${rows.length} reassigned top-level lets; ${rows.filter((r) => r.writers.length).length} written outside their own fragment`);
