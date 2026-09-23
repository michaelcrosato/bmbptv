// npm run typecheck: TypeScript 7 checks the game's JavaScript in strict mode (tsconfig.json: allowJs, checkJs, strict).
// Files that are not clean yet have an error budget in .agent/type-debt.json; a budget may only go down and every
// other file must have none. Fix an error with a JSDoc type (/** @param {Enemy} e */, /** @type {HTMLInputElement} */
// (el)); never raise a budget. `npm run typecheck -- --lower` writes the lower counts back after a cleanup.
import { readFileSync, writeFileSync } from 'node:fs';
import { runCommand } from './lib.mjs';

const DEBT = new URL('../.agent/type-debt.json', import.meta.url);
const debt = JSON.parse(readFileSync(DEBT, 'utf8'));
const run = await runCommand('npx tsc -p tsconfig.json', { timeoutMs: 180_000 });
const errors = run.output.split('\n').filter((l) => /error TS\d+/.test(l));
const count = {};
for (const e of errors) {
  const file = e.slice(0, e.indexOf('(')).replaceAll('\\', '/');
  count[file] = (count[file] ?? 0) + 1;
}
const over = Object.entries(count).filter(([f, n]) => n > (debt[f] ?? 0));
if (over.length) {
  const files = new Set(over.map(([f]) => f));
  console.error(errors.filter((e) => files.has(e.slice(0, e.indexOf('(')).replaceAll('\\', '/'))).join('\n'));
  for (const [f, n] of over) console.error(`${f}: ${n} type errors; its budget is ${debt[f] ?? 0}.`);
  console.error('\nFix the new errors above (.agent/type-debt.json budgets only go down).');
  process.exit(1);
}
const lower = Object.keys(debt).filter((f) => (count[f] ?? 0) < debt[f]);
if (process.argv.includes('--lower') && lower.length) {
  for (const f of lower) if (count[f]) debt[f] = count[f];
  else delete debt[f];
  writeFileSync(DEBT, JSON.stringify(debt, null, 2) + '\n');
  console.log(`Lowered the budget of ${lower.length} files.`);
}
const total = Object.values(count).reduce((a, b) => a + b, 0);
console.log(
  `${total} strict type errors in ${Object.keys(count).length} files (all within budget).` +
    (lower.length && !process.argv.includes('--lower') ? ` ${lower.length} files are under budget: npm run typecheck -- --lower.` : ''),
);
