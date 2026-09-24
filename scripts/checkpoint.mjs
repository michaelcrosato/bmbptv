#!/usr/bin/env node
// Save a checkpoint: run the gate (and the browser tests when relevant) and, if they pass, commit every change to
// main and send it to GitHub. Then check nothing is left open: no other branches, no open pull requests.
//   npm run checkpoint [-- "message"]     by hand
//   node scripts/checkpoint.mjs --hook    as the Claude Code Stop hook, after each AI turn
// In hook mode a failing run or a loose end is sent back to Claude to fix (exit 2), at most MAX_TRIES times
// in a row; after that the turn ends with a warning.
import {execFileSync, spawnSync} from 'node:child_process';
import {copyFileSync, existsSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {syncWithGitHub} from './github.mjs';

const MAX_TRIES = 3;
const DEADLINE = Date.now() + 270_000; // the Stop hook is stopped at 300 s
const TRAILER = 'Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>';
// Browser tests run too when a change touches what they cover (AGENTS.md 1.7).
const BROWSER_AREAS = /^(src\/(ui|input|audio|net|render|app|main)|index\.html|tests\/|public\/|playwright\.config|vite\.config)/;
const root = new URL('..', import.meta.url).pathname;
process.chdir(root);

const hook = process.argv.includes('--hook');
const input = hook ? parse(readFileSync(0, 'utf8')) : {};
const message = process.argv.slice(2).filter(arg => arg !== '--hook').join(' ').trim();
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim();
const quiet = (...args) => spawnSync('git', args, {encoding: 'utf8'}).stdout?.trim() || '';
// Git's own files for this copy (a linked worktree keeps them outside `.git`, which is then a file).
const gitFile = name => git('rev-parse', '--path-format=absolute', '--git-path', name);

function parse(text) { try { return JSON.parse(text); } catch { return {}; } }

// Tell the human something: a visible notice in hook mode, plain output otherwise.
function notify(text) {
  if (hook) console.log(JSON.stringify({systemMessage: text}));
  else console.log(text);
}

// Send the turn back to Claude to fix `problem`, at most MAX_TRIES times in a row (a new turn starts fresh);
// after that, show `giveUp` to the owner instead. Run by hand, it prints `byHand` and exits 1.
function sendBack(problem, giveUp, byHand = problem) {
  const tries = (input.stop_hook_active ? Number(existsSync(gitFile('checkpoint-tries')) &&
    readFileSync(gitFile('checkpoint-tries'), 'utf8')) || 0 : 0) + 1;
  writeFileSync(gitFile('checkpoint-tries'), String(tries));
  if (hook && tries <= MAX_TRIES) {
    process.stderr.write(`${problem}\n(Attempt ${tries} of ${MAX_TRIES}.)\n`);
    process.exit(2);
  }
  notify(hook ? giveUp : byHand);
  process.exit(hook ? 0 : 1);
}

// First sentence of Claude's closing summary, without Markdown: the best one-line description.
function subjectFrom(summary) {
  const line = (summary || '').split('\n').map(l => l.trim()).find(l => l && !/^(#|```|\||-{3})/.test(l)) || '';
  const plain = line.replace(/^([-*+]|\d+[.)])\s+/, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
  const sentence = plain.match(/^.+?[.!?](?=\s|$)/)?.[0] || plain;
  return sentence.length > 72 ? sentence.slice(0, 69).trimEnd() + '...' : sentence;
}

// A rebase, merge, cherry-pick, revert or `git am` stopped halfway: committing now would save conflict markers.
function unfinishedStep() {
  const steps = {'rebase-merge': 'rebase', 'rebase-apply': 'rebase or `git am`', MERGE_HEAD: 'merge',
    CHERRY_PICK_HEAD: 'cherry-pick', REVERT_HEAD: 'revert', sequencer: 'cherry-pick or revert'};
  const found = Object.keys(steps).find(file => existsSync(gitFile(file)));
  return found ? steps[found] : quiet('ls-files', '-u') ? 'merge' : '';
}

// The tree the working files would commit as, worked out in a spare index so the real one is untouched.
function workingTree() {
  const index = gitFile('checkpoint-index');
  if (existsSync(gitFile('index'))) copyFileSync(gitFile('index'), index);
  const env = {...process.env, GIT_INDEX_FILE: index};
  execFileSync('git', ['add', '-A'], {env});
  const tree = execFileSync('git', ['write-tree'], {env, encoding: 'utf8'}).trim();
  rmSync(index, {force: true});
  return tree;
}

// The gate always runs; the browser tests too when `changed` touches what they cover.
function runChecks(changed) {
  if (!existsSync('node_modules/@playwright/test/cli.js') || !existsSync('node_modules/typescript')) {
    notify('Changes were not checkpointed: the test tools are missing. Run `npm install` once, then `npm run checkpoint`.');
    process.exit(0);
  }
  let run = spawnSync(process.execPath, ['tools/gate.mjs'], {encoding: 'utf8'});
  let output = `${run.stdout || ''}${run.stderr || ''}`.trim();
  if (run.status === 0 && changed.some(f => BROWSER_AREAS.test(f))) {
    const e2e = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test'], {encoding: 'utf8'});
    output += `\n${e2e.stdout || ''}${e2e.stderr || ''}`.trim();
    run = e2e;
  }
  return {ok: run.status === 0, output, tail: output.split('\n').slice(-80).join('\n')};
}

const failed = (what, tail) => sendBack(`The checks failed, so ${what}. Fix the cause without weakening or ` +
  `skipping tests, then finish again. The end of the output:\n\n${tail}\n\nTests failed, so nothing was committed or sent.`,
`Tests still fail after ${MAX_TRIES} fixes, so this work is unsaved. Ask Claude to keep fixing it, or run \`npm run undo\` to set it aside.`);

// Check the changes and commit exactly what was checked. Returns the commit's subject ('' when nothing changed).
function checkpoint() {
  const changed = git('status', '--porcelain', '-uall').split('\n').map(l => l.slice(3).split(' -> ').pop());
  spawnSync(process.execPath, ['tools/readme-facts.mjs'], {encoding: 'utf8'}); // README facts follow the code
  const tested = workingTree();
  if (tested === git('rev-parse', 'HEAD^{tree}')) return '';
  const checks = runChecks(changed);
  if (!checks.ok) failed('these changes were not saved as a checkpoint', checks.tail);
  if (workingTree() !== tested) {
    sendBack('Files changed while the checks ran (is an agent still working?), so nothing was saved. Finish again ' +
      'once the work is done.', 'Files kept changing while the checks ran, so this work is unsaved. Ask Claude to save it.');
  }
  git('read-tree', tested);
  const files = git('diff', '--cached', '--name-only').split('\n').filter(Boolean);
  const listed = files.slice(0, 15).map(file => `- ${file}`).concat(files.length > 15 ? [`- and ${files.length - 15} more`] : []);
  const subject = message || subjectFrom(input.last_assistant_message) || `Update ${files.slice(0, 3).join(', ')}${files.length > 3 ? ', ...' : ''}`;
  const passed = checks.output.match(/(\d+) passed/)?.[1];
  const body = [subject, '', 'Checkpoint: tests passed' + (passed ? ` (${passed} tests)` : '') + '.', '', ...listed, '', TRAILER].join('\n');
  execFileSync('git', ['commit', '-q', '-F', '-'], {input: body});
  writeFileSync(gitFile('checkpoint-green'), tested);
  return subject;
}

// Commits made by hand (a landed branch, a pull, a pull request taken in) are checked before they are sent.
function checkUnsent() {
  if (quiet('symbolic-ref', '--short', '-q', 'HEAD') !== 'main' || !quiet('rev-parse', '--verify', '-q', 'origin/main')) return;
  if (git('rev-list', '--count', 'origin/main..main') === '0') return;
  const tree = git('rev-parse', 'HEAD^{tree}');
  if (existsSync(gitFile('checkpoint-green')) && readFileSync(gitFile('checkpoint-green'), 'utf8') === tree) return;
  const checks = runChecks(git('diff', '--name-only', 'origin/main', 'HEAD').split('\n'));
  if (!checks.ok) failed('the commits waiting for GitHub were not sent', checks.tail);
  writeFileSync(gitFile('checkpoint-green'), tree);
}

// Send main to GitHub and tidy up. Loose ends go back to Claude; a missing network only delays the upload.
function publish(subject) {
  const sync = syncWithGitHub({deadline: DEADLINE});
  const saved = subject ? `Checkpoint saved (${git('rev-parse', '--short', 'HEAD')}): ${subject.replace(/[\p{L}\p{N})]$/u, '$&.')}` : '';
  const news = [
    saved && (sync.sent ? `${saved} Sent to GitHub.` : saved),
    !subject && sync.sent && 'Sent the latest commits to GitHub.',
    sync.pulled && `Brought in ${sync.pulled} newer commit(s) from GitHub.`,
    sync.tidied.length && `Tidied up: deleted ${sync.tidied.join(', ')} (already in main).`,
    sync.unreachable && `GitHub couldn't be reached (${sync.unreachable}), so it will be updated next time.`,
    sync.unchecked && `Pull requests on GitHub couldn't be checked (${sync.unchecked}).`,
  ].filter(Boolean).join(' ');
  if (sync.problems.length) {
    const list = sync.problems.map(p => `- ${p}`).join('\n');
    const forOwner = `${news ? `${news} ` : ''}Some loose ends are left; ask Claude to tidy them up:\n${list}`;
    sendBack(`${news ? `${news}\n` : ''}This repo keeps only main, fully sent to GitHub, with nothing left open ` +
      `(CLAUDE.md, "Saving work"). Settle these, then finish again:\n${list}`, forOwner, forOwner);
  }
  if (news) notify(news);
  else if (!hook) console.log('Nothing to save: no changes since the last checkpoint, and GitHub is up to date.');
  process.exit(0);
}

if (!existsSync('.git')) process.exit(0);
const step = unfinishedStep();
if (step) {
  sendBack(`A ${step} is unfinished, so nothing was saved or sent. Resolve its conflicts and continue it ` +
    '(for example `git rebase --continue`), or abort it, then finish again.',
  `A ${step} was left unfinished, so this work is unsaved. Ask Claude to finish it.`);
}
const dirty = Boolean(git('status', '--porcelain'));
if (dirty && !quiet('symbolic-ref', '-q', 'HEAD')) {
  sendBack('Changes were not saved: this copy is not on a branch (detached HEAD). Run `git switch main` ' +
    '(uncommitted changes come along), then finish again.', 'This work is unsaved: the copy is not on a branch. Ask Claude to fix it.');
}
const subject = dirty ? checkpoint() : '';
if (!dirty) checkUnsent();
publish(subject);
