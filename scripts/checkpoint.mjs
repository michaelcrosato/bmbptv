// Mid-turn checkpoint for agents: run the gate, then commit everything with a typed, agent-written message.
// Usage: npm run checkpoint -- --kind harness|refactor|behavior|docs -m "what changed" [--body "details"] [--test "npm test"] [--no-test]
//   harness:  tests, scripts, tools, docs, config only (no game code)
//   refactor: game code changed, every golden replay byte-identical
//   behavior: game behavior changed on purpose (bug fix, feature); goldens re-blessed with a logged reason
import { git, runCommand } from './lib.mjs';

const KINDS = ['harness', 'refactor', 'behavior', 'docs'];
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const kind = opt('--kind');
const message = opt('-m');
const body = opt('--body');
const testCmd = args.includes('--no-test') ? null : opt('--test') ?? 'npm test';

if (!KINDS.includes(kind) || !message) {
  console.error(`Usage: npm run checkpoint -- --kind ${KINDS.join('|')} -m "message" [--body "..."] [--test "cmd"] [--no-test]`);
  process.exit(2);
}
if (!git(['status', '--porcelain'])) {
  console.log('Nothing to commit.');
  process.exit(0);
}

if (testCmd) {
  const run = await runCommand(testCmd, { echo: false });
  if (run.status !== 0) {
    console.error(run.output.trim().split('\n').slice(-60).join('\n'));
    console.error(`\n${testCmd} ${run.timedOut ? 'timed out' : 'failed'}; nothing was committed.`);
    process.exit(1);
  }
}

const before = git(['rev-parse', 'HEAD']);
git(['add', '-A']);
const files = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
const trailer = 'Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>';
const bodyText = [body, testCmd ? `Checked with: ${testCmd}` : 'Not tested (--no-test).', trailer].filter(Boolean).join('\n\n');
git(['commit', '-q', '-m', `${kind}: ${message}`, '-m', bodyText]);
const after = git(['rev-parse', 'HEAD']);
if (after === before) {
  console.error('git commit did not move HEAD; nothing was saved.');
  process.exit(1);
}
console.log(`Checkpoint ${after.slice(0, 7)} ${kind}: ${message} (${files.length} files)`);
