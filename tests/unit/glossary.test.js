import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import { existsSync, readFileSync } from 'node:fs';
import { buildGame } from '../../scripts/build.mjs';

const glossary = JSON.parse(readFileSync('.agent/glossary.json', 'utf8'));
const TUNING = Function(readFileSync('src/game/015-tuning.js', 'utf8').replace('export const TUNING =', 'return'))();
const ast = acorn.parse(buildGame().code, { ecmaVersion: 'latest', sourceType: 'script' });

// WHY: a few keys keep their default beside the call (dv('player.speed', p.speed)) or live only in the dev
// panel (devField(g, 'boss.hp', ...)); a key written literally in one of these calls exists too.
const readByName = new Set();
const tables = new Map();
const assigned = [];
walk.full(ast, (n) => {
  if (n.type === 'CallExpression' && n.callee.type === 'Identifier') {
    const at = { dv: 0, houseTell: 0, devField: 1, devChoice: 1 }[n.callee.name];
    if (at !== undefined && n.arguments[at]?.type === 'Literal') readByName.add(n.arguments[at].value);
  }
  if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && n.init?.type === 'ObjectExpression') tables.set(n.id.name, n.init);
  if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && n.left.object.type === 'Identifier' && !n.left.computed)
    assigned.push([n.left.object.name, n.left.property.name]);
});
const ids = (name) => {
  const out = new Set(assigned.filter(([t]) => t === name).map(([, k]) => k));
  for (const prop of tables.get(name)?.properties || [])
    if (prop.type === 'SpreadElement') ids(prop.argument.name).forEach((k) => out.add(k));
    else out.add(prop.key.name ?? String(prop.key.value));
  return out;
};
// Keys built at runtime from a data-table id: the id must name a real entry of that table.
const RUNTIME = [
  [/^halo\.weapon\.([^.]+)\.[^.]+$/, ['H_GUNS']],
  [/^weapon\.([^.]+)\.[^.]+$/, ['WEAPONS']],
  [/^enemy\.([^.]+)\.[^.]+$/, ['ENEMY_SPECS']],
  [/^room\.([^.]+)\.[^.]+$/, ['ROOMS', 'SECRETS']],
  [/^gnt\.([^.]+)\.[^.]+$/, ['G_HEROES']],
  [/^vehicle\.([^.]+)\.drive$/, ['VEHICLE_STATS']],
];
const runtimeKey = (key) =>
  RUNTIME.some(([re, names]) => {
    const id = key.match(re)?.[1];
    return id !== undefined && names.some((t) => ids(t).has(id));
  });

test('every glossary entry has the documented shape', () => {
  for (const [term, info] of Object.entries(glossary)) {
    assert.equal(term, term.toLowerCase(), `glossary term "${term}" must be lowercase`);
    assert.deepEqual(Object.keys(info).sort(), ['code', 'files', 'means', 'tuning'], `glossary "${term}" needs exactly code, files, means, tuning`);
    for (const field of ['code', 'files', 'tuning']) assert.ok(Array.isArray(info[field]), `glossary "${term}".${field} must be an array`);
  }
});

test('every tuning key in the glossary exists', () => {
  for (const [term, info] of Object.entries(glossary))
    for (const key of info.tuning)
      assert.ok(
        Object.hasOwn(TUNING, key) || readByName.has(key) || runtimeKey(key),
        `glossary "${term}": tuning key '${key}' is not in TUNING (src/game/015-tuning.js), not read by name, and not a runtime key of a real table entry`,
      );
});

test('every file in the glossary exists', () => {
  for (const [term, info] of Object.entries(glossary))
    for (const file of info.files) assert.ok(existsSync(file), `glossary "${term}": file ${file} does not exist`);
});
