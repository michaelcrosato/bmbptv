# 0010 This repo takes over the live game's repo, keeping both histories

**Decision.** On 2026-09-24 the owner made this rebuild the live game: its `main` was sent to
`github.com/michaelcrosato/bmbptv`, which Vercel publishes at https://bmbptv.vercel.app. One merge commit joins the
histories: its first parent is bmbptv's `main` as it was (the previous game, 207 commits and its tags), its second
this repo's `main`, and its files are this repo's. The saving tools send such a join (a merge whose parents share no
commit) and still refuse every other merge. The build now makes what the old repo's build made for the site:
`cloud-config.json` from Vercel's public database values, and `privacy.html`. The database migrations came along
unchanged, with a test that every key the game saves is one the database accepts.

**Instead of** replaying this repo's commits on top of bmbptv (it rewrites 41 commits, including the one the legacy
reference specs cite, `b540185`), or one commit on top of bmbptv with only a copy of these files (this repo's
history would go when its GitHub copy is deleted). With the old game as the first parent, `npm run undo` right after
the join puts the previous game back.

**Check.** `npm run test:saving` ("a join of a separate history..."), `tools/cloud-config.test.ts`,
`src/records/cloud/cloud-database.test.ts`, `node tools/build-check.mjs --dist`.
