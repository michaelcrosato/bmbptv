// Small, exact source edits on src/game fragments, located by syntax tree (never by regex over code).
// Usage: node tools/codemod.mjs rename-decl <name> <newName> [<name> <newName> ...]
//   Renames the top-level `function <name>(` declaration only; call sites keep calling <name>.
import * as acorn from 'acorn';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FRAGMENT_DIR, fragmentNames } from '../scripts/build.mjs';

export function parseFragment(file) {
  const code = readFileSync(join(FRAGMENT_DIR, file), 'utf8');
  return { code, ast: acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowReturnOutsideFunction: true }) };
}

export function findDeclaration(name) {
  for (const file of fragmentNames()) {
    const { code, ast } = parseFragment(file);
    for (const st of ast.body)
      if ((st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') && st.id.name === name) return { file, code, node: st };
  }
  return null;
}

export function renameDeclaration(name, newName) {
  const hit = findDeclaration(name);
  if (!hit) throw new Error(`no top-level declaration of ${name}`);
  if (findDeclaration(newName)) throw new Error(`${newName} is already declared`);
  const { file, code, node } = hit;
  const id = node.id;
  writeFileSync(join(FRAGMENT_DIR, file), code.slice(0, id.start) + newName + code.slice(id.end));
  return `${file}:${node.loc.start.line}`;
}

if (process.argv[1]?.endsWith('codemod.mjs')) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'rename-decl') {
    for (let i = 0; i < rest.length; i += 2) console.log(`${rest[i]} -> ${rest[i + 1]} at ${renameDeclaration(rest[i], rest[i + 1])}`);
  } else {
    console.error('Usage: node tools/codemod.mjs rename-decl <name> <newName> [...]');
    process.exit(2);
  }
}
