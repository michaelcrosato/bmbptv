// Usage: npm run replay:import -- recordings/<file>.json [name]
// Copies an F10 flight recording into tests/recordings/<name>.json, where tests/replay/recordings.spec.js replays
// it exactly and fails on any page error or divergence. Then reproduce the owner's report inside that replay
// (add assertions for what went wrong), fix the bug, and keep the recording as the test that keeps it fixed.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

const [file, name] = process.argv.slice(2);
if (!file) {
  console.error('Usage: npm run replay:import -- recordings/<file>.json [name]');
  process.exit(2);
}
const rec = JSON.parse(readFileSync(file, 'utf8'));
if (rec.version !== 1) throw new Error('not a flight recording');
const target = `tests/recordings/${(name || basename(file, '.json')).replace(/[^w-]/g, '-')}.json`;
mkdirSync('tests/recordings', { recursive: true });
copyFileSync(file, target);
console.log(`Imported ${target}: ${rec.steps} steps from a ${rec.start.kind} start${rec.truncated ? ' (truncated at 5 MB)' : ''}.`);
