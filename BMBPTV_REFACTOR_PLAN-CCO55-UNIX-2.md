# BMBPTV Refactor Plan (CCO55-UNIX-2)

| | |
|---|---|
| Supersedes | `BMBPTV_REFACTOR_PLAN-CCO55-UNIX.md` (v1) |
| Inputs | v1; the Windows plan `BMBPTV_REFACTOR_PLAN-CCO55.md`; checks of this repository at `b5ece4e` (game code identical to `c21046d`) |
| History | Both input plans were removed from the working tree. They remain in git history at `60e644f` (`git show 60e644f:BMBPTV_REFACTOR_PLAN-CCO55-UNIX.md`); "v1 Appendix A/B" below refers to that file. |
| Author | Claude Opus 5.5 in Claude Code, Linux (WSL2) |
| Readers | The coding agents who execute it. The first section is for the owner. |
| Status | Plan only. Nothing in the repository was changed to produce it except this file. Amended 2026-09-23 after checking external feedback claim by claim (`refactor-feedback.md`; the disposition is at its end). |
| Production | Checked read-only on 2026-09-23. bmbptv.vercel.app deploys from `github.com/michaelcrosato/bmbptv` (branch `main`, Vercel Git integration, `npm run build` → `dist/site`), not from this repository. Since 2026-09-23 that repository holds the Windows plan's finished refactor, with gameplay changes made after this repository's import. **Nothing in this plan is deployed or promoted until the owner decides which repository continues.** Until then, "preview" means the built `dist/` served locally. |

**Decided by the owner, not reopened here:**
- Refactor in place; no rebuild.
- End-state stack: TypeScript, ES modules, Vite, Vitest and Playwright.
- Keep the gameplay and the procedural graphics.
- No game engine, no UI framework, no ECS, no gameplay rewrite.
- The UNIX repository is the baseline.
- The HTML extraction, the procedural art and the audio compression are finished.
- No effort or time estimates.

## Summary for the owner

- **The game stays playable the whole way.** Every change is a small, tested step, and each one is saved as a checkpoint you can undo.
- **We first build a way to prove the game didn't change.** Every change is run against the previous version of the game on the same machine and compared step by step:
  - what the game does;
  - what it draws;
  - what it plays;
  - what it saves.
  Only then do we reorganize the code.
- **Three kinds of change stay separate, so you can see which is which:**
  1. **reorganizing:** the game must behave exactly the same;
  2. **fixing a bug;**
  3. **changing something on purpose.**
  Bug fixes that change how the game plays come to you first as yes/no questions, with a recommended answer.
- **Your part:**
  - short playtests at the milestones in section 6, usually "same or different?" between two links;
  - one sheet of yes/no questions per batch of bug fixes;
  - saying "ship it" before anything reaches the live site.
- **The end result** is a TypeScript game in small files:
  - each room is a self-contained plug-in;
  - co-op no longer juggles a single "current player";
  - every number and piece of text lives in one place.
  "Add a room" or "change how co-op works" then becomes a contained job, and several agents can work in parallel.

---

## 1. Decisions where the two plans differed

Each entry gives the choice and the reason. Both plans agreed on refactoring in place, oracle before migration,
folding the monkey-patches, CSS out of JS, bounded files, commit kinds, and AGENTS.md as the map. Those
points are not repeated here.

| # | Topic | Decision | Why |
|---|---|---|---|
| D1 | Interim physical split | **Contiguous fragments joined back into the original IIFE by a small build step** (Windows), not ordered classic scripts (v1) | The joined program is the *same syntax tree* by construction, and a tool can prove it. Classic scripts also passed the smoke tests (v1 experiment), but they change semantics in ways tests can miss: function-declaration hoisting across files (for example `pollPadMenu`, reassigned at line 8815 and declared at 8925), cross-script TDZ, and names leaking onto `window`. The build step is Vite from the start (D12). |
| D2 | Phase order | Oracle → split (with the Vite build) → **determinism hardening** → explicit control flow → single sources of truth → **state containers** → modules/TypeScript → **explicit players and co-op schema** → room plug-ins → UI/CSS → completion | Each phase removes a blocker for the next. ES modules cannot reassign imported bindings, and 51 of the 55 top-level `let` bindings are reassigned after declaration (22 from several regions; `enemyBullets` 43 times across 6 regions), so state must live in owned containers first. Room plug-ins come after TypeScript and explicit players, so the room contract is typed and takes the acting player from its first version. |
| D3 | Oracle design | **Differential first**: the candidate build runs against a baseline build in the same run, on the same machine, and they are compared step by step. Stored goldens are kept only for long-horizon regression. | Stored pixel and state goldens are fragile across machines and browser versions. A same-run differential has no such drift, and it can compare what matters, including canvas frames and computed styles, without platform noise. Neither plan made this the backbone. |
| D4 | Determinism | **Harden before restructuring** (Windows rungs): route every random call through streams in the original order, then split the streams, then decouple timing. The split is verified by constant-RNG lockstep and banded statistics (v1). | Verified at HEAD: the simulation, the renderer (`render`, `spark`) and audio (the noise buffer takes one draw per output sample; every synthesized hiss takes one) all draw from one `Math.random` stream, across 161 call sites. v1's "deterministic today" experiment only held because rendering was stubbed during stepping, on one machine. Structural phases need an oracle that does not depend on render cadence or audio hardware. |
| D5 | Control flow | **Explicit named calls in ordered lists** (`step.ts`, `BOOT_STEPS`, one input router) plus **typed plug-in contracts** (Windows), instead of v1's generic `hooks.on(name, fn)` registry | Direct calls can be found with grep, followed with go-to-definition, and checked by TypeScript, and they have no registration-order semantics. That is what agents need. Extension happens through typed contracts called at named points, not through a bus. |
| D6 | Co-op state | **Explicit `Player` objects passed as arguments, and a declared replication schema** (Windows), instead of v1's "contain the `p` swap in one module" | Both audits traced co-op bugs to the swap and its hand-copied rules. In this repository: the co-op continue skips theme-specific rescue for guests, a guest's vehicle hit-flash never decays on the host, and the host's DOM HUD is drawn with a guest's data. Growth in players, rooms or modes multiplies swap sites. The host-authoritative protocol stays; only its packaging changes. |
| D7 | Tuning and content | **One declared default per tuning key, and typed content tables** (Windows; missing from v1) | Verified: `dv()` is called 514 times over 292 keys, and each call repeats its default inline. In dev mode, `dv` returns dev-panel values instead (`dev.active && !coop.running`). "Make X faster" can therefore land on a copy that does nothing, and dev-panel scenarios are not normal play. |
| D8 | Current room | **One current-room source, behind the room registry** (new) | Verified: room predicates read `room` (Gauntlet, Halo, Robotron, Tilt, Geometry), `circuit.current` (theme rooms) and `circuit.current` plus `state.experiment.id` (Paint). |
| D9 | Test API | **A permanent test API** inside the product. It is activated only by `?bmbp-test`, disables cloud sync, and uses namespaced storage while active. Baseline builds get the same API spliced in at test time (v1). | Tests exercise the shipped artifact. Baselines stay byte-untouched. The same API on both sides is what makes the differential possible. |
| D10 | What a green refactor proves, and where model review runs | **Refactors are classed by the evidence behind them (4.8).**<br>- *Proof-backed* refactors (formatting, the Phase 2 split and pipeline switch, scope-checked renames and binding-to-container rewrites) are decided mechanically.<br>- *Test-backed* refactors must also show changed-code coverage and pass targeted mutation.<br>- High-risk test-backed steps also get a fresh-context model review.<br>Model review also covers every `fix`/`change` commit, every change to tests, oracle or adapter, and every phase exit. Windows ran a judge on every checkpoint. | A tool proof does not depend on scenarios. A differential does: it shows no divergence only for the scenarios that ran and the fields observed (4.7), and a per-checkpoint gate runs only a subset. A test-backed refactor must therefore show that its changed code actually ran and that the suite would catch a fault in it. Review goes where the remaining blind spots are largest: code that decides order (folds, router, boot), shared state, module evaluation and co-op. |
| D11 | Commit kinds | `harness`, `refactor`, `fix`, `change` (four, not three) | The owner wants structural refactors, bug fixes and intentional changes to stay distinguishable. |
| D12 | Deploy | **Keep v1's release path** (a Vercel preview, promotion only on the owner's word, a read-only inventory of production-only files first), and **switch the pipeline to Vite once, at Phase 2**, when the split introduces a build step. Until Phase 7, Vite emits the joined legacy script verbatim. | The live game is on Vercel and serves files this repository does not hold (`privacy.html`, `/cloud-client.js`); the Windows repository is local only. Deleting `js/game.js` in Phase 2 means production needs a build from then on. Without one, no fix or owner request could ship until Phase 7. One pipeline change, made in the only phase whose correctness is proven rather than tested, is the lowest-risk point. A 2026-09-23 check built the game with Vite 8 and a 25-line plugin: `dist/` was byte-identical, and the dev server answered range requests with 206. Production deploys from another repository (header), so the release steps wait for the owner. |
| D13 | Tooling language | Tools and tests are written in **TypeScript from the start**, run by Node's built-in type stripping (verified: Node v22.22.1 runs `.ts` directly). Vitest runs node-side tests from the start. | One language across product and tooling, with no build step for tools. |
| D14 | Flight recorder | **Adopt it, after determinism hardening** (Windows placed it after the folds) | It turns the owner's playtests, their only channel, into exact regression tests. It needs sound-on and cadence-independent determinism, which Phase 3 delivers. |

Differences that are only naming, file layout, or counts that differ because the two sessions extracted
the HTML independently were ignored. For example: 9 CSS files here and one `styles.css` there; 9,354 lines here
and 9,367 there; override counts of "4 layers" and "5 layers" that refer to the same chains.

---

## 2. Verified facts behind the revision

Checked at HEAD with read-only scripts. Line numbers refer to `js/game.js` at `c21046d` and become historical after Phase 2.

| Fact | Evidence |
|---|---|
| One RNG stream shared by simulation, render and audio | 161 sites: 40 `Math.random`, 116 `rnd`, 5 `irnd`, where `rnd`/`irnd` wrap `Math.random` (22). The noise buffer draws once per sample (88). Each hiss draws for its start offset (138). `render` and `spark` draw directly. |
| Timing leaks into simulation | 25 `performance.now`, 5 `setInterval`, 11 `setTimeout`; `document.hidden` in exit-idle logic (2646); two simulation caches keyed on the render clock (5273, 5829; verified in v1). |
| Hidden control flow | 44 functions reassigned 58 times (inventory in v1 Appendix B); 3 `audio` method patches; `coopBase` freezes 28 originals (3536); 35 `stopImmediatePropagation`. |
| Shared mutable bindings | 51 of 55 top-level `let` bindings are reassigned after declaration; 22 from several regions. The largest: `enemyBullets` 43, `hazards` 28, `enemies` 26, `p` 22. |
| Tuning duplication | 514 `dv()` calls, 292 literal keys. Dev mode returns dev-panel values (6558). |
| Room dispatch | About 300 room-predicate calls (`isGauntlet` 69, `isHalo` 68, `isX` 45, `isRobotron` 40, `isTilt` 34, `isPaint` 24, `isGeoRoom` 16), reading 3 different sources |
| Co-op test seam | A relay-link shim exists (`coopRelayLink`, ~3762). It sends through the signaling WebSocket (`coop.ws`), so offline tests replace that socket with a fake relay. |
| Audio clocks (measured 2026-09-23) | With Playwright's fake clock paused, `AudioContext.currentTime` and the music element's `currentTime` kept advancing in real time: 0.61 s and 0.52 s while page time stood still. With sound on, that clock gates shot sounds and their noise draws, announcer acceptance and captions. Sound-on runs of B0 therefore diverged, while muted runs matched over 2,537 frames. With the virtual audio backend of 4.3, sound-on runs and their 2,398 audio calls matched too. |
| Harness clock origin (measured 2026-09-23) | Playwright's fake `performance.now()` did not start at the same value in every run: 1-4 ms after a paused install, 24-39 ms with `setFixedTime`. Through the fixed-step accumulator, that moved an input by one step until the harness re-based the page clock (4.3). |
| Math across engines (measured 2026-09-23) | Node 22.22 (V8 12.4) and Playwright 1.63's Chromium 153 differ by 1 ulp on 3-18% of inputs to `sin`, `cos`, `atan2`, `exp` and `pow`. Exact replay hashes compare only within one engine. |
| Dev test seam | `devSnapshot()` (6863) and the "export test report" button |
| Persistence | Keys `bmbp-tv-v1`, `bmbp5-name`, `bmbp-open-record`, and the keys named by `RECORD_KEY`, `DEV_KEY`, `CAMERA_KEY` and `ROOM_EDITOR_KEY` |
| Confirmed defects | v1 Appendix A: co-op host-to-guest HTML injection, the unearnable Paint secret, room-library data loss, stray bullets in theme rooms, the gamepad Select map shortcut, and others. Raw leads are in `docs/audit/findings-c21046d.json`. |

**Correction to v1.** v1 stated that deterministic replays and pixel-identical frames "work today with no
refactor". That held only with rendering stubbed during stepping, on one machine, with incidental audio
timing. It is evidence that the fixed-step simulation is replayable under pinned conditions. It is not
evidence of determinism in general. The Windows audit measured divergence at frame 1395 with sound on.

---

## 3. The finished architecture

### 3.1 Stack

- **TypeScript**, `strict`, with ES modules only.
- **Vite** as dev server (port 27182; `--host` for phone playtests) and production build (`dist/`), from Phase 2 on.
- **Vitest** in Node for the simulation, networking, content, persistence and tools.
- **Playwright** for browser end-to-end, UI, visual and co-op multi-page tests, and for the build-to-build differential.
- **ESLint** (typescript-eslint, type-checked rules) and **Prettier** (width 120).
- **dependency-cruiser** for layer and cycle rules. **knip** for unused code.
- Exact versions are pinned in `package.json` and upgraded deliberately. No runtime dependencies are added for the game itself.

### 3.2 Layout

```
index.html                 shell and <template> elements; ids written literally
src/
  main.ts                  composition root: the one ordered boot list
  core/                    rng.ts (sim | fx | audio streams), clock.ts (step clock), math.ts, events.ts, storage.ts
  sim/                     no DOM, audio, window, Math.random or wall-clock time (lint-enforced)
    world.ts               the World container; the only code that replaces entity arrays
    run-state.ts           run schema, MODES/PHASES; setMode/setPhase are the only writers
    step.ts                the ordered list of named systems for one fixed step
    players/  combat/  circuit/  boss/  perks/  vehicles/  gifts/
  rooms/                   contract.ts, registry.ts (one explicit line per room), kit/ (shared room code)
    <room-id>/             <room-id>-sim.ts, -render.ts, -net.ts, -dev.ts, -data.ts, -tuning.ts, -room.css, tests
  content/                 typed, validated tables: rooms, secrets, perks, weapons, prizes, sprites, font, text
  tuning/                  registry.ts (one default per key); tune.ts (a typed key union)
  net/                     transport, protocol, schema (HOST_OWNED + room netFields), snapshot codec, prediction, loopback
  render/  audio/          consume world state and simulation events; never write the world
  input/                   InputFrame and the single ordered router (keyboard, pointer, gamepad)
  ui/                      overlay registry, screens built from <template>, HUD; styles under declared @layers
  records/  editor/  dev/  persistence/
  testing/                 hook.ts: the test API, dynamically imported only with ?bmbp-test
tests/                     unit/ sim/ net/ ui/ e2e/ differential/ visual/ fixtures/ adapter/ (Vitest + Playwright)
tools/                     gate, checkpoint, where, splitter, codemods, mutation runner
.agent/                    migration.json, bugs.json, gaps.json, ratchets.json, temporary.json, owners.json, glossary.json
docs/                      REFACTOR-STATUS.md (plain language), DECISIONS.md, BLESS-LOG.md, DEPLOY.md, audit/
AGENTS.md                  ≤ 100 lines: map, commands, rules, definition of done (canonical for every agent)
CLAUDE.md                  "@AGENTS.md" plus Claude-only notes
```

File basenames are unique across the repository. `rooms/tilt/tilt-sim.ts` is right; `rooms/tilt/sim.ts` is not.
Unique names keep grep hits, edit anchors and patch paths unambiguous for every agent harness.

### 3.3 Dependency direction

- Dependencies point one way: `core` ← `content`/`tuning` ← `sim` ← `rooms`.
- `render`, `audio`, `ui` and `net` read simulation types, state and events. They change the world only by submitting input or through the network host's apply step.
- Rooms never import other rooms.
- Only `main.ts` imports `testing/`.
- The rules are enforced by dependency-cruiser, with messages that name the allowed path. The finished architecture has zero cycles.

### 3.4 State ownership

- **`World`** is simulation-owned and serializable. It holds the run state, `players[]`, entity collections, circuit state and room state.
- **`Pres`** holds presentation-only local state (camera, menu state, local effects). It is never replicated.
- **`Settings`** holds the owner's and player's preferences.
- Every field has one declared owner module.
  - `mode` and `phase` change only through `setMode`/`setPhase`.
  - Only `world.ts` replaces entity arrays.
  - Rooms own their sub-state.
- There is no global "current player". Simulation functions take `pl: Player`.
- The arena globals `W`/`H` become `ARENA_W`/`ARENA_H` before any container codemod, to avoid collisions.

### 3.5 Simulation and presentation

- `sim/step.ts` is the one ordered list of named systems per fixed step (1/60 s). The loop, the accumulator cap and the crash screen are kept.
- Rooms participate through typed hooks at named points. They are called explicitly; there is no event bus inside the step.
- The simulation emits events (sfx, voice cue, caption, a11y text, notice, HUD dirty). Presentation and audio consume them.
- Audio never feeds a value back into the simulation. Announcer acceptance is decided on the simulation side.
- Three RNG streams: `sim` (seeded per run; from entropy in normal play), `fx` and `audio`. Presentation cadence cannot change the simulation.

### 3.6 Rooms

- `RoomPlugin` is a typed contract with optional hooks at named points: init, start, step, enemy update/death, damage filter, bullet contact, collect, objective, HUD, draw, leave, dev actions, `netFields`, validate.
  This is a starting set. Every hook is optional, and hooks are added as rooms move, so growth does not rework rooms already moved. The contract of the refactor now in production grew this way to 131 optional members.
- `registry.ts` is an explicit list, one line per room. There is no glob import.
- `activeRoom()` is the single source of truth for the current room.
- Shared behaviour lives in `rooms/kit/`. Today there are 4 particle systems, 4 segment tests, 4 setup scaffolds and 4 dev runners; each becomes one.
- A **probe room** fixture proves that a room can be added without editing core.

### 3.7 Co-op

The host-authoritative design stays: input-only guests, seq/ack replay, host-time interpolation, session and epoch guards, and strict validators. What changes is the packaging:
- Replication is declared: `HOST_OWNED` plus each room's `netFields`.
- The snapshot encoder and validator are generated from those declarations.
- Validator caps are imported from the producers' constants.
- `PROTOCOL_VERSION` is derived from a hash of the schema. The first protocol `change` adds it to the handshake; until then the handshake bytes stay as they are.
- `COOP_BUILD` stays the gameplay-compatibility check in `hello` and `welcome`, because equal schemas do not mean equal rules: guests predict movement, rolls and firing locally. A `change` to anything guests predict, or to how they apply snapshots, bumps `COOP_BUILD`. A test fails when the schema hash changes without a bump. The protocol `change` also defines how an older open tab is refused.
- Rejected or oversized snapshots are counted and shown.
- Host-supplied strings never reach `innerHTML`.
- `net/loopback.ts` is a permanent in-process transport for tests.

### 3.8 Content, tuning and text

- Rooms, waves, perks, weapons, prizes, sprites, the font and on-screen text are typed tables, validated at load.
- `tuning/registry.ts` holds exactly one default per key. The dev panel is generated from it, and dev mode overrides values without restating them.
- `.agent/glossary.json` maps every player-facing term to its identifiers and tuning keys, so an owner request like "make the runners faster" resolves to one key.

### 3.9 UI and CSS

- Screens are built by typed DOM builders from `<template>`. An overlay registry owns open/close, focus trap and focus restore. Native `<dialog>` is used where the overlay contract tests show that focus and inert behaviour are preserved.
- CSS is co-located with its feature. Every rule sits in a named `@layer` whose order is declared once, so import order does not decide the cascade.
- There are no runtime `<style>` elements. `!important` is limited to a small reviewed allowlist.
- Every element id is written literally once. No id is built by string concatenation.

### 3.10 Persistence

- `persistence/` owns every storage key, with a version and a `read → migrate → write` path.
- Every historical save format has a fixture that must load.
- During the migration, saves written by the new build must remain readable by the last promoted build, so a production rollback cannot strand players' data.

### 3.11 Engineering limits

| Limit | Value |
|---|---|
| Source file | ≤ 400 lines and ≤ 24 KB. Content-data files may exceed this through an allowlist with a per-file byte cap. |
| Line length | Prettier 120. Long string and template literals are ratcheted to zero as text moves into content tables. |
| `npm run gate` | ≤ 60 s wall time on the reference machine (target 45 s) |
| `npm run check:full` | ≤ 15 min |
| Boot and frame time | No worse than the baseline + 25%, measured by the same harness in the same run (baseline: DOMContentLoaded 161-241 ms; mean frame work 0.78 ms in the Windows measurement; 60 fps title screen) |
| Shipped JavaScript | Gzipped size at most 10% above the baseline's (B0 `game.js`: 320 KB with gzip -9). A `change` commit may raise the budget if it names the reason. |

---

## 4. Verification system

### 4.1 Principles

1. **Differential first.** A refactor is judged by running the parent build and the candidate build under identical controlled conditions, in the same run, and comparing them step by step. Stored goldens are secondary.
2. **Exact where possible.** Refactor comparisons use no tolerances and no rounding.
3. **Measured strength.** Every oracle's ability to detect change is measured with coverage and mutation testing before it is trusted, and it is re-measured after large moves.
4. **Stated limits.** Every green result is reported together with what it could not see (section 4.7).

### 4.2 What is observed

For each scenario, at every simulated step:
- a compact hash (simulation RNG draw count, entity counts, and a positional checksum);
- on traced frames (every frame in the full tier, sampled in the gate), a hash of the **Canvas 2D and Web Audio calls** the build made. That covers draw calls with their arguments, styles, transforms and alpha, and audio node creation, parameter automation and buffer playback. The traces are exact and do not depend on the machine (audio because it runs on the virtual backend of 4.3), so they catch drawing and sound changes between pixel samples. They show what the game asks the audio system to play, not what the speakers produce.

At every 60th step and at every mode, phase or room transition:
- a **canonical snapshot**: a deep serialization of all simulation state (run state, players, entities, circuit, boss, doors, every room sub-state), minus an explicit, reviewed list of presentation-only fields. A test fails when a new state field appears that is neither included nor excluded.
- a **side-effect trace**: sound-cue and voice requests, captions, a11y text, notices, storage writes and co-op messages.
- **HUD text**, and a sampled **canvas pixel hash**. Everything is compared build to build in the same run, never against a stored image from another machine.

At every UI state the scenario visits:
- a DOM serialization plus computed styles of every element with an id or class, at 390×844, 820×1180 and 1280×800.

The snapshot is read through a versioned **observation schema**, in two layers:
- The **test API** in each build exposes raw state through accessors with stable names (`raw.enemyBullets`, `raw.players`, and so on). Baseline builds get the same API spliced in at test time.
- One **adapter**, in `tests/adapter/`, maps those accessors to the schema for every build.

**The instrument never changes in the same commit as the code it measures.** A commit that changed both the
game and the adapter would be checking itself: an adapter that silently stops reading a field makes the
differential pass. A `fix` or `change` may add a new regression test (4.9), but it never edits the adapter, the
goldens or an existing test.
- **Codemods rewrite accessor bodies.** When a codemod moves state (for example `enemyBullets` into `world.enemyBullets`), it rewrites the test API's accessor bodies along with every other reference to the moved binding.
  - Accessor names do not change.
  - Accessor bodies are never hand-edited inside a `refactor` commit.
  - A uniform mechanical rewrite cannot hide a behaviour change: if the rewrite is wrong, the game changes too, and the differential shows it.
- **The adapter changes only in `harness` commits, through `npm run adapter:update`.** The script refuses unless:
  - the old and new adapter give identical readings on the same, unchanged build across the corpus (a new schema version may only add fields);
  - the completeness test passes: every schema field is filled, and none is `undefined`.
- **When a layout change alters what can be exposed** (for example, removing the single current player in Phase 8), it takes four commits:
  1. `refactor`: add the new accessor. The differential stays identical.
  2. `harness`: the adapter reads the new accessor with a fallback to the old one, via `adapter:update`, which proves both paths read the same values.
  3. `refactor`: remove the old layout and its accessor. The adapter is untouched.
  4. `harness`: drop the fallback, via `adapter:update`.

### 4.3 Controlled environment

Every scenario runs with:
- **One source of time: Playwright's fake clock**, installed and paused. `requestAnimationFrame` runs on it at a configurable frame rate (60 Hz by default), and a step advances the clock by one frame, so the game's own loop, its timers and `performance.now` move together. Nothing calls `frame()` directly. This matters because gameplay runs on timers today:
  - the perk auto-select (`setInterval` plus `performance.now`);
  - the co-op send loop (a 50 ms interval);
  - touch-hold gestures;
  - the Gauntlet class-choice pad timing.

  The clock is installed before any other init script. An init script then re-bases `performance.now()` to 0, and the harness passes frame timestamps from its own frame counter. Playwright alone leaves the page clock's origin a few milliseconds different from run to run (section 2). A self-test asserts identical `performance.now()` values and frame timestamps across runs.
- **A virtual audio backend.** The real audio clocks keep running on real time under the fake clock (section 2), so Web Audio is replaced by a recording fake:
  - `currentTime` follows the fake clock, and the sample rate is fixed at 48 kHz;
  - node `onended` callbacks fire on fake-clock timers;
  - audio fetches and decodes (decoded for real) finish before the next step, in request order;
  - the music element's `play()` and `currentTime` follow the fake clock too (co-op snapshots carry the music time).

  Every call is traced (4.2). The real audio path keeps its own smoke test: every clip decodes and the music plays.
- **Input through the channels a player uses**: keyboard and pointer events dispatched by Playwright, and a stubbed `navigator.getGamepads`, delivered at step boundaries. Scenarios never write game state to fake input, so the input path itself, which Phase 4 rewrites, is under test.
- seeded randomness (before Phase 3: `Math.random` replaced by a seeded generator in an init script), and seeded `crypto.randomUUID` and `crypto.getRandomValues` (the run's record id is simulation state);
- a pinned effects setting: with fresh storage it follows the reduced-motion preference, and it changes how many random draws a step takes;
- a fixed viewport, DPR and locale;
- fresh storage and a fresh page;
- both a muted run and a sound-on run.

### 4.4 Scenario sources

1. **Feature scenarios.** Scripted inputs for every entry in the 46-feature inventory, including:
   - all 19 campaign rooms, every theme room and the secret rooms;
   - House phases, the Vault, gifts, vehicles, wipe/pull/roll;
   - death → continue → end; pause, map and help; settings.

   Rooms are entered through the normal-play path. Scenarios entered through the dev panel are labelled `dev-mode`, because `dv()` returns dev-panel values there.
2. **Input fuzzing.** Seeded random input scripts per room, run differentially. This covers paths the scripted corpus does not.
3. **Co-op loopback.** 2, 3 and 4 players through the relay-link shim, with a fake relay that delivers at step boundaries. Host and client are both observed, and every host snapshot must pass the client validator and the byte budget.
   - The fake relay also takes a **seeded fault schedule**: loss, reordering and duplication on the unordered state channel; delay and stalls on the reliable control channel; disconnect and reconnect. A failure report prints the schedule, so parent and candidate get the same history.
   - Scenarios cover a lost input and its resend, reordered snapshots, a duplicated action, a burst after a stall, a reconnect, and old-epoch messages arriving after a room change.
   - Protocol invariants are checked beside the differential: acknowledgements never go back, no action applies twice, a stale epoch changes nothing, and queues and catch-up stay bounded.
4. **UI walk.** Every overlay: open, focus trap, Escape, focus restore. Key routing across (mode × key) pairs with a stubbed gamepad.
5. **Save fixtures.** Every storage key and historical format: load, round-trip, and a corrupted variant.
6. **Owner recordings.** Once the flight recorder exists, every imported playtest recording becomes a scenario.

### 4.5 Baselines

- **B0** (tag `baseline-legacy`): the game as it is now.
- **B1** (tag `oracle-v1`): the game after determinism hardening (Phase 3).

Comparisons form a **chain**, not a cumulative diff:
- every checkpoint is compared with its parent (the gate, on tagged scenarios);
- every closed step is compared with the commit the step started from, on all scenarios and fuzz seeds (the full tier);
- every `fix` or `change` is verified against its parent under the switch rules of 4.9.

There is deliberately no cumulative comparison against B1. Once an intended change makes a scenario
diverge, a comparison against the old baseline can no longer see any later change in that scenario, so it
would silently weaken with every fix. The chain keeps every comparison exact.

After Phase 3, B0 differs from later builds in random-stream layout, so they cannot be compared by exact hash. B0 is then compared with:
- **constant-RNG lockstep**: every random draw returns the same pinned value (0.1, 0.5, 0.9), so draw order stops mattering;
- **banded statistics**: kills, clear times, damage taken and score over 20 seeds.

These are weaker, and they are labelled that way.

### 4.6 Measuring oracle strength

- **Coverage ledger.** V8 function and branch coverage per subsystem. Every function is marked `covered`, `dead` (with evidence, and scheduled for deletion) or `needs-scenario`.
- **Mutation testing.** Before a subsystem is restructured, mutate it and run the suite:
  - delete and reorder every override layer, method patch and capture handler;
  - apply sampled operators to the subsystem's functions: delete a statement, flip a condition, change a constant, reorder calls.

  Each mutant runs only the scenarios whose coverage reaches the mutated code, and stops at its first divergence. Mutants run in parallel workers.

  The bar is **≥ 90% of non-equivalent mutants detected**. Survivors are triaged as equivalent, needs-scenario (then fixed), or accepted gap (listed in the status file). Calling a survivor equivalent requires a fresh-context review, whose justification is recorded with the mutant; an unreviewed "equivalent" label would be the easiest way to pass the bar. A subsystem may be restructured only once its bar is met.
- **Re-measurement** after every phase that moves code (4, 6, 7, 8, 9), on the new locations.

### 4.7 What a green result means, and what it does not

A green gate means: *no divergence was detected in the observed quantities, for the scenarios and fuzz
seeds that ran, under the controlled environment.* It does **not** show:
- that code paths no scenario reached are unchanged (see the coverage ledger);
- that fields outside the observation schema are unchanged;
- anything about real frame pacing, device audio output and mix, real WebRTC through NAT, touch hardware, WebKit/iOS (unless a WebKit project runs), or low-end devices;
- whether the game still *feels* the same.

Changed-code coverage (4.8) makes the first limit checkable on every test-backed refactor. The rest remain
limits. A matching hash is only as strong as the observation model and the mutation score behind it. Status
reports quote both. The owner's playtests cover the blind spots, and they are scheduled at the milestones
where those blind spots are most exposed (section 6).

### 4.8 Test tiers

| Tier | Runs | Contents |
|---|---|---|
| `gate` (≤ 60 s) | Every checkpoint | Format, lint, types, Vitest units, ratchets, override and structure detectors, a differential against the parent over the scenarios tagged for the touched subsystems (resolved by `npm run where`), changed-code coverage for test-backed refactors, one co-op loopback room, UI core |
| `full` (≤ 15 min) | When a step is closed; at phase exits; before tags and releases | A differential against the step's starting commit over all scenarios and fuzz seeds, muted and sound-on, render-cadence and refresh-rate invariance, co-op 2-4 players, the full UI walk at 3 viewports, perf budgets, WebKit if installable |
| `mutation` | Before restructuring a subsystem; targeted mutation when a test-backed step is closed; at phase exits | Section 4.6 |

Tests use the step API, never wall-clock sleeps. Each scenario gets a fresh page and a per-worker port in the 271xx range.
Parent and baseline builds are built from their commits in temporary worktrees and cached by commit id.
When a checkpoint commits, its build and its observation traces are cached under its commit id and the harness
version. In linear work the parent is then already built and observed, so the gate runs only the candidate, plus the
parent for any scenario it has no traces for.

**Checks that match the evidence behind a refactor.** Every `refactor` checkpoint declares itself
proof-backed or test-backed, and the gate verifies the claim.

- **Proof-backed.** The tool's proof is attached: syntax-tree equality for formatting and the Phase 2 split, a byte comparison of `dist/` for the pipeline switch, or a scope-checked rewrite report for renames and binding-to-container rewrites (Phase 6). No scenario is needed. A proof-backed commit may contain nothing that the proof does not cover.
- **Test-backed.** Three checks:
  1. **Changed-code coverage, at every checkpoint.** Every function and branch the diff adds, edits or moves must be executed by the differential scenarios that ran. V8 coverage is mapped onto the diff through the build's source map. Moved code counts as changed code, so no origin matching is needed. Uncovered changed code fails the gate until either:
     - a scenario covers it, or
     - it is listed as a gap in `.agent/gaps.json` with a reason. A listed gap forces a model review.
  2. **Targeted mutation, when the step is closed.** The step's changed functions are mutated with the operators of 4.6. At least 90% of non-equivalent mutants must fail the step's scenarios.
  3. **A fresh-context model review, when the step is closed, for the high-risk classes:**
     - multi-layer control-flow folds;
     - the input router and the overlay registry;
     - boot order;
     - state containers not covered by a rewrite proof;
     - module conversion;
     - explicit players;
     - anything under co-op or networking.

     The reviewer gets the diff, the coverage report and the surviving mutants, and looks for behaviour the scenarios did not exercise.

### 4.9 Change kinds and blessing

| Kind | May touch | Must show |
|---|---|---|
| `harness` | tests, tools, `.agent/`, docs, config; the adapter only through `adapter:update` | No product diff. New goldens may be added; existing ones may not change. |
| `refactor` | product code only, including test-API accessor bodies when the same codemod rewrites them | Differential identical to the parent on every tier that ran. Goldens byte-identical. The attached proof (proof-backed) or the checks of 4.8 (test-backed). |
| `fix` | product code, plus new regression test files | A `bugs.json` id and a `BLESS-LOG.md` line. The change sits behind a temporary **switch**, on by default.<br>- **Switch off:** identical to the parent across the full corpus, which proves nothing else changed.<br>- **Switch on:** only scenarios tagged with the affected feature may diverge (**divergence scoping**).<br>- A new regression test, added in the same commit, fails on the parent and with the switch off, and passes with it on. The gate runs all three. Existing tests, goldens, the adapter and the gate stay untouched.<br>A following `refactor` commit removes the switch and must be identical to the switched-on build. |
| `change` | product code, plus new regression test files | The same as `fix`, plus a recorded owner decision (or the owner's request) in `docs/DECISIONS.md` |

If a change cannot be put behind a switch, its bless-log entry says why, and a fresh-context review is
required. A fix that changes difficulty or anything the player can see or hear needs an owner decision before it
lands. Every decision batch comes with recommended defaults.

### 4.10 Guardrails

- **One gate, three callers.** `tools/gate.ts` runs from `npm run checkpoint -- --kind … -m …`, from the Claude Code Stop hook, and from a git pre-commit hook. Codex and manual commits are therefore gated too.
- **Tree-diff rules** by kind (section 4.9). The gate also refuses:
  - a lower test count;
  - `.only`, `.skip` or `.fixme`;
  - retries;
  - mocks of the simulation in oracle tests;
  - a rising ratchet without a named reason;
  - a HEAD that did not move after "commit".
- **Protected paths.** Goldens, baselines, adapters, the gate, the guard, ratchets and `.claude/settings.json` change only through named scripts (`npm run bless`, `adapter:update`, `ratchet:lower`, `protect`), enforced by a PreToolUse guard whose rules are data.
- **Permissions.** Deny:
  - destructive git: `reset --hard`, `clean`, `checkout --`, `restore`, `stash drop` and `stash clear`, `tag -d`, force pushes, `gc --prune`;
  - production deploys.

  npm scripts are allowlisted explicitly.
- **Formatting.** A PostToolUse hook runs Prettier on every touched file, so formatting never fails the gate.

---

## 5. Migration phases

Phases complete on evidence, not on time. A phase may start only when its **entry evidence** exists, and
it ends only when every **exit criterion** holds. Work inside a phase is a list of steps in
`.agent/migration.json`. A step is one unit of work, such as a fold cluster, a room or a codemod. It may take
several checkpoints; each checkpoint belongs to one step and one kind. Known bugs are **preserved** during structural work and
fixed in separate `fix` commits (section 5.12). A phase cannot exit while a temporary mechanism scheduled for
removal in it remains (section 7).

### Phase 0: workflow safety and agent scaffolding (game untouched)

1. `tools/gate.ts`, `checkpoint`, and the guard and hooks of section 4.10. Each rule has a Vitest self-test against a scratch repository that proves it refuses what it should.
2. Keep `npm run undo` (it sets unsaved work aside, or reverts the last checkpoint) and add harness tests for it. Add `npm run where <fn>` (AST: definition, every override layer, callers).
3. `AGENTS.md` (canonical) and `CLAUDE.md` (`@AGENTS.md`). Delete the stale rules: "css load order is the cascade", "keep code in the IIFE", "dense single-line statements".
4. Seed `.agent/`:
   - `migration.json` from this plan;
   - `bugs.json` from v1 Appendix A and `docs/audit/findings-c21046d.json`. Leads from the Windows audit are re-verified on this code before entry, because the two extractions differ;
   - ratchet baselines;
   - `temporary.json`, the section 7 table with a detector for each mechanism.
5. `engines` (Node ≥ 22.18, for TypeScript type stripping), `npm run setup` (install, Playwright Chromium, `core.hooksPath`).
6. **Read-only deploy inventory**: how production builds and deploys; which production files the repository lacks (`privacy.html`, `/cloud-client.js`, and whether production's `cloud-config.json` differs). Record it in `docs/DEPLOY.md`. Add a preview-release script whose smoke test requests the hosted-only URLs.
   Checked on 2026-09-23 (header): production builds another repository, which ships `privacy.html` and writes `/cloud-config.json` and `/cloud-client.js` at build time from Vercel's public Supabase values. A release from this repository would need the same: the byte comparison of Phase 2 covers the files this repository holds, and the build adds the production files unchanged.
7. One owner approval covers: installing the guardrails; an optional cross-vendor reviewer (this sends diffs to OpenAI); an optional unattended driver that runs refactor steps between owner requests.

**Exit:**
- Every guardrail self-test passes.
- A planted `test.only`, a dropped test, a protected-path edit and a stray untracked file are each refused.
- The existing tests pass through the new gate.
- Product files are byte-identical to `c21046d`, apart from the two fixes that land before Phase 1 (5.12).

### Phase 1: characterize the legacy game (B0; game untouched)

1. Tag B0.
2. Build the harness of 4.3. The test API is spliced in at `/*TEST_HOOK*/` through Playwright routing, so no shipped byte changes. It looks functions up **at call time**, because the override layers still exist.
3. Write the test API's raw accessors (spliced into the baseline), the adapter, and observation schema v1 (4.2).
4. Build the scenario corpus (4.4, sources 1-5), with room entry through normal-play flows or labelled dev-mode.
5. Build the differential runner. Self-tests: B0 against B0 is identical; B0 against a deliberately mutated B0 reports the first divergence with a field-level diff.
6. **Qualify determinism**:
   - repeat every scenario 3× across workers;
   - a different seed must diverge;
   - measure and record the known environment dependencies (render cadence, sound on/off, audio sample rate).

   These measurements are the entry evidence for Phase 3.
7. Coverage ledger v0 over the legacy functions.

**Exit:**
- Every feature in the inventory has a scenario, or a listed reason.
- Repeatability is 100% under pinned conditions, muted and with sound on (virtual audio, 4.3).
- The differential self-tests pass.
- The ledger is committed.
- Product files are byte-identical.

### Phase 2: physical split and the build pipeline (refactor, zero behaviour change)

1. Re-key every line reference in `.agent/` and `docs/audit/` to function names. Line numbers are historical from here on.
2. Run Prettier on `game.js`, `index.html` and `css/`. Prove the syntax tree is unchanged (positions stripped), and that CSSOM and DOM parse identically.
3. Split `game.js` into contiguous fragments `src/legacy/NNN-name.js` of ≤ 1,000 lines. Delete `js/game.js`; a guard rule blocks recreating it.
4. **Vite becomes the dev server and the build.**
   - A small Vite plugin joins the fragments into the original IIFE and emits it **verbatim** as the classic `game.js`, with a source map: no transform, no minification.
   - `index.html`, `css/` and `assets/` are emitted verbatim too, so `dist/` holds exactly the joined script plus unchanged static files.
   - Tests and the differential run against `dist/` from here on, and `serve.mjs` is retired.
5. **Switch the production pipeline to the Vite build** (waits for the owner's decision on the repository; see the header).
   - Deploy configuration lives in the repository (for example `vercel.json`) if production deploys from it; otherwise the release script deploys `dist/`.
   - A preview is published and must pass the release smoke test, including the hosted-only URLs in `docs/DEPLOY.md`. The owner then promotes it.

**Exit:**
- The joined syntax tree is identical to the parent commit's `game.js`. That is B0 unless fixes landed after Phase 1.
- `dist/` matches byte for byte: the joined script plus the unchanged static files.
- The differential against the parent is identical across the corpus.
- Every fragment is ≤ 1,000 lines.
- No line exceeds 200 characters except string and template literals.
- The Vite-built preview passes the release smoke test. Production is promoted on the owner's word.

### Phase 3: determinism hardening and the exact oracle (B1)

1. Move the test API into the product as an inert fragment, active only with `?bmbp-test`, keeping the accessor names the adapter reads (4.2). A differential without the flag must be identical, and the adapter must read identical values from the spliced and the in-product API.
2. Add a non-dev `startRoom(id, opts)` to the test API. Validate it: a room entered by playing through must match `startRoom` with the carried state, apart from a listed set of artificially filled fields.
3. `refactor`: **one per-step input source.** Every simulation read of player input goes through it: `inputVector` and the actions that key, pointer and pad handlers trigger.
   - The live source is today's code, unchanged. Handler actions still run when the event arrives; the source stamps each with the step it precedes.
   - The replay source returns recorded input frames, and runs stamped actions before their step.
   - Why: several fixed steps can run inside one rendered frame, and input changes only between frames. A 30 Hz run cannot place an input change between two steps that a 60 Hz run separates, so cadence invariance and replays need input indexed by step.
   - Physical input keeps its own end-to-end tests (4.3, 4.4).
4. `refactor`: route all 161 random sites through `simRng`/`fxRng`/`audioRng` wrappers that still call `Math.random` in the original order. A test-mode trap throws on any direct call.
5. `change` (blessed): independent seeded streams. In normal play, `sim` is seeded per run from entropy. Verify:
   - constant-RNG lockstep against the previous commit is identical;
   - banded statistics against B0 stay within bands;
   - **render-cadence invariance**: the simulation hash is identical at 30, 60 and 144 Hz frame rates, and with rendering switched off through the test API. The input changes during the run (presses, releases and actions), fed through the replay source;
   - the result does not depend on the audio sample rate.
6. `change` commits, one per timing source, each divergence-scoped:
   - render-clock caches → step counter;
   - `document.hidden` → an input event;
   - the perk `setInterval` → a simulation timer;
   - announcer acceptance → a simulation-side decision;
   - `performance.now` in simulation paths → the step clock.
7. **Flight recorder** (`change`): records the seed, the settings the simulation reads (effects, touch aim assist, sound), the per-step input frames and stamped actions of step 3, and periodic snapshots. It records simulation input, not raw events: the camera turns raw keys and touches into world directions, so a raw-event recording from a phone would not replay at another viewport. A test replays one recording at two viewports. Export is F10 or a pause-menu button, shown when the page is opened with `?playtest` (the owner's playtest links include it), so every build ships the same code. `npm run replay:import` turns a recording into a failing test.
8. Measure oracle strength (4.6) for every subsystem, and write the result into the status file.
9. Tag B1.

**Exit:**
- Replays are identical muted and with sound on, at 30, 60 and 144 Hz frame rates with changing input, and with rendering switched off.
- A different seed diverges.
- Flight recordings replay to identical hashes.
- The trap stays silent across the corpus.
- The gate is within budget.
- The oracle-strength table is complete.

**Owner playtest:** "same or different?" against B0. The random streams changed, so the owner checks feel.

### Phase 4: explicit control flow (refactor)

Entry evidence: the mutation bar (4.6) is met for the override layers, method patches and capture handlers.

Fold in inventory order, with bugs preserved:
1. Dead layers and dead `coopBase` entries.
2. Single co-op layers become a named `*Local` function plus one gated owner. The deliberate bypasses call the `*Local` names.
3. The `audio` method patches become explicit calls.
4. Room and presentation layers. The Tilt cluster is folded in one commit, and the Tilt Engine AI becomes a declared function. The Gauntlet class-choice layers are folded in one commit.
5. The multi-layer chains. `update` becomes named steps in its current effective order; then `updateHUD`, `endRun`, `devStart`, `setOverlay`, `openMap`, `render`, `startBoss`.
6. `BOOT_STEPS`. Every top-level side effect, setup call and by-value listener registration becomes an explicit ordered step.
7. One **input router** with an ordered handler table for keyboard, pointer and gamepad. Unreachable handlers are deleted.
8. One **overlay registry** that owns `setOverlay`. It keeps today's effects, including the double `menuSync`, until that bug's `fix` commit.

**Exit:**
- The AST override detector reports 0.
- `stopImmediatePropagation` outside the router is 0.
- There is 1 keydown listener.
- A structure test shows every fragment except boot holds only declarations with side-effect-free initializers.
- The differential against the parent is identical on every commit.
- The (mode × key) handler matrix equals B1's.
- The mutation bar still holds on the folded code.

**Owner playtest:** pause, help, map, the Gauntlet class pick, the Tilt boss, and two-tab co-op.

### Phase 5: single sources of truth, and CSS out of JS

Two lanes.

**Truth lane:**
1. **Tuning.** First, `fix`/`change` commits resolve every disagreement between call-site defaults and dev-schema defaults. Then a `refactor` codemod turns `dv('k', v)` into `dv('k')` against `tuning/registry`. The dev panel is generated from the registry.
2. **State.** `makeState()` declares every run field; ad-hoc fields start `undefined`, so `??` fallbacks behave the same. `setMode`/`setPhase` become the only writers, `clearArena()` replaces the copy-pasted clears, and `runKind()` replaces the official-run flags.
3. **Persistence.** The storage module and fixtures (3.10) are built; old saves keep loading.
4. **Text and content.** Text moves into tables, and boot-time text overwrites move into their sources. The glossary is seeded.
5. **Co-op validator caps** are imported from the producers' constants, with a unit test that every cap is at least its producer's limit.

**CSS lane:**
- Move the 12 runtime blocks verbatim into CSS files, at their effective cascade position. Interpolations become custom properties or relative URLs.
- Delete the injectors.

**Exit:**
- Literal `dv` defaults: 0.
- `mode`/`phase` writes outside their setters: 0.
- Storage access outside the persistence module: 0.
- `createElement('style')`: 0.
- The computed-style differential is identical at every captured UI state and viewport.

### Phase 6: state containers (refactor; the prerequisite for modules)

1. Rename `W`/`H` to `ARENA_W`/`ARENA_H`.
2. An agent writes a classification manifest (`world`, `pres`, `settings`, `net`, `dev`) for every top-level mutable binding. A codemod applies it: for example, `enemyBullets=[]` becomes `world.enemyBullets=[]`. The same codemod rewrites the test API's accessor bodies; accessor names and the adapter do not change (4.2).
3. `p` becomes a temporary context field, `world.cur`. The swap semantics are unchanged.
4. The client applies snapshots through an explicit field list instead of `{...msg.world}`. The wire bytes are unchanged.

Steps 1-3 are proof-backed (4.8). The codemod's report shows three things: every reference to each moved binding, and nothing else, was rewritten; nothing shadows the container; and no load-time code reads a moved binding before its declaration runs. Step 4 is test-backed.
`world.cur` exists because an ES module cannot reassign an imported binding. The refactor now in production took the same intermediate step (`world.p`) before it threaded players.

**Exit:**
- Top-level `let` bindings reassigned after declaration: 0.
- The differential is identical, solo and for 2-4-player co-op.
- The wire golden is identical.

### Phase 7: ES modules and TypeScript

1. A deterministic splitter turns fragments into ES modules. Imports and exports come from scope analysis, following an agent-written module manifest that targets the 3.2 layout.
   The splitter also lists what each module's top-level code reads while the page loads, including through the functions it calls. Only data modules that import nothing may be read at load time; any other load-time read becomes a boot step or moves inside a function. The gate runs this check. A module cycle is harmless until one module reads another's binding before it is initialized, and that read crashes the boot.
2. `BOOT_STEPS` becomes `main.ts`.
3. The build switches from the verbatim legacy script to the module graph. CSS and static assets stay verbatim until Phase 10. Every test tier keeps running against `dist/`, served by `vite preview`.
4. The test API becomes `src/testing/hook.ts`, dynamically imported only with `?bmbp-test`. The splitter converts it like any other fragment. Accessor names stay, so the adapter does not change.
5. TypeScript:
   - start with `allowJs`;
   - new files are strict `.ts` from now on;
   - existing modules convert directory by directory, with a ratchet on JS files and on `any` / `@ts-expect-error`.
6. dependency-cruiser layer rules. Cycles are allowed only from a tracked list that may only shrink.
7. **Release** (waits for the owner's decision on the repository; see the header). A preview of the module build must pass the release smoke test. The owner then playtests it and promotes it.

**Exit:**
- The differential against the parent is identical on `dist/`.
- Performance budgets hold.
- The joining plugin and `src/legacy/` are deleted.
- Production serves the module build, and the owner has accepted it.

### Phase 8: explicit players, the co-op schema, and simulation events

1. A `Player` type holds each player's personal fields, including the 7 `state` fields the swap copies today. Simulation functions take `pl: Player`.
2. Ratchet the swap call sites to 0, then delete `coopWith`, `coopSwitch` and `world.cur`. Draw code reads its unit argument. The test API moves from the current-player accessor to `raw.players` through the four-commit sequence of 4.2.
3. `HOST_OWNED` plus room `netFields` generate the encoder and validator, which reproduce today's wire bytes **exactly** (the wire golden). Any protocol change is a separate `change` commit that bumps the protocol version.
4. The simulation emits events instead of touching the DOM or audio (3.5). A lint rule forbids DOM, audio and time APIs in `sim/`.
5. The simulation replay corpus runs headless, through `net/loopback.ts` for co-op: in a Web Worker in the pinned Chromium, which has no DOM, so the replays run on the same engine as the browser tier. Exact hashes are compared only within one engine, because Node and Chromium return different `sin`, `cos`, `atan2`, `exp` and `pow` results (section 2). Vitest in Node keeps the simulation unit tests and Node-to-Node comparisons.

**Exit:**
- The swap sites and the global player pointer are gone.
- Headless replays produce hashes identical to browser replays for the same scenarios.
- 2-4-player loopback is identical to the parent.
- The wire golden is unchanged.
- `sim/` has no DOM or audio imports.

**Owner playtest:** two-device co-op against the last promoted build.

### Phase 9: room plug-ins

1. Add `rooms/contract.ts`, `registry.ts`, the named hook points in `step.ts` and in render/UI, and `activeRoom()` as the only current-room source.
2. One room at a time, move its simulation, render, networking, dev, data, tuning, CSS and tests into `rooms/<id>/`. Each room is its own step series.
3. The shared room kit replaces the duplicated systems. Each deduplication is proven by the differential.
4. The probe room is added through the registry only.

**Exit:**
- Room predicates outside `rooms/` and the registry: 0.
- The probe-room test passes with no change outside `rooms/probe/` and the registry line.
- Every room has its own tests.
- The differential is identical.
- Strict TypeScript is clean across `rooms/`.

**Owner playtest:** per batch of rooms.

### Phase 10: UI and CSS architecture

1. Before removing anything, extend computed-style capture to every element with an id or class, in every overlay and HUD state, at the three viewports.
2. Declare the `@layer` order and co-locate CSS with its features. Drop the always-on prefix classes (`body.menu-ui`, `.host-show`, `body.arcade-ui`).
3. Ratchet `!important` down to the allowlist.
4. The overlay registry builds screens from `<template>`. Use native `<dialog>` where the contract tests pass. Use literal ids and one `[hidden]` mechanism.
5. Delete dead UI and legacy HUD markup, removing the `updateHUD` writes to it first.

A visual change is allowed only as a `change` listed in `migration.json` before the work starts, and approved on a decision sheet.

**Exit:**
- The computed-style differential is identical except for the listed changes.
- JS-built ids: 0.
- The overlay contract tests pass.
- `!important` is within the allowlist.

**Owner playtest:** phone and desktop.

### Phase 11: completion

1. Remove every temporary mechanism in section 7. Their detectors must find nothing.
2. Ratchets at 0 become lint errors.
3. Final evidence:
   - the verification chain (4.5) is complete for every commit since B1, and the bless log lists every intended difference from B1;
   - constant-RNG lockstep and banded statistics against B0, with every intentional change listed;
   - a complete mutation run;
   - a closed coverage ledger.
4. Retire the baseline builds from the gate, keeping their tags. Regenerate the docs, write the nested `AGENTS.md` files, and archive the migration state.
5. Final owner acceptance playtest and promotion.

**Exit:** the definition of done (section 8).

### 5.12 Bug-fix track (interleaved)

- **Before Phase 1:** the security and data-loss fixes. They need nothing the oracle provides, and they should not wait for it:
  - co-op host-to-guest HTML injection (validate `round` and `pid`; `textContent`). A host can run script in a guest's page, and on the hosted game that page also holds the guest's sign-in session;
  - the room-editor library loss: one unreadable saved room leaves the library empty in memory, and the next save overwrites every stored room.

  Each lands behind a switch, with a hostile-input test that fails with the switch off and passes with it on (4.9), and a fresh-context review. The corpus does not exist yet, so the existing smoke tests and a two-tab co-op check stand in for divergence scoping. B0 is tagged after these fixes.
  The same injection path is live in production today (`src/render/hud.js:243` in the other repository). Fixing it there is outside this repository and needs the owner's go-ahead.
- **After Phase 3:** local gameplay fixes. Examples: the Paint secret, stray bullets in theme rooms, the gamepad Select map shortcut.
- **Right after the fold that frees them:** fold-dependent fixes. Examples:
  - the double `menuSync`;
  - co-op continue resets;
  - `audio.stopVoice` broadcast to guests;
  - the missing `enemyShot` sound.
- **Behind owner decisions:** fixes that change difficulty or anything visible. Batched, with recommended defaults.

### 5.13 Working rules for agents

- Each checkpoint belongs to one step and one kind, and kinds never mix. Close a step only when the full tier (and, for test-backed steps, the targeted mutation and any required review) is green. Paste the summaries as evidence.
- Until B1 exists there is one writer. From Phase 4 there are at most 3 parallel lanes plus an integrator. Lanes own work **by function name** before modules and by directory after. The integrator owns the shared core, the cross-lane chains and every codemod.
- Worktrees each have their own port.
- Effort: medium for mechanical moves; high or xhigh for the oracle, co-op, state ownership and multi-layer folds.
- Owner requests come first. They land as `change` commits in the current structure. If one touches a subsystem that is mid-step, that step is finished or reverted first.

---

## 6. Owner milestones

| After | The owner is asked to |
|---|---|
| Before anything | Decide which repository continues (see Production in the header) |
| Phase 0 | Give the one approval (section 5, Phase 0 step 7). The security and data-loss fixes land before Phase 1; they change nothing a player sees in normal play. |
| Phase 1 | Nothing. |
| Phase 2 | Playtest the first Vite-built preview ("same or different?" against production), then promote it |
| Phase 3 | Playtest "same or different?" against B0; the random streams changed. Start using F10 when something looks wrong. |
| Phase 4 | Playtest menus, pause and map, the Gauntlet class pick, the Tilt boss, two-tab co-op |
| Local fixes | Answer the gameplay-fix decision sheet (recommended defaults), then playtest the listed fixes |
| Phase 7 | Playtest the module build on a preview, then promote it |
| Phase 8 | Two-device co-op playtest |
| Phase 9 | A short playtest per batch of rooms |
| Phase 10 | Answer the visual decision sheet; phone and desktop playtest |
| Phase 11 | Acceptance playtest, then promotion |

Progress appears in `docs/REFACTOR-STATUS.md` in plain language, for example: "Hidden function swaps: 58 → 12.
Rooms converted: 4 of 13. Bugs fixed: 9. Speed: unchanged. What the tests cannot see yet: …"

---

## 7. Temporary mechanisms and their removal

Each mechanism is registered in `.agent/temporary.json` with a detector. The gate warns when one outlives
its removal phase. That phase cannot exit, and completion requires all detectors to find nothing.

| Mechanism | Introduced | Why | Removed in | Removal proof |
|---|---|---|---|---|
| Test API spliced into baseline builds at test time | 1 | Observe B0/B1 without changing them | 11 | Baselines retired from the gate |
| Seeded `Math.random` init script | 1 | Pin the legacy stream | 3 | Stream split done; the trap is silent |
| Order-preserving RNG wrappers calling `Math.random` | 3 (step 4) | A refactor-safe first step | 3 (step 5) | `Math.random` in product code: 0 |
| Dev-mode scenario labels | 1 | Some rooms are reachable only through the dev panel | 3 | Covered by `startRoom`; labels removed or kept only for dev-panel tests |
| `src/legacy/` fragments and the joining Vite plugin | 2 | Agent-sized files with an identical syntax tree | 7 | Directory and plugin deleted |
| Change switches | Any `fix`/`change` | Verify a behaviour change in isolation (4.9) | The same step | No switch remains (detector) |
| Adapter fallback paths | 6-8 | Carry the adapter across a layout change (4.2) | The same step (commit 4 of the sequence) | `adapter:update` reports no fallback paths |
| `*Local` function names from the co-op folds | 4 | Give each bypass a name | 8 | Merged into player-explicit functions |
| `world.cur` context pointer | 6 | Keep swap semantics through the module move | 8 | The field is removed |
| `allowJs`, remaining `.js` sources, `any` and `@ts-expect-error` | 7 | Incremental typing | 9-11 | JS files 0; the ratchets are lint errors |
| Tracked module cycles | 7 | The module split precedes the room plug-ins | 9 | dependency-cruiser reports 0 cycles |
| Legacy prefix classes and runtime-era CSS ordering | 5 | Verbatim extraction | 10 | Layer order declared; prefixes 0 |
| Ratchet allowlists | 0 | Shrink legacy counts safely | 11 | All at 0 and enforced by lint |
| `.agent/migration.json` and refactor status | 0 | Multi-session state | 11 | Archived to `docs/history/` |

These are **not** temporary: the test API, the virtual audio backend, the per-step input source, the loopback
transport and its fault schedules, the flight recorder, storage migrations, the gate and guardrails, and the
differential runner. The differential runner stays for
future refactors, comparing against any tagged build.

---

## 8. Definition of done

The refactor is complete when all of the following hold, each shown by a check in `npm run check:full` or
a committed report.

1. **Stack.**
   - All product source is strict TypeScript ES modules.
   - `vite build` is the only way to produce the shipped artifact, and production serves it.
   - Vitest and Playwright run every tier.
2. **Control flow.**
   - 0 function reassignments or method patches (lint).
   - 1 input router.
   - 1 overlay registry.
   - 1 ordered boot list.
   - 1 ordered simulation step list.
3. **State.**
   - Every field has a declared owner.
   - There is no global current-player pointer.
   - `mode` and `phase` have single writers.
   - `sim/` imports no DOM, audio or time APIs, and the replay corpus runs headless (a Web Worker in the pinned Chromium) with hashes identical to browser runs.
4. **Co-op.**
   - Replication is declared.
   - The codec and validator are generated.
   - The protocol version is derived.
   - 2-4-player loopback tests pass.
   - The wire format either equals the last promoted build or was changed by a logged `change`.
5. **Rooms.**
   - Every room is a plug-in in its own directory.
   - There is one current-room source.
   - Room predicates outside `rooms/` are 0.
   - The probe room proves a room can be added without core edits.
6. **Determinism.**
   - Three seeded streams.
   - Replays are identical muted and with sound on, across render cadences and refresh rates.
   - Flight recordings replay.
7. **Single sources.**
   - One tuning registry, and the dev panel is generated from it.
   - Content and text live in validated tables.
   - The glossary covers every on-screen term.
8. **UI and CSS.**
   - A declared `@layer` order.
   - `!important` within the allowlist.
   - 0 runtime `<style>` elements.
   - 0 JS-built ids.
   - The overlay contract tests pass at three viewports.
9. **Verification.**
   - The gate meets its budget.
   - The coverage ledger is closed: every function is covered, or deleted as dead.
   - Mutation detection is ≥ 90% of non-equivalent mutants in every subsystem.
   - The verification chain (4.5) is complete: every checkpoint since B1 matched its parent, every closed step matched its starting commit, and every `fix`/`change` passed its switch checks.
   - Every `refactor` commit since B1 carries its proof or its changed-code coverage record, and every entry in `.agent/gaps.json` is either covered by a scenario or accepted after review.
   - Every historical save fixture loads.
10. **Limits.** Every file is within 3.11 or on its data allowlist. The performance budgets hold.
11. **Temporary mechanisms.** `.agent/temporary.json` is empty, and its detectors find nothing.
12. **Agents.**
    - `AGENTS.md` (≤ 100 lines) and the nested per-directory files are current.
    - The generated docs pass their drift checks.
    - `npm run where` resolves every symbol.
13. **Owner.** An acceptance playtest has been done and the owner has promoted the build.

---

## 9. Explicitly not doing

- No gameplay rewrite, no rebuild, no game engine, no UI framework, no ECS, no event bus inside the simulation step.
- No re-extraction of the HTML, no re-drawing of the graphics, no re-compression of the audio.
- No migration step before the oracle it depends on exists. Commit kinds are never mixed.
- No tolerances or rounding in refactor comparisons. No stored cross-machine pixel goldens as a refactor oracle. No LLM visual judgement as an oracle.
- No `import.meta.glob` or reflection-based registries. No string-built ids.
- No weakening of the dev panel. Its tuning moves into the registry, and its tools remain.
- No generic plug-in points for hypothetical features. The room contract gets a hook only when an existing room needs it.
- No effort, time or cost estimates. Phases are gated by evidence.

---

## Revision log

| Date | Change |
|---|---|
| 2026-09-22 | v2: one plan built from the UNIX and Windows plans (sections 1-9). |
| 2026-09-22 | Refactors classed by evidence (proof-backed or test-backed). The adapter never changes in a refactor commit. A step is a unit of work that may span several checkpoints. |
| 2026-09-22 | Final review. One fake clock drives all time. Input arrives through the channels a player uses. Canvas and Web Audio call traces. A verification chain instead of a cumulative diff against B1. Fixes and changes land behind switches. The Vite pipeline arrives in Phase 2, so every phase can ship. A size budget instead of a ratchet. Overdue temporary mechanisms block their phase. Equivalent-mutant claims are reviewed. |
| 2026-09-23 | External feedback checked claim by claim, with browser experiments on B0 and a read-only look at production (disposition at the end of `refactor-feedback.md`). Production facts added to the header; the release steps wait for the owner. Audio runs on a virtual backend in the harness, so sound-on runs are exact from Phase 1. The harness re-bases the page clock, and pins `crypto` and the effects setting. Phase 3 adds one per-step input source; cadence tests use changing input, and the recorder stores simulation input. Headless replays run in the browser's engine, because Node's math differs. `COOP_BUILD` is kept as the gameplay-compatibility check. Fault schedules for co-op loopback. A `fix` or `change` carries its own new regression test. Moved code counts as changed code. Mutants run only covering scenarios. The gate caches each commit's traces. Phase 6 rewrites are proof-backed. Phase 7 checks load-time reads. The security and data-loss fixes move before Phase 1. |
