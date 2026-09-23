// Stylesheet rules that keep the cascade predictable: every rule in a declared layer, no !important beyond the
// ratchet, no selector leaning on the always-on body classes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linkedStylesheets, parsePage } from '../../tools/lib/css-model.mjs';

const FILES = linkedStylesheets('.');
const read = (f) => readFileSync(f, 'utf8');
const model = parsePage(FILES, read);
const LAYERS = ['base', 'rooms', 'menus', 'overrides'];
const RATCHET = JSON.parse(read('.agent/ratchet.json'));

test('every rule sits in a cascade layer declared at the top of styles.css', () => {
  assert.equal(FILES[0], 'styles.css');
  const first = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '').trim();
  assert.ok(first.startsWith(`@layer ${LAYERS.join(', ')};`), `styles.css must start with @layer ${LAYERS.join(', ')};`);
  assert.deepEqual(model.layers, LAYERS, 'use only the declared layers (add a new one to the statement in styles.css first)');
  const loose = model.rules.filter((r) => !r.layer).map((r) => `${r.file}: ${r.selector}`);
  assert.deepEqual(loose, [], 'a rule outside @layer beats every layer; put it in its file\'s layer block');
});

test(`!important stays at or below the ratchet (${RATCHET.important})`, () => {
  const found = [...FILES, 'index.html'].flatMap((f) =>
    read(f)
      .split('\n')
      .flatMap((line, i) => (/!\s*important/i.test(line) ? [`${f}:${i + 1}`] : [])),
  );
  assert.ok(
    found.length <= RATCHET.important,
    `${found.length} !important (ratchet ${RATCHET.important}) at ${found.join(', ')}. ` +
      "A declaration that must beat earlier layers belongs in its file's @layer overrides block instead; " +
      'only a declaration that must beat a style attribute set by a script needs !important (then raise the ratchet and say why).',
  );
});

test('no selector depends on the always-on body classes menu-ui, host-show or arcade-ui', () => {
  const uses = model.rules.filter((r) => /\.(menu-ui|host-show|arcade-ui)(?![\w-])/.test(r.selector));
  assert.deepEqual(
    uses.map((r) => `${r.file}: ${r.selector}`),
    [],
    'these classes are on <body> on every screen; they only add specificity. Use the layer order instead.',
  );
});
