// npm run typecheck: TypeScript 7 checks the game's JavaScript in strict mode (tsconfig.json: allowJs, checkJs, strict).
// Every file must be clean. Fix an error with a JSDoc type (/** @param {Enemy} e */, /** @type {HTMLInputElement} */
// (el)); shared types are in src/types.d.ts and src/rooms/contract.d.ts. `npm run same-code` proves a typing-only change.
import { runCommand } from './lib.mjs';

const run = await runCommand('npx tsc -p tsconfig.json', { timeoutMs: 180_000 });
const errors = run.output.split('\n').filter((l) => /error TS\d+/.test(l));
if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} type errors. Fix them above (strict mode; every file must be clean).`);
  process.exit(1);
}
console.log('No type errors (strict mode, every file).');
