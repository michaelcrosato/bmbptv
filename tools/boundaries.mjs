#!/usr/bin/env node
// Import boundaries (AGENTS.md 1.4 and rule 2). Each top-level folder under src/ may import only the folders listed
// below, and only through their contract files. Prints at most five problems; exit 1 when any exist.
import {readFileSync} from 'node:fs';
import {dirname, relative, resolve, sep} from 'node:path';
import {listFiles, root} from './files.mjs';

export const ALLOWED = {
  core: [],
  lang: ['core'],
  aihub: [],
  content: ['core'],
  tuning: ['core'],
  sim: ['core', 'content', 'tuning'],
  rooms: ['core', 'content', 'tuning', 'sim'],
  render: ['core', 'content', 'sim', 'lang'],
  audio: ['core', 'content', 'sim'],
  input: ['core', 'content'],
  net: ['core', 'content', 'sim'],
  ui: ['core', 'content', 'tuning', 'sim', 'records', 'persistence', 'lang'],
  records: ['core', 'content', 'sim', 'persistence', 'lang'],
  persistence: ['core', 'content'],
  editor: ['core', 'content', 'tuning', 'sim', 'ui', 'persistence', 'lang'],
  dev: ['core', 'content', 'tuning', 'sim', 'ui', 'persistence', 'lang'],
  app: ['core', 'content', 'tuning', 'sim', 'render', 'audio', 'input', 'net', 'ui', 'records', 'persistence',
    'editor', 'dev', 'lang', 'aihub'],
  main: ['app', 'rooms', 'core', 'testing', 'lang'],
  testing: ['app', 'core', 'sim'],
};
// These folders may use sim only for its types (events and read-only World shapes).
const TYPE_ONLY = {audio: ['sim'], records: ['sim']};

const IMPORT_RE = /(?:^|\n)\s*(import|export)\s+(type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
const DYNAMIC_RE = /import\(\s*['"]([^'"]+)['"]\s*\)/g;

function topOf(rel) {
  const parts = rel.split('/');
  if (parts[0] !== 'src') return null;
  return parts.length === 2 ? 'main' : parts[1];
}

// A cross-folder import must name the other folder's contract.
function isContract(targetRel, fromRel) {
  const parts = targetRel.split('/');
  const top = parts[1], file = parts[parts.length - 1];
  if (top === 'rooms') {
    if (parts.length === 3) return file === 'room-sims.ts' || file === 'room-views.ts';
    const room = parts[2];
    const viewer = fromRel.endsWith('-view.ts') || fromRel.endsWith('room-views.ts');
    if (room === 'kit') return file === 'kit-api.ts' || (viewer && file === 'kit-view.ts');
    return parts.length === 4 && (file === `${room}-room.ts` || file === `${room}-view.ts`);
  }
  return parts.length === 3 && file === `${top}-api.ts`;
}

export function checkFile(rel, text) {
  const problems = [];
  const from = topOf(rel);
  if (!from || !(from in ALLOWED)) return problems;
  const imports = [];
  for (const m of text.matchAll(IMPORT_RE)) imports.push({spec: m[3], typeOnly: Boolean(m[2])});
  for (const m of text.matchAll(DYNAMIC_RE)) imports.push({spec: m[1], typeOnly: false});
  for (const {spec, typeOnly} of imports) {
    if (!spec.startsWith('.')) {
      if (rel.endsWith('.test.ts') && (spec === 'vitest' || spec.startsWith('node:'))) continue;
      problems.push(`${rel}: imports package "${spec}"; the game has no runtime libraries`);
      continue;
    }
    const target = relative(root, resolve(root, dirname(rel), spec)).split(sep).join('/');
    const to = topOf(target);
    if (!to || to === from) {
      if (from === 'rooms' && to === 'rooms') problems.push(...roomRule(rel, target));
      continue;
    }
    const viewMayRender = from === 'rooms' && (to === 'render' || to === 'lang') && rel.endsWith('-view.ts');
    // The line registry (src/lines.ts) lists every area's line table, read straight from its data file so the build
    // can import it in Node (AI Hub Languages v1; decision 0017).
    if (rel === 'src/lines.ts' && target.endsWith('.lines.data.ts')) continue;
    const roomViewsRegistry = rel === 'src/rooms/room-views.ts' && to === 'render';
    // A test may read the lines the simulation hands on in English (lang's lineText; the tests install English), so
    // it checks what players read, not only the ids (decision 0017). The code under test still may not.
    const testReadsLines = rel.endsWith('.test.ts') && to === 'lang';
    if (!ALLOWED[from].includes(to) && !viewMayRender && !roomViewsRegistry && !testReadsLines) {
      problems.push(`${rel}: ${from}/ may not import ${to}/ (${spec})`);
    } else if (!isContract(target, rel)) {
      problems.push(`${rel}: use ${to}/'s contract file, not ${target.replace('src/', '')}`);
    } else if (TYPE_ONLY[from]?.includes(to) && !typeOnly) {
      problems.push(`${rel}: ${from}/ may import only types from ${to}/`);
    }
  }
  return problems;
}

// Rooms never import each other; they share code through rooms/kit/.
function roomRule(rel, target) {
  const a = rel.split('/'), b = target.split('/');
  if (a.length < 4 || b.length < 4) return [];
  if (a[2] === b[2] || b[2] === 'kit') {
    if (b[2] === 'kit' && a[2] !== 'kit' && !isContract(target, rel)) return [`${rel}: use rooms/kit/kit-api.ts`];
    return [];
  }
  return [`${rel}: rooms never import each other (${target})`];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const problems = [];
  for (const rel of listFiles('src', f => f.endsWith('.ts'))) problems.push(...checkFile(rel, readFileSync(rel, 'utf8')));
  if (problems.length) {
    console.log(`${problems.length} boundary problem(s):`);
    for (const p of problems.slice(0, 5)) console.log(`  ${p}`);
    process.exit(1);
  }
  console.log('boundaries ok');
}
