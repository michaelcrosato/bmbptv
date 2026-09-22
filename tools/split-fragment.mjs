// Usage: npm run split-fragment -- <fragment-file-name>
// Splits a src/game fragment in two at the top-level statement boundary nearest its middle. The second half gets
// a number between this fragment and the next one, so the joined build (and its syntax tree) is unchanged.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FRAGMENT_DIR, buildGame, fragmentNames } from '../scripts/build.mjs';
import { parse } from './codemod.mjs';

const file = process.argv[2];
const names = fragmentNames();
const i = names.indexOf(file);
if (i < 0) throw new Error(`no fragment ${file}`);
const before = buildGame().code;
const code = readFileSync(join(FRAGMENT_DIR, file), 'utf8');
const lines = code.split('\n');
const ast = parse(code);
// Candidate cut lines: the line after each top-level statement ends (comments before a statement travel with it).
const cuts = ast.body.slice(0, -1).map((st) => st.loc.end.line);
const mid = lines.length / 2;
const cut = cuts.reduce((best, c) => (Math.abs(c - mid) < Math.abs(best - mid) ? c : best), cuts[0]);
const num = Number(file.slice(0, 3));
const next = i + 1 < names.length ? Number(names[i + 1].slice(0, 3)) : 1000;
const newNum = Math.floor((num + next) / 2);
if (newNum === num) throw new Error(`no free number between ${num} and ${next}`);
const base = file.slice(4, -3).replace(/-\d+$/, '');
const firstName = file.replace(/\.js$/, '').match(/-\d+$/) ? file : `${String(num).padStart(3, '0')}-${base}-a.js`;
const secondName = `${String(newNum).padStart(3, '0')}-${base}-b.js`;
writeFileSync(join(FRAGMENT_DIR, file), lines.slice(0, cut).join('\n') + '\n');
writeFileSync(join(FRAGMENT_DIR, secondName), lines.slice(cut).join('\n').replace(/^\n+/, ''));
if (firstName !== file) renameSync(join(FRAGMENT_DIR, file), join(FRAGMENT_DIR, firstName));
if (buildGame().code.replace(/\n+/g, '\n') !== before.replace(/\n+/g, '\n')) throw new Error('split changed the joined build');
console.log(`${file} -> ${firstName} (${cut} lines) + ${secondName} (${lines.length - cut} lines)`);
