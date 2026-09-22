// One-shot P2 tool: Prettier-format game.js and split the closure body into contiguous src/game fragments.
// Usage: node tools/format-split.mjs [game.js]   (verifies the joined build has the same syntax tree as the input)
import * as acorn from 'acorn';
import prettier from 'prettier';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { astEqual } from './ast-equal.mjs';
import { buildGame, FRAGMENT_DIR } from '../scripts/build.mjs';

const MAX_LINES = 1000;
// [original line where the section starts, slug]; statements are assigned by their original start line.
const SECTIONS = [
  [1, 'core'], [35, 'audio'], [259, 'font-sprites-prizes'], [336, 'weapons-perks'], [474, 'geometry-room'],
  [925, 'vehicles-sponsors-host'], [965, 'camera-combat'], [1164, 'pickups-damage'], [1416, 'circuit'],
  [1494, 'secrets-arcade-stage'], [1669, 'x-rooms'], [2398, 'rooms-blueprints'], [2594, 'circuit-travel'],
  [2758, 'combat-systems'], [2860, 'player-enemies'], [3083, 'update'], [3256, 'draw'], [3477, 'render-hud'],
  [3530, 'coop-base'], [3575, 'coop-net'], [4221, 'records'], [4537, 'coop-sim'], [4612, 'gauntlet'],
  [5154, 'tilt'], [5419, 'robotron'], [5700, 'halo'], [6288, 'dev-tools'], [6975, 'dev-wrap'],
  [6990, 'adaptive-geometry'], [7119, 'arcade-presentation'], [7371, 'view-route'], [7461, 'refine-tilt-assault'],
  [7580, 'gauntlet-class-choice'], [7975, 'title-art'], [8243, 'menu'], [8377, 'contestant-pass'],
  [8810, 'menu-input'], [8954, 'frame-loop'], [8974, 'room-editor'], [9357, 'boot'],
];

const input = process.argv[2] ?? 'game.js';
const original = readFileSync(input, 'utf8');
const ast = acorn.parse(original, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
const block = ast.body[0].expression.callee.body;
const [directive, ...allStatements] = block.body;
const statements = allStatements.filter((st) => st.type !== 'EmptyStatement');
if (directive.directive !== 'use strict') throw new Error('expected a use strict directive first');
const bodyText = original.slice(directive.end, block.end - 1);

const formatted = await prettier.format(bodyText, { parser: 'babel', printWidth: 120, singleQuote: true, quoteProps: 'preserve', endOfLine: 'lf' });
const fAst = acorn.parse(formatted, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
if (fAst.body.length !== statements.length) throw new Error(`statement count changed: ${statements.length} -> ${fAst.body.length}`);
const fLines = formatted.split('\n');
if (fLines.at(-1) === '') fLines.pop();

const sectionOf = (origLine) => SECTIONS.filter(([start]) => start <= origLine).at(-1)[1];

// Group statements into sections, then cut each section into chunks of at most MAX_LINES lines.
const chunks = [];
let prevEnd = 0; // formatted line index (0-based) after the previous statement
statements.forEach((st, i) => {
  const f = fAst.body[i];
  const startLine = prevEnd; // include comments/blank lines before the statement
  const endLine = i === statements.length - 1 ? fLines.length : f.loc.end.line; // exclusive
  prevEnd = endLine;
  const section = sectionOf(st.loc.start.line);
  const last = chunks.at(-1);
  if (last && last.section === section && endLine - last.start <= MAX_LINES) last.end = endLine;
  else chunks.push({ section, start: startLine, end: endLine });
});

rmSync(FRAGMENT_DIR, { recursive: true, force: true });
mkdirSync(FRAGMENT_DIR, { recursive: true });
const seen = {};
chunks.forEach((c, i) => {
  seen[c.section] = (seen[c.section] ?? 0) + 1;
  const suffix = chunks.filter((d) => d.section === c.section).length > 1 ? `-${seen[c.section]}` : '';
  const number = c.section === 'boot' ? 990 : (i + 1) * 10;
  const name = `${String(number).padStart(3, '0')}-${c.section}${suffix}.js`;
  writeFileSync(join(FRAGMENT_DIR, name), fLines.slice(c.start, c.end).join('\n') + '\n');
});

const diff = astEqual(original, buildGame().code);
if (diff) {
  console.error('SYNTAX TREE CHANGED at', diff.path, diff.a, diff.b);
  process.exit(1);
}
const sizes = readdirSync(FRAGMENT_DIR).map((f) => [f, readFileSync(join(FRAGMENT_DIR, f), 'utf8').split('\n').length - 1]);
console.log(sizes.map(([f, n]) => `${String(n).padStart(5)} ${f}`).join('\n'));
console.log(`${sizes.length} fragments, ${fLines.length} lines; syntax tree identical to ${input}.`);
