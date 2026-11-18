#!/usr/bin/env node
// `npm run build`: the whole game as one self-contained page, bmbptv.html, to share and test (open it from disk, no
// server). Vite builds the site into dist/; this puts its script and stylesheet inside the page, the font inside the
// stylesheet, and every voice and the music inside the page as base64 (src/app/page-files.ts
// reads them back). The licenses ride along as plain text.
//   node tools/one-file.mjs           build dist/ and write bmbptv.html
//   node tools/one-file.mjs --check   build aside and fail when bmbptv.html is not what the code makes (the gate)
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {build} from 'vite';
import {listFiles, root} from './files.mjs';
import {blockJson} from '../src/lang/lang-api.ts';
import {LINE_BLOCK} from '../src/lines.ts';

const PAGE = 'bmbptv.html';
const check = process.argv.includes('--check');
mkdirSync(join(root, '.agent/cache'), {recursive: true});
// The gate's check builds in a folder of its own: several agents may run the gate at once.
const outDir = check ? mkdtempSync(join(root, '.agent/cache/one-file-')) : join(root, 'dist');

const fail = text => { console.log(text); process.exit(1); };
const base64 = path => readFileSync(join(root, path)).toString('base64');
// No closing tag may end an inline script early.
const scriptSafe = text => text.replace(/<\/(script)/gi, '<\\/$1');

// Each carried file, as page-files.ts expects it.
function carried() {
  const sounds = listFiles('public/assets', f => f.endsWith('.mp3')).map(f => f.replace(/^public\//, ''));
  const files = sounds.map(path => [path, base64(`public/${path}`)]);
  const licenses = listFiles('public/assets/licenses').map(f =>
    `<script type="text/plain" data-license="${f.split('/').pop()}">\n${scriptSafe(readFileSync(join(root, f), 'utf8'))}</script>`);
  return [...files.map(([path, data]) => `<script type="text/plain" data-file="${path}">${data}</script>`), ...licenses];
}

function inlineStyle(css) {
  const out = css.replace(/url\(\s*['"]?\/(assets\/fonts\/[\w.-]+\.ttf)['"]?\s*\)/g,
    (_m, path) => `url(data:font/ttf;base64,${base64(`public/${path}`)})`);
  const left = out.match(/url\(\s*['"]?(?!data:)[^)]*\)/);
  if (left) fail(`one-file: the stylesheet still points at a file: ${left[0]}`);
  return out;
}

function assemble(dir) {
  let html = readFileSync(join(dir, 'index.html'), 'utf8');
  const script = html.match(/<script type="module" crossorigin src="\/(assets\/[\w.-]+\.js)"><\/script>/);
  const style = html.match(/<link rel="stylesheet" crossorigin href="\/(assets\/[\w.-]+\.css)">/);
  if (!script || !style) fail('one-file: dist/index.html no longer names one script and one stylesheet');
  const js = readFileSync(join(dir, script[1]), 'utf8');
  if (js.includes('<!--')) fail('one-file: the script contains "<!--", which an inline script cannot hold');
  // AI Hub Languages v1: every line players read, in the page's head, for a translation step to read and fill.
  const lines = `<script type="application/json" id="game-lines">\n${blockJson(LINE_BLOCK)}\n</script>`;
  if (!html.includes('<!-- game-lines -->')) fail('one-file: index.html has no <!-- game-lines --> place for the lines');
  html = html.replace('<!-- game-lines -->', () => lines);
  html = html.replace(style[0], () => `<style>${inlineStyle(readFileSync(join(dir, style[1]), 'utf8'))}</style>`)
    .replace(script[0], () => `<script type="module">${scriptSafe(js)}</script>`)
    .replace('</body>', () => `${carried().join('\n')}\n</body>`);
  const stray = html.match(/(?:src|href)="\/[^"]*"/);
  if (stray) fail(`one-file: the page still points at a file beside it: ${stray[0]}`);
  return html;
}

// The check's build folder goes however the check ends.
if (check) process.on('exit', () => rmSync(outDir, {recursive: true, force: true}));
await build({root, mode: 'production', logLevel: 'warn', build: {outDir, emptyOutDir: true}});
const page = assemble(outDir);
if (check) {
  let saved = '';
  try { saved = readFileSync(join(root, PAGE), 'utf8'); } catch { /* missing: reported below */ }
  if (saved !== page) fail(`${PAGE} is not what the code makes now: run npm run build`);
  console.log(`one-file ok (${PAGE} is current)`);
} else {
  writeFileSync(join(root, PAGE), page);
  console.log(`wrote ${PAGE} (${(page.length / 1048576).toFixed(1)} MB): the whole game in one file`);
}
