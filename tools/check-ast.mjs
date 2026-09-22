// Usage: npm run check:ast -- [--against <git-ref>]   (default HEAD)
// Proves a pure move/format refactor: the current build has the same syntax tree as the game at <ref>.
import { execFileSync } from 'node:child_process';
import { astEqual } from './ast-equal.mjs';
import { buildGame } from '../scripts/build.mjs';

const i = process.argv.indexOf('--against');
const ref = i >= 0 ? process.argv[i + 1] : 'HEAD';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });

function gameAt(ref) {
  const files = git('ls-tree', '--name-only', `${ref}:src/game`).split('\n').filter((f) => /^\d{3}-[\w-]+\.js$/.test(f)).sort();
  if (!files.length) return git('show', `${ref}:game.js`);
  return "(()=>{'use strict';\n" + files.map((f) => git('show', `${ref}:src/game/${f}`)).join('') + '})();\n';
}

let old;
try {
  old = gameAt(ref);
} catch {
  old = git('show', `${ref}:game.js`);
}
const diff = astEqual(old, buildGame().code);
if (diff) {
  console.error(`Syntax tree differs from ${ref} at ${diff.path}: ${JSON.stringify(diff.a)?.slice(0, 160)} vs ${JSON.stringify(diff.b)?.slice(0, 160)}`);
  process.exit(1);
}
console.log(`Syntax tree identical to ${ref}.`);
