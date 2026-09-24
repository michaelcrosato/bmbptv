#!/usr/bin/env node
// Rule 4: every file name and every exported name is unique across src/, so each search has one right answer.
// README.md files, tests, and contract files (which republish their folder's names) are exempt. At most five problems.
import {readFileSync} from 'node:fs';
import {basename} from 'node:path';
import {listFiles} from './files.mjs';

const EXPORT_RE = /^export\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm;

const files = listFiles('src', f => !f.endsWith('README.md'));
const byName = new Map(), byExport = new Map();
for (const file of files) {
  const name = basename(file);
  byName.set(name, [...(byName.get(name) || []), file]);
  if (!file.endsWith('.ts') || file.endsWith('.test.ts') || file.endsWith('-api.ts')) continue;
  for (const m of readFileSync(file, 'utf8').matchAll(EXPORT_RE)) {
    byExport.set(m[1], [...(byExport.get(m[1]) || []), file]);
  }
}
const problems = [];
for (const [name, where] of byName) if (where.length > 1) problems.push(`file name ${name}: ${where.join(', ')}`);
for (const [name, where] of byExport) if (where.length > 1) problems.push(`export ${name}: ${where.join(', ')}`);
if (problems.length) {
  console.log(`${problems.length} duplicate name(s):`);
  for (const p of problems.slice(0, 5)) console.log(`  ${p}`);
  process.exit(1);
}
console.log(`names ok (${files.length} files, ${byExport.size} exports)`);
