import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import { readFileSync } from 'node:fs';
import { buildGame } from '../../scripts/build.mjs';

const { TUNING } = await import('../../src/sim/tuning.js');
const ast = acorn.parse(buildGame().code, { ecmaVersion: 'latest', sourceType: 'script' });
const calls = (name) => {
  const out = [];
  walk.full(
    ast,
    (n) => n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === name && out.push(n),
  );
  return out;
};
const isLiteral = (n) => n?.type === 'Literal' || (n?.type === 'UnaryExpression' && n.argument.type === 'Literal');

test('every dv(key) without an explicit default has its default in TUNING', () => {
  for (const c of calls('dv')) {
    const [k, f] = c.arguments;
    if (k.type !== 'Literal' || f) continue;
    assert.ok(Object.hasOwn(TUNING, k.value), `dv('${k.value}') has no TUNING entry in src/sim/tuning.js`);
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

// Each themed room's keys live only in its own tuning.js (a key written in two places would silently shadow one).
test("room tuning keys are written once, in their room's tuning.js", async () => {
  const shared = readFileSync('src/sim/tuning.js', 'utf8');
  assert.equal(/^\s*'(geo|gnt|halo|rob|tilt)\./m.test(shared), false, 'move room keys to src/rooms/<room>/tuning.js');
  for (const [room, prefix, name] of [
    ['geometry', 'geo', 'GEO_TUNING'],
    ['gauntlet', 'gnt', 'G_TUNING'],
    ['halo', 'halo', 'H_TUNING'],
    ['robotron', 'rob', 'R_TUNING'],
    ['tilt', 'tilt', 'T_TUNING'],
  ]) {
    const table = (await import(`../../src/rooms/${room}/tuning.js`))[name];
    for (const key of Object.keys(table))
      assert.ok(key.startsWith(prefix + '.'), `${room}/tuning.js: ${key} does not start with ${prefix}.`);
  }
});
