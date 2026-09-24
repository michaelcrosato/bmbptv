#!/usr/bin/env node
// Step back one step without losing anything.
//   - Unsaved changes? They are set aside with `git stash` (bring back: `git stash pop`).
//   - Otherwise the latest checkpoint is reversed by a new commit, which is checked and sent to GitHub like any
//     checkpoint, so an undo can be undone by running `npm run undo` again.
import {execFileSync, spawnSync} from 'node:child_process';
import {catchUpWithGitHub} from './github.mjs';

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
    spawnSync('git', ['revert', '--abort'], {stdio: 'ignore'});
    console.log(`Couldn't undo "${subject}" automatically; nothing changed. Ask Claude to roll it back.`);
    process.exit(1);
  }
  console.log(`Undid: ${subject}\nRun npm run undo again to undo that undo.`);
  // Sent the way every checkpoint is, so nothing unchecked reaches GitHub.
  process.exit(spawnSync(process.execPath, ['scripts/checkpoint.mjs'], {stdio: 'inherit'}).status ?? 1);
}
