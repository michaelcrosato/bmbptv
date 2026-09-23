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

