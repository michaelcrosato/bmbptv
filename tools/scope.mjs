// Scope-aware edits across all src/game fragments: every reference is resolved by eslint-scope on the joined
// closure, so shadowed locals with the same name are never touched.
// Usage:
//   node tools/scope.mjs lets                         top-level `let`s: fragment, reassigned?, initializer
//   node tools/scope.mjs refs <name>                  every reference to a top-level binding, by fragment
//   node tools/scope.mjs rename <old> <new> [...]     rename top-level bindings and all their references
//   node tools/scope.mjs contain <container> <name...>
//     Moves top-level `let`s into the object `container` (declared by hand beforehand, before any use):
//     every reference `x` becomes `container.x`; `let x = <trivial>;` is deleted (the container literal must list
//     `x` with that value), `let x = <expr>;` becomes `container.x = <expr>;` in place (same evaluation order).
import * as acorn from 'acorn';
import * as eslintScope from 'eslint-scope';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { FRAGMENT_DIR, fragmentNames } from '../scripts/build.mjs';

const HEAD = "(()=>{'use strict';\n";

export function analyze() {
  const files = fragmentNames();
  const texts = files.map((f) => {
    const t = readFileSync(join(FRAGMENT_DIR, f), 'utf8');
    return t.endsWith('\n') ? t : t + '\n';
  });
  const starts = [];
  let code = HEAD;
  texts.forEach((t, i) => {
    starts.push(code.length);
    // WHY: the test hook's direct eval makes every enclosing scope dynamic, which stops eslint-scope resolving
    // anything; `evaI(` has the same length, so offsets are unchanged.
    code += files[i] === '999-test-hook.js' ? t.replace(/\beval\(/g, 'evaI(') : t;
  });
  code += '})();\n';
  const comments = [];
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', ranges: true, onComment: comments });
  const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'script' });
  const iife = ast.body[0].expression.callee;
  const top = sm.acquire(iife);
  const parents = new Map();
  (function link(node, parent) {
    parents.set(node, parent);
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (Array.isArray(v)) for (const c of v) c && typeof c.type === 'string' && link(c, node);
      else if (v && typeof v.type === 'string' && k !== 'parent') link(v, node);
    }
  })(ast, null);
  const where = (offset) => {
    let i = starts.length - 1;
    while (starts[i] > offset) i--;
    return { index: i, file: files[i], offset: offset - starts[i] };
  };
  const line = (offset) => {
    const w = where(offset);
    return `${w.file}:${texts[w.index].slice(0, w.offset).split('\n').length}`;
  };
  return { files, texts, starts, code, ast, sm, top, parents, where, line, comments };
}

const isTrivial = (n) =>
  !n ||
  n.type === 'Literal' ||
  (n.type === 'UnaryExpression' && n.argument.type === 'Literal') ||
  (n.type === 'TemplateLiteral' && n.expressions.length === 0) ||
  (n.type === 'ArrayExpression' && n.elements.every((e) => e && isTrivial(e))) ||
  (n.type === 'ObjectExpression' && n.properties.every((p) => p.type === 'Property' && !p.computed && isTrivial(p.value))) ||
  (n.type === 'NewExpression' && n.callee.type === 'Identifier' && ['Set', 'Map'].includes(n.callee.name) && n.arguments.length === 0) ||
  (n.type === 'Identifier' && n.name === 'undefined');

function topLets(a) {
  return a.top.variables.filter((v) => v.defs[0]?.type === 'Variable' && v.defs[0].parent.kind === 'let');
}

export function applyAll(a, edits) {
  const byFile = new Map();
  for (const [s, e, t] of edits) {
    const w = a.where(s);
    if (a.where(e - 1).index !== w.index) throw new Error(`edit spans fragments at ${a.line(s)}`);
    (byFile.get(w.index) || byFile.set(w.index, []).get(w.index)).push([s - a.starts[w.index], e - a.starts[w.index], t]);
  }
  for (const [i, list] of byFile) {
    list.sort((x, y) => y[0] - x[0]);
    for (let k = 1; k < list.length; k++) if (list[k][1] > list[k - 1][0]) throw new Error(`overlapping edits in ${a.files[i]}`);
    let t = a.texts[i];
    for (const [s, e, r] of list) t = t.slice(0, s) + r + t.slice(e);
    writeFileSync(join(FRAGMENT_DIR, a.files[i]), t);
  }
  return [...byFile.keys()].map((i) => a.files[i]);
}

// Edits that make identifier `id` (a reference, not a declaration) read `text` instead.
function replaceRef(a, id, name, text) {
  const parent = a.parents.get(id);
  if (parent.type === 'Property' && parent.shorthand) {
    if (parent.value === id) return [parent.range[0], parent.range[1], `${name}: ${text}`];
    if (parent.value.type === 'AssignmentPattern' && parent.value.left === id)
      return [parent.range[0], parent.range[1], `${name}: ${text} = ${a.code.slice(...parent.value.right.range)}`];
  }
  if (parent.type === 'ExportSpecifier') throw new Error(`export specifier at ${a.line(id.range[0])}`);
  return [id.range[0], id.range[1], text];
}

function shadowed(a, scope, name) {
  for (let s = scope; s && s !== a.top; s = s.upper) if (s.set.has(name)) return s;
  return null;
}

function contain(container, names) {
  const a = analyze();
  const lets = new Map(topLets(a).map((v) => [v.name, v]));
  const edits = [];
  const declEdits = new Map(); // VariableDeclaration -> Map(declarator -> 'drop' | 'assign')
  const hoisted = [];
  for (const name of names) {
    const v = lets.get(name);
    if (!v) throw new Error(`${name} is not a top-level let`);
    const def = v.defs[0];
    for (const ref of v.references) {
      if (ref.identifier === def.name) continue;
      const s = shadowed(a, ref.from, container);
      if (s) throw new Error(`${container} is shadowed where ${name} is used: ${a.line(ref.identifier.range[0])}`);
      edits.push(replaceRef(a, ref.identifier, name, `${container}.${name}`));
    }
    const decl = def.parent;
    if (!declEdits.has(decl)) declEdits.set(decl, new Map());
    const trivial = isTrivial(def.node.init);
    declEdits.get(decl).set(def.node, trivial ? 'drop' : 'assign');
    if (trivial) hoisted.push(`${name}: ${def.node.init ? a.code.slice(...def.node.init.range) : 'undefined'}`);
  }
  for (const [decl, map] of declEdits) {
    const out = [];
    let keep = [];
    const flush = () => {
      if (keep.length) out.push(`let ${keep.join(', ')};`);
      keep = [];
    };
    for (const d of decl.declarations) {
      const how = map.get(d);
      if (!how) keep.push(a.code.slice(...d.range));
      else if (how === 'assign') {
        flush();
        out.push(`${container}.${d.id.name} = ${a.code.slice(...d.init.range)};`);
      }
    }
    flush();
    const inner = a.comments.filter((c) => c.start > decl.range[0] && c.end < decl.range[1] && !decl.declarations.some((d) => c.start >= d.range[0] && c.end <= d.range[1]));
    if (inner.length) throw new Error(`comments between declarators at ${a.line(decl.range[0])}; move them first`);
    // A declaration whose declarators all went into the literal leaves nothing behind (including its line).
    let [s, e] = decl.range;
    if (!out.length) {
      const ls = a.code.lastIndexOf('\n', s - 1) + 1;
      if (/^\s*$/.test(a.code.slice(ls, s)) && a.code[e] === '\n') [s, e] = [ls, e + 1];
    }
    edits.push([s, e, out.join('\n')]);
  }
  const changed = applyAll(a, edits);
  console.log(`contain ${container}: ${names.length} bindings, ${edits.length} edits in ${changed.length} fragments`);
  if (hoisted.length) console.log(`Add to the ${container} literal:\n  ${hoisted.join(',\n  ')},`);
}

function rename(pairs) {
  const a = analyze();
  const edits = [];
  for (const [from, to] of pairs) {
    const v = a.top.set.get(from);
    if (!v) throw new Error(`${from} is not a top-level binding`);
    if (a.top.set.has(to)) throw new Error(`${to} already exists`);
    for (const def of v.defs) edits.push([def.name.range[0], def.name.range[1], to]);
    for (const ref of v.references) {
      if (v.defs.some((d) => d.name === ref.identifier)) continue;
      const s = shadowed(a, ref.from, to);
      if (s) throw new Error(`${to} is shadowed where ${from} is used: ${a.line(ref.identifier.range[0])}`);
      edits.push(replaceRef(a, ref.identifier, from, to));
    }
  }
  const changed = applyAll(a, edits);
  console.log(`renamed ${pairs.length} bindings: ${edits.length} edits in ${changed.length} fragments`);
}

const main = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;
const [cmd, ...args] = main ? process.argv.slice(2) : [];

if (cmd === 'lets') {
  const a = analyze();
  for (const v of topLets(a)) {
    const def = v.defs[0];
    const writers = new Set(v.references.filter((r) => r.isWrite() && r.identifier !== def.name).map((r) => a.where(r.identifier.range[0]).file));
    const readers = new Set(v.references.filter((r) => r.isRead()).map((r) => a.where(r.identifier.range[0]).file));
    const init = def.node.init ? a.code.slice(...def.node.init.range).replace(/\s+/g, ' ').slice(0, 60) : '';
    console.log([v.name, a.where(def.name.range[0]).file, writers.size ? 'reassigned:' + [...writers].join(',') : 'never-reassigned', 'readers:' + readers.size, isTrivial(def.node.init) ? 'trivial' : 'computed', init].join('\t'));
  }
} else if (cmd === 'refs') {
  const a = analyze();
  const v = a.top.set.get(args[0]);
  if (!v) throw new Error(`${args[0]} is not a top-level binding`);
  const count = {};
  for (const r of v.references) {
    const f = a.where(r.identifier.range[0]).file;
    count[f] = (count[f] || 0) + 1;
  }
  console.log(count);
} else if (cmd === 'rename') {
  const pairs = [];
  for (let i = 0; i < args.length; i += 2) pairs.push([args[i], args[i + 1]]);
  rename(pairs);
} else if (cmd === 'contain') contain(args[0], args.slice(1));
else if (cmd) {
  console.error('unknown command ' + cmd);
  process.exit(1);
}
