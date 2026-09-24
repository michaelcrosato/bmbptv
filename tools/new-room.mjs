#!/usr/bin/env node
// `npm run new:room <id>`: create src/rooms/<id>/ from the template and register it in both registries.
// The new room is a playable empty themed room (practice: walk around, nothing attacks) ready to fill in.
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import './files.mjs';

const id = (process.argv[2] || '').trim();
if (!/^[a-z][a-z0-9]{1,15}$/.test(id)) {
  console.log('usage: npm run new:room <id>   (lowercase letters and digits, 2-16 characters)');
  process.exit(1);
}
const dir = `src/rooms/${id}`;
if (existsSync(dir)) { console.log(`${dir} already exists`); process.exit(1); }
const UP = id.toUpperCase(), Cap = id[0].toUpperCase() + id.slice(1);

const files = {
  [`${id}-room.ts`]: `// ${Cap}: the room's contract (simulation side). Shared code calls these hooks; see sim/rooms/room-contract.ts.
import type {RoomSim} from '../../sim/sim-api.ts';
import {${UP}_ENTRY, ${UP}_GUIDE, ${UP}_RULES} from './${id}.data.ts';
import {${UP}_TUNING} from './${id}-tuning.ts';
import {new${Cap}State, type ${Cap}State} from './${id}-state.ts';

export const ${UP}_ROOM: RoomSim<${Cap}State, null, null> = {
  id: '${id}',
  entry: ${UP}_ENTRY,
  secretRoom: null,
  flags: {perksOff: true, ownsCombat: true, fullScreen: false, solo: true},
  enemyTypes: {},
  enemyNames: {},
  tuning: ${UP}_TUNING.decls,
  guide: ${UP}_GUIDE,
  ruleCard: ${UP}_RULES,
  practice: [{id: 'standard', label: 'STANDARD', detail: '5 lives, blaster', lives: 5, weapon: 'blaster'}],
  devActions: [],
  keys: [],
  initRoom: () => new${Cap}State(),
};
`,
  [`${id}-state.ts`]: `// ${Cap}'s state: plain data in world.room (and player.room / enemy.room when used).
export interface ${Cap}State { t: number }

export function new${Cap}State(): ${Cap}State { return {t: 0}; }
`,
  [`${id}-tuning.ts`]: `// ${Cap}'s tunable values, shown in Dev Mode.
import {defineTuning} from '../../tuning/tuning-api.ts';

export const ${UP}_TUNING = defineTuning('${id}', {
  speed: {type: 'num', def: 1, min: 0.1, max: 4, step: 0.05, label: 'Game speed', tab: '${Cap}'},
});
`,
  [`${id}.data.ts`]: `// ${Cap}'s data: catalogue entry, guide and rule card. Plain values only.
import type {RoomEntry} from '../../content/content-api.ts';
import type {RoomGuide, RuleCard} from '../../sim/sim-api.ts';

export const ${UP}_ENTRY: RoomEntry = {
  id: '${id}', name: '${UP}', short: '${UP}', tier: 3, theme: '${id}', kind: 'themed', color: '#9fe0d0', map: [0, 0],
  links: [], parent: null, secret: null, challenge: 'Describe the goal in one line.', spawn: '', gun: null, doors: [],
  count: 0, vehicles: {}, hazard: null, rule: null,
};

export const ${UP}_GUIDE: RoomGuide = {
  title: '${UP}', subtitle: 'A NEW ROOM', intro: 'What makes this room fun, in two sentences.',
  sections: [{heading: 'HOW TO WIN', lines: ['First rule.', 'Second rule.']}],
  controls: [['MOVE', 'W A S D']], practiceLabel: 'PRACTICE ${UP}',
};

export const ${UP}_RULES: RuleCard = {title: '${UP}', lines: ['First rule.', 'Second rule.'], tip: 'A tip.'};
`,
  [`${id}-view.ts`]: `// ${Cap}'s drawing side. The only file in this folder that may import render.
import type {RoomView} from '../../render/render-api.ts';
import './${id}.css';

export const ${UP}_VIEW: RoomView = {
  id: '${id}',
};
`,
  [`${id}.css`]: `/* ${Cap}'s HUD and guide styles. */
@layer rooms {
  body.room-${id} .hud-root { }
}
`,
  [`${id}.test.ts`]: `import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT} from '../../core/core-api.ts';
import {DEFAULT_TUNING} from '../../tuning/tuning-api.ts';
import {makeRoomRegistry, newRunWorld, practiceConfig, step} from '../../sim/sim-api.ts';
import {${UP}_ROOM} from './${id}-room.ts';

describe('${id}', () => {
  it('starts in practice and runs', () => {
    const w = newRunWorld(practiceConfig('${id}', 'P1'), 1);
    const ctx = {tuning: DEFAULT_TUNING, rooms: makeRoomRegistry([${UP}_ROOM])};
    for (let i = 0; i < 600; i++) step(w, [NEUTRAL_INPUT], [], ctx);
    expect(w.circuit.current).toBe('${id}');
  });
});
`,
  'README.md': `# ${Cap}

What the room is and how it plays, in a few lines. Contract: \`${id}-room.ts\` (simulation) and \`${id}-view.ts\`
(drawing). Data: \`${id}.data.ts\`. Tuning: \`${id}-tuning.ts\`.
`,
};

mkdirSync(dir, {recursive: true});
for (const [name, body] of Object.entries(files)) writeFileSync(`${dir}/${name}`, body);
for (const [file, suffix, kind] of [['src/rooms/room-sims.ts', 'room', 'ROOM'], ['src/rooms/room-views.ts', 'view', 'VIEW']]) {
  let src = readFileSync(file, 'utf8');
  src = src.replace(/\n(export const)/, `\nimport {${UP}_${kind}} from './${id}/${id}-${suffix}.ts';\n\n$1`);
  src = src.replace(/(= \[\n)/, `$1  ${UP}_${kind},\n`);
  writeFileSync(file, src);
}
console.log(`created ${dir}/ and registered ${UP}_ROOM and ${UP}_VIEW. Next: fill in ${id}.data.ts, then the hooks.`);
