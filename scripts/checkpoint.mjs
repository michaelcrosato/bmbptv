#!/usr/bin/env node
// Save a checkpoint: run the gate (and the browser tests when relevant) and, if they pass, commit every change to
// main and send it to GitHub. Then check nothing is left open: no other branches, no open pull requests.
//   npm run checkpoint [-- "message"]     by hand
//   node scripts/checkpoint.mjs --hook    as the Claude Code Stop hook, after each AI turn
// In hook mode a failing run or a loose end is sent back to Claude to fix (exit 2), at most MAX_TRIES times
// in a row; after that the turn ends with a warning.
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {syncWithGitHub} from './github.mjs';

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

// Count consecutive attempts within this turn; a new turn starts fresh.
function strike() {
  const tries = (input.stop_hook_active ? Number(existsSync(triesFile) ? readFileSync(triesFile, 'utf8') : 0) || 0 : 0) + 1;
  writeFileSync(triesFile, String(tries));
  return tries;
}

// First sentence of Claude's closing summary, without Markdown: the best one-line description.
function subjectFrom(summary) {
  const line = (summary || '').split('\n').map(l => l.trim()).find(l => l && !/^(#|```|\||-{3})/.test(l)) || '';
  const plain = line.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
  const sentence = plain.match(/^.+?[.!?](?=\s|$)/)?.[0] || plain;
  return sentence.length > 72 ? sentence.slice(0, 69).trimEnd() + '...' : sentence;
}

// Run the checks and commit. Returns the saved commit's subject; on failure it ends the process.
function checkpoint() {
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
    return subject;
  }
  const tries = strike();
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
}

// Send main to GitHub and tidy up. Loose ends go back to Claude; a missing network only delays the upload.
function publish(subject) {
  const sync = syncWithGitHub();
  const saved = subject ? `Checkpoint saved (${git('rev-parse', '--short', 'HEAD')}): ${subject.replace(/[^.!?]$/, '$&.')}` : '';
  const news = [
    saved && (sync.sent ? `${saved} Sent to GitHub.` : saved),
    !subject && sync.sent && 'Sent earlier checkpoints to GitHub.',
    sync.pulled && `Brought in ${sync.pulled} newer commit(s) from GitHub.`,
    sync.tidied.length && `Tidied up: deleted ${sync.tidied.join(', ')} (already in main).`,
    sync.unreachable && `GitHub couldn't be reached (${sync.unreachable}), so it will be updated next time.`,
  ].filter(Boolean).join(' ');
  if (!sync.problems.length) {
    if (news) notify(news);
    else if (!hook) console.log('Nothing to save: no changes since the last checkpoint, and GitHub is up to date.');
    process.exit(0);
  }
  const list = sync.problems.map(p => `- ${p}`).join('\n');
  const tries = strike();
  if (hook && tries <= MAX_TRIES) {
    process.stderr.write(`${news ? `${news}\n` : ''}This repo keeps only main, fully sent to GitHub, with nothing left open ` +
      `(CLAUDE.md, "Saving work"). Settle these, then finish again (attempt ${tries} of ${MAX_TRIES}):\n${list}\n`);
    process.exit(2);
  }
  notify(`${news ? `${news} ` : ''}GitHub still has loose ends; ask Claude to tidy them up:\n${list}`);
  process.exit(hook ? 0 : 1);
}

if (!existsSync('.git')) process.exit(0);
publish(git('status', '--porcelain') ? checkpoint() : '');
