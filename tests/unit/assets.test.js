import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { sep } from 'node:path';

const SOURCES = [
  'index.html',
  'styles.css',
  ...readdirSync('css').map((f) => `css/${f}`),
  ...readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`.split(sep).join('/')),
];
const ASSET_REF = /assets\/[\w./-]+\.(?:mp3|wav|webp|png|jpg|ttf|woff2?)/g;
const MEDIA = /\.(?:mp3|wav|webp|png|jpg|ttf|woff2?)$/;

const refs = new Set(SOURCES.flatMap((f) => readFileSync(f, 'utf8').match(ASSET_REF) ?? []));

test('every referenced asset file exists and is non-empty', () => {
  assert.ok(refs.size > 0, 'no asset references found; has the reference pattern gone stale?');
  for (const ref of refs) {
    assert.ok(statSync(ref).size > 0, `${ref} is empty`);
  }
});

test('every media file in assets/ is used by the game', () => {
  const files = readdirSync('assets', { recursive: true })
    .map((f) => `assets/${f.split(sep).join('/')}`)
    .filter((f) => MEDIA.test(f));
  const unused = files.filter((f) => !refs.has(f));
  assert.deepEqual(unused, [], 'unused asset files make the project bigger; delete them or reference them');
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
