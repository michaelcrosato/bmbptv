import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGame } from '../../scripts/build.mjs';

// Sound.playLocal silently ignores names it has no case for, so a typo or a new sound name plays nothing.
test('every sound the game plays by name exists in the sound switch', () => {
  const audio = readFileSync('src/game/020-audio.js', 'utf8');
  const names = new Set([...buildGame().code.matchAll(/audio\.play\('([A-Za-z]+)'\)/g)].map((m) => m[1]));
  const missing = [...names].filter((n) => !audio.includes(`case '${n}':`));
  assert.deepEqual(missing, [], `add a case to Sound.playLocal (src/game/020-audio.js) for: ${missing.join(', ')}`);
});
