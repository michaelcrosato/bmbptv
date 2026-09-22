// Usage: npm run discard  -> throw away uncommitted changes (a failed attempt) and stay on the last checkpoint.
// The changes are stashed, not deleted, so this is undoable.
import { git, stamp } from './lib.mjs';

if (!git(['status', '--porcelain'])) {
  console.log(`Nothing to discard. Still at checkpoint ${git(['log', '-1', '--format=%h %s'])}`);
  process.exit(0);
}
const name = `discarded-${stamp()}`;
git(['stash', 'push', '-u', '-m', name]);
console.log(`Discarded uncommitted changes. Still at checkpoint ${git(['log', '-1', '--format=%h %s'])}`);
console.log(`Bring them back with: git stash apply stash@{0} (if more stashes were made since, find "${name}" in: git stash list)`);
