# Big Money Big Prizes TV — The Broadcast Circuit

A fast twin-stick arcade game dressed as a TV game show: nine levels, secret rooms, ten themed rooms to practise,
The House as the final boss, and co-op for up to four players: on one screen, or online through 52in1. It plays with
keyboard and mouse, touch, or any controller (with PlayStation button names, rumble and, in 52in1, the DualSense's
light bar, adaptive triggers and touchpad). Everything is drawn and composed in code;
the game runs fully offline. Play it by opening **`bmbptv.html`**: the whole game in one file, no server needed.

The game is written and maintained entirely by AI agents. `AGENTS.md` is their rulebook; the original design is in
git history (AGENTS.md says where).

## Play it

```sh
npm install            # once, after cloning
npm run dev            # http://127.0.0.1:27182/
```

To reach it from a phone on the same network: `npx vite --host 0.0.0.0`.

`npm run build` makes `bmbptv.html`, the whole game in one self-contained page (code, styles, font, music and
every line of text inside it), to share and test: open it from disk in any modern browser. Every saved checkpoint
carries a current copy. Records, contestants and Prize Money stay on the device: no accounts, online scores or database,
and nothing goes online by itself.

## Making changes

Every time an agent finishes a turn, the checks run (a few minutes). If they pass, the work is saved as a git commit,
called a checkpoint, and sent to GitHub automatically, with a fresh `bmbptv.html` to share and test. If they fail,
the agent sees why and fixes it first.

The repo has one branch, `main`, and nothing is left open: if a branch or pull request shows up on GitHub, the agent
checks it and takes it in, redoes it better, or turns it down at the end of the next turn. GitHub shows every pull
request as closed either way; the closing note says whether it was taken in.

```sh
npm run gate          # the fast checks: types, rules, unit tests, size budgets
npm test              # the fast checks, then the browser tests
npm run history       # list recent checkpoints
npm run undo          # step back one checkpoint (run again to undo the undo)
npm run rollback -- <commit>   # put the game back as it was at that commit
npm run checkpoint    # check and save your own edits as a checkpoint, and send it to GitHub
```

To go further back, ask the agent, for example: "roll back to before the menu change".

## Layout

```
index.html        the page: the game canvas, the HUD and screen layers, the PRIVACY and TERMS links
src/              all code, one folder per part of the game (see AGENTS.md)
public/assets/    the display font and the license texts that must ship with it
bmbptv.html       the whole game in one file, made by `npm run build` (never edited by hand)
tests/            browser tests (unit tests sit next to the code in src/)
tools/            the checks the gate runs, helpers for agents, and 52in1's specs and checks (tools/hub/)
.agent/           agent state: decisions, the legacy game's reference specs, tasks (logs and caches are ignored)
```

## Sound

There are no sound files. The music is composed in code (`src/audio/music/`, songs as data) and the sound effects
are synthesized from data recipes (`src/audio/sound-recipes.data.ts`). The host has no voice: their lines are
captions, timed by `src/sim/broadcast/voice.data.ts` so the show keeps its pacing.
