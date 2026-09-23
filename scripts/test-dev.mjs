// npm run test:dev: the smoke tests and the @gate replays against Vite's dev server (unbundled ES modules),
// to prove development and the production build behave the same.
import { runCommand } from './lib.mjs';

process.env.BMBP_SERVE = 'vite';
// WHY: the dev server transforms every module on request; more parallel pages than this starve page loads.
process.env.BMBP_WORKERS ||= '6';
for (const cmd of ['npx playwright test --project smoke', 'npx playwright test --project replay --grep @gate']) {
  const run = await runCommand(cmd, { timeoutMs: 900_000 });
  console.log(run.output.trim().split('\n').slice(-3).join('\n'));
  if (run.status !== 0) process.exit(1);
}
