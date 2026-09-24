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

## Checkpoints (automatic commits)
- A Stop hook (`scripts/checkpoint.mjs`) runs the gate (and the browser tests when ui, input, audio, net, render or
  app changed) whenever a turn ends with changes. Green: everything is committed, with the first sentence of your
  closing message as the subject, so open that message with a plain one-line summary of the change. Red: fix the cause.
- Never skip, loosen or delete a test to get green.
- Rollback: `git revert --no-edit <sha>..HEAD`. Never `git reset --hard` or force-push.

## Conventions
- Match the surrounding style: short comments that say why; small functions; data in `*.data.ts` files.
- Graphics are code-drawn pixel art (`makeSprite` rows and palettes, `pxText`). Don't add image files.
- Audio: mono MP3 made with ffmpeg (recipes in README.md). Voice clip lengths are data in `src/sim/broadcast/`.
- Delete files that become unused. Keep the game fully offline: no CDNs, frameworks or new runtime dependencies.
- The previous one-file game lives in git history (`.agent/reference/README.md` says how to read it); the specs in
  `.agent/reference/` describe every part of it.

## Hosting
The live game is hosted elsewhere (a separate repository; never deploy from here). `privacy.html` (the title's
PRIVACY and TERMS links) is served by the host and isn't in this repo; leave those links as they are.
