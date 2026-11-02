# The records database

Online records (Google sign-in, career records, the leaderboards) live in a Supabase project: Supabase Auth for
sign-in, Postgres for the records. The game talks to it from the browser (`src/records/cloud/`).

**Dormant since 2026-11-02.** The game is no longer hosted: it is shared as one file, `bmbptv.html`, opened from disk,
where records stay on the device. The build no longer writes `cloud-config.json`, so nothing switches online records
on; the project and the notes below are kept for a hosted page in the future.

## The live project

- **bmbptv-records**, provisioned through the Vercel Marketplace on 2026-09-10 (Supabase Free Plan, `sfo1`), connected
  to the Vercel project `bmbptv` for production, preview and development.
- [Supabase project](https://supabase.com/dashboard/project/tzvwanhislcpayeincqp),
  [Vercel resource](https://vercel.com/michaelcrosato-1122s-projects/~/stores/integration/store_k4lvSAbfYxtHB0kb),
  [Google Cloud project](https://console.cloud.google.com/auth/clients?project=bmbptv)
- Project URL `https://tzvwanhislcpayeincqp.supabase.co`; Google callback
  `https://tzvwanhislcpayeincqp.supabase.co/auth/v1/callback`
- Vercel gave the build `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY`, which `tools/cloud-config.ts`
  (in git history before 2026-11-02) turned into `/cloud-config.json`, refusing anything but a public key.
- Auth URL configuration: Site URL `https://bmbptv.vercel.app`; allowed redirects are that address with `/`,
  `/index.html` and `/bmbptv.html` (sign-in returns to the page it started from). The local addresses allowed there
  (`http://127.0.0.1:3000/`, `:3002/`) came from the previous code, not this repo's 27182, so sign-in works only on
  the hosted game until that is added; a Vercel preview needs its address added too.
- Google's consent screen is published for external users and links `https://bmbptv.vercel.app/privacy.html` and
  `#terms` (the page is `public/privacy.html`). Recheck Google's branding settings if the domain or scopes change.

## Migrations

`migrations/` holds every change made to the database, in order. All four are applied and recorded:
`202609100001_player_records` (tables, row security, the four functions), `202609120001_expanded_room_records` and
`202609130001_theme_experiment_records` (more rooms and secrets accepted), `202609170001_team_boards` (team shows on
the co-op board).

The save function refuses a whole save that has a key it does not list, and the game sends every key, zeros
included. So a new room, secret, prize, stat or award needs a new migration that replaces `bmbp_save_progress` with
the longer lists, applied (`supabase db push` from a linked Supabase CLI) **before** the game that sends it is
published. `src/records/cloud/cloud-database.test.ts` fails until the migration is written. Never rerun an applied
migration, and never apply these to another application's database.

## How records are stored

- `bmbp_devices`: one counter stream per browser that has played, owned by one account from its first sync (guest
  streams join the first account that signs in there). Streams merge by the larger value per key, so retries,
  reloads and several devices never count progress twice. `bmbp_players`: the arcade name and the leaderboard opt-in
  (off by default). `bmbp_team_runs`: one row per contestant per finished team show.
- Row security lets a signed-in player read only their own rows; direct writes are revoked. The write functions
  check `auth.uid()` against the expected player and validate every field. The leaderboard function returns only
  rank, arcade name, score and whether the row is yours.
- Scores are reported by the browser: fine for a casual board, not an anti-cheat system. Deleting an Auth user
  deletes their records.
