// The records database's rules (supabase/migrations/), checked in an in-memory Postgres: who may write, how
// retries and devices merge, what is rejected, and what the leaderboards reveal.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ALICE as alice, BOB as bob, as as asUser, recordsDb, save as saveTo } from './records-db.js';

/** @type {import('@electric-sql/pglite').PGlite} */
let db;
const device = '11111111-1111-4111-8111-111111111111',
  otherDevice = '22222222-2222-4222-8222-222222222222';
before(async () => {
  db = await recordsDb();
});
after(() => db.close());
const as = (/** @type {string | null} */ user, role = 'authenticated') => asUser(db, user, role);
const save = (/** @type {string} */ user, /** @type {string} */ id, /** @type {unknown} */ progress) =>
  saveTo(db, user, id, progress);

test('writes require authentication, enforce ownership, and reject private-table access', async () => {
  await as(null, 'anon');
  await assert.rejects(save(alice, device, {}), /permission denied/);
  await assert.rejects(db.query('select * from public.bmbp_devices'), /permission denied/);
  await as(alice);
  await assert.rejects(save(bob, device, {}), /Sign-in required/);
  await save(alice, device, {
    stats: { runs: 1, kills: 7, bestSolo: 3500 },
    prizes: { toaster: 2 },
    achievements: { firstPrize: 1 },
  });
  await assert.rejects(db.query('update public.bmbp_devices set progress = $1', [{}]), /permission denied/);
  await as(bob);
  assert.deepEqual((await db.query('select * from public.bmbp_devices')).rows, []);
  assert.deepEqual((await db.query('select * from public.bmbp_players')).rows, []);
  await assert.rejects(save(bob, device, { stats: { kills: 100 } }), /another contestant/);
});

test('retries, stale data and independent devices preserve the right totals', async () => {
  await as(alice);
  const first = await save(alice, device, {
    stats: { runs: 1, kills: 10, bestSolo: 5000 },
    prizes: { toaster: 3 },
    achievements: { firstPrize: 1 },
  });
  assert.deepEqual(await save(alice, device, first), first);
  const stale = await save(alice, device, {
    stats: { runs: 0, kills: 4, bestSolo: 100 },
    prizes: { toaster: 1 },
    achievements: { firstPrize: 0 },
  });
  assert.equal(stale.stats.kills, 10);
  assert.equal(stale.prizes.toaster, 3);
  assert.equal(stale.achievements.firstPrize, 1);
  await save(alice, otherDevice, { stats: { runs: 1, kills: 25, bestSolo: 6000, bestCoop: 9900 } });
  const sum = await db.query(
    "select sum((progress->'stats'->>'kills')::int)::int kills,max((progress->'stats'->>'bestSolo')::int) best from public.bmbp_devices",
  );
  assert.deepEqual(sum.rows, [{ kills: 35, best: 6000 }]);
});

test('invalid counters, unknown fields and fabricated profile names are rejected', async () => {
  await as(alice);
  for (const data of [
    null,
    [],
    { stats: [] },
    { private: { email: 1 } },
    { stats: { kills: -1 } },
    { stats: { kills: 1.5 } },
    { stats: { kills: '30' } },
    { stats: { kills: 1e15 } },
    { prizes: { boat: 1 } },
    { achievements: { winner: 2 } },
  ]) {
    await assert.rejects(save(alice, device, data), /Invalid/);
  }
  for (const name of ['<script>', 'A', 'a'.repeat(21), '🙂🙂'])
    await assert.rejects(db.query('select public.bmbp_set_profile($1,$2,true)', [alice, name]), /Invalid arcade name/);
  await assert.rejects(db.query('select public.bmbp_set_profile($1,$2,true)', [bob, 'Imposter']), /Sign-in required/);
});

test('leaderboard is opt-in, separates solo and team scores, and exposes no identity IDs', async () => {
  await as(alice);
  assert.equal((await db.query("select * from public.bmbp_leaderboard('solo')")).rows.length, 0);
  await db.query('select public.bmbp_set_profile($1,$2,true)', [alice, 'Toast Champion']);
  const mine = /** @type {any[]} */ ((await db.query("select * from public.bmbp_leaderboard('solo')")).rows);
  assert.deepEqual(
    mine.map((r) => ({ ...r, rank: Number(r.rank), score: Number(r.score) })),
    [{ rank: 1, arcade_name: 'Toast Champion', score: 6000, is_you: true }],
  );
  await as(null, 'anon');
  assert.equal(
    (await db.query("select * from public.bmbp_leaderboard('coop')")).rows.length,
    0,
    'a personal best is not a team show',
  );
  await assert.rejects(db.query("select * from public.bmbp_leaderboard('bogus')"), /Invalid leaderboard/);
  await as(alice);
  await db.query('select public.bmbp_set_profile($1,$2,false)', [alice, 'Toast Champion']);
  await as(null, 'anon');
  assert.equal((await db.query("select * from public.bmbp_leaderboard('solo')")).rows.length, 0);
});

const teamRun = (
  /** @type {string} */ user,
  /** @type {string} */ run,
  /** @type {number} */ score,
  players = 2,
  won = false,
) => db.query('select public.bmbp_save_team_run($1,$2,$3,$4,$5)', [user, run, score, players, won]);
const runA = '33333333-3333-4333-8333-333333333333',
  runB = '44444444-4444-4444-8444-444444444444';

test('a team show is one board row that only the contestants who played can name', async () => {
  await as(null, 'anon');
  await assert.rejects(teamRun(alice, runA, 30000), /permission denied/);
  await as(alice);
  await assert.rejects(teamRun(bob, runA, 30000), /Sign-in required/);
  for (const [user, run, score, players] of /** @type {[string, string, number, number][]} */ ([
    [alice, runA, -1, 2],
    [alice, runA, 30000, 1],
    [alice, runA, 30000, 5],
    [alice, runA, 9000000000001, 2],
  ]))
    await assert.rejects(teamRun(user, run, score, players), /Invalid team score/);

  await db.query('select public.bmbp_set_profile($1,$2,true)', [alice, 'Toast Champion']);
  await teamRun(alice, runA, 30000, 2);
  await as(null, 'anon');
  let rows = /** @type {any[]} */ ((await db.query("select * from public.bmbp_leaderboard('coop')")).rows);
  assert.deepEqual(
    rows.map((r) => r.arcade_name),
    ['Toast Champion + 1 MORE'],
    'a private teammate is counted, never named',
  );
  assert.equal(Number(rows[0].score), 30000);
  assert.deepEqual(Object.keys(rows[0]).sort(), ['arcade_name', 'is_you', 'rank', 'score']);

  await as(bob);
  await db.query('select public.bmbp_set_profile($1,$2,true)', [bob, 'Second Banana']);
  await teamRun(bob, runA, 30000, 2);
  rows = /** @type {any[]} */ ((await db.query("select * from public.bmbp_leaderboard('coop')")).rows);
  assert.deepEqual(
    rows.map((r) => r.arcade_name),
    ['Second Banana + Toast Champion'],
    'one row names the whole team',
  );
  assert.equal(rows[0].is_you, true, 'a contestant sees the shows they played');

  // The same team playing again keeps only its best show.
  await teamRun(bob, runB, 52000, 2);
  await as(alice);
  await teamRun(alice, runB, 52000, 2);
  rows = /** @type {any[]} */ ((await db.query("select * from public.bmbp_leaderboard('coop')")).rows);
  assert.equal(rows.length, 1, 'one best show per team');
  assert.equal(Number(rows[0].score), 52000);

  // Re-sending the same run is idempotent and never lowers a score.
  await teamRun(alice, runB, 1, 2);
  rows = /** @type {any[]} */ ((await db.query("select * from public.bmbp_leaderboard('coop')")).rows);
  assert.equal(Number(rows[0].score), 52000);
  // Row security keeps this count to the caller's own entry for that run.
  const own = /** @type {any[]} */ (
    (await db.query('select count(*) as n from public.bmbp_team_runs where run_id=$1', [runB])).rows
  );
  assert.equal(Number(own[0].n), 1);

  // Private contestants leave the board entirely, teams included.
  await db.query('select public.bmbp_set_profile($1,$2,false)', [alice, 'Toast Champion']);
  await as(bob);
  await db.query('select public.bmbp_set_profile($1,$2,false)', [bob, 'Second Banana']);
  await as(null, 'anon');
  assert.equal((await db.query("select * from public.bmbp_leaderboard('coop')")).rows.length, 0);
  await as(alice);
  await db.query('select public.bmbp_set_profile($1,$2,true)', [alice, 'Toast Champion']);
  await as(bob);
  await db.query('select public.bmbp_set_profile($1,$2,true)', [bob, 'Second Banana']);
});

test('team rows stay private to their own contestants', async () => {
  await as(alice);
  const own = /** @type {any[]} */ ((await db.query('select count(*) as n from public.bmbp_team_runs')).rows);
  assert.equal(Number(own[0].n), 2, 'only your own entries are readable');
  await as(null, 'anon');
  await assert.rejects(db.query('select * from public.bmbp_team_runs'), /permission denied/);
});

test('expanded room discoveries survive retries while unknown rooms and invalid flags are rejected', async () => {
  await as(alice);
  const rooms = Object.fromEntries(
    [
      'geometry',
      'robotron',
      'gauntlet',
      'tilt',
      'halo',
      'sanctuary',
      'coinreturn',
      'relicvault',
      'reclaimer',
      'powder',
      'haunted',
      'paint',
      'drift',
      'train',
      'fusebox',
      'lostfound',
      'backlot',
      'observatory',
      'mailcar',
    ].map((id) => [id, 1]),
  );
  const secrets = Object.fromEntries(
    [
      'sanctuary',
      'coinreturn',
      'relicvault',
      'reclaimer',
      'fusebox',
      'lostfound',
      'backlot',
      'observatory',
      'mailcar',
    ].map((id) => [id, 1]),
  );
  const first = await save(alice, device, { rooms, secrets });
  assert.deepEqual(first.rooms, rooms);
  assert.deepEqual(first.secrets, secrets);
  assert.deepEqual(await save(alice, device, { rooms: { halo: 0 }, secrets: { reclaimer: 0 } }), first);
  for (const progress of [
    { rooms: { unknownRoom: 1 } },
    { secrets: { geometry: 1 } },
    { rooms: { halo: 2 } },
    { secrets: { reclaimer: -1 } },
    { rooms: { powder: 2 } },
    { secrets: { train: 1 } },
    { secrets: { mailcar: -1 } },
  ])
    await assert.rejects(save(alice, device, progress), /Invalid/);
});
