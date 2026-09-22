// Usage: npm run rollback            -> uncommitted changes? throw them away and stay on the last checkpoint.
//                                       otherwise undo the last checkpoint.
//        npm run rollback -- 3       -> undo the last 3 checkpoints
//        npm run rollback -- <sha>   -> go back to that exact checkpoint
// Everything is recoverable: the prior state is tagged before-rollback-<stamp>, uncommitted work is stashed.
import { git, stamp } from './lib.mjs';

const arg = process.argv[2];
const dirty = Boolean(git(['status', '--porcelain']));
// WHY: after a red turn nothing was committed, so "roll back" means "drop the failed attempt", not "also drop the last good checkpoint".
const target = arg === undefined ? (dirty ? 'HEAD' : 'HEAD~1') : /^\d{1,3}$/.test(arg) ? `HEAD~${arg}` : arg;
const targetSha = git(['rev-parse', '--short', `${target}^{commit}`]);

const safety = `before-rollback-${stamp()}`;
git(['tag', safety]);
let stashNote = '';
if (dirty) {
  git(['stash', 'push', '-u', '-m', `${safety} uncommitted work`]);
  stashNote = `\nUncommitted changes were stashed as "${safety} uncommitted work". Restore them with: git stash apply stash@{0} (if more stashes were made since, find it by name in: git stash list)`;
}
git(['reset', '--hard', targetSha]);

console.log(`Now at checkpoint ${git(['log', '-1', '--format=%h %s'])}`);
console.log(`Undo this rollback with: git reset --hard ${safety}${stashNote}`);
