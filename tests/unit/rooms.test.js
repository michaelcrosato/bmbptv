// Themed rooms are plugins (src/rooms/<room>/plugin.js, chosen by src/rooms/registry.js). Shared code asks the active
// room's hooks; it never tests which room it is in, and rooms never test for each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { sep } from 'node:path';

const FILES = readdirSync('src', { recursive: true })
  .map((f) => `src/${f}`.split(sep).join('/'))
  .filter((f) => f.endsWith('.js'));
// Room and enemy-kind predicates, by the room folder that owns them.
const OWNER = {
  isX: 'experiment',
  isPaint: 'experiment',
  isXEnemy: 'experiment',
  isHalo: 'halo',
  isHEnemy: 'halo',
  isRobotron: 'robotron',
  isREnemy: 'robotron',
  isTilt: 'tilt',
  isTEnemy: 'tilt',
  isGauntlet: 'gauntlet',
  isGEnemy: 'gauntlet',
  isGeoRoom: 'geometry',
  isGeoEnemy: 'geometry',
};

test("room checks (isHalo(), isTilt(), isGEnemy(e)...) appear only in that room's folder and the registry", () => {
  const problems = [];
  for (const f of FILES) {
    if (f === 'src/rooms/registry.js') continue;
    const lines = readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (line.startsWith('import ')) return;
      for (const m of line.matchAll(/\b(is[A-Z][A-Za-z]*)\(/g)) {
        const owner = OWNER[m[1]];
        if (owner && !f.startsWith(`src/rooms/${owner}/`)) problems.push(`${f}:${i + 1} calls ${m[1]}()`);
      }
    });
  }
  assert.deepEqual(problems, [], 'Use activeRoom()?.hook?.() / enemyHome(type)?.hook?.() instead (src/rooms/AGENTS.md)');
});

// The rest of the coupling: shared code still calls some room functions directly. This number may only go down.
test('shared code imports no more room internals than the ratchet allows', () => {
  const ratchet = JSON.parse(readFileSync('.agent/ratchet.json', 'utf8')).roomInternals;
  let count = 0;
  for (const f of FILES.filter((f) => !f.startsWith('src/rooms/') && !f.startsWith('src/testing/')))
    for (const m of readFileSync(f, 'utf8').matchAll(/^import \{([^}]*)\} from '[./]*rooms\/[a-z]+\/([a-z0-9-]+)\.js';/gm))
      if (!['data', 'tuning', 'plugin', 'registry'].includes(m[2])) count += m[1].split(',').filter((s) => s.trim()).length;
  assert.ok(count <= ratchet, `shared code imports ${count} room internals; the ratchet is ${ratchet}. Add a plugin hook instead.`);
  if (count < ratchet) console.log(`room internals ${count} < ratchet ${ratchet}: lower .agent/ratchet.json roomInternals`);
});
