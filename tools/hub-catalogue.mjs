#!/usr/bin/env node
// `npm run hub:catalogue`: the package (tools/package.mjs, with its screenshots) checked by 52in1's own catalogue
// checker. Every ✗ is fixed and every ! looked at (AI Hub Catalogue v1, *Checks*). The checker is 52in1's, not kept
// here (tools/hub-file.mjs finds it), as catalogue.md's *Checks* runs it.
//   npm run hub:catalogue [-- --online] [package options…]
// --online also compares the game with the wall at 52in1.com (its name on disk, source, series and model spelling).
import {spawnSync} from 'node:child_process';
import {root} from './files.mjs';
import {hubFile} from './hub-file.mjs';

const args = process.argv.slice(2);
const online = args.includes('--online');
const pack = spawnSync(process.execPath, ['tools/package.mjs', ...args.filter(a => a !== '--online')],
  {cwd: root, stdio: 'inherit'});
if (pack.status !== 0) process.exit(1);
const check = spawnSync(process.execPath, [await hubFile('catalogue-check.mjs'), 'dist/52in1', ...(online ? [] : ['--offline'])],
  {cwd: root, stdio: 'inherit'});
process.exit(check.status ?? 1);
