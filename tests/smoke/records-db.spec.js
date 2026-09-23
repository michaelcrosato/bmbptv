// The live records database (supabase/migrations/) accepts everything the game syncs: it rejects unknown stats,
// prizes, rooms, secrets and achievements, so a renamed or new one would stop every signed-in player's saves.
import { test, expect } from '@playwright/test';
import { openGame } from '../replay/harness.js';
import { ALICE, as, recordsDb, save } from '../unit/records-db.js';

test('the records database accepts every stat, prize, room, secret and achievement the game saves', async ({
  page,
}) => {
  await openGame(page);
  const full = await page.evaluate(() => {
    const r = window.__bmbp.call('recordClean', {});
    for (const section of Object.values(r)) for (const key of Object.keys(section)) section[key] = 1;
    return r;
  });
  expect(Object.keys(full.rooms).length).toBeGreaterThan(30);
  const db = await recordsDb();
  await as(db, ALICE);
  const saved = await save(db, ALICE, '11111111-1111-4111-8111-111111111111', full);
  await db.close();
  expect(saved).toEqual(full);
});
