# Player records setup

The game uses Supabase Auth for Google sign-in and Postgres for private career records and the public leaderboard. The static Vercel deployment needs no server secret.

## Connected project

The new **bmbptv-records** project was provisioned through the Vercel Marketplace on September 10, 2026, on the **Supabase Free Plan** in San Francisco (`sfo1`). It is connected to `bmbptv` for production, preview, and development.

- [Supabase project](https://supabase.com/dashboard/project/tzvwanhislcpayeincqp)
- [Vercel resource](https://vercel.com/michaelcrosato-1122s-projects/~/stores/integration/store_k4lvSAbfYxtHB0kb)
- Project URL: `https://tzvwanhislcpayeincqp.supabase.co`
- Google callback: `https://tzvwanhislcpayeincqp.supabase.co/auth/v1/callback`
- [Google Cloud project](https://console.cloud.google.com/auth/clients?project=bmbptv)

Migration `202609100001_player_records.sql` has been applied to this database with the Supabase CLI. Do not rerun the SQL manually against this project. Vercel provides the public environment variables to the build (`scripts/cloud.mjs`), which exports only the allowlisted public URL and key, even when the integration also provides private database credentials. Builds without them (local copies, tests) keep records on the device.

Migration `202609120001_expanded_room_records.sql` was applied and recorded on September 12, 2026, before deploying the expanded circuit. The live save function matches the tested migration; anonymous execution remains denied and authenticated execution remains allowed. Those migrations are already recorded for this project.

Migration `202609130001_theme_experiment_records.sql` was applied and recorded on September 13, 2026 (UTC), before the five-theme release. It adds Powder Keg, Haunted Hotel, Paint the Town, Star Drift, High Noon, and their five secrets to discovery validation. A subsequent dry run reports no pending migrations.

Migration `202609170001_team_boards.sql` adds the team board. Apply it before deploying a build that contains team shows. It creates `bmbp_team_runs` (one row per contestant per finished team show, readable only by that contestant), the `bmbp_save_team_run` RPC, and replaces `bmbp_leaderboard` so the co-op board ranks team shows instead of individual contestants. The solo board is unchanged. Existing co-op scores stay on each contestant's private record; the co-op board starts empty and fills as team shows are played on the new build.

Live checks verified authenticated saves, concurrent/retried counter merging, account isolation, rejection of anonymous/direct writes, input validation, and opt-in solo/co-op rankings. The temporary database-check accounts and their records were removed afterward.

The **BMBPTV Supabase** Google OAuth web client is configured, and Google is enabled in Supabase Auth. A real Google sign-in carried a guest run into the account, synced it to Postgres, and correctly hid account records after sign-out. Signing in from the separate browser storage on port 3002 restored the same record without duplicating the run. The client secret is stored in Supabase Auth, not in the source or public build.

Google's audience is **External / In production**, published on September 10, 2026. Google confirms that no data-access verification is required because the app requests no sensitive or restricted scopes. The production game completed a real Google sign-in, restored the cloud record, and merged the existing local best score into the same account. Leaderboard listing remains off until the player chooses it.

## Production configuration

The owner approved publication of [the game's privacy notice and terms](../privacy.html), including the support email, data retention, and account-deletion process. The game and policy page are deployed publicly, and both the title and player-record screens link to the policy.

The following links are saved in [Google Branding](https://console.cloud.google.com/auth/branding?project=bmbptv):

- Homepage: `https://bmbptv.vercel.app`
- Privacy policy: `https://bmbptv.vercel.app/privacy.html`
- Game terms: `https://bmbptv.vercel.app/privacy.html#terms`

[Google Audience](https://console.cloud.google.com/auth/audience?project=bmbptv) is published for external users. Custom consent-screen branding has not been verified, so Google currently displays the service domain instead of the custom app name. This does not prevent public sign-in with the basic identity scopes. [Google's branding requirements](https://support.google.com/cloud/answer/15549049?hl=en) describe that separate verification process. Recheck these settings if the game's domain or requested permissions change.

An additional exact redirect, `http://127.0.0.1:3002/`, is allowed for the local production preview and record-recovery check. To use it, build with the two public values set in the shell (`BMBP_OUT_DIR=dist/cloud npx vite build`), then serve that build with `BMBP_SITE_DIR=dist/cloud PORT=3002 node scripts/serve.mjs`. Each port has separate browser storage. On this machine, use `127.0.0.1`, since `localhost:3000` belongs to a different application.

## Setup or recreate the integration

1. Create a Supabase project (directly or through the Vercel Marketplace), or choose an existing project dedicated to this game.
2. Apply all files in `migrations/` in filename order: [initial records schema](migrations/202609100001_player_records.sql), then [expanded room records](migrations/202609120001_expanded_room_records.sql), then [the five-theme records expansion](migrations/202609130001_theme_experiment_records.sql). With a linked Supabase CLI project, `supabase db push` applies pending migrations. The expansions replace only the save RPC to accept the new rooms and secrets; they preserve existing records, ownership checks, row security, and grants. Apply a migration before deploying a game that needs it, because the browser sends every known room flag, including zeros, and the older validator rejects new keys (`tests/smoke/records-db.spec.js` checks the game against these migrations). Do not apply these migrations to an unrelated application's database.
3. Follow [Supabase's Google provider setup](https://supabase.com/docs/guides/auth/social-login/auth-google): create a Google OAuth **Web application** client, set its authorized redirect URI to `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`, and enter the client ID and client secret in **Supabase → Authentication → Sign In / Providers → Google**. Enable Google. Keep the client secret in Supabase, never in this repository or the game's public configuration.
4. Under **Authentication → URL Configuration**, set the Site URL to `https://bmbptv.vercel.app` and allow these redirects (add any custom game domain explicitly):

   ```text
   https://bmbptv.vercel.app/
   https://bmbptv.vercel.app/index.html
   https://bmbptv.vercel.app/bmbptv.html
   http://127.0.0.1:3000/
   http://127.0.0.1:3000/index.html
   http://127.0.0.1:3000/bmbptv.html
   ```

   Allow each preview URL separately when testing a Vercel preview. The game uses PKCE and returns to the path where sign-in started. If a replacement Google OAuth project is in testing mode, add the intended test accounts in Google's consent configuration before trying it. For public login, configure the public links and external production audience described above.
5. Put the two **public** values in the Vercel project's environment variables (or, for a local try, in the shell before building), then redeploy/rebuild:

   ```dotenv
   PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_PUBLIC_KEY
   ```

   Legacy JWT `anon` keys are also accepted. The Vercel Marketplace can supply `PUBLIC_SUPABASE_ANON_KEY` instead when installed with `publicEnvVarPrefix=PUBLIC_`; the build accepts that name automatically. If your installation uses the default `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, copy those public values into the names above. Never use `SUPABASE_SERVICE_ROLE_KEY`, a database password, or a key starting with `sb_secret_`.
6. Run `npm test`, then verify with a real Google account: play as a guest and collect a prize, open **Player records → Account** and sign in, check **Stats** and **Prize shelf** for the imported progress, then return to **Account** to set an arcade name and opt into the leaderboard. Check the **Leaderboard** section, sign in from a second browser/device, and confirm the same record. Sign out from **Account** and confirm that the new local contestant does not see the account's private stats. Disconnect/reconnect the network after a new run and check that totals increase once; **Account** contains the retry control, and save status remains visible across sections.

## Storage and access model

`bmbp_devices` contains one counter stream per browser page/session that has played. Streams are assigned to one account on first sync, and ownership cannot be changed. Local guest streams are adopted by the first signed-in account; later accounts cannot re-import them. Stats and collections merge with the maximum value for each stream, then sum across streams. Best scores and longest-life values use a maximum across streams. Discovery and achievement flags use a union. This keeps reloads, multiple devices, continues, repeated game-over callbacks, and retry-after-timeout saves from duplicating progress.

Row-level security allows a signed-in player to read only their own rows. Direct client inserts, updates, and deletes are revoked. The two write RPCs check `auth.uid()` against the expected player, validate field names and bounded integer values, and enforce ownership. Device updates lock the row while merging. The read-only leaderboard RPC returns only rank, arcade name, best score, and whether a row belongs to the current viewer. Players are unlisted by default.

Local records use `bmbp-records-v1`; the old `bmbp-tv-v1` settings/high-score save is preserved. Existing local high scores migrate into the guest record without inventing historical stats. Closing the browser abnormally can lose up to the last five seconds of play; ordinary exit, pause visibility changes, and game-over saves checkpoint immediately. An account's queued offline records stay on the original browser until that account signs in there again. Clearing browser storage removes unsynced local records. Deleting an Auth user cascades through their cloud records.

The migration intentionally provides no privileged API key to the client. Casual scores are client-reported; server-authoritative gameplay would be needed for a competitive anti-cheat system.
