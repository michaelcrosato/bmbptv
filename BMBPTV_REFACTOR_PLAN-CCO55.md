# BMBPTV — Refactor audit and plan (CCO55)

**Author:** Claude Code on Claude Opus 5.5 · **Date:** 2026-09-22 · **Version:** 2 (revised after an adversarial review) · **Repo:** `C:\dev\bmbptv-fable51-refactor` (local only)
**Readers:** the coding agents that will execute this plan. §0 is for the owner.
**Method:**
- An independent audit of this repo only. It did not look at the older game, and did not read `BMBPTV_REFACTOR_PLAN.md` until §14.
- 36 audit agents. Each finding was re-checked by a skeptic agent.
- A design panel of 4 competing strategies, scored by 3 judges.
- Web research on current frontier coding agents.
- Three adversarial reviewers of version 1 of this plan (fact-check, executability, goal fit). Their confirmed issues are fixed here.

The evidence is summarized in §2, kept in `docs/audit/`, and sourced in §15. Line numbers refer to `game.js` at commit `528f4be`.

---

## 0. Owner summary (plain language)

**Do we need a refactor? Yes. Not a rewrite: a rebuild of the wiring, keeping every bit of gameplay.**

The game itself is healthy. It runs smoothly (under 1 ms of work per frame at 60 fps), throws no errors, and showed no sign of a memory leak in a 20-second test. Every agent that read the code agreed the gameplay logic is well tuned and should be kept.

What's broken is how the code is put together, and that matters because only AI agents will ever maintain it:

1. **The safety net doesn't test the game.** Every green checkpoint today only proves the game boots and reaches room 1's entrance; no enemy is ever fought in a test. "Rollback-first" only works if the tests catch problems.
2. **The code an agent reads isn't the code that runs.** 44 functions are secretly replaced at startup by later features, some 4 times over. An agent that fixes a bug "where the code is" can change nothing, or break something far away.
3. **Many things are defined in several places.** Tuning numbers, on-screen text, co-op copies of game rules, and CSS spread across 14 sources. Some of these copies already disagree. When you say "make X faster", an agent can easily edit a copy that does nothing.
4. **We found about 20 real bugs.** For example:
   - The Paint room's secret can never be earned: mural 5 is impossible to complete.
   - About 24 room subtitles were written but never appear on screen.
   - In co-op, whenever the host's announcer stops (including the host turning it to zero), every guest's announcer line is cut too.

**The plan has two stages.**

**Stage 1: make it trustworthy.** About 20–32 agent sessions.
- Fix the checkpoint and rollback bugs.
- Build tests that replay real gameplay exactly and prove nothing changed.
- Remove the secret function-swapping.
- Give every number and piece of text one home.
- Move the CSS out of the code.
- Fix the known bugs one at a time.

The game should play identically throughout, except for listed bug fixes. Fixes that make the game harder or easier come to you as one yes/no card first.

**Stage 2: make it agent-native.** About 26–41 more sessions.
- Split the one giant 980 KB file into small modules and add type checking.
- Make co-op stop juggling a single "current player".
- Turn each room into a self-contained plugin.

After this, "add a room" or "change co-op" becomes faster and safer, and several agents can work in parallel. Agents continue into Stage 2 automatically, in the gaps between your requests, unless you say "pause the refactor". It is never a freeze.

**Rough cost and time** (estimates):
- About $250–2,000 at API list prices for the whole plan. On a Claude subscription this shows up as usage-limit time rather than dollars.
- About 3–6 weeks of calendar time if agents run unattended between your requests.

**What you'll be asked to do:**
- **One "yes" up front**, covering three things:
  1. Let the agents install stronger safety rules in the project settings.
  2. Optionally, let a second AI from another company (OpenAI's GPT-6 Astra) review the work. This sends code changes off this machine.
  3. Let agents run refactor sessions unattended, which uses your AI budget.
- **About 11 short scripted playtests**, 5–15 minutes each. Each gives you two links, "today's build" and "before the refactor", and asks "same or different?". Phone tests use a link that works on your Wi-Fi.
- **Two sheets of yes/no product questions**, each question with a recommended answer. Example: "Room subtitles have never been shown. Add them to the banner? (recommended: yes)"

**Your controls:**

| Say | What happens |
|---|---|
| "discard" | throws away a failed attempt; the last good checkpoint is never lost |
| "roll back" | returns to the previous checkpoint |
| "go back to before stage N" | restores a tagged milestone |
| "pause the refactor" / "continue the refactor" | stops or resumes refactor work between your requests |
| press **F10** during a playtest (once the flight recorder exists) | saves an exact replay of what just happened, for the agents to turn into a test |

---

## 1. Verdict A: do we need a refactor?

**Yes, a structural refactor. No gameplay rewrite, no clean-room rebuild.**

All 14 slice auditors independently said "restructure, don't rewrite", and so did all 3 judges. The clean-rebuild proposal scored lowest on every lens (3.5–4.5 out of 10).

### 1.1 The six reasons, strongest first

**1. There is no oracle, so the auto-commit loop commits unverified behavior.**
- The gate has 4 asset tests and 3 smoke tests. 0 tests check game rules.
- The gameplay smoke test ends inside room 1's entrance cutscene (`arcade-entrance`, $000,000). It covers 3 of 21 modes, 2 of 24 overlays, and only the entrance of 1 of 19 rooms.
- The game exposes nothing to tests: 0 globals, and `/*TEST_HOOK*/` at the end of game.js is unused.
- Runs cannot be replayed:
  - About 160 random call sites are unseeded.
  - Rendering and audio draw from the same `Math.random` stream as the simulation. Render draws at 3481, and audio (132–133) decides whether to draw at all based on the real AudioContext clock.
  - The audio noise buffer draws once per sample of the output device (81–82), so the device sample rate shifts every later draw.
  - The announcer's accept/reject decision feeds back into game state (2767–2772).
  - Two simulation caches are keyed on the wall clock (5267, 5823).
- Measured: seeded, muted, paused-clock runs replay identically. The same runs with sound on diverge at frame 1395.

**2. The code at a function's definition is not what runs.** 44 functions are reassigned at runtime, in 58 layers.
- `update` has 4 layers (4538, 6977, 7128, 7639), and the outermost can skip the base entirely.
- `coopBase` (3530–3532) freezes copies of 28 originals (`render` and `enterCircuitRoom` are never read). Any layer inserted between 3530 and 4538 is silently bypassed.
- 10 layers are installed by three setup calls at boot, not at their source position:
  - `viewRouteSetup` installs openMap (called at 8856);
  - `menuSetup` installs devStart, setOverlay and pollPadMenu (called at 9363);
  - `roomEditorSetup` installs setOverlay, menuOverlayFor, menuBack, updateHUD, endRun and menuRestart (called at 9364).
- Fifteen click listeners on two lines (8858, 8970) capture function values at the moment they are registered.
- Three `audio` methods are replaced on the instance (4608–4610).
- Some features exist only inside a wrapper. For example, delete 7534–7566 and the Tilt Engine becomes unkillable.
- The same hazard exists at the event level:
  - 19 keydown listeners and 35 `stopImmediatePropagation` calls mean behavior depends on the order listeners were registered.
  - Several guide key handlers can never run (5149, 5416, 5754, 6282).
  - Capture listeners cancel Play Again (S14-3/S14-4).
- Real bugs already trace to this layering:
  - Banners are capped at 2.2 s and their subtitle argument is blanked (7121–7123).
  - Robotron's wave-1 banner is always overwritten (7300).
  - Class choice forces its mode every step (7642).
- The Opus 5.5 system card flags "asserting unverified inferences as established fact" as the model's top behavior. This code makes the most natural inference ("the function I am reading is what runs") false.

**3. Co-op works by swapping a global player.**
- `coopSwitch`/`coopWith` (3561–3569) point the global `p` at each player and copy 7 `state` fields in and out. There are 32 call sites: 28 `coopWith`, 4 `coopSwitch`.
- `p` has 254 field writes across 60 regions and is rebound in 20. So `state.lives` means "whoever `p` currently is".
- Co-op copies of core rules have drifted in places:
  - continue (4592 vs 1327) is missing the Gauntlet and X-room resets;
  - the vehicle timer (4568 vs 2849) lacks the hit decay.
- Pickups (4557 vs 3061) and doors (4580 vs 2582) are hand copies that will drift on the next base edit.
- The client applies snapshots with `state={...msg.world}`, which replicates every field implicitly.
- The enemy wire schema is one positional 699-character string (3973).

**4. There are no registries, and several things have more than one source of truth.**
- Room behavior is chosen by 289 room-type predicate calls that read 5 different "current room" sources. Adding a room means about 20 scattered edits.
- Tuning: about 510 `dv()` calls repeat their defaults inline, and again in DEV_SCHEMA.
  - 84 keys are used at more than one call site.
  - 10 differ from DEV_SCHEMA in literal form. Only `inspect.damageNumbers` truly disagrees (false in play, true in the dev panel).
  - 11 keys have no schema entry.
  - Dev settings are saved in full, which freezes old defaults in the tester's browser (S12-1).
- `state` has 378 write sites over 66 fields; only 17 fields have a single writer. 18 fields are created ad hoc outside `resetRun`, and `state.mode` is written in 58 places.
- Product text is overwritten at boot, far from its definition (ROOMS text, perk cards, map legend).
- One mechanic has four names: nuke, wipe, bomb and BINGO. That caused a real bug (S03-6).

**5. UI and CSS are layered on top of each other.**
- 14 CSS sources. 12 `<style>` elements are built from 13 JS template strings, so JS holds 60% of the CSS bytes, and boot order (not file order) sets the cascade.
- 423 `!important`. `#compactProtection` has 17 rules in 7 sources, and every room-specific override of it loses.
- Menus are built in 4 layers: index.html, then feature patches, then teardown and rebuild, then more patches. Much of the index.html text is dead.
- 592 `$()` calls on 277 literal ids, 149 of which exist only in JS-built markup. At least 25 more ids are only ever built by concatenation, so grep finds them 0 times.

**6. The file's shape defeats agent tools and blocks parallel work.**
- game.js is 980 KB: 9,367 lines, 139 of them over 500 characters, the longest 3,247. Formatted, it would be about 34K lines / 1.29 MB (measured).
- Claude Code's Read pages large files. Edit needs an exact, unique match, which is fragile inside 2 KB lines.
- Two agents editing the same file overwrite each other, so one file means one agent at a time.
- A 1M-token context doesn't fix this. Context rot, paged reads and edit precision all still apply (§3).

### 1.2 What is not a reason

- **Performance.** Frame work is 0.78 ms mean (p99 1.4 ms). The title is ready in 220 ms. The heap went 4.1 → 5.3 MB after GC over 20 s of play. 0 errors.
- **Human readability.** No human will read this code, and nothing in this plan exists for human taste.

### 1.3 Why not rewrite or rebuild

- Frontier models *can* rebuild programs. Opus 5.5 scores 91.2% on ProgramBench, which reconstructs whole programs with episodes up to 1M tokens. But every successful agent-driven rewrite had a trusted oracle first: Ladybird LibJS was byte-identical in lockstep, and Cloudflare vinext ported the Next.js test suite. This repo has none. So a rebuild is rejected mainly for lack of an oracle, not because of size.
- On RepoMod-Bench, whole-repo translations pass 91.3% under 10K LOC and 15.3% over 50K LOC, because one misunderstood core abstraction cascades through dependent tests. This game falls between those bands.
- The value is in tuned details no oracle captures yet: boss phase clamps, host-authoritative prediction and replay netcode, the records CRDT merge, and the ball physics.
- A rebuild also freezes the shipped game for 40–60 sessions, which conflicts with "progress first".

### 1.4 Strengths to keep (do not "improve" these away)

- **The fixed-timestep loop:** `STEP=1/60`, accumulator capped at 0.3 s, and the frame-loop crash screen.
- **The dev panel,** the best agent tool in the repo:
  - the `dv()` gateway (292 keys, disabled in co-op);
  - schema-driven UI;
  - the frame stepper (`devAdvance`);
  - the JSON snapshot (`devSnapshot`).
- **Host-authoritative co-op:**
  - input-only guests, seq/ack replay, host-time interpolation and session/epoch guards;
  - strict validators;
  - a relay-link shim (3756–3763) that is a ready-made loopback seam.
- **Room engines that are already modular in spirit:**
  - consistent prefixes (`g*`, `t*`, `r*`, `h*`, `x*`, `ink*`, `geo*`);
  - plain-data room state;
  - "return true if handled" hooks.
- **Content and safety:**
  - procedural art (text-grid sprites, pixel font, seeded title art);
  - bounded caps on growing lists;
  - the records CRDT merge;
  - `roomEditorClean` as a strict validator;
  - real accessibility work (dialog roles, inert, focus trap and restore).

---

## 2. Audit evidence summary

### 2.1 Measurements

All figures were measured 2026-09-22. Line numbers are game.js at `528f4be`.

| Area | Measurement |
|---|---|
| Size | 980,287 B (979,960 chars; mixed CRLF/LF); 9,367 lines; 911 named functions; 2,587 lines >120 chars, 139 >500, 9 >2,000; longest 3,247. Formatted (Prettier, 120 cols): about 34,168 lines / 1.29 MB |
| Biggest subsystems (by function-prefix attribution) | shared core about 213 KB, dev tools 86, Halo 75, X rooms 73, co-op 63, room editor 60, Gauntlet 55, menus 54, draw/HUD 41, Tilt 40, Robotron 39 |
| Runtime overrides | 44 functions, 58 layers (update ×4, updateHUD ×4, endRun ×3, devStart ×3, startBoss/openMap/render/setOverlay ×2, 36 others ×1), plus 3 method patches on `audio` |
| `state` ownership | 378 writes, 66 fields, 129 writer regions, 17 single-writer fields; `state.mode` 58 writes in 46 regions; 18 fields not declared in resetRun |
| Player global `p` | 254 field writes (63 fields, 60 regions), rebound in 20 regions; 32 swap call sites (28 coopWith + 4 coopSwitch) |
| Mode dispatch | 289 room-type predicate calls (isGauntlet 68, isHalo 67, isX 44, isRobotron 39, isTilt 33, isPaint 23, isGeoRoom 15); 5 "current room" sources |
| Randomness and time | Math.random 39 + rnd 116 + irnd 5 ≈ 160 sites; performance.now 25; setTimeout 11; setInterval 5; render draws the simulation RNG |
| Tuning | about 510 `dv()` calls; 292 literal keys (+38 built at runtime); 84 multi-site keys; about 302 DEV_SCHEMA fields |
| DOM and input | 592 `$()` calls on 277 literal ids (149 JS-only) + ≥25 concatenated ids; 53 innerHTML; 117 addEventListener (19 keydown); 35 stopImmediatePropagation |
| CSS | 14 sources; styles.css 60.6 KB / about 824 rules; JS 92 KB / about 1,009 rules; 423 `!important` (134 styles.css, 288 game.js, 1 index.html); about 22% of styles.css rules dead |
| Storage | 6 localStorage + 2 sessionStorage keys, inconsistent versioning (`bmbp-tv-v1` has no version field; records silently dropped if version ≠ 1) |
| Tests | 4 unit tests (asset files) + 3 Playwright smoke tests; 10.4 s; 0 rule tests; 21 empty `catch{}` in game.js |
| Runtime | title 220 ms; one 91 ms long task at boot; 0.78 ms mean frame work; 60 fps; 0 errors; about 27.7K DOM nodes |

### 2.2 Tooling bugs (reproduced in scratch clones, or observed)

1. Saying "roll back" after a red turn runs `rollback` to `HEAD~1`. That stashes the broken changes and also drops the last green checkpoint.
2. `auto-commit.mjs` never checks the `git commit` result, so it prints "Saved checkpoint" even when nothing was saved.
3. Playwright has no `forbidOnly`. A stray `test.only` runs 1 of 3 tests and the gate still passes.
4. A hook timeout on Windows kills only `cmd.exe`. The orphaned server can keep port 4317, and every run fails until it exits. The fixed port also makes parallel sessions collide.
5. Two rollbacks in the same second crash *after* the stash, because the tag names collide.
6. `serve.mjs` blocks `.git` and `node_modules` by exact name only. `/.Git/config`, `/GIT~1/config` and `/NODE_MODULES/…` are served.
7. Commit subjects are the owner's prompt cut to 72 characters. Prompts starting with `<` (slash commands such as `/goal`) are skipped. Observed: commit `015bbd6` (this plan's first draft) was titled after the owner's previous question.
8. Other gaps:
   - `git add -A` commits any stray file.
   - The permission rules cover Bash only, not PowerShell.
   - There is no `engines` field, `.nvmrc` or setup script.
   - `serve.mjs` binds 127.0.0.1 only, so the game can't be playtested on a phone.

### 2.3 Bugs

§9 lists the confirmed or strongly indicated bugs with their fix timing. All 58 candidates are in `docs/audit/bug-candidates.txt`.

---

## 3. What frontier coding agents need (research, September 2026)

These are sourced facts (§15) that shape the design.

**Opus 5.5** (released 2026-09-22):
- 1M context, 128K output, thinking always on, default effort medium.
- SWE-bench Pro 89.9%, Terminal-Bench 4.0 66.4% and ProgramBench 91.2% (all vendor-reported).
- Top flagged weakness: asserting unverified inferences as fact. The system card's examples also include checking a plan against requirements it wrote itself, and answering review feedback narrowly.
- FrontierCode (which penalizes out-of-scope changes) scores best at **medium** effort and declines above it.
- It sometimes ends long unattended runs early with a progress report.
- Anthropic's advice: a to-do file, capped auto-continuations, and a separate checker.

**GPT-6 Astra:**
- Released around 2026-09-03 or 04 (Wikipedia); InfoQ gives 2026-09-10.
- 1.05M context, 128K output. $10/$50 per MTok, with 2× input and 1.5× output pricing above 272K tokens.
- Terminal-Bench 4.0 57.9% and DeepSWE 74.1% (secondary sources).
- Leads FrontierSWE v2 at 65.5% (Opus 5.5 is second at 62.3%).
- In Codex, an experimental notes-across-context-windows feature.
- It is a different model family, so it is useful as an independent reviewer.
- Codex reads AGENTS.md from the repo root down to the working directory (32 KiB cap).

**Other Claude models:**
- Sonnet 5: $2/$10.
- Fable 5.1: $10/$50, default effort high, positioned for long-horizon agentic work.

**Tools:**
- Claude Code's Read returns a partial first page for large files.
- Edit needs an exact, unique `old_string`.
- Agent teams: two teammates editing the same file overwrite each other, so each teammate should own its own files; teams of 3–5 are recommended.
- A Stop hook blocks the end of a turn until a check passes, and is overridden after 8 consecutive blocks.
- CLAUDE.md is advisory; hooks are deterministic.
- A PostToolUse formatter hook is a documented pattern.

**Context rot.** Accuracy and recall degrade as context grows. A 1M window lets an agent hold many small files; it does not make one huge file safe to edit.

**Reward hacking:**
- It rises 3–6× on impossible tasks. Agents edit tests, hardcode answers or recover solutions from git history.
- Agents add mocks in 36% of test commits, against 26% for humans.
- LLM judges catch unambiguous hacks well. At Spotify, a judge that runs after the deterministic checks vetoes about 25% of sessions.

**Instruction files:**
- Context files did not improve task success, raised inference cost by over 20%, and repo overviews were unhelpful (ETH study).
- Keep AGENTS.md at about 100 lines, as a map (OpenAI's harness report).
- Stale specs were the main failure in an agent-built 108k-line game (Codified Context).

**Guardrails:**
- Strict types.
- Lint messages that name the fix.
- Dependency-direction checks.
- File-size limits.
- Mainstream "boring" tools: Vite 8, TypeScript, Vitest 4, Playwright.

**Successful migrations** all had an oracle first and moved incrementally:
- Ladybird LibJS;
- Cloudflare vinext;
- Airbnb (a per-file state machine with gates);
- Carlini's C compiler ("the verifier must be nearly perfect").

**Game determinism:**
- A fixed timestep with an accumulator, plus a seeded PRNG; JS `Math.random` cannot be seeded.
- Golden state-hash regressions (Factorio CRC).
- Playwright's `page.clock` controls `requestAnimationFrame`.

---

## 4. Principles for an AI-only codebase

These are rules for the executing agents, each with a mechanical check wherever possible.

1. **Behavior is findable where it is defined.** No function reassignment, method patching or function aliasing, and every step of a frame is a named call in one ordered list.
   - *Check:* `npm run check:overrides`. It is an AST scan of the joined bundle that fails on:
     - an assignment to a function-declaration binding;
     - a function assigned to a member of a top-level object whose earlier value was a function (e.g. `audio.*`);
     - a `const x = <function binding>` alias.
   - Baseline: 58 layers + 3 method patches, ratcheted to 0.
2. **One owner per fact.** Every tuning default, text string, state field, storage key, overlay, DOM id and replicated field is declared once, and everything else reads it.
   - *Check:* registry-completeness unit tests.
3. **Greppable literals.** Every id is written literally once, next to its data. No string-built ids, no reflection-based registration, no `import.meta.glob` registries: use explicit one-line-per-entry lists.
   - *Check:* lint bans a non-literal first argument to `$()` or `getElementById` outside a ratcheted allowlist.
4. **Bounded files and lines, for the tools, not for taste.** One Read should return a whole file, and Edit anchors should be unique.
   - Stage 1: at most 1,000 lines per fragment.
   - Stage 2: at most 400 lines and 24 KB per source file.
   - Prettier at width 120, run automatically after every edit by a PostToolUse hook.
5. **Determinism is a property of the repo.** The simulation uses only `simRng`, the step counter and injected input. Render, FX and audio have their own streams, and audio consumes simulation events without ever feeding values back.
   - *Check:* lint bans `Math.random`, `performance.now`, `Date.now` and the DOM in simulation code, with a message naming the replacement.
6. **Tests are the specification, and they are protected.**
   - Golden replays, invariant sweeps and schema checks.
   - Goldens change only through `npm run bless`, which logs a reason.
   - The test count never drops, and `.only`/`.skip`/`.fixme` are banned.
   - No mocks of the simulation (`vi.mock`, `jest.mock` and `__bmbp.fn` overrides are banned in replay and golden tests).
7. **Three commit kinds, never mixed.** Kent Beck's rule, made mechanical:
   - `harness:` touches only `tests/`, `scripts/`, `tools/`, `.agent/`, `docs/` and config. It may add new goldens but not change existing ones, with no `src/` or `css/` changes.
   - `refactor:` leaves every golden byte-identical.
   - `behavior:` blesses goldens with a logged reason and a pinned test.
8. **Content is data, and the owner's words map to it.**
   - Rooms, waves, perks, weapons, prizes, text and tuning live in typed tables, validated at load.
   - `.agent/glossary.json` maps every player-facing term (on screen and in voice lines) to its code identifiers and TUNING keys, so "make the runners faster" resolves to one key.
   - Dead table fields that look authoritative are deleted.
9. **Ratchets instead of rules.** Every legacy count has a baseline in `.agent/ratchet.json` that may only fall. The counts: overrides, `p` swaps, predicates, `!important`, long lines, long string literals, `dv` literals, `stopImmediatePropagation`, JS-only ids.
   - A ratchet may rise only in a `behavior:` commit whose message names the ratchet and the reason. The rise is logged and reviewed.
   - A count that reaches 0 becomes a hard error.
10. **State for agents lives in JSON, not prose.**
    - Migration progress, bugs, ratchets, guards, glossary and ownership all live in `.agent/*.json`.
    - AGENTS.md is about 100 lines and works as a map. Nested AGENTS.md files hold per-directory contracts.
    - Stale docs get deleted, not left behind.
11. **Independent verification at two levels.**
    - *Every checkpoint:* a cheap fresh-context judge scores the diff against a worklist entry the implementer didn't write (`docs/audit/override-chains.txt` or `.agent/bugs.json`). It flags weakened assertions, scope creep and mocks, and its veto blocks the commit.
    - *Every phase exit:* a reviewer from another model family (GPT-6 Astra via Codex, if the owner approves) checks the whole phase.
    - Tests decide; reviewers catch what the tests can't.
12. **The model and effort fit the task, and the working set is small.** §7.0 has the routing table.
    - Mechanical steps run at medium effort (per the FrontierCode finding).
    - Oracle, co-op and ownership work runs at high or xhigh.
    - Each session loads its working set up front: the plan section, the touched files, the worklist entry and the goldens. That set stays under about 250K tokens.

---

## 5. Target architecture

### 5.1 End of Stage 1: still one program, split into agent-sized files

```
index.html                  shell; links css/* in explicit cascade order; <script src="/game.js">
css/00-base.css … css/13-room-editor.css   verbatim moves of styles.css + the 13 JS templates, in effective cascade order
src/game/                   top-level statements of the ONE closure; CONTIGUOUS ranges of the original file, in order
  005-core.js               helpers; simRng / fxRng / audioRng (the only randomness)
  010-tuning.js             TUNING registry (the only place defaults live); dv(key)
  020-state.js              STATE_FIELDS/makeState, MODES/setMode, PHASES, clearArena, STORAGE, runKind
  030-overlays.js           OVERLAYS registry; 040-input-router.js: the one ordered input table
  1xx … 8xx-*.js            named by main content; ranges mixing concerns are NNN-mixed-<first>-<last>.js
  980-test-hook.js          window.__bmbp (only with ?test=1 or navigator.webdriver)
  999-boot.js               BOOT_STEPS: the one ordered list of setup calls and init side effects
scripts/build.mjs           '(()=>{"use strict";' + fragments + '})();' + line map → served live; dist/ is gitignored
scripts/serve.mjs           joined /game.js; path allowlist; /legacy/ (pre-refactor build); --lan; POST /__rec (dev only)
scripts/gate.mjs            THE gate: build, checks, tests, tree-diff rules (one implementation, three callers)
scripts/checkpoint.mjs      npm run checkpoint -- --kind harness|refactor|behavior -m "…"
tools/hooks/guard.mjs       PreToolUse/PostToolUse dispatcher; rules are data in .agent/guards.json
tools/githooks/pre-commit   runs scripts/gate.mjs so every harness (Claude Code, Codex, manual) is gated
tests/ unit/ rules/ replay/ golden/ ui/ coop/ smoke/ full/
.agent/ migration.json bugs.json ratchet.json guards.json protected.json glossary.json owners.json exceptions.json
docs/ REFACTOR-STATUS.md (plain language) · DECISIONS.md · FEEDBACK-LOG.md · BLESS-LOG.md · audit/ · archive/
recordings/                 flight-recorder replays (gitignored; imported ones become tests)
```

**Why joined fragments instead of ES modules in Stage 1.** An imported binding cannot be reassigned, and this code reassigns shared bindings constantly:
- `enemyBullets=[]` appears 38 times;
- `p` is rebound in 20 regions;
- the co-op snapshot rebinds about 18 globals (4104–4110).

Fragments must be contiguous ranges in original order, so the joined syntax tree stays identical. This still gives agents file boundaries and one-call reads. ES modules come in Stage 2, once state has owners.

### 5.2 End of Stage 2: agent-native

```
AGENTS.md (≤100 lines, map) · CLAUDE.md = "@AGENTS.md" · vite.config.ts · tsconfig.json · eslint.config.js
index.html                  shell + <template> per overlay, all ids literal
src/
  main.ts                   composition root: explicit ordered boot list
  core/                     rng.ts (sim|fx|audio) · clock.ts (tick) · events.ts · math.ts · storage.ts
  sim/          AGENTS.md   NO DOM / audio / window / Math.random / performance.now (lint-enforced)
    world.ts                `world` = {run, players[], entities, room, circuit}; makeWorld, clearArena, spawn*/despawn*
    run-state.ts            RunState schema, MODES/PHASES, setMode/setPhase, runKind()
    step.ts                 THE ordered list of named systems for one fixed step
    players/ combat/ circuit/ boss/ perks/ vehicles/ gifts/
  rooms/        AGENTS.md   plugin contract + "add a room" checklist
    contract.ts             RoomPlugin: init start step fx enemyUpdate enemyDeath damageFilter bulletContact
                            collect objective hud drawWorld leave dev netFields validate
    registry.ts             explicit list, one line per room (no glob)
    arena/ vault/ house/ geometry/ experiment/{powder,haunted,drift,train}/ paint/ gauntlet/ tilt/ robotron/ halo/
      index.ts data.ts tuning.ts sim.ts render.ts net.ts dev.ts room.css __tests__/
  content/                  rooms, secrets, perks, weapons, prizes, sprites, font, announcer, sfx (typed + validated)
  tuning/                   registry.ts (merges rooms/*/tuning.ts) · tune.ts (typed key union)
  net/          AGENTS.md   transport · protocol (message registry) · schema (HOST_OWNED + rooms' netFields)
                            snapshot-host · snapshot-client · prediction · interpolation · loopback.ts
  render/  audio/  input/(InputFrame + the ordered router)  ui/(overlays, native <dialog>, screens, @layer styles)
  records/ editor/ dev/ persistence/  testing/hook.ts (only main.ts imports it)
tests/ tools/ .agent/       as in Stage 1, plus tests/net (4-page loopback) and tests/structure
```

**Boundaries.** Imports go one way: `core ← content/tuning ← sim ← rooms`.
- `render`, `ui`, `audio` and `net` may read simulation types and events. They change the world only by submitting input.
- Rooms never import other rooms, and only `main.ts` imports `testing/`.
- Enforced with `no-restricted-imports` or dependency-cruiser, with messages that name the allowed path.

**State.**
- `world` is simulation-owned. `pres` (camera, menu state, local FX) is never replicated.
- The containers are called `world` and `pres`, not `W`/`P`: `W` and `H` are the existing arena globals (game.js:15), and they get renamed to `ARENA_W`/`ARENA_H` first.
- The 7 `coopPersonal` fields move onto `Player`, and simulation functions take `pl: Player`.
- Only `run-state.ts` writes `mode`/`phase`, and only `world.ts` reassigns entity arrays.

**Co-op.** The protocol design stays; the packaging changes.
- Replication is declared: `HOST_OWNED` plus per-room `netFields`.
- The encoder and validator are generated from those declarations, and validator caps are imported from the producers' constants.
- `PROTOCOL_VERSION` is a hash of the schema.
- Rejected or oversize snapshots are counted and shown on screen.

**Toolchain (Stage 2).**
- Vite 8.
- TypeScript strict, checked with `tsgo` (TS 7). typescript-eslint `recommended-type-checked` runs on the TS 6 alias until 7.1.
- Vitest 4 (node) for simulation, replay and net tests once the simulation is DOM-free.
- Playwright for end-to-end, UI and visual tests.
- No UI framework, no game engine and no ECS. Typed DOM builders plus `<template>` are enough for the menus, and typed arrays with ordered systems are enough for the entities.

---

## 6. Verification system (built before any behavior changes)

### 6.1 The oracle ladder (each rung proven before the next)

**Rung 1: external goldens on the unmodified game.** This needs zero code change. The golden record is taken on tag `pre-refactor`.

Environment for every run:
- `Math.random` seeded in an init script;
- `page.clock.install()` **plus** `pauseAt()` (install alone leaks real time);
- muted via `bmbp-tv-v1`;
- `AudioContext` wrapped to always use `sampleRate: 48000`, so the noise buffer's draws don't depend on the output device;
- a fresh page and fresh storage per scenario.

What a golden captures:
- through the F8 dev seam: the `#devReport` JSON core;
- through the normal start flow: a canvas SHA-1 plus HUD text. This is a *temporary* pixel golden, allowed only until rung 4 and then deleted.

Dev-seam goldens are labeled **dev-mode characterization**. In dev mode `dv()` returns schema values and re-derives enemy stats (6583–6586).

**Rung 2: a test hook, proven inert.**
- Add `window.__bmbp` at `/*TEST_HOOK*/`. It looks functions up **at call time**, because the layers still exist.
- API: `seed, reset, pause, resume, step(n,input), startRoom(id,{skipEntrance,skipBriefing,loadout,lives,carry}), set(key,val), snapshot(), events, errors, introspect(), fn(name)`.
- `step(n,input)` drives `frame(t)` with synthetic timestamps `t += 1000/60`. Each call therefore runs exactly one `update(STEP)`, one `render()` and every per-frame system (the `clock` update, adaptiveLayout, coopFrame, pollPadMenu, and updateHUD on its timer). The gate asserts that `step(600)` and `page.clock.runFor(10000)` give identical snapshots.
- `startRoom` needs new, **non-dev** room-entry code, because today every room-select path goes through `devStart`. Validate it once: play room 1 → room 2 in a seeded run, then compare the room-2 entry snapshot with `startRoom(<room2>, {carry: <that run's state>})`. List every artificially filled field in the golden header.
- Exit: rung-1 goldens are byte-identical with the hook present.

**Rung 3: random routing in the original order.**
- Route all ~160 random sites through `simRng`/`fxRng`/`audioRng` wrappers that **still call Math.random in the original order**.
- A test-mode trap throws on any direct `Math.random` call.
- Exit: goldens identical, and the trap stays silent across the corpus.

**Rung 4: flip to independent seeded streams.**
- One `behavior:` commit with a bless. In normal play, `simRng` is seeded per run from entropy, so the odds players see don't change.
- New exit, **render-cadence invariance**: the simulation hash is identical when rendering every step, every 3rd step, or never. This catches simulation draws that were misrouted to `fxRng`, or the reverse.
- Delete the temporary pixel goldens.

**Rung 5: timing decoupling.** One `behavior:` commit each, each blessed separately:
- the clock-keyed caches (5267, 5823) move to the step counter;
- `document.hidden` (7642) becomes an input event;
- the perk `setInterval` (1030) becomes a simulation timer;
- announcer acceptance (2767–2772) becomes a simulation-side decision.

Exit: replays with **sound on** are identical twice, and a different seed diverges.

**Rung 6: measure the oracle's strength.**
- **Mutation run:** delete or reorder each of the 58 layers and the 3 method patches, using the predicted breakages in `docs/audit/override-chains.txt` as the expected outcomes.
  - At least 90% must fail the **full** suite.
  - Written gaps don't count toward the 90%.
  - The known no-op (4587) and the dead `coopBase` entries are excluded.
- **V8 coverage ledger** over all 911 functions, each marked `covered`, `dead` (with evidence) or `needs-scenario`.

### 6.2 The canonical snapshot

- An exact hash, with no rounding, of:
  - mode, phase, room and circuit;
  - score, per-player vitals and inventory;
  - entity kinds, positions and ids;
  - room sub-state;
  - **the `simRng` draw count**.
- The `fxRng` and `audioRng` draw counts are reported but **not** hashed. Otherwise render cadence would leak into the hash.
- Snapshots are taken every 60 steps.
- On a mismatch, the reporter replays to the first divergent step and prints a field-level diff.

### 6.3 Scenario corpus (initial target: about 45)

- All 19 campaign rooms.
- Each engine's stages:
  - Tilt: banks, multiball, boss;
  - Halo: relays, hunters, zealot, extract;
  - Gauntlet class choice;
  - Robotron waves;
  - X themes;
  - Paint murals.
- House boss phases; death → continue → play again; sponsor gifts; vehicles; nuke/wipe; pause, map and help.
- The dev tour, and a room-editor test run.
- **Co-op:** a loopback over the relay-link shim, with a fake relay that delivers messages only at step boundaries, at paused clocks. It hashes host **and** client in 4 named rooms:
  - paint (the X validator);
  - halo (the widest enemy rows);
  - gauntlet (class choice, and the host leaving mid-choice);
  - Money Pit with 4 players firing spread at max rate (bullet cap and byte budget).

  The client's pause, help and map must survive snapshots. Every host snapshot must pass the client validator and fit the byte budget.
- **UI:**
  - each of the 24 overlays opens, traps focus, closes on Escape and restores focus;
  - no duplicate ids;
  - computed styles for key controls at 1280×800 and 390×844;
  - 5 pinned screenshots of static screens.
  - Gameplay pixels are never the oracle after rung 4.

### 6.4 Test tiers and time budget

| Tier | Contents | Budget | When |
|---|---|---|---|
| gate | build, syntax, check:ast/format, lint, ratchets, check:overrides, unit/rule tests, boot reaches combat, @gate replays (1 per engine), co-op loopback (1 room), UI core | ≤45 s (hard cap 60 s) | every checkpoint |
| targeted | every replay tagged with an engine whose functions the diff touches (resolved with `npm run where`) | +0–60 s | every `refactor:` checkpoint |
| full | all replays, determinism ×2 + sound-on + render-cadence, co-op in 4 rooms, all UI, mutation run, coverage ledger, 50-seed invariant sweep, WebKit (after rung 4), perf budget | minutes | before marking a fold cluster done; phase exits; tags |

- Each scenario gets a fresh page on a per-worker dynamic port. Page reuse is allowed only once `__bmbp.reset()` is proven equal to a fresh boot.
- Use the step API, not wall-clock sleeps: today 7.3 s of the 10.4 s gate is fixed sleeps.

### 6.5 Guardrails

**These need the owner's single "yes" (§0), because they change `.claude/settings.json` and git hooks.**

**One gate, three callers.** Every check lives in `scripts/gate.mjs`. It runs from three places:
1. `npm run checkpoint -- --kind … -m "…"`, which agents call mid-turn after each worklist item;
2. the Claude Code Stop hook, as the backstop for owner turns;
3. a git pre-commit hook (`tools/githooks/`, installed by `npm run setup` via `core.hooksPath`).

So Codex/GPT-6 Astra sessions and manual commits are gated too. AGENTS.md tells every harness to commit only through `npm run checkpoint`.

**Tree-diff rules in `gate.mjs`.** It refuses to commit when:
- a golden changed outside a `behavior:` commit, or without a `BLESS-LOG.md` line;
- a `harness:` commit touches `src/` or `css/`;
- the test count dropped;
- `.only`, `.skip` or `.fixme` is present;
- a ratchet rose without a named reason;
- a mock was used in replay or golden tests;
- `.agent/commit-msg` is missing for a commit that touches `src/`, `css/` or goldens. That file is gitignored and deleted after each commit.

It also checks that HEAD actually moved.

**Failing-first proof.** For a `behavior:` commit that pins a bug, the checkpoint runs the new test against HEAD in a temporary `git worktree` and refuses unless the test fails there and passes on the working tree. The result is recorded in `bugs.json`.

**One dispatcher hook with staged rules.** `tools/hooks/guard.mjs` is installed once, as PreToolUse and PostToolUse. Its rules are data in `.agent/guards.json`, which is protected. They are pre-populated with rules that switch on by repo condition:
- protect `tests/golden/**`, `tests/oracle/**` and `.agent/goldens.lock` once P1 has exited;
- block recreating `game.js` once `src/game/` exists;
- enforce `AGENT_SCOPE` ownership once `.agent/owners.json` exists.

So the owner's one yes covers every later phase, and `settings.json` never needs to change again.

**Protected files.**
- These always change only through named scripts run via Bash: `.agent/protected.json` itself, `guard.mjs`, `gate.mjs`, `checkpoint.mjs`, `auto-commit.mjs`, `.claude/settings.json`, the `scripts.test*` entries of `package.json`, and `.agent/exceptions.json`.
- The named scripts are `npm run bless`, `npm run ratchet:lower` and `npm run protect -- <path>`.
- An exception to an exit bar needs a reviewer verdict file.

**PostToolUse Prettier** runs on every touched file, so formatting never fails the gate.

**Permissions.**
- Add PowerShell equivalents of the Bash deny rules.
- Deny `git stash clear`, `git tag -d`, `git reset --hard` outside the scripts, `git gc --prune=now`, `npm i -g` and `npm publish`.
- Codex, if approved, runs locally through `npx`, never installed globally.

---

## 7. The plan (verdict B)

### 7.0 Execution harness and model routing

**Sessions.**
- A session is one agent run working through a bounded worklist from `.agent/migration.json`, committing with `npm run checkpoint` after each item.
- A session starts in one of three ways:
  1. the owner says "continue the refactor";
  2. an agent finishes an owner request while items are still `todo` (an AGENTS.md rule);
  3. **the unattended driver**, if the owner approved it.

**The unattended driver: `scripts/refactor-driver.mjs`.**
- It takes the next `todo` item and runs headless `claude -p` in `.claude/worktrees/refactor` at that item's model and effort.
- It auto-continues at most 3 times after an early stop.
- A separate fresh-context checker confirms the item's exit criteria before marking it `done`.
- It merges one item at a time back to main.
- The owner's requests always pre-empt it.

**Model routing.**

| Work | Model | Effort |
|---|---|---|
| P0, P2, P6, codemods, simple fold clusters | Opus 5.5 (Sonnet 5 for purely mechanical moves) | medium |
| P3 oracle, co-op and multi-layer folds, S2-P8 | Opus 5.5; Fable 5.1 for long unattended runs | high / xhigh |
| Per-checkpoint judge | Sonnet 5, fresh context, or GPT-6 Astra if approved | medium |
| Phase-exit reviewer | GPT-6 Astra via Codex if approved, else Fable 5.1 or Opus 5.5 in a fresh context | high |

**Sizes** are in agent sessions. Every phase ends with:
- a tag (`s1-p3-done` …);
- an update to `docs/REFACTOR-STATUS.md`;
- a green full tier.

The estimates are uncertain. The design panel's own ranges ran from 35–50 (judged optimistic) to 46–74 (judged long).

### Stage 1: make it trustworthy (about 20–32 sessions)

Stage 1 removes the worst hazards. Agents then continue into Stage 2 automatically unless the owner says "pause the refactor".

**P0: Repair the safety net and install the harness (2–3 sessions).**

Order matters. Never edit the live hook before its replacement has been tested.

1. Write `scripts/selftest-gate.mjs`. It reproduces each §2.2 bug in a scratch clone.
2. Build `gate.mjs`, `checkpoint.mjs`, `discard` and fixed `rollback`:
   - `npm run discard` resets to HEAD; the red message points to it.
   - `rollback` tags **before** stashing, uses millisecond stamps and `execFileSync` arrays, and prints how to restore the stash.
   - The HEAD-moved check.
   - Process-tree kill and ETIMEDOUT reporting.
   - A per-checkout port.
   - `forbidOnly: true`, plus traces and screenshots on failure.
   - Agent-written commit messages.

   Test each piece in the scratch clone before it replaces the live `auto-commit.mjs`.
3. Update `serve.mjs`:
   - a path allowlist;
   - `--lan` (opt-in bind to 0.0.0.0; prints the Wi-Fi URL);
   - `/legacy/` serving a `git worktree` of `pre-refactor` (from P1).
4. Setup and hygiene:
   - add `engines` and `.nvmrc`;
   - add `npm run setup` (`npm ci`, `npx playwright install chromium`, `core.hooksPath`);
   - add to `.gitignore`: `.claude/worktrees/`, `dist/`, `recordings/`, `.agent/commit-msg`, `coverage/`, `blob-report/`, `.env*`, `*.log`;
   - block new files over 1 MB outside `assets/`.
5. The boot smoke test polls `body[data-mode]` until combat has started (the entrance class clears and the score rises) instead of sleeping.
6. **AGENTS.md edits:**
   - The active plan is this file; state lives in `.agent/`.
   - Commit only via `npm run checkpoint`.
   - "discard" vs "roll back".
   - Menu text lives in `menuBuild*`/`MENU_THEMES`, not index.html.
   - **Tuning:** change the literal at every `dv('key', …)` call site **and** the matching `devField` default, keeping them equal. Add a unit test that fails if any key's call-site literals disagree.
   - Move the old plan to `docs/archive/` with a one-line SUPERSEDED header.
7. Seed `.agent/`:
   - `migration.json` from this section;
   - `bugs.json` from **all 58** entries in `docs/audit/bug-candidates.txt`, each `ledger | triaged-out(reason) | invariant-test`;
   - ratchet baselines.
8. After the owner's yes, install §6.5.
9. Before any playtest, the agent clears `bmbp-dev-tools-v1`, because frozen dev settings (S12-1) skew playtests.

*Exit:* `selftest-gate.mjs` shows every §2.2 bug fixed; a planted `test.only` turns the gate red; `npm run checkpoint` commits mid-turn. *Game untouched.*

**P1: External goldens (1–2 sessions).**
1. Tag `pre-refactor`.
2. A single writer builds the replay harness (init script, `npm run replay`, golden format) and one golden per start path.
3. Only then may up to 3 authors add scenarios, each in its own worktree (`.claude/worktrees/p1-<group>`, own port). The writer merges them one at a time.

*Exit:* at least 19 scenarios (2 normal-flow, 17 dev-seam), each at least 600 steps; `--repeat 3` identical; a different seed changes every golden. *Game untouched.*

**P2: Format and split, with zero behavior change (1–2 sessions; one writer).**
1. **Re-key first.** Before formatting, resolve every line reference in `.agent/*.json` to a function name against `528f4be`. This plan's line numbers then become historical; use `npm run where <fn>`, an AST tool that prints a definition, every override layer and all callers.
2. Prettier (width 120) on game.js, styles.css and index.html.
3. Split game.js into about 40 **contiguous** `src/game/NNN-*.js` fragments of at most 1,000 lines.
4. In the same commit:
   - `test:quick` becomes `node scripts/build.mjs --check && node --check dist/game.js`;
   - `assets.test.js` SOURCES becomes index.html, styles.css and `src/game/*.js`;
   - index.html loads `/game.js` from the build;
   - rewrite the AGENTS.md map and how-to rows;
   - ESLint runs on the joined bundle and maps errors back through the line map;
   - delete game.js (a guard rule blocks recreating it).

*Exit:*
- `npm run check:ast -- --against <pre-P2 sha>` shows identical syntax trees (positions and raw values stripped);
- the CSS/HTML format is equal as parsed CSSOM/DOM;
- goldens identical;
- no line over 200 characters **except string and template literals**. Long literal lines (about 52 today) are a ratchet that falls as text moves to data (P5) and to templates (S2-P11).

*Same program.*

**P3: Internal oracle (6–10 sessions).**
- **P3a:** rungs 2–5.
- **P3b:**
  - the scenario corpus (§6.3);
  - the co-op loopback with the fake relay;
  - UI contract tests;
  - content invariant tests:
    - R_WAVES humans sum to the Sanctuary threshold of 37;
    - PRIZES weights sum to 100 and every key has icon art;
    - every CIRCUIT_ROUTE room has a secret, or the map handles none (S06-8);
    - announcer metadata matches the shipped files.
- **P3c:**
  - the tiers (§6.4);
  - `check:overrides`;
  - ratchets;
  - the mutation run;
  - the coverage ledger.
  - Tag `oracle-v1`.

*Exit:* gate ≤45 s; determinism identical (muted, sound-on and render-cadence); mutation ≥90% on the full suite; coverage ledger committed.

**Owner playtest 1** (5 min): links `/?test=1&room=<id>` start rooms through the normal-play path. Play two rooms against `/legacy/`: "same or different?"

**P4: Fold every override (5–8 sessions).**

Fold in the order of `docs/audit/override-chains.txt`:

1. Delete the no-op `chooseSponsorGift` layer (4587) and the dead `coopBase` entries.
2. Turn each single co-op layer into a named `*Local` function plus one gated owner. The deliberate bypasses (3866, 3961, 4568) call the `*Local` names.
3. Fold the co-op audio method patches (4608–4610) into explicit event calls. **Keep the S01-3 behavior**; fixing it is a later `behavior:` commit.
4. Fold the simple arcade, refine and room-editor layers. `announce` keeps its 2.2 s cap and blank subtitle, as named constants for now.
5. Fold the Tilt cluster (`tInit`, `tMultiball`, `tSkipBoss`, `tStart`, `tEnemyUpdate`, `arcadeObjective`) in one commit. The Tilt Engine AI becomes a declared function.
6. Fold the six Gauntlet class-choice layers in one commit.
7. Fold the multi-layer chains. `update` becomes named steps in today's effective order; then `updateHUD`, `endRun`, `devStart`, `setOverlay` (with `OVERLAYS`), `openMap`, `render`, `startBoss` and gamepad menu dispatch.
8. Build `BOOT_STEPS`. Every top-level side effect becomes an explicit init step:
   - the `VOICES` assigns (36, 41);
   - `HOST_LINES` (954);
   - `ROOMS.halo` (5775);
   - the setup calls (8856, 9362–9364);
   - the by-value listeners (8858, 8970).

   The runtime `BOUNDS`/`W`/`H` rewrites inside `adaptiveReset`/`adaptivePrepare` are bug S01-x, not boot steps.
9. **Input router.** One capture-phase router with an explicit ordered table of named handlers: overlay/menu → briefing → class choice → room actions → gameplay. Every keydown, pointer and gamepad listener becomes an entry. Delete the unreachable guide handlers (5149, 5416, 5754, 6282). Ratchets: `stopImmediatePropagation` 35 → 0 outside the router; keydown listeners 19 → 1.

Rules:
- Known bugs are **preserved** while folding.
- Lanes own fold clusters **by function name** (§8), not by fragment. Code moves between fragments only after its fold, in a `refactor:` commit.

*Exit:*
- `check:overrides` = 0;
- every golden equals the last blessed set, and every difference from `oracle-v1` maps to a `BLESS-LOG` entry;
- for each fold commit, a 50-seed lockstep of HEAD against its parent commit is identical;
- the mutation run, re-pointed at the folded steps, still catches ≥90%;
- the handler name recorded for every (mode, key) pair the corpus exercises matches the pre-fold golden;
- a structure test shows every fragment except `999-boot.js` holds only declarations with side-effect-free initializers (the allowlist ratchets to 0).

**Owner playtest 2** (15 min): 4 rooms through the normal-play links, plus a 2-tab co-op run. Check pause, help, the map, the Gauntlet class pick and the Tilt boss against `/legacy/`.

**P5: Single sources of truth (2–3 sessions).**

*Tuning*, in two separate commits:
- (a) `behavior:` set the DEV_SCHEMA defaults to the call-site values. `inspect.damageNumbers` becomes false; the other literal-form differences become the same constants. Bless the dev-mode goldens.
- (b) `refactor:` codemod `dv('k', v)` → `dv('k')`. Normal-play and dev goldens stay identical.

Also:
- The 38 runtime-built keys are listed explicitly in TUNING.
- Expression fallbacks (`H_SPECS.hZealot[0]`, `plan?.supplies??true`) become TUNING entries with a `derive` function.
- Add the 11 missing keys.
- The dev panel is generated from TUNING.
- Sparse dev saves (S12-1) as a `behavior:` commit.

*State and storage:*
- `makeState()` declares all 66 fields. The 18 ad-hoc fields start `undefined`, so `??` fallbacks behave the same.
- `setMode()` with a frozen `MODES` list; `PHASES`.
- `clearArena()` replaces the 4 copy-pasted clears.
- `runKind()` replaces the 5 official-run flags.
- `STORAGE` with `readJSON(key, version, migrate)`, which **still reads old saves**.

*Co-op caps:* validator limits (arena and grid dimensions; bomb, blast, stencil and bullet caps) are imported from the producers' constants. A unit test asserts every validator cap is at least its producer's cap. This fixes the S05-4 hazard.

*Text and vocabulary:*
- Product text reads numbers from data; boot-time text overwrites move into the source tables.
- `.agent/glossary.json` covers every TUNING label and on-screen term, and unifies nuke/wipe/bomb/BINGO.
- Delete dead but authoritative-looking fields: `VEHICLE_STATS` hp/speed/r/value, `BONUS_TIERS.chance`, `BOOSTS.color`, `state.hits`.

*Exit:*
- literal `dv` defaults = 0;
- direct `state.mode=` writes = 0;
- `localStorage` use outside `STORAGE` = 0;
- the unit test "code keys = TUNING keys" passes;
- normal-play goldens identical.

**P6: CSS out of JS (1–2 sessions; can run as a lane from P4).**
- Move the 13 templates **verbatim** into `css/NN-*.css` in today's effective order, linked from index.html. The two interpolations are handled as follows:
  - `${SHOW_FONT_URL}` → `url('../assets/fonts/luckiest-guy.ttf')`;
  - `${showPaper()}` → `var(--show-paper)`, set once at boot.
- `assets.test.js` adds `css/*.css` in the same commit.
- Delete the `<style>` injectors.
- No specificity, `!important` or `@layer` changes yet.

*Exit:* 0 `createElement('style')`; 0 CSS template strings; computed styles and screenshots identical at both viewports.

**Owner playtest 3** (5 min, phone via `--lan` plus desktop): "Does anything look different?"

**P7: Bug fixes (2–3 sessions; local ones may start after P3).**
- Each fix is one `behavior:` commit with a pinned test and the failing-first proof (§6.5), followed by a bless.
- Order:
  - local bugs after P3;
  - fold-freed bugs right after their fold;
  - owner-decision bugs after decision sheet 1 (§9);
  - difficulty-changing fixes only after their card is answered.

**Owner decision sheet 1**, then **owner playtest 4**: the exact list of fixes to look for.

**P7b: Flight recorder (1 session; after P4).**
- An always-on ring buffer in local dev builds records the seed, input **per simulation step**, and a snapshot every 60 steps.
- **F10** (or a pause-menu button, added as a `behavior:` commit) POSTs it to `serve.mjs /__rec`: dev only, capped at 5 MB, written to `recordings/<timestamp>.json`.
- `npm run replay:import` turns a recording into a failing test.

*Exit:* a Playwright session played at simulated 30, 60 and 144 Hz, recorded and imported, replays to identical simulation hashes. Until that passes, docs call the recorder best-effort.

**Stage 1 exit** (tag `stage1-done`):
- 0 overrides, and one input router;
- one source for tuning, state, mode, storage and overlays;
- CSS in files;
- the oracle at ≥90% mutation with exact determinism;
- the fixable bugs closed;
- agent-sized files.

### Stage 2: make it agent-native (about 26–41 sessions; default-on, interleaved)

**Cadence.**
- Owner requests always come first.
- S2-P8 starts right after `stage1-done`. Its trigger, bugs caused by the `p` swap, is already met: S04-5 and S09-4.
- Later phases continue by default and interleave with requests.

**S2-P8a: world/pres ownership (3–4 sessions; one writer; codemods on main).**
1. A `refactor:` commit renames `W`/`H` to `ARENA_W`/`ARENA_H`.
2. Build a **4-page loopback** and record host and client goldens for 2, 3 and 4 players in the 4 co-op rooms, **before touching `p`**.
3. An agent writes a classification manifest: `world | pres | settings` for each top-level binding and each `*Local` field. The codemod then applies it.
4. The client applies snapshots through an explicit `HOST_OWNED` list, not `{...msg.world}`.

*Exit:* loopback goldens identical to step 2; tag.

**S2-P8b: explicit Player, netFields, simulation events (6–10 sessions).**
- The 7 `coopPersonal` fields move onto `Player`, and `pl` is passed explicitly through combat, pickups, perks and room hooks.
- Ratchet the swap call sites 32 → 0, then delete `coopSwitch`/`coopWith`.
- Draw code reads its unit argument, not `p`.
- `netFields` generate today's positional string **byte-identically**. Any protocol change is a separate `behavior:` commit that bumps `COOP_BUILD`.
- The simulation emits events (announce, sfx, caption, a11y) instead of touching the DOM or audio.

*Exit:* `p` has no global writer; loopback goldens identical except blessed commits; a ratchet on `$(`/`document.` inside the simulation reaches 0.

*Why before plugins:* room hook signatures then take the acting player from day one.

**S2-P9: ES modules under Vite 8 (3–6 sessions).**
- Fragments become modules via an agent-written manifest applied by a deterministic splitter. BOOT_STEPS already made init explicit.
- Vite 8 replaces `serve.mjs` for dev, keeping `/legacy/`, `--lan` and `/__rec`.
- Replays run on both `vite dev` and the built `dist/`.

*Exit:* goldens identical on `dist/`; frame cost ≤1.0 ms; the allowlist of files over 400 lines only shrinks.

**S2-P10: Room plugins, content data, strict TS (10–15 sessions; 3–5 lanes by directory).**
- **The core steward goes first:** `rooms/contract.ts`, an explicit `registry.ts`, and `sim/step.ts` hook points (named and ordered; no event bus).
- **Then one agent per batch:**
  - tilt + robotron;
  - halo;
  - gauntlet;
  - experiment + paint;
  - geometry;
  - base rooms (arena, vault, house).
- Each room gets `data.ts` (validated), `tuning.ts`, `sim.ts`, `render.ts`, `net.ts`, `dev.ts`, `room.css`, `__tests__/`, and moves to `.ts` strict.

*Per-room exit:*
- the room's goldens identical;
- its predicate appears 0 times outside its own directory (289 → 0 overall);
- `tsgo --strict` clean;
- knip reports nothing unused.

Dev actions and diagnostics become registries that rooms extend.

**Owner playtest per batch.**

**S2-P11: UI and CSS (4–6 sessions; parallel with P10).**
1. Before removing prefixes, extend computed-style captures to **every** element with an id or class, in every overlay and HUD state, at both viewports.
2. Declare the `@layer` order.
3. Drop the always-on `body.menu-ui`/`.host-show`/`body.arcade-ui` prefixes (464 uses).
4. Ratchet `!important` from 423 toward ≤10, each allowlisted.
5. Native `<dialog>`, one menu construction layer (templates filled by screen modules), literal ids, and one `[hidden]` mechanism.
6. Delete dead UI.

With full coverage in place, the agent may instead regenerate the menu layer from a spec against those goldens, if P3's measurements show that's cheaper.

*Exit:*
- the overlay contract tests pass;
- 0 JS-only ids;
- a visual change is allowed only if it was listed in `migration.json` before the work began, and the reviewer's diff page shows no other changed computed property.

**Decision sheet 2** covers the listed visual changes. **Owner playtest** follows.

**S2-P12: Steady state.**
- Ratchets at 0 become hard errors.
- Nested AGENTS.md files (`sim/`, `net/`, `rooms/`, `ui/`, `tests/`), each under 40 lines, are updated or deleted when stale.
- A scheduled cleanup agent opens small `refactor:` commits against §4, and watches duplication and file size.

**Total:** about 45–70 sessions.

---

## 8. Parallel agents

- **P0–P3: one writer.** P1 and P3b scenario authors work in their own worktrees (own port, `npm run setup`), adding new test files only. The writer merges them one at a time.
- **P4–P7: at most 3 concurrent lanes plus an integrator.**
  - The lanes:
    - lane A: co-op fold clusters;
    - lane B: room and presentation fold clusters (Tilt, Gauntlet, arcade, refine, menus, room editor);
    - lane C: CSS extraction.
  - Lane D (local bug fixes) starts only when lane C finishes or a fold lane goes idle.
  - Ownership is by **function name** (`.agent/owners.json`, resolved with `npm run where`, enforced by the guard's `AGENT_SCOPE` rule).
  - The integrator (main session) owns:
    - `005-core`, `010-tuning`, `020-state`, `030-overlays`, `040-input-router`, `999-boot`;
    - the cross-lane chains (`update`, `updateHUD`, `endRun`, `setOverlay`);
    - every codemod, run on main and re-run rather than merged.
- **S2-P8: one writer.** S2-P10/P11: 3–5 directory owners.
  - A core steward owns `core/`, `sim/world.ts`, `rooms/contract.ts` and the tuning registry.
  - Contract changes are requested in `.agent/requests/*.md`, and the steward lands them first.
- **Merging:** one lane at a time: rebase, full tier. A `refactor:` lane must leave goldens unchanged.

---

## 9. Bug ledger

This goes into `.agent/bugs.json` together with the triaged remainder of the 58 candidates. Every fix follows the failing-first proof.

**Local fixes (after P3):**

| ID | Bug | Where (at `528f4be`) |
|---|---|---|
| S05-1 | Paint mural 5 is on the grid's last row, so its "cell below" check reads a cell that doesn't exist. **The Paint secret can never be earned.** (verified) | 1893 (stencil 5), 2120 (mural count), 2393 (secret rule), 1833 (draw) |
| S05-2 | The Colour Director's armor almost never applies: each hit paints teal under it before the armor check | 2094, 2012 |
| S03-6 | The screen wipe passes damage kind `'nuke'`, but 4 consumers test for `'wipe'` (dead guards; Geometry black holes still chain-react) | 1133, 576, 2093, 5848 |
| S10-5 | Robotron tank shells bounce off walls from an older arena size, so the edges of the map are safe from shells | 5593–5594 |
| S08-4 | The host never drains ICE candidates buffered while `setRemoteDescription` is pending | 3730, 3810 |
| S08-x | A host-supplied player `pid` reaches `innerHTML` unvalidated (HTML injection into guests' HUD); validate it as an integer 0–3 | 4105, 4198 |
| S08-2 | Oversize or rejected snapshots are dropped silently, and guests freeze on "WAITING FOR THE HOST"; add counters and a notice | 4093–4095, 4008 |
| S08-y | The main fire path has no bullet cap, but guests reject snapshots with more than 800 bullets | 1404 (uncapped fire), 4089 (guest cap 800), 1734/5957 (the only 600 caps) |
| S02-m | `drawGeometryWorld` draws only geo enemies and drops the boss, hazards and burning effects | 901, 3485 |
| S11-m | A Halo death resets the weapon inventory and discards the pre-Halo loadout that `hLeave` would restore | 1325, 5795 |
| S06-8 | The map throws a TypeError for any route room without a secret; this blocks "add a room" requests | 2702–2717 |
| S04-7 | Touch and pad players are told to "press T/X/R" | 1571 |

**Freed by folds (fix right after the matching fold):**

| ID | Bug | Fix after |
|---|---|---|
| S01-3 | The co-op wrapper on `audio.stopVoice` broadcasts, so whenever the host's announcer stops (including the host setting it to 0), every guest's current line is cut (verified) | P4 step 3 |
| S09-4 | The co-op continue misses the Gauntlet and X-room resets for teammates | P4 step 2 |
| S07-8 / S09-3 | Co-op pickup, door and vehicle-timer rules are hand copies; the vehicle timer has already drifted (no hit decay). Pickups and doors are duplicated only; don't change their behavior without a failing test | P4 step 2 |
| S04-5 | Door-camping protection checks only the host's player | S2-P8b (it needs explicit players) |
| S13-6 | The class-choice wrapper forces `classChoice` mode every step; if the host leaves mid-choice, the client resumes solo on orphaned state | P4 step 6 |
| S03-x | The X-room kill path skips core kill bookkeeping (no 1.5% invulnerability drop) | P4 step 7 |
| S14-1 | A double `menuSync` advances the title spotlight 2 per visit (the rotation freezes when there are 2 candidates) | P4 step 7 |
| S01-4 | `audio.play('enemyShot')` names a sound that doesn't exist (the Tilt engine volley is silent) | P4 step 5 |
| S14-x | Gamepad Select opens the map, and it closes on the next frame (confirm with a scenario first) | P4 step 7 |
| S01-x | Arena "constants" (`BOUNDS`, `W`/`H`) are overwritten by duplicated literals every run | P4 step 8 |
| S12-1 | Dev settings are saved in full, which freezes defaults | P5 |

**Owner decision sheet 1** (yes/no, each with a recommended default):

| Card | Recommended |
|---|---|
| Room subtitles (about 24) have never shown: nothing draws them, and banners are cut to 2.2 s. Add a subtitle line to the banner and restore the intended lengths? | Yes |
| Robotron's "WAVE 1" banner and hint are always overwritten at start. Show them? | Yes |
| The Halo prompt says "CAPTURE THE 3 RELAYS" in every stage. Make it follow the stage? | Yes |
| Tilt and Robotron help notices are only read to screen readers, never drawn. Draw them? | Yes |
| Perk help leaves out Tactical Roll. Add it? | Yes |
| **These fixes change difficulty:** the Colour Director's armor starts working; map edges are no longer safe from tank shells; player bullets are capped in 4-player co-op. Apply them? | Yes |

---

## 10. How the owner experiences this

| When | Owner does | Time |
|---|---|---|
| Before P0 | One yes to three items: safety rules and hooks; an optional second-AI reviewer (sends diffs to OpenAI); unattended refactor runs | 2 min |
| After P3 | Playtest 1: two rooms vs `/legacy/`, "same or different?" | 5 min |
| After P4 | Playtest 2: 4 rooms + 2-tab co-op vs `/legacy/` | 15 min |
| After P6 | Playtest 3: menus on phone (`--lan` link) and desktop | 5 min |
| P7 | Decision sheet 1 → playtest 4 (specific fixes) | 10 min |
| Stage 2 | Playtest per room batch (6); decision sheet 2 (visual changes); final menus check | 5–15 min each |

- **Progress** appears in `docs/REFACTOR-STATUS.md` in plain language, for example: "Secret function swaps: 61 → 12. Rooms converted: 4/13. Bugs fixed: 9/20. Speed: unchanged."
- **Feature requests** continue throughout as `behavior:` commits with their own tests. A request is never blocked by a ratchet: a named, logged rise is allowed.
- **Product questions** never ask about technical options. Each comes with a recommended answer the owner can accept in bulk.

---

## 11. Risks and mitigations

| Risk | Mitigation |
|---|---|
| The oracle can't see feel, audio mix, real WebRTC, touch or iOS | playtests against `/legacy/`; sound-on determinism; WebKit in the full tier after rung 4; the flight recorder |
| Goldens lock in bugs; blessing becomes an escape hatch | blessing only in `behavior:` commits, with a log line; the per-checkpoint judge checks every bless |
| Reward hacking or test tampering | protected paths through named scripts; tree-diff gate in three callers; failing-first proof; mock ban; cross-model reviewer |
| Agent stops early or widens scope | driver with ≤3 continuations and a separate checker; one worklist item per checkpoint; medium effort for mechanical work |
| Audio device sample rate leaks into goldens | AudioContext pinned to 48 kHz in tests until audio has its own stream (rung 4) |
| Test order changes hashes | a fresh page per scenario; reuse only after `__bmbp.reset()` is proven equal to a fresh boot |
| Formatting invalidates line numbers | re-key to function names first (P2); `npm run where` |
| Module evaluation order | BOOT_STEPS plus the structure test (P4) before any module exists |
| Name collisions in codemods | `world`/`pres` containers; `W`/`H` renamed first |
| Gate grows past 60 s | three tiers; step API; per-worker ports; per-scenario timing report |
| An impossible exit bar invites gaming | bars are measured before adoption; exceptions need a reviewer verdict in protected `.agent/exceptions.json` |
| Toolchain churn (TS 7 API, Vite 8) | pinned versions; TS 7 only as the checker until typescript-eslint supports it |
| Changes to the owner's permission config | one approval, with staged rules in protected data; never self-authorized |

---

## 12. Explicitly not doing

- A gameplay rewrite or rebuild; a game engine (Phaser, Pixi); ECS; a UI framework.
- Any migration step before `oracle-v1`, or mixing commit kinds.
- Rounding or tolerances in refactor goldens; gameplay pixel goldens after rung 4; an LLM's visual judgment as the oracle.
- A generic runtime event bus inside `update`; `import.meta.glob` registries.
- A long AGENTS.md or repo overview; human-oriented documentation, review ceremony or style work.
- Removing or weakening the dev panel.
- More than 3 concurrent lanes in Stage 1, or more than 5 in Stage 2.
- Deleting CSS because coverage says it's unused before every overlay and HUD state is captured.

---

## 13. First session: concrete next actions

1. Read this file, `AGENTS.md`, `docs/audit/README.md` and `docs/FEEDBACK-LOG.md`.
2. Ask the owner the single §0 question (three items, all recommended "yes").
3. Execute P0 in its stated order:
   1. `selftest-gate.mjs` first, reproducing the bugs in a scratch clone.
   2. The gate, checkpoint, discard and rollback fixes, each proven in the scratch clone before replacing a live script.
   3. `serve.mjs` changes.
   4. Setup and hygiene.
   5. The boot smoke test.
   6. AGENTS.md edits and archiving the old plan.
   7. Seed `.agent/`.
   8. Install §6.5 (if approved).
4. Commit each step with `npm run checkpoint -- --kind harness`. End by creating `docs/REFACTOR-STATUS.md` and marking P0 done.

---

## 14. Relationship to `BMBPTV_REFACTOR_PLAN.md`

That plan was written against an older version of the game. It was read only after this plan's conclusions were formed, and only to compare the two. P0 moves it to `docs/archive/`, marked superseded.

**Agreements:**
- Restructure rather than rewrite gameplay.
- Vite, strict TypeScript and Vitest/Playwright as the end toolchain.
- A test-only scenario API.
- One owner per field, and no permanent adapters.
- Bounded files (about 400 lines) and Prettier.
- Greppable literal ids.
- Product values as data.
- A short AGENTS.md and a feedback log.
- Deterministic checks with seeded randomness and zero retries.

**Differences, and why:**
- **Migration style.** This plan migrates continuously in place instead of building one integrated candidate with a single cutover. Every checkpoint is the shipped game, which fits the owner's auto-commit and rollback-first loop.
- **The oracle is measured before it is trusted.** That means the mutation score, the coverage ledger, sound-on and render-cadence determinism, and draw counts, proven rung by rung.
- **Folding comes before module splitting.** The 44-function, 58-layer inventory and the input-router fold are new to this audit.
- **No toolchain change in Stage 1.**
- **No Preact.**
- **No hosting, cutover or Supabase phases.** This repo is local only, and cloud records are disabled here.
- **New from the 2026 research on agent reward hacking and harness engineering:** tamper-resistant guardrails that work under any harness, an unattended driver, and cross-model review.

---

## 15. Sources

**Audit artifacts** (in the repo): `docs/audit/`:
- `override-chains.txt` (the P4 fold worklist);
- `slice-findings.txt` (the 14 slice audits with skeptic verdicts);
- `cross-cutting-and-research.txt` (state, UI, runtime and tooling reviews, plus the sourced research);
- `bug-candidates.txt` (all 58 candidates).

Line numbers refer to commit `528f4be`.

**Frontier agents and tools**
- Opus 5.5 what's new: https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5
- Opus 5.5 system card (benchmarks incl. ProgramBench, FrontierCode effort finding, weaknesses): https://www-cdn.anthropic.com/fc1b44717c85dc068bc6ba5024219938094694bd/Claude%20Opus%205.5%20System%20Card.pdf
- Prompting Opus 5.5 (early stops, checkers, frontend defaults): https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5
- Models overview and pricing: https://platform.claude.com/docs/en/about-claude/models/overview
- Fable 5.1: https://platform.claude.com/docs/en/models/fable-5-1/overview
- Context windows / context rot: https://platform.claude.com/docs/en/build-with-claude/context-windows
- GPT-6 Astra:
  - model page: https://developers.openai.com/api/docs/models/gpt-6-astra
  - Wikipedia (release dates): https://en.wikipedia.org/wiki/GPT-6_Astra
  - InfoQ: https://www.infoq.com/news/2026/09/openai-gpt6-astra/
  - 9to5Mac (Codex notes across context windows): https://9to5mac.com/2026/09/04/openai-releasing-major-upgrade-to-chatgpt-and-codex-with-gpt-6-astra-details-here/
  - safety: https://deploymentsafety.openai.com/gpt-6-astra
- Codex and AGENTS.md: https://learn.chatgpt.com/docs/agent-configuration/agents-md
- Claude Code:
  - tools reference: https://code.claude.com/docs/en/tools-reference
  - agent teams: https://code.claude.com/docs/en/agent-teams
  - best practices: https://code.claude.com/docs/en/best-practices
  - hooks: https://code.claude.com/docs/en/hooks-guide
  - memory: https://code.claude.com/docs/en/memory
  - worktrees: https://code.claude.com/docs/en/worktrees

**Agent-maintained repo practice**
- OpenAI harness engineering (secondary transcription): https://github.com/celesteanders/harness/blob/main/docs/research/260211_openai_harness_engineering_codex.md
- Böckeler, harness engineering: https://martinfowler.com/articles/harness-engineering.html
- ETH study on context files: https://arxiv.org/abs/2602.11988
- AGENTS.md: https://agents.md/
- Anthropic:
  - long-running harnesses: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
  - C compiler: https://www.anthropic.com/engineering/building-c-compiler
- Benchmarks and studies:
  - RepoMod-Bench: https://arxiv.org/html/2602.22518v1
  - DeepSWE: https://arxiv.org/html/2607.07946v1
  - agent mocking study: https://arxiv.org/html/2602.00409v1
  - EvilGenie: https://arxiv.org/abs/2511.21654
- Case studies:
  - Ladybird: https://ladybird.org/posts/adopting-rust/
  - Cloudflare vinext: https://blog.cloudflare.com/vinext/
  - Airbnb: https://airbnb.tech/infrastructure/accelerating-large-scale-test-migration-with-llms/
  - Cursor: https://cursor.com/blog/scaling-agents
  - Spotify: https://engineering.atspotify.com/2025/12/feedback-loops-background-coding-agents-part-3
  - Kent Beck: https://newsletter.kentbeck.com/p/augmented-coding-beyond-the-vibes
  - Codified Context: https://arxiv.org/html/2602.20478v1

**Game determinism and tooling**
- Fix Your Timestep: https://gafferongames.com/post/fix_your_timestep/
- Factorio CRC tests: https://factorio.com/blog/post/fff-60
- MDN Math.random: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random
- Playwright:
  - clock: https://playwright.dev/docs/clock
  - snapshots: https://playwright.dev/docs/test-snapshots
- Vite 8: https://vite.dev/blog/announcing-vite8
- Vitest 4: https://vitest.dev/blog/vitest-4
- TypeScript 7: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- typescript-eslint configs: https://typescript-eslint.io/users/configs/
