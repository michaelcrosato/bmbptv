// Joins src/game/*.js (in file-name order) into the one closure the page loads as /game.js.
// Usage: node scripts/build.mjs          -> write dist/game.js and dist/game.js.map
//        node scripts/build.mjs --check  -> also parse the result (syntax check)
//        node scripts/build.mjs --where 1234 -> which fragment line is dist/game.js line 1234
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const FRAGMENT_DIR = join(ROOT, 'src', 'game');
const HEAD = "(()=>{'use strict';\n";
const TAIL = '})();\n';

export function fragmentNames() {
  return readdirSync(FRAGMENT_DIR).filter((f) => /^\d{3}-[\w-]+\.js$/.test(f)).sort();
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function vlq(n) {
  let v = n < 0 ? (-n << 1) | 1 : n << 1;
  let out = '';
  do {
    let digit = v & 31;
    v >>>= 5;
    if (v) digit |= 32;
    out += B64[digit];
  } while (v);
  return out;
}

// Returns { code, map, lines } where lines[i] = { file, line } for dist line i+1 (1-based lines).
export function buildGame() {
  const names = fragmentNames();
  const parts = [HEAD];
  const lines = [{ file: null, line: 0 }];
  const mappings = [''];
  let prevSource = 0;
  let prevLine = 0;
  names.forEach((name, sourceIndex) => {
    let text = readFileSync(join(FRAGMENT_DIR, name), 'utf8');
    if (!text.endsWith('\n')) text += '\n';
    parts.push(text);
    const count = text.split('\n').length - 1;
    for (let i = 0; i < count; i++) {
      lines.push({ file: `src/game/${name}`, line: i + 1 });
      mappings.push(`A${vlq(sourceIndex - prevSource)}${vlq(i - prevLine)}A`);
      prevSource = sourceIndex;
      prevLine = i;
    }
  });
  parts.push(TAIL);
  const code = parts.join('');
  const map = JSON.stringify({ version: 3, file: 'game.js', sources: names.map((n) => `src/game/${n}`), names: [], mappings: mappings.join(';') });
  return { code, map, lines };
}

export function whereLine(distLine) {
  const { lines } = buildGame();
  const hit = lines[distLine - 1];
  return hit?.file ? `${hit.file}:${hit.line}` : `dist/game.js:${distLine} (wrapper)`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  if (args[0] === '--where') {
    console.log(whereLine(Number(args[1])));
  } else {
    const { code, map } = buildGame();
    mkdirSync(join(ROOT, 'dist'), { recursive: true });
    writeFileSync(join(ROOT, 'dist', 'game.js'), `${code}//# sourceMappingURL=game.js.map\n`);
    writeFileSync(join(ROOT, 'dist', 'game.js.map'), map);
    if (args.includes('--check')) {
      const acorn = await import('acorn');
      try {
        acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script' });
      } catch (e) {
        const { lines } = buildGame();
        const hit = lines[e.loc.line - 1];
        console.error(`Syntax error: ${e.message.replace(/ \(\d+:\d+\)$/, '')} at ${hit?.file ?? 'dist/game.js'}:${hit?.line ?? e.loc.line}:${e.loc.column + 1}`);
        process.exit(1);
      }
    }
    console.log(`Built dist/game.js from ${fragmentNames().length} fragments (${(code.length / 1024).toFixed(0)} KB).`);
  }
}
