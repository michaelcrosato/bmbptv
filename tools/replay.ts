#!/usr/bin/env node
// `npm run replay <session.json>`: replay a recorded session (Dev Mode's "save session", a bug report) in Node on this
// build, and name the first fingerprint that differs. Exit 0 when it replays exactly.
import {readFileSync} from 'node:fs';
import {ROOM_SIMS} from '../src/rooms/room-sims.ts';
import {checkSession, makeRoomRegistry, replaySession, SIM_TUNING} from '../src/sim/sim-api.ts';

const file = process.argv[2];
if (!file) {
  console.log('usage: npm run replay <session.json>');
  process.exit(1);
}
let raw: unknown;
try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch (error) {
  console.log(`cannot read ${file}: ${(error as Error).message}`);
  process.exit(1);
}
const checked = checkSession(raw);
if (!checked.ok) {
  console.log(`not a session file: ${checked.errors.slice(0, 3).join('; ')}`);
  process.exit(1);
}
const decls = [...SIM_TUNING, ...ROOM_SIMS.flatMap(r => r.tuning)];
const report = replaySession(checked.session, decls, makeRoomRegistry(ROOM_SIMS));
for (const p of report.problems.slice(0, 3)) console.log(`note: ${p}`);
if (report.ok) {
  console.log(`replays exactly: ${report.steps} steps, ${report.checked} fingerprints`);
  process.exit(0);
}
console.log(`differs after ${report.steps} steps (${report.checked} fingerprints matched)`);
if (report.mismatch) console.log(JSON.stringify(report.mismatch).slice(0, 600));
process.exit(1);
