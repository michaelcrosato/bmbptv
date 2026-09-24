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
- Work on `main`. A branch or worktree made for a task (yours or a subagent's) lands on `main` and is deleted before
  the turn ends. Keep history a straight line so rollback stays simple: fast-forward, rebase the unpushed branch
  first, or squash; no merge commits. Never open a pull request for our own work.
- Outside pull requests and branches (from other tools or people) are yours to settle at once, without asking:
  merge a good one (`gh pr merge <n> --squash --delete-branch`); if the idea is good but the work isn't, redo it
  on `main` and close it with a one-line note; otherwise close it and delete its branch. Check it as skeptically as
  any outside claim.
- After each turn the hook also deletes branches already in `main`, brings in newer commits from GitHub, and sends
  any other loose end back to you (another branch, an open pull request, GitHub ahead and behind). Settle it, then
  finish again. Offline, it just pushes next time.
- Never skip, loosen or delete a test to get green.
- Rollback: `git revert --no-edit <sha>..HEAD` (pushed like any change). Never `git reset --hard`, rewrite pushed
  commits, or force-push.

## Conventions
- Match the surrounding style: short comments that say why; small functions; data in `*.data.ts` files.
- Graphics are code-drawn pixel art (`makeSprite` rows and palettes, `pxText`). Don't add image files.
- Audio: mono MP3 made with ffmpeg (recipes in README.md). Voice clip lengths are data in `src/sim/broadcast/`.
- Delete files that become unused. Keep the game fully offline: no CDNs, frameworks or new runtime dependencies.
- The previous one-file game lives in git history (`.agent/reference/README.md` says how to read it); the specs in
  `.agent/reference/` describe every part of it.

## Hosting
The live game is hosted elsewhere (a separate repository; never deploy from here; pushing this repo to its own
GitHub isn't a deploy). `privacy.html` (the title's PRIVACY and TERMS links) is served by the host and isn't in
this repo; leave those links as they are.
