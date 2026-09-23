import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Reads a top-level `const NAME = { ... }` (optionally wrapped in Object.freeze) as data.
const literal = (file, name) => {
  const src = readFileSync(`src/game/${file}`, 'utf8');
  const at = src.indexOf(`const ${name} = `);
  assert.ok(at >= 0, `${name} not found in ${file}`);
  const open = src.indexOf('{', at);
  const close = src.indexOf('}', open);
  return Function(`return (${src.slice(open, close + 1).replace(/\/\/.*$/gm, '')})`)();
};

// A guest silently rejects any snapshot with a list over its limit (and freezes on WAITING FOR THE HOST),
// so the host must never produce more than the guest accepts.
test('every co-op guest limit is at least what the host can produce', () => {
  const caps = literal('018-state.js', 'ENTITY_CAPS');
  const limits = literal('265-coop-net-b.js', 'COOP_LIMITS');
  for (const [k, cap] of Object.entries(caps)) assert.ok(limits[k] >= cap, `COOP_LIMITS.${k} (${limits[k]}) is below ENTITY_CAPS.${k} (${cap})`);
});

test('every list a guest takes from a host snapshot has a guest limit', () => {
  const owned = literal('265-coop-net-b.js', 'COOP_HOST_OWNED');
  const limits = literal('265-coop-net-b.js', 'COOP_LIMITS');
  for (const [field, key] of Object.entries(owned))
    if (field !== 'boss') assert.ok(Object.hasOwn(limits, key), `COOP_HOST_OWNED.${field} ('${key}') has no COOP_LIMITS entry`);
});
