// The stylesheet model behind tools/cascade-check.mjs decides which declaration wins; these pin the rules it relies on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cascadeKey,
  cmpKey,
  evalMedia,
  linkedStylesheets,
  parseCss,
  parsePage,
  prepareAlternative,
  specificity,
} from '../../tools/lib/css-model.mjs';

test('specificity follows the CSS rules (ids, classes/attributes/pseudo-classes, types)', () => {
  const cases = {
    '#a .b c': [1, 1, 1],
    'body.menu-ui #titleOverlay .show-button:hover': [1, 3, 1],
    '.a:is(button,#x,input)': [1, 1, 0],
    '.a:where(#x)': [0, 1, 0],
    'li:nth-child(2)': [0, 1, 1],
    '.a:not(:first-child)::marker': [0, 2, 1],
    'div:before': [0, 0, 2],
    '[hidden]': [0, 1, 0],
    '*': [0, 0, 0],
  };
  for (const [sel, spec] of Object.entries(cases)) assert.deepEqual(specificity(sel), spec, sel);
});

test('selector alternatives separate the pseudo-element and the hover/focus conditions', () => {
  assert.deepEqual(prepareAlternative('.menu-details summary::marker'), {
    match: '.menu-details summary',
    pseudo: 'marker',
    conds: [],
    spec: [0, 1, 2],
  });
  const hover = prepareAlternative('.a:hover .b:focus-visible');
  assert.equal(hover.match, '.a:is(*) .b:is(*)');
  assert.deepEqual(hover.conds, ['hover@.a', 'focus-visible@self']);
});

test('layered and important declarations rank as in CSS Cascade 5', () => {
  const key = (c) => cascadeKey({ spec: [0, 0, 0], order: 0, ...c }, 3);
  // Unlayered normal beats any layer, whatever the specificity.
  assert.ok(cmpKey(key({ layer: null }), key({ layer: 2, spec: [9, 0, 0] })) > 0);
  // Important: the first layer wins, unlayered loses to every layer.
  assert.ok(cmpKey(key({ layer: 0, important: true }), key({ layer: 2, important: true })) > 0);
  assert.ok(cmpKey(key({ layer: null, important: true }), key({ layer: 2, important: true })) < 0);
  // Inline normal beats author normal but loses to author important.
  assert.ok(cmpKey(key({ inline: true }), key({ layer: null, spec: [9, 9, 9] })) > 0);
  assert.ok(cmpKey(key({ inline: true }), key({ important: true, layer: null })) < 0);
});

test('media queries evaluate width, height, aspect, pointer and motion', () => {
  const env = { w: 390, h: 844, pointer: 'coarse', reduce: false };
  assert.equal(evalMedia('(max-width:480px)', env), true);
  assert.equal(evalMedia('(min-width:600px) and (max-height:560px)', env), false);
  assert.equal(evalMedia('(max-width:900px),(max-height:560px)', env), true);
  assert.equal(evalMedia('(pointer: coarse)', env), true);
  assert.equal(evalMedia('(orientation:landscape) and (max-height:540px)', env), false);
  assert.equal(evalMedia('(prefers-reduced-motion:reduce)', env), false);
});

test('the parser keeps source positions and reads every linked stylesheet', () => {
  const text = '@layer a, b;\n@layer b { .x { color: red !important; margin:0 } }\n@media (max-width: 600px) { .y{top:0} }';
  const model = parseCss(text, 't.css');
  assert.deepEqual(model.layers, ['a', 'b']);
  const [x, y] = model.rules;
  assert.equal(text.slice(x.selStart, x.selEnd), '.x');
  assert.equal(x.layer, 'b');
  assert.deepEqual(
    x.decls.map((d) => [d.prop, d.value, d.important, text.slice(d.start, d.end)]),
    [
      ['color', 'red', true, 'color: red !important'],
      ['margin', '0', false, 'margin:0'],
    ],
  );
  assert.deepEqual(y.media, ['(max-width: 600px)']);
  const page = parsePage(linkedStylesheets('.'), (f) => readFileSync(f, 'utf8'));
  assert.ok(page.rules.length > 1000);
});
