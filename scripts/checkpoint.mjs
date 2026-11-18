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
// Claude Code stops the hook at 300 s. The checks get what is left after a minute kept for GitHub.
const DEADLINE = Date.now() + (Number(process.env.CHECKPOINT_SECONDS) || 270) * 1000;
// The model that wrote the work: set CHECKPOINT_TRAILER to its own Co-Authored-By line (AGENTS.md, Saving work).
const TRAILER = process.env.CHECKPOINT_TRAILER?.trim() || 'Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>';
// Browser tests run too when a change touches what they cover (AGENTS.md 1.7).
const BROWSER_AREAS = /^(src\/(ui|input|audio|net|render|app|main)|index\.html|tests\/|public\/|playwright\.config|vite\.config|tools\/one-file)/;
const root = new URL('..', import.meta.url).pathname;
process.chdir(root);

const hook = process.argv.includes('--hook');
const input = hook ? parse(readFileSync(0, 'utf8')) : {};
const message = process.argv.slice(2).filter(arg => arg !== '--hook').join(' ').trim();
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim();
const quiet = (...args) => spawnSync('git', args, {encoding: 'utf8'}).stdout?.trim() || '';
// Git's own files for this copy (a linked worktree keeps them outside `.git`, which is then a file).
const gitFile = name => git('rev-parse', '--path-format=absolute', '--git-path', name);
const read = name => (existsSync(gitFile(name)) ? readFileSync(gitFile(name), 'utf8') : '');

function parse(text) { try { return JSON.parse(text); } catch { return {}; } }

// Tell the human something: a visible notice in hook mode, plain output otherwise.
function notify(text) {
  if (hook) console.log(JSON.stringify({systemMessage: text}));
  else console.log(text);
}

// Send the turn back to Claude to fix `problem`, at most MAX_TRIES times in a row (a new turn starts fresh); after
// that, show `giveUp` to the owner instead. A problem Claude already gave up on isn't sent back again on later turns
// while it stays the same (`key`). Run by hand, it prints `byHand` and exits 1.
function sendBack(problem, giveUp, byHand = problem, key = problem) {
  if (hook && !input.stop_hook_active && read('checkpoint-gaveup') === key) {
    notify(giveUp);
    process.exit(0);
  }
  const tries = (input.stop_hook_active ? Number(read('checkpoint-tries')) || 0 : 0) + 1;
  writeFileSync(gitFile('checkpoint-tries'), String(tries));
  if (hook && tries <= MAX_TRIES) {
    process.stderr.write(`${problem}\n(Attempt ${tries} of ${MAX_TRIES}.)\n`);
    process.exit(2);
  }
  if (hook) writeFileSync(gitFile('checkpoint-gaveup'), key);
  notify(hook ? giveUp : byHand);
  process.exit(hook ? 0 : 1);
}

// First sentence of Claude's closing summary, without Markdown: the best one-line description.
function subjectFrom(summary) {
  const line = (summary || '').split('\n').map(l => l.trim()).find(l => l && !/^(#|```|\||-{3})/.test(l)) || '';
  const plain = line.replace(/^(>\s*)?(([-*+]|\d+[.)])\s+)?/, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
  const sentence = plain.match(/^.+?[.!?](?=\s|$)/)?.[0] || plain;
  return sentence.length > 72 ? sentence.slice(0, 69).trimEnd() + '...' : sentence;
}

// A rebase, merge, cherry-pick, revert or `git am` stopped halfway: committing now would save conflict markers.
// Returns the git command that continues or aborts it, 'conflicts' for conflicts with nothing to continue, or ''.
function unfinishedStep() {
  const steps = {'rebase-merge': 'rebase', 'rebase-apply': 'rebase', MERGE_HEAD: 'merge',
    CHERRY_PICK_HEAD: 'cherry-pick', REVERT_HEAD: 'revert', sequencer: 'cherry-pick'};
  const found = Object.keys(steps).find(file => existsSync(gitFile(file)));
  return found ? steps[found] : quiet('ls-files', '-u') ? 'conflicts' : '';
}

// The tree the working files would commit as, worked out in a spare index so the real one is untouched.
function workingTree() {
  const index = gitFile('checkpoint-index');
  if (existsSync(gitFile('index'))) copyFileSync(gitFile('index'), index);
  const env = {...process.env, GIT_INDEX_FILE: index};
  execFileSync('git', ['add', '-A'], {env, stdio: 'ignore'});
  const tree = execFileSync('git', ['write-tree'], {env, encoding: 'utf8'}).trim();
  rmSync(index, {force: true});
  return tree;
}

// Every file `tree` changes compared with GitHub's main (or with nothing, before the first send): the uncommitted
// edits and any commits not sent yet, both sides of a move, names with spaces as they are.
function changedFiles(tree) {
  const base = quiet('rev-parse', '--verify', '-q', 'origin/main') || git('hash-object', '-t', 'tree', '/dev/null');
  return git('diff', '--name-only', '--no-renames', '-z', base, tree).split('\0').filter(Boolean);
}

// The gate always runs; the browser tests too when a change touches what they cover.
function runChecks(changed) {
  if (!existsSync('node_modules/@playwright/test/cli.js') || !existsSync('node_modules/typescript')) {
    sendBack('The test tools are missing (node_modules), so nothing was checked, saved or sent. Run `npm install`, ' +
      'then finish again.', 'Changes were not saved: the test tools are missing. Ask Claude to run `npm install`.');
  }
  const opts = () => ({encoding: 'utf8', timeout: Math.max(1000, DEADLINE - Date.now() - 60_000)});
  let run = spawnSync(process.execPath, ['tools/gate.mjs'], opts());
  let output = `${run.stdout || ''}${run.stderr || ''}`.trim();
  if (run.status === 0 && changed.some(f => BROWSER_AREAS.test(f))) {
    const e2e = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test'], opts());
    output += `\n${e2e.stdout || ''}${e2e.stderr || ''}`.trim();
    run = e2e;
  }
  let tail = output.split('\n').slice(-80).join('\n');
  if (run.error?.code === 'ETIMEDOUT') tail += "\n\nThe checks didn't finish in time and were stopped (is a test stuck in an endless loop?).";
  return {ok: run.status === 0, output, tail};
}

// The same files failing again count as the same problem, whatever timings the output shows.
const FIX = 'Fix the cause without weakening or skipping tests, then finish again. The end of the output:';
function failed(tail, tree, waiting) {
  const key = `checks failed on ${tree}`;
  if (waiting) {
    sendBack(`The checks failed on the commits waiting for GitHub, so they were not sent. ${FIX}\n\n${tail}`,
      "Commits waiting for GitHub still fail the checks, so they weren't sent. Ask Claude to fix them or roll them back.",
      `${tail}\n\nThe checks failed, so nothing was sent to GitHub.`, key);
  }
  sendBack(`The checks failed, so these changes were not saved as a checkpoint. ${FIX}\n\n${tail}`,
    `Tests still fail after ${MAX_TRIES} fixes, so this work is unsaved. Ask Claude to keep fixing it, or run \`npm run undo\` to set it aside.`,
    `${tail}\n\nTests failed, so nothing was committed or sent.`, key);
}

// The last 50 trees that passed the checks here; only these are sent without checking again.
const green = () => read('checkpoint-green').split('\n').filter(Boolean);
const passed = tree => writeFileSync(gitFile('checkpoint-green'), [...green().filter(t => t !== tree), tree].slice(-50).join('\n'));

// Check the changes and commit exactly what was checked. Returns the commit's subject ('' when nothing changed).
function checkpoint() {
  spawnSync(process.execPath, ['tools/readme-facts.mjs'], {encoding: 'utf8'}); // README facts follow the code
  // The one-file game (bmbptv.html) follows the code too; a rollback to before it existed has no tool to run.
  if (existsSync('tools/one-file.mjs')) spawnSync(process.execPath, ['tools/one-file.mjs'], {encoding: 'utf8'});
  const tested = workingTree();
  if (tested === git('rev-parse', 'HEAD^{tree}')) return '';
  const links = git('diff-tree', '-r', '--diff-filter=A', 'HEAD', tested).split('\n')
    .filter(l => l.startsWith(':000000 160000')).map(l => l.split('\t')[1]);
  if (links.length) {
    sendBack(`\`${links.join('`, `')}\` is a separate git copy inside the project, so nothing was saved. Move it out ` +
      'of the project folder or add it to .gitignore, then finish again.', 'This work is unsaved: a separate git copy ' +
      'sits inside the project. Ask Claude to move it.');
  }
  const checks = runChecks(changedFiles(tested));
  if (!checks.ok) failed(checks.tail, tested, false);
  git('add', '-A');
  if (git('write-tree') !== tested) {
    sendBack('Files changed while the checks ran (is an agent still working?), so nothing was saved. Finish again ' +
      'once the work is done.', 'Files kept changing while the checks ran, so this work is unsaved. Ask Claude to save it.');
  }
  const files = git('diff', '--cached', '--name-only').split('\n').filter(Boolean);
  const listed = files.slice(0, 15).map(file => `- ${file}`).concat(files.length > 15 ? [`- and ${files.length - 15} more`] : []);
  const subject = message || subjectFrom(input.last_assistant_message) || `Update ${files.slice(0, 3).join(', ')}${files.length > 3 ? ', ...' : ''}`;
  const count = checks.output.match(/(\d+) passed/)?.[1];
  const body = [subject, '', 'Checkpoint: tests passed' + (count ? ` (${count} tests)` : '') + '.', '', ...listed, '', TRAILER].join('\n');
  execFileSync('git', ['commit', '-q', '-F', '-'], {input: body});
  passed(tested);
  return subject;
}

// Commits waiting for GitHub that no checkpoint checked (a landed branch, a pull, an undo) are checked before they
// are sent, unless that exact state already passed the checks here.
function waitingCommits() {
  if (quiet('symbolic-ref', '--short', '-q', 'HEAD') !== 'main' || !quiet('remote', 'get-url', 'origin')) return 0;
  return quiet('rev-parse', '--verify', '-q', 'origin/main') ? Number(git('rev-list', '--count', 'origin/main..main')) : 1;
}
function checkWaiting() {
  if (!waitingCommits()) return;
  const tree = git('rev-parse', 'HEAD^{tree}');
  if (green().includes(tree)) return;
  const checks = runChecks(changedFiles(tree));
  if (!checks.ok) failed(checks.tail, tree, true);
  passed(tree);
}

// Send main to GitHub and tidy up. Loose ends go back to Claude; a missing network only delays the upload.
function publish(subject) {
  // A turn with nothing to send only glances at GitHub, so a hanging network doesn't hold it up.
  const idle = !subject && !waitingCommits();
  const sync = syncWithGitHub({deadline: idle ? Math.min(DEADLINE, Date.now() + 10_000) : DEADLINE});
  const saved = subject ? `Checkpoint saved (${git('rev-parse', '--short', 'HEAD')}): ${subject.replace(/[\p{L}\p{N})]$/u, '$&.')}` : '';
  const news = [
    saved && (sync.sent ? `${saved} Sent to GitHub.` : saved),
    !subject && sync.sent && 'Sent the latest commits to GitHub.',
    sync.pulled && `Brought in ${sync.pulled} newer commit(s) from GitHub.`,
    sync.tidied.length && `Tidied up: deleted ${sync.tidied.join(', ')} (already in main).`,
    sync.unreachable && `GitHub couldn't be reached (${sync.unreachable}), so it will be updated next time.`,
    sync.signedOut && `GitHub didn't accept the sign-in (${sync.signedOut}), so nothing was sent. Sign in again: ` +
      'type `! gh auth login` in Claude.',
    sync.unchecked && `Pull requests on GitHub couldn't be checked (${sync.unchecked}).`,
  ].filter(Boolean).join(' ');
  if (sync.problems.length) {
    const list = sync.problems.map(p => `- ${p}`).join('\n');
    const forOwner = `${news ? `${news} ` : ''}Some loose ends are left; ask Claude to tidy them up:\n${list}`;
    sendBack(`${news ? `${news}\n` : ''}This repo keeps only main, fully sent to GitHub, with nothing left open ` +
      `(AGENTS.md, "Saving work"). Settle these, then finish again:\n${list}`, forOwner, forOwner, list);
  }
  for (const name of ['checkpoint-tries', 'checkpoint-gaveup']) rmSync(gitFile(name), {force: true}); // all clear
  if (news) notify(news);
  else if (!hook) console.log('Nothing to save: no changes since the last checkpoint, and GitHub is up to date.');
  process.exit(0);
}

if (!existsSync('.git')) process.exit(0);
const step = unfinishedStep();
if (step === 'conflicts') { // a squash merge or a stash pop stopped on conflicts; there is nothing to continue or abort
  sendBack('Some files have unresolved conflicts, so nothing was saved or sent. Fix the marked files and `git add` ' +
    'them, or drop the attempt with `git restore --source=HEAD --staged --worktree -- <those files>`, then finish again.',
  'Some files were left with unresolved conflicts, so this work is unsaved. Ask Claude to sort them out.');
} else if (step) {
  const how = step === 'rebase' && existsSync(gitFile('rebase-apply/applying')) ? 'am' : step; // `git am` uses rebase-apply
  sendBack(`A git ${how} is unfinished, so nothing was saved or sent. Resolve its conflicts and continue it ` +
    `(\`git ${how} --continue\`), or abort it (\`git ${how} --abort\`), then finish again.`,
  `A git ${how} was left unfinished, so this work is unsaved. Ask Claude to finish it.`);
}
const dirty = Boolean(git('status', '--porcelain'));
if (dirty && !quiet('symbolic-ref', '-q', 'HEAD')) {
  sendBack('Changes were not saved: this copy is not on a branch (detached HEAD). Run `git switch main` ' +
    '(uncommitted changes come along), then finish again.', 'This work is unsaved: the copy is not on a branch. Ask Claude to fix it.');
}
const subject = dirty ? checkpoint() : '';
if (!subject) checkWaiting();
publish(subject);
