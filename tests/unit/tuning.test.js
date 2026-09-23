import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import { readFileSync } from 'node:fs';
import { buildGame } from '../../scripts/build.mjs';

const TUNING = Function(readFileSync('src/game/015-tuning.js', 'utf8').replace('export const TUNING =', 'return'))();
const ast = acorn.parse(buildGame().code, { ecmaVersion: 'latest', sourceType: 'script' });
const calls = (name) => {
  const out = [];
  walk.full(ast, (n) => n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === name && out.push(n));
  return out;
};
const isLiteral = (n) => n?.type === 'Literal' || (n?.type === 'UnaryExpression' && n.argument.type === 'Literal');

test('every dv(key) without an explicit default has its default in TUNING', () => {
  for (const c of calls('dv')) {
    const [k, f] = c.arguments;
    if (k.type !== 'Literal' || f) continue;
    assert.ok(Object.hasOwn(TUNING, k.value), `dv('${k.value}') has no TUNING entry in src/game/015-tuning.js`);
  }
});

test('tuning defaults are written once: no literal default next to a TUNING key', () => {
  for (const c of calls('dv')) {
    const [k, f] = c.arguments;
    if (k.type === 'Literal' && Object.hasOwn(TUNING, k.value))
      assert.ok(!isLiteral(f), `dv('${k.value}', ...) repeats a literal default; TUNING already has it`);
  }
  for (const c of [...calls('devField'), ...calls('devChoice')]) {
    const [, k, , v] = c.arguments;
    if (k?.type === 'Literal' && Object.hasOwn(TUNING, k.value))
      assert.ok(!isLiteral(v), `dev panel field '${k.value}' repeats a literal default; use TUNING['${k.value}']`);
  }
});
