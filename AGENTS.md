# BMBPTV — agent operating manual

Big Money Big Prizes TV: a browser twin-stick arcade shooter. 100% AI-written and AI-maintained.
GitHub: `origin` (github.com/michaelcrosato/bmbptv, private), branch `main`. **Pushing `main` publishes the game** at
https://bmbptv.vercel.app (see Publishing). History before 2026-09-22 is the old single-file game (tag `old-main`).

## Who you work for

The owner has limited technical knowledge, judges the game by playing it, and almost always accepts your
recommendation. So:

- Decide and act. Don't offer menus of options for technical choices; pick one and say why in a sentence.
- Report in plain language: what changed in the game, not what changed in the code.
- Progress first, safeguards second. Every green test run is a checkpoint and any checkpoint can be restored, so
  prefer trying something over deliberating. Don't add defensive code for cases that can't happen.
- Still ask before anything that can't be undone with `npm run rollback`: deleting files outside git, touching other
  directories, installing global software, or sending anything off this machine.

## The loop (automatic)

1. You edit files. 2. When you finish a turn, the Stop hook (`scripts/auto-commit.mjs`) runs `npm test`.
3. Green: everything is committed as a checkpoint titled by the first line of `.agent/commit-msg` if you wrote one
   (`<kind>: <what changed>`), otherwise the owner's request. 4. Red: nothing is committed, the failure comes back to
   you and you get one attempt to fix it; if it is still red, the owner is told to say "discard".

For multi-step work, commit each finished step with `npm run checkpoint -- --kind <kind> -m "..."` (runs `npm test`
first). Never call `git commit` directly. Kinds, never mixed: `harness` (tests/scripts/tools/config), `refactor` (game
code, every golden replay byte-identical), `behavior` (behavior changed on purpose; goldens re-blessed), `docs`.
A failing test is information: fix the cause. Never weaken, skip or delete a test to get green unless the owner
changed the behavior it checks, and then say so.

## Commands

| Command | What it does | Time |
| --- | --- | --- |
| `npm run dev` | Vite dev server; opens the game (port 3000 or the next free one). `dev:lan` lets phones on the Wi-Fi join | instant |
| `npm test` | Quick checks + type check + smoke tests and bug pins + the `@gate` golden replays; gates every checkpoint | ~50 s |
| `npm run test:quick` | Whole-program syntax, imports up to date, load order, structure/asset/room/CSS unit tests | ~3 s |
| `npm run test:full` | Everything: all golden replays (every room, secret, boss stage, 30 co-op runs) | ~5 min |
| `npm run test:dev` | Smoke tests and `@gate` replays against the dev server instead of the build | ~1 min |
| `npm run typecheck` | Strict TypeScript over the JavaScript (JSDoc types); every file must be clean (part of `npm test`) | ~2 s |
| `npm run fix-imports` | Regenerate import lines and type aliases from what each module uses; never edit imports by hand | ~2 s |
| `npm run same-code` | Proves an edit changed only comments, types and formatting (minified code equals the last commit) | ~1 s |
| `npm run format` | Prettier on `src/` | ~3 s |
| `npm run where -- NAME` | Where a function is defined and every caller | ~2 s |
| `npm run check:styles` / `check:cascade` | Visual proof for UI/CSS changes against a commit (`src/ui/AGENTS.md`) | 2–7 min |
| `npm run bless -- -m "why" [--grep name]` | Re-record goldens after an INTENDED behavior change (logged in `docs/BLESS-LOG.md`) | ~70 s |
| `npm run checkpoints` | Last 20 checkpoints | instant |
| `npm run discard` | Throw away uncommitted changes (a failed attempt) | instant |
| `npm run rollback` | Undo the last checkpoint (`-- 3` for three, `-- <sha>` for one); uncommitted changes are discarded first | instant |
| `npm run legacy` | Serve the pre-refactor game at `/legacy/` beside `npm run dev` for side-by-side playtests | ~2 s |

When the owner says "discard" or "that attempt failed": `npm run discard`. When they say "roll back", "undo that" or
"that broke it": `npm run rollback` (with a count or sha if they point further back), run `npm test`, and tell them
which checkpoint the game is now at. Both are undoable (stash and `before-rollback-*` tags).
Tests serve their own build on port 47317 (`BMBP_TEST_PORT` overrides it).

## Publishing

Only when the owner asks ("upload", "publish", "put it online"): with `npm test` green, `git push origin main`. Vercel
builds it (`vercel.json`: `npm run build` → `dist/site`) and the live game changes within a couple of minutes;
GitHub runs `npm test` too (`.github/workflows/test.yml`). Any other pushed branch gets a Vercel preview link instead.
To undo a bad publish: `git revert` the commits and push, or restore the previous deployment in Vercel's dashboard.
Online records and Google sign-in exist only in the hosted build: Vercel's two public Supabase values become
`/cloud-config.json` and `/cloud-client.js` (`scripts/cloud.mjs`). A new stat, prize, room, secret or achievement
needs a migration in `supabase/migrations/`, applied to the live database before the push (`supabase/README.md`);
`tests/smoke/records-db.spec.js` fails until it exists.

## Repository map

| Path | Contents |
| --- | --- |
| `index.html` | Page shell: every menu and overlay written out; screens filled from data are `<template>`s. Under 50 KB. |
| `src/` | All game code, one folder per job; see `src/AGENTS.md` (and the guides in `sim/`, `rooms/`, `net/`, `render/`, `ui/`). |
| `styles.css`, `css/NN-*.css` | Styling in cascade layers `base` < `rooms` < `menus` < `overrides`; no `!important`. |
| `assets/audio/`, `assets/fonts/` | Sound (loaded by path) and the comic menu font (Luckiest Guy, Apache-2.0). |
| `tests/` | Unit, smoke and golden-replay tests; see `tests/AGENTS.md`. |
| `scripts/`, `tools/` | Test server, checkpoint/rollback, auto-commit hook; agent tools (`where`, `scope`, `callgraph`, `move-decl`, `regroup`, `bench`, `profile`, style checks). |
| `.agent/` | `glossary.json` (owner's words → code), `migration.json` (refactor progress), `ratchet.json` (counts that may only go down). |
| `docs/` | `REFACTOR-STATUS.md` (plain language), `decisions.md` (calls made for the owner), `FEEDBACK-LOG.md`, `BLESS-LOG.md`. |
| `cloud-config.json` | `{"enabled": false}` for the dev server: online records and sign-in are off locally. The hosted build writes its own. |
| `privacy.html` | Privacy notice and game terms (linked from the title and records screens; Google sign-in requires it). |
| `supabase/` | The live records database: migrations and setup notes (`supabase/README.md`). |
| `vercel.json`, `.github/` | Hosting (Vercel builds `main`; old `/bmbptv.html` links still open the game) and GitHub's test run. |

## How to make common changes

| Owner asks to... | Do this |
| --- | --- |
| Something in their own words | Look it up in `.agent/glossary.json` (term → code, tuning keys, files). Add missing terms when you learn them. |
| Tune a number | Change its key in `src/sim/tuning.js`, or for a themed room (`geo.*`, `gnt.*`, `halo.*`, `rob.*`, `tilt.*`) in `src/rooms/<room>/tuning.js`; code reads it with `dv('key')`. Log it in `docs/FEEDBACK-LOG.md` (read that before retuning). |
| Change on-screen text | `grep` `src/` and `index.html` for the exact words. |
| Replace or add a sound | Same name in the matching `assets/audio/` folder, or a new file with its path updated in `src/audio/`. MP3 only (ffmpeg via `npm i -D ffmpeg-static`, uninstall after: music `-q:a 4` stereo, speech `-q:a 4` mono, effects `-q:a 5`). No base64, no WAV, delete what you replace (unit tests check). |
| Change how anything looks | All art is drawn in code: text-grid sprites (`makeSprite`, `ICONS`), the pixel font (`pxText`), the title art (`src/render/title-art.js`). |
| Change a themed room | Its folder `src/rooms/<room>/` (`src/rooms/AGENTS.md`). |
| Fix a bug | First a smoke or unit test that reproduces it when practical, then the fix. |
| "I pressed F10" / "I saved a replay" | The game saved `recordings/<time>.json` (on a phone: pause menu → Save replay, with `npm run dev:lan`; on the hosted game it downloads `bmbp-replay-<time>.json`, which the owner can hand you). `npm run replay:import -- recordings/<file>.json <name>` turns it into a test that replays it exactly; add assertions, fix, keep it. |
| Add a feature | Build it, then at least one smoke-test assertion that proves it works. |

## Rules

- Keep `npm test` under ~60 s. Tests are deterministic: no retries, no wall-clock waits (`tests/AGENTS.md`).
- Golden replays change only in `behavior` commits via `npm run bless` with a reason; never bless to make a refactor pass.
- New UI elements go in `index.html` (a `<template>` if built from data); CSS in its file's layer (`src/ui/AGENTS.md`).
- Comments only for non-obvious constraints (`// WHY: ...`). No commented-out code.
