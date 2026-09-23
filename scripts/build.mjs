// The game's modules read as ONE program, for the tools and unit tests that analyze the whole game at once
// (the page itself is built by Vite: `npm run build`). Top-level names are unique across src/, so the modules
// concatenate into a valid script once their import declarations and `export` keywords are blanked out with spaces
// (every character keeps its offset, so an offset maps straight back to a file).
// Usage: node scripts/build.mjs --check   -> parse the whole program (syntax errors, duplicate top-level names)
import * as acorn from 'acorn';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const HEAD = "(()=>{'use strict';\n";
const TAIL = '})();\n';
// Data layers first (core, room data, content), then the rest of the game in path order.
const LAYERS = ['src/core/', 'src/rooms/', 'src/content/'];

// Every game module, data layers first (src/main.js and the test hook are not part of the program).
export function gameFiles() {
  const walk = (d) =>
    readdirSync(join(ROOT, d)).flatMap((f) => (statSync(join(ROOT, d, f)).isDirectory() ? walk(posix.join(d, f)) : [posix.join(d, f)]));
  const rank = (f) => {
    const layer = LAYERS.findIndex((l) => f.startsWith(l));
    return layer >= 0 ? layer : f === 'src/main.js' || f.startsWith('src/testing/') ? -1 : LAYERS.length;
  };
  return walk('src')
    .filter((f) => f.endsWith('.js') && rank(f) >= 0)
    .sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
}

const blank = (s) => s.replace(/[^\n]/g, ' ');
export function maskModule(text) {
  const ast = acorn.parse(text, { ecmaVersion: 'latest', sourceType: 'module' });
  let out = text;
  for (const st of [...ast.body].reverse()) {
    if (st.type === 'ImportDeclaration') out = out.slice(0, st.start) + blank(out.slice(st.start, st.end)) + out.slice(st.end);
    else if (st.type === 'ExportNamedDeclaration' && st.declaration) {
      const at = st.start;
      out = out.slice(0, at) + '      ' + ' ' + out.slice(at + 'export '.length);
    }
  }
  return out;
}

export function buildGame() {
  const files = gameFiles();
  const texts = [];
  const starts = [];
  const lines = [{ file: null, line: 0 }]; // lines[i] = where line i+1 of the program comes from
  let code = HEAD;
  for (const f of files) {
    let t = readFileSync(join(ROOT, f), 'utf8');
    if (!t.endsWith('\n')) t += '\n';
    texts.push(t);
    starts.push(code.length);
    code += maskModule(t);
    const count = t.split(/\n/).length - 1;
    for (let i = 0; i < count; i++) lines.push({ file: f, line: i + 1 });
  }
  code += TAIL;
  return { code, files, texts, starts, lines };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href && process.argv.includes('--check')) {
  const { code, files } = buildGame();
  acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script' });
  console.log(`${files.length} modules parse as one program.`);
}
