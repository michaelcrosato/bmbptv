// Finds runtime overrides in the built game: reassigning a declared function, aliasing one (const old = fn),
// and patching a function-valued member of a top-level object (audio.stopVoice = ...).
// Usage: npm run check:overrides            -> list them; exit 1 if there are more than the allowed count
//        npm run check:overrides -- --json  -> machine-readable list
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import { readFileSync } from 'node:fs';
import { buildGame } from '../scripts/build.mjs';

// The ratchet: the number may only go down. It becomes 0 when every override has been folded.
const ALLOWED = JSON.parse(readFileSync(new URL('../.agent/ratchet.json', import.meta.url), 'utf8')).overrides;

export function findOverrides() {
  const { code, lines } = buildGame();
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
  const top = ast.body[0].expression.callee.body.body;
  const topFunctions = new Set(top.filter((s) => s.type === 'FunctionDeclaration').map((s) => s.id.name));
  const topObjects = new Map(); // name -> Set of function-valued keys
  const classMethods = new Map(
    top.filter((s) => s.type === 'ClassDeclaration').map((c) => [c.id.name, new Set(c.body.body.filter((m) => m.type === 'MethodDefinition').map((m) => m.key.name))]),
  );
  for (const s of top) {
    if (s.type === 'VariableDeclaration')
      for (const d of s.declarations)
        if (d.id.type === 'Identifier' && d.init?.type === 'NewExpression' && classMethods.has(d.init.callee.name)) topObjects.set(d.id.name, classMethods.get(d.init.callee.name));
  }
  for (const s of top) {
    if (s.type !== 'VariableDeclaration') continue;
    for (const d of s.declarations) {
      if (d.id.type !== 'Identifier' || d.init?.type !== 'ObjectExpression') continue;
      const keys = new Set();
      for (const p of d.init.properties) {
        if (p.type !== 'Property' || p.computed) continue;
        const key = p.key.name ?? p.key.value;
        if (p.method || /Function/.test(p.value.type)) keys.add(key);
      }
      topObjects.set(d.id.name, keys);
    }
  }
  const at = (node) => {
    const hit = lines[node.loc.start.line - 1];
    return hit?.file ? `${hit.file}:${hit.line}` : `dist:${node.loc.start.line}`;
  };
  const declaresLocally = (fn, name) => {
    const params = fn.params ?? [];
    const names = new Set();
    const collect = (p) => {
      if (!p) return;
      if (p.type === 'Identifier') names.add(p.name);
      else if (p.type === 'AssignmentPattern') collect(p.left);
      else if (p.type === 'RestElement') collect(p.argument);
      else if (p.type === 'ObjectPattern') p.properties.forEach((q) => collect(q.value ?? q.argument));
      else if (p.type === 'ArrayPattern') p.elements.forEach(collect);
    };
    params.forEach(collect);
    if (fn.body?.type === 'BlockStatement') {
      for (const s of fn.body.body) {
        if (s.type === 'FunctionDeclaration') names.add(s.id.name);
        if (s.type === 'VariableDeclaration') s.declarations.forEach((d) => collect(d.id));
      }
    }
    return names.has(name);
  };
  const shadowed = (ancestors, name) =>
    ancestors.slice(0, -1).some((a, i) => i > 3 && /Function/.test(a.type) && declaresLocally(a, name));

  const found = [];
  walk.fullAncestor(ast, (node, _s, ancestors) => {
    if (node.type === 'AssignmentExpression' && node.left.type === 'Identifier' && topFunctions.has(node.left.name)) {
      if (!shadowed(ancestors, node.left.name)) found.push({ kind: 'reassign', name: node.left.name, at: at(node), start: node.start, end: node.end });
    } else if (node.type === 'VariableDeclarator' && node.init?.type === 'Identifier' && topFunctions.has(node.init.name)) {
      if (!shadowed(ancestors, node.init.name)) found.push({ kind: 'alias', name: node.init.name, as: node.id.name, at: at(node) });
    } else if (
      node.type === 'AssignmentExpression' &&
      node.left.type === 'MemberExpression' &&
      !node.left.computed &&
      node.left.object.type === 'Identifier' &&
      topObjects.get(node.left.object.name)?.has(node.left.property.name)
    ) {
      found.push({ kind: 'method-patch', name: `${node.left.object.name}.${node.left.property.name}`, at: at(node), start: node.start, end: node.end });
    }
  });
  return { found, allowed: ALLOWED };
}

if (process.argv[1]?.endsWith('check-overrides.mjs')) {
  const { found, allowed } = findOverrides();
  const layers = found.filter((f) => f.kind !== 'alias');
  if (process.argv.includes('--json')) console.log(JSON.stringify(found, null, 1));
  else if (!process.argv.includes('--quiet')) for (const f of found) console.log(`${f.kind.padEnd(12)} ${f.name}${f.as ? ` as ${f.as}` : ''}  ${f.at}`);
  console.log(`${layers.length} override layers/patches (${found.length - layers.length} aliases); allowed ${allowed}.`);
  if (layers.length > allowed) {
    console.error(`New runtime override(s). Put the behavior in the function itself (or a named step it calls) instead of reassigning it.`);
    process.exit(1);
  }
}
