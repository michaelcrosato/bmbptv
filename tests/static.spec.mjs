// Fast checks that need no browser: the code parses, every referenced file exists,
// every asset file is used, and assets stay out of the code.
import {test, expect} from '@playwright/test';
import {readFileSync, readdirSync, existsSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {Script} from 'node:vm';

const root = new URL('..', import.meta.url).pathname;
const read = path => readFileSync(join(root, path), 'utf8');
const walk = dir => readdirSync(join(root, dir)).flatMap(name => {
  const path = `${dir}/${name}`;
  return statSync(join(root, path)).isDirectory() ? walk(path) : [path];
});
// Known gaps, kept visible here until fixed. The menu's PRIVACY and TERMS links point to a
// page that was never part of this project (the original single-file game had the same link).
const KNOWN_MISSING = ['privacy.html'];

const code = ['index.html', 'js/game.js', ...walk('css')].map(path => [path, read(path)]);

test('game code parses', () => {
  expect(() => new Script(read('js/game.js'), {filename: 'js/game.js'})).not.toThrow();
});

test('every file the game references exists', () => {
  const refs = new Set();
  for (const [, text] of code) {
    for (const [, path] of text.matchAll(/(?:src|href)="([^"#:?'+]+)[#?"]/g)) refs.add(path);
    for (const [, path] of text.matchAll(/url\(["']?([^"')$:#]+)["']?\)/g)) refs.add(path);
    for (const [, path] of text.matchAll(/["'`]((?:assets|css|js)\/[^"'`$]+)["'`]/g)) refs.add(path);
  }
  const missing = [...refs].filter(path => !existsSync(join(root, path)) && !KNOWN_MISSING.includes(path));
  expect(missing, 'referenced files that do not exist').toEqual([]);
});

test('every asset file is used', () => {
  const all = code.map(([, text]) => text).join('\n');
  // License texts ship with the font and icons but are never loaded.
  const unused = walk('assets').filter(path => !path.startsWith('assets/licenses/') && !all.includes(path));
  expect(unused, 'asset files nothing references; delete them or wire them up').toEqual([]);
});

test('assets stay in files, not embedded in code', () => {
  const embedded = code.filter(([, text]) => /base64,[A-Za-z0-9+/]{100}/.test(text)).map(([path]) => relative(root, join(root, path)));
  expect(embedded, 'files with embedded base64 assets').toEqual([]);
});
