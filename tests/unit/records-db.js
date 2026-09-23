// The live records database (supabase/migrations/) in memory: PGlite with the parts of Supabase the migrations use
// (the anon/authenticated roles and auth.uid()). Shared by records-db.test.js and the smoke test that feeds it
// the game's own records.
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

export const ALICE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const BOB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

export async function recordsDb() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public,auth to anon,authenticated;
    insert into auth.users values('${ALICE}'),('${BOB}');`);
  const migrations = new URL('../../supabase/migrations/', import.meta.url);
  for (const file of (await readdir(migrations)).filter((f) => f.endsWith('.sql')).sort())
    await db.exec(await readFile(new URL(file, migrations), 'utf8'));
  return db;
}

/**
 * Act as a signed-in player (or as a visitor with role 'anon' and no user).
 * @param {PGlite} db
 * @param {string | null} user
 */
export async function as(db, user, role = 'authenticated') {
  await db.exec(`reset role; set role ${role};`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user || '']);
}

/**
 * What the game's sync sends: bmbp_save_progress(expected_player, device, progress).
 * @param {PGlite} db
 * @param {string} user
 * @param {string} device
 * @param {unknown} progress
 */
export async function save(db, user, device, progress) {
  const { rows } = await db.query('select public.bmbp_save_progress($1,$2,$3) as progress', [
    user,
    device,
    JSON.stringify(progress),
  ]);
  return /** @type {any} */ (rows[0]).progress;
}
