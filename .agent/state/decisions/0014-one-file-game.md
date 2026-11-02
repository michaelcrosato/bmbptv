# 0014 The game is shared as one file, not hosted

**Decision.** On 2026-11-02 the owner stopped deploying to Vercel: the game is shared and tested as one
self-contained page, `bmbptv.html` at the top of the repo, kept current in every commit. `npm run build`
(`tools/one-file.mjs`) builds the site with Vite as one script and one stylesheet, puts both inside the page, the font
inside the stylesheet, and every voice, the music and the privacy page inside the page as base64
(`<script type="text/plain" data-file>`). `src/app/page-files.ts` hands the audio blob addresses for them and opens the
privacy page from inside the page; a served copy (`npm run dev`) carries none and finds them beside the page. The
checkpoint remakes the file before every save, and the gate's `one-file` stage fails when it differs from what the
code makes. `vercel.json` and the `cloud-config.json` the build wrote from Vercel's database values are gone, so
online records (Google sign-in, leaderboards) stay off; opened from disk the game already keeps records on the device.
Their code and the database (`supabase/`) are kept for a hosted page in the future. Online co-op works from the file.

**Instead of** a zip of the static site (needs unpacking and a server: browsers refuse module scripts and fetches from
disk), or data addresses compiled into the script (the main bundle would carry 5 MB of text and the dev server too).

**Check.** `tests/one-file.spec.ts` (from disk: font, sounds, privacy page, no warnings), `node tools/one-file.mjs
--check` (the gate).
