// Usage: npm run legacy -> check out the pre-refactor game into .legacy/ so `npm run dev` serves it at /legacy/.
import { existsSync } from 'node:fs';
import { git } from './lib.mjs';

const TAG = 'pre-refactor';
if (existsSync('.legacy/.git')) git(['-C', '.legacy', 'checkout', '-q', '--detach', TAG]);
else git(['worktree', 'add', '-f', '--detach', '.legacy', TAG]);
console.log(`/legacy/ now serves ${git(['-C', '.legacy', 'log', '-1', '--format=%h %s'])}`);
