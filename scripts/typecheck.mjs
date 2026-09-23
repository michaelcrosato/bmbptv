// npm run typecheck: TypeScript 7 checks the game's JavaScript (tsconfig.json: allowJs + checkJs, not yet strict).
// The error count is a ratchet (.agent/ratchet.json "typeErrors"): it may only go down. Fix an error or annotate the
// value (JSDoc: /** @type {HTMLInputElement} */ (el)); never raise the ratchet.
import { readFileSync } from 'node:fs';
import { runCommand } from './lib.mjs';

const ratchet = JSON.parse(readFileSync(new URL('../.agent/ratchet.json', import.meta.url), 'utf8')).typeErrors;
const run = await runCommand('npx tsc -p tsconfig.json', { timeoutMs: 180_000 });
const errors = run.output.split('\n').filter((l) => /error TS\d+/.test(l));
if (errors.length > ratchet) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} type errors; the ratchet allows ${ratchet}. Fix the new ones above.`);
  process.exit(1);
}
console.log(`${errors.length} type errors (ratchet ${ratchet}).` + (errors.length < ratchet ? ' Lower .agent/ratchet.json typeErrors to ' + errors.length + '.' : ''));
