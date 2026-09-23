// Rewrites every game module's import block from what it actually uses, and exports every top-level declaration.
// Imports are derived data: after moving code between modules, renaming, or using a function from another module,
// run `npm run fix-imports` instead of editing import lines by hand.
// Usage: node tools/fix-imports.mjs [--check]   (--check: change nothing, exit 1 if any module is out of date)
import * as acorn from 'acorn';
import * as eslintScope from 'eslint-scope';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import prettier from 'prettier';
import { pathToFileURL } from 'node:url';
import { ROOT, maskModule } from '../scripts/build.mjs';
import { analyze } from './scope.mjs';

// Files outside the whole-program view that import from it: the test hook.
const EXTRA = ['src/testing/hook.js'];
const LAYER = (f) => (f.startsWith('src/core/') ? 0 : f.startsWith('src/rooms/') ? 1 : f.startsWith('src/content/') ? 2 : 3);

// A generated type alias line (any such line is regenerated, wherever it sits).
const ALIAS = /^\/\*\* @typedef \{import\('\.{1,2}\/[^']+'\)\.([\w$]+)\} \1 \*\/\n/gm;
// The text of a {type} that starts at text[i] === '{' (braces nest), and where it ends.
const braced = (text, i) => {
  let depth = 0;
  for (let j = i; j < text.length; j++) {
    if (text[j] === '{') depth++;
    else if (text[j] === '}' && --depth === 0) return [text.slice(i + 1, j), j + 1];
  }
  return ['', text.length];
};
const jsdocs = (text) => text.match(/\/\*\*[\s\S]*?\*\//g) ?? [];
// Names a module defines with @typedef {...} Name or @callback Name.
function typedefsIn(text) {
  const names = [];
  for (const doc of jsdocs(text))
    for (const m of doc.matchAll(/@(typedef|callback)\s*/g)) {
      let at = m.index + m[0].length;
      if (m[1] === 'typedef' && doc[at] === '{') at = braced(doc, at)[1];
      const name = doc.slice(at).match(/^\s*([A-Za-z_$][\w$]*)/)?.[1];
      if (name) names.push(name);
    }
  return names;
}
// Capitalised names used inside JSDoc {type} expressions (not object keys, not after a dot, not in strings).
function typesUsedIn(text) {
  const used = new Set();
  for (const doc of jsdocs(text))
    for (let i = doc.indexOf('{'); i >= 0; i = doc.indexOf('{', i)) {
      const [type, end] = braced(doc, i);
      for (const m of type.replace(/'[^']*'|"[^"]*"/g, "''").matchAll(/(?<![\w$.])([A-Z][\w$]*)(?!\s*\??:)/g)) used.add(m[1]);
      i = end;
    }
  return used;
}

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
  // JSDoc types are imported the same way: a type named in a module's comments but defined (@typedef/@callback) in
  // another module gets a generated alias line after the imports: /** @typedef {import('./x.js').Name} Name */
  const typeHome = new Map(); // type name -> defining files
  for (const { f, text } of jobs)
    for (const name of typedefsIn(text.replace(ALIAS, ''))) typeHome.set(name, [...(typeHome.get(name) ?? []), f]);
  // Global types (src/**/*.d.ts: Player, Enemy, Mode...) need no alias.
  for (const d of readdirSync(join(ROOT, 'src'), { recursive: true }).filter((p) => String(p).endsWith('.d.ts')))
    for (const m of readFileSync(join(ROOT, 'src', String(d)), 'utf8').matchAll(/^(?:type|interface)\s+([\w$]+)/gm)) typeHome.delete(m[1]);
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
    body = body.replace(ALIAS, '');
    // Inline type imports (@param {import('./x.js').Name} a) become bare names, which the aliases below resolve,
    // so a path never goes stale when the type moves.
    body = body.replace(/\/\*\*[\s\S]*?\*\//g, (doc) =>
      doc.replace(/import\('\.{1,2}\/[^']+'\)\.([A-Za-z_$][\w$]*)/g, (m, name) => (typeHome.get(name)?.length === 1 ? name : m)),
    );
    const own = new Set(typedefsIn(body));
    const aliases = [...typesUsedIn(body)]
      .filter((t) => !own.has(t) && typeHome.has(t))
      .sort()
      .map((t) => {
        const homes = typeHome.get(t);
        if (homes.length > 1) throw new Error(`${f} uses type ${t}, which is defined in ${homes.join(' and ')}; rename one`);
        let rel = posix.relative(posix.dirname(f), homes[0]);
        if (!rel.startsWith('.')) rel = './' + rel;
        return `/** @typedef {import('${rel}').${t}} ${t} */\n`;
      });
    // Only the import block is formatted here; the rest of the file is `npm run format`'s job.
    const block = lines.length ? await prettier.format(lines.join('\n') + '\n', { ...config, filepath: join(ROOT, f) }) : '';
    const out = block + aliases.join('') + body;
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
