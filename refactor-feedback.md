# Refactor review

Review date: 2026-09-23
Model: Grok
Version: 4.7 (Grok 4.7, released by xAI)
Effort: high

## F1. Phase 1 demands sound-on repeatability that its pins cannot produce

Phase 1 ends only when repeatability is 100% under the section 4.3 pins, and the product bytes stay identical (`BMBPTV_REFACTOR_PLAN-CCO55-UNIX-2.md` lines 406–407, 450, 453). Those pins seed `Math.random`, drive `requestAnimationFrame`, timers, and `performance.now` from Playwright's fake clock, and set the `AudioContext` sample rate to 48 kHz. Every scenario runs muted and with sound on (lines 269–280). The temporary-mechanisms table treats that init script and the sample-rate pin as what makes the legacy streams repeatable, and it removes them in Phase 3 (line 703). Phase 2 then requires the parent differential to match across that same corpus (line 471). The gate refuses retries (line 390).

In `js/game.js` the simulation, render shake, and audio share one `Math.random`. `rnd` and `irnd` wrap it at line 22. With sound on, `play` (line 139) reads `this.ctx.currentTime`. Minigun, flame, shot, and hit return before `hiss` when that clock is inside a 0.047–0.08 second gate. `hiss` (line 138) draws `Math.random` once per call. `play` calls `crowd` for the clear and nuke cues, and `crowd` (line 140) draws `rnd`. `say` rejects lines from `currentTime` cooldowns (lines 163 and 170). `hostLine` then returns without updating `state.lastHost` (lines 2773–2778), and `updateExitIdle` shortens its next reminder to one second (lines 2669–2673). Decode completions call `pumpVoice`, which writes `state.caption` (lines 91–94 and 222–226). The frame loop steps on the animation timestamp and only then pumps audio (lines 8951–8955). The game constructs `AudioContext` with no sample-rate argument (line 80). Pinning 48 kHz fixes the size of the one-time noise fill (lines 87–88), including on a muted run, because `beginPerkSelection` still calls `audio.init` (line 1036). It does not fix how many later draws happen. `currentTime` keeps moving while the fake clock is paused between steps, and the shot gate is a few tens of milliseconds, so the number of shared draws follows the runner's wall clock. The pins do not determine that number. Later drops and spawns consume the same stream (`damageEnemy` at 1261–1281, the spawn in `update` at 3105). An excluded snapshot field cannot hide a draw that changed a spawn.

Phase 3 is the change that makes muted and sound-on replays match, at 30, 60, and 144 Hz (exit line 497). It cannot start until Phase 1 exits. Section 5.12 and the section 6 milestone also wait on that exit before the confirmed host-to-guest script injection and the room-library data loss are fixed. The injection is real: `state={...msg.world}` at line 4110, `innerHTML` in `hudHTML` at 3507, the round markup at 3522, and the co-op team markup at 4204 (`docs/audit/findings-c21046d.json`, verified claim B4).

Score Phase 1's repeatability exit, the B0-against-B0 self-test, and the Phase 2 differential on the lane these pins hold: seeded `Math.random`, muted, one fake-clock frame rate, a pinned sample rate, a visible page, and `fx` held fixed (`fx` follows `prefers-reduced-motion` when the save has no boolean, line 27, and it changes how many draws `update` takes, line 699). Keep sound-on runs, other frame rates, and sample-rate changes as the measurements Phase 1 step 6 already records (lines 440–445). Promote them to an exit at Phase 3, which already requires them. The Phase 2 join is proved by syntax-tree identity (line 469), so a sound-on hash that moves with the runner's speed can only fail a correct join. Stub or exclude `crypto.randomUUID` / `getRandomValues` in that same lane (`recordBegin` at 4322, called from `resetRun`; `coopRandom` at 3664). Those calls change ids. The observation schema already has an exclusion list for fields that stay out of the hash.

## F2. The Phase 2 artifact cannot contain the live site's extra files

Phase 2 makes `dist/` exactly the joined script plus verbatim `index.html`, `css/`, and `assets/`, requires that directory to match byte for byte, and deploys it (lines 462, 465, 470). Phase 0 step 6 records the hosted-only URLs and adds a smoke test that requests them (line 424). Phase 2 requires that preview smoke test to pass before the owner promotes (line 466), and the phase exit requires the preview to pass it (line 474). D12 names `privacy.html` and `/cloud-client.js` as files the live site serves and this repository does not hold (line 66).

`index.html` links `privacy.html` at lines 53 and 114. `CLAUDE.md` and `HOSTED_ELSEWHERE` in `tests/static.spec.mjs` (lines 14–16) record that the Vercel site serves that page and this repo does not. `/cloud-client.js` is imported at `js/game.js` line 4408 when `/cloud-config.json` is enabled (lines 4406–4407). The file is not in the repo. The `cloud-config.json` that is in the repo is `{"enabled": false}`. The static test matches `src` and `href` attributes, CSS `url()` values, and quoted `assets/`, `css/`, and `js/` paths (lines 27–29). `import('/cloud-client.js')` matches none of those. `cloud-config.json` itself is fetched from the site root (line 4406) and is outside the static set Phase 2 names.

A directory that contains only that set does not serve `privacy.html` or `/cloud-client.js`. If production's `cloud-config.json` differs from this repo, deploying the repo file replaces it with the disabled copy. Phase 0 records that difference and Phase 2 never puts the inventoried files into the artifact. The byte-for-byte rule and the hosted-URL smoke test cannot both pass for that directory. Promoting the directory drops the privacy and terms pages and the cloud client.

Keep the byte comparison on the joined script and the static files that come from the repo. Add the inventoried production-only files to the deployment unchanged, including the production `cloud-config.json` body when it differs. Point the smoke test at those URLs on the preview origin. The Vite pipeline still switches once, in Phase 2, while the join is still proved by the syntax tree.

---

# Refactor review (second opinion)

Review date: 2026-09-23
Model: Muse Code powered by Meta Muse Spark
Version: Muse Spark via the Muse Code CLI (no finer build number is exposed in-session)
Effort: high

I read the full plan (all 9 sections plus revision log) and verified the load-bearing
claims against the repo: `js/game.js` (9,354 lines) at the cited sites, `index.html`,
`tests/static.spec.mjs`, `tests/game.spec.mjs`, `playwright.config.mjs`,
`cloud-config.json`, `README.md`, and `CLAUDE.md`. I also spot-checked F1 and F2
above against the cited lines (`rnd`/`irnd` at game.js 22, `fx` at 27, `AudioContext`
at 80, noise fill at 87-88, `hiss`/`play`/`crowd` at 138-140, voice cooldowns at
~163-170, `pumpVoice` caption at 222-226, the `fx`-dependent draw at ~699,
`audio.init` in `beginPerkSelection` at 1036, `updateExitIdle`/`hostLine` at
2669-2678, `hudHTML`/round markup at 3507/3522, `coopRandom` at 3664,
`state={...msg.world}` at 4110, co-op team markup at 4204, `recordUUID` at
4232/4322, cloud fetch/import at 4406-4408, the frame loop at 8951-8955,
`/*TEST_HOOK*/` at 9353, privacy links at index.html 53/114, and
`HOSTED_ELSEWHERE` in tests/static.spec.mjs). They check out; I agree both are
major and would block the plan as specified. What follows is additive: six further
major findings, each with the cost and the fix. Minor issues and formatting were
deliberately ignored.

## F3. The full oracle gates the first shippable phase, but the first shippable phase needs no oracle

Phase 1 builds the entire verification apparatus (46-feature corpus over 19
campaign rooms plus themes and secrets, differential runner, Canvas 2D/Web Audio
call traces, DOM plus computed-style capture at 3 viewports, input fuzzing,
2-4-player loopback, UI walk, save fixtures, coverage ledger, determinism
qualification) with the game untouched, single-writer until B1 exists (5.13), and
its exit (100% repeatability including sound-on) gates Phase 2. But Phase 2's
split is proof-backed: syntax-tree identity of the join (line 469), which per
4.8 needs no scenarios at all. So the phase that can first ship (Vite pipeline,
preview, promote — D12's own rationale is that without it no fix or owner request
can ship) waits behind the phase most likely to stall (F1 shows its exit cannot
pass as specified). Cost: the longest, hardest, most uncertain work sits on the
critical path ahead of all value, and a non-programmer owner funds an unbounded
stretch of harness (the plan carries no estimates) with nothing playable to
show. Fix (upside-only reordering): after the Phase 0 guardrails, do Phase 2
first — tag B0, Prettier plus split plus join proof, Vite pipeline, preview
and promote — then build the Phase 1 oracle against `dist/` keyed by function
names from the start (Phase 2 step 1 already re-keys line references, and the
oracle runs against `dist/` from Phase 2 on anyway, line 463). The join proof
loses nothing by preceding the oracle, and oracle construction gets agent-sized
files and a real build to target. One adjustment: the Phase 2 exit's
differential-across-corpus (line 471) must then run retroactively once the
oracle exists — cheap, since parent builds are cached by commit id (line 349).

## F4. The 90% mutation bar over a browser differential is the largest compute and cost item in the plan

Section 4.6 demands >=90% of non-equivalent mutants detected per subsystem
before restructuring, re-measured after Phases 4, 6, 7, 8 and 9, with a
fresh-context review (and recorded justification) for every mutant called
equivalent. Section 4.8 adds targeted mutation of each test-backed step's
changed functions at every step close. The full tier runs <=15 min (lines 218,
345) over all scenarios and fuzz seeds, muted and sound-on, at 3 viewports,
with 2-4-player co-op. Rough estimate: a modest step touching 10 functions at ~4
sampled operators each is 40 mutants times even a 3-minute step differential,
or about 2 hours per step close; subsystem qualification over 100+ functions
times the full corpus is days, serially, on the critical path — plus paid model
review per surviving-equivalent claim. On top of that, 4.8 requires custom "V8
coverage mapped onto the diff, moved code matched to its origin": origin
matching across the Phase 2 split/join and the Phase 6 codemods is the hardest
tooling in the plan to get right, and a wrong map either blocks all work (false
fail) or reintroduces exactly the self-checking hazard 4.2 warns about (false
pass). Fix (upside-only): (a) restrict mutation to the fast Node-side suites
(Vitest sim/net/content/unit, seconds per run) using an existing runner
(Stryker supports Vitest) instead of a custom mutation runner; (b) use existing
diff-coverage (V8/c8 coverage mapped onto the diff) for browser tiers and drop
moved-code origin matching — treat moved code as new code requiring scenario
coverage, which is stricter and needs no origin map; (c) keep the browser
differential as the refactor oracle without per-step mutation. Dev-only
dependencies are already the norm (Playwright), and 3.1 forbids only new
runtime dependencies.

## F5. The audio clock is outside the pinned set, so exact sound-on traces flake at every phase

Section 4.3 pins the frame clock, timers, `performance.now`, the seed and the
sample rate — but every audio schedule and gate reads `AudioContext.currentTime`
(`tone`/`hiss` default `at || ac.currentTime` at 137-138, the `play` gates at
139, `crowd` at 140, voice cooldowns at ~163-170), which advances on the audio
hardware thread, not the fake clock. Section 4.2 nevertheless claims the
Canvas 2D and Web Audio call traces are "exact" and "do not depend on the
machine" (line 237), under the plan-wide no-tolerances rule (§4.1 line 229,
§9 line 790) — yet the traced audio arguments embed absolute `currentTime`
values (the `t + i * 0.08`-style offsets), which differ between the parent and
candidate runs even inside one session. F1's muted-lane fix scopes the Phase 1
exits; it does not repair sound-on traces for Phases 3-11, where sound-on
equality is a permanent exit (line 497) and part of every refactor's evidence.
Flakes here will be misread as behavior changes — or, after enough "accepted
gaps", real changes misread as flakes. Fix (upside-only, harness-only): stub or
pin `AudioContext.currentTime` to the step clock in the harness (preferred: it
also makes the shot/voice gates deterministic) or normalize traced audio
timestamps to step-relative values before hashing.

## F6. The room contract is designed before any room moves, and the probe room comes last

Phase 9 step 1 writes `contract.ts` with roughly 15 hooks (line 175), the
registry, the named hook points and `activeRoom()` before any room has moved;
rooms then move one at a time into 8-file splits (step 2); the probe room that
proves the contract works comes last (step 4; lines 603-606). A contract
written against zero moved rooms will churn when the third to fifth rooms (the
Tilt Engine AI, Paint ink, theme rooms) expose missing or wrong hooks, and each
churn reworks every already-moved room. Across 19+ rooms this is the largest
rework surface in the plan after the oracle. Fix (upside-only): move the probe
room plus two most-dissimilar real rooms first (e.g. Tilt plus Paint or a theme
room), derive contract v1 from them, freeze it, then move the rest in batches.
The plan's own rule — no hook until an existing room needs it (section 9) —
already argues for this order.

## F7. WITHDRAWN as a major finding (byte-exact wire reproduction)

This finding overstated its case and is withdrawn as plan-breaking after
adversarial review; the verified facts and the residual minor gap are kept
here so the withdrawal is auditable. Verified facts: Phase 8 step 3 requires
the generated codec to reproduce today's wire bytes exactly (line 588), the
wire golden stays unchanged (line 596), `PROTOCOL_VERSION` is derived from a
schema hash (line 187), and the current code has no protocol version. But the
claimed contradiction dissolves: line 588 itself separates the byte-exact
refactor from version-bumping `change` commits, §8 (line 748) explicitly
permits the wire to change via a logged `change`, and with identical bytes the
line-599 two-device playtest pairs interoperable builds over today's unchanged
handshake (epoch/seq/shape validation at game.js 4097-4105) — no new handshake
is needed inside Phase 8. The "necessarily differs from no version" step
assumed the derived version is transmitted and enforced; the plan never states
that (line 187 is its only mention). Byte-identity cost is also moderate, not
maximal: today's wire is `JSON.stringify` (game.js 4012) of rows with
round-to-2dp floats (game.js 3998) — mechanically reproducible, and it buys
the exact wire-golden differential. Residual minor gap, worth one paragraph in
the plan: no handshake story is defined for the *first wire-changing* `change`
commit. The versioned-cutover alternative originally proposed here is not
needed as specified.

## F8. Ship the known XSS and data-loss fixes now, decoupled from oracle exits

Section 5.12 and the section 6 milestone gate the host-to-guest HTML injection
fix and the room-library data-loss fix behind the Phase 1 exit — which F1 shows
cannot pass as specified. The injection is live on the current site today: the
guest applies `state={...msg.world}` (line 4110), and host-controlled
`state.round` renders through `innerHTML` (`hudHTML` at 3507, round markup at
3522), with only names sanitized (`coopSafeName` at 3663; round/pid unvalidated
per plan line 652). Every week of oracle work is another week shipping known
XSS to guests. Both fixes are small, reviewable, and shippable on the current
pipeline (no build step, existing smoke tests plus one hostile-input test
each); they need no differential. Fix (upside-only): land both on the legacy
pipeline immediately, alongside Phase 0, with their hostile-input tests. Two
bookkeeping notes: preserve/tag B0 around the early landing (Phase 0/1 exits
at lines 431/453 demand byte-identical product files), and seed `bugs.json`
from Phase 0 step 4 first (line 420), since the plan's taxonomy classes these
as `fix` commits needing bug ids — or record the ids in the commit messages.

## F9. Exact Node-to-browser replay identity is demanded with no engine-parity pin

Phase 8 requires "Node replays produce hashes identical to browser replays for
the same scenarios" (line 594; repeated in the definition of done at line 742),
under the plan-wide no-tolerances rule (§4.1 line 229, §9 line 790). But the
simulation writes float transcendentals into hashed state — `Math.atan2` aim
and headings (game.js 479, 554), `sin`/`cos` heading updates, wall steering
and spawn placement (575-576, 619-620), `hypot` in the shared `dist`/`norm`
helpers (line 22) — and the plan pins no engine parity: `engines` is a range
(Node ≥ 22.18, line 424) and the Playwright/Chromium version is pinned
independently, with no same-V8 check anywhere. Same-V8 replays are bit-exact,
so a matched pair passes; but any V8 skew between the Node and Chromium in use
can move a transcendental by 1 ulp, which fails the exit with no blessable
recourse — it is neither a `fix` nor a `change` divergence, just a toolchain
artifact. Failure mode is weeks of cross-engine float forensics blocking the
Phase 8 exit for zero behavioral difference. Caveat, kept honest: the trap is
verified but the trigger is unconfirmed — divergence at current versions was
not empirically demonstrated (browser launch is unavailable in this sandbox),
so this is cheap insurance, not an observed failure. Fix (upside-only): pin
exact Node and Playwright versions with matching V8 and assert
`process.versions.v8` parity at harness startup (fail fast with a clear
message); or quantize floats in the Node-tier replay hash only, leaving
same-engine differentials exact.

## Cross-check notes (8 workflow children, plus refuted candidates)

Eight parallel review children independently re-read the plan and opened the
repo bodies. They re-verified the F1/F2 code citations and the plan's counts
against exact `grep -o` matches: 161 RNG sites = 40/116/5, 58 reassignments
exact per v1 Appendix B, `dv` 514 occurrences including the definition (513
calls: 504 literal-key over 292 keys plus 9 dynamic), 35
`stopImmediatePropagation`, `pollPadMenu` at 8815/8925, `/*TEST_HOOK*/` at
9353, gzip -9 of `game.js` = 320,093 bytes. They also confirmed the crypto
carve-out in F1's fix is required, not optional: `crypto.getRandomValues`
(3664, co-op link setup) and `crypto.randomUUID` (4232, records) sit outside
both the 4.3 pins and the Phase 3 `Math.random` trap/removal proof.

Two small upside-only fold-ins for F2's fix, kept here because they are below
the major bar on their own: (a) Phase 2 byte-compares file bytes but never
serving behavior, while `serve.mjs` implements Range/206 responses that the
music loop depends on ("Range requests let the browser seek and loop the music
track", serve.mjs 46-67) and `records.css` loads in `<body>` so it cascades
after runtime styles (README layout note). Keep `serve.mjs` as a serving-parity
A/B oracle until the Vite release smoke test covers Range, MIME and CSS order.
(b) Extend `tests/static.spec.mjs` to cover root-absolute fetches
(`import('/cloud-client.js')` at 4408, `fetch('/cloud-config.json')` at 4406),
which its current `src|href`/`url()`/`assets|css|js` patterns cannot see.

A separate adversarial critic re-verified F3-F6 and F8 against the opened
bodies (all survived; its citation nits are fixed above) and refuted F7 as
specified — F7 is withdrawn, see its section. It also contributed F9.

Evaluated and rejected (checked, not major): the "missing 46-feature
inventory" — it exists with 46 entries / 5 covered at
`docs/audit/findings-c21046d.json` under `web.feature_coverage` (the plan
should cite the path, a one-line doc fix); unscheduled Phase 3/5 owner
decisions (4.9 requires decisions only for visible/difficulty changes, and §6
schedules two decision sheets); code moved twice from Phase 6 containers to
Phase 9 rooms (the plan's explicit layering design, each move proven); and the
Windows-derived absolute perf figures (budgets are measured relatively,
same-harness same-run).

## Bottom line

F1 and F2 (above) plus F3-F6, F8 and F9 here are the major items (F7 was
withdrawn after refutation); I found nothing else at this severity. With all
eight addressed, the plan can proceed: the overall shape (differential oracle,
determinism before restructuring, state containers before modules, typed room
contracts, chain comparison, switch-gated fixes) is sound, and the fixes above
are orderings, scoping cuts, cheap insurance, and two immediate patches —
not a redesign.

---

# Refactor review (third opinion)

Review date: 2026-09-23
Model: Gemini 3.8 Flash
Version: Gemini 3.8 Flash (High)
Effort: high

I conducted an adversarial systems and architectural audit of `BMBPTV_REFACTOR_PLAN-CCO55-UNIX-2.md`
against `js/game.js` (9,355 lines at `c21046d`), `index.html`, `serve.mjs`, and `package.json`.
Previous reviews correctly surfaced harness traps (F1, F5, F9), mutation costs (F4), deployment gaps (F2),
and re-ordering advantages (F3, F6, F8). However, they left the core refactoring mechanics and runtime
assumptions unprobed.

Below are seven additional major findings (F10–F16) identifying critical architectural landmines,
runtime failure modes, and double-churn patterns that would stall execution or cost weeks of wasted effort.
Each finding includes verified line-level evidence and a concrete, upside-only fix.

## F10. Vite cannot dev-serve or build classic scripts byte-for-byte in Phase 2

Section 1 (D12, line 66) and Phase 2 (lines 460–474) mandate switching the pipeline to Vite as the dev server
and build tool, deleting `js/game.js`, and using a "small Vite plugin" to emit `dist/` containing the joined
IIFE verbatim alongside unchanged static files—demanding that `dist/` match byte-for-byte.

In `index.html` (line 138), the game script is loaded as `<script src="js/game.js"></script>`—a classic script
with no `type="module"`. Vite is fundamentally an ES module bundler. When Vite dev server encounters a classic
script tag, it bypasses the Rollup/Vite module transform pipeline entirely and routes `/js/game.js` to static
file serving from the filesystem. Because Phase 2 step 3 explicitly deletes `js/game.js`, `vite dev` returns
HTTP 404 Not Found unless raw Connect middleware is written. In `vite build`, Vite uses Rollup with `index.html`
as entry; it warns that non-module scripts cannot be bundled, and Vite's HTML plugin unconditionally rewrites
`index.html` (injecting modulepreload and asset tags). Therefore, `dist/index.html` can never match byte-for-byte
under `vite build`. Furthermore, Vite dev server does not support HTTP 206 Range requests, which `serve.mjs`
(lines 46–67) specifically implements for background music track seeking and looping (`circuit-1.mp3`, line 136).

Fighting Vite to act as an unbundled static file concatenator in Phase 2 introduces immense tooling friction
for zero benefit. Fix (upside-only): Keep `serve.mjs` and use a trivial 20-line Node concatenation script
(`node scripts/build-legacy.mjs`) for Phases 2–6. Switch to Vite in Phase 7—the exact phase where `<script type="module" src="src/main.ts">`
introduces ES modules and TypeScript, allowing Vite to operate natively without hacks.

## F11. Slicing into the 3.2 directory layout in Phase 7 before Event and Room decoupling creates cyclic imports and fatal runtime Temporal Dead Zone (TDZ) crashes

Phase 7 step 1 (lines 567–570) uses a deterministic splitter to convert contiguous 1,000-line legacy fragments
into ES modules targeting the Section 3.2 layout (`sim/world.ts`, `sim/step.ts`, `rooms/`, `render/`, `audio/`, `ui/`).
Section 7 (line 712) acknowledges "Tracked module cycles" as a temporary mechanism to be removed in Phase 9.

Treating module cycles as a benign lint exception is a fatal mistake in ES modules. In an IIFE, all 885 function
declarations in `js/game.js` are hoisted to the top of the closure scope, resolving forward calls across thousands
of lines (`isGauntlet` declared at 4637, called at 454; `isTilt` declared at 5168, called at 1271; `isRobotron`
declared at 5438, called at 476; `isHalo` declared at 5783, called at 1139). In Phase 7, rooms are not yet
extracted (deferred to Phase 9), and simulation code still directly calls audio (117 sites) and DOM manipulations
(436 sites), because simulation events are not introduced until Phase 8 step 4. When the splitter places this code
into fine-grained modules, `sim`, `rooms`, `audio`, `render`, and `ui` become deeply circularly dependent.

In ES modules, circular evaluation evaluates module `B` while module `A` is partially executed. Any top-level
`export const` or `export let` in `A` is in the Temporal Dead Zone (TDZ). When `B` (or any function invoked during
module execution) reads an exported binding from `A`, V8 throws a runtime `ReferenceError: Cannot access 'X' before initialization`.
Top-level evaluation in `game.js` contains active calls: line 8048 (`const SHOW_ASSETS = {...drawShowArt()}`) calls
`ICONS[icon].width` (line 8041), and `resetRun(true)` (line 1031) mutates room state, entities, and audio.
A circular import during module evaluation that touches uninitialized state will crash application boot.

Fix (upside-only): Invert the decoupling sequence. Decouple DOM and audio into simulation events (currently
Phase 8 step 4) and define room contracts (currently Phase 9 step 1) BEFORE splitting into fine-grained modules;
or keep Phase 7 modules as coarse domain chunks until events and rooms are cleanly separated.

## F12. The `world.cur` intermediate container in Phase 6 causes 1,200 call sites across 259 functions to be churned twice (and room functions three times)

In `js/game.js`, `p` is the global current player pointer. In co-op, `coopWith(q, fn)` (line 3575) swaps `p = q`,
syncs 7 personal fields (`lives`, `nukes`, `nukeCD`, `perk`, `pullCD`, `pullT`, `pullReadyT`), and restores `p`.
Property accesses on `p.<field>` occur 1,200 times across 259 distinct functions (core movement, combat, weapon
fire, perks, and room hooks).

Phase 6 step 3 (line 557) replaces `p` with `world.cur` solely to satisfy the gate metric "Top-level `let`
reassignments: 0" (line 561). An AST codemod rewrites all 1,200 sites to `world.cur.<field>`. Then Phase 7 converts
these fragments to ES modules, codifying `world.cur` across import boundaries. Then Phase 8 steps 1–2 (lines 586–587)
immediately delete `world.cur`, delete the swap, and rewrite the exact same 1,200 sites across all 259 functions
a second time to take `pl: Player`. In Phase 9, room hooks (`hAction`, `gPotion`, etc.) are rewritten a third time
when migrating into `rooms/<id>/`. Under Section 4.8, every test-backed step requires changed-code coverage and
targeted mutation testing, forcing the qualification harness to re-qualify all 259 functions twice.

Fix (upside-only): Eliminate `world.cur`. Either introduce explicit `pl: Player` parameter passing directly in
Phase 6 (eliminating `coopWith` and `p` in a single transition), OR localize `p` behind a getter/setter in the player
module during Phase 6 without touching the 1,200 call sites, refactoring them directly to `pl: Player` once in Phase 8.

## F13. Headless Node replay hash parity with browser replays is impossible because `coopSnapshot` embeds wall-clock floats and presentation FX discarded in headless Node

Phase 8 step 3 (line 588) requires generated codecs to "reproduce today's wire bytes exactly (the wire golden)",
and lines 594–596 mandate that "Node replays produce hashes identical to browser replays... wire golden is unchanged."
In addition, Section 2 (Fact 88, line 88) claims `coopRelayLink` (~3762) is "usable as an offline loopback".

In `js/game.js`, `coopSnapshot()` (lines 4000–4016) serializes non-deterministic wall-clock floats and browser-only state:
1. `sentAt: coop._poseAt ?? performance.now()` (line 4006): In browser render loops, `coop._poseAt` is set from
   `frame()` (line 8953). In headless Node, it falls back to `performance.now()`—a sub-millisecond wall-clock float
   that varies on every run and machine.
2. `music: audio.track.currentTime || 0` (line 4010): Reads `<audio id="gameMusic">`, an element absent in Node.
3. Presentation arrays in wire payload: `flames`, `particles`, `decals`, `lines`, `explosions`, `floaters` (lines 4009–4010).
   Lines 4012–4014 dynamically discard particles, decals, and floaters based on packet byte size.
   In headless Node, the simulation runs with "no DOM or audio imports" (§3.5, §3.3). Visual effect arrays will be empty.
   Consequently, wire bytes generated in Node can never match browser wire bytes.
4. `coopRelayLink` (line 3765) is NOT an offline loopback: it throws `Error('Relay disconnected')` unless `coop.ws?.readyState === 1`,
   requiring an active WebSocket connection to an external signaling/relay server.

Fix (upside-only): (a) Implement `net/loopback.ts` as a pure in-memory message queue passing cloned payloads,
completely independent of WebSockets; (b) Formally separate the replication schema into deterministic gameplay state
and ephemeral transport metadata (`sentAt`, `music`); (c) Exclude presentation-only particle/decal arrays from
authoritative simulation hashes.

## F14. Flight recordings (Phase 3) will desynchronize on playback due to uncaptured viewport, DPR, and aspect ratio dependencies in touch/pointer inputs

Phase 3 step 6 (line 492) introduces the flight recorder to record seed, per-step input, and periodic snapshots,
stating that `npm run replay:import` turns owner recordings into failing regression tests. Section 4.3 (line 274)
specifies that inputs are dispatched through player channels (pointer and keyboard events).

In `js/game.js`, raw pointer and touch coordinates depend directly on DOM viewport dimensions, canvas bounding rects,
and device pixel ratios:
- `pointerPoint` (line 8849) uses `canvas.getBoundingClientRect()` and `screenToWorld` (line 980), which scales by
  `view.scale`, `view.cx`, and `view.cy` derived from `visualViewport` in `syncViewport()` (lines 989–998).
- Touch joystick selection (`which = pt.x < view.w / 2 ? 'move' : 'aim'`, line 8865), dynamic stick radius (`stickRadius()`, line 8851),
  and drag sensitivity (`strength = clamp((len - 4) / (radius * .7 - 4), 0, 1)`, line 8857) produce different player
  velocities depending on physical screen resolution.
- Camera rotation (`view.rotation`, line 993) rotates aiming by 90 degrees in portrait orientation (`angle = Math.atan2(ay, ax) - view.rotation`, line 8898).

If an owner records a playtest on a mobile phone (390×844) and `replay:import` runs the recorded events in Playwright's
default desktop viewport (1280×800), the touch sticks swap roles, aiming angles rotate, and the simulation desynchronizes
on frame 1.

Fix (upside-only): The flight recorder schema must capture `{ viewport: { width, height }, devicePixelRatio, cameraMode }`.
`npm run replay:import` must configure Playwright's test context (`test.use({ viewport, deviceScaleFactor })`) to match
the recording environment exactly.

## F15. Test API splicing at `/*TEST_HOOK*/` runs after synchronous boot side-effects that contaminate the seeded RNG stream

Phase 1 step 2 (line 436) splices the test API at `/*TEST_HOOK*/` via Playwright routing, asserting that no shipped byte changes.

In `js/game.js` (lines 9349–9353):
```javascript
9350: recordSetup();coopSetupUI();resetRun(true);syncViewport();syncSettings();updateHUD(true);requestAnimationFrame(frame);
9351: menuSetup();
9352: roomEditorSetup();
9353: /*TEST_HOOK*/
9354: })();
```
`resetRun(true)` executes synchronously at line 9350 *before* `/*TEST_HOOK*/` is evaluated. In `resetRun()` (line 1031),
the title screen demo spawns 8 pickups, calling `rnd()` 16 times from the global `Math.random` stream.
Furthermore, line 4224 in `coopSetupUI()` starts an un-cancellable background timer: `setInterval(coopWireTick, 50)`.
By the time the test API mounts, 16 random draws have already been consumed and background intervals are firing.
Any scenario that resets the run in-page inherits a shifted RNG phase and active timers.

Fix (upside-only): Splicing must intercept line 9350 with a test-mode bypass (`if (!window.__BMBP_TEST) { ... }`),
allowing the test harness to mount cleanly and establish initial conditions before demo runs and timers begin.

## F16. The ≤ 60s gate budget is impossible with per-checkpoint worktree creation and un-cached parent differentials

Section 3.11 (line 217) and Section 4.8 (line 344) mandate `npm run gate` ≤ 60s wall time on every checkpoint,
on the Claude Code Stop hook, and on git pre-commit. Section 4.8 (line 349) states: "Parent and baseline builds are
built from their commits in temporary worktrees and cached by commit id."

In linear agent refactoring, every single checkpoint creates a *new, unique parent commit SHA* that has never been built
before. Running `git worktree add`, installing/resolving dependencies, executing `vite build` on the parent, launching
Playwright Chromium, stepping fake clocks across multiple viewports with canvas and audio tracing, plus ESLint and
TypeScript checks, takes 75–100+ seconds on standard hardware. Attaching this 90s gate to every agent turn triggers
tool timeouts, agent thrashing, and orphaned worktree locks in `.git/worktrees`.

Fix (upside-only):
1. **Artifact Handoff Caching:** When checkpoint $N$ completes its build, save its candidate `dist/` directly into
   `.cache/builds/<commit-sha>`. When checkpoint $N+1$ runs, its parent commit $N$ is already built and cached, completely
   eliminating worktree creation and parent building during linear refactoring.
2. **Two-Stage Gate Split:** Run a sub-10s `gate:fast` (formatting, types, unit tests, ratchets) on the AI Stop hook,
   reserving the differential runner (`gate:checkpoint`) for explicit checkpoint closes.

---

## Bottom line (third opinion)

Findings F10–F16 identify seven structural missteps in build tooling, module initialization, state container churn,
network parity, input replay, boot sequencing, and gate ergonomics. All seven have concrete, upside-only fixes
that eliminate weeks of debugging and prevent phase exit deadlocks without altering the plan's architectural vision.

# Refactor review — GPT-6 Astra Pro

**Review date:** 2026-09-23 (America/Vancouver)  
**Model / version:** GPT-6 Astra Pro. No separate build or snapshot identifier is exposed in this session.  
**Effort:** High — multi-pass plan/code analysis, adversarial checks of earlier feedback, primary-documentation checks, and isolated executable counterexamples. No subagents were available in this session.  
**Reviewed revision:** `63f2b0b47e45f6bd74a9ca22fd387a367f8978f0` on `main`.  
**Plan blob:** `939de2a32db5837ed38d92ec4a0636dde2c4d620`.  
**Scope:** The complete v2 plan and existing feedback; repository layout, current tests and checkpoint script; focused source review of boot, audio, input/frame timing, co-op transport/prediction/validation, cloud loading, and editor persistence. This is not a claim to have audited every game function.  
**Execution limits:** The repository's Playwright suite, live deployment, and actual WebRTC/audio devices were not executed. Three isolated checks ran under Node v22.16.0: the input-sampling counterexample below, a successful deferred-read module cycle, and an expected TDZ failure from an eager cyclic initializer. These are explanatory reproductions, not full-game test results.

This section is additive. Earlier reviews are retained as historical opinions, not endorsed wholesale. Source line references below are pinned to the reviewed revision; subsequent moves will make their line numbers historical.

## Decision

**Revise the plan before treating it as an executable contract. Keep the chosen architecture and the in-place migration.** I found four further actionable issues, F17–F20. They do not justify a rebuild or a blanket reordering of the phases.

The existing audio-determinism and deployment-completeness concerns remain important. Separately, several earlier recommendations would introduce unnecessary changes or weaken the oracle. The triage section below matters: this document should not become a checklist requiring every preceding recommendation to be implemented.

## F17. Phase 3 does not specify the input scheduling needed for its cadence-invariance guarantee

**Priority:** Resolve before implementing the exact oracle and flight recorder.  
**Confidence:** High; source-backed, with an isolated executable counterexample.

### Evidence and failure mechanism

Phase 3 requires identical simulation replays at 30, 60 and 144 Hz and with rendering disabled. Its implementation steps split RNG streams and move several timing sources to the simulation clock. Section 4.3 schedules test input at step boundaries. Neither specifies the production-side queue or consumption rule that makes an input transition belong to one particular simulation tick.

The current code does not have that property:

- `frame()` calls `coopFrame()` and `pollPadMenu()` once per rendered frame, then executes zero or more fixed simulation updates using an accumulator (`js/game.js:8951–8955`).
- `inputVector()` reads the current keyboard, pointer and gamepad state. It also triggers a perk action while polling gamepad input (`js/game.js:8893–8916`).
- Pointer/keyboard handlers can invoke actions immediately; `pollPadMenu()` handles other actions once per rendered frame (`js/game.js:8846–8884, 8925–8941`).

A fixed timestep does not, by itself, preserve an input edge that arrives between two simulation ticks when those ticks are later executed together. Consider a key pressed at 5 ms and released at 25 ms. At approximately 60 Hz, the first update sees the key down and the second sees it up. At approximately 30 Hz, both updates can run after the release and both see it up. RNG splitting and replacing `performance.now()` do not change that result.

An isolated reproduction of the existing accumulator/live-input sampling order produced:

```text
same timed key edges; two simulation updates
60 Hz: [down, up]
30 Hz: [up,   up]
```

This demonstrates the scheduling problem, not an empirical run of the entire game. It also explains why holding one input constant during a cadence test can conceal the missing requirement.

### Why this can become expensive

The exact oracle and the owner's recorder are foundations for every later phase. Building them on render-dependent input can produce either persistent false failures or reassuring tests that never exercise input transitions. Moving the router later then changes when gameplay actions happen, despite being classified as a behavior-preserving fold. The resulting rework spans the harness, recordings and production input rather than one room.

### Required amendment

Define cadence invariance as: **the same initial simulation state, RNG state and ordered per-tick input/command sequence produce the same simulation result, regardless of render cadence.** Do not promise identical results from independently sampled physical gamepads at different polling rates.

In Phase 3, introduce the smallest production input boundary needed to consume that sequence before each fixed update, including edge-triggered actions. Preserve ordering when one rendered frame contains multiple simulation ticks. Any intentional change to live action timing belongs in a separately approved `change`, not a hidden refactor. The later Phase 4 router cleanup can remain where it is.

Keep real keyboard/pointer/gamepad routing tests as a separate end-to-end layer. Recording canonical simulation input is not a substitute for testing the raw input route. Conversely, replaying canonical input should not require recreating a phone's physical sampling behavior. This also sharpens the existing F14 concern: viewport metadata matters for raw-event/UI replay; normalized simulation input has a different contract.

**Acceptance evidence:** Replay a short press/release, a single perk action, a pause/resume boundary and a burst of input around a multi-step frame. Assert identical tick-indexed commands and simulation hashes at each tested cadence, and that edge actions execute exactly once. Separately verify that the harness really changes callback cadence rather than merely changing how much fake time each test call advances.

**Sources:** Plan §§3.2, 4.3 and Phase 3; `js/game.js:8846–8955`.

## F18. Make adverse-network schedules an explicit part of co-op qualification, not an assumed consequence of loopback coverage

**Priority:** Define with the Phase 1 corpus; require it before the high-risk co-op work.  
**Confidence:** High about the coverage-contract gap; this is not a claim that a particular production session currently fails.

### Evidence and failure mechanism

Section 4.4 specifies 2–4-player loopback with delivery at step boundaries, snapshot validation and a byte budget. It does not require packet loss, reordering, duplicate deliveries, stalled sends, disconnect/reconnect or stale traffic crossing a room/run transition. Section 4.7 correctly says this does not prove real WebRTC behavior.

Those are not peripheral conditions for this implementation. They are the reason much of the networking code exists:

- Control traffic and frequent state/input traffic use different reliability semantics (`js/game.js:3532–3535`).
- Guests resend unacknowledged commands. The host queues and deduplicates them, waits for missing sequence numbers, and performs bounded catch-up (`js/game.js:3581–3628`).
- Reconciliation replays pending commands; epochs protect motion-state transitions (`js/game.js:3630–3661`).
- Sends can be refused under backpressure. Snapshots shed some presentation data when they approach the packet limit (`js/game.js:3670–3676, 4000–4016`).
- Reconnection and receive-time silence change player/session state (`js/game.js:3840–3910, 4096–4129, 4145–4175`).

The plan will rewrite players, snapshot application, codecs and event ownership across these paths. A same-version, normally delivered loopback scenario is not enough evidence for those changes. Changed-code coverage and mutation are useful, but executing a branch does not establish correct behavior across a delayed multi-message history.

### Why this can become expensive

A regression may appear only when a guest loses input packets during a room transition or reconnects while old messages remain queued. Discovering that after multiple structural phases means reconstructing distributed histories from an owner's description. Two devices on a good local network do not reliably exercise these cases.

### Required amendment

Give the existing loopback transport a small, seeded fault-schedule interface. Model the two channel classes faithfully: loss/reordering/duplication where allowed, ordered reliable delivery with delay and backpressure for control traffic. Record the schedule in failure output so parent and candidate receive the same external history.

Require a compact set of scenarios covering a missing input followed by retransmission, reordered snapshots, duplicate actions, a burst after a stall, disconnect/reconnect, and old-epoch messages delivered after a room/run transition. Add protocol invariants alongside the differential: monotonic acknowledgments, no duplicate action effects, no stale-epoch state mutation, bounded queues/catch-up, eventual reconciliation after delivery resumes, and explicit handling of oversized or rejected traffic.

This supplements, rather than replaces, a small real-transport release smoke test. It does not require a network rewrite or an exhaustive network simulator.

**Acceptance evidence:** These schedules reproduce from their seeds and catch deliberately broken deduplication, epoch rejection and command-replay behavior. They run before the affected co-op steps close, not only after the final two-device playtest.

**Sources:** Plan §§3.7, 4.4, 4.7–4.8 and Phase 8; source locations above.

## F19. A schema hash cannot replace the game's existing gameplay-compatibility handshake

**Priority:** Specify before the generated protocol/version work.  
**Confidence:** High about the distinction; conditional risk if the existing build check would otherwise be retained unchanged.

### Evidence and failure mechanism

Section 3.7 derives `PROTOCOL_VERSION` from the schema. That identifies a data contract; it does not necessarily identify compatible prediction or gameplay rules.

Contrary to an assertion in the earlier F7 discussion, the current repository already has a build-compatibility handshake:

```javascript
const COOP_BUILD = 'bmbp-online-27-movement-replay';
```

The host rejects an incompatible `hello`, and the client checks the build in `welcome` (`js/game.js:4, 3845–3855, 3887–3889`). This is not an unversioned connection.

Guests do more than display snapshots. `coopPredict()` runs `stepPlayerMovement()` locally, advances roll timing and predicts firing-related state; reconciliation replays pending input through that logic (`js/game.js:3649–3657, 4184–4191`). A change to movement, collision, roll rules or action meaning can leave every serialized field and type unchanged. A schema-only compatibility decision would still admit the pair even though the peers apply different rules. Repeated correction is then a possible user-visible outcome despite valid packets.

The plan does not explicitly say to delete `COOP_BUILD`; the issue is that the replacement compatibility contract is underspecified. Preserve the existing protection explicitly so an implementing agent does not mistake schema equality for sufficient compatibility.

### Required amendment

Keep two concepts: **wire/schema compatibility** and **gameplay/prediction compatibility**. A declared gameplay-compatibility epoch, or an explicit tested compatibility policy, is sufficient; it need not be a hash of every source file. A source-formatting refactor should not automatically make peers incompatible.

Retain today's handshake during byte-exact structural work. Add or change handshake fields only in the separate logged protocol `change` already allowed by the plan. Define the behavior for an older open tab or reconnecting client: either a tested compatible pairing or a clear rejection, not silent acceptance merely because the schema hash matches.

**Acceptance evidence:** A test pair with identical schemas but intentionally different movement/action rules is rejected unless explicitly supported. A compatible structural refactor still connects. Exercise supported old/new pairings in both host/guest directions rather than testing only two copies of the candidate.

This is not a request to abandon the wire golden or a claim that byte-exact encoding is impossible.

**Sources:** Plan §3.7, Phase 8 step 3 and §8.4; `js/game.js:4, 3845–3890, 3649–3657, 4184–4191`.

## F20. The commit-kind matrix needs an explicit legal red-to-green regression-test path

**Priority:** Resolve in Phase 0, before the gate enforces the matrix.  
**Confidence:** High as a specification gap; an implementation could solve it, but the required solution is currently unstated.

### Evidence and failure mechanism

Section 4.9 allows test changes in `harness` commits, requires no product diff there, and limits `fix`/`change` commits to product code. The same section requires a new regression test to fail with a fix switched off and pass with it switched on. Sections 4.10 and 5.13 require green checkpoints and prohibit mixing kinds. The existing checkpoint script also commits only after tests pass (`scripts/checkpoint.mjs`).

For an ordinary newly discovered bug, the straightforward sequence has no specified legal path:

1. Commit the real regression test first: it fails against the unfixed product, so the green gate refuses it.
2. Commit the product fix and its regression together: the path-kind rule refuses the combination.
3. Commit the fix first: the required new regression evidence is absent from that commit.

A supported expected-failure fixture workflow could resolve this, but none is defined. The correct conclusion is not that all workflows are mathematically impossible; it is that the central automation contract leaves agents to invent one while forbidding the normal alternatives.

### Why this can become expensive

This applies to the planned security/data-loss fixes and to every owner-requested behavior change, not one edge feature. An overly literal guard can force agents into repeated failed checkpoints, ad hoc feature-detection tests or unauthorized gate edits. It also encourages tests that encode the bug merely to keep a preparatory commit green.

### Required amendment

The simplest route is to let a `fix` or `change` commit include its narrowly associated regression tests while **still forbidding changes to the shared oracle, adapter, comparison rules, existing goldens and gate in that commit**. The instrument-independence protection should not forbid adding a new regression case.

Have the gate run that new case against the parent and require the intended failure, against the switched-off candidate and require the same failure, and against the switched-on candidate and require success. Existing differentials and divergence scoping still run. The new test receives the fresh-context review already required for test changes.

An alternative is a first-class known-failure fixture registry in a preceding `harness` commit, with explicit expectations for the three builds. Choose and document one route; do not require agents to discover it case by case.

**Acceptance evidence:** A scratch-repository self-test demonstrates the complete sequence for a real failing regression: introduction, fix with off/on evidence, and switch removal. It must preserve the adapter/golden protections throughout.

**Sources:** Plan §§4.9–4.10, 5.12–5.13 and Phase 0 step 1; `scripts/checkpoint.mjs:48–66`.

## Important triage of the earlier feedback

These corrections affect architectural work, not formatting. Do not implement the earlier proposals as an undifferentiated batch.

### Keep the substantive audio and deployment concerns, but do not overstate the remedies

**F1/F5:** The uncontrolled-audio concern is supported by `Sound.init()`, `say()` and `pumpVoice()` (`js/game.js:76–96, 156–226`). Fixing or normalizing timestamp arguments alone is insufficient: decode completion, context resume and `onended` callbacks also affect queue state and caption timing. Define which audio scheduling/readiness events are controlled in the exact lane; retain real decode/playback integration smoke tests. Playwright's documented clock overrides do not include an audio-device clock. Do not pretend that a deterministic logical audio trace certifies speaker output. [Primary reference: Playwright Clock](https://playwright.dev/docs/clock).

**F2/F8:** The repository does contain the risky receive/HTML path and the failed-read/overwrite path (`js/game.js:4109–4116, 4204, 9110–9143`). Root-absolute cloud loading is also real (`js/game.js:4401–4415`), and `tests/static.spec.mjs` explicitly exempts a hosted-only page. Preserve the release inventory and prioritize small security/data-loss fixes rather than making them wait for a complete refactor harness. I did not inspect production and therefore do not claim that the currently deployed build contains these exact defects. A copied production configuration must also be classified as client-safe rather than indiscriminately copying deployment secrets.

### Do not make F10's Vite impossibility claim a reason for a second pipeline migration

The plan explicitly proposes a custom plugin, not an unmodified default Vite HTML build. Vite exposes custom server middleware and build-output hooks. Serving the joined classic script and emitting an original HTML asset are implementable approaches; a blanket claim that a plugin can never preserve the bytes is unsupported. [Primary reference: Vite Plugin API](https://vite.dev/guide/api-plugin).

A bounded implementation check should prove the required artifact and serving behavior, including the production-only files and the existing server's relevant responses (`serve.mjs:29–68`). If that fails, change the approach based on evidence. Do not mandate a separate temporary build pipeline merely because the default HTML pipeline transforms files. No claim is made here that an unimplemented Vite plugin has already passed those checks.

### F11/F12 do not establish that explicit players and room/event decoupling must all move ahead of modules

ES module cycles are not inherently fatal. Eager reads of uninitialized bindings are the risk. Phase 4 already moves top-level setup into `BOOT_STEPS`; its exit requires declaration-only fragments with side-effect-free initializers. Pure initializers can still depend on other modules, so initialization ordering must be checked during conversion, but citing today's unrefactored boot calls does not prove that the planned Phase 7 input still contains them.

The local experiments confirmed both cases: a cyclic graph with deferred reads and explicit boot succeeds, while an eager cyclic initializer throws. This supports checking the actual candidate graph, not assuming either that all cycles are harmless or that all cycles require a phase reorder.

Likewise, the temporary `world.cur` change separates a mechanical binding move from the semantic player-parameter conversion. It has churn, but combining both is not downside-free. The suggestion to hide `p` behind getters/setters without touching its existing consumers is not, by itself, an ES-module migration design. Retain the staged approach unless a scoped prototype proves a simpler transition with equal evidence.

### F13 conflates three distinct quantities

The legacy wire payload, the canonical simulation snapshot and presentation/transport metadata are not required to be the same object. Sections 3.4 and 4.2 already provide a separate presentation container and reviewed exclusions from canonical state. Node simulation-hash parity therefore does not require a real HTML audio element or an identical music-playback timestamp. Browser wire-golden checks can remain separate from headless simulation checks.

The networking boundary still needs careful design and the adverse schedules in F18. But the presence of music and presentation fields in today's wire payload does not prove the plan's Node replay exit impossible. Similarly, the relay function is a seam to replace with a fake endpoint; the plan does not promise that its unmodified WebSocket branch works offline.

### Do not adopt F15's proposed boot bypass

The plan seeds randomness in an init script and installs the fake environment before application execution. Playwright documents that init scripts run before page scripts. The late `/*TEST_HOOK*/` is an observation-access point, not necessarily the point when seeding begins. The existing synchronous boot (`js/game.js:9349–9353`) consumes a deterministic prefix when the environment was installed first. [Primary reference: BrowserContext.addInitScript](https://playwright.dev/docs/api/class-browsercontext#browser-context-add-init-script).

Skipping production boot in the baseline would change what is being tested and could hide boot-order regressions. Keep boot observable and controlled. A separate direct-start scenario is useful, but must not replace the baseline's normal boot path. This does not remove the separate asynchronous-audio concerns above.

### Treat F4/F9/F16 as measured engineering choices, not zero-downside prescriptions

Moving all mutation testing to Node cannot supply the planned early qualification while headless simulation is still scheduled for Phase 8. Use small targeted scenarios and measured budgets for the early browser-dependent work; adopt faster isolated suites as the relevant seams become available. Do not remove qualification from the high-risk early phases without replacement evidence.

Pinning Node and browser versions is useful, but an equal V8 version string is not a general cross-platform determinism proof. ECMAScript permits implementation-approximated transcendental results. Quantizing hashes also weakens the observation model; it is not equivalent to exact replay. Define and test the supported execution environments or explicitly scope exactness instead of promising an automatic guarantee. [Primary reference: ECMAScript Math.sin](https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-math.sin).

Finally, there is no measurement here establishing that the gate must take 75–100 seconds. The previous candidate can become the next cached parent; artifact handoff is a useful refinement of the existing commit-keyed cache. Benchmark a representative gate before changing its safety boundary or treating an unmeasured runtime estimate as a blocker.

## Recommended disposition

Keep the stack, state ownership, explicit-player end state, typed rooms, separate intentional changes, and differential verification. Amend Phase 3's input contract, add the adverse-network corpus, preserve semantic co-op compatibility, and specify the legal regression-test workflow. Carry forward the genuine audio/deployment/security issues with the qualifications above. Do not expand the project merely to satisfy unsupported impossibility claims in earlier reviews.

The proposed changes have implementation costs; the argument is that they prevent larger rework or preserve existing protection, not that every recommendation is literally free of tradeoffs.

---

# Disposition by the plan's author

**Date:** 2026-09-23 · **Author:** Claude Opus 5.5 in Claude Code, who wrote the plan · **Checked at:** `2731834` (game code identical to `c21046d`)

**Method.** Every claim above was treated as unproven until checked. Each was checked against `js/game.js` and the
plan, and claims about runtime behaviour were tested in the browser on the current game (below). Claims about the live
site were checked read-only on Vercel and GitHub. Where two designs are both workable, the plan's choice stays.
Accepted changes are in the plan (revision log, 2026-09-23).

## Experiments

Playwright 1.63 with Chromium 153, Node 22.22.1, this machine. The test API was spliced in at `/*TEST_HOOK*/` by
request routing, as Phase 1 plans. Game input came from Playwright's keyboard and mouse.

| # | Experiment | Result |
|---|---|---|
| E1 | Fake clock paused; read the Web Audio and `<audio>` clocks | Page time stood still; the audio context advanced 0.61 s and the music 0.52 s. The fake clock does not reach audio time. |
| E2 | Seeded, paused clock, 48 kHz, 40 s of keyboard play, runs compared | Two muted runs differed only in `state.recordId`, which comes from `crypto.randomUUID`. |
| E3 | The same with the harness owning `requestAnimationFrame`, one frame per step | Muted runs still split by one step at the start of play, intermittently. Cause: E4. |
| E4 | Fake `performance.now()` at page start; 6 runs for each of 3 install orders | Not constant: 1-4 ms after a paused install, 24-39 ms with `setFixedTime`. The fixed-step accumulator turned that into a one-step input shift. |
| E3b | E3 with page time re-based to 0 before the game's first line | Muted: identical over 2,537 frames (play to game over), also against a run slowed by 25 ms per frame. Sound on: split at frame 77 (phase timer) and frame 377 (caption and quip timers). |
| E6 | E3b with a virtual Web Audio: time from the fake clock, fetches and decodes settled before each step, node callbacks on fake-clock timers | Sound on: three runs, one slowed, identical over 2,537 frames. The 2,398 recorded audio calls, with their time arguments, were identical too. |
| E5 | 100,000-200,000 seeded inputs to 19 `Math` functions, Node against Chromium | 17 of 19 differ; only `sqrt` and `hypot` match. By 1 ulp on 3.3% of inputs (`sin`, `cos`), 9.8% (`exp`, `pow`) and 17.9% (`atan2`). |
| E7 | Vite 8.3 with a 25-line plugin: fragments joined into `js/game.js`, other files emitted verbatim | `vite build`: all 47 files in `dist/` byte-identical to the repository's. Dev server: `game.js` and `index.html` byte-identical; a range request got 206. `vite preview`: 206 too (`/` needs `appType: 'mpa'`). |

## Production, found while checking F2 and F8

- bmbptv.vercel.app deploys from `github.com/michaelcrosato/bmbptv`: Vercel project `bmbptv`, branch `main`, Git
  integration. The latest production deployment is `60f7b75` (2026-09-23, 20:25 UTC).
- Since 2026-09-23 that repository holds the Windows plan's refactor (`BMBPTV_REFACTOR_PLAN-CCO55.md`): about 140
  modules under `src/`, Vite, strictly checked JSDoc types, 101 golden replays, room plug-ins, and gameplay changes
  made after this repository's import.
- Its build ships `privacy.html` and writes `/cloud-config.json` and `/cloud-client.js` from Vercel's public Supabase
  values.
- The host-to-guest injection is live there: `coopRunState` (`src/net/snapshot.js`) copies the host's run state
  unchecked, and `src/render/hud.js:243` writes `round` through `innerHTML`.
- That refactor was executed, so it also serves as evidence on several claims below.

## Verdicts

| # | Claim | Verdict | Evidence | Plan change |
|---|---|---|---|---|
| F1 | Sound-on repeatability is out of reach under the Phase 1 pins | **Confirmed.** Remedy replaced. | E1, E3b. Code: `play`, `hiss`, `crowd`, `say`, `pumpVoice`, `hostLine`, `updateExitIdle`. Also confirmed: `crypto.randomUUID` enters state (E2), and the effects setting changes draw counts (lines 699, 3487). The production refactor also deferred sound-on replays, and left announcer fields out of its hash. | Not a muted-only lane. A virtual audio backend keeps sound-on runs exact from Phase 1 (E6). `crypto` and effects are pinned. The page clock is re-based (E4). |
| F2 | The Phase 2 artifact lacks production's files | **Confirmed, and larger** | Production deploys from another repository (above). | Header "Production": the release steps wait for the owner. A release would add production's files, and the byte check covers only this repository's files. |
| F3 | Do Phase 2 before Phase 1 | **Rejected** | The premise is wrong: until Phase 2, `js/game.js` ships as it does today, so fixes and requests are not blocked. The production refactor split first and that worked, so both orders work; the plan's stays. | None |
| F4 | Mutation over a browser differential costs too much | **Partly accepted** | The estimate assumes every mutant runs every scenario to the end. (a) Mutation in Node only: rejected, since there is no headless simulation before Phase 8. (b) Drop origin matching: accepted, it added nothing. (c) Drop per-step mutation: rejected. | Mutants run only the scenarios that cover them and stop at the first divergence. Moved code counts as changed code. |
| F5 | The audio clock makes sound-on traces flaky | **Confirmed** | E1. E6 shows the proposed fix (audio time on the step clock) works. | 4.3 virtual audio backend, including the music element's time. 4.2 says why the traces are exact. |
| F6 | Designing the contract before rooms move causes churn | **Rejected as a reorder**; wording clarified | Production's contract grew to 131 optional members in additive commits, without reworking rooms already moved. Freezing it after two rooms would have blocked that growth. | 3.6: the hook list is a starting set, and hooks are optional. |
| F7 | (withdrawn by its author) | — | Its premise that there is no protocol version today was wrong: `COOP_BUILD` exists (F19). | See F19 |
| F8 | Ship the injection and data-loss fixes now | **Confirmed** | Injection: `state={...msg.world}` (line 4110), then `hudHTML('round', …)` (3522); also live in production. Data loss: `roomEditorRead` (9110) gives up on one bad room, and the next `roomEditorPersist` (9117) overwrites the whole store. | 5.12: both fixes land before Phase 1, with hostile-input tests and a review; B0 is tagged after them. Production needs its own fix, with the owner's go-ahead. |
| F9 | Node-to-browser parity has no engine pin | **Confirmed, and worse than stated.** Both fixes rejected. | E5: the trigger fires today. Node and Chromium ship different V8 builds, which version pinning cannot make equal, and quantizing a hash cannot stop 1-ulp differences from compounding. | Phase 8 and the definition of done: headless replays run in a Web Worker in the pinned Chromium, and exact hashes are compared within one engine. |
| F10 | Vite cannot do the verbatim Phase 2 | **Rejected** | E7 | None (D12 records the check) |
| F11 | Module cycles cause fatal TDZ crashes; reorder the phases | **Risk confirmed, reorder rejected** | A cycle crashes only when load-time code reads a binding that is not initialized yet. Production handled this with a static check (`tools/load-deps.mjs`) and turned rooms into plug-ins only after the module split. | Phase 7 step 1: a load-time read check in the gate |
| F12 | `world.cur` churns 1,200 sites twice | **Rejected** | The count is right (1,200 `p.` uses). But `p` must leave its top-level `let` before modules exist, since imports cannot be reassigned. Production took the same intermediate step (`world.p`, then `tools/thread-player.mjs`). | Phase 6 steps 1-3 are proof-backed rewrites, so the first pass needs no scenarios or mutation. |
| F13 | Node parity is impossible because of `coopSnapshot` | **Rejected**; two facts kept | It mixes up the wire payload, the simulation snapshot and presentation state. Kept: `coopRelayLink` needs a WebSocket, so tests use a fake relay; and snapshots carry the real-time music position, which E6's backend covers. The real parity problem is F9. | Section 2 wording; music time in 4.3 |
| F14 | Recordings need the viewport | **Partly accepted** | Raw events would: `inputVector` turns keys and touches through `view.rotation`. Simulation input does not. Production's recorder stores `inputVector` results and settings. | Phase 3 step 7: record simulation input and settings, and replay one recording at two viewports. |
| F15 | The late test hook lets boot draws contaminate the seed | **Rejected** | Init scripts run before page scripts. Boot draws were identical in every run (E3b, E6). | None |
| F16 | A 60 s gate is impossible | **Estimate rejected; one refinement accepted** | No measurement was given. The Stop hook's timeout here is 300 s, and production's gate (smoke tests plus 21 golden replays) runs in about 50 s. The proposed gate split is rejected: it drops the per-checkpoint comparison with the parent. | Each commit's build and traces are cached, so in linear work the gate runs only the candidate. |
| F17 | Cadence invariance needs a per-step input schedule | **Confirmed** | `frame()` can run several steps per frame, input changes only between frames, and `Space` acts inside the key handler. Production's 30/60/144 Hz test passes only with empty input and a `+1e-6` nudge to the frame time. | Phase 3 step 3: one per-step input source, with live behaviour unchanged. Cadence tests use changing input. |
| F18 | Co-op needs adverse-network schedules | **Accepted** | The resend window, deduplication, catch-up, epochs and packet-size shedding are real (lines 3583-3632, 4000-4016), and a loss-free loopback never exercises them. | 4.4: seeded fault schedules, scenarios and protocol invariants |
| F19 | A schema hash cannot replace the gameplay handshake | **Confirmed** | `COOP_BUILD` is checked in `hello`, `welcome` and signaling (lines 4, 3793-3888). | 3.7: `COOP_BUILD` stays, is bumped on rule changes, and a test catches a missing bump. |
| F20 | There is no legal way to land a failing regression test | **Confirmed** | 4.9 limited `fix` and `change` to product code while requiring a new test. | A `fix` or `change` may add new test files; the gate runs them on the parent, with the switch off and with it on. |

The GPT-6 triage holds up. The points it left to be checked are now answered: audio time is outside Playwright's clock
(E1), a virtual backend fixes it (E6), Vite can do the verbatim build (E7), and Node and Chromium do differ (E5).

## Found beyond the feedback

- **Clock origin (E4).** Without re-basing, even muted runs split by one step. 4.3 now re-bases the page clock, and a
  self-test asserts identical times across runs.
- **Production (above).** The plan's release steps wait for the owner to decide which repository continues.
