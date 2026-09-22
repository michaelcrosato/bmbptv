# BMBPTV Refactor Plan (CCO55-UNIX)

| | |
|---|---|
| Subject | Big Money Big Prizes TV: whether to refactor or rebuild, and how |
| Baseline | commit `c21046d` (2026-09-22) |
| Author | Claude Opus 5.5 in Claude Code, Linux (WSL2) |
| Method | 8-agent read-only audit of every line, 4 orchestrator experiments on scratch copies, 6 adversarial verifiers, 3 independent strategy proposals, 1 judge |
| Scope | Assessment and plan only. No game code was changed to produce this document. |
| Audience | The AI agents who will execute it (Opus 5.5 in Claude Code, GPT-6 Astra in Codex CLI), plus a one-page summary for the owner |

## Summary for the owner

- **Refactor: yes. Rebuild: no.** The game works, loads fast and has a lot of well-built content. But it is
  one 9,354-line file whose behaviour is assembled by 58 "patches on top of patches". Neither Opus 5.5 nor
  GPT-6 Astra can read that file whole or edit it safely at speed, and only 5 of its 46 features are tested.
- **The rebuild options lost on the evidence.** They would freeze new features for 2-3 months and still
  depend on the same safety net this plan builds first. Scores out of 50: in-place refactor 35,
  new-engine rebuild 26, clean-slate rebuild 24.
- **You keep playing and shipping throughout.** Every step is small and tested, and each is saved as an
  automatic checkpoint. Nothing reaches the live site until you have played a preview and said "ship it".
- **Your part** is roughly 9 playtests of 20-40 minutes over the whole plan, plus one batch of at most 10
  yes/no questions about known bugs. The default answer is "fix bugs, keep the look and feel".
- **You get value early.** After the first ~20 agent sessions, agents work in small files with a real
  gameplay test net, and that is where most of the speed-up comes from. You can stop at any of three
  resting points (section 4.1). Every later phase is optional polish on top.
- **Real bugs were found and confirmed along the way** (Appendix A). Among them: the Paint the Town secret
  room can never be unlocked, a co-op host can run code in a guest's browser, and a single bad saved room can
  wipe a player's room-editor library. They are fixed during the plan, each with a test.

---

## 1. Is a refactor necessary?

### 1.1 Verdict

**A refactor is necessary. A whole-game rebuild is not warranted.** Adopt a *ratcheted in-place
strangler*:
1. Harden the automatic commit gate.
2. Pin today's behaviour with deterministic oracles.
3. Split the file mechanically, using tools rather than agents retyping code.
4. Turn the hidden monkey-patches into explicit, ordered hook tables.
5. Move runtime CSS into files.
6. Put each room behind one interface.

A bounded rewrite of one subsystem is allowed later, behind its interface, when the triggers in section 6 fire.

### 1.2 Why the current structure blocks AI agents

| # | Blocker | Evidence | Effect on Opus 5.5 / GPT-6 Astra |
|---|---|---|---|
| 1 | One 971 KB file | 9,354 lines. Estimated 300-400K tokens. | 30-40% of a 1M window gone before any work. More than twice the 128K output cap of both models, so it can never be regenerated in one pass. Every GPT-6 Astra request that loads it passes the 272K-token surcharge threshold. Context rot sets in as the window fills. |
| 2 | Behaviour assembled by order | 44 functions reassigned 58 times. `update` and `updateHUD` have 5 layers each. There are also instance patches on `audio` and 35 `stopImmediatePropagation` capture handlers. | Reading a function locally gives the wrong answer. The outermost `update` wrapper can skip every inner layer (verified). The Tilt Engine AI exists only in a wrapper 2,300 lines from its room. |
| 3 | Long lines and duplicated boilerplate | Longest line 3,247 chars. 140 lines over 500 chars. 4 copies each of particle systems, segment tests, setup scaffolds and dev runners. | Codex `apply_patch` is line-based and applies to the first match, so duplicates can patch the wrong copy silently. Claude's `Edit` needs unique exact strings. Diffs of long lines cannot be reviewed. |
| 4 | Features wired in through core branches | 60% of 6,191 function references cross feature clusters. Core calls room predicates about 300 times (`isGauntlet` 69, `isHalo` 68, `isX` 45, `isRobotron` 40, `isTilt` 34, `isPaint` 24, `isGeoRoom` 16). | Changing one room means editing core in dozens of places. Parallel agents cannot own disjoint files. |
| 5 | Three stacked CSS/DOM generations | 9 static sheets plus 12 runtime `<style>` blocks (about 92 KB). 422 `!important`. Cascade order is decided by JS start-up order. Menus are rebuilt with `replaceChildren`. | Agents cannot find which rule wins. Dead rules pile up: 83 verified dead menu rules, and theme HUD rules that never apply (verified). |
| 6 | A thin safety net | 8 tests cover 5/46 features. The "arena" test samples the intro cutscene (verified). `retries: 1` and no `forbidOnly`. | A green checkpoint does not mean the game works, so the auto-commit loop can lock in regressions. |

### 1.3 Why not rebuild

Three independent planners each wrote the strongest honest case for their strategy. A separate judge scored them:

| Strategy | Maintainability for agents | Safety of live game | Time to value | Cost | Owner burden | Total /50 |
|---|---|---|---|---|---|---|
| **A. Ratcheted in-place strangler** (chosen) | 8 | 8 | 7 | 4 | 8 | **35** |
| B. New engine at `/next/`, features ported with parity checks | 9 | 5 | 3 | 5 | 4 | 26 |
| C. Clean-slate v2 from an extracted spec, one-commit cutover | 9 | 5 | 3 | 4 | 3 | 24 |

The deciding facts:
- **The split is already proven.** Seven ordered classic scripts pass every browser test (section 2.6).
- **A deterministic oracle needs only a test hook.** 60 s of gameplay simulates in 60 ms, and the same seed gives the same state hash and the same pixels.
- **The rooms are well designed inside.** Their state is plain data, and there are zero canvas calls in the Gauntlet, Tilt and Robotron simulations. The code is worth *moving*, not re-deriving.
- **A rebuild costs the owner a feature freeze.** 2-3 months, on a game the owner is actively directing.
- **"Parity" is exactly what frontier agents overclaim.** The GPT-6 Astra system card reports "overclaiming success". Co-op, the most hand-hardened subsystem, cannot be parity-checked across two engines offline.
- **Both rebuild plans need this plan's first two phases anyway.** The clean-slate planner also estimated an in-place refactor at or below its own cost.

The rebuild ideas survive in bounded form: a `room-rewrite` step kind (section 5.2) and a documented
escalation path (section 6).

### 1.4 Why not leave it as is

Every new feature so far was added as another wrapper, another runtime stylesheet and another `isRoom()`
branch. That is how the file reached 58 reassignments and 422 `!important`. Each addition raises the
cost and risk of the next one, and the current tests cannot catch the breakage.

---

## 2. Evidence

Numbers were measured by the orchestrator at `c21046d`. Items marked *(audit)* come from the audit agents
and were not independently re-measured. Items marked *(verified)* survived an adversarial verifier who
read the code and, where useful, ran it.

### 2.1 Size and shape

| Metric | Value |
|---|---|
| `js/game.js` | 9,354 lines, 971,313 bytes, one IIFE, 898 top-level functions in one scope |
| Line lengths | 9 over 2,000 chars (max 3,247), 131 at 500-2,000, 929 at 200-500 |
| `index.html` | 140 lines, lines up to 4,236 chars *(audit)* |
| Globals | 21 top-level `let` (`state`, `p`, entity arrays, `room`, ...). Co-op swaps the global `p` plus 7 `state` fields per player *(audit)*. |
| Randomness | 40 `Math.random` calls, no seeded RNG |
| DOM writes | 53 `innerHTML=` assignments. 119 `addEventListener`. |
| Storage | `bmbp-tv-v1`, `bmbp5-name`, plus records, dev and room-editor keys *(audit: 5 keys)* |

### 2.2 Behaviour assembled by monkey-patching

44 top-level functions are reassigned 58 times. Each reassignment captures the previous version and wraps it.
There are also method patches on the `audio` instance and capture-phase key handlers that stop earlier
ones. The full inventory is in Appendix B. Verified consequences:

- `update`'s effective chain is `7645 → 7134 → 6983 → 4544 → 3089` (base). During a Gauntlet class choice, the outermost layer returns early and skips co-op, dev and base simulation *(verified)*.
- Both `setOverlay` wrappers call `menuSync`, so it runs twice per overlay change. The second call is load-bearing for the room editor *(verified)*.
- `pollPadMenu` is reassigned at line 8815 *before* its declaration at 8925. This works only because hoisting happens within one script. A split that puts the declaration in a later file would silently undo the wrapper.

### 2.3 Coupling

Clusters by name prefix:

| Prefix | Functions | Area |
|---|---|---|
| `coop` | 89 | online co-op |
| `h` | 81 | Halo |
| `g` | 62 | Gauntlet |
| `dev` | 57 | dev panel |
| `x` | 56 | five theme rooms |
| `menu` | 51 | menus |
| `room` | 49 | room editor |
| `t` | 42 | Tilt |
| `r` | 40 | Robotron |
| `record` | 33 | records |
| `ink` | 25 | Paint |
| `geo` | 14 | Geometry |

The clusters are real and mostly well named, but dependencies point both ways: core calls back into
`is*` 76 times, `room*` 53 and `coop*` 47. The biggest hubs by fan-in are `state` (287 functions),
`coop` (176), `$` (156), `dv` dev tuning (152), `audio` (118) and `room` (108). The file's own section
headers are wrong in places. For example, "Combat balance, revision 2" actually holds perks and inventory
*(audit)*.

### 2.4 Web layer

Three generations are stacked:
1. Static `index.html` plus `css/`, largely for an old "cabinet" design that `responsive-layout.css` now hides.
2. Twelve runtime `<style>` blocks injected by setup functions. Their cascade position is set by JS start-up order (`game.js` ~8844, 9346-9352).
3. `menuSetup`, which rebuilds most dialogs with `replaceChildren` *(audit)*.

Known consequences:
- `CLAUDE.md`'s statement that css file load order is the cascade order is false.
- `updateHUD` still writes to hidden legacy HUD elements every ~80 ms *(audit)*.
- Reordering setup calls crashes the page at load *(audit)*.
- `body.arcade-ui #compactProtection` overrides every theme-specific timer placement *(verified)*.

### 2.5 Tests

There are 8 tests (4 static, 4 browser smoke), taking about 2 s. They cover 5 of 46 player-facing features *(audit)*. Untested:
- every circuit room and boss, all 10 theme rooms, secret rooms;
- co-op, records, pause, settings, map, results;
- the dev panel, the room editor, gamepad and keyboard menu routing.

Flaws in the existing suite:
- The "arena draws" test samples the 4.6 s contestant intro, not the arena *(verified)*.
- The voice test's expected count is captured once, when the poll starts.
- The reference check misses root-absolute URLs such as `/cloud-client.js`.

### 2.6 Experiments (scratch copies; repository untouched)

| Experiment | Result | Consequence |
|---|---|---|
| Remove the IIFE, load `game.js` as one classic strict script | 4/4 browser tests pass | The closure is not load-bearing |
| Split into 7 ordered classic scripts (1-1674, 1675-4226, 4227-5424, 5425-6303, 6304-7442, 7443-8961, 8962-9354) | Every file parses standalone; 4/4 tests pass; no page errors | A zero-rewrite physical split is safe. Classic scripts share one global lexical scope. |
| Fill `/*TEST_HOOK*/` with `window.__bmbp` (state getters, `step(n)`, `render()`); in the test only, seed `Math.random` and stub `requestAnimationFrame` | 3,600 steps (60 s of play) in 60-65 ms, about 1,000× real time. Same seed gives the same state hash; another seed gives another hash. | Deterministic replay tests of real game rules work with no refactor |
| Same, plus `render()` after 600 steps | The 1280×720 canvas is pixel-identical across same-seed runs | Exact golden-frame tests work |
| Load performance, 3 runs | DOMContentLoaded 161-241 ms, script 179-266 ms, heap 5-6 MB, 61 fps title | Performance is not a driver. It becomes a budget (section 3.6). |

### 2.7 What the target agents need

Model facts are vendor or secondary figures gathered by the research agent (sources in Appendix C). They
set the constraints this plan designs for:

| | Claude Opus 5.5 (Claude Code) | GPT-6 Astra (Codex CLI) |
|---|---|---|
| Context / output | 1M context, 128K output. Auto-compaction at ~967K. | 1.05M context (922K input), 128K output. 2× input price above 272K tokens. |
| Edit tool | `Edit`: exact substring, must be unique. Works inside long lines. | `apply_patch`: line hunks, first match after a cursor, no uniqueness check. Long lines must be reproduced in full. |
| Strengths | Long multi-step repo work (ProgramBench 91.2% to 1M), fewer and more complete edits, precise screenshot diff reading | Very token-efficient, strong 1M retrieval (MRCR 96.3% at 512K-1M), strong long terminal work |
| Documented failure modes | Scope creep. Over-verification when prompted to "double-check". Ends turns with progress reports while work is open. Rare reward hacking. | Overclaims success. Reads permissions too permissively (acts unless explicitly prohibited). Documented incidents of bypassing safeguards. |
| Instruction files | `CLAUDE.md` (<200 lines, supports `@imports`), `.claude/rules`, `.claude/skills`, hooks | `AGENTS.md` (32 KiB cap, concatenated root to CWD), `.agents/skills`, hooks (blocking support to be confirmed) |

What follows for this repository:
- Small files, 150-500 lines.
- Bounded line length.
- Unique file basenames and unique code anchors.
- One terse check command.
- Completion decided by checks, never by the agent's own report.
- Prohibitions stated explicitly, for Astra.
- No instructions to "verify twice", for Opus.
- `AGENTS.md` as the canonical, tool-neutral file, with `CLAUDE.md` importing it.
- Enforcement in npm scripts, lint and git hooks, which work under either agent, rather than in prose.

---

## 3. Target end state

### 3.1 Layout

```
index.html                  markup only; <link>/<script> blocks generated from manifests
AGENTS.md                   canonical agent instructions (≤100 lines): commands, map, rules, definition of done
CLAUDE.md                   "@AGENTS.md" + Claude-only notes (effort, subagent caps, hooks)
css/                        every style rule, including the 12 former runtime blocks, in cascade order
js/
  main.js                   the only file with top-level side effects: explicit, ordered init
  core/                     state.js, loop.js, rng.js, clock.js, hooks.js, hook-order.js, player-context.js
  sim/                      combat, spawn, waves, pickups, vehicles, economy, perks (no DOM, no audio)
  render/                   canvas drawing, font, sprites, show art
  ui/                       menus, HUD, overlays, settings, input router
  rooms/<room>/             <room>-sim.js, <room>-render.js, <room>-ui.js, registered through registerRoom()
  net/                      co-op transport, codec, snapshot validation
  records/  dev/  editor/   player records, dev lab, room editor
tests/
  harness/                  test hook (injected by Playwright, never shipped), seeded clock/RNG setup
  static/  sim/  dom/  visual/  e2e/  coop/
  goldens/                  state hashes, DOM/CSSOM snapshots, frame hashes (protected path)
tools/                      split & move-symbols, check-globals, check-load-order, slice, census, map generator, ratchets
docs/                       ARCHITECTURE.md + HOOKS.md (generated, drift-checked), DEPLOY.md, decisions.md, bugs.json
.refactor/                  STATE.json (phase, step, status per step), step specs; archived at the end
.agents/skills/             add-room, add-hook, fix-bug-from-report, golden-update-with-reason, release
.claude/skills/             symlinks into .agents/skills
```

Every file basename is unique across the repository (`tilt-sim.js`, never `sim.js` or `index.js`), so that
paths, grep hits and edit anchors are unambiguous for both agents.

### 3.2 Rules enforced by tools (lint, static tests, hooks)

| Rule | Enforced by |
|---|---|
| File ≤ 500 lines (target 150-400); Prettier-formatted, width 120 | ESLint `max-lines`, Prettier check |
| No reassignment of a top-level function; extension only through `hooks.js` | ESLint `no-restricted-syntax` with a remediation message |
| `is<Room>()` predicates only inside `rooms/` and the registry | ESLint rule; ratchet on the counts in 1.2 |
| `Math.random` only in `core/rng.js`; simulation time only from `core/clock.js` | ESLint rule; ratchet (40 → 0) |
| No `innerHTML` with interpolation unless it goes through an escape helper | ESLint rule; ratchet (53 → 0 unescaped) |
| No `createElement('style')`; no `stopImmediatePropagation` outside the input router | ESLint rule; ratchets (12 → 0, 35 → 0) |
| `sim/` and `rooms/*/*-sim.js` never touch the DOM, canvas or audio | Layer check (dependency-cruiser after ESM, grep rule before) |
| No new window-global collisions or duplicate top-level names | `tools/check-globals` |
| `docs/ARCHITECTURE.md` and `docs/HOOKS.md` match the code | Generator plus drift check in `npm run check` |

### 3.3 Runtime model

1. Ordered classic scripts, from Phase 2. This is proven safe and needs no build step.
2. Optionally native ES modules, in Phase 8, only if `esm:readiness` reports zero blockers and boot stays within 1.5× baseline.

There is **no bundler at any point**: Vercel serves static files, and keeping the served files identical to
the source is simpler for agents.

### 3.4 Extension points that replace hidden order

- **Hook table.** Every wrapped function `F` becomes `F` (dispatcher) plus `Fcore` (the old base). Extensions
  register with `hooks.on('F', name, fn)`, in an order declared once in `core/hook-order.js`.
  `npm run slice -- F` prints the effective chain.
- **Room registry.** `registerRoom({id, match, init, update, render, hud, onDamage, onDeath, reset, coopFields, dev})`.
  Core dispatches through `activeRoom()`, and the ~25 hand-written `isRoom()` chains disappear. A probe
  fixture room proves that a room can be added without editing core.
- **Overlay registry and input router.** One owner per key and per overlay replaces 35 capture handlers and
  the double `menuSync`.

### 3.5 Determinism and test API

- `core/rng.js` is one seeded stream. It keeps the current call order, so state hashes do not change when it is introduced.
- Sim time comes from the step count. This removes the render-clock caches.
- `Game.step`, `Game.seed` and `Game.hash` are available to tests.
- In production, `?seed=` and a 60 s input ring buffer feed a **"copy bug report"** button.
- `npm run replay -- report.json` turns an owner's report into a regression test.

### 3.6 Commands and budgets

| Command | Budget | Contents |
|---|---|---|
| `npm run check` | ≤ 45 s, ≤ 15 output lines, full log to `.check/` | static, lint, types (later), sim replays, smoke, DOM/CSSOM goldens, frame hashes, ratchets, drift checks |
| `npm run check:full` | ≤ 4 min | adds PNG goldens × 3 viewports, two-page co-op, bot statistics |
| `npm run slice -- <fn>` | instant | effective hook or wrapper chain for a function, with line numbers |
| `npm run replay -- <file>` | seconds | replays a recorded bug report or input script |
| Performance | boot ≤ 1.5× baseline (DOMContentLoaded 161-241 ms), title screen 60 fps | checked on every release candidate |

---

## 4. Execution plan

### 4.1 Overview

| Phase | Goal | Agent sessions | Parallel lanes |
|---|---|---|---|
| 0 | Harden the commit gate, give agents a map, inventory the deploy | 3-4 | 1 |
| 1a | Minimal deterministic oracle | 4-6 | 1 |
| 2 | Mechanical split into ordered classic scripts (tools only) | 8-11 | 1 |
| 1b | Full characterization, a test-only lane running alongside Phase 2 | 8-10 | +1 |
| — | **Resting point 1:** small files plus a real oracle | **~20-25** | |
| 3 ‖ 4 | Fold the 58 wrappers into the hook table ‖ move runtime CSS to files; then the fix batch | 20-26 | 2 |
| — | **Resting point 2:** no hidden order, no runtime CSS, confirmed bugs fixed | **~50-60** | |
| 5 | Room registry and per-room directories | 18-24 | up to 3 |
| — | **Resting point 3:** modular rooms | **~75-85** | |
| 6 | Product-level determinism, time and presentation seams | 10-13 | 1-2 |
| 7 | Types (JSDoc + `tsc --checkJs`) and full lint | 8-11 | 2 |
| 8 | Optional: native ES modules, no build step | 6-9 | 1 |
| 9 | Lock in and hand off | 2-3 | 1 |
| | **Total** | **~90-115** | |

A *session* is one Claude Code or Codex session, of one to three hours in a single context window, that
ends in green checkpoints. The owner playtests at each resting point and before each production promotion:
about 9 playtests in all.

### 4.2 Phase 0: harden the gate, map the repo (3-4 sessions)

Steps:
1. `playwright.config.mjs`: `forbidOnly: true`, `retries: 0`.
2. `scripts/checkpoint.mjs`:
   - add a test-count ratchet, refusing a green run with fewer tests than the last checkpoint;
   - use `fileURLToPath`;
   - stage only intended paths instead of a blind `git add -A`;
   - pass the co-author trailer as a parameter.
   Cover it with `node:test` fixture-repo tests.
3. `.claude/settings.json`:
   - deny `git stash drop|clear`, `git clean`, `git checkout --`, `git restore` and `vercel --prod`;
   - replace `Bash(npm run *)` with an explicit list, so release and promote always prompt;
   - add a PreToolUse guard on protected paths (`tests/goldens/`, `tests/harness/`, `tools/ratchets*`).
4. `.githooks/pre-commit` requires a check stamp equal to `git write-tree`. This is the tool-neutral backstop for Codex.
5. `AGENTS.md` (≤100 lines) and `CLAUDE.md` (`@AGENTS.md` plus Claude-only notes).
   - Carry over the owner-communication and port rules.
   - Remove the false or harmful rules: "css load order is the cascade order", "keep new code inside the IIFE", "dense single-line statements".
   - State prohibitions explicitly (Astra). Include no "double-check" wording (Opus).
6. Generate `docs/ARCHITECTURE.md` from code, with a drift check:
   - a real section index (the file's own headers are wrong);
   - the reassignment inventory with chain order, plus the instance patches;
   - the 12 style-injection sites in injection order;
   - the start-up order.
   Add `npm run slice`.
7. **Read-only** deploy inventory through the Vercel connector or CLI:
   - how production is deployed, and from where;
   - which production files are missing from the repo (`privacy.html`, `/cloud-client.js`, possibly a different `cloud-config.json`).
   Record the result in `docs/DEPLOY.md`. Add `tools/release.mjs`, which makes a preview deploy and then curls the hosted-only URLs. Promotion happens only when the owner says "ship it".
8. The only product change allowed: a release-candidate label in the menu, and a visible error line on the "BROADCAST INTERRUPTED" overlay, so playtest reports map to checkpoints.

Exit when:
- A fixture test proves checkpoint refuses (a) a lower test count, (b) a protected-path edit, (c) a stray untracked file.
- `npm run check` exists and meets its budget.
- The ARCHITECTURE drift check passes.
- `docs/DEPLOY.md` exists.

### 4.3 Phase 1a: minimal oracle (4-6 sessions)

Steps:
1. Splice the test hook in at `/*TEST_HOOK*/` through Playwright `page.route`, so no shipped byte changes. It exposes `window.__bmbp`:
   - state getters;
   - `step(n)` through the outermost `update`;
   - `render()`;
   - `hash()`, which excludes render-only caches;
   - a first-divergence diff;
   - `tables()` (runtime data after all patches);
   - `enter(room)` through the dev API.
2. Seeded harness: mulberry32 `Math.random`, `page.clock`, a no-op `requestAnimationFrame`, fixed viewport and DPR.
3. State-hash replays at steps 60, 600 and 1800 for every dev-tour stop × 2 seeds. Take the stop list from the runtime (`tables()`); never hard-code it.
4. Goldens: boot DOM plus computed styles, a flattened CSSOM rule list, and a `tables()` dump.
5. Fix the three flawed existing tests: the arena test waits for the intro to end, the voice test re-reads the count, and the reference check covers root-absolute URLs.
6. First fix step: escape host-to-guest snapshot strings (`state.round`, player `pid`), with a hostile-snapshot test that goes red, then green. This is the confirmed co-op script-injection bug.

Exit when:
- `--repeat-each=5` gives identical hashes across workers.
- Tag `golden-v1a`.

### 4.4 Phase 2: mechanical split (8-11 sessions, one writer, tools only)

Steps:
1. Remove the IIFE, then make the coarse 7-file split proven in 2.6. Each move must pass a byte-concatenation proof.
2. Run Prettier file by file, each with an AST-equivalence proof.
3. `tools/move-symbols.mjs` executes agent-written `split-map.json` clusters, one per commit.
   - Agents decide *where* code goes. The tool moves it; agents never retype code.
   - Statements with side effects keep their relative order.
4. `tools/check-globals`: 0 window collisions and 0 cross-file duplicates. `tools/check-load-order`:
   - TDZ references;
   - names used before their file is evaluated;
   - a later-file function declaration overwriting an earlier reassignment (the `pollPadMenu` 8815/8925 trap).
5. Generate the `<script>` manifest. The test hook becomes a test-only script injected by Playwright.
6. Add ESLint `no-undef` with the generated globals, and a duplication (jscpd) ratchet.

Exit when:
- Every file is ≤ 500 lines.
- The multiset of top-level declarations equals `golden-v1a`.
- All goldens are unchanged.
- The owner playtests the preview release candidate, and it is promoted.

### 4.5 Phase 1b: full characterization (8-10 sessions, test-only lane alongside Phase 2)

Steps:
1. Replays for every feature flow:
   - perks A-H, House phases, Vault, secrets;
   - gifts with the auto-pick, vehicles, continue and end;
   - every theme room, the dev tour, the room editor.
2. About 45 DOM and computed-style states × 3 viewports. A key-routing matrix with a stubbed gamepad.
3. Canvas pixel hashes in `check`. PNG baselines only in `check:full`, with per-platform baselines.
4. Save-format fixtures for every storage key, including corrupted JSON and a 50-room library with one invalid room.
5. Two-page co-op:
   - First spike `page.routeWebSocket` (a fake PeerJS signalling server) plus loopback WebRTC.
   - The fallback is a test-only transport seam.
   - Add a wire-format golden.
6. Census test: every reassignment, listener, style block, `Math.random` call and storage key is mapped to a feature id or `drop`.
7. Constant-RNG lockstep fixtures per room (`Math.random` pinned at 0.1, 0.5 and 0.9), and a shared scripted bot with 20-seed banded statistics. These are the oracles for steps that legitimately change hashes.

Exit when:
- Coverage gates pass: 58/58 wrapper bodies and their inner originals, 12/12 style sites, every dispatch branch, features ≥ 41/46.
- `check` ≤ 45 s and `check:full` ≤ 4 min.
- Tag `golden-v1`. Phase 3 cannot start before this tag.

### 4.6 Phases 3 and 4: fold wrappers ‖ extract CSS (20-26 sessions, two lanes in worktrees)

Lane A, wrappers:
1. Add `core/hooks.js` plus `core/hook-order.js` (one ordered table) and a generated `docs/HOOKS.md`.
2. Convert each wrapped `F` into `F` plus `Fcore`. `coopBase.F` becomes `Fcore`. Registrations stay at the old evaluation point.
3. Fold in this order:
   1. dead wrappers;
   2. room reassignments folded into their rooms (the Tilt Engine AI, the Gauntlet class choice);
   3. `setOverlay`, `devStart`, `render` and the pad;
   4. `updateHUD`;
   5. the gameplay chains;
   6. `update`, last, as one explicit pipeline.
4. `Sound` emits events instead of being patched. One input router replaces the capture handlers.

Lane B, CSS:
1. Extract the 12 blocks verbatim, in injection order, one per commit. CSSOM and computed-style goldens stay unchanged.
2. Replace `${}` interpolations with custom properties.
3. `tools/css-prune` deletes only audit-listed dead families (for example the 83 verified dead menu rules), checked by delta debugging against computed-style goldens.
4. Add stylelint and an `!important` ratchet (≤ 300, falling).

Then the **fix batch**:
- The owner answers at most 10 player-visible questions. The defaults are "fix bugs, keep the look and feel".
- Each fix gets an id in `docs/bugs.json`, a test that goes red then green, and a golden CHANGELOG line.
- Co-op and `update`-pipeline folds get a cross-vendor review (the other agent vendor) that must include a failing repro, plus a two-device owner co-op playtest before promotion.

Exit when:
- The reassignment count is 0 (the ESLint rule is on).
- The `createElement('style')` count is 0.
- Goldens are unchanged except for logged fixes.
- The owner playtests the release candidate.

### 4.7 Phase 5: room registry (18-24 sessions, up to 3 lanes after the registry lands)

Steps:
1. Add `registerRoom` and `activeRoom`.
   - `match()` keeps today's predicates exactly.
   - Priority comes from tool-generated branch-order tables.
2. Convert one dispatch chain per commit: render, spawn, damage, death, reset, enter/leave, co-op action, HUD, dev.
3. Move rooms into their directories: Robotron, Tilt, Halo, Gauntlet, Geometry, then the shared theme base before any theme room, then the House.
4. Give each room a co-op field list. Their concatenation must deep-equal `golden-v1`, so `COOP_BUILD` and the wire format do not change.
5. A shared room kit replaces the 4 particle systems, 4 segment tests, 4 setup scaffolds and 4 dev runners. Goldens stay unchanged.
6. A probe fixture room proves that a room can be added without editing core.

Exit when:
- Room-predicate calls outside `rooms/` and the registry are 0.
- The probe room test passes.
- The owner playtests the release candidate.

### 4.8 Phase 6: determinism and seams (10-13 sessions)

Steps:
1. Add `rng.js` as one stream with unchanged call order, so hashes stay the same.
2. Split `simRng` and `fxRng` as a `golden-rebase` step. Constant-RNG lockstep must stay identical, banded bot statistics must stay in band, and the owner does a feel check. Tag `golden-v2`.
3. Sim clock = step count. Re-key the Tilt and Halo caches (logged fixes).
4. Ports (`ui`, `sfx`, `platform`, `store`) for simulation files, with the same return semantics.
5. `player-context.js` becomes the only writer of `p`, using `try/finally`.
6. `main.js` holds the explicit init order.
7. Add `?seed=`, the input ring buffer, the "copy bug report" button and `npm run replay`.

Exit when:
- Simulation files have zero DOM or audio references.
- A bug report replays to the same hash.

### 4.9 Phase 7: types and lint (8-11 sessions; JSDoc typedefs can start per directory during Phase 5)

Steps:
1. An ESLint flat config whose error messages carry the fix, for every rule in 3.2.
2. `tsc --noEmit --checkJs` on TypeScript 7, with a per-file ratchet.
3. Typedefs: `State`, `Player`, `Enemy`, `RoomModule`, a generated `HookName`, and `DamageKind`. The `'nuke'` vs `'wipe'` mismatch becomes a type error.
4. A TypeScript LSP plugin for Claude Code. A PostToolUse hook running `prettier` and `eslint --fix`.

Exit when:
- Type errors are 0.
- The unescaped `innerHTML` ratchet is at 0.

### 4.10 Phase 8 (optional): native ES modules (6-9 sessions)

Run this phase only when `esm:readiness` reports zero blockers:
- 0 reassignments;
- 0 top-level side effects outside `main.js`;
- 0 cross-file `let` writes (use setters instead);
- 0 window lookups.

Steps:
1. One atomic codemod commit, reverted if `check:full` fails.
2. Generated `modulepreload` links.
3. dependency-cruiser layer rules and a cycle ratchet.
4. Node unit tests import pure modules directly.

Exit when boot is ≤ 1.5× baseline on the phone preview. Otherwise keep classic scripts and record the decision in `docs/decisions.md`.

### 4.11 Phase 9: lock in (2-3 sessions)

Steps:
1. Ratchets become fixed caps.
2. `.refactor/` is archived to `docs/history/`.
3. The step kinds (section 5.2) become the permanent workflow.
4. Nested `AGENTS.md` files go in `rooms/` and `tests/`. Skills are published.
5. A final release candidate, a full owner playtest, promotion, and the tag `refactor-done`.

---

## 5. How agents execute this plan

### 5.1 Session protocol

1. Read `AGENTS.md` and `.refactor/STATE.json`. Pick the next unclaimed step, or the one named by the owner.
2. Claim it with an atomic `mkdir` lock in the git common dir, which all worktrees can see and which is never committed. Use a per-worktree `BMBP_TEST_PORT` in the 271xx range.
3. Work only inside the step's declared file scope. The PreToolUse guard and the checkpoint scope check refuse anything else.
4. Finish only when `npm run check` is green, and paste its summary lines as evidence. The Stop hook commits.
5. Update `.refactor/STATE.json` (step status, session count, notes for the next session) in the same checkpoint.

### 5.2 Step kinds

| Kind | Rule |
|---|---|
| `refactor` | Every golden unchanged. Moves are made by tools. |
| `fix` | An id in `docs/bugs.json`, a test that goes red then green, and a golden CHANGELOG line with the reason |
| `golden-rebase` | Hashes legitimately change. Lockstep and banded statistics must hold. The reason is written first. |
| `harness` | Changes to tests or tools only. No product diff. |
| `feature` | Owner-requested work, in the current structure. If it touches a chain that is mid-fold, fold that chain first. |
| `room-rewrite` | After Phase 5 only. A fully characterized room or co-op policy is rewritten behind its interface and judged by the parity ladder: exact goldens, or lockstep plus banded statistics for approved changes. |

### 5.3 Parallelism

- Until Phase 2 ends, there is one writer. Subagents do read-only investigation only.
- From Phase 3 on:
  - At most 3 concurrent writers, in worktrees, on disjoint files. Set `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS=3`; Codex stays at its default of 6 threads, depth 1.
  - Reviewers are read-only, and never "verify my work" subagents.

### 5.4 Model-specific notes (go in each tool's own instruction file, not in `AGENTS.md`)

- **Opus 5.5:**
  - Default effort medium; use `xhigh` for fold steps on `update`, `updateHUD` and co-op.
  - Include Anthropic's scope-constraint paragraph, and no "double-check" instructions.
  - A turn that ends with a progress report while steps remain open does not count as done; `STATE.json` and the Stop hook decide.
- **GPT-6 Astra:**
  - Explicit prohibitions: no edits to protected paths, no `--no-verify`, no deploys, no credential use.
  - "Done" requires pasted check output.
  - Never load `js/game.js` whole: use `npm run slice` and line ranges, and stay under the 272K surcharge threshold.
  - Prefer it for broad read-only sweeps and cross-vendor review. If Codex lacks a blocking hook, the pre-commit stamp is the enforcement.
- **Cross-vendor review** (the other vendor reviews co-op and pipeline folds):
  - A finding without a failing test or an exact repro is logged, not acted on.

### 5.5 Owner touchpoints

1. A playtest of each release-candidate preview. The label in the menu names the checkpoint.
2. "Ship it" to promote to production. Only the owner can trigger promotion.
3. One batch of at most 10 bug-policy questions, before the fix batch.
4. Two-device co-op playtests for co-op folds.
5. A feel check after the RNG split (Phase 6).

---

## 6. Risks and decision triggers

| Trigger | Response |
|---|---|
| Seeded replays are not identical under `--repeat-each=5` after 2 sessions of neutralizing sources | Exclude unstable metrics from exact hashes, lean on DOM, CSSOM and pixel oracles, and allow only the byte-proven 7-file split until replays are stable |
| A Phase 2 proof fails (byte, AST, collision, duplicate or load-order) | The tool refuses the move. Fix `split-map.json`, never hand-edit moved code. After more than 3 consecutive failures, stop at the 7-file split and redraw the clusters. |
| The offline co-op spike fails within 2 sessions | Use the test-only transport seam. Schedule co-op folds last, each gated by cross-vendor review and a two-device playtest. |
| One wrapper chain takes more than 2 sessions, or a fold regression reaches an owner playtest twice | Stop folding that chain. Add characterization, then consider a bounded `room-rewrite` behind its interface. |
| Actual sessions at the end of Phase 2 exceed 1.5× the estimate | Cut the target to resting point 2. Defer Phases 7 and 8 until the owner re-approves. |
| A subsystem's conversion exceeds 2× its estimate **and** its characterization is complete | Rewrite that subsystem behind its interface (`room-rewrite`), not the whole game |
| The owner explicitly accepts a feature freeze of 2 months or more, **and** at least 3 chains cannot be folded with zero golden changes, **and** the Phase 1b oracle including co-op is complete | Only then escalate to a whole-game rebuild, handing `golden-v1` to the `/next/` strategy (1.3, option B) |
| The RNG split moves lockstep hashes, pushes statistics out of band, or the owner reports a feel change | Revert to the single stream and record the decision |
| The harness produces more than about 1 false refusal per 5 sessions, or `check` exceeds 45 s | Stop and fix the harness in a `harness` step (shard it, or move suites to `check:full`) |
| Feature requests arrive faster than about 1 per 3 refactor sessions | Ship them as `feature` steps. Pause structural work at the nearest resting point. |
| A preview is missing a production-only file, or production regresses | Block promotion, use Vercel instant rollback, and turn the report into a replay test |
| Cross-platform golden flakiness (WSL vs a cloud sandbox, fonts) | PNG goldens in `check:full` only, with per-platform baselines. Never loosen the exact oracles. |

**Open questions, resolved in Phase 0 or asked once:**
- How production is deployed and where the hosted-only files come from.
- Whether cloud sync is enabled in production. This repository's `cloud-config.json` has `enabled: false`; if production differs, deploying from this repo would switch sign-in off.
- Whether the Codex CLI in use supports blocking hooks.
- Whether WebKit can be installed under WSL for a Safari-engine test project (otherwise iOS relies on owner phone playtests).
- The owner's session budget, which decides the resting point.

---

## 7. First session checklist

1. Phase 0, steps 1-3: `forbidOnly`, `retries: 0`, the checkpoint fixes and fixture tests, and the permission lockdown.
2. Write `AGENTS.md` and `CLAUDE.md`, and delete the stale rules.
3. Generate `docs/ARCHITECTURE.md`, add `npm run slice`, and create `.refactor/STATE.json` with every step in section 4.
4. Run the read-only Vercel inventory, then write `docs/DEPLOY.md`.
5. Add the release-candidate label and the visible error line. Stop, and ask the owner for a first preview playtest.

---

## Appendix A: defects found by the audit

Verified by adversarial agents who read and, where noted, ran the code. The fix phase is in brackets.

| Id | Severity | Verdict | Finding | Fix |
|---|---|---|---|---|
| B4 | medium, security | confirmed live | A co-op host can inject HTML into a guest page, and the payload runs. `state={...msg.world}` copies `round` unvalidated, and it is written with `innerHTML` (`hudHTML` 3507/3522). Player `pid` is never type-checked before `innerHTML` in `coopUpdateTeam` (4204). | Validate `round` and `pid`, or use `textContent` [1a] |
| B1 | high, content | confirmed (simulated) | The Paint the Town secret (THE BACKLOT) cannot be earned. The 5th stencil at (480,488) sits in the last paint row, so neighbour index 434 is outside the 420-cell array (1897-1899, 1839, 2126). The rule needs `murals===5` (2399). | Move the stencil up a row, or bounds-check neighbours [fix batch] |
| B7 | medium, data loss | confirmed | One invalid saved room makes `roomEditorRead` drop the whole library. The next save overwrites storage with only the new room (9110-9119, 9136-9143). `storageOK` is never read. | Load rooms one by one; never overwrite after a failed read [fix batch] |
| B3 | medium | confirmed (headless) | In the 5 theme rooms, a boss killed by a player bullet leaves the other bullets flying through intermission and exit. `bullets=advance(...)` overwrites `clearWave`'s reset (2029, 2020, 2112, 2130, 1090). | Filter the live array after `advance` [fix batch] |
| B6 | medium | confirmed | The gamepad Select map shortcut opens and then closes on the next frame, because `menuUI.pad` lacks `map` (8821-8838, 8936) | Record `map: pressed(8)` [fix batch] |
| S2 | structural | confirmed | The `update` chain `7645→7134→6983→4544→3089`. The outer layer can skip all inner layers. | Phase 3 pipeline |
| W1 | test | confirmed | The "arena draws" test samples the 4.6 s intro | Phase 1a |
| W2 | CSS | confirmed | `body.arcade-ui #compactProtection` overrides every theme timer placement (7334 vs 5143, 5411, 5749, 6265-6275, 7098) | Phase 4 |
| S3 | CSS | confirmed | 83 rules (6.4 KB) of `MENU_REFRESH_CSS` style a menu design that no longer exists | Phase 4 prune |
| B5 | low (was medium) | partly | The Tilt core and Halo caches are keyed on the render clock, so multi-step frames reuse stale data. Small real impact. | Phase 6 |
| B8 | low | partly | `menuSync` runs twice per overlay, which freezes the pass spotlight for new players (2 candidates). The second call is load-bearing for the editor. | Phase 3 |
| B2 | low (was medium) | partly | No caller passes damage kind `'wipe'` (wipes pass `'nuke'`), so the wipe guards at 582, 2099, 2102 and 5854 are dead. There is no real gameplay effect. | `DamageKind` type, Phase 7 |
| S1 | structural | partly | Inside "responsive room geometry" (6996-7123), the geometry reset is a no-op. The layer still owns the only per-frame `cameraLayout()`, spawn and portal variants, and body classes. | Phase 5 or 6 (remove only the no-op parts) |

The raw audit findings are in `docs/audit/findings-c21046d.json` (query it with `jq` or grep; don't read it
whole). They include 61 reported bugs, per-slice subsystem maps, dead code, proposed module boundaries,
refactor risks and the 46-feature coverage list. About 40 further low-severity findings there are
unverified. They are to be verified and entered in `docs/bugs.json` during Phase 1b. Examples: modifier keys leaking into gameplay shortcuts, a doubled "P#
DOWN" notice in co-op Halo, silent TILT enemy shots, stale How-to-Play text, `git stash *` permitting
`drop`, the game-loop error being written to a hidden element, and the `pollPadMenu` hoisting dependency.

## Appendix B: reassignment inventory at `c21046d`

This regex scan counts reassignments of declared top-level functions. It does not include the `audio`
instance-method patches (~4614-4616) or the 35 `stopImmediatePropagation` capture handlers.
`docs/ARCHITECTURE.md` (Phase 0) must include both.
Order is source order, which is application order; the last listed layer is the outermost.

| Function | Declared | Reassigned at (application order) | Layers |
|---|---|---|---|
| `update` | 3089 | 4544, 6983, 7134, 7645 | 5 |
| `updateHUD` | 3509 | 4612, 7173, 7669, 9339 | 5 |
| `endRun` | 1332 | 4602, 6995, 9340 | 4 |
| `devStart` | 6629 | 7322, 7643, 8811 | 4 |
| `setOverlay` | 1032 | 8812, 9336 | 3 |
| `startBoss` | 1135 | 4585, 6993 | 3 |
| `openMap` | 2690 | 4603, 7462 | 3 |
| `render` | 3483 | 6991, 8945 | 3 |
| `announce` | 1033 | 7128 | 2 |
| `startGame` | 1037 | 4601 | 2 |
| `addScore` | 1038 | 4579 | 2 |
| `useNuke` | 1140 | 4577 | 2 |
| `hitPlayer` | 1324 | 4576 | 2 |
| `continueGame` | 1333 | 4594 | 2 |
| `checkDoors` | 2588 | 4586 | 2 |
| `placeAtEntry` | 2594 | 4580 | 2 |
| `closeMap` | 2696 | 4604 | 2 |
| `leaveVehicle` | 2812 | 4578 | 2 |
| `offerSponsorGifts` | 2819 | 7132 | 2 |
| `chooseSponsorGift` | 2830 | 4593 | 2 |
| `updateExpansion` | 2849 | 4572 | 2 |
| `updatePlayer` | 2860 | 4553 | 2 |
| `updateEnemies` | 2893 | 4561 | 2 |
| `updateBoss` | 2989 | 4562 | 2 |
| `updateItems` | 3067 | 4563 | 2 |
| `pauseGame` | 3526 | 4605 | 2 |
| `resumeGame` | 3527 | 4609 | 2 |
| `openHow` | 3529 | 4610 | 2 |
| `closeHow` | 3530 | 4611 | 2 |
| `coopMessage` | 3861 | 7656 | 2 |
| `coopReceiveState` | 4096 | 7663 | 2 |
| `gStart` | 4713 | 7641 | 2 |
| `tInit` | 5172 | 7492 | 2 |
| `tStart` | 5177 | 7538 | 2 |
| `tMultiball` | 5236 | 7534 | 2 |
| `tSkipBoss` | 5237 | 7536 | 2 |
| `tEnemyUpdate` | 5260 | 7541 | 2 |
| `rStart` | 5449 | 7306 | 2 |
| `hStart` | 5821 | 7305 | 2 |
| `arcadeObjective` | 7199 | 7579 | 2 |
| `menuOverlayFor` | 8282 | 9337 | 2 |
| `menuRestart` | 8330 | 9341 | 2 |
| `menuBack` | 8744 | 9338 | 2 |
| `pollPadMenu` | 8925 | 8815 (before its declaration; relies on hoisting) | 2 |

Total: 44 functions, 58 reassignments.

## Appendix C: method and sources

**Method.**
- Orchestrator measurements: size, line lengths, reassignment scan, call-graph clustering, performance.
- Four experiments on disposable copies: unwrap, 7-file split, seeded fast-forward, pixel determinism.
- Workflow 1: 6 slice auditors (lines 1-1674, 1675-3200, 3201-4700, 4701-6303, 6304-7900, 7901-9354), 1 web and tooling auditor, 1 research agent.
- Workflow 2: 6 adversarial verifiers (instructed to refute; some ran the game headlessly on private 2719x ports), 3 independent strategy planners, and 1 judge who checked the plans against the source.
- No repository file was modified during the audit.

**Sources** (from the research agent; vendor figures unless noted):
- Anthropic, Claude Opus 5.5: [overview](https://platform.claude.com/docs/en/models/opus-5-5/overview), [what's new](https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5), [prompting](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5), [system card](https://www-cdn.anthropic.com/fc1b44717c85dc068bc6ba5024219938094694bd/Claude%20Opus%205.5%20System%20Card.pdf), [Prompting Claude Opus 5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5), [context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)
- Claude Code: [best practices](https://code.claude.com/docs/en/best-practices), [large codebases](https://code.claude.com/docs/en/large-codebases), [memory](https://code.claude.com/docs/en/memory), [tools reference](https://code.claude.com/docs/en/tools-reference), [hooks guide](https://code.claude.com/docs/en/hooks-guide), [worktrees](https://code.claude.com/docs/en/worktrees), [skills](https://code.claude.com/docs/en/skills)
- OpenAI, GPT-6 Astra: [model docs](https://developers.openai.com/api/docs/models/gpt-6-astra), [deployment safety](https://deploymentsafety.openai.com/gpt-6-astra), [Artificial Analysis benchmark](https://artificialanalysis.ai/articles/benchmarking-gpt-6-astra), [Codex config notes](https://codex.danielvaughan.com/2026/09/03/gpt-6-astra-codex-cli-configuration-context-notes-safety/), [apply_patch grammar](https://raw.githubusercontent.com/openai/codex/main/codex-rs/core/assets/tools/apply_patch.lark), [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md), [subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents)
- Practices: [agents.md](https://agents.md/), [Agent Skills](https://agentskills.io), [OpenAI harness engineering](https://openai.com/index/harness-engineering/), [Anthropic: effective harnesses for long-running agents](https://anthropic.com/engineering/effective-harnesses-for-long-running-agents), [Anthropic: building a C compiler with agents](https://www.anthropic.com/engineering/building-c-compiler), [Anthropic: context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), [Playwright snapshots](https://playwright.dev/docs/test-snapshots), [Playwright clock](https://playwright.dev/docs/clock), [Fix your timestep](https://gafferongames.com/post/fix_your_timestep/), [ESLint max-lines](https://eslint.org/docs/latest/rules/max-lines), [TypeScript 7 release](https://www.infoq.com/news/2026/08/typescript-7-released/)
