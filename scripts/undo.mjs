#!/usr/bin/env node
// Step back one step without losing anything.
//   - Unsaved changes? They are set aside with `git stash` (bring back: `git stash pop`).
//   - Otherwise the latest checkpoint is reversed by a new commit, so an undo can be undone
//     by running `npm run undo` again.
import {execFileSync} from 'node:child_process';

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
}
