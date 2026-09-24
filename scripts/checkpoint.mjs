#!/usr/bin/env node
// Save a checkpoint: run the gate (and the browser tests when relevant) and, if they pass, commit every change.
//   npm run checkpoint [-- "message"]     by hand
//   node scripts/checkpoint.mjs --hook    as the Claude Code Stop hook, after each AI turn
// In hook mode a failing run is sent back to Claude to fix (exit 2), at most MAX_TRIES times
// in a row; after that the turn ends with a warning and nothing is committed.
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const MAX_TRIES = 3;
const TRAILER = 'Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>';
const root = new URL('..', import.meta.url).pathname;
process.chdir(root);

const hook = process.argv.includes('--hook');
const input = hook ? parse(readFileSync(0, 'utf8')) : {};
const message = process.argv.slice(2).filter(arg => arg !== '--hook').join(' ').trim();
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim();
const triesFile = join(root, '.git', 'checkpoint-tries');

function parse(text) { try { return JSON.parse(text); } catch { return {}; } }

// Tell the human something: a visible notice in hook mode, plain output otherwise.
function notify(text) {
  if (hook) console.log(JSON.stringify({systemMessage: text}));
  else console.log(text);
}

// First sentence of Claude's closing summary, without Markdown: the best one-line description.
function subjectFrom(summary) {
  const line = (summary || '').split('\n').map(l => l.trim()).find(l => l && !/^(#|```|\||-{3})/.test(l)) || '';
  const plain = line.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
  const sentence = plain.match(/^.+?[.!?](?=\s|$)/)?.[0] || plain;
  return sentence.length > 72 ? sentence.slice(0, 69).trimEnd() + '...' : sentence;
}

if (!existsSync('.git')) process.exit(0);
if (!git('status', '--porcelain')) {
  if (!hook) console.log('Nothing to save: no changes since the last checkpoint.');
  process.exit(0);
}
if (!existsSync('node_modules/@playwright/test/cli.js') || !existsSync('node_modules/typescript')) {
  notify('Changes were not checkpointed: the test tools are missing. Run `npm install` once, then `npm run checkpoint`.');
  process.exit(0);
}

// The gate always runs. Browser tests run too when a change touches what they cover (AGENTS.md 1.7).
const BROWSER_AREAS = /^(src\/(ui|input|audio|net|render|app|main)|index\.html|tests\/|public\/|playwright\.config|vite\.config)/;
const changed = git('status', '--porcelain', '-uall').split('\n').map(l => l.slice(3).split(' -> ').pop());
spawnSync(process.execPath, ['tools/readme-facts.mjs'], {encoding: 'utf8'}); // README facts follow the code
let run = spawnSync(process.execPath, ['tools/gate.mjs'], {encoding: 'utf8'});
let output = `${run.stdout || ''}${run.stderr || ''}`.trim();
if (run.status === 0 && changed.some(f => BROWSER_AREAS.test(f))) {
  const e2e = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test'], {encoding: 'utf8'});
  output += `\n${e2e.stdout || ''}${e2e.stderr || ''}`.trim();
  run = e2e;
}

if (run.status === 0) {
  git('add', '-A');
  const files = git('diff', '--cached', '--name-only').split('\n').filter(Boolean);
  const listed = files.slice(0, 15).map(file => `- ${file}`).concat(files.length > 15 ? [`- and ${files.length - 15} more`] : []);
  const subject = message || subjectFrom(input.last_assistant_message) || `Update ${files.slice(0, 3).join(', ')}${files.length > 3 ? ', ...' : ''}`;
  const passed = output.match(/(\d+) passed/)?.[1];
  const body = [subject, '', 'Checkpoint: tests passed' + (passed ? ` (${passed} tests)` : '') + '.', '', ...listed, '', TRAILER].join('\n');
  execFileSync('git', ['commit', '-q', '-F', '-'], {input: body});
  writeFileSync(triesFile, '0');
  notify(`Checkpoint saved (${git('rev-parse', '--short', 'HEAD')}): ${subject}`);
  process.exit(0);
}

// Tests failed. Count consecutive attempts within this turn; a new turn starts fresh.
const tries = (input.stop_hook_active ? Number(existsSync(triesFile) ? readFileSync(triesFile, 'utf8') : 0) || 0 : 0) + 1;
writeFileSync(triesFile, String(tries));
const tail = output.split('\n').slice(-80).join('\n');

if (hook && tries <= MAX_TRIES) {
  process.stderr.write(`The test suite failed, so these changes were not saved as a checkpoint (attempt ${tries} of ${MAX_TRIES}).\n` +
    `Fix the cause without weakening or skipping tests, then finish again; a green run commits automatically.\n\n${tail}\n`);
  process.exit(2);
}
if (hook) {
  notify(`Tests still fail after ${MAX_TRIES} fixes, so this work is unsaved. Ask Claude to keep fixing it, or run \`npm run undo\` to set it aside.`);
  process.exit(0);
}
console.log(`${tail}\n\nTests failed, so nothing was committed.`);
process.exit(1);
