// Mutation run: measures whether the test suite would notice a lost override layer (the most likely fold mistake).
// For every layer found by check-overrides, builds the game with that one assignment removed and runs the replay
// suite against it; a mutant is "caught" when any replay fails.
// Usage: node tools/mutate.mjs [--only name,name] [--parallel 4] [--workers 6] [--grep pattern]
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildGame } from '../scripts/build.mjs';
import { runCommand } from '../scripts/lib.mjs';
import { findOverrides } from './check-overrides.mjs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const only = arg('--only')?.split(',');
const parallel = Number(arg('--parallel', 4));
const workers = Number(arg('--workers', 6));
const grep = arg('--grep');
const { code } = buildGame();
const layers = findOverrides().found.filter((f) => f.kind !== 'alias' && (!only || only.includes(f.name)));
const dir = 'test-results/mutants';
mkdirSync(dir, { recursive: true });

const results = [];
let next = 0;
async function worker(slot) {
  while (next < layers.length) {
    const i = next++;
    const layer = layers[i];
    const file = `${dir}/mutant-${i}.js`;
    writeFileSync(file, code.slice(0, layer.start) + 'void 0' + code.slice(layer.end));
    const port = 47400 + slot;
    const cmd = `npx playwright test --project replay --max-failures=1 --reporter=line${grep ? ` --grep "${grep}"` : ''}`;
    process.env.BMBP_GAME_OVERRIDE = file;
    process.env.BMBP_TEST_PORT = String(port);
    process.env.BMBP_WORKERS = String(workers);
    const run = await runCommand(cmd, { timeoutMs: 900_000 });
    const failed = run.output.match(/› (?:replay|coop) ([\w-]+)/g)?.find((m) => run.output.includes(`${m}`)) ?? '';
    const caughtBy = run.status === 0 ? null : (run.output.match(/\d+\) \[replay\] › [^›]+› (?:replay|coop) ([\w-]+)/)?.[1] ?? failed ?? 'unknown');
    results.push({ ...layer, caught: run.status !== 0, caughtBy });
    console.log(`${run.status !== 0 ? 'CAUGHT  ' : 'SURVIVED'} ${layer.name} @ ${layer.at}${caughtBy ? ` by ${caughtBy}` : ''}`);
  }
}
await Promise.all(Array.from({ length: parallel }, (_, s) => worker(s)));
const caught = results.filter((r) => r.caught).length;
console.log(`\nMutation score: ${caught}/${results.length} (${Math.round((100 * caught) / results.length)}%)`);
writeFileSync(`${dir}/summary.json`, JSON.stringify(results.map(({ start, end, ...r }) => r), null, 1));
