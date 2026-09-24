# Codebase map for a from-scratch rewrite: Big Money Big Prizes TV

**A design, not a description.** Nothing here exists yet. This is how the codebase would be laid out if the game were
rewritten from scratch on the new stack by a team made only of AI coding agents. It keeps every feature of today's game;
section 3.2 says where each one goes. Facts about today's game come from `docs/CODEBASE-MAP.md`, checked against the code
on 2026-09-23.

**The constraint behind every choice:** an agent's context window is the scarce resource, not typing speed or accuracy.
So any change must be possible by loading one small folder plus the short contracts it uses. Today, working on any
feature means working inside one 972 KB script, about 243,000 tokens, where any line can affect any other.

**How to read this document.** Part 1 is the entry map. In the rewritten repo it is `AGENTS.md`, the one file every agent
reads first, and it is all an agent needs to start a task. Part 2 is the full design. Part 3 connects today's game to the
rewrite.

---

## Part 1. The entry map (`AGENTS.md`, under 100 lines)

### 1.1 The game

A twin-stick arcade shooter in the browser, dressed as a TV game show. The main mode is a 9-level route with secret
rooms and a final boss. Ten themed rooms are played from practice, and up to four players can play online co-op. Art is
drawn in code; audio is recorded voices and music plus code-made effects; the game runs fully offline. Agents write and
maintain all of it, while people ask for features and help test.

### 1.2 Commands

| Command | What it does |
|---|---|
| `npm run dev` | Play at http://127.0.0.1:27182 |
| `npm run gate` | Everything a commit must pass, in under 60 seconds: types, lint, unit tests, replays, budgets, docs, scope |
| `npm run e2e` | Browser tests: boot, every screen, phone layout, audio, two-tab co-op |
| `npm run where <words>` | Finds anything: a player's word, a name, an event, a tuning key, a screen, a saved key |
| `npm run replay <file>` | Replays a recorded session; on a mismatch, names the first step and the values that differ |
| `npm run budget [folder]` | A folder's load set, and its largest files and functions |
| `npm run new:room <id>` | Creates a room folder from the template, with its registry lines |

Every tool prints one line per stage and at most five lines for the first failure. Full logs go to `.agent/logs/`.

### 1.3 How to read the repo

1. This file.
2. The `README.md` of the folder you will change: at most 40 lines covering purpose, contract, what it owns, its tests and its tuning keys.
3. That folder's contract file (`<folder>-api.ts`), and the contracts it imports.
4. Only then, the bodies of the files you change.

Never open another folder's bodies. If you need to, its contract is missing something; note that in your task file.
Search with `npm run where`, not by reading files.

### 1.4 Folders and what each may import

| Folder | What it holds | May import |
|---|---|---|
| `core/` | Math that gives identical results on every browser, seeded random numbers, vectors, ids, bounded lists, asserts | Nothing |
| `content/` | Typed game data and its schemas: rooms, route, secrets, enemies, weapons, perks, vehicles, prizes, boosts, sponsors, awards, text, voice cues, sprites, the font, the glossary | core |
| `tuning/` | The registry of every tunable value. Each value is declared once, by the slice that uses it | core, content |
| `sim/` | The deterministic game: the World, the fixed step, events, run configs, the room contract | core, content, tuning |
| `rooms/` | One folder per plug-in room, the shared room kit, two registries | core, content, tuning, sim. A room's view files may also import render |
| `render/` | Everything drawn on the canvas | core, content, sim (read only) |
| `audio/` | Sound effects, voices, music | core, content, sim's event types |
| `input/` | Keyboard, mouse, touch and gamepad, turned into input frames and UI actions | core, content |
| `net/` | Online co-op | core, content, sim |
| `ui/` | Screens, the HUD, menu navigation, styles | core, content, sim (read only), records, persistence |
| `records/` | Player records, awards, the leaderboard, online sync | core, content, sim's event types, persistence |
| `persistence/` | Every value saved in the browser | core, content |
| `editor/`, `dev/` | The room editor and Dev Mode, each loaded only when opened | core, content, tuning, sim, ui, persistence |
| `app/` | The frame loop, modes, input routing, viewport, run launcher | Everything above |
| `main.ts` | The composition root: builds everything and starts the app | app, the room registries |
| `testing/` | The test API and input bots, in test builds only | app |

All folders are under `src/`. Dependencies point one way. There are no cycles, and no room imports another room.

### 1.5 Rules, and the check behind each

| # | Rule | Enforced by |
|---|---|---|
| 1 | A folder's own code, plus the contracts it imports, stays under 40,000 tokens | The gate's budget stage |
| 2 | Other folders are used only through their contract file | Lint: import boundaries |
| 3 | A feature is one folder. Adding one touches that folder, plus at most two append-only registry lines | The gate's scope check, against the task file |
| 4 | File names and exported names are unique, so every search has one right answer | The gate: unique-name check; indexes rebuilt on every run |
| 5 | Nothing is replaced at run time. No event bus, no hidden global state, nothing that depends on load order | Lint; ES module imports are read-only |
| 6 | The simulation is exact: same seed and inputs, same game, on every browser and in Node. It never touches the clock, the page, sound, storage, `Math.random` or the engine's own math | Lint on `sim/` and room simulation files; golden replays in every gate |
| 7 | Data is checked where it enters (network, saves, imports, config). Every loop, list, queue, message and save has a limit | Schemas at the edges; lint |
| 8 | Every fix or change ships with a test or replay that fails without it. Tests are never weakened | The gate: fix and change commits must add or change a test |
| 9 | Tool output is short: a summary, then the first failure | Tool convention; the gate's own output limit |
| 10 | A lesson learned becomes a check, not a paragraph. Tasks and decisions are files in the repo | Each decision record names its check; the gate checks every README against its code |

Size limits, enforced by lint: files at most 400 lines, functions at most 60 lines, lines at most 120 characters.

### 1.6 Where to change what

| The request is about | Go to |
|---|---|
| A themed room (Tilt, Gauntlet, Ringfall and the others) | `src/rooms/<room>/` |
| An ordinary route room or a secret room: waves, doors, hazards, challenges | `src/content/rooms/` (data only) |
| A weapon, perk, vehicle or pickup | `src/sim/weapons/`, `perks/`, `vehicles/`, `pickups/` |
| "Faster", "more", "longer" | The tuning key: `npm run where "<player's words>"` |
| What the host or announcer says | `src/content/text/`, `src/content/voice/`. When it is said: `src/sim/broadcast/` |
| A menu or screen | `src/ui/screens/<screen>/` |
| The HUD | `src/ui/hud/`, plus the room's HUD hook |
| Controls | `src/input/`; the key bindings are data |
| Online play | `src/net/` |
| Saves, records, sign-in | `src/persistence/`, `src/records/` |
| Dev Mode or the room editor | `src/dev/`, `src/editor/` |
| A bug someone saw while playing | Add their recorded session to `replays/bugs/`, then fix where `npm run replay` points |

### 1.7 Definition of done

- `npm run gate` passes. `npm run e2e` also passes when the change touches screens, input, audio or co-op.
- The change includes a test or replay that fails without it.
- Replays still match exactly, unless the task changes gameplay. In that case the affected replays are re-recorded, and the commit gives the reason.
- The folder's README still matches the code.
- Work lands as small commits that each pass the gate. The task file records what is done and what comes next.

---

## Part 2. The design

### 2.1 Stack

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript, strict, ES modules | Types are the contracts agents read instead of function bodies |
| Build and dev server | Vite | Fast. Splits the room editor and Dev Mode into chunks loaded only when opened |
| Graphics | Canvas 2D; all art drawn in code from data (pixel rows and palettes) | No image files; sprites are data an agent can edit |
| Sound | Web Audio; MP3 for voices and music; effects made in code | As today |
| Co-op | WebRTC data channels; the host runs the game | Proven by today's game |
| Tests | Vitest for simulation, replays, data and network; Playwright for the browser | Replays run in Node because the simulation is exact everywhere |
| Dev tooling | ESLint with custom rules; the TypeScript compiler API for indexes, budgets and codemods; knip for dead code | Development only |
| At run time | Nothing else: no engine, framework or library | Offline, small, nothing to update |

### 2.2 The tree

```
AGENTS.md                  the entry map (Part 1)
CLAUDE.md                  points to AGENTS.md; Claude-only notes
index.html                 shell only: canvas, HUD root, overlay root
package.json  vite.config.ts  tsconfig.json  eslint.config.js
src/
  main.ts                  composition root
  core/                    exact math, seeded random numbers, vectors, ids, bounded lists, asserts
  content/                 content-api.ts (schemas) and the data:
    rooms/                 the route, ordinary rooms, their secret rooms, enemy mixes
    text/  voice/  sprites/  and one data file each for enemies, weapons, perks, vehicles,
                           prizes, boosts, sponsors, awards, sound-effect recipes, key bindings, glossary
  tuning/                  the registry of tuning declarations; the frozen per-run tuning object
  sim/                     sim-api.ts, and one folder per system:
    world/  step/  run/  players/  weapons/  perks/  combat/  enemies/  bullets/
    pickups/  vehicles/  rewards/  encounter/  circuit/  phases/  broadcast/  events/
  rooms/                   room-sims.ts and room-views.ts (one line per room), kit/, and:
    geometry/  gauntlet/  tilt/  robotron/  ringfall/  powder/  haunted/  paint/  drift/  train/  house/
  render/                  canvas/  sprites/  camera/  arena/  entities/  effects/  show-art/  touch/
  audio/                   engine/  sfx/  voice/  music/
  input/                   devices/  frames/  actions/
  net/                     transport/  signaling/  protocol/  session/  host/  guest/
  ui/                      overlay/  nav/  hud/  styles/  screens/<screen>/
  records/                 counters, team runs, awards, contestant pass, leaderboard, cloud/
  persistence/             one file per saved key; legacy-import/
  editor/                  the room editor (loaded when opened)
  dev/                     Dev Mode (loaded when opened)
  app/                     loop/  modes/  router/  viewport/  launcher/
  testing/                 test API, input bots, the session-recording format
replays/                   sessions that span slices: route/  coop/  editor/  demo/  bugs/
tests/                     browser tests (Playwright); unit tests sit beside the code
tools/                     gate, index and where, budget, scope, replay, codemods/, templates/
assets/                    audio/announcer (12)  audio/voices (19)  music (1)  fonts (1)  licenses (2)
.agent/
  state/                   tasks/, decisions/  (committed)
  index/  logs/            generated; never committed
docs/                      STATUS.md for the owner, this design, audit history
```

Naming conventions let tools, and agents, tell files apart at a glance:

| Pattern | Kind of file | Counts toward load sets? |
|---|---|---|
| `<name>-api.ts` | A folder's contract | Yes |
| `<name>.data.ts` | Data | No: agents read the schema and query values |
| `<name>-tuning.ts` | Tuning declarations | Yes |
| `<name>-view.ts` | Render-side code inside a room | Yes |
| `<name>.test.ts` | Unit tests | No |
| `replays/` folders | Recorded sessions | No |

Every file name is unique across the repo. Folder `README.md` files are the one exception.

### 2.3 The simulation

- **World.** One plain-data object holds everything that decides the game:
  - the run and its phase;
  - every player, with all per-player values;
  - enemies, bullets, pickups, hazards and vehicles, each list capped;
  - the circuit;
  - the active room's own state;
  - the final boss;
  - the random generator's state and the next id.

  Because it is plain data, the World can be copied (for prediction), hashed (for replays), sent (for co-op) and saved (for bug reports). Sparks, floating numbers, camera and menus are not in it: they belong to presentation.
- **Step.** `sim/step/step-order.ts` lists every system in the order it runs; section 2.6 gives that order. Rooms join only through hooks called at named points, and cannot change the order.
- **What a step receives:**
  - the World;
  - one input frame per player;
  - the run config;
  - the frozen tuning object;
  - the room registry.

  Nothing else: no clock, page, sound or storage.
- **Events.** A step returns a list of events: sound, voice cue, host line, caption, banner, notice, a visual effect with its seed, and stats.
  - Audio, render, UI, records and the network read them; nothing flows back.
  - The simulation alone decides whether a host line is spoken and when the host's next line is allowed. When sound is off, the UI shows the line as a caption, without changing the game.
- **Randomness.**
  - One seeded generator lives inside the World.
  - Presentation has its own generators for sparks and shake, so drawing can never change the game.
  - An effect that must look the same on every screen, such as a Wars of Geometry burst, carries its seed in the event.
- **Math.** The language defines basic arithmetic exactly, so it gives identical results everywhere. Most built-in math functions are only approximated. A measurement on 2026-09-23 (E5 in `refactor-feedback.md`) found Node and Chromium disagreeing in the last digit on 17 of 19 of them; only square root and hypotenuse matched. `core/exact-math.ts` builds the functions the simulation needs (sine, cosine, arctangent, powers, exponentials) from basic arithmetic and square roots, and lint allows only these versions in simulation code. A cross-browser test keeps checking that square roots still match. This makes three things possible:
  - replays run in Node inside the gate;
  - replays match every browser exactly;
  - a guest's prediction matches the host's movement exactly.
- **Tuning.**
  - Each slice declares its tunable values next to the code that uses them. A declaration gives the default, the label, the range and the Dev Mode tab.
  - At the start of a run, the defaults and any Dev Mode changes are frozen into one typed object.
  - Dev Mode changes apply only to local runs.
- **Run configs.** Every way to play is data:
  - the route, solo or co-op;
  - practice in a themed room;
  - an editor test;
  - a Dev Mode test;
  - the title-screen demo, with a bot supplying the input.

  The simulation branches only on declared config fields, never on global flags. Records count only real runs.

### 2.4 Rooms

- **Data rooms.** These are rows in `content/rooms/`, run by the shared circuit, wave and prize-room code:
  - the seven ordinary route rooms: The Money Pit, Motor Pool, Dead Air, Rotor Dome, Crossfire, The Furnace and Last Stand;
  - The Vault;
  - the route rooms' nine secret rooms.

  A row gives:
  - the arena look;
  - the doors and the spawn plan;
  - the hazards and the supply gun;
  - the secret challenge;
  - the kind of room: combat, prize room or lounge.

  The room editor writes rows with the same schema, so a player-made room is simply more data.
- **Plug-in rooms.** Eleven rooms have their own code, one folder each:
  - the ten themed rooms: Wars of Geometry, Gauntlet (The Hollow Keep), Tilt (The Million-Dollar Machine), Robotron (Last Human), Ringfall, Powder Keg, Haunted Hotel, Paint the Town, Star Drift and High Noon;
  - The House, the final boss and its jackpot.

  A plug-in room's catalogue entry and its secret room, if it has one, live in the room's own data file.
- **The contract.** `sim-api.ts` defines a room's state (its type, starting value, network fields and limits) and its optional hooks:
  - enter, step and leave;
  - enemy update and enemy death;
  - damage filter, bullet contact and pickup;
  - player action (the T key);
  - objective and HUD fields;
  - dev actions.

  The view side offers three drawing hooks: floor, world and overlay.
- **Registries.** `rooms/room-sims.ts` and `rooms/room-views.ts` hold one line per plug-in room each, and only ever grow. Keeping two lines keeps simulation code free of drawing code. Shared code never asks which room is active: it calls the active room's hooks.
- **Kit.** `rooms/kit/` holds what several rooms share: ray and segment tests, grid cells, carry-and-deliver objectives, wave runners, guide and practice scaffolds, and dev test runners.
- **Size.** A room that outgrows its budget splits into sub-folders, each with its own contract. Ringfall is expected to split: it is about 20,000 tokens of dense code today. The Gauntlet may split too.

One room folder:

```
rooms/tilt/
  README.md              purpose, hooks used, state, tuning keys, tests (at most 40 lines)
  tilt-room.ts           the plug-in: which hooks it uses
  tilt-state.ts          state type, starting state, network fields, limits
  tilt-ball.ts           ball physics, sliced by speed so a fast ball can't pass through a target
  tilt-table.ts          bumpers, targets, banks, magnet, multiball
  tilt-enemies.ts        coil mites, bank-shot sentries, ball thieves
  tilt-assault.ts        the three assault waves
  tilt-engine-boss.ts    the Tilt Engine
  tilt-view.ts           drawing: the only file here that may import render
  tilt.data.ts           names, colours, enemy specs, rule card and guide text, catalogue entry, secret room
  tilt-tuning.ts         tuning declarations
  tilt.test.ts           unit tests
  replays/               golden practice sessions
```

### 2.5 Around the simulation

- **`app/`**
  - The frame loop: an 85 ms cap on each frame's time, 1/60-second steps, a 0.3-second backlog cap, and the crash screen, which also saves a bug-report session.
  - The mode machine: title, play, pause, map, records, editor, Dev Mode, and waiting for the host.
  - One input router, in which open menus take keys first.
  - The viewport: screen size, safe areas and fullscreen.
  - The run launcher, which turns menu choices into a run config.
- **`input/`**
  - Devices: keyboard, mouse, the two touch sticks and the gamepad. The key bindings are data.
  - One input frame per player per step: move, aim, fire, and the action buttons.
  - UI actions such as pause, map, sound and Back are separate, and never reach the simulation.
- **`render/`**
  - Canvas setup and pixel scaling; a sprite atlas built at load from content; the pixel font.
  - The camera: near or full view, turning for portrait, smooth zoom. It is local only: saved on the device, never sent online.
  - The arena and everything in it, plus each room's view.
  - Effects driven by events: sparks, explosions, floating numbers, marks on the floor, shake, flash and scanlines.
  - The title-screen show art, and the touch sticks.
- **`audio/`**
  - Four buses: master, music, effects and voice.
  - Sound effects made in code from data recipes, and the music player.
  - The voice queue: announcer cues joined from recordings, the host's lines, and priorities.
- **`net/`**
  - Transports: WebRTC with STUN and TURN options, a relay through the signaling server, and an in-process loopback for tests. Signaling uses the PeerJS protocol.
  - The protocol: each of today's 16 message types is declared once, with limits. Encoders and validators are generated from those declarations.
  - The session: room codes, tokens, the lobby, the player list, rejoining, and a version check built from a hash of the protocol plus the gameplay version.
  - The host: guest commands with sequence numbers and a resend window, and a snapshot every 50 ms with that period's events.
  - The guest: checks and applies each snapshot, predicts its own movement with the simulation's own movement code, and smooths everything else. After 3.5 seconds without news it shows the waiting screen.
  - A snapshot carries only the active room's declared network fields.
- **`ui/`**
  - An overlay manager handles open and close, the focus trap, returning focus, and Back.
  - Menu navigation for keyboard and gamepad.
  - The screens:
    - title (with the show stage), featured maps, room guide, rule card;
    - settings, confirm, pause, help, results;
    - starting perks, class choice, map, records, co-op lobby, waiting for host;
    - the Dev Mode and room editor hosts.

    One room-guide screen serves all ten themed rooms, filled from each room's data.
  - The HUD: a pure function turns the World into HUD fields, and the page updates about every 80 ms, changing only values that differ.
  - Text comes from content and is never inserted as markup. Styles sit next to their screens in declared CSS layers; nothing adds styles at run time.
- **`records/`**
  - Counters that only go up, with merge rules; team runs.
  - The awards table, the contestant pass and the leaderboard.
  - An optional online adapter built on the browser's own `fetch`, configured by the hosting site, plus the Google sign-in flow.
- **`persistence/`**
  - One file per saved key, each with a schema, a version, a migration and a size limit: settings, player name, records, Dev Mode presets, camera choice and the room library.
  - Two per-tab keys: the co-op session and the note to reopen records after sign-in.
  - A one-time importer reads today's six keys. Data that fails to read is kept, never overwritten.
- **`dev/`**, loaded when opened:
  - a panel generated from the tuning declarations;
  - presets, built-in test setups and the room tour;
  - diagnostics and the test report;
  - "save this session as a replay".
- **`editor/`**, loaded when opened:
  - the room library, using the data rooms' schema;
  - a layout brush and three spawn modes: steady, fixed schedule and hand-placed;
  - validation, import and export, undo;
  - test play, which starts a run with an editor-test config and can step one frame at a time.
- **`testing/`**
  - The test API, in test builds only.
  - Input bots that can play the route and each themed room.
  - The session-recording format: seed, run config and every step's inputs.

### 2.6 One frame, one step

**Each frame, solo or co-op host:**

1. Measure the time since the last frame, capped at 85 ms.
2. Read the devices. The router turns menu and system keys into mode actions; game controls wait for the step.
3. Co-op host: collect the guests' queued commands.
4. Run as many 1/60-second steps as the time allows, up to a 0.3-second backlog. For each step, build one input frame per player, call the simulation, and keep the events it returns.
5. Hand out the events:
   - sound and voice to audio;
   - effects to render;
   - captions, banners and notices to the UI;
   - stats to records.
6. Co-op host: every 50 ms, send a snapshot and the events since the last one.
7. Draw: move the camera, then the arena, entities, room view, effects and the canvas parts of the HUD.
8. Refresh the page's HUD about every 80 ms.

If a frame throws an error, the game pauses with BROADCAST INTERRUPTED and saves the session for a bug report.

**Each frame, co-op guest:**

- The guest never runs the full simulation.
- It applies the newest valid snapshot to its copy of the World.
- It predicts its own movement with its own input, and sends its input commands.
- It plays the host's events and smooths other movement, then draws the same way as the host.

**Each step, in order.** The entrance and rule cards hold the step. Otherwise:

1. Timers, and each player's perk timers.
2. Each player: read its input frame, then move, fire and act.
3. Enemies, with the room's enemy hook.
4. The boss, if any.
5. Bullets, using the spatial grid.
6. Pickups.
7. Effects that matter to play: explosions and hazards.
8. Vehicles.
9. The circuit: room timer, hazards, the room's step hook, secret checks, doors, reminders.
10. The phase machine: countdown, combat pacing, travel, prize rooms, boss intro and death, the fans' gift.
11. In test builds, the World's own invariants.

Then the step returns its events.

### 2.7 Tests, replays and the gate

- **Unit tests** sit beside the code as `*.test.ts`.
- **Replays** are recorded sessions. Each stores the seed, the run config and every step's inputs, plus a World hash every 60 steps.
  - Slices keep their own replays. `replays/` holds those that span slices: bot runs of the whole route, co-op loopback runs, editor tests, the title demo, and bug reports.
  - Replays run in Node inside the gate.
  - A mismatch names the first step that differs and the World values that changed.
- **Browser tests** (Playwright):
  - boot;
  - every screen opened and closed by keyboard, gamepad and touch;
  - the phone layout;
  - every audio file decodes, and the music can seek;
  - co-op in two tabs, over the loopback and over real WebRTC;
  - visual checks of the title and one frame per room.
- **Checks in the gate:**
  - types and lint;
  - dependency direction and dead code;
  - unique names, and file and function limits;
  - budgets;
  - README against code;
  - scope against the task file;
  - the index rebuild.

  Today's static checks carry over: every referenced file exists, every asset is used, nothing is embedded in code, and the licenses ship.
- **Kinds of change:**
  - A refactor must leave every replay exactly as it was.
  - A fix first adds the failing test or replay.
  - A gameplay change re-records the affected replays, and names them and the reason in the commit.

### 2.8 Budgets

Starting values, changed only by a decision record. Token counts are estimated as bytes ÷ 4.

| Budget | Limit | Why |
|---|---|---|
| A folder's load set: its own code plus the contracts it imports | 40,000 tokens | Leaves most of an agent's view for reasoning, tests and output |
| All contracts together | 25,000 tokens | Any agent can hold every interface at once |
| `AGENTS.md` / a folder `README.md` | 100 / 40 lines | Read on every task |
| File / function / line | 400 lines / 60 lines / 120 characters | Small units can be read whole |
| Gate time / gate output | 60 seconds / 20 lines | Run on every commit |
| An answer from `npm run where` | 30 lines | |
| Shipped main bundle | No larger than today's 320 KB gzipped; the editor and Dev Mode load separately | |
| Frame rate | 60 frames a second on a mid-range phone, with 4 players and 200 enemies | |

### 2.9 Parallel work, and state in the repo

- **Slices are independent.** Rooms, weapons, perks, screens, saved keys and message types are separate folders or files, so many agents can work at once.
- **The shared kernel changes through one agent at a time.** The kernel is:
  - `core/` and the simulation contract;
  - the World's types and the step order;
  - the content schemas and the network protocol.

  Changing it is a contract change: it runs the whole gate and every replay, and adds a decision record.
- **Registries only grow**, one line per entry. Generated files (indexes, logs) are never committed.
- **`.agent/state/`** holds one task file per task, and numbered decision records that are never edited. Each task file gives:
  - the goal;
  - the files the task may touch, which the gate's scope check enforces;
  - the status and the next step.

  `docs/STATUS.md` tells the owner, in plain language, where things stand.
- **Sweeping edits and dead code.** Sweeping edits run as codemods in `tools/codemods/`. Dead code is deleted as soon as it is found, because every unused line costs context.

---

## Part 3. From today's game to the rewrite

### 3.1 What the rewrite designs out

| Today (verified in `docs/CODEBASE-MAP.md`) | In the rewrite |
|---|---|
| One 972 KB script, about 243,000 tokens, in one shared scope | About 350 small files in folders with contracts; a task loads at most 40,000 tokens |
| 58 run-time replacements of 44 functions by seven layers; the game step is wrapped four deep | One ordered step list. Rooms, co-op, Dev Mode and the editor join at named points or through the run config |
| Co-op swaps which player the game treats as current, to run each player's logic (the audit's main co-op risk) | No current player. Every rule takes the player it acts on, and per-player values live on the player |
| Code asks 327 times which themed room is active, plus about 40 direct name comparisons | Shared code never asks; it calls the active room's hooks |
| 513 places read a tuning value, each repeating its default; Dev Mode lists its 314 settings separately | One declaration per value, next to its code; the Dev Mode panel is generated from the declarations |
| One unseeded random stream feeds gameplay, drawing and sound; engine math differs between browsers | A seeded generator in the World, separate generators for presentation, and exact math: replays match everywhere |
| Whether audio plays a host line changes gameplay (the host's cooldown) | The simulation decides; audio only listens |
| 12 style blocks added at startup, from about 23,000 tokens of CSS kept as text in the script | CSS files next to their screens, in declared layers |
| 24 overlay screens, created by the page, the menu code, four rooms, Dev Mode, arena refinement and the room editor | One screen registry and one overlay manager; one guide screen serves all ten themed rooms |
| 19 keyboard listeners (12 on the whole window); the T key handled in six places | One key-bindings table and one input router |
| Code that no longer does what its heading says (the full-screen room geometry moves nothing); an always-empty blueprint slot | Dead-code checks, and folder READMEs checked against the code |
| The co-op code keeps the list of every room's network fields, and received values are checked by hand in several places | Each room declares its network fields in its own folder; encoders and validators are generated from the declarations |
| Guests checked host values by hand, and a missed check let a host inject page markup (fixed on 2026-09-23) | Validation at the network edge; text is never inserted as markup |
| Saving the room library dropped saved rooms that no longer loaded, and could overwrite a library that failed to read (fixed on 2026-09-23) | Every saved key has a schema, a version and a migration; unreadable data is never overwritten |

### 3.2 Where every current feature goes

The left column uses the rows of today's map (line numbers in `js/game.js`).

| Today | In the rewrite |
|---|---|
| Co-op identity, all co-op code, the co-op wrappers (1-11, 3531-4229, 4546-4620, 8945-8958) | `net/`; per-player values in `sim/players/` |
| Core setup, saved settings (12-33) | `app/`, `core/`, `persistence/` |
| Voice tables, sound engine (34-264) | `content/voice/`, `audio/` |
| Drawing kit, prizes (265-321) | `content/sprites/`, the prizes data, `render/sprites/` |
| Room look (322-336) | `render/arena/`, plus each room's view |
| World state (337-341) | `sim/world/`; presentation-only state in `render/` and `ui/`; device state in `input/` |
| Combat rules: weapons, perks, gifts, boosts, boss phases (342-479) | `content/`, `sim/weapons/`, `sim/perks/`, `sim/rewards/`, `rooms/house/` |
| Wars of Geometry (480-930) | `rooms/geometry/` |
| Vehicles, rewards, host lines (931-970) | `sim/vehicles/`, `sim/rewards/`, `content/text/`, `sim/broadcast/` |
| Viewport (971-1029) | `app/viewport/`, `render/camera/` |
| Run lifecycle (1030-1097) | `sim/run/` with run configs; screen switching in `app/modes/` |
| Room travel, the vault (1098-1134) | `sim/circuit/`; The Vault as a data room |
| Player actions, pickups; damage, end of run; firing (1135-1421) | `sim/players/`, `sim/perks/`, `sim/pickups/`, `sim/combat/`, `sim/weapons/`, `sim/run/` |
| Wave pacing (1422-1499) | `sim/encounter/`, with plans in `content/rooms/` |
| Rule cards, entrance (1500-1674) | Timing in `sim/broadcast/`; `ui/screens/rule-card/`; stage art in `render/` |
| Five experimental rooms (1675-2403) | `rooms/powder/`, `haunted/`, `paint/`, `drift/`, `train/`; shared parts in `rooms/kit/` |
| Room catalogue, spawn rules, shared spawn plan (2404-2526) | `content/rooms/`, `sim/encounter/` (shared with `editor/`) |
| Circuit, secrets, doors, entering and finishing rooms, circuit step (2527-2689) | `sim/circuit/`, `sim/phases/` |
| Map, floors (2690-2763) | `ui/screens/map/`, `render/arena/` |
| Host, vehicles, gifts, hit tests (2764-2858) | `sim/broadcast/`, `sim/vehicles/`, `sim/rewards/`, `sim/combat/` |
| Simulation: players, enemies, bullets, final boss, items (2859-3088) | `sim/players/`, `sim/enemies/`, `sim/bullets/`, `sim/pickups/`, `rooms/house/` |
| The fixed step (3089-3162) | `sim/step/step-order.ts`, `sim/phases/` |
| Renderer (3163-3502) | `render/` |
| HUD, pause (3503-3530) | `ui/hud/`, `app/modes/` |
| Player records (4230-4545) | `records/`, `persistence/` |
| Gauntlet, Tilt, Robotron, Ringfall (4621-6295) | `rooms/gauntlet/`, `rooms/tilt/`, `rooms/robotron/`, `rooms/ringfall/` |
| Dev Mode settings list and tools (6296-6998) | Tuning declarations in each slice; `dev/` |
| Full-screen rooms (6999-7127) | Not carried over, since it moves nothing. Its real job, fitting the view, is `render/camera/` |
| Shared arcade presentation (7128-7379) | `ui/hud/` (objective, action button, boss hints); the gift-choice timer in `sim/rewards/`; announcement length in `sim/broadcast/` |
| Local camera (7380-7445) | `render/camera/`, `persistence/` |
| Playtest route (7446-7469) | The route in `content/rooms/`; `sim/circuit/` |
| Arena refinement 13 (7470-7705) | Tilt's assault waves and the Tilt Engine in `rooms/tilt/`; the class choice in `rooms/gauntlet/` and `ui/screens/class-choice/`; extended floor art in `render/arena/` |
| Menu styles, show art, show styles, menus (7706-8846) | `ui/screens/`, `ui/styles/`, `render/show-art/` |
| Wiring and boot (8847-8851, 9358-9367) | `main.ts` |
| Pointer, touch, gamepad (8852-8944) | `input/` |
| Frame loop (8945-8958) | `app/loop/` |
| Map and HUD listeners (8959-8964) | `ui/screens/map/`, `ui/hud/` |
| Room editor (8965-9357) | `editor/` |
| `index.html`, `css/` | `index.html` as a bare shell; CSS next to each screen |
| `assets/` | `assets/`, unchanged |
| `tests/`, `scripts/`, `serve.mjs` | `tests/`, `replays/`, `tools/`. Vite's dev server replaces `serve.mjs`, and a browser test checks that the music can still seek |

### 3.3 Rewrite order

1. **The kernel, by one agent:**
   - `core/`, the content schemas, the World, the step, events and run configs;
   - the app loop, input and a minimal renderer;
   - the gate, the indexes, the budget and scope checks, and the replay tools.
2. **A walking skeleton.** The Money Pit as a data room, one weapon and solo play, pinned by its first golden replay.
3. **Fan out, many agents at once:**
   - the data rooms and secret rooms;
   - each plug-in room;
   - weapons, perks, vehicles and rewards;
   - the screens and audio;
   - persistence and records;
   - co-op, Dev Mode and the room editor.
4. **Parity.** Check every row of section 3.2 against today's game, bot replays of every room, and owner playtests of each milestone.

### 3.4 Open decisions (recommendation first)

1. **Co-op model.** Keep the host running the game and sending snapshots, which is proven today. Exact math would also allow lockstep, where every player runs the whole game, but that should wait for phone measurements.
2. **Online records.** Use a small client built on `fetch` in `records/cloud/`, which keeps "no runtime libraries", rather than loading the records service's own client as today.
3. **Room editor.** Keep it inside the game, loaded when opened, rather than on a separate page. Today's flow of testing a room in the real game stays.
4. **Old saves.** Import today's six saved keys once, rather than starting everyone fresh.
5. **Budget numbers.** Revisit them after the first three plug-in rooms are built, through a decision record.
