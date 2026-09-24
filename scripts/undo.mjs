#!/usr/bin/env node
// Step back one step without losing anything.
//   - Unsaved changes? They are set aside with `git stash` (bring back: `git stash pop`).
//   - Otherwise the latest checkpoint is reversed by a new commit, which is sent to GitHub like any checkpoint,
//     so an undo can be undone by running `npm run undo` again.
import {execFileSync} from 'node:child_process';
import {catchUpWithGitHub, syncWithGitHub} from './github.mjs';

process.chdir(new URL('..', import.meta.url).pathname);
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim();

if (git('status', '--porcelain')) {
  git('stash', 'push', '--include-untracked', '-m', `Set aside by npm run undo on ${new Date().toLocaleString()}`);
  console.log('Unsaved changes were set aside. The game is back at the last checkpoint.\nTo bring them back: git stash pop');
} else if (!catchUpWithGitHub()) {
  console.log('Nothing was undone: this copy and GitHub both have new checkpoints. Ask Claude to line them up, then undo again.');
} else if (git('rev-list', '--count', 'HEAD') === '1') {
  console.log('Nothing to undo: this is the first checkpoint.');
} else {
  const subject = git('log', '-1', '--format=%s');
  // A merge (an outside pull request merged on GitHub) is undone as a whole, back to main's side of it.
  const merge = git('rev-list', '--parents', '-n', '1', 'HEAD').split(' ').length > 2;
  try {
    execFileSync('git', ['revert', '--no-edit', ...(merge ? ['-m', '1'] : []), 'HEAD'], {stdio: 'pipe'});
  } catch {
    execFileSync('git', ['revert', '--abort'], {stdio: 'ignore'});
    console.log(`Couldn't undo "${subject}" automatically; nothing changed. Ask Claude to roll it back.`);
    process.exit(1);
  }
  console.log(`Undid: ${subject}\nRun npm run undo again to undo that undo.`);
  const sync = syncWithGitHub({deadline: Date.now() + 120_000});
  if (sync.sent) console.log('GitHub has the undo too.');
  if (sync.unreachable) console.log(`GitHub couldn't be reached (${sync.unreachable}); it gets the undo next time.`);
  if (sync.problems.length) console.log(`Some loose ends are left; ask Claude to tidy them up:\n- ${sync.problems.join('\n- ')}`);
}
