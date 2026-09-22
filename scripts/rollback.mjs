// Usage: npm run rollback            -> undo the last checkpoint
//        npm run rollback -- 3       -> undo the last 3 checkpoints
//        npm run rollback -- <sha>   -> go back to that exact checkpoint
import { execSync } from 'node:child_process';

const git = (args) => execSync(`git ${args}`, { encoding: 'utf8' }).trim();
const arg = process.argv[2] ?? '1';
const target = /^\d{1,3}$/.test(arg) ? `HEAD~${arg}` : arg;
const targetSha = git(`rev-parse --short ${target}`);

const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
const safety = `before-rollback-${stamp}`;
if (git('status --porcelain')) git(`stash push -u -m "${safety} uncommitted work"`);
git(`tag ${safety}`);
git(`reset --hard ${targetSha}`);

console.log(`Rolled back to ${git('log -1 --format="%h %s"')}`);
console.log(`Undo this rollback with: git reset --hard ${safety}`);
