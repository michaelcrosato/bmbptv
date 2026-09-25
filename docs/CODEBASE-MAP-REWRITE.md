# Codebase map for a from-scratch rewrite: Big Money Big Prizes TV

**The design, now built.** This is how the codebase is laid out: the game was rewritten from scratch on the new stack
by a team made only of AI coding agents (2026-09-23 to 24). Where the code differs from this design, section 3.5 lists
it and the decision records in `.agent/state/decisions/` say why. The legacy game survives in git history, and
`.agent/reference/*.md` describe every part of it in detail. It keeps every feature of today's game, and
section 3.2 says where each one goes. Matching today's game exactly is not a goal (owner, 2026-09-23): the game is early, so the
rebuild fixes bugs and improves anything worth improving along the way. Facts about today's game come from a verified map of the current code (`docs/CODEBASE-MAP.md`, since deleted; in git history at `4cb7ead`) and from measurements
made on 2026-09-23. Two independent reviews then checked this design against today's code and for soundness. Every
finding was confirmed in the code before it changed the design.

**The constraint behind every choice:** an agent's context window is the scarce resource, not typing speed or accuracy.
So any change must be possible by loading one small folder plus the short contracts it uses. Today, working on any
feature means working inside one 972 KB script, where any line can affect any other. By the rough bytes ÷ 4 rule that
is about 243,000 tokens, and a real tokenizer counts code higher.

**How to read this document.** Part 1 is the entry map. In the rewritten repo it is `AGENTS.md`, the one file every agent
reads first, and it is all an agent needs to start a task. Part 2 is the full design. Part 3 connects today's game to the
rewrite.

---

## Part 1. The entry map (`AGENTS.md`, under 100 lines)

### 1.1 The game

A twin-stick arcade shooter dressed as a TV game show: a 9-level route ending with the final boss, secret rooms, ten
themed rooms played in practice, and online co-op for up to four players. Art is drawn in code; the game runs fully
offline. Agents write and maintain it; people ask for features and help test.

### 1.2 Commands

| Command | What it does |
|---|---|
| `npm run dev` | Play at http://127.0.0.1:27182. Tests use 27183; never use the usual dev ports |
| `npm run gate` | What every commit must pass, in about a minute: types, lint, unit tests, affected replays, budgets, scope |
| `npm run e2e` | Browser tests. The checkpoint runs them when a change touches ui, input, audio, net, render or app |
| `npm run where <words>` | Finds a player's word, a name, an event, a tuning key, a screen or a saved key |
| `npm run replay <file>` | Replays a recorded session; on a mismatch, names the first step and the values that differ |
| `npm run budget [folder]` | A folder's load set, and its largest files and functions |
| `npm run new:room <id>` | Creates a room folder from the template |
| `npm run undo` / `rollback` / `history` | Every green run is committed and pushed automatically. `undo` steps back one checkpoint; `rollback` returns to an earlier commit; `history` lists recent ones |

Tools print a line per stage and at most five per failure; full logs go to `.agent/logs/`. Nothing deploys from here.

### 1.3 How to read the repo

1. This file.
2. The `README.md` of the folder you will change: purpose and a generated facts block (contract, what it owns, tests, tuning keys).
3. That folder's contract file, and the contracts it reaches.
4. Only then, the bodies of the files you change. Never another folder's: if you need one, its contract is missing something, so note it in your task file.

Search with `npm run where`, not by reading files.

### 1.4 Folders, what each may import, and how they are wired

| Folder | What it holds | May import |
|---|---|---|
| `core/` | Exact math, seeded random streams, schemas (declare fields once, then encode, decode and check), vectors, ids, bounded lists | Nothing |
| `content/` | Data many slices share: the route, the ordinary rooms and their secret rooms, shared text, the font, the glossary | core |
| `tuning/` | Builds each run's tuning table from the declarations it is given | core |
| `sim/` | The deterministic game: the World, the step, team rules, events, sessions, run configs, the room contract | core, content, tuning |
| `rooms/` | One folder per plug-in room, holding its code, data, text, sprites, sounds, styles and tests; the room kit; two registries | core, content, tuning, sim. A room's view file may also import render |
| `render/` | Everything drawn on the canvas | core, content, sim (read only) |
| `audio/` | Sound effects, voice clips, music | core, content, sim's event types |
| `input/` | Keyboard, mouse, touch and gamepad, turned into input frames and UI actions | core, content |
| `net/` | Online co-op: transport, protocol, session, host, guest | core, content, sim |
| `ui/` | Screens, the HUD, menu navigation, styles | core, content, sim (read only), records, persistence |
| `records/` | Player records, awards, the leaderboard, online sync | core, content, sim's event types, persistence |
| `persistence/` | Every value saved in the browser | core, content |
| `editor/`, `dev/` | The room editor and Dev Mode | core, content, tuning, sim, ui, persistence |
| `app/` | The frame loop, modes, input routing, page lifecycle, wiring, and on-demand loading of the editor and Dev Mode | Everything above |
| `main.ts`, `main-test.ts` | Composition roots. The test build's root also loads `testing/` | app, the room registries |
| `testing/` | The test API and test bots, in test builds only | app |

All folders are under `src/`. Dependencies point one way, without cycles; rooms never import each other. Room code
reaches sim, net, render, ui, dev and tuning only through the two registries, which `main.ts` passes to app. App hands
each part a narrow typed interface, and screens and tools get action callbacks ("start a run", "set the volume").

### 1.5 Rules, and the check behind each

| # | Rule | Enforced by |
|---|---|---|
| 1 | An innermost folder's code and tests, plus every contract they reach, stay under 40,000 tokens | The gate's budget stage, with a calibrated token count |
| 2 | Other folders are used only through their contract file. A room's entry file is its contract | Lint: import boundaries |
| 3 | A feature's code, data, text, sprites, sounds, styles and tests live in its folder. Adding one touches that folder plus its registry lines | The gate's scope check, against the task file |
| 4 | File names and exported names are unique, so every search has one right answer | The gate: unique-name check |
| 5 | Nothing is replaced or patched at run time. No event bus, no hidden global state, nothing that depends on load order | Lint: no assigning to imported names or their members; shared service objects are frozen |
| 6 | The simulation is exact: same seed, inputs and commands give the same game on every browser and in Node. It uses only arithmetic, square roots, the exactly defined `Math` functions and `core/` exact math. It never touches clocks, the page, sound, storage, `Math.random` or `**` | Lint on everything the simulation imports; golden replays in Node and three browser engines |
| 7 | Data is checked where it enters (network, saves, imports, config). Every loop, list, queue, message and save has a limit | Schemas at the edges; lint |
| 8 | A fix or change lands in one commit with its test. The new test fails on the parent commit and passes on this one. Tests are never weakened | The gate runs new tests against the parent commit |
| 9 | Tool output is short: a summary, then the first failure | Tool convention; the gate's own output limit |
| 10 | A lesson learned becomes a check, not a paragraph. Tasks, their kind of change, and decisions are files in the repo | Each decision record names its check; README facts blocks are regenerated and compared |

Size limits, enforced by lint: files at most 400 lines, functions at most 60 lines, lines at most 120 characters.

### 1.6 Where to change what

| The request is about | Go to |
|---|---|
| A themed room, or The House | `src/rooms/<room>/` |
| An ordinary route room, The Vault, or their secret rooms | `src/content/rooms/` (data only) |
| A weapon, perk, vehicle, pickup or prize | `src/sim/weapons/`, `perks/`, `vehicles/`, `pickups/`, with their data beside the code |
| "Faster", "more", "longer" | The tuning key: `npm run where "<player's words>"` |
| What the host or announcer says, and when | `src/sim/broadcast/` |
| Playing together: lives, revives, doors, scaling | `src/sim/team/`; the connection itself is `src/net/` |
| A menu, screen or setting | `src/ui/screens/<screen>/` |
| The HUD | `src/ui/hud/`, plus the room's HUD hook |
| Controls | `src/input/` (the bindings are data); touch auto-aim is in `src/sim/players/` |
| Saves, records, sign-in | `src/persistence/`, `src/records/` |
| Dev Mode or the room editor | `src/dev/`, `src/editor/` |
| A bug report from a player | `npm run replay <report>` reproduces it on the build that made it. Write a short test that checks what should happen, then fix |

### 1.7 Definition of done

- `npm run gate` passes. Browser tests pass when the change touches ui, input, audio, net, render or app.
- The task file names the kind of change: refactor, fix, change or gameplay. A fix or change includes a test that fails on the parent commit.
- Replays still match. Only a gameplay task may re-record them, and it lists which ones and why.
- The folder's README facts block is current.
- Work lands as small commits that each pass the gate. The task file records what is done and what comes next.

---

## Part 2. The design

### 2.1 Stack

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript, strict, ES modules | Types are the contracts agents read instead of function bodies |
| Build and dev server | Vite, with its ports pinned to 27182 (play) and 27183 (tests) | Fast. Loads the room editor and Dev Mode only when opened |
| Graphics | Canvas 2D; all art drawn in code from data (pixel rows and palettes) | No image files; sprites are data an agent can edit |
| Sound | Web Audio; MP3 for voices and music; effects made in code | As today |
| Co-op | WebRTC data channels; the host runs the game | Proven by today's game |
| Tests | Vitest for simulation, replays, data and network; Playwright for browsers | Replays run in Node because the simulation is exact everywhere |
| Dev tooling | Off-the-shelf first: ESLint with an import-boundary plugin, knip for dead code, a short budget script, ripgrep plus the glossary behind `where`. Custom tools only when a measured need appears | Tools cost context too |
| At run time | Nothing else: no engine, framework or library | Offline, small, nothing to update |

Files the game loads by path (voices, music, the font, licenses) live in `public/assets/`, so every build ships them with
today's URLs. A build test checks that every asset the game uses exists in the built output.

### 2.2 The tree

```
AGENTS.md  CLAUDE.md
index.html                 shell only: canvas, HUD root, overlay root, PRIVACY and TERMS links
package.json  vite.config.ts  playwright.config.ts  tsconfig.json  eslint.config.js  .gitattributes
public/assets/             audio/announcer (12)  audio/voices (19)  music (1)  fonts (1)  licenses (2)
src/
  main.ts  main-test.ts    composition roots
  core/                    exact math, random streams, schemas, vectors, ids, bounded lists
  content/                 shared data: the route, ordinary rooms and their secret rooms, shared text, font, glossary
  tuning/                  builds the frozen per-run tuning table
  sim/                     sim-api.ts, and:
    world/  step/  run/  session/  team/  players/  weapons/  perks/  combat/
    enemies/  bullets/  pickups/  vehicles/  rewards/  encounter/  circuit/  phases/  broadcast/
  rooms/                   room-sims.ts, room-views.ts, kit/, and one folder per plug-in room:
    geometry/  gauntlet/  tilt/  robotron/  ringfall/  powder/  haunted/  paint/  drift/  train/  house/
  render/                  canvas/  sprites/  camera/  arena/  entities/  effects/  show-art/  touch/  debug/
  audio/                   buses, synthesized effects, clip player, music
  input/                   devices, bindings, quantized input frames, UI actions
  net/                     transport/  signaling/  protocol/  session/  host/  guest/
  ui/                      overlay/  nav/  hud/  styles/  screens/
  records/  persistence/  editor/  dev/  app/  testing/
replays/                   golden sessions that span slices: route/  coop/  editor/  demo/
tests/                     browser tests; unit tests sit beside the code
tools/                     gate, budget, scope, replay, parity reference, codemods/, templates/
.agent/state/              tasks/, decisions/, locks/, bug-reports/  (committed)
.agent/index/  .agent/logs/  generated, never committed
docs/                      STATUS.md for the owner, this design, audit history
```

Naming conventions let tools, and agents, tell files apart at a glance:

| Pattern | Kind of file | Counts toward load sets? |
|---|---|---|
| `<folder>-api.ts` | Contract of a top-level folder, or of a subfolder used from outside its parent | Yes |
| `<room>-room.ts`, `<room>-view.ts` | A room's two contracts: simulation side and drawing side | Yes |
| `<name>.data.ts` | Plain values only; lint allows no functions and no code imports | No: agents read the schema and query values |
| `<name>-tuning.ts` | Tuning declarations | Yes |
| `<name>.test.ts` | Unit tests | Yes, in their own folder |
| `replays/` folders | Recorded sessions and their fingerprints, which are tool-owned files | No |

Every file name is unique across the repo; `README.md` is the one exception. READMEs and contracts exist only for
top-level folders, rooms and the room kit. Small parts are plain files in their parent folder.

### 2.3 The simulation

- **World.** One plain-data object holds everything that decides the game:
  - the run and its phase;
  - every player, with all shared per-player values;
  - enemies, bullets, pickups, hazards and vehicles, each list capped;
  - the circuit;
  - the final boss;
  - the random streams' state and the next id.

  Each room adds three shapes of its own: its room state, a per-player part and a per-enemy part.

  The World is plain JSON data, and fingerprints hash every number bit for bit (decision 0001). JSON round-trips every finite double exactly, so it serves snapshots, saves and sessions, and a test proves that a decoded World plays on identically. There are no Maps or Sets in the World.

  Sparks, floating numbers, the camera and menus are not in the World: they belong to presentation.
- **Step.** `sim/step/step-order.ts` lists every system in the order it runs (section 2.6). Rooms join only through hooks at named points, and cannot change the order.
- **Inputs and commands.**
  - Each step receives one or more input frames per player; the co-op host may catch up. A frame is quantized where it leaves the device: whole-number aim angle and movement, and presses counted so exactly one step uses each.
  - A frame can also carry a short, capped list of typed commands: choose a class, continue, a Dev Mode action or tuning change.
  - Menus and tools affect the game only through commands. Commands are checked like network data and recorded.
- **What a step receives:**
  - the World;
  - the input frames and commands;
  - the run config;
  - the tuning table;
  - the room registry.

  Nothing else: no clock, page, sound or storage.
- **Events.** A step returns events:
  - sound;
  - voice line, with its caption text;
  - banner and notice;
  - accessibility text;
  - visual effect, with its seed;
  - stats.

  Audio, render, UI, records and the network read them; nothing flows back.
- **Voice.** `sim/broadcast/` owns the voice schedule: priorities, repeat rules, cooldowns, and each clip's length in steps. A tool measures each clip once and stores the length as data; the build test compares the stored lengths with the files. Audio plays what it is told and never refuses. So whether a line is spoken, and when the next may come, never depends on the device.
- **Randomness.**
  - Each system and each room has its own named stream, derived from the run's seed, so a change in one slice leaves the others' randomness alone.
  - Presentation has its own streams.
  - An effect that must look the same on every screen, such as a Wars of Geometry burst, carries its seed in the event.
- **Math.** The language defines basic arithmetic exactly. Most built-in math functions are only approximated, and engines disagree. Measurements on 2026-09-23 (Node against Chromium, then again with WebKit added) found:
  - sine, cosine, arctangent and exponentials differing in every pair of engines (by one unit in the last binary digit, where measured);
  - powers, including `**`, differing between Node and Chromium on about 10% of inputs;
  - hypotenuse differing between Chromium and WebKit on about a third of inputs;
  - square root matching everywhere.

  So everything the simulation imports (core, content, tuning, sim, and room files other than views) may use only:
  - basic arithmetic and square roots;
  - the exactly defined `Math` functions: abs, floor, ceil, round, trunc, sign, min, max, fround, imul and clz32;
  - `core/exact-math.ts`, which builds sine, cosine, arctangent, powers, exponentials and hypotenuse from those.

  Replays therefore run in Node inside the gate and match every browser. A guest's prediction agrees with the host whenever inputs and state agree, and otherwise corrects smoothly.
- **Tuning.**
  - Each slice declares its tunable values next to its code: default, label, range and Dev Mode tab.
  - `tuning/` builds the table from the declarations app passes in: the simulation's own and every room's.
  - A run starts from the defaults plus any Dev Mode values. Dev Mode changes made during a run arrive as recorded commands at a step boundary, so a saved session reproduces them.
  - Dev Mode works only in local solo runs, as today.
- **Team rules.** `sim/team/` holds everything about playing together, and it runs the same whether players share a machine or play online:
  - claiming a spare life from a teammate after 30 seconds;
  - enemy and boss health scaled by the number of connected players, and rescaled when one leaves;
  - enemies, the boss and pickups dealing with the nearest living player;
  - the run ending 1.1 seconds after the whole team is out;
  - team extra lives at each $250,000;
  - revives on entering the next room, with spread-out entry positions;
  - everyone at the same door to travel;
  - team continues;
  - a disconnected player's vehicle left behind.
- **Aim assist.** Touch auto-fire sets a flag in the input frame. `sim/players/` picks the target using each room's targeting hook (for example cloaking, cover and line of sight), so the host, guests and replays all agree.
- **Run configs.** Every way to play is data:
  - the route, solo or co-op;
  - practice in a themed room, solo as today;
  - an editor test, with the room's data and schema version inside the config;
  - a Dev Mode test;
  - the title-screen demo, played by a simple seeded bot in `sim/run/`.

  The simulation branches only on declared config fields. Records count only real runs.
- **Sessions.** `sim/session/` holds the recording format and the recorder. A session stores:
  - the build id and gameplay version;
  - the seed and run config;
  - a hash of the tuning table, plus any Dev Mode changes;
  - every step's input frames and commands;
  - every 60 steps, a fingerprint: a hash of a versioned list of gameplay values.

  The crash screen, the bug-report button, Dev Mode's "save session", replays and tests all use it.

### 2.4 Rooms

- **Data rooms.** These are rows in `content/rooms/`, run by the shared circuit, wave and prize-room code:
  - the seven ordinary route rooms: The Money Pit, Motor Pool, Dead Air, Rotor Dome, Crossfire, The Furnace and Last Stand;
  - The Vault;
  - their eight secret rooms.

  A row gives:
  - the arena look;
  - the doors and the spawn plan;
  - the hazards and the supply gun;
  - the kind of room: combat, prize room or lounge;
  - a secret challenge made of thresholds on shared stats.

  The room editor writes rows with the same schema.
- **Plug-in rooms.** Eleven rooms have their own code, one folder each:
  - the ten themed rooms: Wars of Geometry, Gauntlet (The Hollow Keep), Tilt (The Million-Dollar Machine), Robotron (Last Human), Ringfall, Powder Keg, Haunted Hotel, Paint the Town, Star Drift and High Noon;
  - The House, the final boss with its jackpot.

  Each owns its catalogue entry, its secret room (the themed rooms' nine, and The House's Winner's Lounge), and any challenge that needs the room's own stats.

  Themed rooms are solo-only today: the route skips them, and practice, Dev Mode tests and editor tests require solo play. The rewrite keeps that, and the contract's per-player and network declarations let them go online later.
- **The contract,** in the room's entry file (`<room>-room.ts`), declares:
  - three state shapes (room, per-player and per-enemy), each with a starting value, network fields and limits;
  - the hooks:
    - enter, step and leave;
    - enemy update and enemy death;
    - damage filter, bullet contact and pickup;
    - player action (the T key);
    - targeting;
    - objective and HUD fields;
    - secret challenge;
    - dev actions;
  - tuning declarations;
  - guide, rule-card and practice data, including practice loadouts;
  - entry points and exit markers, where the room differs from the standard.

  The view file (`<room>-view.ts`) draws the floor, the world and an overlay. Its type lets it read only the room's network fields, so guests can draw the room too.
- **Registries.** `room-sims.ts` and `room-views.ts` are keyed by room id and always walked in id order.
  - A line is added with its room and removed only together with its folder.
  - Git merges these files with its union strategy, so parallel additions don't conflict.
  - Shared code never asks which room is active: it calls the active room's hooks.
- **Kit.** `rooms/kit/` holds what several rooms share:
  - ray and segment tests;
  - grid cells;
  - carry-and-deliver objectives;
  - wave runners;
  - guide and practice scaffolds;
  - dev test runners.
- **Size.** Ringfall is expected to split into sub-folders with their own contracts: it is about 20,000 tokens of dense code today by bytes ÷ 4. The Gauntlet may split too.

One room folder:

```
rooms/tilt/
  README.md              purpose, plus a generated facts block
  tilt-room.ts           the contract: hooks, state shapes, tuning, guide data
  tilt-state.ts          the three state shapes, their network fields and limits
  tilt-ball.ts           ball physics, sliced by speed so a fast ball can't pass through a target
  tilt-table.ts          bumpers, targets, banks, magnet, multiball
  tilt-enemies.ts        coil mites, bank-shot sentries, ball thieves
  tilt-assault.ts        the three assault waves
  tilt-engine-boss.ts    the Tilt Engine
  tilt-view.ts           drawing: the only file here that may import render
  tilt.data.ts           names, colours, enemy specs, sprites, sound recipes, text, catalogue entry, secret room
  tilt.css               the room's HUD and guide styles
  tilt-tuning.ts         tuning declarations
  tilt.test.ts           unit and scenario tests
  replays/               golden practice sessions
```

### 2.5 Around the simulation

- **`app/`**
  - **The frame loop:**
    - an 85 ms cap on each frame's time;
    - 1/60-second steps, with a 0.3-second backlog cap, run until the game reaches the frame's moment;
    - drawing that moment, between the last two steps, so motion is even on 60, 120 and 144 Hz screens; on 60 Hz
      screens exactly one step a frame (see decision 0012);
    - the crash screen, which saves a session.
  - **The mode machine:** title, play, pause, map, records, editor, Dev Mode, and waiting for the host.
    - In co-op, only the host pauses the team.
    - A guest's menus are local while play goes on, and guests cannot restart.
  - **One input router.** Open menus take keys first: Esc goes back, P resumes, Q closes the map and M toggles sound.
  - **Wiring and loading.** App wires everything together, as in 1.4, and loads the editor and Dev Mode on demand. If a load fails after a redeploy, it offers a reload.
  - **Page lifecycle:**
    - pause when the tab is hidden;
    - clear held keys when the window loses focus;
    - save records when the page is hidden or closing;
    - say goodbye to co-op peers on close;
    - stop the sound on close;
    - resync records when back online.
  - **Failures:**
    - full or blocked storage produces a notice and never loses data;
    - an audio file that fails mutes only that sound.
- **`input/`**
  - Devices: keyboard, mouse, the two touch sticks with optional auto-fire, and the gamepad.
  - The key bindings are data.
  - Quantized input frames and commands, as in 2.3.
  - UI actions (pause, map, sound, Back) are separate from game input.
- **`render/`**
  - Canvas setup and pixel scaling; a sprite atlas built at load from data; the pixel font.
  - The camera: near or full view, turning for portrait, smooth zoom. It turns instantly when reduced motion is on. It is local only: saved on the device, never sent online.
  - The arena and everything in it, plus each room's view.
  - Effects driven by events: sparks, explosions, floating numbers, floor marks, shake and flash. Shake and flash are off under reduced motion.
  - The show art, the touch sticks, and Dev Mode's debug drawing (hitboxes, ranges, ids, health).
- **`audio/`**
  - Four buses: master, music, effects and voice.
  - Effects synthesized from data recipes.
  - A clip player that plays what the simulation schedules.
  - Music, which ducks to 32% while a voice speaks. A co-op guest keeps its music within 2 seconds of the host's.
- **`net/`**
  - **Transports:**
    - WebRTC with STUN and TURN options;
    - a relay through the signaling server;
    - an in-process loopback;
    - a BroadcastChannel link for two-tab tests.

    Signaling uses the PeerJS protocol. A hosting page may preset the signaling server and switch on the private relay.
  - **Protocol.** Today's 16 message types, 12 event kinds and the signaling messages are each declared once, with limits, and encoded in binary through `core/` schemas.
    - A unit test works out the largest possible snapshot from the declared limits and keeps it under the 64 KB WebRTC message limit.
    - If a snapshot would be too big, the host sends changes plus periodic full snapshots. Full snapshots also serve rejoining players.
  - **Session:**
    - room codes, tokens, the lobby, the player list, each player's contestant (checked by the host) and rejoining;
    - a version check using a build-time hash of every file the simulation and prediction use, so nobody has to remember to bump it.
  - **Host:**
    - A snapshot right after every second step (30 a second; every third with three guests), so it is the freshest World and evenly spaced. It carries the host's step number, each guest's latest applied input, and a paused flag; while the host takes no steps (paused, the results), its 50 ms timer sends them.
    - Events travel on the reliable channel, with increasing ids.
    - Guest commands arrive with sequence numbers and a resend window. The host catches up at most three of a guest's inputs per step, and works off input frames that stayed spare for seconds (one spare is kept), so a guest's input delay never adds up.
    - A missing input counts as neutral, keeping the last aim, and a roll already accepted keeps going.
    - Fields that movement reads are sent at full precision.
  - **Guest:**
    - Checks and applies each snapshot.
    - Motion "epochs" reset prediction when the room, phase or vehicle changes.
    - After each snapshot, it replays the inputs the host hasn't applied yet.
    - It predicts its own movement and gun on its own copy of the World: its shots fly, flash and sound at once, and the host's copy of each shot takes over where the prediction has it. It smooths corrections.
    - It smooths other players, enemies, pickups and the boss between snapshots, behind the newest by only as much as its network's timing needs (about 50 ms on a steady one).
    - After 3.5 seconds without news, it shows the waiting screen.
    - It saves the snapshots and events it received for bug reports, since co-op replays come from the host.
    - A crashing host sends `shutdown` to its guests.
- **`ui/`**
  - **Overlay manager:** open and close, the focus trap, returning focus, and Back.
  - **Navigation:** keyboard, gamepad, and tabs driven by arrow keys.
  - **Screens:**
    - title, with the show stage and the PRIVACY and TERMS links;
    - featured maps;
    - one room-guide screen for all ten themed rooms, including Ringfall's practice loadout picker;
    - rule card, settings, confirm, pause, help, results;
    - contestants: choose or create one (three slots and the Veteran for testing), and their hub of upgrades, perks
      and Challenge Cards bought with Prize Money;
    - class choice, map, records with sign-in, co-op lobby, waiting for host;
    - the Dev Mode and room editor hosts.
  - **HUD:**
    - a pure function turns the World into HUD fields;
    - the page updates about every 80 ms, changing only values that differ;
    - it shows the objective line, the room's action button, boss hints, off-screen markers and context prompts.
  - **Settings:**
    - master, music and announcer volume, and sound on or off;
    - the effects switch for shake and flash, which defaults to the system's reduced-motion preference;
    - neon glow, show HUD, fullscreen on start, touch auto-fire;
    - CRT scanlines, drawn as a CSS overlay.
  - **Accessibility:**
    - a screen-reader live region fed by accessibility-text events;
    - a description of the canvas;
    - labels and slider values;
    - reduced motion;
    - an automated accessibility scan of every screen.
  - **Text:**
    - entries with ids and named placeholders, and no sentences built in code;
    - a check that every string uses characters the pixel font has, with a fallback for names players type.
  - **Styles:** next to their screens, in declared CSS layers. Nothing adds styles at run time.
- **`records/`**
  - Counters that only go up, with merge rules; team runs.
  - Awards, the contestant pass and its quips, and the leaderboard.
  - An optional online adapter built on the browser's `fetch`. A typed contract for today's two tables and four server functions is tested against recorded responses.
  - Google sign-in.
- **`persistence/`**
  - One file per saved key, each with a schema, a version, a migration and a size limit: settings, player name, records, Dev Mode presets, camera choice and the room library.
  - Two per-tab keys: the co-op session and the note to reopen records after sign-in.
  - A one-time importer reads today's six keys and never changes or deletes them, so switching back to today's game still works.
  - Sample files of every past format, plus corrupted copies, are kept as test data.
  - Data that fails to read is kept, never overwritten.
- **`dev/`** (Dev Mode)
  - A panel generated from the tuning declarations, plus Dev Mode's own options for test setup, the tour and diagnostics.
  - F8 opens it mid-run, and it can turn the current run into a test.
  - F9 pauses and steps one frame or one second; there is also a simulation speed control.
  - 24 actions (heal, clear enemies, finish the room, unlock a secret, set the boss phase and more), plus spawning enemies at a door, boarding vehicles and placing pickups. All of them are recorded commands.
  - Presets, exporting and importing settings files, built-in setups, the room tour, diagnostics, the test report, and "save session".
- **`editor/`**
  - The room library, using the data rooms' schema.
  - A layout brush, and three spawn modes: adaptive pressure, timed waves, and starting enemies only. Hand-placed starting enemies work in every mode.
  - Validation, undo, and export and import. Import also reads today's exported room files (format versions 1 and 2).
  - Test play, with the room's data inside the run config, and frame stepping.
- **`testing/`** holds the test API and test bots, loaded only by `main-test.ts`.

### 2.6 One frame, one step

**Each frame, solo or co-op host:**

1. Measure the time since the last frame, capped at 85 ms.
2. Read the devices. The router turns menu and system keys into mode actions; game controls wait for the step.
3. Co-op host: collect the guests' queued input frames and commands.
4. Run 1/60-second steps until the game reaches the frame's moment, up to a 0.3-second backlog. Each step gets every player's input frames and commands, and returns its events. Co-op host: every second step, send the snapshot and new events.
5. Hand out the events:
   - sound and voice to audio;
   - effects to render;
   - captions, banners, notices and accessibility text to the UI;
   - stats to records;
   - co-op host: every event to the reliable channel.
6. Draw the frame's moment, between the last two steps: move the camera, then the arena, entities, room view, effects and the canvas parts of the HUD.
7. Refresh the page's HUD about every 80 ms.

While the host takes no steps, a separate 50 ms timer sends the snapshot (a heartbeat). If a frame throws an error, the game
pauses with BROADCAST INTERRUPTED and saves the session for a bug report.

**Each frame, co-op guest:**

- The guest never runs the full simulation.
- It applies the newest valid snapshot and replays its own inputs that the host hasn't applied yet.
- It predicts its own movement and gun, and sends its input frames and commands.
- It plays the host's events (its own gun's sound and flash come from its prediction instead) and smooths other
  movement, then draws the same way as the host.

**Each step, in order.** The contestants' entrance and rule cards hold the step. Otherwise:

1. Commands: class choice, continue, Dev Mode actions and tuning changes.
2. Timers, and each player's perk timers.
3. Each player: read its input frame, including auto-aim, then move, fire and act.
4. Enemies, with the room's enemy hook.
5. The boss, if any.
6. Bullets, using the spatial grid.
7. Pickups.
8. Effects that matter to play: explosions and hazards.
9. Vehicles.
10. Team rules: lives, revives, scaling, the team-out timer.
11. The circuit: room timer, hazards, the room's step hook, secret checks, doors, reminders.
12. The phase machine: countdown, combat pacing, travel, prize rooms, boss intro and death, the fans' gift.
13. In test builds, the World's own invariants.

Then the step returns its events.

### 2.7 Tests, replays and the gate

- **Unit and scenario tests** sit beside the code as `*.test.ts`, with explicit checks of what should happen.
  - Bots stay simple: a wander-and-shoot bot like today's title demo.
  - Recorded human playtests supply longer sessions.
- **Golden replays.**
  - Slices keep their own; `replays/` holds those that span slices: the route, co-op, editor tests and the title demo.
  - Each replay's fingerprints live in a tool-owned file.
  - When the World's shape changes, the tool re-derives the fingerprints, but only after proving that the old and new code agree on every value both have.
  - Replays run in Node inside the gate, and the full set also runs in Chromium, Firefox and WebKit.
  - On a mismatch, the tool re-runs the session on the parent commit's build (cached) and compares the two Worlds step by step. It then names the first step and the values that differ.
- **Bug reports** are kept in `.agent/state/bug-reports/` as evidence, not as golden replays. The fix adds a scenario test.
- **Browser tests** (Playwright):
  - boot;
  - every screen, driven by keyboard, gamepad and touch;
  - the phone layout;
  - every audio file decodes, and the music can seek;
  - the accessibility scan;
  - co-op in two tabs, and over real WebRTC using a local PeerJS-compatible signaling server on a 271xx port;
  - seeded network faults (lost, reordered and duplicated messages, stalls, reconnects), with protocol invariants;
  - visual checks;
  - a performance benchmark that plays the heaviest room with the CPU slowed, against a stored baseline.
- **Build checks:**
  - every referenced file exists, except files the host supplies (section 2.10);
  - every asset is used and present in the build;
  - nothing is embedded in code;
  - the licenses ship;
  - stored clip lengths match the files.
- **Reference to today's game:**
  - A one-time script extracts every default, table and string from today's `js/game.js` into a reference file. A test flags each value that differs, so every difference is deliberate and noted in its commit, never an accident.
  - Today's hostile-input tests carry over.
  - Known bugs in today's game are fixed by default.
- **The gate on each commit:**
  - cached types and lint;
  - unit tests;
  - the replays affected by the change, plus a small smoke set, run in parallel;
  - budgets, scope, and README facts.

  Everything runs at merge. Its time is measured once the first playable slice exists.
- **Kinds of change** come from the task file:
  - A refactor must leave every replay as it was.
  - A fix or change lands with a test that fails on the parent commit.
  - Only a gameplay task may re-record replays, and it names them and the reason.

### 2.8 Budgets

Starting values, changed only by a decision record.

| Budget | Limit | Why |
|---|---|---|
| An innermost folder's load set: its code and tests, plus every contract they reach | 40,000 tokens | Leaves most of an agent's view for reasoning, tool output and edits |
| One contract | 3,000 tokens; the total is set once the kernel exists | Any agent can hold the contracts it needs |
| Token counting | A ratio calibrated once with a real tokenizer | Bytes ÷ 4 undercounts code |
| `AGENTS.md` / a folder `README.md` | 100 / 40 lines | Read on every task |
| File / function / line | 400 lines / 60 lines / 120 characters | Small units can be read whole |
| Gate time / gate output | About a minute / 20 lines | Run on every commit |
| An answer from `npm run where` | 30 lines | |
| Shipped main bundle | No larger than today's script, 320 KB gzipped. Today's figure includes Dev Mode and the editor, which the rewrite loads separately | |
| Frame rate | 60 frames a second on a mid-range phone, with 4 players and 200 enemies. Measured by the benchmark; step time is also checked in Node | |

### 2.9 Parallel work, and state in the repo

- **Workspaces.** Work happens on `main`. A task that needs its own git worktree and branch lands on `main` as one
  squashed commit that passed the gate, and both are removed at once: only `main` exists, here and on GitHub.
- **Task files.** Each task file in `.agent/state/tasks/` gives:
  - the goal;
  - the kind of change;
  - the files the task may touch;
  - the status and the next step.

  The scope check reads it. Tool-owned files, such as replay fingerprints and README facts blocks, sit outside the scope check and are regenerated after merges.
- **The shared kernel** is:
  - `core/` and the simulation contract;
  - the World's types and the step order;
  - the shared content schemas and the network protocol.

  A lock file in `.agent/state/locks/` allows one kernel task at a time. A kernel change runs every test and replay, and adds a decision record.
- **Registries** merge line by line, as in 2.4. Indexes and logs are never committed.
- **The owner's view.** `docs/STATUS.md` tells the owner, in plain language, where things stand.
- **Sweeping edits and dead code.** Sweeping edits run as codemods in `tools/codemods/`. Dead code is deleted as soon as it is found, because every unused line costs context.

### 2.10 Hosting

- **The build** is static files. Since 2026-09-24 this repo is the live game's (`michaelcrosato/bmbptv`): Vercel builds `main` with `vercel.json` and publishes it at https://bmbptv.vercel.app.
- **Files the live site needs,** which the build check requires in `dist/`:
  - `privacy.html` (in `public/`), behind the PRIVACY and TERMS links;
  - `cloud-config.json`, which switches online records on and carries the service's address and public key. The build writes it from Vercel's environment (`tools/cloud-config.ts`); without those values it says `enabled: false`.
- **The records database** and its migrations are in `supabase/`; a test checks the game sends only keys its save function accepts.
- **The records service** has a typed contract for sign-in, two tables and four server functions (save progress, save a team run, set the player's profile, read the leaderboard). It is tested against recorded responses.
- **Sign-in.** Today's sign-in session is kept by the hosted client, outside the six saved keys, so players may need to sign in once more after the switch.

---

## Part 3. From today's game to the rewrite

### 3.1 What the rewrite designs out

| Today (from the verified map and measurements on 2026-09-23) | In the rewrite |
|---|---|
| One 972 KB script (at least 243,000 tokens) in one shared scope | About 350 source files, plus tests and READMEs, in folders with contracts. A task loads at most 40,000 tokens |
| 58 run-time replacements of 44 functions by seven layers; the game step is wrapped four deep | One ordered step list. Rooms, co-op, Dev Mode and the editor join at named points, or through run configs and commands |
| Co-op swaps which player the game treats as current, to run each player's logic (the audit's main co-op risk) | No current player. Every rule takes the player it acts on; team rules live in `sim/team/` |
| Code asks 327 times whether the current room, or an enemy, belongs to a particular themed room (273 times from outside that room's code). About 40 more places outside a room compare its name directly | Shared code never asks; it calls the active room's hooks |
| 513 places read a tuning value, each repeating its default. Dev Mode's 871 settings are declared separately from the code that uses them | One declaration per value, next to its code. The Dev Mode panel is generated from the declarations |
| One unseeded random stream feeds gameplay, drawing and sound. Built-in math differs between Node, Chromium and WebKit | Named seeded streams per system and room, exact math, and a bit-for-bit World encoding: replays match everywhere |
| Whether audio plays a host line changes gameplay (the host's cooldown) | The simulation schedules every line; audio plays it |
| 12 style blocks added at startup, from about 23,000 tokens of CSS kept as text in the script | CSS files next to their screens and rooms, in declared layers |
| 24 overlay screens, created by the page, the menu code, four rooms, Dev Mode, arena refinement and the room editor | One screen registry and one overlay manager. One guide screen serves all ten themed rooms |
| 21 places add keyboard listeners, 13 of them on the whole window; the T key is handled in six places | One key-bindings table and one input router |
| Code whose heading no longer matches it. The full-screen room geometry moves nothing, though the same layer still sets those rooms' entry points, exit markers, HUD styles and camera call. The shipped-blueprint slot is always empty | Dead-code checks, and README facts generated from the code |
| The co-op code keeps one list of every room's enemy and shot fields, and sends each room's state whole. Only the experimental rooms' state is checked on arrival | Each room declares its own state shapes and network fields. One schema interpreter encodes and checks them all |
| Guests predict from snapshots rounded to two or three decimals, and the host normalizes guests' aim with engine math | Full precision for everything movement reads, quantized inputs, and exact math |
| Several missed checks (the round number, player numbers, vehicle values) let a host inject page markup (fixed on 2026-09-23) | Validation at the network edge; text is never inserted as markup |
| One saved room that no longer loaded made the whole library load as empty, so the next save erased every stored room (fixed on 2026-09-23) | Every saved key has a schema, a version and a migration; unreadable data is never overwritten |

### 3.2 Where every current feature goes

The left column uses the rows of the verified map of today's code (line numbers in `js/game.js` at `4cb7ead`).

| Today | In the rewrite |
|---|---|
| Co-op identity, co-op code and wrappers (1-11, 3531-4229, 4546-4620) | `net/` for the connection, protocol and prediction; `sim/team/` for team rules such as lives, revives, scaling, doors and continues |
| Core setup, saved settings (12-33) | `app/`, `core/`, `persistence/` |
| Voice tables, sound engine (34-264) | `sim/broadcast/` for cues, priorities and clip lengths; `audio/` for buses, effects, the clip player and music |
| Drawing kit, prizes (265-321) | `render/sprites/` (the font and sprite builder); prizes in `sim/pickups/` |
| Room look (322-336) | `render/arena/`, plus each room's view |
| World state (337-341) | `sim/world/`; presentation-only state in `render/` and `ui/`; device state in `input/` |
| Combat rules: weapons, perks, gifts, boosts, boss phases (342-479) | `sim/weapons/`, `sim/perks/`, `sim/rewards/` with their data; boss phases in `rooms/house/` |
| Wars of Geometry (480-930) | `rooms/geometry/` |
| Vehicles, rewards, host lines (931-970) | `sim/vehicles/`, `sim/rewards/`, `sim/broadcast/` |
| Viewport (971-1029) | `app/`, `render/camera/` |
| Run lifecycle (1030-1097) | `sim/run/` with run configs; screen switching in `app/` |
| Room travel, the vault (1098-1134) | `sim/circuit/`; The Vault as a data room |
| Player actions, pickups; damage, end of run; firing (1135-1421) | `sim/players/`, `sim/perks/`, `sim/pickups/`, `sim/combat/`, `sim/weapons/`, `sim/run/` |
| Wave pacing (1422-1499) | `sim/encounter/`, with plans in `content/rooms/` |
| Rule cards, entrance (1500-1674) | Timing in `sim/broadcast/`; the rule-card screen in `ui/`; stage art in `render/` |
| Five experimental rooms (1675-2403) | `rooms/powder/`, `haunted/`, `paint/`, `drift/`, `train/`; shared parts in `rooms/kit/` |
| Room catalogue, spawn rules, shared spawn plan (2404-2526) | `content/rooms/`, each plug-in room's data, `sim/encounter/` (shared with `editor/`) |
| Circuit, secrets, doors, entering and finishing rooms, circuit step (2527-2689) | `sim/circuit/`, `sim/phases/`; room-specific challenges as room hooks |
| Map, floors (2690-2763) | The map screen in `ui/`; `render/arena/` |
| Host, vehicles, gifts, hit tests (2764-2858) | `sim/broadcast/`, `sim/vehicles/`, `sim/rewards/`, `sim/combat/` |
| Simulation: players, enemies, bullets, final boss, items (2859-3088) | `sim/players/`, `sim/enemies/`, `sim/bullets/`, `sim/pickups/`, `rooms/house/` |
| The fixed step (3089-3162) | `sim/step/step-order.ts`, `sim/phases/` |
| Renderer (3163-3502) | `render/` |
| HUD, pause (3503-3530) | `ui/`, `app/` |
| Player records (4230-4545) | `records/`, `persistence/` |
| Gauntlet, Tilt, Robotron, Ringfall (4621-6295) | `rooms/gauntlet/`, `rooms/tilt/`, `rooms/robotron/`, `rooms/ringfall/` |
| Dev Mode settings list and tools (6296-6998) | Tuning declarations in each slice; `dev/`; debug drawing in `render/` |
| Full-screen rooms (6999-7127) | Its geometry, which moves nothing, is dropped. Its real jobs move: fitting the view to `render/camera/`, the entry points and exit markers of Tilt, Robotron and Ringfall to those rooms, and their HUD placement to `ui/` |
| Shared arcade presentation (7128-7379) | `ui/` for the objective line, action button, boss hints, markers and prompts; the gift-choice timer in `sim/rewards/`; announcement length in `sim/broadcast/` |
| Local camera (7380-7445) | `render/camera/`, `persistence/` |
| Playtest route (7446-7469) | The route in `content/`; `sim/circuit/` |
| Arena refinement 13 (7470-7705) | Tilt's assault waves and the Tilt Engine in `rooms/tilt/`; the class choice in `rooms/gauntlet/` and `ui/`; the extended floor art in `render/arena/` |
| Menu styles, show art, show styles, menus (7706-8846) | `ui/` screens and styles; `render/` show art |
| Wiring (8847-8851) | `main.ts` for setup order, `input/` for the bindings, `app/` for the shortcuts, `ui/` for the settings controls |
| Pointer, touch, gamepad (8852-8944) | `input/`; the auto-aim target choice in `sim/players/` |
| Frame loop (8945-8958) | `app/`; the guest's predicted drawing in `net/guest/` and `render/` |
| Map and HUD listeners (8959-8964) | `ui/` |
| Room editor (8965-9357) | `editor/` |
| Boot (9358-9367) | `main.ts` |
| `index.html`, `css/` | `index.html` as a bare shell; CSS next to each screen and room |
| `assets/` | `public/assets/`, with the same files and URLs |
| `tests/`, `scripts/`, `serve.mjs` | `tests/`, `replays/`, `tools/`. Checkpoint, undo and history carry over. Vite's dev server replaces `serve.mjs`, and a browser test checks that the music can still seek |

### 3.3 Rewrite order

1. **Reference.** Extract today's defaults, tables and strings into a reference file: a checklist, so nothing is lost by accident.
2. **The kernel, by one agent:**
   - `core/` (exact math, random streams, schemas);
   - the simulation contract, the World, the step, sessions and run configs;
   - the app loop, input and a minimal renderer;
   - off-the-shelf lint, budget and scope checks, and the replay tool.
3. **A walking skeleton.** The Money Pit as a data room, one weapon and solo play. Its first golden replay must match in Node and in three browser engines.
4. **Fan out, each task in its own worktree:**
   - the data rooms and secret rooms;
   - each plug-in room;
   - weapons, perks, vehicles and rewards;
   - team rules, then co-op;
   - screens, audio, persistence and records;
   - Dev Mode and the room editor.
5. **Completeness.** Every row of section 3.2 exists, every difference from the reference is deliberate, and owner playtests at each milestone check that the game is fun and nothing is missing.

### 3.4 Open decisions (recommendation first)

The owner leaves these to the builder. The recommendations stand unless a measurement says otherwise.


1. **Co-op model.** Keep the host running the game and sending snapshots, as today. Exact math would also allow lockstep, where every player runs the whole game, but that should wait for phone measurements.
2. **Online records.** Use a small client built on `fetch`, which keeps "no runtime libraries", rather than loading the records service's own client file. Players may need to sign in once more.
3. **Room editor.** Keep it inside the game, loaded on demand, rather than on a separate page.
4. **Old saves.** Import today's six keys once and leave them untouched, rather than starting everyone fresh.
5. **Captions for muted host lines.** They are invisible today, because the caption bar is hidden. Announce them to screen readers, and add an on-screen caption setting that is off by default.
6. **Themed rooms online.** Keep them solo-only, as today. The room contract makes co-op possible later.
7. **Translation.** Not planned. The text is ready for it.
8. **Budget numbers.** Revisit them after the first three plug-in rooms are built, through a decision record.

### 3.5 As built: where the code differs from this design

- **World encoding:** canonical JSON plus a bit-for-bit hash instead of a custom binary format (decision 0001).
- **Token budgets:** bytes ÷ 3.2; a load set counts contracts in full but only the signatures of the files they
  re-export for their values (decision 0002).
- **Import boundaries:** a short script, `tools/boundaries.mjs`, instead of an ESLint plugin (decision 0003).
- **TypeScript 6.0**, because the lint tooling does not support 7 yet (decision 0004).
- **Practice** is its own run kind; it no longer overwrites Dev Mode values (decision 0005).
- **The step context:** every simulation function takes `s: Sim` and the player or enemy it acts on (decision 0006).
- **Room keys** travel as bits in the input frame (decision 0007).
- **The app's seams:** co-op, Dev Mode, the editor and the screens join through link files in `src/app/links/`
  (decision 0008).
- **Health points, contestants and Challenge Cards** replace lives and the spare-life claim; own guns, several
  perks, room arms and the RRRR pad came with them (decision 0011, from the owner's brief of 2026-09-24).
- **The gate** runs types, lint, boundaries, unique names, unit tests, budgets and the asset check in seconds. Not
  built yet: the scope check against task files, "new tests fail on the parent commit", replays across three browser
  engines, the performance benchmark, and the one-time value-by-value reference test (the owner chose an enhanced
  rebuild over exact parity, so the written references in `.agent/reference/` serve as the checklist instead).
