// What each fragment's top-level code reads WHILE THE PAGE LOADS (not later, inside functions), from other fragments.
// ES modules evaluate in import-graph order, not file order, so a load-time read of another module's const is only
// safe if that module is guaranteed to have run first. Calling a function at load time counts as reading whatever
// that function (transitively) reads.
// Usage: node tools/load-deps.mjs            summary
//        node tools/load-deps.mjs --list     every read: reader fragment -> binding (declaring fragment)
import { pathToFileURL } from 'node:url';
import { analyze } from './scope.mjs';

export function loadDeps() {
  const a = analyze();
  const body = a.ast.body[0].expression.callee.body.body;
  const isFnInit = (v) => v.defs[0].type === 'FunctionName' || (v.defs[0].node?.init && /Function/.test(v.defs[0].node.init.type));
  const fileOf = (v) => a.where(v.defs[0].name.range[0]).file;
  // Top-level statements by range, to find which statement (and function) a reference sits in.
  const stmts = body.map((st) => ({ st, range: st.range, fn: st.type === 'FunctionDeclaration' ? st.id.name : st.type === 'VariableDeclaration' && st.declarations.length === 1 && st.declarations[0].init && /Function/.test(st.declarations[0].init.type) ? st.declarations[0].id.name : null }));
  const stmtAt = (off) => {
    let lo = 0,
      hi = stmts.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (stmts[mid].range[1] <= off) lo = mid + 1;
      else if (stmts[mid].range[0] > off) hi = mid - 1;
      else return stmts[mid];
    }
    return null;
  };
  // Is this reference inside a nested function that does not run immediately?
  const deferred = (id, stop) => {
    for (let x = a.parents.get(id); x && x !== stop; x = a.parents.get(x))
      if (/Function/.test(x.type)) {
        const parent = a.parents.get(x);
        if (!(parent?.type === 'CallExpression' && parent.callee === x)) return true;
      }
    return false;
  };
  const fnRefs = new Map(); // function name -> Set(variable)
  const loadRefs = new Map(); // statement -> Set(variable)
  for (const v of a.top.variables)
    for (const r of v.references) {
      const s = stmtAt(r.identifier.range[0]);
      if (!s) continue;
      if (s.fn) {
        if (!fnRefs.has(s.fn)) fnRefs.set(s.fn, new Set());
        fnRefs.get(s.fn).add(v);
      } else if (!deferred(r.identifier, s.st)) {
        if (!loadRefs.has(s)) loadRefs.set(s, new Set());
        loadRefs.get(s).add(v);
      }
    }
  const closure = new Map();
  const reads = (name, stack = new Set()) => {
    if (closure.has(name)) return closure.get(name);
    const out = new Set();
    if (stack.has(name)) return out;
    stack.add(name);
    for (const v of fnRefs.get(name) || []) {
      out.add(v);
      if (isFnInit(v)) for (const w of reads(v.name, stack)) out.add(w);
    }
    stack.delete(name);
    if (!stack.size) closure.set(name, out);
    return out;
  };
  const rows = [];
  for (const [s, vars] of loadRefs) {
    const file = a.where(s.range[0]).file;
    const all = new Set(vars);
    for (const v of vars) if (isFnInit(v)) for (const w of reads(v.name)) all.add(w);
    for (const v of all) {
      if (isFnInit(v)) continue;
      const from = fileOf(v);
      if (from !== file) rows.push({ reader: file, line: a.line(s.range[0]), name: v.name, from });
    }
  }
  return rows;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const rows = loadDeps();
  const uniq = new Map();
  for (const r of rows) uniq.set(`${r.reader} -> ${r.name} (${r.from})`, r);
  if (process.argv[2] === '--list') for (const k of [...uniq.keys()].sort()) console.log(k);
  const later = [...uniq.values()].filter((r) => r.from > r.reader);
  console.log(`${uniq.size} distinct cross-fragment load-time reads; ${later.length} read a LATER fragment`);
  const pairs = new Set([...uniq.values()].map((r) => `${r.reader} <- ${r.from}`));
  console.log(pairs.size, 'fragment pairs');
}
