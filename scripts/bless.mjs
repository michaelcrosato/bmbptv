// Re-record golden replays after an INTENDED behavior change, and log why.
// Usage: npm run bless -- -m "why the game now behaves differently" [--grep "room-tilt|dev-tilt"]
// Only for behavior commits. A refactor must leave every golden byte-identical.
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { git, runCommand } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const reason = opt('-m');
const grep = opt('--grep');
if (!reason) {
  console.error('Usage: npm run bless -- -m "why" [--grep pattern]');
  process.exit(2);
}
const cmd = `npx playwright test --project replay${grep ? ` --grep "${grep}"` : ''}`;
process.env.BMBP_BLESS = '1';
const run = await runCommand(cmd, { timeoutMs: 1_200_000 });
if (run.status !== 0) {
  console.error(run.output.trim().split('\n').slice(-40).join('\n'));
  console.error('Bless failed; goldens may be partially rewritten. Fix the errors, then bless again.');
  process.exit(1);
}
const changed = git(['status', '--porcelain', '--', 'tests/golden']).split('\n').filter(Boolean).map((l) => l.slice(3));
const LOG = 'docs/BLESS-LOG.md';
if (!existsSync(LOG)) writeFileSync(LOG, '# Bless log\n\nEvery re-recording of golden replays, newest last. Format: date | base commit | reason | goldens changed.\n\n');
const date = new Date().toISOString().slice(0, 10);
appendFileSync(LOG, `- ${date} | ${git(['rev-parse', '--short', 'HEAD'])} | ${reason} | ${changed.length ? changed.map((f) => f.replace('tests/golden/', '').replace('.json', '')).join(', ') : 'none'}\n`);
console.log(`Blessed. ${changed.length} golden(s) changed; logged in ${LOG}.`);
