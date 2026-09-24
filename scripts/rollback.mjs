#!/usr/bin/env node
// Put the game back as it was at an earlier commit, saved as one new checkpoint:   npm run rollback -- <commit>
// (`npm run history` lists commits.) Unsaved changes are set aside first (bring back: `git stash pop`). The saving
// tools and rules stay as they are now, so the rollback and everything after it still reach GitHub.
import {execFileSync, spawnSync} from 'node:child_process';

process.chdir(new URL('..', import.meta.url).pathname);
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim();
const KEEP = ['scripts', '.claude', 'CLAUDE.md', '.gitignore'].map(path => `:(top,exclude)${path}`);

const target = process.argv[2] || '';
const commit = spawnSync('git', ['rev-parse', '--verify', '-q', `${target}^{commit}`], {encoding: 'utf8'}).stdout.trim();
if (!target || !commit) {
  console.log(`${target ? `"${target}" isn't a commit here.` : 'Which commit?'} Usage: npm run rollback -- <commit> ` +
    '(npm run history lists them).');
  process.exit(1);
}
if (git('status', '--porcelain')) {
  git('stash', 'push', '--include-untracked', '-m', `Set aside by npm run rollback on ${new Date().toLocaleString()}`);
  console.log('Unsaved changes were set aside first. To bring them back: git stash pop');
}
git('restore', `--source=${commit}`, '--staged', '--worktree', '--', ':/', ...KEEP);
if (!git('status', '--porcelain')) {
  console.log('Nothing to roll back: the game is already as it was then.');
  process.exit(0);
}
const was = git('log', '-1', '--format=%s', commit);
const message = `Roll back to ${commit.slice(0, 7)} (${was.length > 45 ? `${was.slice(0, 42)}...` : was})`;
process.exit(spawnSync(process.execPath, ['scripts/checkpoint.mjs', message], {stdio: 'inherit'}).status ?? 1);
