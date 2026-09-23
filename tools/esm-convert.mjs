// S2-P9 one-shot: turns the src/game fragments (one shared closure) into ES modules.
// Usage: node tools/esm-convert.mjs [--dry]
// - Every top-level statement stays in its fragment's module, unless MOVES sends its declaration elsewhere
//   (the data tables other modules read while loading go to src/content, src/core and src/rooms/<id>/data.js).
// - Every top-level declaration is exported; every reference to another module's top-level binding is imported.
// - Before writing, it simulates the ES module evaluation order from src/main.js and refuses if any statement would
//   read, while loading, a binding whose module has not run yet (the error names the statement and the binding).
// The test hook (999) is not converted here; it is rewritten by hand as src/testing/hook.js.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyze } from './scope.mjs';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
export const MOVES = {
  'src/core/constants.js': ['ARENA_W', 'ARENA_H', 'TAU', 'STEP', 'BOUNDS', 'EXTRA_LIFE_SCORE', 'ARENA_FRAME', 'C'],
  'src/content/weapons.js': ['WEAPONS', 'STARTING_PERKS'],
  'src/content/vehicles.js': ['VEHICLE_STATS'],
  'src/content/boosts.js': ['BOOSTS'],
  'src/content/encounters.js': ['ENCOUNTERS'],
  'src/content/rooms.js': ['SECRET_RULES', 'ROOMS', 'SECRETS', 'ROOM_BLUEPRINTS'],
  'src/content/enemies.js': ['ENEMY_SPECS', 'DEV_NAMES'],
  'src/rooms/experiment/data.js': ['X_SPECS', 'X_NAMES', 'X_SECRET_RULES', 'X_MENU_THEMES'],
  'src/rooms/geometry/data.js': ['GEO_SPECS'],
  'src/rooms/gauntlet/data.js': ['G_SPECS', 'G_NAMES', 'G_HEROES'],
  'src/rooms/tilt/data.js': ['T_SPECS', 'T_NAMES', 'T_BUMPERS', 'T_TARGETS'],
  'src/rooms/robotron/data.js': ['R_SPECS', 'R_NAMES', 'R_WAVES'],
  'src/rooms/halo/data.js': ['H_SPECS', 'H_NAMES', 'H_GUNS'],
};
const HOOK = '999-test-hook.js';

export function plan(moves = MOVES) {
  const a = analyze();
  const body = a.ast.body[0].expression.callee.body.body;
  const moveOf = new Map();
  for (const [mod, names] of Object.entries(moves)) for (const n of names) moveOf.set(n, mod);
  // Statements with their leading comments/blank lines (from the end of the previous statement in the same fragment).
  const stmts = body.map((st, i) => {
    const w = a.where(st.range[0]);
    const prev = body[i - 1];
    const start = prev && a.where(prev.range[0]).index === w.index ? prev.range[1] : a.starts[w.index];
    const names =
      st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration'
        ? [st.id.name]
        : st.type === 'VariableDeclaration'
          ? st.declarations.flatMap((d) => (d.id.type === 'Identifier' ? [d.id.name] : []))
          : [];
    const targets = new Set(names.map((n) => moveOf.get(n)).filter(Boolean));
    if (targets.size > 1 || (targets.size === 1 && names.some((n) => !moveOf.has(n))))
      throw new Error(`statement declaring ${names.join(', ')} is split across modules; move all its names together`);
    const module = targets.size ? [...targets][0] : `src/game/${w.file}`;
    return { st, i, file: w.file, start, end: st.range[1], names, module, decl: names.length > 0 };
  });
  const moduleOfName = new Map();
  for (const s of stmts) for (const n of s.names) moduleOfName.set(n, s.module);
  // Imports: every reference to a top-level binding of another module.
  const stmtAt = (off) => {
    let lo = 0,
      hi = stmts.length - 1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (stmts[m].end <= off) lo = m + 1;
      else if (stmts[m].st.range[0] > off) hi = m - 1;
      else return stmts[m];
    }
    return null;
  };
  const imports = new Map(); // module -> Map(provider -> Set(name))
  for (const v of a.top.variables) {
    const provider = moduleOfName.get(v.name);
    for (const r of v.references) {
      const s = stmtAt(r.identifier.range[0]);
      if (!s || s.module === provider || s.file === HOOK) continue;
      if (!imports.has(s.module)) imports.set(s.module, new Map());
      const m = imports.get(s.module);
      if (!m.has(provider)) m.set(provider, new Set());
      m.get(provider).add(v.name);
    }
  }
  return { a, stmts, moduleOfName, imports };
}

// Evaluation order of ES modules from an entry that imports `entryOrder` in order (spec: depth-first, post-order).
export function evaluationOrder(entryOrder, importOrderOf) {
  const state = new Map();
  const order = [];
  const visit = (m) => {
    if (state.has(m)) return;
    state.set(m, 'evaluating');
    for (const dep of importOrderOf(m)) visit(dep);
    state.set(m, 'done');
    order.push(m);
  };
  for (const m of entryOrder) visit(m);
  return order;
}

const rank = (m) => (m.startsWith('src/core/') ? 0 : m.startsWith('src/rooms/') ? 1 : m.startsWith('src/content/') ? 2 : 3);
export const byLayer = (x, y) => rank(x) - rank(y) || (x < y ? -1 : x > y ? 1 : 0);

export function convert({ dry = false, moves = MOVES } = {}) {
  const { a, stmts, moduleOfName, imports } = plan(moves);
  const modules = [...new Set(stmts.filter((s) => s.file !== HOOK).map((s) => s.module))];
  const importOrderOf = (m) => [...(imports.get(m)?.keys() || [])].sort(byLayer);
  const entryOrder = [...modules].sort(byLayer);
  const order = evaluationOrder(entryOrder, importOrderOf);
  const pos = new Map(order.map((m, i) => [m, i]));
  // Load-time reads per statement (transitive through functions called while loading).
  const problems = [];
  const deps = loadTimeReads(a, stmts);
  const declOf = new Map();
  for (const x of stmts) for (const n of x.names) declOf.set(n, x);
  for (const s of stmts) {
    if (s.file === HOOK) continue;
    for (const name of deps.get(s) || []) {
      const provider = moduleOfName.get(name);
      if (!provider) continue;
      if (provider === s.module) {
        const decl = declOf.get(name);
        if (decl.i > s.i) problems.push(`${s.module}: ${s.names.join(',') || 'statement'} reads ${name}, declared later in the same module`);
      } else if (pos.get(provider) > pos.get(s.module))
        problems.push(`${s.module}: ${s.names.join(',') || a.code.slice(s.st.range[0], s.st.range[0] + 40)} reads ${name} from ${provider}, which loads later`);
    }
  }
  if (problems.length) {
    console.error([...new Set(problems)].join('\n'));
    throw new Error(`${new Set(problems).size} load-order problem(s); nothing written`);
  }
  if (dry) return { modules, order };
  const texts = new Map();
  for (const s of stmts) {
    if (s.file === HOOK) continue;
    let text = a.code.slice(s.start, s.end);
    if (s.decl) {
      const at = s.st.range[0] - s.start;
      text = text.slice(0, at) + 'export ' + text.slice(at);
    }
    if (!texts.has(s.module)) texts.set(s.module, []);
    texts.get(s.module).push(text);
  }
  for (const f of new Set(stmts.map((s) => s.file))) if (f !== HOOK && !modules.includes(`src/game/${f}`)) rmSync(join(ROOT, 'src/game', f));
  for (const [m, parts] of texts) {
    const from = dirname(m);
    const lines = importOrderOf(m).map((p) => {
      let rel = relative(from, p).replace(/\\/g, '/');
      if (!rel.startsWith('.')) rel = './' + rel;
      return `import { ${[...imports.get(m).get(p)].sort().join(', ')} } from '${rel}';`;
    });
    let body = parts.join('').replace(/^\n+/, '');
    const out = (lines.length ? lines.join('\n') + '\n' : '') + body + (body.endsWith('\n') ? '' : '\n');
    mkdirSync(join(ROOT, from), { recursive: true });
    writeFileSync(join(ROOT, m), out);
  }
  return { modules, order, entryOrder };
}

// For each statement: names of top-level bindings it reads while the page loads (directly, or inside functions it
// calls or references while loading).
export function loadTimeReads(a, stmts) {
  const fnStmt = new Map();
  for (const s of stmts) {
    if (s.st.type === 'FunctionDeclaration') fnStmt.set(s.names[0], s);
    if (s.st.type === 'VariableDeclaration') for (const d of s.st.declarations) if (d.init && /Function/.test(d.init.type)) fnStmt.set(d.id.name, s);
  }
  const at = (off) => stmts.find((s) => s.st.range[0] <= off && off < s.end);
  const deferred = (id, stop) => {
    for (let x = a.parents.get(id); x && x !== stop; x = a.parents.get(x))
      if (/Function/.test(x.type)) {
        const parent = a.parents.get(x);
        if (!(parent?.type === 'CallExpression' && parent.callee === x)) return true;
      }
    return false;
  };
  const direct = new Map(); // stmt -> Set(name) read at load time
  const inside = new Map(); // function stmt -> Set(name) referenced anywhere inside
  const sorted = [...stmts].sort((x, y) => x.st.range[0] - y.st.range[0]);
  const find = (off) => {
    let lo = 0,
      hi = sorted.length - 1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (sorted[m].end <= off) lo = m + 1;
      else if (sorted[m].st.range[0] > off) hi = m - 1;
      else return sorted[m];
    }
    return null;
  };
  void at;
  for (const v of a.top.variables)
    for (const r of v.references) {
      const s = find(r.identifier.range[0]);
      if (!s) continue;
      const isFn = s.st.type === 'FunctionDeclaration' || (s.st.type === 'VariableDeclaration' && s.st.declarations.every((d) => d.init && /Function/.test(d.init.type)));
      if (isFn) {
        if (!inside.has(s)) inside.set(s, new Set());
        inside.get(s).add(v.name);
      } else if (!deferred(r.identifier, s.st)) {
        if (!direct.has(s)) direct.set(s, new Set());
        direct.get(s).add(v.name);
      }
    }
  // Breadth-first through the functions a statement references while loading.
  const result = new Map();
  for (const [s, names] of direct) {
    const all = new Set(names);
    const queue = [...names].filter((n) => fnStmt.has(n));
    const seen = new Set(queue);
    while (queue.length) {
      const n = queue.pop();
      for (const m of inside.get(fnStmt.get(n)) || []) {
        all.add(m);
        if (fnStmt.has(m) && !seen.has(m)) {
          seen.add(m);
          queue.push(m);
        }
      }
    }
    for (const n of [...all]) if (fnStmt.has(n)) all.delete(n);
    result.set(s, all);
  }
  return result;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dry = process.argv.includes('--dry');
  const r = convert({ dry });
  console.log(`${dry ? 'would write' : 'wrote'} ${r.modules.length} modules`);
}
