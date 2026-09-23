// The game is ES modules under src/, entered from src/main.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import * as acorn from 'acorn';

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(posix.join(d, f)) : [posix.join(d, f)]));
const MODULES = walk('src').filter((f) => f.endsWith('.js'));
const importsOf = (f) =>
  acorn
    .parse(readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' })
    .body.filter((s) => s.type === 'ImportDeclaration')
    .map((s) => posix.normalize(posix.join(dirname(f), s.source.value)));

test('every module is reachable from src/main.js (no dead modules)', () => {
  const seen = new Set();
  const stack = ['src/main.js', 'src/testing/hook.js'];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    stack.push(...importsOf(f));
  }
  assert.deepEqual(MODULES.filter((f) => !seen.has(f)), []);
});

// Data modules (src/core, src/content, src/rooms/*/data.js and tuning.js) import only other data modules. Game modules may read
// them while loading; they never read each other while loading, so the order modules load in cannot matter.
test('data modules import only data modules', () => {
  const isData = (f) => f.startsWith('src/core/') || f.startsWith('src/content/') || /^src\/rooms\/[^/]+\/(data|tuning)\.js$/.test(f);
  for (const f of MODULES.filter(isData))
    for (const dep of importsOf(f)) assert.ok(isData(dep), `${f} imports ${dep}, which is not a data module`);
});
