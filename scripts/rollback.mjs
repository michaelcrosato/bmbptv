#!/usr/bin/env node
// Put the game back as it was at an earlier commit, saved as one new checkpoint:   npm run rollback -- <commit>
// (`npm run history` lists commits.) Unsaved changes are set aside first (bring back: `git stash pop`). The saving
// tools, their npm commands and the rules stay as they are now, so the rollback and everything after it still reach
// GitHub. If the rolled-back game fails the checks, nothing changes: it is set aside and unsaved changes come back.
import {execFileSync, spawnSync} from 'node:child_process';

process.chdir(new URL('..', import.meta.url).pathname);
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim();
// The game has no runtime dependencies, so package.json and its lock describe only the (installed) tools.
const KEEP = ['scripts', '.claude', 'CLAUDE.md', 'AGENTS.md', '.gitignore', 'package.json', 'package-lock.json']
  .map(path => `:(top,exclude)${path}`);

const target = process.argv[2] || '';
const commit = spawnSync('git', ['rev-parse', '--verify', '-q', `${target}^{commit}`], {encoding: 'utf8'}).stdout.trim();
if (!target || !commit) {
  console.log(`${target ? `"${target}" isn't a commit here.` : 'Which commit?'} Usage: npm run rollback -- <commit> ` +
    '(npm run history lists them).');
  process.exit(1);
}
const before = git('rev-parse', 'HEAD');
const stamp = new Date().toLocaleString();
const setAside = Boolean(git('status', '--porcelain'));
if (setAside) {
  git('stash', 'push', '--include-untracked', '-m', `Set aside by npm run rollback on ${stamp}`);
  console.log('Unsaved changes were set aside first. To bring them back: git stash pop');
}
git('restore', `--source=${commit}`, '--staged', '--worktree', '--', ':/', ...KEEP);
if (!git('status', '--porcelain')) {
  console.log('Nothing to roll back: the game is already as it was then.');
  if (setAside) git('stash', 'pop', '--index');
  process.exit(0);
}
const was = git('log', '-1', '--format=%s', commit);
const message = `Roll back to ${commit.slice(0, 7)} (${was.length > 45 ? `${was.slice(0, 42)}...` : was})`;
const saved = spawnSync(process.execPath, ['scripts/checkpoint.mjs', message], {stdio: 'inherit'}).status;
if (git('rev-parse', 'HEAD') === before) {
  // Not saved (the checks failed): keep the rolled-back files as a stash of their own and put things back.
  git('stash', 'push', '--include-untracked', '-m', `Rollback to ${commit.slice(0, 7)} that failed the checks, ${stamp}`);
  if (setAside) git('stash', 'pop', '--index', 'stash@{1}');
  console.log('The rollback was not saved, so the game is as it was before. The rolled-back files are kept in ' +
    '`git stash list`; ask Claude to look into it.');
  process.exit(1);
}
process.exit(saved ?? 1);
