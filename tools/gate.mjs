#!/usr/bin/env node
// `npm run gate`: what every commit must pass. Stages run in parallel; each prints one line, and a failure adds at
// most five lines of detail. Full logs go to .agent/logs/gate-<stage>.log.
import {spawn} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {root} from './files.mjs';

const node = process.execPath;
const STAGES = [
  {name: 'types', cmd: [node, 'node_modules/typescript/bin/tsc', '-p', '.', '--pretty', 'false']},
  {name: 'lint', cmd: [node, 'node_modules/eslint/bin/eslint.js', '--cache', '--cache-location', '.agent/cache/eslint',
    '--format', './tools/eslint-format.mjs', '--no-error-on-unmatched-pattern', 'src', 'tools', 'tests', 'vite.config.ts', 'playwright.config.ts']},
  {name: 'boundaries', cmd: [node, 'tools/boundaries.mjs']},
  {name: 'names', cmd: [node, 'tools/names.mjs']},
  // Vitest leaves a folder of compiled modules in the temp folder after every run; a RAM-backed /tmp filled up with
  // them until browsers crashed. It gets a temp folder of its own here, removed when it finishes.
  {name: 'unit', cmd: [node, 'node_modules/vitest/vitest.mjs', 'run', '--reporter=dot', '--passWithNoTests'],
    ownTmp: true},
  {name: 'budget', cmd: [node, 'tools/budget.mjs', '--check']},
  {name: 'assets', cmd: [node, 'tools/build-check.mjs']},
  {name: 'readmes', cmd: [node, 'tools/readme-facts.mjs', '--check']},
  {name: 'lines', cmd: [node, 'tools/lines-check.mjs']},
  {name: 'one-file', cmd: [node, 'tools/one-file.mjs', '--check']},
];

mkdirSync('.agent/logs', {recursive: true});
mkdirSync('.agent/cache', {recursive: true});
const only = process.argv.slice(2);
const stages = only.length ? STAGES.filter(s => only.includes(s.name)) : STAGES;
const started = Date.now();

// Each stage runs in its own process group. Stopped from outside (the checkpoint's time limit, Ctrl-C, a closed
// terminal), the gate takes every group down with it, so a test stuck in an endless loop doesn't outlive the run.
const children = [];
for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
  process.on(signal, () => {
    for (const child of children) try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already finished */ }
    process.exit(1);
  });
}

function run(stage) {
  return new Promise(done => {
    const tmp = stage.ownTmp ? mkdtempSync(join(root, '.agent/cache/tmp-')) : '';
    const child = spawn(stage.cmd[0], stage.cmd.slice(1), {cwd: root, detached: true,
      env: {...process.env, FORCE_COLOR: '0', NO_COLOR: '1', ...(tmp ? {TMPDIR: tmp} : {})}});
    children.push(child);
    let out = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    child.on('close', code => {
      if (tmp) rmSync(tmp, {recursive: true, force: true});
      done({...stage, code, out});
    });
  });
}

// The first lines that say what went wrong, without progress noise.
function detail(stage) {
  const lines = stage.out.split('\n').map(l => l.replace(/\s+$/, '')).filter(Boolean);
  const pick = {
    types: l => /error TS/.test(l),
    lint: l => /:\d+:\d+:/.test(l),
    unit: l => /FAIL|AssertionError|Error:|expected|×|✗/.test(l),
  }[stage.name];
  const chosen = pick ? lines.filter(pick) : lines;
  return (chosen.length ? chosen : lines.slice(-5)).slice(0, 5).map(l => `    ${l.slice(0, 220)}`);
}

const results = await Promise.all(stages.map(run));
let failed = 0;
for (const r of results) {
  writeFileSync(`.agent/logs/gate-${r.name}.log`, r.out);
  const ok = r.code === 0;
  if (!ok) failed++;
  const summary = ok ? (r.out.trim().split('\n').filter(Boolean).pop() || 'ok').slice(0, 100) : 'FAILED';
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.name.padEnd(10)} ${ok ? summary : ''}`.trimEnd());
  if (!ok) console.log(detail(r).join('\n'));
}
const secs = ((Date.now() - started) / 1000).toFixed(1);
console.log(failed ? `gate failed: ${failed} stage(s), ${secs}s (logs in .agent/logs/)` : `gate passed in ${secs}s`);
process.exit(failed ? 1 : 0);
