#!/usr/bin/env node
// `npm run where <words>`: find where a player's word, a name, an event, a tuning key, a screen or a saved key lives.
// Searches the glossary first (player words -> code names), then declarations, then text. At most 30 lines.
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import './files.mjs';

const words = process.argv.slice(2).join(' ').trim();
if (!words) {
  console.log('usage: npm run where <words>   e.g. npm run where "fire rate"   npm run where tv   npm run where TiltEngine');
  process.exit(1);
}
const out = [];
const add = line => { if (out.length < 30 && !out.includes(line)) out.push(line); };

// 1. Glossary: lines of "player words | code names | where".
const glossary = 'src/content/glossary.data.ts';
if (existsSync(glossary)) {
  const needle = words.toLowerCase();
  for (const line of readFileSync(glossary, 'utf8').split('\n')) {
    if (line.toLowerCase().includes(needle) && line.includes('|')) add(`glossary: ${line.trim().replace(/^['"`]|['"`],?$/g, '')}`);
  }
}

function rg(args) {
  try {
    return execFileSync('rg', ['--no-heading', '--line-number', '--max-columns', '160', '--max-columns-preview', ...args,
      'src'], {encoding: 'utf8'}).split('\n').filter(Boolean);
  } catch { return []; }
}
const escaped = words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// 2. Declarations and tuning keys.
for (const l of rg(['-i', `(export (const|function|interface|type|class) \\w*${escaped.replace(/\s+/g, '')}\\w*)|('[\\w.]*${escaped.replace(/\s+/g, '.')}[\\w.]*')`])) add(l);
// 3. Plain text, case-insensitive.
for (const l of rg(['-i', '-F', words])) add(l);

if (!out.length) console.log(`nothing found for "${words}"`);
else console.log(out.join('\n'));
