#!/usr/bin/env node
// Step back one step without losing anything.
//   - Unsaved changes? They are set aside with `git stash` (bring back: `git stash pop`).
//   - Otherwise the latest checkpoint is reversed by a new commit, which is sent to GitHub like any checkpoint,
//     so an undo can be undone by running `npm run undo` again.
import {execFileSync} from 'node:child_process';
import {syncWithGitHub} from './github.mjs';

process.chdir(new URL('..', import.meta.url).pathname);
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim();

if (git('status', '--porcelain')) {
  git('stash', 'push', '--include-untracked', '-m', `Set aside by npm run undo on ${new Date().toLocaleString()}`);
  console.log('Unsaved changes were set aside. The game is back at the last checkpoint.\nTo bring them back: git stash pop');
} else if (git('rev-list', '--count', 'HEAD') === '1') {
  console.log('Nothing to undo: this is the first checkpoint.');
} else {
  const subject = git('log', '-1', '--format=%s');
  git('revert', '--no-edit', 'HEAD');
  console.log(`Undid: ${subject}\nRun npm run undo again to undo that undo.`);
  const sync = syncWithGitHub();
  if (sync.sent) console.log('GitHub has the undo too.');
  if (sync.unreachable) console.log(`GitHub couldn't be reached (${sync.unreachable}); it gets the undo next time.`);
  if (sync.problems.length) console.log(`GitHub needs tidying; ask Claude to sort it out:\n- ${sync.problems.join('\n- ')}`);
}
