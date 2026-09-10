# Player records setup

The game uses Supabase Auth for Google sign-in and Postgres for private career records and the public leaderboard. The static Vercel deployment needs no server secret.

## Connected project

The new **bmbptv-records** project was provisioned through the Vercel Marketplace on September 10, 2026, on the **Supabase Free Plan** in San Francisco (`sfo1`). It is connected to `bmbptv` for production, preview, and development.

- [Supabase project](https://supabase.com/dashboard/project/tzvwanhislcpayeincqp)
- [Vercel resource](https://vercel.com/michaelcrosato-1122s-projects/~/stores/integration/store_k4lvSAbfYxtHB0kb)
- Project URL: `https://tzvwanhislcpayeincqp.supabase.co`
- Google callback: `https://tzvwanhislcpayeincqp.supabase.co/auth/v1/callback`
- [Google Cloud project](https://console.cloud.google.com/auth/clients?project=bmbptv)

Migration `202609100001_player_records.sql` has been applied to this database with the Supabase CLI. Do not rerun the SQL manually against this project. Vercel provides the public environment variables, and `.env.local` has been pulled for local development. The build exports only the allowlisted public URL and key, even when the integration also provides private database credentials.

Live checks verified authenticated saves, concurrent/retried counter merging, account isolation, rejection of anonymous/direct writes, input validation, and opt-in solo/co-op rankings. The temporary database-check accounts and their records were removed afterward.

The **BMBPTV Supabase** Google OAuth web client is configured, and Google is enabled in Supabase Auth. A real Google sign-in carried a guest run into the account, synced it to Postgres, and correctly hid account records after sign-out. Signing in from the separate browser storage on port 3002 restored the same record without duplicating the run. The client secret is stored in Supabase Auth, not in the source or public build.

Google's audience is currently **External / Testing**, with the owner's account registered as a test user. Public Google login still requires the release steps below.

## Public release

1. Review [the game's privacy notice and terms](../privacy.html), including the support email, data retention, and account-deletion process. The title and player-record screens link to this page.
2. Deploy the prepared game and `privacy.html` to `https://bmbptv.vercel.app` and verify both pages load publicly.
3. In [Google Branding](https://console.cloud.google.com/auth/branding?project=bmbptv), use `https://bmbptv.vercel.app` as the homepage, `https://bmbptv.vercel.app/privacy.html` as the privacy-policy URL, and `https://bmbptv.vercel.app/privacy.html#terms` as the terms URL. Save the configuration.
4. In [Google Audience](https://console.cloud.google.com/auth/audience?project=bmbptv), publish the app for external users. Follow any verification requirements Google presents, and verify sign-in from an account outside the test-user list. [Google's branding requirements](https://support.google.com/cloud/answer/15549049?hl=en) explain the public-page requirements and the separate verification needed to display a custom app name/logo.

An additional exact redirect, `http://127.0.0.1:3002/`, is allowed for the local production preview and record-recovery check. Start it with `PORT=3002 npm run preview` (PowerShell: `$env:PORT='3002'; npm run preview`). Each port has separate browser storage. On this machine, use `127.0.0.1`, since `localhost:3000` belongs to a different application.

## Setup or recreate the integration

1. Create a Supabase project (directly or through the Vercel Marketplace), or choose an existing project dedicated to this game.
2. Apply [the migration](migrations/202609100001_player_records.sql) in the project's SQL editor. With a linked Supabase CLI project, `supabase db push` applies it too. Do not apply it to an unrelated application's database without reviewing the schema.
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

   Allow each preview URL separately when testing a Vercel preview. The game uses PKCE and returns to the path where sign-in started. If Google OAuth is in testing mode, add the intended test accounts in Google's consent configuration before trying it. For public Google login, complete the public-release steps above.
5. Put the two **public** values in `.env.local` and in the Vercel project's environment variables, then rebuild/restart:

   ```dotenv
   PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_PUBLIC_KEY
   ```

   Legacy JWT `anon` keys are also accepted. The Vercel Marketplace can supply `PUBLIC_SUPABASE_ANON_KEY` instead when installed with `publicEnvVarPrefix=PUBLIC_`; the build accepts that name automatically. If your installation uses the default `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, copy those public values into the names above. Never use `SUPABASE_SERVICE_ROLE_KEY`, a database password, or a key starting with `sb_secret_`.
6. Run `npm test`, then verify with a real Google account: play as a guest and collect a prize, open the player record and sign in, check that the prize and stats carry over, set an arcade name and opt into the leaderboard, sign in from a second browser/device, and confirm the same record. Sign out and confirm that the new local contestant does not see the account's private stats. Disconnect/reconnect the network after a new run and check that totals increase once.

## Storage and access model

`bmbp_devices` contains one counter stream per browser page/session that has played. Streams are assigned to one account on first sync, and ownership cannot be changed. Local guest streams are adopted by the first signed-in account; later accounts cannot re-import them. Stats and collections merge with the maximum value for each stream, then sum across streams. Best scores and longest-life values use a maximum across streams. Discovery and achievement flags use a union. This keeps reloads, multiple devices, continues, repeated game-over callbacks, and retry-after-timeout saves from duplicating progress.

Row-level security allows a signed-in player to read only their own rows. Direct client inserts, updates, and deletes are revoked. The two write RPCs check `auth.uid()` against the expected player, validate field names and bounded integer values, and enforce ownership. Device updates lock the row while merging. The read-only leaderboard RPC returns only rank, arcade name, best score, and whether a row belongs to the current viewer. Players are unlisted by default.

Local records use `bmbp-records-v1`; the old `bmbp-tv-v1` settings/high-score save is preserved. Existing local high scores migrate into the guest record without inventing historical stats. Closing the browser abnormally can lose up to the last five seconds of play; ordinary exit, pause visibility changes, and game-over saves checkpoint immediately. An account's queued offline records stay on the original browser until that account signs in there again. Clearing browser storage removes unsynced local records. Deleting an Auth user cascades through their cloud records.

The migration intentionally provides no privileged API key to the client. Casual scores are client-reported; server-authoritative gameplay would be needed for a competitive anti-cheat system.
