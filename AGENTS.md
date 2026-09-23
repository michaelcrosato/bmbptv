# BMBPTV — agent operating manual

Big Money Big Prizes TV: a browser twin-stick arcade shooter. 100% AI-written and AI-maintained.
Local-only repository; there is no remote and nothing is deployed from here.

## Who you work for

The owner has limited technical knowledge, judges the game by playing it, and almost always
accepts your recommendation. So:

- Decide and act. Don't offer menus of options for technical choices; pick one and say why in a sentence.
- Report in plain language: what changed in the game, not what changed in the code.
- Progress first, safeguards second. Every green test run is a checkpoint and any checkpoint can be restored,
  so prefer trying something over deliberating. Don't add defensive code for cases that can't happen.
- Still ask before anything that can't be undone with `npm run rollback`: deleting files outside git,
  touching other directories, installing global software, or sending anything off this machine.

## The loop (automatic)

1. You edit files.
2. When you finish a turn, the Stop hook (`scripts/auto-commit.mjs`) runs `npm test`.
3. Green: everything is committed as a checkpoint. Its title is the first line of `.agent/commit-msg` if you
   wrote one (write it: `<kind>: <what changed>`, kinds below), otherwise the owner's request.
4. Red: nothing is committed, the failure output comes back to you, and you get one attempt to fix it.
   If it is still red after that, the changes stay uncommitted and the owner is told to say "discard".

For multi-step work, commit each finished step yourself with `npm run checkpoint -- --kind <kind> -m "..."`
(it runs `npm test` first and refuses on red). Never call `git commit` directly. Kinds, never mixed in one commit:
`harness` (tests/scripts/tools/docs/config only), `refactor` (game code, every golden replay byte-identical),
`behavior` (game behavior changed on purpose; goldens re-blessed with a reason), `docs`.

A test that fails is information, not an obstacle: fix the cause. Never weaken, skip or delete a test
to get green unless the owner changed the behavior it checks, and then say so.

## Commands

| Command | What it does | Time |
| --- | --- | --- |
| `npm run dev` | Serve the game and open it in the browser. Uses port 3000, or the next free port if taken (the terminal prints the address). | instant |
| `npm run test:quick` | Build + syntax check of the game, asset and structure unit tests | ~1 s |
| `npm run format` | Prettier on the game fragments (config `.prettierrc.json`); run it after editing `src/game/` | ~3 s |
| `npm run where -- NAME` | Where a function is defined, every reassignment/alias of it, and every caller (fragment:line) | ~2 s |
| `npm run test:smoke` | Headless Chromium boots the game, presses Start, fails on any JS error or missing file | ~10 s |
| `npm test` | Quick checks + every smoke test and bug pin + the `@gate` golden replays; this is what gates every checkpoint | ~35 s |
| `npm run test:full` | Everything, including all ~65 golden replays (every room, secret and engine stage) | ~70 s |
| `npm run bless -- -m "why" [--grep name]` | Re-record golden replays after an INTENDED behavior change; logs the reason in `docs/BLESS-LOG.md` | ~70 s |
| `npm run checkpoint -- --kind K -m "..."` | Run `npm test`, then commit everything as `K: ...` | ~15 s |
| `npm run checkpoints` | Last 20 checkpoints | instant |
| `npm run discard` | Throw away uncommitted changes (a failed attempt); stays on the last checkpoint | instant |
| `npm run rollback` | Uncommitted changes? same as discard. Otherwise undo the last checkpoint (`-- 3` for three, `-- <sha>` for a specific one) | instant |
| `npm run dev:lan` | Like `dev`, but phones on the same Wi-Fi can open it too (prints the address) | instant |
| `npm run legacy` | Check out the pre-refactor game so `npm run dev` also serves it at `/legacy/` for side-by-side playtests | ~2 s |

When the owner says "discard" or "that attempt failed": run `npm run discard`. When they say "roll back",
"undo that" or "that broke it": run `npm run rollback` (with a count or sha if they point further back), run
`npm test`, and tell them which checkpoint the game is now at. Both stash uncommitted work and rollback tags
the prior state as `before-rollback-*`, so both are undoable.

Tests serve the game on port 47317 (`BMBP_TEST_PORT` overrides it); `npm run dev` uses 3000.

## Repository map

| Path | Contents |
| --- | --- |
| `index.html` | Page shell: DOM for menus/overlays, loads the rest. Must stay under 50 KB. |
| `src/game/NNN-*.js` | All game code: ~34K lines split into ~60 contiguous fragments of ≤1,000 lines, joined in file-name order into one closure (`scripts/build.mjs`) and served as `/game.js`. Almost every change lands here. The fragment name says what it holds (`330-tilt-1.js`, `560-frame-loop.js`, `990-boot.js`). |
| `styles.css` | Base styling. |
| `css/NN-*.css` | The rest of the styling (menus, title show, themed rooms, room editor), linked from `index.html` right after `styles.css`. `NN` is the cascade position: a later file wins ties, so keep the order. |
| `assets/audio/{music,voices,announcer}/` | Sound. Referenced by path from `src/game/`/`index.html`. |
| `assets/fonts/` | The comic menu font (Luckiest Guy, Apache-2.0; license file beside it). |
| `cloud-config.json` | `{"enabled": false}` — online records/sign-in are off in this local copy. |
| `tests/unit/` | Node test runner (`node:test`). Fast, file-level checks. |
| `tests/smoke/` | Playwright specs driving the real game in Chromium. |
| `tests/replay/` + `tests/golden/` | The oracle: seeded, manual-clock replays of scripted/bot play (`scenarios.js`), hashed every 60 steps and compared exactly with `tests/golden/*.json`. A refactor must leave every golden byte-identical; a mismatch names the first step and the state part (`state`, `p`, `enemies`, `canvas`, ...) that diverged. The page side is `src/game/999-test-hook.js` (`window.__bmbp`, automation only). |
| `scripts/` | Build, dev server, auto-commit hook, checkpoint, rollback, discard. |
| `tools/` | Agent tools: `where.mjs`, `ast-equal.mjs` (syntax-tree comparison for pure moves), `style-snapshot.mjs` (`npm run check:styles [-- --base <ref>]`: computed styles and screenshots of eight screens at desktop and phone size, working tree vs a commit; ~2 min). |
| `.agent/migration.json` | Refactor progress (phases, status). `docs/REFACTOR-STATUS.md` is the plain-language version; `docs/decisions.md` logs product calls. |
| `docs/FEEDBACK-LOG.md` | One line per feedback-driven change. Read it before retuning any value. |
| `BMBPTV_REFACTOR_PLAN-CCO55.md` | The refactor plan (audit verdict + two-stage migration). Evidence in `docs/audit/`. Execution starts only after the owner's go-ahead (§0, §13). |

## How to make common changes

| Owner asks to... | Do this |
| --- | --- |
| The owner names something in their own words | Look it up in `.agent/glossary.json` (player term -> code identifiers, tuning keys, files). Add missing terms when you learn them. |
| Tune a number (speed, damage, timer, price) | Find its key in `src/game/015-tuning.js` (`TUNING`, the only home for tuning defaults; code reads it with `dv('key')`) and change it there; add a line to `docs/FEEDBACK-LOG.md`. Keys built at runtime (`weapon.<type>.*`, `enemy.<type>.*`, `room.<id>.*`) default to their data tables (`WEAPONS`, `ENEMY_SPECS`, `ROOM_BLUEPRINTS`, ...). A unit test fails if a default is written twice. |
| Change on-screen text | `grep` `src/game/` and `index.html` for the exact words. |
| Replace a sound | Drop the file in the matching `assets/audio/` folder with the same name, or add a new file and update its path in `src/game/`. Never inline base64 (a unit test rejects it). Unused asset files fail a unit test, so delete what you replace. |
| Add or compress audio | Ship MP3 only (plays everywhere, incl. iOS Safari). Encode with ffmpeg (`npm i -D ffmpeg-static`, then uninstall after): music `-codec:a libmp3lame -q:a 4` (stereo); speech/announcer `-q:a 4` mono; one-shot SFX `-q:a 5`. Never ship WAV. The smoke test decodes every file in Chromium. |
| Change how anything looks | There are no image files: all art is drawn in code. Characters and prizes are text-grid sprites (`makeSprite`, `ICONS`); lettering uses the built-in pixel font (`pxText`). Title screen: `showStageArt`, `showLogoArt` and `HOST_SPRITE` (`510-title-art.js`). |
| Fix a bug | First add a smoke or unit test that reproduces it when practical, then fix it. The test keeps it fixed. |
| "I pressed F10" (something weird happened) | The game saved `recordings/<time>.json` (the dev server prints the name). `npm run replay:import -- recordings/<file>.json <name>` copies it to `tests/recordings/`, where `tests/replay/recordings.spec.js` replays it exactly (`window.__bmbp.replay(rec)`). Add assertions for what went wrong, fix it, keep the recording as the test. A recording only replays on the build that made it. |
| Add a feature | Build it, then add at least one smoke-test assertion that proves it appears/works. |

## Rules

- Keep `npm test` under ~60 seconds. If a new check is slow, make it fast or put it in a separate script.
- Golden replays change only in `behavior` commits, via `npm run bless` with a reason. Never bless to make a refactor pass: find the cause.
- Tests must be deterministic: no retries, no timing-dependent flakiness. A flaky test gets fixed or removed the same day with a note here.
- New smoke tests go in `tests/smoke/`, one behavior per test, named in words the owner would use.
- The game has no module system yet: the fragments are one `(()=>{ ... })()` closure, so every top-level name is
  shared by all fragments. Fragments only declare things; anything that runs at load (listeners, setup calls,
  reading saved settings) is a named function in the `BOOT_STEPS` list in `990-boot.js` (a unit test enforces it). Never recreate a root `game.js` (a unit test fails).
  A fragment may not exceed 1,000 lines; split it at a top-level statement boundary.
- State that changes while the game runs has an owner object: `world` (the simulation: run state `world.state`, the player
  `world.p`, entity lists, circuit; what the co-op host sends), `pres` (frame clock, menus, focus, caches) in `018-state.js`,
  and `settings` (saved preferences, `010-core.js`). Add new fields there, never a top-level `let` (a unit test enforces it).
  `node tools/scope.mjs` renames or moves top-level bindings with full scope analysis.
- Players are explicit. `world.p` is always this browser's player (the HUD, camera and menus show it). Code that acts for
  a player (movement, firing, hits, pickups, perks, enemy targeting, drawing a player) takes that player as a parameter,
  usually the last one, `pl = world.p` (or `q`): in co-op the host calls it once per player (`updatePlayer`, `updateEnemy`).
  Lives, wipes, the perk and its timers are fields of each player, never of `world.state`. Never reassign `world.p` to act
  as another player. `node tools/thread-player.mjs <fn...>` adds the parameter and passes it along; `node tools/callgraph.mjs`
  shows who calls what.
- `/cloud-client.js` is imported lazily by the game but does not exist here; that code path only runs when
  cloud records are enabled, which they are not. Leave it alone.
- Comments only for non-obvious constraints (`// WHY: ...`). No commented-out code.
