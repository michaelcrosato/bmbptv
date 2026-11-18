#!/usr/bin/env node
// `npm run hub:catalogue`: the package (tools/package.mjs, with its screenshots) checked by 52in1's own catalogue
// checker. Every ✗ is fixed and every ! looked at (AI Hub Catalogue v1, *Checks*). The checker is 52in1's, not kept
// here: `HUB_CATALOGUE_CHECK` (a path), else a 52in1 clone beside this repo (`../52in1/lib/hub/`), else the copy
// already fetched into `.agent/cache/hub/`, else fetched from 52in1.com as catalogue.md's *Checks* says.
//   npm run hub:catalogue [-- --online] [package options…]
// --online also compares the game with the wall at 52in1.com (its name on disk, source, series and model spelling).
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {root} from './files.mjs';

const URL = 'https://52in1.com/lib/hub/catalogue-check.mjs';
const CACHED = join(root, '.agent/cache/hub/catalogue-check.mjs');

async function checker() {
  const own = process.env.HUB_CATALOGUE_CHECK;
  if (own) return own;
  const clone = join(root, '../52in1/lib/hub/catalogue-check.mjs');
  if (existsSync(clone)) return clone;
  if (existsSync(CACHED)) return CACHED;
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`hub:catalogue: no 52in1 checker (no ../52in1 clone, and ${URL} answered ${res.status})`);
  mkdirSync(dirname(CACHED), {recursive: true});
  writeFileSync(CACHED, await res.text());
  return CACHED;
}

const args = process.argv.slice(2);
const online = args.includes('--online');
const pack = spawnSync(process.execPath, ['tools/package.mjs', ...args.filter(a => a !== '--online')],
  {cwd: root, stdio: 'inherit'});
if (pack.status !== 0) process.exit(1);
const check = spawnSync(process.execPath, [await checker(), 'dist/52in1', ...(online ? [] : ['--offline'])],
  {cwd: root, stdio: 'inherit'});
process.exit(check.status ?? 1);
