// Static call graph of the game's top-level functions (scope-resolved, so shadowed names are not confused).
// An edge F -> G means F's body (including closures inside it) calls or references top-level function G.
// Usage:
//   node tools/callgraph.mjs reach <fn...>      functions reachable from these, with their own world.p reads
//   node tools/callgraph.mjs callers <fn>       direct callers of a function
//   node tools/callgraph.mjs reads <member>     functions reading a member chain, e.g. world.p, by count
import { pathToFileURL } from 'node:url';
import { analyze } from './scope.mjs';

export function callGraph() {
  const a = analyze();
  const fns = new Map(); // name -> { node, file, callees:Set, reads: Map(chain -> count) }
  const body = a.ast.body[0].expression.callee.body.body;
  const topFn = (st) => {
    if (st.type === 'FunctionDeclaration') return [[st.id.name, st]];
    if (st.type === 'VariableDeclaration')
      return st.declarations
        .filter((d) => d.init && /Function/.test(d.init.type))
        .map((d) => [d.id.name, d.init]);
    return [];
  };
  for (const st of body) for (const [name, node] of topFn(st)) fns.set(name, { node, file: a.where(node.range[0]).file, callees: new Set(), reads: new Map() });
  // Owner of an offset: the top-level function whose range contains it.
  const ranges = [...fns].map(([name, f]) => [f.node.range[0], f.node.range[1], name]).sort((x, y) => x[0] - y[0]);
  const ownerAt = (off) => {
    let lo = 0,
      hi = ranges.length - 1,
      hit = null;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (ranges[mid][0] <= off) {
        hit = ranges[mid];
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return hit && off < hit[1] ? hit[2] : null;
  };
  for (const v of a.top.variables) {
    if (!fns.has(v.name)) continue;
    for (const ref of v.references) {
      const owner = ownerAt(ref.identifier.range[0]);
      if (owner && owner !== v.name) fns.get(owner).callees.add(v.name);
    }
  }
  const chain = (n) => (n.type === 'Identifier' ? n.name : n.type === 'MemberExpression' && !n.computed ? `${chain(n.object)}.${n.property.name}` : null);
  for (const [node] of a.parents) {
    if (node.type !== 'MemberExpression' || node.computed) continue;
    const c = chain(node);
    if (!c || !c.startsWith('world.')) continue;
    const owner = ownerAt(node.range[0]);
    if (!owner) continue;
    const r = fns.get(owner).reads;
    r.set(c, (r.get(c) || 0) + 1);
  }
  return { a, fns };
}

export function reach(fns, roots) {
  const seen = new Set();
  const stack = [...roots];
  while (stack.length) {
    const n = stack.pop();
    if (seen.has(n) || !fns.has(n)) continue;
    seen.add(n);
    for (const c of fns.get(n).callees) stack.push(c);
  }
  return seen;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [cmd, ...args] = process.argv.slice(2);
  const { fns } = callGraph();
  const pReads = (f) => f.reads.get('world.p') || 0;
  if (cmd === 'reach') {
    const r = reach(fns, args);
    const rows = [...r].map((n) => [n, fns.get(n).file, pReads(fns.get(n))]).sort((x, y) => y[2] - x[2]);
    for (const row of rows) console.log(row.join('\t'));
    console.log(`${r.size} reachable; ${rows.filter((x) => x[2]).length} read world.p directly (${rows.reduce((s, x) => s + x[2], 0)} reads)`);
  } else if (cmd === 'callers') {
    for (const [n, f] of fns) if (f.callees.has(args[0])) console.log(n + '\t' + f.file);
  } else if (cmd === 'reads') {
    const rows = [...fns].map(([n, f]) => [n, f.file, f.reads.get(args[0]) || 0]).filter((x) => x[2]);
    rows.sort((x, y) => y[2] - x[2]);
    for (const row of rows) console.log(row.join('\t'));
    console.log(`${rows.length} functions, ${rows.reduce((s, x) => s + x[2], 0)} reads`);
  }
}
