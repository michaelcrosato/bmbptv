import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const SOURCES = ['index.html', 'game.js', 'styles.css'];
const ASSET_REF = /assets\/[\w./-]+\.(?:mp3|wav|webp|png|jpg|ttf|woff2?)/g;

test('every referenced asset file exists and is non-empty', () => {
  const refs = new Set(SOURCES.flatMap((f) => readFileSync(f, 'utf8').match(ASSET_REF) ?? []));
  assert.ok(refs.size >= 37, `expected at least 37 asset references, found ${refs.size}`);
  for (const ref of refs) {
    assert.ok(statSync(ref).size > 0, `${ref} is empty`);
  }
});

test('no large base64 payloads were re-inlined into source files', () => {
  for (const f of SOURCES) {
    const blob = readFileSync(f, 'utf8').match(/base64,[A-Za-z0-9+/=]{2000,}/);
    assert.equal(blob, null, `${f} contains an inlined base64 payload; put it in assets/ instead`);
  }
});

test('index.html stays under 50 KB', () => {
  assert.ok(statSync('index.html').size < 50_000);
});
