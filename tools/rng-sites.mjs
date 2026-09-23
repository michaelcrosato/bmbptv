// Lists every randomness call site (Math.random, rnd, irnd, pickPrize default) with its enclosing function.
// Usage: node tools/rng-sites.mjs [--json]
import * as walk from 'acorn-walk';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FRAGMENT_DIR, fragmentNames } from '../scripts/build.mjs';
import { parse } from './codemod.mjs';

export function rngSites() {
  const out = [];
  for (const file of fragmentNames()) {
    if (file.startsWith('999')) continue;
    const code = readFileSync(join(FRAGMENT_DIR, file), 'utf8');
    walk.fullAncestor(parse(code), (n, _s, anc) => {
      let kind = null;
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Math' && n.callee.property.name === 'random') kind = 'Math.random';
      else if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && ['rnd', 'irnd'].includes(n.callee.name)) kind = n.callee.name;
      else if (n.type === 'MemberExpression' && n.object.name === 'Math' && n.property.name === 'random' && anc.at(-2)?.type !== 'CallExpression') kind = 'Math.random(value)';
      if (!kind) return;
      const fns = anc.filter((a) => /Function/.test(a.type) || a.type === 'MethodDefinition' || a.type === 'VariableDeclarator' || a.type === 'Property');
      const named = [...fns].reverse().find((a) => a.id?.name || a.key?.name);
      const fn = named ? named.id?.name || named.key?.name : '(top level)';
      const stmt = [...anc].reverse().find((a) => /Statement|Declaration/.test(a.type) && a.type !== 'BlockStatement');
      out.push({ file, line: n.loc.start.line, kind, fn, start: n.start, end: n.end, text: code.slice(stmt.start, Math.min(stmt.end, stmt.start + 140)).replace(/\s+/g, ' ') });
    });
  }
  return out;
}
if (process.argv[1]?.endsWith('rng-sites.mjs')) {
  const sites = rngSites();
  if (process.argv.includes('--json')) console.log(JSON.stringify(sites, null, 1));
  else {
    const byFn = new Map();
    for (const s of sites) byFn.set(s.fn, [...(byFn.get(s.fn) || []), s]);
    for (const [fn, ss] of [...byFn].sort((a, b) => b[1].length - a[1].length)) console.log(`${String(ss.length).padStart(3)} ${fn}  (${[...new Set(ss.map((s) => s.file))].join(', ')})`);
    console.log(`${sites.length} sites in ${byFn.size} functions`);
  }
}
