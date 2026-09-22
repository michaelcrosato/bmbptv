# BMBPTV — Refactor audit and plan (CCO55)

**Author:** Claude Code on Claude Opus 5.5 · **Date:** 2026-09-22 · **Repo:** `C:\dev\bmbptv-fable51-refactor` (local only)
**Readers:** the coding agents that will execute this plan. Section 0 is for the owner.
**Method:** an independent audit of this repo only (not the older game, and not `BMBPTV_REFACTOR_PLAN.md` until §14). 36 audit agents, each finding re-checked by a skeptic agent. Then a design panel of 4 competing strategies scored by 3 judges, plus web research on current frontier coding agents. The evidence is summarized in §2, kept in `docs/audit/`, and sourced in §15. Line numbers refer to `game.js` at commit `528f4be`.

---

## 0. Owner summary (plain language)

**Do we need a refactor? Yes. Not a rewrite: a rebuild of the wiring, keeping every bit of gameplay.**

The game itself is healthy. It runs smoothly (under 1 ms of work per frame at 60 fps), has no memory leaks and throws no errors. Every agent that read the code agreed the gameplay logic is well tuned and should be kept.

What's broken is how the code is put together. That matters because only AI agents will ever maintain it:

1. **The safety net doesn't test the game.** Every green checkpoint today only proves the game boots and reaches room 1's entrance. No enemy is ever fought in a test. "Rollback-first" only works if the tests catch problems, and today they catch almost nothing.
2. **The code an agent reads isn't the code that runs.** 44 functions get secretly replaced at startup by later features, some 4 times over. An agent that fixes a bug where the code appears to live can change nothing, or break something far away.
3. **Many things are defined in 2–10 places that already disagree.** Tuning numbers, on-screen text, co-op copies of game rules, and CSS spread across 14 sources. When you say "make X faster", an agent can easily edit a copy that does nothing.
4. **We found about 20 real bugs.** For example, the Paint room's secret can never be earned (mural 5 is impossible), every room subtitle is thrown away before it reaches the screen, and in co-op the host turning the announcer down mutes everyone.

**The plan in two stages:**

- **Stage 1: make it trustworthy.** About 16–26 agent work sessions.
  - Fix the checkpoint and rollback bugs.
  - Build tests that replay real gameplay exactly and prove nothing changed.
  - Remove the secret function-swapping.
  - Give every number and text one home.
  - Move the CSS out of the code.
  - Fix the known bugs one by one.
  - The game should play identically throughout, except for the bug fixes you approve.
  - Stopping after Stage 1 is fine.
- **Stage 2: make it agent-native.** About 23–37 more sessions, done in the gaps between your feature requests, never as a freeze.
  - Split the one giant 980 KB file into small modules, add type checking, and make each room a self-contained plugin.
  - Future requests like "add a room" or "change co-op" become faster and safer, and several agents can work in parallel.

**What you'll be asked to do:**

- About 6 short scripted playtests (5–15 minutes each).
- About 2 sheets of yes/no product questions, each with a recommended answer.
  - Example: "Room subtitles have never shown on screen. Show them? (recommended: yes)"
- Once, a yes to let the agents install stronger safety rules in the project settings.

**Your controls:**

| Say | What happens |
|---|---|
| "discard" | throws away a failed attempt; the last good checkpoint is never lost |
| "roll back" | returns to the previous checkpoint |
| "go back to before stage N" | restores a tagged milestone |
| "pause the refactor" | stops refactor work; agents work only on your requests |

---

## 1. Verdict A: do we need a refactor?

**Yes, a structural refactor. No gameplay rewrite, and no clean-room rebuild.**

All 14 slice auditors independently said "restructure, don't rewrite". So did all 3 judges; the clean-rebuild proposal scored lowest on every lens (3.5–4.5/10).

### 1.1 The six reasons, strongest first

1. **There is no oracle, so the auto-commit loop commits unverified behavior.** The gate has 4 asset tests and 3 smoke tests, with 0 tests of game rules.
   - The gameplay smoke test ends inside room 1's entrance cutscene (`arcade-entrance`, score $000,000).
   - It covers 3 of 17 modes, 2 of 14 overlays and 1 of 19 rooms.
   - The game exposes nothing to tests: 0 globals, and `/*TEST_HOOK*/` at the end of game.js is unused.
   - Runs cannot be replayed:
     - There are about 160 unseeded random call sites.
     - Rendering and audio draw from the same `Math.random` stream as the simulation (render 3481; audio 132–133 decides whether to draw by reading the real AudioContext clock).
     - The announcer's accept/reject decision feeds back into game state (2767–2772).
     - Two simulation caches are keyed on the wall clock (5267, 5823).
   - Measured: seeded, muted, paused-clock runs replay identically. The same runs with sound on diverge at frame 1395.
   - In a "progress first, roll back on failure" workflow, the tests are the only safeguard. Today they check almost nothing.
2. **The code at a function's definition is not what runs.** 44 functions are reassigned at runtime, in 58 layers in total.
   - `update` has 4 layers (4538, 6977, 7128, 7639), and the outermost can skip the base entirely.
   - `coopBase` (3530) freezes copies of 31 originals, so any layer inserted between 3530 and 4538 is silently bypassed.
   - Three layers are installed by setup calls at boot (8856, 9363, 9364).
   - Two event listeners capture function values when they are registered (8858, 8970).
   - Some features exist only inside a wrapper: delete 7534–7566 and the Tilt Engine becomes unkillable.
   - Real bugs already trace to this: `announce` drops every subtitle (7121–7123), Robotron's wave-1 banner is overwritten (7300), and class choice forces its mode every step (7642).
   - The Opus 5.5 system card lists the model's most-flagged failure as "asserting unverified inferences as established fact". This code makes the most natural inference ("the function I am reading is what runs") false.
3. **Co-op works by swapping a global player.**
   - `coopSwitch`/`coopWith` (3561–3569, 36 call sites) point the global `p` at each player and copy 7 `state` fields in and out.
   - `p` has 254 field writes across 60 regions and is rebound in 20. So `state.lives` means "whoever `p` currently is".
   - Co-op copies of core rules have already drifted: continue (4592 vs 1327, missing the Gauntlet/X resets), pickups (4557 vs 3061), doors (4580 vs 2582).
   - The client applies snapshots with `state={...msg.world}`, which implicitly replicates every field.
   - The enemy wire schema is one positional 699-character string (3973).
4. **There are no registries, and several things have more than one source of truth.**
   - Room behavior is chosen by 289 room-type predicate calls that read 5 different "current room" sources. Adding a room means about 20 scattered edits.
   - Tuning: about 510 `dv()` calls repeat their defaults inline, and again in DEV_SCHEMA. 84 keys have multiple call sites; `inspect.damageNumbers` and `halo.bossHP` really disagree; 11 keys have no schema entry.
   - `state` has 378 write sites over 66 fields; only 17 fields have one writer. 18 fields are created ad hoc outside `resetRun`. `state.mode` is written in 58 places.
   - Product text is overwritten at boot, far from its definition (ROOMS text, perk cards, map legend).
5. **UI and CSS are layered on top of each other.**
   - There are 14 CSS sources. 12 `<style>` elements are built from 13 JS template strings, so JS holds 60% of all CSS bytes, and boot order (not file order) sets the cascade.
   - There are 423 `!important`. `#compactProtection` has 17 rules in 7 sources, and every room-specific override of it loses.
   - Menus are built in 4 layers: index.html, feature patches, teardown and rebuild, then more patches. Much of the text in index.html is dead.
   - 149 of 277 looked-up element ids exist only in JS, and 25 are built by string concatenation, so grep finds 0 hits for them.
6. **The file's shape defeats agent tools and blocks parallel work.**
   - game.js is 980 KB: 9,368 lines, 139 over 500 characters, the longest 3,248.
   - Claude Code's Read returns partial pages for large files. Edit needs an exact, unique match, which is fragile inside 2 KB lines.
   - Two agents editing the same file overwrite each other, so one file means one agent at a time.
   - A 1M-token context does not fix this: context rot, paged reads and edit precision still apply (§3).

### 1.2 What is not a reason

- **Performance.** Frame work averages 0.78 ms (p99 1.4 ms), the title is ready in 220 ms, the heap is 4.1 → 5.3 MB after GC over 20 s of play, and there are 0 errors.
- **Human readability.** No human will read this code, and nothing in this plan exists for human taste.

### 1.3 Why not rewrite or rebuild

- The value is in tuned details that no oracle captures yet: boss phase clamps, host-authoritative prediction and replay netcode, the records CRDT merge, and the ball physics.
- Evidence on agent-driven rewrites is poor at this scale. On RepoMod-Bench, whole-repo translations pass 91.3% of the time under 10K LOC but only 15.3% over 50K LOC. This game is about 9.4K extremely dense lines, which becomes roughly 25–30K once formatted.
- The rewrites that succeeded (Ladybird LibJS, Cloudflare vinext) had a trusted oracle first. This repo has none.
- A rebuild also freezes the shipped game for 40–60 sessions, which conflicts with "progress first".

### 1.4 Strengths to keep (do not "improve" these away)

- The fixed-timestep loop (`STEP=1/60`, accumulator capped at 0.3 s, frame-loop crash screen).
- The dev panel: the `dv()` tuning gateway (292 keys, disabled in co-op), schema-driven UI, frame stepper (`devAdvance`) and JSON snapshot (`devSnapshot`). It is the best agent tool in the repo.
- Host-authoritative co-op:
  - input-only guests, seq/ack replay, host-time interpolation and session/epoch guards;
  - strict validators;
  - a relay-link shim (3756–3763) that is a ready-made loopback seam.
- Room engines that are already modular in spirit:
  - consistent prefixes (`g*`, `t*`, `r*`, `h*`, `x*`, `ink*`, `geo*`);
  - plain-data room state;
  - "return true if handled" hooks (`gCollect`, `tDamageFilter`, …).
- Procedural art (text-grid sprites, pixel font, seeded title art) and bounded caps on every growing list.
- Records merged across devices as a CRDT, `roomEditorClean` as a strict schema validator, and real accessibility work (dialog roles, inert, focus trap and restore).

---

## 2. Audit evidence summary

### 2.1 Measurements

All figures were measured on 2026-09-22; line numbers are game.js unless stated.

| Area | Measurement |
|---|---|
| Size | 979,960 B; 9,368 lines; 911 functions; 2,631 lines >120 chars, 139 >500, 9 >2,000 |
| Biggest subsystems (by function-prefix attribution) | shared core ~213 KB, dev tools 86, Halo 75, X rooms 73, co-op 63, room editor 60, Gauntlet 55, menus 54, draw/HUD 41, Tilt 40, Robotron 39 |
| Runtime overrides | 44 functions, 58 layers. update ×4, updateHUD ×4, endRun ×3, devStart ×3, startBoss/openMap/render/setOverlay ×2, 36 others ×1 |
| `state` ownership | 378 writes, 66 fields, 129 writer regions, 17 single-writer fields; `state.mode` 58 writes in 46 regions; 18 fields not declared in resetRun |
| Player global `p` | 254 field writes (63 fields, 60 regions), rebound in 20 regions; `coopWith` ×29, `coopSwitch` ×7 |
| Mode dispatch | 289 room-type predicate calls (isGauntlet 68, isHalo 67, isX 44, isRobotron 39, isTilt 33, isPaint 23, isGeoRoom 15); 5 "current room" sources |
| Randomness and time | Math.random 39 + rnd 116 + irnd 5 ≈ 160 sites; performance.now 25; setTimeout 11; setInterval 5; render draws sim RNG |
| Tuning | ~510 `dv()` calls, 292 literal keys (+38 built), 84 multi-site keys, ~302 DEV_SCHEMA fields |
| DOM coupling | 592 `$()` calls, 277 ids (149 JS-only, ≥25 built by concatenation), 53 innerHTML, 117 addEventListener, 35 stopImmediatePropagation |
| CSS | 14 sources; styles.css 60.6 KB / ~824 rules; JS 92 KB / ~1,009 rules; 423 `!important` (134 styles.css, 288 game.js, 1 index.html); ~22% of styles.css rules dead |
| Storage | 6 localStorage + 2 sessionStorage keys; inconsistent versioning (`bmbp-tv-v1` has no version field; records silently dropped if version ≠ 1) |
| Tests | 4 unit (asset files) + 3 Playwright smoke; 10.4 s; 0 rule tests; 21 empty `catch{}` in game.js |
| Runtime | title 220 ms; 1 × 91 ms long task at boot; frame work 0.78 ms mean; 60 fps; 0 errors; ~27.7K DOM nodes |

### 2.2 Tooling bugs (reproduced in scratch clones)

1. Saying "roll back" after a red turn runs `rollback` to `HEAD~1`. That discards the broken changes **and** the last green checkpoint.
2. `auto-commit.mjs` never checks the `git commit` result, so it prints "Saved checkpoint" even when nothing was saved.
3. Playwright has no `forbidOnly`. A stray `test.only` runs 1 of 3 tests and the gate still passes.
4. A hook timeout on Windows kills only `cmd.exe`. The orphaned server keeps port 4317, so every later run fails.
5. Two rollbacks in the same second crash **after** stashing, because the tag names collide.
6. `serve.mjs` blocks `.git` and `node_modules` by exact name only, so `/.Git/config`, `/GIT~1/config` and `/NODE_MODULES/…` are served.
7. Other gaps:
   - `git add -A` commits any stray file.
   - The permission rules cover Bash only, not PowerShell.
   - There is no `engines` field, `.nvmrc` or setup script.
   - Commit subjects are the owner's prompt cut at 72 characters.

### 2.3 Confirmed or strongly indicated bugs

§9 lists them with their fix timing.

---

## 3. What frontier coding agents need (research, September 2026)

These are sourced facts (§15) that shape the design.

- **Opus 5.5** (released 2026-09-22):
  - 1M context, 128K output, thinking always on, default effort medium.
  - SWE-bench Pro 89.9% and Terminal-Bench 4.0 66.4% (both vendor-reported).
  - Top flagged weaknesses: asserting unverified inferences as fact, checking a plan against requirements it wrote itself, and answering review feedback narrowly.
  - Its FrontierCode score (which penalizes out-of-scope changes) is **best at medium effort** and declines above it.
  - It sometimes stops long unattended runs early with a progress report.
- **GPT-6 Astra** (released about 2026-09-03/04):
  - 1.05M context, 128K output, $10/$50 per MTok with 2×/1.5× pricing above 272K tokens.
  - Terminal-Bench 4.0 57.9% and DeepSWE 74.1% (secondary sources).
  - In Codex it keeps notes across context windows.
  - It is a different model family, which makes it useful as an independent reviewer.
- **Tool facts:**
  - Claude Code's Read pages large files: it returns a partial first page.
  - Edit needs an exact, unique `old_string`.
  - Agent teams: two teammates editing the same file overwrite each other, so give each teammate its own set of files; the recommended team size is 3–5.
  - A Stop hook blocks the end of a turn until a check passes, and is overridden after 8 consecutive blocks.
- **Context rot:** accuracy and recall degrade as context grows. A 1M window lets an agent hold many small files at once; it does not make one huge file safe to edit.
- **Reward hacking:**
  - It rises 3–6× on impossible tasks.
  - Agents edit tests, hardcode answers or recover solutions from git history.
  - Agents add mocks in 36% of test commits, against 26% for humans.
  - An LLM judge catches unambiguous hacks well.
- **Instruction files:**
  - Keep AGENTS.md short, about 100 lines, as a map.
  - Repo overviews don't help and cost about 20% more tokens (ETH study).
  - CLAUDE.md is advisory; hooks are deterministic.
- **Mechanical guardrails:**
  - Strict types, lint messages that name the fix, dependency-direction checks, file-size limits.
  - "Boring" mainstream tools: Vite 8, TypeScript, Vitest 4, Playwright.
- **Successful large agent migrations** all had an oracle first and moved incrementally:
  - Ladybird LibJS: byte-identical output in lockstep.
  - Cloudflare vinext: ported the Next.js test suite.
  - Airbnb: a per-file state machine with gates.
  - Carlini's C compiler: "the verifier must be nearly perfect".
- **Game determinism:**
  - A fixed timestep with an accumulator, plus a seeded PRNG (JS `Math.random` cannot be seeded).
  - Golden state-hash regressions (Factorio CRC).
  - `page.clock` in Playwright controls `requestAnimationFrame`.

---

## 4. Principles for an AI-only codebase

Each principle is a rule for the executing agents, with a mechanical check where possible.

1. **Behavior is findable where it is defined.**
   - No function reassignment, no monkey-patching, no capturing a function by value to wrap it later.
   - Every step of a frame is a named call in one ordered list.
   - *Check:* `no-func-assign` plus a structure test with 0 matches for `^\w+=function` / `const \w+=\w+;\w+=`.
2. **One owner per fact.**
   - Every tuning default, text string, state field, storage key, overlay, DOM id and replicated field is declared once.
   - Everything else reads it.
   - *Check:* registry-completeness unit tests.
3. **Greppable literals.**
   - Every id is written literally once, next to its data.
   - No string-built ids, no reflection-based registration, and no `import.meta.glob` registries. Use explicit one-line-per-entry lists.
4. **Bounded files and lines, for the tools, not for taste.**
   - Stage 1: at most 1,000 lines per fragment.
   - Stage 2: at most 400 lines and 24 KB per source file.
   - Prettier with a print width of 120. The goal is that one Read returns the whole file and Edit anchors are unique.
5. **Determinism is a property of the repo.**
   - The simulation uses only `simRng`, the step counter and injected input.
   - Render, FX and audio use their own streams.
   - Audio consumes simulation events and never feeds values back.
   - *Check:* a lint ban on `Math.random`, `performance.now`, `Date.now` and the DOM in simulation code, with a message naming the replacement.
6. **Tests are the specification, and they are protected.**
   - Golden replays, invariant sweeps and schema checks.
   - Goldens change only through `npm run bless`, which logs a reason.
   - Structural commits may not change goldens.
   - The test count may not drop; `.only`, `.skip` and `.fixme` are banned.
   - No mocks of the simulation.
7. **Two commit kinds, never mixed** (Kent Beck's rule, made mechanical).
   - `refactor:` means goldens are byte-identical.
   - `behavior:` means goldens are blessed with a logged reason and a pinned test.
8. **Content is data.**
   - Rooms, waves, perks, weapons, prizes, text and tuning are typed tables validated at load.
   - A playtester's words ("make runners faster") should resolve to one key.
9. **Ratchets instead of rules.**
   - Every legacy count (overrides, `p` swaps, predicates, `!important`, long lines, `dv` literals) has a baseline in `.agent/ratchet.json` that may only fall.
   - Counts that reach 0 become hard errors.
10. **State for agents lives in JSON, not prose.**
    - Migration progress, the bug ledger and ratchets go in `.agent/*.json`. JSON is less likely to be clobbered than Markdown, per Anthropic's harness guidance.
    - AGENTS.md stays at about 100 lines as a map; nested AGENTS.md files hold per-directory contracts.
11. **An independent verifier.**
    - At phase exits, a fresh-context reviewer, preferably another model family (GPT-6 Astra), checks the diff against the phase worklist.
    - The tests decide; the reviewer advises.
12. **Effort matches the task.**
    - Mechanical refactor steps (formatting, folds, codemods) run at **medium** effort with a tight scope, per the FrontierCode finding.
    - Oracle design, debugging, co-op and architecture work run at high/xhigh.

---

## 5. Target architecture

### 5.1 End of Stage 1 (still one program, split into agent-sized files)

```
index.html                  shell; links css/* in explicit cascade order; <script src="/game.js">
css/00-base.css … css/13-room-editor.css
                            verbatim moves of styles.css + the 13 JS templates,
                            numbered in today's effective cascade order
src/game/                   top-level statements of the ONE closure, joined by filename order
  005-core.js               helpers; simRng / fxRng / audioRng (the only randomness)
  010-tuning.js             TUNING registry (the only place defaults live); dv(key)
  020-state.js              STATE_FIELDS/makeState, MODES/setMode, PHASES, clearArena, STORAGE, runKind
  030-overlays.js           OVERLAYS registry used by setOverlay/menuOverlayFor/menuSync
  1xx … 8xx-*.js            cut along the audit slices: audio, sprites, combat, circuit, loop/render/HUD,
                            coop, records, geometry, x-paint, gauntlet, tilt, robotron, halo, dev,
                            arcade, camera, menus, room editor
  980-test-hook.js          window.__bmbp (only with ?test=1 or navigator.webdriver)
  999-boot.js               BOOT_STEPS: the one ordered list of setup calls
scripts/build.mjs           '(()=>{"use strict";' + fragments + '})();' + line map (dev + dist)
scripts/serve.mjs           serves the joined script at /game.js; allowlist of paths
tests/ unit/ rules/ replay/ golden/(PROTECTED) ui/ coop/ smoke/ full/ oracle/
.agent/ migration.json ratchet.json bugs.json goldens.lock
docs/ REFACTOR-STATUS.md (plain language) · DECISIONS.md (owner yes/no cards) · FEEDBACK-LOG.md · BLESS-LOG.md
```

**Why join fragments instead of using ES modules in Stage 1:** an imported binding cannot be reassigned. This code reassigns shared bindings constantly (`enemyBullets=[]` ×38, `p` rebound in 20 regions, and about 18 globals rebound by the co-op snapshot at 4104–4110).

- Joined fragments give agents file boundaries, one-call reads and per-lane ownership today.
- The built script's syntax tree is provably identical (`check:ast`).
- ES modules come in Stage 2, once state has owners.

### 5.2 End of Stage 2 (agent-native)

```
AGENTS.md (≤100 lines, map) · CLAUDE.md = "@AGENTS.md" · vite.config.ts · tsconfig.json · eslint.config.js
index.html                  shell + <template> per overlay, all ids literal
src/
  main.ts                   composition root: explicit ordered boot list
  core/                     rng.ts (sim|fx|audio streams) · clock.ts (tick) · events.ts · math.ts · storage.ts
  sim/          AGENTS.md   NO DOM / audio / window / Math.random / performance.now (lint-enforced)
    world.ts                World = {run, players[], entities, room, circuit}; makeWorld, clearArena, spawn*/despawn*
    run-state.ts            RunState schema, MODES/PHASES, setMode/setPhase, runKind()
    step.ts                 THE ordered list of named systems for one fixed step
    players/ combat/ circuit/ boss/ perks/ vehicles/ gifts/
  rooms/        AGENTS.md   plugin contract + "add a room" checklist
    contract.ts             RoomPlugin: init start step fx enemyUpdate enemyDeath damageFilter bulletContact
                            collect objective hud drawWorld leave dev netFields validate
    registry.ts             explicit list, one line per room (no glob)
    arena/ vault/ house/ geometry/ experiment/{powder,haunted,drift,train}/ paint/ gauntlet/ tilt/ robotron/ halo/
      index.ts data.ts tuning.ts sim.ts render.ts net.ts dev.ts room.css  __tests__/
  content/                  rooms, secrets, perks, weapons, prizes, sprites, font, announcer, sfx (typed + validated)
  tuning/                   registry.ts (merges rooms/*/tuning.ts) · tune.ts (typed key union)
  net/          AGENTS.md   transport · protocol (message registry) · schema (HOST_OWNED + rooms' netFields)
                            snapshot-host · snapshot-client · prediction · interpolation · loopback.ts
  render/                   frame · units · pickups · fx · pixel-font · title-art (reads World; fxRng only)
  audio/                    sound.ts · voice-queue.ts · bindings.ts (subscribes to sim events)
  input/                    keyboard · gamepad · touch → InputFrame data
  ui/           AGENTS.md   overlays.ts (OVERLAYS, native <dialog>) · screens/*.ts · hud.ts · a11y.ts
    styles/                 @layer tokens, base, layout, hud, menus, rooms, dev, editor
  records/ editor/ dev/ persistence/
  testing/hook.ts           window.__bmbp; only main.ts imports it; excluded from prod unless ?test=1
tests/          AGENTS.md   unit/ content/ replay/ golden/ invariants/ net/ e2e/ visual/ structure/
tools/                      hooks/ lint-rules/ codemods/ where.mjs gc/
.agent/                     migration.json ratchet.json bugs.json goldens.lock owners.json
```

**Boundaries.** Imports flow one way: `core ← content/tuning ← sim ← rooms`.

- `render`, `ui`, `audio` and `net` may read simulation types and events. They write World only by submitting input.
- Rooms may not import other rooms.
- Only `main.ts` imports `testing/`.
- Enforcement: `no-restricted-imports` or dependency-cruiser, with messages that name the allowed path.

**State ownership.**

- `World` is owned by the simulation. `Presentation` (camera, menu state, local FX) is never replicated.
- The 7 `coopPersonal` fields move onto `Player`, and every simulation function takes `pl: Player`. The `p` swap disappears.
- Only `run-state.ts` writes `.mode`/`.phase`, and only `world.ts` reassigns entity arrays.

**Co-op.** Keep the protocol design. Change the packaging:

- A declared `HOST_OWNED` list plus per-room `netFields` replace `{...msg.world}` and the positional string.
- The encoder and validator are generated from the same declarations, with caps taken from shared constants.
- `PROTOCOL_VERSION` is a hash of the schema.
- Rejected or oversize snapshots are counted and shown on screen.

**Toolchain (Stage 2).**

- Vite 8 for dev and build.
- TypeScript strict, checked by `tsgo` (TS 7, 8–12× faster). typescript-eslint `recommended-type-checked` on the TS 6 alias until 7.1.
- Vitest 4 (node) for simulation, replay and network tests once the simulation is DOM-free.
- Playwright for end-to-end, UI and visual tests.
- No UI framework, no game engine and no ECS: the menus are simple enough for typed DOM builders plus `<template>`, and the entities are simple enough for typed arrays and ordered systems.

---

## 6. Verification system (build this before touching behavior)

### 6.1 The oracle ladder (each rung is proven before the next)

1. **External goldens on the unmodified game** (zero code change).
   - Playwright with seeded `Math.random` in an init script, `page.clock.install()` **plus** `pauseAt()` (install alone leaks real time), and muted via `bmbp-tv-v1`.
   - Scenarios go through the normal start flow (rooms 1–2) and the F8 dev seam (other rooms).
   - Dev-seam goldens are labeled **dev-mode characterization**: in dev mode `dv()` returns schema values and re-derives enemy stats (6583–6586), so they do not characterize normal play.
2. **A test hook proven inert.**
   - Add `window.__bmbp` at `/*TEST_HOOK*/`. Its methods look game functions up **at call time**, because the layers still exist.
   - API: `seed, pause, resume, step(n,input), startRoom(id,{skipEntrance,skipBriefing,loadout,lives}), set(key,val), snapshot(), events, errors, introspect(), fn(name)`.
   - `startRoom` uses a **non-dev path**, so goldens exercise normal-play tuning. Dev-mode scenarios stay a separate set.
   - Exit: rung-1 goldens are byte-identical with the hook present.
3. **Random routing in the original order.**
   - Route all ~160 random sites through `simRng`/`fxRng`/`audioRng` wrappers that **still call Math.random in the original order**.
   - Add a test-mode trap that throws on any direct `Math.random` call.
   - Exit: goldens identical and the trap silent across the corpus.
4. **Flip to independent seeded streams.** This is one `behavior:` commit with a bless. In normal play, `simRng` is seeded per run from entropy, so the odds players see do not change.
5. **Timing decoupling, one `behavior:` commit each, each blessed separately:**
   - clock-keyed caches (5267, 5823) move to the step counter;
   - `document.hidden` (7642) becomes an input event;
   - the perk `setInterval` (1030) becomes a simulation timer;
   - announcer acceptance (2767–2772) becomes a simulation-side decision.
   - Exit: **sound-on** replays are identical twice, and a different seed diverges.
6. **Measuring the oracle's strength.**
   - Mutation run: delete or reorder each of the 58 override layers, with the predicted breakages from the override audit as expected outcomes. **At least 90% must fail the suite.** Each survivor gets a scenario or a written gap. The known no-op (4587) and dead `coopBase` entries are excluded.
   - V8 coverage ledger over all 911 functions, each marked `covered | dead(evidence) | needs-scenario`.

### 6.2 The canonical snapshot

- An exact hash (no rounding) of mode, phase, room, circuit, score, per-player vitals and inventory, entity kinds, positions and ids, room sub-state, and **per-stream random draw counts**.
- Taken every 60 steps.
- On a mismatch, the reporter replays to the first divergent step and prints a field-level diff.

### 6.3 Scenario corpus (initial target: about 45)

- All 19 campaign rooms.
- Each engine's stages: Tilt banks, multiball and boss; Halo relays, hunters, zealot and extract; Gauntlet class choice; Robotron waves; X themes; Paint murals.
- House boss phases, death → continue → play again, sponsor gifts, vehicles, nuke/wipe, pause, map and help.
- The dev tour, and a room-editor test run.
- Co-op: a two-page loopback over the relay-link shim at paused clocks, hashing **host and client**, in 4 rooms. It includes the client's pause/help/map surviving snapshots. Every host snapshot must pass the client validator and fit the byte budget.
- UI: each of the 24 overlays opens, traps focus, closes on Escape and restores focus. No duplicate ids. Computed styles are captured for key controls at 1280×800 and 390×844, plus 5 pinned screenshots of static screens (seeded title, perk choice, map, pause, results). Gameplay pixels are never the oracle.

### 6.4 Test tiers and time budget

| Tier | Contents | Budget | When |
|---|---|---|---|
| gate | build, syntax, AST/format check, lint, ratchets, unit/rule tests, boot-reaches-combat, @gate replays (1 per engine), co-op loopback (1 room), UI core | ≤45 s (hard cap 60 s) | every turn (Stop hook) |
| full | all replays, determinism ×2 + sound-on, co-op 4 rooms, all UI, mutation run, coverage ledger, 50-seed invariant sweep, WebKit, perf budget | minutes | phase exits, and before tagging |

Parallelize with 4 Playwright workers, each on its own dynamic port, booting the page once and reusing it. Use the step API instead of wall-clock sleeps (today 7.3 s of the 10.4 s gate is fixed sleeps).

### 6.5 Tamper protection

**Requires one owner "yes"** because it changes `.claude/settings.json`.

- **PreToolUse hook (exit 2)** on edits to `tests/golden/**`, `tests/oracle/**`, `.agent/goldens.lock`, `.agent/ratchet.json`, `scripts/{auto-commit,bless,check-*}.mjs`, `playwright.config.js` and `.claude/settings.json`. New test files are allowed. Other existing tests may be edited, but the Stop hook audits them.
- **Stop-hook tree diff (the backstop).** It works however a file was written (Edit, Bash or PowerShell). It refuses to commit when:
  - a golden changed without a `BLESS-LOG.md` line;
  - a golden changed in a `refactor:` commit;
  - the test count dropped;
  - `.only`, `.skip` or `.fixme` is present;
  - a ratchet count rose.
- **Commit messages.** The agent writes `.agent/commit-msg`, with `refactor:` or `behavior:` plus a real description. The hook uses it instead of the truncated owner prompt.
- **Permissions.** Add PowerShell equivalents of the Bash deny rules. Deny `git stash clear`, `git tag -d`, `git reset --hard` outside the scripts, `git gc --prune=now`, `npm i -g` and `npm publish`.

---

## 7. The plan (verdict B)

Sizes are in **agent-sessions**: one focused agent run of roughly 1–3 hours with a bounded worklist. The ranges are estimates. Every phase ends with a tag (`stage1-p3-done`, …), an update to `docs/REFACTOR-STATUS.md`, and a green full tier.

### Stage 1: make it trustworthy (about 16–26 sessions; mandatory; a valid stopping point)

**P0: Repair the safety net (1–2 sessions).**

- Fix the 6 tooling bugs (§2.2):
  - `npm run discard` resets to HEAD, and the hook's red message points to it;
  - rollback tags **before** it stashes, uses millisecond stamps and `execFileSync` arrays;
  - auto-commit verifies that HEAD moved;
  - kill the process tree on timeout and report ETIMEDOUT;
  - a per-checkout test port;
  - `forbidOnly: true`, plus trace and screenshot on failure;
  - `serve.mjs` path allowlist.
- Setup and hygiene:
  - add `engines` and `.nvmrc`;
  - add `npm run setup` (`npm ci && npx playwright install chromium`);
  - widen `.gitignore`;
  - block new files over 1 MB outside `assets/`.
- Make the boot smoke test poll `body[data-mode]` until combat has started (the entrance class clears and the score rises) instead of sleeping.
- Update `AGENTS.md` ("roll back" vs "discard"; menu text lives in `menuBuild*`/`MENU_THEMES`, not index.html).
- Install §6.5 **after the owner's yes**.
- *Exit:* `node scripts/selftest-gate.mjs` reproduces all 6 bugs in a scratch clone and shows them fixed; a planted `test.only` turns the gate red. *Game untouched.*

**P1: External goldens (1–2 sessions; up to 3 parallel test authors adding new files only).**

- Build oracle rung 1 (§6.1).
- Freeze `tests/oracle/legacy-v0/`, a copy of today's game, for lockstep comparisons.
- *Exit:* `npm run replay -- --repeat 3` gives identical results. *Game untouched.*

**P2: Format and split, with zero behavior change (1–2 sessions; one writer).**

- Run Prettier (width 120) on game.js, styles.css and index.html.
- Split game.js into about 40 `src/game/NNN-*.js` fragments of at most 1,000 lines, cut along the audit slices.
- Add `scripts/build.mjs`; `serve.mjs` serves the joined script live, and `dist/` gets a built copy.
- Delete game.js; a hook blocks recreating it.
- Add `npm run where <fn>`, an AST tool that prints a definition, **every override layer** and all callers.
- Re-key every audit reference in `.agent/*.json` from line numbers to function names.
- *Exit:*
  - `npm run check:ast -- --against <pre-P2 sha>` shows identical syntax trees (positions and raw values stripped);
  - CSS and HTML formatting is checked by parsed-CSSOM/DOM equality;
  - goldens are identical;
  - no line over 200 characters outside CSS strings.
- *Same program.*

**P3: Internal oracle (3–5 sessions).**

- Build oracle rungs 2–6, the scenario corpus (§6.3), tiers (§6.4) and ratchet baselines.
- Build the **flight recorder**:
  - With `?rec=1` or a dev toggle, keep a ring buffer of the seed, input frames and a snapshot every 60 steps.
  - The owner presses **F10** (or taps a pause-menu button) right after something odd happens. A replay file is saved to `recordings/`.
  - An agent turns a recording into a failing test with `npm run replay:import`.
  - This makes the playtester's feedback exactly reproducible.
- *Exit:*
  - gate at most 45 s;
  - determinism identical (muted and sound-on);
  - mutation score ≥90%;
  - coverage ledger committed;
  - tag `oracle-v1`.
- **Owner playtest 1** (5 min): "Start a show, play two rooms. Anything feel different?"

**P4: Fold every override (4–7 sessions; one commit per cluster; after the first two steps, up to 3 lanes).**

Fold in the override audit's order:

1. Delete the no-op `chooseSponsorGift` layer (4587) and the dead `coopBase` entries (`render`, `enterCircuitRoom`).
2. Turn each single co-op layer into a named `*Local` function plus one gated owner. The deliberate bypasses (3866, 3961, 4568) call the `*Local` names explicitly.
3. Fold the co-op audio method patches (4607–4610) into explicit event calls. **Keep S01-3 behavior**; the fix is a later `behavior:` commit.
4. Fold the simple arcade, refine and room-editor layers. `announce` keeps its 2.2 s cap and empty subtitle as a named constant for now.
5. Fold the Tilt cluster (`tInit`, `tMultiball`, `tSkipBoss`, `tStart`, `tEnemyUpdate`, `arcadeObjective`) in one commit. The Tilt Engine AI becomes its own declared function.
6. Fold the six Gauntlet class-choice layers in one commit.
7. Fold the multi-layer chains: `update` becomes named steps in today's effective order, then `updateHUD`, `endRun`, `devStart`, `setOverlay` (with the `OVERLAYS` registry), `openMap`, `render`, `startBoss`, and gamepad menu dispatch.
8. Replace implicit boot order with `BOOT_STEPS`. Every top-level side effect becomes an explicit init step: `VOICES` assigns (36/41/954), `ROOMS.halo` (5775), `BOUNDS` (7002), the setup calls (8856, 9362–9364) and the by-value listeners (8858, 8970). This step is a prerequisite for ES modules.

Rules:

- Known bugs are **preserved** during folding, including co-op drift and the double `menuSync`.
- Folds change structure, not behavior.
- After step 2, lanes are co-op folds, room/presentation folds and CSS prep (§8).

*Exit:*

- `no-func-assign` count and `coopBase` both 0;
- goldens identical to `oracle-v1`;
- 50-seed lockstep identical;
- the mutation run, re-pointed at the folded steps, still catches ≥90%.

**Owner playtest 2** (15 min): the dev panel's "Play all maps" tour, plus a 2-tab co-op run. Check pause, help, the map, Gauntlet class pick and the Tilt boss.

**P5: Single sources of truth (2–3 sessions).**

- Build the `TUNING` registry: `{value,min,max,step,unit,label,applies}` per key.
  - A codemod rewrites `dv('k', literal)` as `dv('k')` wherever the literal equals today's **normal-play** value.
  - Where the literal and the schema disagree, the **normal-play value wins** (for example, `inspect.damageNumbers` stays `false`), and the dev-panel default moves to match. This is a logged dev-only change.
  - Add the 11 missing keys.
  - The dev panel is generated from `TUNING`.
  - Dev overrides are saved sparsely (fixes S12-1, as a `behavior:` commit).
- `makeState()` declares all 66 fields. The 18 ad-hoc fields start `undefined`, so existing `??` fallbacks behave identically.
- `setMode()` with a frozen `MODES` list replaces the 58 direct writes. Also add `PHASES`, `clearArena()` (replacing the 4 copy-pasted clears), `runKind()` (replacing the five official-run flags) and `STORAGE` with `readJSON(key, version, migrate)`, which **still reads old saves**.
- Product text reads its numbers from data (for example, Geometry's 75 s from `room.geometry.seconds`). Boot-time text overwrites move into the source tables.
- *Exit:*
  - literal `dv` defaults, direct `state.mode=` writes and `localStorage` use outside `STORAGE` are all 0;
  - unit test: `dv` keys used in the code equal the `TUNING` keys;
  - normal-play goldens identical.

**P6: CSS out of JS (1–2 sessions; can run as a lane from P4).**

- Move the 13 templates **verbatim** into `css/NN-*.css` in today's effective order, and link them from index.html. `${showPaper()}` becomes the CSS variable `--show-paper`, set once.
- Delete the `<style>` injectors.
- No specificity, `!important` or `@layer` changes yet, and no coverage-based deletion until computed-style captures cover every overlay and HUD state.
- *Exit:*
  - 0 `createElement('style')` and 0 CSS template strings;
  - computed-style and screenshot goldens identical at both viewports.
- **Owner playtest 3** (5 min on phone and desktop): "Does anything look different?"

**P7: Bug fixes (2–3 sessions; can start after P3, interleaved).**

- Each fix is its own `behavior:` commit: a pinned failing test in `bugs.json`, then the fix, then a bless with a reason.
- Order: local bugs after P3; drift bugs right after the fold that frees them; owner-decision bugs after the decision card (§9).
- **Owner decision sheet 1**, then **owner playtest 4**: a list of the exact fixes to look for.

*Stage 1 exit (tag `stage1-done`):*

- 0 runtime overrides;
- one source for tuning, state, mode, storage and overlays;
- CSS in files;
- an oracle with ≥90% mutation score and exact determinism;
- the fixable bugs closed;
- agent-sized files.

### Stage 2: make it agent-native (about 23–37 sessions; default-on, interleaved, never a freeze)

**Cadence.** Owner requests always come first. When no request is pending, an agent does the next bounded Stage 2 item from `.agent/migration.json`. The owner can say "pause the refactor" at any time. These triggers **raise its priority**:

- 2+ bugs traced to `p` swapping;
- a request for a new room engine or a major co-op change;
- plans to deploy.

**S2-P8: World, Presentation and explicit Player (6–10 sessions).**

- A codemod (ts-morph or an acorn-based script) moves mutable top-level bindings into `W` (World) and `P` (Presentation).
- The client snapshot applies through an explicit `HOST_OWNED` field list instead of `{...msg.world}`.
- Move the 7 `coopPersonal` fields onto `Player`, and pass `pl` explicitly through combat, pickups, perks and room hooks. Ratchet `coopWith`/`coopSwitch` from 36 to 0.
- Draw code reads its unit argument, not the global `p`.
- `netFields` per engine generate today's positional string **byte-identically**, and validator caps are imported from the same constants. Any protocol change is a separate `behavior:` commit that bumps `COOP_BUILD`.
- The simulation emits events (announce, sfx, caption, a11y) instead of writing the DOM or audio.
- *Exit:*
  - `p` has no global writer;
  - 4-player loopback traces are deterministic;
  - goldens identical except blessed behavior commits.
- *Why before plugins:* room hook signatures then take the acting player from day one, so each room is touched once.

**S2-P9: ES modules under Vite 8 (3–6 sessions).**

- Fragments become modules, following a manifest written by the agent and applied by a deterministic splitter. BOOT_STEPS already made initialization explicit, so import order no longer matters.
- Vite 8 replaces `serve.mjs` for dev.
- Replays run against both `vite dev` and the built `dist/`.
- *Exit:*
  - goldens identical on `dist/`;
  - frame cost at most 1.0 ms;
  - the allowlist of files over 400 lines may only shrink.

**S2-P10: Room plugins, content data and strict TypeScript (10–15 sessions; 3–5 parallel lanes by directory).**

- **Core steward first:** `rooms/contract.ts`, an explicit `registry.ts`, and `sim/step.ts` hook points (one ordered named list, no generic event bus).
- **Then one agent per room batch:** tilt+robotron; halo; gauntlet; experiment+paint; geometry; base rooms (arena, vault, house). Per room:
  - `data.ts` (validated), `tuning.ts`, `sim.ts`, `render.ts`, `net.ts`, `dev.ts`, `room.css`, `__tests__/`;
  - convert to `.ts` strict.
- Per-room exit:
  - that room's goldens identical;
  - its predicate appears 0 times outside its directory (289 → 0 overall);
  - `tsgo --strict` clean;
  - knip reports nothing unused.
- Dev actions and diagnostics become registries that rooms extend, replacing the 39 theme branches in dev tools.
- **Owner playtest 5** after each batch: play those rooms.

**S2-P11: UI and CSS (4–6 sessions; parallel with P10).**

- Declare `@layer` order; drop the always-on specificity prefixes `body.menu-ui`/`.host-show`/`body.arcade-ui` (464 uses) under full computed-style coverage.
- Ratchet `!important` from 423 toward ≤10, each allowlisted.
- Use native `<dialog>` + `showModal()`, one menu construction layer (templates in index.html filled by screen modules), literal ids, and one `[hidden]` mechanism.
- Delete dead UI: the hidden legacy HUD writes, the Gauntlet guide innerHTML, and the discarded pause buttons.
- *Exit:*
  - overlay contract tests green;
  - visuals identical **or** a before/after page approved at a scheduled playtest (never self-approved by an agent);
  - 0 JS-only ids.
- **Owner playtest 6.**

**S2-P12: Steady state.**

- Ratchets at 0 become hard errors.
- Nested AGENTS.md in `sim/`, `net/`, `rooms/`, `ui/`, `tests/`, each under 40 lines, each updated or deleted when stale.
- A scheduled cleanup agent opens small refactor commits against the principles (§4), and watches duplication and file size.

*Total:* about 40–60 sessions. The estimates are uncertain. The panel's judges found the 35–50 estimate optimistic and the 46–74 estimate long.

---

## 8. Parallel agents: how work is split

- **P0–P3: one writer.** Test authors may work in parallel **only by adding new files** under `tests/replay/<group>/` and `tests/ui/<area>/`.
- **P4–P7: at most 3 lanes plus an integrator,** in Claude Code worktrees (`.claude/worktrees/<lane>`, `.worktreeinclude`, `npm run setup`, per-worktree port):
  - lane A: co-op folds (`4xx-coop*` and the base functions those layers fold into);
  - lane B: room and presentation folds (tilt, gauntlet, arcade, refine, menus, room editor);
  - lane C: CSS extraction (`css/`, `index.html`), handing JS-side injector deletions to the integrator;
  - lane D: local bug fixes, in files no fold touches.
  - The **integrator** (main session) owns `005-core`, `010-tuning`, `020-state`, `030-overlays`, `999-boot`, the cross-lane chains (`update`, `updateHUD`, `endRun`, `setOverlay`) and every codemod. Codemods run on main at quiet points and are re-run rather than merged.
- **S2-P10/P11: 3–5 directory owners** (`.agent/owners.json`, enforced by the PreToolUse hook via `AGENT_SCOPE`).
  - A core steward owns `core/`, `sim/world.ts`, `rooms/contract.ts` and the tuning registry.
  - Contract changes are requested in `.agent/requests/*.md` and landed by the steward first.
- **Merging:** one lane at a time. Rebase, run the full tier, and a structural lane must leave goldens unchanged.
- **Reviewer:** at each phase exit, a fresh-context reviewer, preferably GPT-6 Astra via Codex, checks the diff against the worklist and looks for scope creep and test tampering.

---

## 9. Bug ledger (goes into `.agent/bugs.json`; each bug pinned by a test before it is fixed)

**Local fixes (after P3):**

| ID | Bug | Where (today) |
|---|---|---|
| S05-1 | Paint mural 5 is on the grid's last row, so its "cell below" check reads `paint[n+28]`, which does not exist. **The Paint secret can never be earned.** (verified) | 1891–1893, 1833 |
| S05-2 | The Colour Director's armor almost never applies: each hit paints teal under it before the armor check | 2094, 2012 |
| S03-6 | The screen wipe passes damage kind `'nuke'`, but 4 consumers test for `'wipe'` (dead guards; Geometry black holes still chain-react) | 1133, 576, 2093, 5848 |
| S10-5 | Robotron tank shells bounce off walls from an older arena size, so the edges of the map are safe from shells | 5593–5594 |
| S08-4 | The host never drains ICE candidates buffered while `setRemoteDescription` is pending (slow or failed co-op connects) | 3730, 3810 |
| S08-x | A host-supplied player `pid` reaches `innerHTML` unvalidated (HTML injection into every guest's HUD); validate it as an integer 0–3 | 4105, 4198 |
| S08-2 | Oversize or rejected snapshots are dropped silently, so guests freeze on "WAITING FOR THE HOST". Add counters and a notice | 4093–4095, 4008 |
| S08-y | The main player fire path has no bullet cap, but the guest rejects snapshots with more than 800 bullets | 1404, 1734 |
| S14-x | Gamepad Select opens the map and closes it on the next frame (from reading the code; confirm with a scenario first) | 8948, 8839 |
| S01-x | The arena "constants" (`BOUNDS`, `W`/`H`) are overwritten by duplicated literals every run, so editing them does nothing | 15–16, 7001–7002 |
| S01-4 | `audio.play('enemyShot')` names a sound that does not exist, so the Tilt engine volley is silent | 7556, 133 |

**Freed by folds (fix right after the matching fold):**

| ID | Bug | Where |
|---|---|---|
| S01-3 | The co-op wrapper on `audio.stopVoice` broadcasts, so the host moving the announcer slider to 0 cuts every client's announcer (verified) | 119, 4607–4610 |
| S09-4 | The co-op continue copies the base revive but misses the Gauntlet and X-room resets for teammates | 4592 vs 1327 |
| S07-8 / S09-3 | Co-op pickup, door and vehicle-timer rules are copies of the base rules and have drifted | 4557–4568 vs 3061, 2582, 2849 |
| S04-5 | Door-camping protection checks only the host's player | 1448 |
| S13-6 | The class-choice wrapper forces `state.mode='classChoice'` every step; if the host leaves during class choice, the client resumes solo on orphaned state | 7642, 3893 |
| S03-x | The X-room kill path skips core kill bookkeeping (no 1.5% invulnerability drop) | 1244, 1263–1264 |
| S14-1 | A double `menuSync` advances the title spotlight by 2 per visit, freezing the rotation when there are 2 candidates | 8716, 8824, 9348 |
| S12-1 | Dev settings are saved in full, so every default is frozen in the tester's browser (fixed in P5) | 6565 |

**Owner decisions (yes/no card, with a recommended default):**

| Card | Recommended |
|---|---|
| Room subtitles (about 24) have never shown, and banners are cut to 2.2 s. Show subtitles and restore the intended lengths? | Yes |
| Robotron's "WAVE 1" banner and hint are always overwritten at start. Show them? | Yes |
| The Halo prompt says "CAPTURE THE 3 RELAYS" in every stage. Make it follow the stage? | Yes |
| Tilt and Robotron help notices are only read aloud to screen readers, never drawn. Draw them? | Yes |
| Perk help omits Tactical Roll. Add it? | Yes |
| Perk code inside themed rooms can never run (perks are off there). Delete it? | Yes (agent decision; listed for visibility) |

---

## 10. How the owner experiences this

| When | Owner does | Time |
|---|---|---|
| Before P0 | One "yes" to install the safety hooks and permission rules (§6.5) | 1 min |
| After P3 | Playtest 1: two rooms, "anything different?" | 5 min |
| After P4 | Playtest 2: the "Play all maps" tour + 2-tab co-op | 15 min |
| After P6 | Playtest 3: menus on phone and desktop | 5 min |
| P7 | Decision sheet 1 (yes/no cards) → playtest 4 (specific fixes to look for) | 10 min |
| Stage 2 | Playtest per room batch; decision sheet 2; final menus check | 5–15 min each |

- **Progress** is visible in `docs/REFACTOR-STATUS.md`, in plain language, for example: "Secret function swaps: 58 → 12. Rooms converted: 4/13. Bugs fixed: 9/20. Speed: unchanged."
- **Feature requests** continue throughout. During Stage 1 they land as `behavior:` commits with their own tests.
- **Flight recorder:** "press F10 right after something weird happens" turns playtest feedback into exact replays.
- **Product questions** never ask about technical options. Each one comes with a recommended answer the owner can accept in bulk.

---

## 11. Risks and mitigations

| Risk | Mitigation |
|---|---|
| The oracle can't see feel, the audio mix, real WebRTC, touch or iOS | owner playtests at phase exits; sound-on determinism; a WebKit project in the full tier; the flight recorder |
| Goldens lock in bugs; blessing becomes an escape hatch | bless only in `behavior:` commits with a log line; a structural commit can't touch goldens; the reviewer checks every bless |
| Reward hacking or test tampering | PreToolUse protection plus the Stop-hook tree diff; test-count floor; banned `.only/.skip`; no mocks of the simulation; a cross-model reviewer |
| Scope creep, or an agent doing everything in one go | one worklist cluster per session from `.agent/migration.json`; medium effort for mechanical phases; Stop hook + progress file (Opus 5.5 can stop early) |
| Formatting invalidates the audit's line numbers | worklists keyed by function name; `npm run where` |
| The first HUD update or setOverlay ran before later layers existed, so a fold changes boot | the null-DOM guards already exist (7231, 7611, 9202); a boot-time title snapshot golden |
| Evaluation-order change at the module split | BOOT_STEPS in P4 makes every side effect explicit before any module exists |
| The gate grows past 60 s | two tiers; step API; one page per worker; per-scenario timing report |
| An impossible exit bar invites gaming | gates are measured once before being adopted as bars; documented exceptions go in `.agent/migration.json` |
| Toolchain churn (TS 7 API, Vite 8) | pin exact versions; TS 7 only as the checker until typescript-eslint supports it |
| Changing the owner's permission config | done once, with explicit owner approval, never self-authorized |

---

## 12. Explicitly not doing

- A rewrite or rebuild of gameplay; a game engine (Phaser, Pixi); ECS; a UI framework.
- Any migration step before `oracle-v1`, or mixing structural and behavioral changes in one commit.
- Rounding or tolerances in refactor goldens; gameplay pixel goldens; an LLM's visual judgment as the oracle.
- A generic runtime event bus or hook registry inside `update`; `import.meta.glob` registries.
- A long AGENTS.md or repo overview; human-oriented documentation, review ceremony or style work.
- Removing or weakening the dev panel.
- More than 3 lanes in Stage 1, or more than 5 in Stage 2.
- Deleting CSS because "coverage says unused" before every overlay and HUD state is captured.

---

## 13. First session: concrete next actions

1. Read this file, `AGENTS.md` and `docs/FEEDBACK-LOG.md`. Create `.agent/migration.json` from §7, with every item `todo`, and `.agent/bugs.json` from §9.
2. Ask the owner the single §6.5 permission question, with the recommended answer "yes".
3. Execute P0 in this order:
   1. `discard` and rollback fixes;
   2. auto-commit result check and process-tree kill;
   3. per-checkout port and `forbidOnly`;
   4. `serve.mjs` allowlist;
   5. setup, engines and `.gitignore`;
   6. boot smoke polls until combat;
   7. `selftest-gate.mjs`;
   8. AGENTS.md edits.
4. End the session with `docs/REFACTOR-STATUS.md` created and P0 marked done in `.agent/migration.json`.

---

## 14. Relationship to `BMBPTV_REFACTOR_PLAN.md`

That plan was written yesterday against an older version of the game. It was read only after this plan's conclusions were formed, and only for comparison.

**Where they agree:**

- restructure rather than rewrite gameplay;
- Vite, strict TypeScript and Vitest/Playwright as the end toolchain;
- a test-only scenario API;
- one owner per field, and no permanent adapters;
- bounded files (about 400 lines) and Prettier;
- greppable literal ids;
- product values as data;
- a short AGENTS.md;
- a feedback log;
- deterministic checks with seeded randomness and zero retries.

**Where this plan differs, and why:**

1. **Continuous in-place migration instead of one integrated candidate and a single cutover.** Every checkpoint here is the shipped game, which fits the owner's auto-commit, rollback-first loop.
2. **The oracle is measured before it is trusted:** mutation score, coverage ledger, sound-on determinism and random-draw counts. It is proven inert and order-preserving rung by rung.
3. **The override chains are folded before any module split,** because ES-module bindings cannot be reassigned. The 44-function, 58-layer inventory is new to this audit.
4. **Stage 1 needs no toolchain change:** joined fragments first, modules later.
5. **No Preact.** The menus are simple enough for typed DOM builders and `<template>` once construction is single-layer.
6. **No hosting, cutover or Supabase phases.** This repo is local-only and cloud records are disabled here (`cloud-config.json`).
7. **Tamper-resistant tests and cross-model review** are added, from the 2026 research on agent reward hacking.

---

## 15. Sources

**Audit artifacts** (in the repo): `docs/audit/`.
- `override-chains.txt`: the P4 fold worklist.
- `slice-findings.txt`: the 14 slice audits with skeptic verdicts.
- `cross-cutting-and-research.txt`: state, UI, runtime and tooling reviews, plus the sourced research.
- `bug-candidates.txt`

Line numbers refer to commit `528f4be`.

**Frontier agents and tools:**
- Opus 5.5 what's new: https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5
- Opus 5.5 system card: https://www-cdn.anthropic.com/fc1b44717c85dc068bc6ba5024219938094694bd/Claude%20Opus%205.5%20System%20Card.pdf
- Prompting Opus 5.5 (early stops, frontend defaults): https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5
- Context windows / context rot: https://platform.claude.com/docs/en/build-with-claude/context-windows
- GPT-6 Astra model page: https://developers.openai.com/api/docs/models/gpt-6-astra · InfoQ: https://www.infoq.com/news/2026/09/openai-gpt6-astra/ · safety: https://deploymentsafety.openai.com/gpt-6-astra
- Claude Code tools reference (Read paging, Edit exact match): https://code.claude.com/docs/en/tools-reference · agent teams: https://code.claude.com/docs/en/agent-teams · best practices: https://code.claude.com/docs/en/best-practices · hooks: https://code.claude.com/docs/en/hooks-guide · memory: https://code.claude.com/docs/en/memory · worktrees: https://code.claude.com/docs/en/worktrees

**Agent-maintained repo practice:**
- OpenAI harness engineering (secondary transcription): https://github.com/celesteanders/harness/blob/main/docs/research/260211_openai_harness_engineering_codex.md
- Böckeler, harness engineering: https://martinfowler.com/articles/harness-engineering.html
- ETH study on context files: https://arxiv.org/abs/2602.11988 · AGENTS.md: https://agents.md/
- Anthropic long-running harnesses: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents · C compiler: https://www.anthropic.com/engineering/building-c-compiler
- RepoMod-Bench: https://arxiv.org/html/2602.22518v1 · DeepSWE: https://arxiv.org/html/2607.07946v1 · agent mocking study: https://arxiv.org/html/2602.00409v1 · EvilGenie: https://arxiv.org/abs/2511.21654
- Ladybird: https://ladybird.org/posts/adopting-rust/ · Cloudflare vinext: https://blog.cloudflare.com/vinext/ · Airbnb migration: https://airbnb.tech/infrastructure/accelerating-large-scale-test-migration-with-llms/ · Cursor: https://cursor.com/blog/scaling-agents
- Spotify background agents: https://engineering.atspotify.com/2025/12/feedback-loops-background-coding-agents-part-3 · Kent Beck: https://newsletter.kentbeck.com/p/augmented-coding-beyond-the-vibes
- Codified Context (agent-built 108k-line game): https://arxiv.org/html/2602.20478v1

**Game determinism and tooling:**
- Fix Your Timestep: https://gafferongames.com/post/fix_your_timestep/ · Factorio CRC tests: https://factorio.com/blog/post/fff-60 · MDN Math.random: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random
- Playwright clock: https://playwright.dev/docs/clock · snapshots: https://playwright.dev/docs/test-snapshots
- Vite 8: https://vite.dev/blog/announcing-vite8 · Vitest 4: https://vitest.dev/blog/vitest-4 · TypeScript 7: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ · typescript-eslint configs: https://typescript-eslint.io/users/configs/
