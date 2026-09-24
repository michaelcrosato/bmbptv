#!/usr/bin/env node
// Build checks (design 2.7): every asset the code names exists, every asset under public/assets is used, the
// licenses ship, nothing is embedded as base64 in code, and (with --dist) the built site contains them all.
// Files the host supplies (privacy.html, cloud-config.json) are exceptions. Prints at most five problems.
import {existsSync, readFileSync} from 'node:fs';
import {listFiles} from './files.mjs';

const HOSTED_ELSEWHERE = ['privacy.html', 'cloud-config.json'];
const problems = [];
const sources = listFiles('src', f => /\.(ts|css)$/.test(f)).concat(['index.html']);
const text = sources.map(f => readFileSync(f, 'utf8')).join('\n');

// Asset paths named in code, e.g. 'assets/audio/voices/boarded.mp3' or `${base}music/circuit-1.mp3`.
const named = new Set([...text.matchAll(/assets\/[\w./-]+\.(?:mp3|ttf|txt|woff2?)/g)].map(m => m[0]));
for (const path of named) if (!existsSync(`public/${path}`)) problems.push(`missing asset: public/${path}`);

// Every shipped asset is used: by full path, or by file name when code builds the path from a folder and a name.
const shipped = listFiles('public/assets').map(f => f.replace(/^public\//, ''));
for (const path of shipped) {
  if (path.startsWith('assets/licenses/')) continue; // licenses must ship even though nothing loads them
  const name = path.split('/').pop().replace(/\.\w+$/, '');
  if (!named.has(path) && !new RegExp(`['"\`/]${name}['"\`.]`).test(text)) problems.push(`unused asset: ${path}`);
}
if (!shipped.some(p => p.startsWith('assets/licenses/'))) problems.push('the licenses are missing from public/assets/licenses');
if (/data:[\w/+.-]+;base64,/.test(text)) problems.push('base64 data embedded in code');
for (const m of text.matchAll(/href="([^"#:]+)[#"]/g)) {
  const target = m[1];
  if (!HOSTED_ELSEWHERE.includes(target) && !existsSync(target) && !existsSync(`public/${target}`)) {
    problems.push(`link to a missing file: ${target}`);
  }
}
if (process.argv.includes('--dist')) {
  if (!existsSync('dist/index.html')) problems.push('dist/index.html missing: run npm run build first');
  for (const path of shipped) if (!existsSync(`dist/${path}`)) problems.push(`not in the build: dist/${path}`);
}

if (problems.length) {
  console.log(`${problems.length} build problem(s):`);
  for (const p of problems.slice(0, 5)) console.log(`  ${p}`);
  process.exit(1);
}
console.log(`build check ok (${shipped.length} assets)`);
