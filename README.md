# Big Money Big Prizes TV — The Broadcast Circuit

A fast twin-stick arcade game dressed as a TV game show: nine levels, secret rooms, ten themed rooms to practise,
The House as the final boss, and online co-op for up to four players. Everything is drawn and synthesized in code;
the game runs fully offline. Play it at **https://bmbptv.vercel.app**.

The game is written and maintained entirely by AI agents. `AGENTS.md` is their entry map and
`docs/CODEBASE-MAP-REWRITE.md` the full design.

## Play it

```sh
npm install            # once, after cloning
npm run dev            # http://127.0.0.1:27182/
```

To reach it from a phone on the same network: `npx vite --host 0.0.0.0`.

`npm run build` writes the finished site to `dist/`: plain static files. Vercel builds it from `main` and publishes
it at https://bmbptv.vercel.app (`vercel.json`), switching on online records (Google sign-in, leaderboards) with the
database settings it holds (`supabase/README.md`). Everywhere else, records stay on the device.

## Making changes

Every time Claude finishes a turn, the checks run (a few seconds). If they pass, the work is saved as a git commit,
called a checkpoint, and sent to GitHub automatically, which puts it on the live game a minute or two later. If they
fail, Claude sees why and fixes it first.

The repo has one branch, `main`, and nothing is left open: if a branch or pull request shows up on GitHub, Claude
checks it and takes it in, redoes it better, or turns it down at the end of the next turn. GitHub shows every pull
request as closed either way; Claude's closing note says whether it was taken in.

```sh
npm run gate          # the fast checks: types, rules, unit tests, size budgets
npm test              # the fast checks, then the browser tests
npm run history       # list recent checkpoints
npm run undo          # step back one checkpoint (run again to undo the undo)
npm run rollback -- <commit>   # put the game back as it was at that commit
npm run checkpoint    # check and save your own edits as a checkpoint, and send it to GitHub
```

To go further back, ask Claude, for example: "roll back to before the menu change".

## Layout

```
index.html        the page: the game canvas, the HUD and screen layers, the PRIVACY and TERMS links
src/              all code, one folder per part of the game (see AGENTS.md)
public/assets/    music, voices and announcer clips (mono MP3), the display font, license texts (which must ship)
public/privacy.html  the privacy notice and game terms
supabase/         the online records database: its changes (migrations) and how it is set up
vercel.json       how Vercel builds and serves the live game
tests/            browser tests (unit tests sit next to the code in src/)
tools/            the checks the gate runs, and helpers for agents
docs/             the design, the audit history, and STATUS.md (where things stand, in plain language)
.agent/           agent state: decisions, the legacy game's reference specs, tasks (logs and caches are ignored)
```

## Audio encoding

All audio is mono MP3, which every browser plays. To add or replace audio the same way:

```sh
# Music: LAME VBR quality 4 (~80 kbps mono). The pan keeps the level of a stereo source.
ffmpeg -i source.wav -af "pan=mono|c0=0.5*c0+0.5*c1" -c:a libmp3lame -q:a 4 public/assets/music/name.mp3

# Voice clips: LAME VBR quality 2 (~95 kbps mono). Mono sources need no -af.
ffmpeg -i source.wav -c:a libmp3lame -q:a 2 public/assets/audio/announcer/name.mp3
```

Voice clip lengths are stored as data in `src/sim/broadcast/` (the game schedules lines by their length, so every
player hears the same show); a test checks them against the files.
