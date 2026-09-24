#!/usr/bin/env node
// Context budgets (AGENTS.md rule 1, design 2.8).
//   npm run budget            the ten largest load sets
//   npm run budget <folder>   one folder's load set, with its largest files and functions
//   node tools/budget.mjs --check   fail when a load set or a contract is over budget
// A folder's load set is its own code and tests (not *.data.ts), plus every contract it imports from other
// folders, plus the files those contracts re-export.
import {readFileSync, statSync} from 'node:fs';
import {dirname, relative, resolve, sep} from 'node:path';
import {listFiles, root, tokens} from './files.mjs';

const LOAD_SET_LIMIT = 40_000, CONTRACT_LIMIT = 3_000;
const IMPORT_RE = /(?:^|\n)\s*(import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"](\.[^'"]+)['"]/g;
const REEXPORT_RE = /(?:^|\n)\s*export\s+(?:type\s+)?(?:\*|\{[^}]*\})\s+from\s+['"](\.[^'"]+)['"]/g;

const all = listFiles('src', f => f.endsWith('.ts'));
const code = f => !f.endsWith('.data.ts');
const text = new Map(all.map(f => [f, readFileSync(f, 'utf8')]));
const resolveSpec = (from, spec) => relative(root, resolve(root, dirname(from), spec)).split(sep).join('/');
const isContractName = f => /-(api|room|view)\.ts$/.test(f) || /room-(sims|views)\.ts$/.test(f);

function contractClosure(file, seen = new Set()) {
  if (seen.has(file) || !text.has(file)) return seen;
  seen.add(file);
  for (const m of text.get(file).matchAll(REEXPORT_RE)) contractClosure(resolveSpec(file, m[1]), seen);
  return seen;
}

function loadSet(folder) {
  const own = all.filter(f => dirname(f) === folder && code(f));
  const set = new Set(own);
  for (const f of own) {
    for (const m of text.get(f).matchAll(IMPORT_RE)) {
      const target = resolveSpec(f, m[2]);
      if (dirname(target) === folder || !isContractName(target)) continue;
      for (const c of contractClosure(target)) if (code(c)) set.add(c);
    }
  }
  const size = [...set].reduce((n, f) => n + statSync(f).size, 0);
  return {folder, files: [...set], own, tokens: tokens(size)};
}

const folders = [...new Set(all.map(f => dirname(f)))].sort();
const sets = folders.map(loadSet).sort((a, b) => b.tokens - a.tokens);
const arg = process.argv[2];

if (arg === '--check') {
  const problems = sets.filter(s => s.tokens > LOAD_SET_LIMIT).map(s => `${s.folder}: load set ${s.tokens} tokens > ${LOAD_SET_LIMIT}`);
  for (const f of all.filter(isContractName)) {
    const t = tokens(statSync(f).size);
    if (t > CONTRACT_LIMIT && !f.endsWith('room-sims.ts') && !f.endsWith('room-views.ts')) {
      problems.push(`${f}: contract ${t} tokens > ${CONTRACT_LIMIT}`);
    }
  }
  if (problems.length) {
    console.log(`${problems.length} budget problem(s):`);
    for (const p of problems.slice(0, 5)) console.log(`  ${p}`);
    process.exit(1);
  }
  console.log(`budgets ok (largest load set: ${sets[0]?.folder || '-'} ${sets[0]?.tokens || 0} tokens)`);
} else if (arg) {
  const folder = arg.replace(/\/$/, '');
  const s = loadSet(folder.startsWith('src/') ? folder : `src/${folder}`);
  console.log(`${s.folder}: ${s.tokens} tokens in ${s.files.length} files (limit ${LOAD_SET_LIMIT})`);
  for (const f of s.files.map(f => ({f, t: tokens(statSync(f).size)})).sort((a, b) => b.t - a.t).slice(0, 8)) {
    console.log(`  ${String(f.t).padStart(6)}  ${f.f}`);
  }
} else {
  for (const s of sets.slice(0, 10)) console.log(`${String(s.tokens).padStart(6)}  ${s.folder}`);
}
