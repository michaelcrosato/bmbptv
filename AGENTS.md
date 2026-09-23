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
| `npm run dev` | Vite dev server: opens the game in the browser (port 3000, or the next free one; the terminal prints the address). Edits show up on reload. | instant |
| `npm run test:quick` | Whole-program syntax check, imports up to date, load-order check, asset and structure unit tests | ~3 s |
| `npm run fix-imports` | Regenerate every module's import lines from what it uses (and export every top-level declaration). Run it after moving code or using something from another module; never edit import lines by hand | ~2 s |
| `npm run typecheck` | TypeScript 7 checks the JavaScript in strict mode (JSDoc types; shared types in `src/types.d.ts`, room hooks in `src/rooms/contract.d.ts`). Files not clean yet have an error budget in `.agent/type-debt.json` that may only go down (`-- --lower` after a cleanup) | ~2 s |
| `npm run same-code` | Proves an edit changed only comments, JSDoc types and formatting: compares each changed file's minified code with the last commit (`-- --build` hashes the whole minified build) | ~1 s |
| `npm run build` | Vite production build into `dist/site` (the tests build and serve their own copy) | ~1 s |
| `npm run format` | Prettier on `src/` (config `.prettierrc.json`); run it after editing game code | ~3 s |
| `npm run where -- NAME` | Where a function is defined, every reassignment/alias of it, and every caller (file:line) | ~2 s |
| `npm run test:smoke` | Headless Chromium boots the game, presses Start, fails on any JS error or missing file | ~10 s |
| `npm test` | Quick checks + type check + every smoke test and bug pin + the `@gate` golden replays; this is what gates every checkpoint | ~50 s |
| `npm run test:full` | Everything, including all ~115 golden replays (every room, secret, engine stage and 30 co-op runs) | ~5 min |
| `npm run test:dev` | The smoke tests and `@gate` replays against the Vite dev server (unbundled modules) instead of the build | ~1 min |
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
| `index.html` | Page shell: every menu and overlay written out, loads the rest. Screens cloned at boot or filled from data are `<template>`s in `<head>` (`menuTemplate(id)` in `src/game/520-menu.js` clones them); scripts only wire and fill them. Must stay under 50 KB. |
| `src/main.js` | Entry: loads the modules, calls `boot()` (`src/boot.js`), and loads the test hook under automation. |
| `src/sim/` `src/net/` `src/render/` | The simulation (world state, the fixed step, players, enemies, combat, circuit), co-op networking, and drawing. Each has an `AGENTS.md` with its file map and rules. |
| `src/ui/` `src/audio/` `src/input/` `src/dev/` `src/editor/` | Screens and overlays, sound and announcer, keyboard/pointer input, the F10 flight recorder, room-editor data. |
| `src/game/NNN-*.js` | The rest of the menus, career records, Dev Mode panel and room editor, still in their Stage 1 numbered files (moving into `ui/`, `records/`, `dev/`, `editor/` next). |
| `src/boot.js`, `src/loop.js` | `BOOT_STEPS` (the ordered start-up list) and the frame loop. |
| `src/rooms/<room>/` | Each themed room's own code: `tilt`, `robotron`, `halo` (Ringfall), `gauntlet`, `geometry` (Wars of Geometry), `experiment` (Powder Keg, Haunted, Paint, Drift, Train). Every room has the same files: `room.js` (state and flow), `player.js`, `enemies.js`, `render.js`, `input.js`, `dev.js`, `data.js`, `tuning.js`, and `plugin.js` (the hooks the shared game calls; see `src/rooms/AGENTS.md`). A change to one room lands in its folder. |
| `src/core/`, `src/content/`, `src/rooms/<id>/data.js` | Data modules: constants and DOM handles (`core/constants.js`, `core/dom.js`), randomness (`core/random.js`), saved settings (`core/storage.js`), small helpers (`core/math.js`, `core/hash.js`), weapon/vehicle/boost/encounter/enemy tables (`content/`), each themed room's enemy stats and names (`rooms/<id>/data.js`). They import only other data modules. |
| `src/testing/hook.js` | The test hook (`window.__bmbp`), loaded only under automation. |
| `vite.config.js` | Dev server (`npm run dev`) and production build; the build copies `assets/audio` because sounds are loaded by path. |
| `styles.css` | Base styling. |
| `css/NN-*.css` | The rest of the styling (menus, title show, themed rooms, room editor), linked from `index.html` right after `styles.css`. Every rule sits in a cascade layer, declared at the top of `styles.css`: `base` (styles.css) < `rooms` (css/01-10) < `menus` (css/11-13) < `overrides`. A later layer wins whatever the specificity, so a selector only competes inside its own layer; a declaration that must beat every earlier layer goes in its file's `@layer overrides` block. `NN` is the order inside a layer. Prove a CSS change with `npm run check:cascade` (and `check:styles`). |
| `assets/audio/{music,voices,announcer}/` | Sound. Referenced by path from `src/audio/` and `index.html`. |
| `assets/fonts/` | The comic menu font (Luckiest Guy, Apache-2.0; license file beside it). |
| `cloud-config.json` | `{"enabled": false}` — online records/sign-in are off in this local copy. |
| `tests/unit/` | Node test runner (`node:test`). Fast, file-level checks. |
| `tests/smoke/` | Playwright specs driving the real game in Chromium. |
| `tests/replay/` + `tests/golden/` | The oracle: seeded, manual-clock replays of scripted/bot play (`scenarios.js`), hashed every 60 steps and compared exactly with `tests/golden/*.json`. A refactor must leave every golden byte-identical; a mismatch names the first step and the state part (`state`, `p`, `enemies`, `canvas`, ...) that diverged. The page side is `src/testing/hook.js` (`window.__bmbp`, automation only). |
| `scripts/` | Test server (`serve.mjs`: builds with Vite and serves the build), dev endpoints (F10 recordings, `/legacy/`), the whole-program view the tools read (`build.mjs`), auto-commit hook, checkpoint, rollback, discard. |
| `tools/` | Agent tools, all reading the modules as one program: `where.mjs`, `scope.mjs` (scope-aware rename/move), `callgraph.mjs`, `thread-player.mjs`, `fix-imports.mjs`, `load-deps.mjs` (load-order check), `probe.mjs` (scratch browser probe), `bench.mjs` (frame cost in a room), `profile.mjs` (CPU profile of a room), `style-snapshot.mjs` (`npm run check:styles [-- --base <ref>] [--states a,b] [--viewports phone]`: the whole DOM, every computed property of every rendered element and a screenshot, on the 92 screens of `tools/lib/ui-states.mjs` at desktop, phone, landscape and tablet size, working tree vs a commit; ~7 min, less with `--states`), `cascade-check.mjs` (`npm run check:cascade [-- --base <ref>]`: which declaration wins for every element and property on those screens, at every breakpoint and hover/focus state; proves a CSS change is a refactor; ~2 min). |
| `.agent/migration.json` | Refactor progress (phases, status). `docs/REFACTOR-STATUS.md` is the plain-language version; `docs/decisions.md` logs product calls. |
| `docs/FEEDBACK-LOG.md` | One line per feedback-driven change. Read it before retuning any value. |
| `BMBPTV_REFACTOR_PLAN-CCO55.md` | The refactor plan (audit verdict + two-stage migration). Evidence in `docs/audit/`. Execution starts only after the owner's go-ahead (§0, §13). |

## How to make common changes

| Owner asks to... | Do this |
| --- | --- |
| The owner names something in their own words | Look it up in `.agent/glossary.json` (player term -> code identifiers, tuning keys, files). Add missing terms when you learn them. |
| Tune a number (speed, damage, timer, price) | Find its key in `src/sim/tuning.js` or, for a themed room's own keys (`geo.*`, `gnt.*`, `halo.*`, `rob.*`, `tilt.*`), `src/rooms/<room>/tuning.js` (together they are `TUNING`, the only home for tuning defaults; code reads it with `dv('key')`) and change it there; add a line to `docs/FEEDBACK-LOG.md`. Keys built at runtime (`weapon.<type>.*`, `enemy.<type>.*`, `room.<id>.*`) default to their data tables (`WEAPONS`, `ENEMY_SPECS`, `ROOM_BLUEPRINTS`, ...). A unit test fails if a default is written twice. |
| Change on-screen text | `grep` `src/` and `index.html` for the exact words. |
| Replace a sound | Drop the file in the matching `assets/audio/` folder with the same name, or add a new file and update its path in `src/`. Never inline base64 (a unit test rejects it). Unused asset files fail a unit test, so delete what you replace. |
| Add or compress audio | Ship MP3 only (plays everywhere, incl. iOS Safari). Encode with ffmpeg (`npm i -D ffmpeg-static`, then uninstall after): music `-codec:a libmp3lame -q:a 4` (stereo); speech/announcer `-q:a 4` mono; one-shot SFX `-q:a 5`. Never ship WAV. The smoke test decodes every file in Chromium. |
| Change how anything looks | There are no image files: all art is drawn in code. Characters and prizes are text-grid sprites (`makeSprite`, `ICONS`); lettering uses the built-in pixel font (`pxText`). Title screen: `showStageArt`, `showLogoArt` and `HOST_SPRITE` (`510-title-art.js`). |
| Fix a bug | First add a smoke or unit test that reproduces it when practical, then fix it. The test keeps it fixed. |
| "I pressed F10" (something weird happened) | The game saved `recordings/<time>.json` (the dev server prints the name). `npm run replay:import -- recordings/<file>.json <name>` copies it to `tests/recordings/`, where `tests/replay/recordings.spec.js` replays it exactly (`window.__bmbp.replay(rec)`). Add assertions for what went wrong, fix it, keep the recording as the test. A recording only replays on the build that made it. |
| Add a feature | Build it, then add at least one smoke-test assertion that proves it appears/works. |

## Rules

- Keep `npm test` under ~60 seconds. If a new check is slow, make it fast or put it in a separate script.
- Golden replays change only in `behavior` commits, via `npm run bless` with a reason. Never bless to make a refactor pass: find the cause.
- Tests must be deterministic: no retries, no timing-dependent flakiness. A flaky test gets fixed or removed the same day with a note here.
  Wait for the page with `waitInPage` (`tests/replay/harness.js`), never `page.waitForFunction`: the replay clock freezes its
  polling, so a first miss hung a co-op replay for 10 minutes.
- UI: new elements are written in `index.html` (a `<template>` if built from data), not created in JS; `tests/unit/dom-ids.test.js`
  ratchets ids that exist only in scripts. CSS goes in its file's layer with no `!important` (`tests/unit/css.test.js`).
- New smoke tests go in `tests/smoke/`, one behavior per test, named in words the owner would use.
- The game is ES modules. Import lines are generated: after changing what a module uses, run `npm run fix-imports`
  (`npm run test:quick` fails while they are stale). Top-level names are unique across `src/`; the tools read all
  modules as one program (`scripts/build.mjs`) and a duplicate name fails the build check.
- Modules only declare things; anything that runs at load (listeners, setup calls, reading saved settings) is a named
  function in the `BOOT_STEPS` list in `src/boot.js`, started by `src/main.js` (a unit test enforces it). While loading,
  a module may read only its own declarations and the data modules; `node tools/load-deps.mjs` (in `test:quick`) names
  any violation. A table built from other modules' tables is filled by a boot step (see `devSchemaSetup`).
  Never recreate a root `game.js` (a unit test fails). A module may not exceed 1,000 lines after its imports.
- State that changes while the game runs has an owner object: `world` (the simulation: run state `world.state`, the player
  `world.p`, entity lists, circuit; what the co-op host sends), `pres` (frame clock, menus, focus, caches) in `ui/state.js`,
  and `settings` (saved preferences, `core/storage.js`). `world` is in `sim/state.js`. Add new fields there, never a top-level `let` (a unit test enforces it).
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
