# Big Money Big Prizes TV — final refactor and rebuild plan

**For review before implementation · September 21, 2026**

Rebuild the application's structure around the game that exists: **Vite, strict TypeScript, the current Canvas 2D rendering, Preact for menus and authoring tools, native WebRTC co-op, and the existing Supabase records service.** Keep the gameplay, content, artwork, audio, controls, and production identity. Replace the single-file build, implicit state ownership, runtime patching, layered menu construction, and closure-dependent test harness.

This is the sole plan. It incorporates an independent source audit followed by review of all eight previous planning/review documents and their supporting inventories. It supersedes those proposals, including their estimates and alternative implementation paths. The work completed in this pass is the audit and this plan; implementation and deployment have not started.

The target is `C:\dev\bmbptv`. This planning repository, `C:\dev\bmbptv-r`, is not a replacement application repository. Approval should cover the complete destination and migration below. Packaging alone is a milestone, not completion.

This codebase is written and maintained by AI coding agents. The owner and playtesters see behavior, test names, content values and this plan; they do not read code. Development is feedback-driven, with no roadmap beyond play, feedback and the next prompt. The rules in section 4 under "Rules for an agent-maintained codebase" follow from those two facts. The rebuild reaches production once, at the phase 7 cutover; feedback changes made to the live game during the rebuild are mirrored into the rebuild branch as they land.

## 1. What the audit establishes

Baseline commit: `faa3ed5fb56824f773b74b8b03434b276f39adab`, with a clean target worktree.

Source HTML SHA-256: `022bd916f4f399e68901b8a6b2ea552cc3a3c0a1611a1f06ed9091f61b6e8ab6`.

| Evidence from this pass | Result and implication |
| --- | --- |
| Source, build/server scripts, browser helpers/specs, SQL, CI, and product/design documentation reviewed | There is useful, tested product behavior to extract. A new engine or wholesale recreation of the rules is not justified. |
| `npm test`, Node 24.16.0 / npm 12.0.2, unchanged source | **9 Node/database/build checks and 417 Playwright cases passed in one invocation, exit 0, no retries.** Browser duration: 10.5 minutes; 313 desktop Chromium, 52 mobile Chromium, 52 WebKit cases. Counts include browser repetitions. |
| Browser inspection of the served page | Splash, menu/contestant pass and perk selection render correctly with the existing branding; no browser errors were reported during the inspected flow. This was a short inspection, not a full human playthrough. |
| Read-only production check | `/` returned the same 24,012,011 bytes and source hash. `/index.html`, `/bmbptv.html`, and `/privacy.html` returned 200 with HTML content types. The policy text matches the checkout after CRLF/LF normalization. |
| Asset extraction inventory, independently checked against the source | 37 payloads contain 22,957,912 base64 characters: **95.61%** of the HTML. The remaining 1,054,099 bytes include code, CSS, markup and other strings; this is not a bundle or transfer-size measurement. |
| Parser inspection of the main closure | 881 direct function declarations, no duplicate declaration names, and 57 assignments of function expressions to identifiers, including setup-time assignments. `update` alone has four replacements. These are structural observations, not a dead-code proof. |
| Test loading | 25 specs import the game helper. It reads `bmbptv.html` at module import, requires one marker, and fulfills the root request with an instrumented copy. Most gameplay assertions access its lexical scope through `eval`. |
| Fresh account-switch reproduction with the real bundled client and PGlite migrations | Account A's persisted team result was submitted for account B after B opened the same browser storage, although B never played. Both account IDs received a row for the same synthetic run. This is a confirmed client ownership bug. |

The asset groups are one 13,924,694-byte music track, twelve supplied WAV clips totaling 1,530,680 bytes, nineteen additional voice clips totaling 242,252 bytes, and four WebP images plus one font totaling 1,520,776 bytes. Total decoded media: 17,218,402 bytes. Every extraction must preserve individual decoded hashes, not just these totals.

Current services were not written to during the audit. Real Google login, the production migration ledger, cross-network signaling/TURN, physical controllers/touch devices, and sustained device performance were not verified. Local browser/PGlite results do not prove those release conditions.

### Findings that determine the design

| Finding | Current source anchors | Required response |
| --- | --- | --- |
| Packaging forces all media into every page load | `scripts/build.mjs`, `scripts/embed-show-assets.mjs`, `bmbptv.html` asset constants | Extract media unchanged; build normal cached web assets. |
| Player ownership depends on a mutable global `p` and seven fields copied through `state` | `coopPersonal`, `coopSave`, `coopSwitch`, `coopWith`, around lines 3884–3892 | Store personal state on identified players; pass the player explicitly through simulation and attribution. |
| Runtime behavior depends on captured implementations and wrapper order | `coopBase`, `update` at 3406/4713/7143/7294/7805; setup wrappers near 8901 and 9365 | Replace each complete behavior chain with explicitly ordered functions as its subsystem is migrated. |
| One object mixes authoritative state, local menus, presentation, tools and wire data | `resetRun`, `coopSnapshot`, `coopReceiveState`, `menuRestore` | Separate world, session policy, view state and network DTOs. |
| Menu markup and styles are repeatedly constructed and superseded | `menuSetup`, `MENU_REFRESH_CSS`, `SHOW_CSS`, `ROOM_EDITOR_CSS` | Rebuild the final visible screen once, under one component owner; consolidate styles by screen. |
| A built copy is created, but most browser checks serve source | `playwright.config.mjs`, `tests/helpers/game.mjs`, `tests/delivery.spec.mjs` | Establish distinct scenario-build and real production-build tests before changing delivery. |
| Team submissions have no owner and acknowledgements are keyed only by run | `recordTeamClean`, `recordTeamMerge`, `recordTeamRun`, `recordSync`, around 4430–4635 | Add an owner-bound team outbox and a conservative legacy reader; test account switches and in-flight responses. |
| Cosmetic events are dequeued before per-peer send success; oversized snapshots can still exceed the send cap after trimming | `coopWireTick`, `coopSend`, `coopSnapshot` | Give cosmetic loss a deliberate bounded policy; prove supported snapshot sizes and implement recovery when needed. These are distinct from durable record delivery. |

Keep improvements already present: per-room packed enemy rows, UTF-8 accounting, records on every tenth active-play snapshot and full boundaries, cached HUD text, paint-layer reuse, bounded imports, account-owned progress streams, input edge handling, and the prior collision/credit fixes. They are not unfinished optimizations.

## 2. Decisions

| Area | Decision | Why it is worth making |
| --- | --- | --- |
| Build and language | Vite and TypeScript; Node 24 and npm retained | Normal modules, asset URLs, a maintained development server and checked data boundaries replace bespoke single-file packaging. Pin exact compatible versions at implementation start. |
| Game runtime | Retain Canvas 2D, procedural sprites, bitmap lettering and the 60 Hz simulation | No measured rendering limitation justifies porting all room art, timing and collision behavior to Phaser, PixiJS, Godot or another engine. |
| Menus and tools | Preact components and hooks; ordinary CSS | The records, lobby, settings, developer forms and room editor benefit from explicit component ownership and keyed updates. No React compatibility layer, signals store, general router or UI kit is required. |
| In-game HUD | Small explicit DOM renderer in a separate owned subtree | Preserve stable nodes and the existing approximately 12 Hz refresh. World updates do not enter component state every frame. |
| Rules and state | Mutable typed world data; explicit player IDs; pure rule helpers and ordered systems | Avoid both implicit globals and an unnecessary immutable-state/ECS rewrite of hot loops. |
| Services | Keep Supabase, Google PKCE and native WebRTC with current signaling/relay options | The services solve real requirements. Vercel hosts static assets; it is not the multiplayer simulation server. |
| Testing | Vitest for extracted rules; existing Node/PGlite checks and Playwright retained | Move suitable assertions to faster tests without discarding behavioral coverage. |
| Quality checks | TypeScript strict checking, ESLint import/ownership rules and file/line size limits, Prettier | Make boundaries and readable source enforceable. Vite compilation is not type checking. |
| Delivery | Same GitHub history, Vercel project/domain, Supabase project and stable URLs | Preserve account identities, browser storage origin, bookmarks and OAuth callbacks. |
| Offline scope | Hosted application; loaded solo gameplay and local saving survive loss of connectivity | Opening a downloaded HTML file is retired. Cold-start offline installation, a service worker and a new portable export are outside this rebuild. |
| Maintainers | AI coding agents only; mainstream tooling with large public documentation; enforceable rules instead of prose conventions | Agents navigate by search and bounded reads and verify by running checks, not by reviewing diffs. Custom frameworks, clever code and rules that only a reviewer would catch are the expensive choices here. |

These tooling choices use supported integration paths: [Vite's TypeScript guidance](https://vite.dev/guide/features#typescript) requires a separate type check, [Preact documents Vite integration](https://preactjs.com/guide/v10/getting-started/), and [Vercel supports Vite deployments](https://vercel.com/docs/frameworks/frontend/vite). Do not assume a particular Vite internal bundler or use the obsolete claim that it merely wraps the repository's current esbuild version.

Keep all original music and voice bytes in the first rebuilt release. Externalizing the twelve WAVs already removes them from JavaScript parsing; lossy re-encoding adds an avoidable audio-comparison variable. Do not introduce new music, balance adjustments, branches, account requirements or content removals as part of extraction.

## 3. Product contract

The current game, supported by its source and tests, defines the reference. Historical design concepts do not override later product decisions. Known defects listed in this plan are intentional corrections, not behavior to preserve.

| Surface | Preserve | Existing tests to retain and extend |
| --- | --- | --- |
| Identity and start | Host's Big Show cobalt/pink/gold artwork and type; Press Start, contestant pass, menu hierarchy; eight A–H perks and ten-second default; 4.6-second pixel stage, four numbered booths, down-then-right exit | `menus`, `contestant-pass`, `contestant-stage`, `starting-perks`, `menu-layout` |
| Main circuit | Money Pit → Motor Pool → Dead Air → Rotor Dome → Crossfire → Furnace → Last Stand → Vault → House → cash out; north progression, optional west secrets and south returns; map inspection never teleports | `circuit`, `expansion`, `difficulty-feedback` |
| Circuit secrets | Fan Club, Spare Parts, Cold Storage, Hangar Nine, Off Camera, Cold Feed, Sponsor Suite, Gold Room, Winner's Lounge; current completion-time thresholds and failure rules | `circuit`, `difficulty-feedback` |
| All practice rooms | Geometry, Gauntlet, TILT, Robotron/Last Human, Halo/Ringfall, Powder Keg, Haunted Hotel, Paint the Town, Star Drift, High Noon | `expansion`, `theme-experiments`, `arcade-evolution`, `smoke` |
| Practice progression | Each room's actual objectives, actions and finale; Geometry's survival encounter and Robotron's five waves are not generic three-phase bosses. Retain all nine practice secrets: Relic Vault, Coin Return, Human Sanctuary, Reclaimer Cache, Fuse Box, Lost and Found, Backlot, Observatory, Private Mail Car | `difficulty-feedback`, `theme-experiments`, `dev-tools` |
| Combat and feel | Movement, radii, cadence, damage/credit, weapons, shields, six-second protection, 1.5-second vehicle entry protection, vehicles, boss phases, hit freeze, pickups, extra lives at $250,000 and continues | `gameplay`, `expansion`, `audit`, `damage-numbers`, `playtest-feedback` |
| Perks and personal rewards | All eight perks; themed-room suspension and death/reset rules; earned stats retained; eight bonus types and five tiers with current Luck odds; three choices per contestant, individual selection/default after ten seconds; Double Deal ownership | `starting-perks`, `themed-perks`, `sponsor-bonuses`, `bonus-menu-layout` |
| Local view and controls | Shared 960 × 560 world; ALL/NEAR and portrait rotation; one-second reduced-motion-aware turn; world/screen projection; keyboard, mouse, touch autofire, gamepad edges, room-specific controls | `expansion`, `menus`, `playtest-feedback`, `menu-layout` |
| Online co-op | 2–4 seats, host authority, personal lives/perks/bonuses and credit, shared score, shared exits, readiness, reconnects, host pause and guest-local menus, continues, 30-second spare-life claims and donor last-life protection | `coop`, `coop-records`, `starting-perks`, `difficulty-feedback`, `contestant-stage` |
| Records and privacy | Guest play, stream IDs, per-stream maxima then cross-stream sums/unions, solo/team distinctions, personal attribution, first-account guest adoption, retry safety, opt-in names and account isolation | `player-records`, `cloud-records`, `coop-records`, `contestant-pass`, `checks/database.test.mjs` |
| Room editor | Fourteen ordinary combat setups, ten ordinary enemy types; placement/formations, adaptive/timed/layout-only arrivals, caps, undo/redo, dirty drafts, storage, v1/v2 files, watch/inspect/play and publishing through shared definitions | `room-editor`, `room-layout`, `room-editor-ui` |
| Developer features | F8/F9, all 37-map tour, presets, tuning, diagnostics, actual damage numbers, frame stepping and reports; persistent record exclusion; no online authoring/tuning | `dev-tools`, `damage-numbers`, `smoke` |
| Audio and menus | Original track/clips, synthesized effects, priorities, cue spacing and cancellation, ducking, volumes, pause/resume; focus traps/return, stable touch targets, confirmation behavior and settings persistence | `delivery`, `gameplay`, `playtest-feedback`, `menus`, `menu-layout` |

Test names above refer to `tests/<name>.spec.mjs` unless a full path is given. They are starting coverage, not proof that each requirement is already exhaustively checked. During implementation, map each preserved assertion and any uncovered requirement to its successor test. The product contains **37 maps: 9 normal + 9 circuit secrets + 10 practice + 9 practice secrets**. The editor's fourteen setups are a narrower authoring scope, not the map total.

## 4. Architecture to build

Use one application and one repository, with these ownership boundaries:

```text
index.html                     game entry shell
privacy.html                   existing policy and terms
src/
  main.ts                      composition and lifecycle
  app/                         sessions, commands, screen routing, UI projections
  game/
    model/                     World, Player, RoomState, IDs and run counters
    systems/                   fixed step, combat, rewards, encounters, progression
    rooms/                     ordinary, prize, House and ten themed families
    content/                   canonical definitions, tuning defaults, shared IDs
  render/                      Canvas, room renderers, sprites, camera, visual effects
  input/                       device adapters, input frames and action routing
  audio/                       device lifecycle, assets, synthesis and cue scheduling
  online/                      signaling, transport, sessions, DTOs/codecs/validation
  records/                     accounting, merge, local storage, owned outbox, auth/sync
  ui/                          Preact screens, focus/navigation, DOM HUD, CSS
  tools/                       editor and developer UI; local scenario controls
  assets/                      media files, checksum manifest and notices
tests/
  unit/ integration/ e2e/ fixtures/ visual/
  harness/                     scenario API and temporary reference adapter
supabase/migrations/            existing ordered history
scripts/                       build checks and focused maintenance commands
```

### World, authority and local presentation

`World` owns run/room progression, players, entities, authoritative timers and per-player run counters. Personal lives, perks, cooldowns, inventories, accumulated bonuses and reward choices live only on their player. Systems receive an explicit player or player ID; damage and delayed projectiles retain the credited owner. Solo is the same simulation with one player.

The application owns a separate session policy: authority (`local`, `host`, `guest`) and purpose (`campaign`, `practice`, `developer`, `editor-test`, `demo`). Session construction rejects invalid combinations. Entering developer mode checkpoints legitimate progress first and disables further career recording for the rest of that run. Reloading settings never activates a test. Client-supplied flags cannot make a test eligible for records.

Local screen state, focus returns, confirmations, camera preferences, render caches and audio devices are not fields in the authoritative world. Guests keep a validated authoritative snapshot separate from interpolation/prediction state. Rendering, diagnostics, resizing and changing views cannot mutate the simulation or advance its random source.

Represent guides as a screen variant such as `{ kind: 'guide', themeId }`, driven by the full ten-theme catalog. Do not derive the screen union from literal `state.mode` comparisons: the legacy system dynamically assigns `geoGuide`, `powderGuide`, `hauntedGuide`, `paintGuide`, `driftGuide` and `trainGuide`. The other four guides, confirmations and all return paths remain covered too.

### Simulation and effects

Keep the current 1/60-second step, frame-delta clamp, accumulator cap and effective system order initially. Preserve early returns and timer distinctions for class choice, contestant entrance, room briefing, freeze, host pause, guest menus, developer stepping and ordinary play. Wall-clock connection deadlines belong to networking; gameplay timers belong to simulation.

Core rules import only model/content/math and narrow contracts. They do not import DOM, Canvas, Preact, Web Audio, storage, Supabase or WebRTC. Use explicit inputs and injected random/clock dependencies. Systems may mutate owned arrays for performance; TypeScript does not require rebuilding every entity each tick.

Produce typed, bounded presentation events after a step for audio, announcements and effects. Durable records derive from authoritative per-player counters and checkpoint boundaries, not from a best-effort audio/effect queue. Distinguish damaging entities from their visual representations before moving anything into an effects collection.

Initially preserve random-call order through a compatibility adapter. Then separate simulation and cosmetic randomness as one deliberate change, with recorded simulation choices and rule/probability tests. Old seeded tests share `Math.random` with rendering/audio; equal seeds alone do not prove equal scenarios after that separation. Do not replace changed expectations indiscriminately.

### Room composition

Ordinary rooms share encounter/progression systems and validated blueprint data. Prize rooms, the House and each specialized theme keep their actual mechanics. Use small explicit room hooks for entry, stepping, actions and exit; add collision/damage hooks only where a real room needs them. The application assembles a registry; imports do not self-register through side effects.

Keep simulation, room rendering, wire schemas, guides and developer field descriptions in separate modules. A simulation room must not import a giant interface that also draws Canvas, builds UI, plays sound and sends packets. Shared systems ask for the active room's behavior or capabilities instead of accumulating theme-name branches. Direct room-ID comparisons remain legitimate in route/content validation, explicit dispatch and tests; a blanket ban would reward hiding necessary logic.

Use discriminated entity/room types and runtime validation at untrusted boundaries. Preserve stable IDs. Share runtime/editor blueprint validation and publish shipped overrides as content data; the currently empty `SHIPPED_ROOM_BLUEPRINTS` is an intentional authoring extension point. Do not require every enemy to have packed network rows if it is serialized through another explicit representation, such as the House boss.

### UI, input and tools

Preact owns each converted screen's entire subtree. The Canvas and imperative HUD remain separate roots. Render from small stable view models and dispatch typed application commands; components cannot reach into mutable world arrays. Use stable keys for editor rows and controls, and retain focus/controller utilities at the screen boundary. Keep current IDs during migration when they support valid tests, without treating every private selector as an everlasting product API.

Build from the final rendered screens, not the obsolete markup that boot later replaces. Start with Settings to verify keyboard/gamepad focus, persisted controls, and return-to-pause behavior. Convert shared dialog/header/footer/tab patterns once; use CSS tokens and screen-owned styles. Preserve the existing visual design and functioning accessibility work. Remove runtime style injection and superseded cascade layers after the owned screen passes comparison checks; `!important` counts alone are not a deletion criterion.

Input adapters normalize keyboard, mouse, touch and gamepad input into movement/aim frames and edge-triggered actions. One router decides whether the active screen or arena owns an action. Preserve text-field editing, held-key suppression across screen changes, camera projection, and distinct perk/room actions. Host remote inputs pass through validation into the same player systems.

Developer and editor UIs load on demand and remain shipped features. Small tuning defaults, runtime validation and explicit local test controls are available without loading those panels. The room editor uses the same content and scheduler as normal gameplay. No gameplay module may depend on an opened tool panel or a lazy UI schema.

All adapters have explicit initialization/disposal. A restart or development reload must stop the old animation loop and intervals, unbind input and subscriptions, cancel pending async work, and close peer/audio resources as appropriate. Session-generation checks stop late promises from installing work into a replacement session.

### Rules for an agent-maintained codebase

No human reads this code. Its readers are coding agents that find code by search, load it in bounded chunks, edit by exact-text replacement and verify by running commands. Optimize for that reader. Reader-oriented practices such as small modules, specific names, types and tests are kept for that reason, not for style. Human-social artifacts such as onboarding narratives, review ceremony and hand-polished terse code are not kept. The current source shows the cost of ignoring this: one 9,440-line file, 17 code lines longer than 2,000 characters, four runtime replacements of `update`, and screen names built by string concatenation, none of which an agent can read or find in one step.

1. **Bounded files and lines.** Source files stay under 400 lines and Prettier keeps lines under 120 characters; generated files and split content tables are exempt. Enforce with lint (`max-lines`, `max-len` or the Prettier check), not convention. A file an agent cannot read in one call or edit by exact match is a defect.
2. **Greppable identifiers.** Every room, enemy, perk, screen, command, event, tuning value and storage key is a literal declared once in `game/content/` beside its display name. No computed names such as `id + 'Guide'`, no string-built property access to reach behavior, no renaming re-exports. A playtester's words must lead to the ID by searching the content catalog.
3. **One shape per kind, one reference.** The phase 3 slice (Money Pit, Fan Club, the Settings screen, one native peer test) is the reference implementation. Every later room, screen, system and test copies its shape. Changing the pattern means changing the reference first, then the copies.
4. **Rules become checks.** An architectural rule that `tsc`, ESLint, a content validator or a test cannot enforce is written in the operating manual with the exact command that verifies it. Prose-only rules do not survive agent turnover.
5. **Product values are data.** Every playtest-facing number or text (timers, damage, spawn counts, prices, thresholds, guide copy, names) lives in typed content/tuning tables with runtime validation and a unit snapshot of effective values. The 292 existing `dv('...')` developer tuning keys seed that table. Systems never embed product literals. A feedback prompt then becomes a one-line data change plus a snapshot update.
6. **Plain types.** Strict TypeScript with discriminated unions and simple generics. No type-level programming, conditional types or clever inference; agents handle those badly and their errors are opaque.
7. **Comments carry invariants, not narrative.** A `// WHY:` line on any non-obvious constraint or ordering; nothing else. No commented-out code, no ownerless TODOs.
8. **Per-directory README.** Each top-level `src/` folder has a README under 40 lines: purpose, allowed imports, the reference file to copy, and the check command.
9. **Operating manual.** The target `AGENTS.md` becomes the agent's manual: repository map; a "to change X, edit Y and run Z" table for the common prompts (tune a value, change text, add a room, add a perk, add a screen, add a record field, change the wire schema); the check commands and their time budgets; the delivery rules; and the invariants. Keep it under 200 lines and link the directory READMEs from it. Long design prose is not maintained; the product contract in section 3, the tests and the content tables are the specification.
10. **Feedback log.** `docs/FEEDBACK-LOG.md` records each feedback-driven change in one line: date, the playtester's words, the value or behavior before and after, and the covering check. Agents read it before retuning anything, so feedback does not oscillate.
11. **Mainstream tools only.** Vite, TypeScript, Preact, Vitest and Playwright as documented upstream; no in-house framework, DSL, code generator or configuration layer. Agents know public tools well and ours not at all.
12. **Deterministic checks.** Seeded randomness, fixed steps and frozen clocks in every test. Zero retries. A flaky test is quarantined the same day with a dated note in the operating manual, never retried to green.

## 5. Migration mechanics

### Replace the test access mechanism before breaking the closure

This is the first dependency to resolve. Do not introduce a Proxy/`with` evaluator or a registry that imitates arbitrary lexical scope.

1. While the original closure still exists, add a **test-only typed scenario API** through its existing response-injection point. It provides named setup operations, input, fixed stepping, content overrides, network-fault controls, and detached observations. Its legacy implementation calls the actual game's rules and reads the current bindings through accessors, including after `resetRun` replaces objects.
2. Migrate the existing helper and specs in small groups from string `eval` to that API on the unchanged runtime. Retain assertions, threshold cases and native transport/cloud tests. Setup operations may create bounded fixtures, but must not reimplement rewards, damage, validation or other rules under test. Complete this conversion before moving runtime bindings across modules. The old eval hook survives only during this initial test conversion, then is removed.
3. In the packaging change, **rewrite `loadGame` itself**: remove its import-time read of `bmbptv.html`, marker assertion, root-response fulfillment and hard-coded source/port assumptions. Keep controlled storage/RNG/frame setup where needed and navigate to the configured test entry. Update direct source surgery in room publishing tests to inject validated content through the test entry before application creation.
4. Produce an isolated scenario build with its test-only entry and API, importing the same application modules. It uses a separate output directory and server port. Production has neither that entry nor its API. Test collection, startup, instrumented scenarios, and uninstrumented production journeys are separate checks.
5. As systems move, replace the legacy implementation behind those named operations with the new application/simulation APIs. Delete the legacy adapter after its last consumer. Final unit tests import modules directly; browser scenarios use the finite scenario API.

A Vite injection plugin alone cannot fix the old loader: its file read and marker assertion happen before a request, and the fulfilled response bypasses the served page. An in-page shim cannot repair that earlier failure either.

### Extract ownership and behavior together

Do not first inline every wrapper into a giant new function. Captured aliases are live call sites, and flattening is not automatically behavior preserving. For each migrated subsystem:

1. List the declaration, all replacements/captured aliases, setup order, early returns and callers.
2. Record behavior for solo, host, guest, practice/test and paused/class-choice states.
3. Move the complete responsibility into its owner, preserving invocation order and attribution.
4. Migrate all consumers, run relevant scenarios, and remove the obsolete wrappers and aliases in the same slice.

For example, the co-op `update` skips guest simulation; player updates iterate connected living seats; guest actions send a request instead of applying damage; door transitions require living players at the same exit; host extra-life awards affect the team. Audio forwarding has its own host condition. Replacing all of this with `if (coop.running)` is incorrect.

There is one integrated candidate. A temporary legacy runtime may remain during extraction, but there is **one owner per field and one simulation per tick**. Transfer ownership explicitly at a subsystem boundary. Do not copy the entire new world into old globals every frame and later copy it back. Untouched legacy callers use a narrow adapter until converted; the adapter has named consumers and a removal gate. No two writers, hidden shadow world or parallel replacement game may become permanent architecture.

### Packaging and loading

Extract all 37 payloads to named media files and create a checksum manifest from the frozen source. Keep the twelve supplied WAV hashes, all nineteen additional voices, music, image alpha/dimensions, font and applicable notices. First externalization preserves the existing stylesheet order and effective boot order; cosmetic cleanup follows separately. Format extracted code in separate diffs, without formatting embedded payloads or changing rules simultaneously.

Vite owns the application/module graph and imported asset URLs; configure media as external files, including disabling automatic small-asset inlining where needed. Use a minimal public directory only for genuinely stable paths. Asset import behavior is documented in [Vite's asset guide](https://vite.dev/guide/assets). Source artwork, prompts and QA videos never enter the deployed public tree.

Load all gameplay modules and room renderers before starting a run. They may occupy build-generated eager chunks; there must be no new code fetch at a room transition. Lazy boundaries are limited to editor/developer UI and the configured Supabase client. The main-menu contestant pass and OAuth callback may need the cloud client immediately after configuration, not only after opening Records.

Prefetch small speech/art/font resources early enough to preserve the opening experience. Unlock/resume audio inside the user gesture before awaiting network work. Music loads independently and streams through the existing mix. Preserve cue priority, expiry and cancellation when a voice arrives late; failed media or records requests cannot prevent solo gameplay. Test delayed/failed assets and blocked autoplay explicitly. A loading failure must offer a usable retry or a quiet optional-audio fallback, not a blank game.

## 6. Persistence and multiplayer contracts

### Existing formats

| Boundary | Preserve |
| --- | --- |
| Local settings | `bmbp-tv-v1`, supported settings and one-time legacy best-score adoption without invented counters |
| Career streams | `bmbp-records-v1`, existing `version: 1` rows, stream UUIDs, owner IDs, progress fields, maxima/unions and cross-stream sums |
| Camera and developer settings | `bmbp-camera-v1`; `bmbp-dev-tools-v1`; `bmbp-dev-settings` version 1 exports; loading presets never starts a test |
| Editor | `bmbp-room-editor-v1`, current payload version 2; `bmbp-room` file versions 1 and 2; 250,000-byte bound and existing validation/caps |
| Co-op identity | `bmbp5-name`, session `bmbp5-session-<code>`, stable seat/rejoin semantics; no token exposure in diagnostics |
| Signaling and channels | Existing configurable PeerServer-compatible protocol, peer prefixes `bmbp5-` / `bmbp5-guest-`, `bmbp-control` and `bmbp-state` channels, signaling parameters and optional relay/TURN behavior |
| Auth | Supabase SDK session/PKCE handling, account epoch checks, `bmbp-open-record`, callbacks at all supported entry paths |
| Database | Four ordered migrations; `bmbp_players`, `bmbp_devices`, `bmbp_team_runs`; `bmbp_save_progress`, `bmbp_set_profile`, `bmbp_save_team_run`, `bmbp_leaderboard` |
| Content | Persistent room/secret, weapon, perk, prize, achievement and stat IDs; keep historical discoveries outside current circuit totals |

Port existing validators rather than trusting TypeScript at network/storage boundaries. Check content IDs against the **effective schema after all migrations**, not against each historic migration's old allowlist. Applied SQL remains immutable. No new database schema is needed for the planned client refactor; any later SQL correction requires an additive migration and its own tests.

### Fix the team outbox's missing ownership

The reproduction used the existing cloud harness with account A, persisted a synthetic two-seat team result through `recordTeamRun`/`recordPersist`/`recordSync`, then opened a new page in the same browser storage authenticated as account B. B did not participate. `bmbp_team_runs` nevertheless contained both account IDs for that run. `recordSync` submits every legacy `records.teams` entry with the currently signed-in ID; no owner survives cleaning/persistence.

Make this an isolated, tested correctness change in phase 1, after the scenario API has established the unchanged reference behavior. Carry the corrected contract through later extraction:

- Introduce a versioned, additive team-outbox store, proposed key `bmbp-team-outbox-v2`. A contribution contains immutable run ID and local participant/record-stream identity, its owner or unclaimed-guest status, score/seats/win data, and owner-scoped acknowledgement state. Bind it to the run's accounting stream when earned, not to whichever account is active when syncing.
- Adopt genuinely new guest contributions only through the same first-account ownership transition as their progress stream. Sign-out or account switching cannot reassign them. Async responses carry the account/session epoch and cannot acknowledge or merge a different owner's work.
- Continue reading old career rows without re-keying, resumming or resetting them. Retain legacy team entries as recoverable local data. Their missing owner cannot safely be inferred from the account currently signing in.
- Recover a legacy contribution only from trustworthy existing attribution, such as the current user's own cloud membership returned under RLS or a persisted link to an owned accounting stream. A matching score or a known run ID is not ownership evidence. Unattributed legacy entries remain local and are not uploaded as another account's participation. Do not silently discard them or invent memberships.
- Keep migration markers/backups and source values until successful validation and persistence. Quota failure or interruption must leave the originals usable. Test repeat migration, rollback and an old tab rewriting the legacy store; no automatic bulk re-adoption.

This preserves existing cloud rows and legitimate career progress while stopping false team attribution. It does not turn client-reported arcade scores into a server-verified anti-cheat system. Already misattributed production rows cannot be reliably identified by this audit, and this plan does not authorize guessing or deleting them.

### Co-op boundary and failure policy

Retain host authority, 20 Hz snapshots initially, native browser transport, current prediction/interpolation, sequencing/epochs, per-seat input/action validation, reconnect behavior and sparse record transmission. Serialize an explicit DTO rather than spreading the runtime world. Parse and validate into a temporary candidate; only an accepted complete message may advance the sequence or replace live state.

Freeze current `COOP_BUILD='bmbp-online-26-personal-bonuses'` fixtures during extraction. The rebuilt wire boundary receives a new compatibility generation when its representation changes; old/new joins reject clearly and never attempt to mix state. Carry both an explicit protocol version and an automatically supplied immutable release/build identifier covering game rules/content, not merely a schema hash. Compatible shapes with different rules are not enough for co-op.

The 65,000-byte send/receive limit and 57,000/62,000-byte cosmetic trims are current contracts. Historical benchmark packets are synthetic workloads, not typical WAN traffic or proof of worst-case capacity. Re-run them and add reachable high-count states, long names, full records/inventories, personal gifts and every room state.

If supported authoritative state can still exceed the cap, add a bounded reliable full-state fallback behind the codec: versioned epoch/sequence-tagged parts, explicit byte/part limits, timeout, one in-flight assembly per peer, and atomic validation/application after completion. Stale, duplicate, oversized and incomplete assemblies must leave the current world untouched. Measure the limits from the supported state envelope and test native channels under backpressure before release. Never omit enemies, rewards, ownership or required room state to make a packet fit. A delta/binary codec is not a prerequisite for this correction.

Ordinary cosmetic bursts may be discarded when congested; they must not delay gameplay or become an unbounded queue. Time-sensitive voice/notices may use a bounded per-peer queue with expiry and sequence deduplication. Record correctness must remain independent of whether those events arrive. Preserve pause/late-cue cancellation. Specify and test these policies instead of accidentally relying on `splice` before send success.

## 7. Ordered implementation and exit gates

Each phase leaves one runnable candidate with focused checks green. Run the full applicable regression matrix at phase exits and before release, not after every mechanical function move. Track temporary adapters, removed assertions, intentional behavior changes and unresolved gates in this plan during implementation.

| Phase | Work | Exit evidence |
| --- | --- | --- |
| **0. Freeze and prepare** | Start an isolated worktree/branch from the then-approved target revision and amend `AGENTS.md` in its first commit (section 9); record reference commit/build/media hashes and current upstream changes. Capture fixtures, effective wrapper order, viewports and performance scenarios. Establish integration delivery guidance and start the operating manual and feedback log. | Reproducible baseline; preserved requirement-to-test mapping; saved-data/room/preset fixtures; reviewable visual reference; named measurement environments. |
| **1. Make tests independent of lexical scope** | Add the finite scenario API to the unchanged closure. Migrate helper consumers and direct source surgery while retaining rule assertions. Then reproduce the team-account bug as a regression and implement the isolated owned-outbox correction. | Original behavior passes through the new API; the new ownership/migration regression fails on the reference and passes on the corrected candidate; no arbitrary string evaluator remains in scenario tests; fixture setup invokes real rules. |
| **2. Replace packaging** | Vite/TypeScript project; external unchanged media, manifest, CSS files and small HTML; initially retain the legacy runtime. Rewrite test loading, add scenario and production build outputs, routes and config isolation. Separate formatting changes. | Full mapped scenarios pass; uninstrumented built-page journeys pass; all 37 assets match; HTML below 50 KB; no embedded media in game HTML/JS; supported paths and missing-asset responses verified. |
| **3. Prove the ownership model** | Convert Money Pit plus its Fan Club detour and return, from start/perk/stage through combat, personal gifts, doors, pause and recording. Include two native peers, snapshot application and a Settings component. | One field owner/tick; explicit player attribution; correct solo/host/guest paths and clocks; familiar rendering; focus/input and disposal tests pass. Refine interfaces here before spreading them. |
| **4. Migrate systems, rooms and services** | Complete ordinary encounters/vehicles/perks/rewards, Vault and House; then Geometry, the five experimental rooms, Gauntlet, TILT, Robotron and Ringfall, including every secret. Move rendering, audio, records and networking alongside each behavior slice. Preserve the corrected outbox and reproduce/resolve packet-boundary issues. | All campaign paths, ten practices, eighteen secret returns and 37-map tour work; no player swapping or runtime wrapper replacement in converted code; ownership/migration and native 2/3/4-seat cases pass. |
| **5. Complete UI and authoring** | Convert remaining screens: help/guides, title/pass, pause/results, perk/class choice, map/lobby/records, developer UI and editor. Consolidate CSS and lazy tool loading; preserve shared blueprint/preset contracts. | Responsive/accessibility/input matrix passes; all tools remain available and isolated; actual v1/v2 files round-trip; current artwork and effective styles match references. |
| **6. Remove scaffolding and enforce boundaries** | Delete legacy runtime/adapters, obsolete embedding/server paths, old test loader and replaced DOM/style builders. Move pure cases to Vitest, enforce dependency rules, verify emitted bundles and profile. Update current development/operating guidance. | No migration shim, arbitrary eval or test entry in production; strict types and boundary checks pass; retained assertions mapped to successor tests; measured performance/CI results meet gates. |
| **7. Validate and deliver** | Complete the release matrix below on a stable preview, reconcile latest main, run required checks on the final candidate, then merge/promote through the original repository's authorized workflow. Verify production and rollback readiness. | Complete acceptance evidence, merged PR and verified deployment, preserved records/URLs/auth/co-op, previous deployment and persistent data recoverable. |

Service/UI work can interleave with room slices once ownership is proven. Do not postpone player ownership until every room has been moved, and do not make every leaf a separate package. Source modularization is complete only when the legacy closure is gone and the boundaries work without its globals.

### Single cutover

The rebuild reaches production once, at phase 7. Production stays on the current source until then, and no phase candidate is deployed to players; the phase 1 outbox correction ships with the cutover. Phase exits still produce one runnable candidate with focused checks green, but they are milestones for review, not releases. Feedback-driven changes to the live game continue on `main` through the normal delivery workflow. The agent mirrors each such change into the integration branch as it lands, with a feedback-log entry naming the original commit, so reconciliation is continuous and the cutover reconciles nothing older than the last mirrored change.

The main uncertainty is migrating player/room ownership and the test/UI interfaces, not extracting media. Re-estimate remaining work after phase 3 from completed slices and outstanding requirements. Earlier four-to-seven-week and sub-week promises were not established by implementation evidence; this plan makes no calendar guarantee.

## 8. Acceptance and verification

### Automated checks

Implement a single documented `npm test` entry that runs the required checks through these focused scripts (names may be introduced as the relevant layer exists):

| Command | Required scope |
| --- | --- |
| `npm run check` | `tsc --noEmit`, ESLint including file/line size limits, format check, dependency boundaries and content invariants |
| `npm run test:unit` | Vitest: rules, clocks, secret boundaries, sponsor probabilities, spawn scheduling, record merging, outbox ownership, validation and codecs |
| `npm run test:quick` | `npm run check` plus `npm run test:unit`: the inner loop for every change, budgeted under 60 seconds on the development machine |
| `npm run test:records-db` | Existing real migration/PGlite security, ownership, input and board checks, extended for any changed contract |
| `npm run test:browser` | Built scenario entry with production rules; current behavioral coverage and native WebRTC/cloud harnesses |
| `npm run test:production` | Clean production build served without test instrumentation: splash/start/stage/combat/pause, practices, menu/records states, editor/dev launch, routes, assets, callback bootstrap and absence of private test APIs |
| `npm run build` | Deterministic deployable output and emitted-file/manifest checks; no test build or archive in `dist` |

The operating manual maps each kind of change to the checks it needs; `npm run test:quick` runs after every edit, the affected browser specs before a commit, and the full matrix at phase exits and releases. Do not run an entire instrumented suite twice and call that production coverage. Maintain separate ports/output directories, avoid reusing an unrelated running server in release checks, and exercise actual Vercel rewrites/cache/error behavior on preview. Old byte-for-byte HTML-copy assertions become asset-integrity and built-route checks; gameplay assertions survive according to their behavior, not their old file location or raw test count.

Enforce import direction: simulation cannot import browser/services/UI/tools; production cannot import test fixtures; tools consume shared rules rather than the reverse. Disallow reassignment/monkey-patching of exported runtime behavior. The composition root may use browser APIs; scope lint rules to actual responsibilities instead of banning every DOM lookup outside two arbitrary folders.

### Required fixtures and regression scenarios

- Empty/corrupt/blocked/quota-limited storage; legacy best only; complete guest and account records; historical discoveries; unchanged stream IDs and totals after repeated migrations.
- First guest adoption, sign-out, a second account, account change during a run or sync, offline acknowledgements lost and retried, multiple browser tabs/devices, and rollback after new progress. Include the reproduced false team membership and cross-account acknowledgement cases.
- All eight perks and personal five-tier rewards with four players; exact timers, death/continue, suspended inventories, reconnect without rerolls and no duplicate credit.
- All nine circuit levels, every earned/skipped/failed secret, returns to cleared parents without another gift, ten practice completions and the full developer tour.
- Room/preset import/export using actual files; v1 upgrade, v2 layouts, caps, malformed/oversized data, field focus, undo/redo and test isolation.
- Native 2/3/4-browser co-op with controlled signaling; guest prediction/local menus, host pause, stale/malformed packets, build mismatch, disconnect/rejoin/cancel, life claims, peer backpressure and maximum-state recovery.
- Missing/delayed media/config/chunks, disabled cloud, actual bundled Supabase client against migrations, autoplay rejection, background/resume and disposal/restart.

Use exact checks for money, lives, ownership, inventories, routes, unlocks, records and validation acceptance; justified tolerances for positions/velocities. Scenario controls are not a substitute for a few uninstrumented end-to-end journeys. Test comparison evidence must not be generated solely by the new implementation's own assumptions.

### Visual, device and performance gates

Capture the reference and candidate at 1440 × 900, 768 × 1024, 390 × 844, 320 × 568 and 667 × 375. Include splash/menu/pass, perks/stage, ordinary and each themed arena, gifts/bosses, map, records/account/boards, lobby, settings, results, editor and diagnostics. Compare seeded/frozen frames within the same browser engine. Cover ALL/NEAR, reduced motion, long records, four-player overlays, focus and scrolling. Review intended differences instead of blindly accepting new screenshot goldens.

Human comparison is the owner's and playtesters' sessions on the built preview, guided by a short checklist the agent prepares; there is no separate QA team. It covers movement/aiming, combat readability, hit feedback, speech/music timing and each theme's identity. Physical touch, controller and mobile Safari checks cover safe areas, orientation, audio unlock and background/resume. Browser emulation is useful but does not prove device performance or controller feel. These checks belong to final release; useful implementation can continue while device access is arranged.

Measure cold/warm transfer, time to usable menu and arena, parse/decode work, p50/p95/p99 frame cost, long tasks and retained memory after repeated sessions. Use the same named hardware/browser/settings and workload for both builds, including busy Geometry, TILT, Robotron, Paint, Ringfall and four-player ordinary combat. The current codec microbenchmark is not an FPS benchmark.

Release requirements: HTML under 50 KB uncompressed; external unchanged media; all gameplay code ready before combat; no required supported snapshot silently lost to size; no sustained memory growth from abandoned sessions; no material input/feel regression. Use a **10% p95 frame-time regression ceiling** relative to the recorded baseline as a review gate, repeat noisy measurements, and set absolute loading/frame budgets from phase 0 device data. No unmeasured gzip-size, FPS or CI-duration promises are part of approval.

Split CI into independent check/database and browser jobs when isolation is sound. Retain the **Game tests** workflow, inspect the actual required check names before changing jobs, and preserve those gates with an aggregate result where necessary. Cache dependencies/browsers and bound failure artifacts. Remove the runner disk-purge workaround only after a representative full Linux run proves disk use and completion with the new packaging. Do not trade away network/record/room coverage for a short dashboard duration.

## 9. Hosting, cutover and rollback

Keep `https://bmbptv.vercel.app`, its Vercel/GitHub linkage and the existing Supabase project. Serve `/`, `/index.html` and `/bmbptv.html` as equivalent entries using exact routing/equivalent output; preserve query strings and fragments for OAuth. Keep `/privacy.html` and `#terms`. A missing JS/media file must return a real error, not game HTML through a broad SPA fallback.

Preserve the public-config contract: allowlisted `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY`, with `PUBLIC_SUPABASE_ANON_KEY` fallback and current secret/service-role rejection. Emit only the validated values; do not expose all environment variables or broadly map `PUBLIC_*`. [Vite's environment rules](https://vite.dev/guide/env-and-mode) expose prefixed variables to client code, so this boundary needs a dedicated test. Config and HTML revalidate; fingerprinted assets use appropriate immutable caching.

Ordinary previews default to cloud disabled or a deliberately isolated test backend. Existing documentation says preview and production shared a Marketplace resource; verify actual configuration instead of assuming isolation. Verify the production ledger includes all four migrations, especially `202609170001_team_boards.sql`; never replay already-applied migrations manually. Test real PKCE login on explicitly allowed preview and production paths before cutover.

Core gameplay is eagerly loaded, reducing dependence on later chunk fetches. A stale tab may still fail to load editor/dev/cloud resources after deployment. Handle failed imports at a safe menu boundary, retain local progress and unsaved editor drafts, and offer retry/reload only when data is recoverable. Never automatically reload during a run. Test an old open tab through a new deployment, including offline saves and cloud retry. Do not assume old hashed files remain on the production alias indefinitely.

The current target `AGENTS.md` requires every completed change to be committed, pushed and merged to `main`, and merging deploys production. That workflow is right for feedback-driven changes and remains the default after the rebuild. It is wrong for a partially migrated phase. The first commit of phase 0, on the integration branch, amends `AGENTS.md`: rebuild work never merges to `main` before the phase 7 cutover; every phase stays on the integration branch, while feedback changes to the live game keep using the normal workflow on `main` and are mirrored into the branch as they land. Rewrite `AGENTS.md` into the operating manual described in section 4 as the replacement source exists, and keep its source-of-truth statement accurate at every release. Keep the normal verified delivery workflow for completed releasable work; do not edit away required checks.

Cutover sequence:

1. Freeze the reference deployment and configuration; preserve the old source in Git and its asset hashes. Reconcile production changes made while the rebuild was in progress and rerun affected comparisons.
2. On a stable preview, run the automated, visual, migration, native-network and available device gates. Use permitted test accounts for real sign-in, second-device restore, private/opt-in board behavior and a session across separate networks, including configured TURN/relay where supported. Record any missing gate honestly.
3. Exercise same-origin storage upgrade/rollback using seeded fixtures; a different preview origin cannot establish production-local-storage compatibility. Test the added outbox with legacy readers and old tabs. Preserve originals and owner metadata. Do not roll back to a writer that reintroduces the confirmed cross-account submission defect; prepare a compatible recovery build if needed.
4. Run checks on the final reconciled commit, push the integration PR, wait for all required checks/reviews, and merge with the verified head through the existing authorized workflow. Confirm the resulting Vercel production deployment and smoke-test all entry/policy routes, assets, login/record restoration and co-op.
5. Roll back the frontend on startup, record-integrity, co-op completion or material behavior/performance regression. Verify restored operation and recoverable local progress. Preserve cloud data, storage and migration history; frontend rollback does not reverse persistent changes. Never reset records or delete memberships merely to make a rollback pass.

## 10. Completion and repository cleanup

The rebuild is complete only when all phases and acceptance gates are satisfied: every current map and tool remains, gameplay/presentation parity is reviewed, ownership bugs are fixed, original data/media are preserved, modules have enforceable boundaries, the legacy runtime/test mechanism is removed, the operating manual, directory READMEs and feedback log exist, the size and boundary lints pass, and production delivery and recovery are verified. A green unit suite, a smaller HTML file or a renamed directory is insufficient.

For the implementation repository, preserve canonical artwork, recordings, fonts, notices and approved reference images. Stop putting routine generated test captures in source control; remove obsolete scripts/styles/code only after their replacement and coverage are identified. Keep Git history. Do not mass-delete the target's product rules, policy or asset provenance under the planning-cleanup instruction. Update current run/test/deploy guidance to the final architecture; retain genuinely useful source evidence without maintaining competing rebuild plans.

For **this planning repository**, retain this one document and repository configuration only. Remove the earlier plans, README, review/feedback and compatibility documents, superseded evidence JSON, review-only scripts and old review logs. Their meaningful decisions and compatibility requirements are incorporated above. The target game's tracked source and its production deployment remain unchanged by this planning pass.
