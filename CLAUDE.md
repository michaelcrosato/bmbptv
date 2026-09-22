# Big Money Big Prizes TV

A browser arcade game in plain HTML, CSS and JavaScript, with no build step and no runtime
dependencies. The code is written entirely by Claude. The owner is not a programmer: they
approve changes and defer to your judgment, so make routine technical decisions yourself.

## Talking to the owner
- Explain in plain language, leading with what changed for the player. Skip jargon, or say what a term means.
- Deliver what was asked, at the intended scope. If you see a better approach or a related
  problem, mention it in a sentence rather than doing it unasked.
- Ask only when different readings of a request would lead to materially different games.

## Commands
- `npm start`: play at http://127.0.0.1:27182. Audio needs http, so opening the file directly plays no sound.
- `npm test`: static checks and headless Chromium smoke tests (a few seconds).
- `npm run history`: recent checkpoints. `npm run undo`: step back one checkpoint. `npm run checkpoint`: test and commit by hand.
- Ports: other people's servers run on this machine. Use 27182 for play/previews and 27183 for
  `npm test`, never common dev ports (3000, 5173, 8000, 8080, 8765). For an extra server, pick another 271xx port.
- After a fresh clone: `npm install`, and `npx playwright install chromium` if the browser is missing.

## Checkpoints (automatic commits)
- A Stop hook (`scripts/checkpoint.mjs`) runs `npm test` whenever you end a turn with changes.
  Green: everything is committed, with the first sentence of your closing message as the
  subject, so open that message with a plain one-line summary of the change. Red: you get
  the failures and should fix the cause.
- Don't commit by hand, and never skip, loosen or delete a test to get green.
- When you add a feature the smoke tests don't touch, add a short test in `tests/`.
- Rollback: `git revert --no-edit <sha>..HEAD` returns to a checkpoint and keeps history.
  Never `git reset --hard` or force-push; the checkpoint history is the safety net.

## Code map
- `index.html`: markup only. `css/`: nine stylesheets, and their load order is the cascade order.
- `js/game.js`: the whole game inside one IIFE. Keep new code inside it; top-level `const`/`function` are shared across it.
- `assets/`: music, voices and announcer clips (mono MP3), the display font, and license texts (which must ship).
- `tests/`: `static.spec.mjs` (references, unused assets, no embedded base64) and `game.spec.mjs` (browser).

## Conventions
- Match game.js style: dense single-line statements, one-space indent, short comments that say why.
- Graphics are code-drawn pixel art (`makeSprite` rows, `pxText`, `rect`), including the menus
  (`drawShowArt`). Don't add image files.
- Audio: mono MP3 made with ffmpeg; the commands are in README.md under "Audio encoding".
- Delete files that become unused; the static test fails on unreferenced assets.
- Keep the game fully offline: no CDNs, frameworks or new runtime dependencies.

## Hosting
- The live game is on Vercel. `privacy.html` (the menu's PRIVACY and TERMS links) is served there
  and isn't in this repo; leave those links as they are (`HOSTED_ELSEWHERE` in tests/static.spec.mjs).
