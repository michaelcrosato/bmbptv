// The live records database refuses a whole save if it has a key its save function does not list, so every key the
// game sends must be in the newest migration's lists. A new room, secret, prize, stat or award needs a new migration
// in supabase/migrations, applied to the database before the game that sends it is published (supabase/README.md).
import {readdirSync, readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {RECORD_LIMITS} from '../records.data.ts';
import {progressEmpty} from '../tally/progress.ts';

const MIGRATIONS = new URL('../../../supabase/migrations/', import.meta.url);

// The section -> keys lists of the newest bmbp_save_progress.
function allowedKeys(): Record<string, string[]> {
  const files = readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql')).sort().reverse();
  const sql = files.map(f => readFileSync(new URL(f, MIGRATIONS), 'utf8'))
    .find(text => text.includes('function public.bmbp_save_progress'));
  if (!sql) throw new Error('no migration defines bmbp_save_progress');
  const lists = [...sql.matchAll(/when '(\w+)' then array\[([^\]]*)\]/g)];
  return Object.fromEntries(lists.map(m => [m[1], [...(m[2] ?? '').matchAll(/'(\w+)'/g)].map(k => k[1] ?? '')]));
}

describe('the records database', () => {
  it('accepts every key the game saves', () => {
    const allowed = allowedKeys(), sent = progressEmpty() as unknown as Record<string, Record<string, number>>;
    const refused = Object.entries(sent).flatMap(([section, keys]) =>
      Object.keys(keys).filter(key => !allowed[section]?.includes(key)).map(key => `${section}.${key}`));
    expect(refused, 'add these to a new migration and apply it before publishing').toEqual([]);
  });

  it('accepts the largest record the game can save (16,000 bytes)', () => {
    const full = progressEmpty() as unknown as Record<string, Record<string, number>>;
    for (const section of Object.values(full)) {
      for (const key of Object.keys(section)) section[key] = RECORD_LIMITS.number;
    }
    expect(JSON.stringify(full).length).toBeLessThan(16_000);
  });
});
