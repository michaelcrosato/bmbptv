// Small, exact source edits on src/game fragments, located by syntax tree (never by regex over code).
// Usage:
//   node tools/codemod.mjs rename-decl <name> <newName> [<name> <newName> ...]
//     Renames the top-level `function <name>(` declaration only; call sites keep calling <name>.
//   node tools/codemod.mjs fold-layer <fragment> <name> <declName> [<inner>]
//     Turns the override layer `name = function (...) {...};` in <fragment> into `function declName(...) {...}`.
//     If the layer was preceded by `const alias = name;`, that alias is deleted and uses of it inside the layer
//     call <inner> instead (required then).
//   node tools/codemod.mjs inspect <name> [...]
//     Where each top-level function is declared, how many return statements its own body has (not counting
//     nested functions) and whether it reads `arguments`: what decides if a layer can be inlined into it.
//   node tools/codemod.mjs replace-member <object> <prop> <replacement> [...]
//     Replaces every `object.prop` expression in all fragments with the identifier <replacement>.
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FRAGMENT_DIR, fragmentNames } from '../scripts/build.mjs';

const read = (file) => readFileSync(join(FRAGMENT_DIR, file), 'utf8');
const write = (file, code) => writeFileSync(join(FRAGMENT_DIR, file), code);
export function parse(code) {
  return acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowReturnOutsideFunction: true });
}
// Applies [start, end, text] edits from last to first.
export function applyEdits(code, edits) {
  for (const [s, e, t] of [...edits].sort((a, b) => b[0] - a[0])) code = code.slice(0, s) + t + code.slice(e);
  return code;
}

export function findDeclaration(name) {
  for (const file of fragmentNames()) {
    const code = read(file);
    for (const st of parse(code).body)
      if ((st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') && st.id.name === name) return { file, code, node: st };
  }
  return null;
}

export function renameDeclaration(name, newName) {
  const hit = findDeclaration(name);
  if (!hit) throw new Error(`no top-level declaration of ${name}`);
  if (findDeclaration(newName)) throw new Error(`${newName} is already declared`);
  const { file, code, node } = hit;
  write(file, applyEdits(code, [[node.id.start, node.id.end, newName]]));
  return `${file}:${node.loc.start.line}`;
}

// Finds the statement list (Program or function body) holding the layer, anywhere in the fragment.
function findLayer(ast, name) {
  let found = null;
  walk.fullAncestor(ast, (node, _s, ancestors) => {
    if (found || node.type !== 'ExpressionStatement') return;
    const ex = node.expression;
    if (ex.type === 'AssignmentExpression' && ex.left.type === 'Identifier' && ex.left.name === name && /Function/.test(ex.right.type)) {
      const parent = ancestors[ancestors.length - 2];
      found = { stmt: node, fn: ex.right, list: parent.body };
    }
  });
  return found;
}

export function foldLayer(file, name, declName, inner) {
  const code = read(file);
  const ast = parse(code);
  const layer = findLayer(ast, name);
  if (!layer) throw new Error(`no layer ${name} = function in ${file}`);
  const edits = [];
  const idx = layer.list.indexOf(layer.stmt);
  let alias = null;
  for (let i = idx - 1; i >= 0; i--) {
    const st = layer.list[i];
    if (st.type === 'VariableDeclaration' && st.declarations.length === 1 && st.declarations[0].init?.type === 'Identifier' && st.declarations[0].init.name === name) {
      alias = st.declarations[0].id.name;
      edits.push([st.start, st.end, '']);
      break;
    }
  }
  if (alias && !inner) throw new Error(`layer ${name} in ${file} calls alias ${alias}; pass <inner>`);
  const fn = layer.fn;
  if (fn.type === 'ArrowFunctionExpression') throw new Error('arrow layers are not supported');
  const params = code.slice(fn.params[0]?.start ?? fn.body.start, fn.params.length ? fn.params.at(-1).end : fn.body.start);
  let body = code.slice(fn.body.start, fn.body.end);
  if (alias) {
    const refs = [];
    walk.full(fn.body, (n) => {
      if (n.type === 'Identifier' && n.name === alias) refs.push([n.start - fn.body.start, n.end - fn.body.start, inner]);
    });
    body = applyEdits(body, refs);
  }
  const text = `function ${declName}(${fn.params.length ? params : ''}) ${body}`;
  edits.push([layer.stmt.start, layer.stmt.end, text]);
  write(file, applyEdits(code, edits).replace(/\n{3,}/g, '\n\n'));
  return `${file}:${layer.stmt.loc.start.line}${alias ? ` (alias ${alias} -> ${inner})` : ''}`;
}

export function replaceMember(object, prop, replacement) {
  let count = 0;
  for (const file of fragmentNames()) {
    const code = read(file);
    const edits = [];
    walk.full(parse(code), (n) => {
      if (n.type === 'MemberExpression' && !n.computed && n.object.type === 'Identifier' && n.object.name === object && n.property.name === prop)
        edits.push([n.start, n.end, replacement]);
    });
    if (edits.length) {
      write(file, applyEdits(code, edits));
      count += edits.length;
    }
  }
  return count;
}

if (process.argv[1]?.endsWith('codemod.mjs')) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'rename-decl') {
    for (let i = 0; i < rest.length; i += 2) console.log(`${rest[i]} -> ${rest[i + 1]} at ${renameDeclaration(rest[i], rest[i + 1])}`);
  } else if (cmd === 'fold-layer') {
    console.log(`folded ${rest[1]} -> function ${rest[2]} at ${foldLayer(...rest)}`);
  } else if (cmd === 'inspect') {
    for (const name of rest) {
      const hit = findDeclaration(name);
      if (!hit) {
        console.log(`${name}: no top-level declaration`);
        continue;
      }
      let returns = 0;
      let usesArguments = false;
      walk.recursive(hit.node.body, null, {
        Function() {},
        ReturnStatement(n, st, c) {
          returns++;
          if (n.argument) c(n.argument, st);
        },
        Identifier(n) {
          if (n.name === 'arguments') usesArguments = true;
        },
      });
      console.log(`${name.padEnd(22)} ${hit.file}:${hit.node.loc.start.line}  returns ${returns}${usesArguments ? '  USES arguments' : ''}`);
    }
  } else if (cmd === 'replace-member') {
    for (let i = 0; i < rest.length; i += 3) console.log(`${rest[i]}.${rest[i + 1]} -> ${rest[i + 2]}: ${replaceMember(rest[i], rest[i + 1], rest[i + 2])}`);
  } else {
    console.error('Usage: see the header of tools/codemod.mjs');
    process.exit(2);
  }
}
