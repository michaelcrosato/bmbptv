// Element ids a reader can find: every id the scripts create or look up should be written in index.html (or inside a
// <template> there). Two ratchets in .agent/ratchet.json may only go down: ids that exist only in script strings
// (jsOnlyIds) and ids computed from data (computedIds, e.g. 'dev-' + key).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { htmlIds, scriptIds } from '../../tools/lib/dom-ids.mjs';

const RATCHET = JSON.parse(readFileSync('.agent/ratchet.json', 'utf8'));
const html = htmlIds(readFileSync('index.html', 'utf8'));
const { literal, created, queried, computed } = scriptIds('.');

test(`ids used by scripts but missing from index.html stay at or below the ratchet (${RATCHET.jsOnlyIds})`, () => {
  const jsOnly = [...literal.keys()].filter((id) => !html.has(id)).sort();
  assert.ok(
    jsOnly.length <= RATCHET.jsOnlyIds,
    `${jsOnly.length} ids exist only in scripts (ratchet ${RATCHET.jsOnlyIds}). Write new elements in index.html ` +
      `(a <template> for repeated or late-built markup) instead of building them in JS. Script-only ids:\n  ${jsOnly
        .map((id) => `${id} (${literal.get(id)[0]})`)
        .join('\n  ')}`,
  );
});

test(`ids computed from data stay at or below the ratchet (${RATCHET.computedIds})`, () => {
  assert.ok(
    computed.length <= RATCHET.computedIds,
    `${computed.length} computed ids (ratchet ${RATCHET.computedIds}); prefer a literal id or a class/data attribute. ` +
      `Sites: ${computed.join(', ')}`,
  );
});

test('every id a script looks up is written in index.html or created by a script', () => {
  assert.ok(queried.size > 100, 'the id scanner found almost no lookups; has the $() helper been renamed?');
  // A lookup of an id nobody writes is a typo or dead code (or the id is computed where it is created: then list it).
  const COMPUTED_ELSEWHERE = new Set(Object.keys(RATCHET.idsCreatedFromData ?? {}));
  const orphans = [...queried.keys()].filter((id) => !html.has(id) && !created.has(id) && !COMPUTED_ELSEWHERE.has(id));
  assert.deepEqual(orphans.map((id) => `${id} (${queried.get(id)[0]})`), []);
});
