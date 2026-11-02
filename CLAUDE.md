# Big Money Big Prizes TV

A browser arcade game in TypeScript (strict ES modules), built with Vite, drawn with Canvas 2D, with no runtime
libraries. The code is written and maintained entirely by AI agents. The owner is not a programmer: they approve
changes and defer to your judgment, so make routine technical decisions yourself.

**Start with `AGENTS.md`**: commands, folder rules, where to change what, and the definition of done.

## Talking to the owner
- Explain in plain language, leading with what changed for the player. Skip jargon, or say what a term means.
- Deliver what was asked, at the intended scope. If you see a better approach or a related problem, mention it in a
  sentence rather than doing it unasked.
- Ask only when different readings of a request would lead to materially different games.

## Ports
Other people's servers run on this machine. Use 27182 for play and previews (`npm run dev`), 27183 for browser tests,
another 271xx port for anything extra. Never 3000, 5173, 8000, 8080 or 8765.

## Saving work: one branch, always on GitHub
The owner wants a simple, clean repo: `main` is the only branch, here and on GitHub, and nothing is ever left open.
Open branches and pull requests confuse them; if something goes wrong, we roll back.
- A Stop hook (`scripts/checkpoint.mjs`) runs the gate (and the browser tests when ui, input, audio, net, render or
  app changed) whenever a turn ends with changes. Green: everything is committed to `main` and pushed to GitHub, with
  the first sentence of your closing message as the subject, so open that message with a plain one-line summary of the
  change. Red: fix the cause.
- Work on `main`. A branch or worktree made for a task (yours or a subagent's) lands on `main` as one commit: commit
  its work on the branch, then `git merge --squash <branch>` (the hook checks and saves it). Delete it as soon as its
  work is done (one a background agent is still using waits for it). One landing is one commit, so one undo takes it
  out. No merge commits, and never a pull request for our own work. Never push by hand (it is blocked): the hook
  sends what passed the checks.
- Outside pull requests and branches (from other tools or people) are yours to settle at once, without asking. Read
  the change as skeptically as any outside claim. Take a good one in the same way
  (`git fetch origin pull/<n>/head && git merge --squash FETCH_HEAD`), naming its author and number in the first
  sentence of your summary (it becomes the commit subject). Close it once the hook has sent that commit to GitHub
  (it still lists the pull request until then): `gh pr close <n> --delete-branch --comment "Taken into main, thanks"`.
  If the idea is good but the work isn't, redo it on `main` and close it; otherwise just close it. Never merge one on
  GitHub (blocked).
- After each turn the hook also deletes branches whose work is already in `main`, brings in newer commits from
  GitHub, checks commits made by hand before sending them, and sends any other loose end back to you: another
  branch, a worktree with no changes for 30 minutes (it never removes one itself), an open pull request, a
  half-finished rebase or merge, a merge commit, or GitHub and this copy both having new commits. Settle it, then
  finish again. Offline, it sends everything next time.
- Never skip, loosen or delete a test to get green.
- Rollback: `npm run rollback -- <sha>` puts the game back as it was at that commit, as one new checked commit, and
  keeps today's saving tools and rules; unsaved changes are set aside first, and nothing changes if the checks fail.
  `npm run undo` steps back one commit. After changing the saving tools, run `npm run test:saving`.
  Never `git reset --hard`, rewrite pushed commits, or force-push.

## Conventions
- Match the surrounding style: short comments that say why; small functions; data in `*.data.ts` files.
- Graphics are code-drawn pixel art (`makeSprite` rows and palettes, `pxText`). Don't add image files.
- Audio: mono MP3 made with ffmpeg (recipes in README.md). Voice clip lengths are data in `src/sim/broadcast/`.
- Delete files that become unused. Keep the game fully offline: no CDNs, frameworks or new runtime dependencies.
- The previous one-file game lives in git history (`.agent/reference/README.md` says how to read it); the specs in
  `.agent/reference/` describe every part of it.

## Sharing the game: one file
The game is shared and tested as one self-contained page, `bmbptv.html` at the top of the repo: the code, styles,
font, voices, music and privacy page all inside it, so it plays opened straight from disk, offline, with no server.
Since 2026-11-02 nothing is hosted (Vercel no longer deploys), and `github.com/michaelcrosato/bmbptv` is where the
latest file lives.
- `npm run build` (`tools/one-file.mjs`) makes it. The checkpoint remakes it before every save and the gate fails when
  it is not what the code makes, so every commit carries a current file. Never edit it by hand.
- Opened from disk, records stay on the device: Google sign-in and the leaderboards need a hosted page
  (`src/records/cloud/` keeps that code; nothing switches it on now). Online co-op works from the file.
- `public/privacy.html` is the owner-approved privacy notice and terms behind the PRIVACY and TERMS links: change its
  wording only when asked, and keep it true when what the game stores or shares changes.
- The records database is described in `supabase/`. A new key in the records needs a migration there (a test names
  the missing keys), to be applied before online records are ever switched on again (`supabase/README.md`).
- On 2026-09-24 this repo took over bmbptv. Its `main` joins the two histories in one merge: the first parent is the
  game that was live before (its tags `old-main`, `stage2-done`... are on GitHub), the second this rebuild.
