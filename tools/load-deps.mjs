// What each module's top-level code reads WHILE THE PAGE LOADS (not later, inside functions), from other modules.
// Modules load in import-graph order, so a load-time read of another module's `const` (including `const f = () => ...`
// helpers, which are not hoisted) is only safe from the data modules (src/core, src/content, src/rooms/*/data.js and tuning.js),
// which import nothing else. Calling a function declaration at load time counts as reading what it reads.
// Usage: node tools/load-deps.mjs            -> list unsafe reads; exit 1 if any
import { pathToFileURL } from 'node:url';
import { analyze } from './scope.mjs';

const isData = (f) => f.startsWith('src/core/') || f.startsWith('src/content/') || /^src\/rooms\/[^/]+\/(data|tuning)\.js$/.test(f);

export function loadDeps() {
  const a = analyze();
  const body = a.ast.body[0].expression.callee.body.body;
  const stmts = body.filter((st) => !st.directive).map((st) => ({ st, range: st.range, file: a.where(st.range[0]).file }));
  const stmtAt = (off) => {
    let lo = 0,
      hi = stmts.length - 1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (stmts[m].range[1] <= off) lo = m + 1;
      else if (stmts[m].range[0] > off) hi = m - 1;
      else return stmts[m];
    }
    return null;
  };
  // A function written at load time runs later only if it is handed to a timer, listener or promise, or kept for later
  // (stored in a variable, object or array). Callbacks handed to anything else (map, forEach, fromEntries...) run now.
  const LATER = /^(setTimeout|setInterval|requestAnimationFrame|addEventListener|then|catch|finally|queueMicrotask)$/;
  const deferred = (id, stop) => {
    for (let x = a.parents.get(id); x && x !== stop; x = a.parents.get(x))
      if (/Function/.test(x.type)) {
        const parent = a.parents.get(x);
        if (parent?.type === 'CallExpression' && parent.callee === x) continue;
        if (parent?.type === 'CallExpression' && parent.arguments.includes(x)) {
          const callee = parent.callee.type === 'MemberExpression' ? parent.callee.property.name : parent.callee.name;
          if (LATER.test(callee || '')) return true;
          continue;
        }
        return true;
      }
    return false;
  };

  // Function and class declarations: referencing one at load time runs (or may run) its body.
  const isDecl = (v) => v.defs[0].type === 'FunctionName' || v.defs[0].type === 'ClassName';
  // What runs on `new C()`: the constructor and field initializers, not the other methods.
  const inConstruction = (id, cls) => {
    for (let x = a.parents.get(id); x && x !== cls; x = a.parents.get(x)) {
      const parent = a.parents.get(x);
      if (parent?.type === 'MethodDefinition' && parent.kind !== 'constructor') return false;
    }
    return true;
  };
  // A function or class referenced while loading only runs if it is called (or constructed, or handed to a call).
  const calledHere = (id) => {
    const parent = a.parents.get(id);
    return (parent.type === 'CallExpression' || parent.type === 'NewExpression') && (parent.callee === id || parent.arguments.includes(id));
  };
  const fileOf = (v) => a.where(v.defs[0].name.range[0]).file;
  const fnInside = new Map(); // function declaration name -> Set(variable) it references
  const direct = new Map(); // statement -> Set(variable) referenced at load time
  for (const v of a.top.variables)
    for (const r of v.references) {
      const s = stmtAt(r.identifier.range[0]);
      if (!s) continue;
      if (s.st.type === 'ClassDeclaration' && !inConstruction(r.identifier, s.st)) continue;
      if (s.st.type === 'FunctionDeclaration' || s.st.type === 'ClassDeclaration') {
        if (!fnInside.has(s.st.id.name)) fnInside.set(s.st.id.name, new Set());
        fnInside.get(s.st.id.name).add(v);
      } else if (!deferred(r.identifier, s.st) && (!isDecl(v) || calledHere(r.identifier))) {
        if (!direct.has(s)) direct.set(s, new Set());
        direct.get(s).add(v);
      }
    }
  const rows = [];
  for (const [s, vars] of direct) {
    const all = new Set(vars);
    const queue = [...vars].filter(isDecl);
    const seen = new Set(queue.map((v) => v.name));
    while (queue.length)
      for (const w of fnInside.get(queue.pop().name) || []) {
        all.add(w);
        if (isDecl(w) && !seen.has(w.name)) {
          seen.add(w.name);
          queue.push(w);
        }
      }
    for (const v of all) {
      if (isDecl(v)) continue;
      const from = fileOf(v);
      if (from !== s.file && !isData(from)) rows.push({ reader: s.file, line: a.line(s.range[0]), name: v.name, from });
    }
  }
  return rows;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const rows = loadDeps();
  const uniq = [...new Set(rows.map((r) => `${r.line} reads ${r.name} (${r.from}) while loading`))];
  console.log(uniq.join('\n'));
  console.log(`${uniq.length} unsafe load-time read(s) of another game module`);
  if (uniq.length) process.exit(1);
}
