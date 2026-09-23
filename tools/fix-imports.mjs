// Rewrites every game module's import block from what it actually uses, and exports every top-level declaration.
// Imports are derived data: after moving code between modules, renaming, or using a function from another module,
// run `npm run fix-imports` instead of editing import lines by hand.
// Usage: node tools/fix-imports.mjs [--check]   (--check: change nothing, exit 1 if any module is out of date)
import * as acorn from 'acorn';
import * as eslintScope from 'eslint-scope';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import prettier from 'prettier';
import { pathToFileURL } from 'node:url';
import { ROOT, maskModule } from '../scripts/build.mjs';
import { analyze } from './scope.mjs';

// Files outside the whole-program view that import from it: the test hook.
const EXTRA = ['src/testing/hook.js'];
const LAYER = (f) => (f.startsWith('src/core/') ? 0 : f.startsWith('src/rooms/') ? 1 : f.startsWith('src/content/') ? 2 : 3);

export async function fixImports({ check = false } = {}) {
  const config = await prettier.resolveConfig(join(ROOT, 'src/main.js'));
  const a = analyze();
  const home = new Map(); // top-level variable -> file
  for (const v of a.top.variables) home.set(v, a.where(v.defs[0].name.range[0]).file);
  const needs = new Map(a.files.map((f) => [f, new Map()])); // file -> provider -> Set(name)
  for (const v of a.top.variables)
    for (const r of v.references) {
      const f = a.where(r.identifier.range[0]).file;
      const provider = home.get(v);
      if (f === provider) continue;
      const m = needs.get(f);
      if (!m.has(provider)) m.set(provider, new Set());
      m.get(provider).add(v.name);
    }
  const exporter = new Map([...home].map(([v, f]) => [v.name, f]));
  const jobs = a.files.map((f, i) => ({ f, text: a.texts[i], exportBare: true }));
  for (const f of EXTRA) {
    const text = readFileSync(join(ROOT, f), 'utf8');
    const ast = acorn.parse(maskModule(text), { ecmaVersion: 'latest', sourceType: 'module', ranges: true });
    const m = new Map();
    for (const r of eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' }).globalScope.through) {
      const p = exporter.get(r.identifier.name);
      if (!p) continue;
      if (!m.has(p)) m.set(p, new Set());
      m.get(p).add(r.identifier.name);
    }
    needs.set(f, m);
    jobs.push({ f, text, exportBare: false });
  }
  const stale = [];
  for (const { f, text, exportBare } of jobs) {
    const ast = acorn.parse(text, { ecmaVersion: 'latest', sourceType: 'module' });
    const imports = ast.body.filter((s) => s.type === 'ImportDeclaration');
    const lines = [...needs.get(f)]
      .sort(([x], [y]) => LAYER(x) - LAYER(y) || (x < y ? -1 : 1))
      .map(([p, names]) => {
        let rel = posix.relative(posix.dirname(f), p);
        if (!rel.startsWith('.')) rel = './' + rel;
        return `import { ${[...names].sort().join(', ')} } from '${rel}';`;
      });
    // Body: everything after the leading imports, with `export` added to bare top-level declarations.
    const bodyStart = imports.length ? imports.at(-1).end : 0;
    let body = text.slice(bodyStart).replace(/^\n/, '');
    const shift = text.slice(bodyStart).length - body.length;
    for (const st of exportBare ? [...ast.body].reverse() : []) {
      if (!['FunctionDeclaration', 'ClassDeclaration', 'VariableDeclaration'].includes(st.type)) continue;
      const at = st.start - bodyStart - shift;
      body = body.slice(0, at) + 'export ' + body.slice(at);
    }
    // Only the import block is formatted here; the rest of the file is `npm run format`'s job.
    const block = lines.length ? await prettier.format(lines.join('\n') + '\n', { ...config, filepath: join(ROOT, f) }) : '';
    const out = block + body;
    if (out !== text) {
      stale.push(f);
      if (!check) writeFileSync(join(ROOT, f), out);
    }
  }
  return stale;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const check = process.argv.includes('--check');
  const stale = await fixImports({ check });
  if (check && stale.length) {
    console.error(`Imports out of date in: ${stale.join(', ')}\nRun: npm run fix-imports`);
    process.exit(1);
  }
  console.log(stale.length ? `${check ? 'Out of date' : 'Updated'}: ${stale.join(', ')}` : 'Imports are up to date.');
}
