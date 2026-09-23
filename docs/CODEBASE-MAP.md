# Codebase map: Big Money Big Prizes TV

The pieces of the game as it is today, and how they connect. No code.

**Checked against** `js/game.js` at checkpoint `1a6d475`, the last change to the game code (9,367 lines). Every range
in section 3 was set from where each function, table and heading in the file actually sits. A checking script confirmed
that the rows cover every line exactly once and that every number matches the code. Three independent reviews then checked
every row and claim against the code; each problem they reported was confirmed in the code and fixed. Line numbers
shift whenever the game changes. Many big sections open with a heading in capitals (for example ONLINE CO-OP / VERSION
5) that can still be found after lines shift. Some have none, including Wars of Geometry, the core game, the renderer
and Dev Mode.

## 1. Files

| Piece | What it is | Used by |
|---|---|---|
| `index.html` | The page: game canvas, HUD, 8 of the game's 24 overlay screens, the music element | The browser. Loads 8 stylesheets, then `records.css` near the end of the page, then the game script last |
| `css/` (9 files) | Fixed styling: the base look, screen layout, and one file each for the starting-perk screen and vehicle controls, the map, the online lobby, Wars of Geometry, the dev panel, the protection timer and records. Load order is cascade order | `index.html` |
| `js/game.js` | The whole game: one script, one shared scope, no modules | `index.html` |
| `assets/audio/announcer/` | 12 announcer recordings, joined into spoken cues | Sound engine |
| `assets/audio/voices/` | 19 host voice lines | Sound engine |
| `assets/music/` | One music track, looped | The page's music element, controlled by the sound engine |
| `assets/fonts/` | The display font for the menus and title | Style text the script adds at startup |
| `assets/licenses/` | License texts for the font and the icons | Nothing loads them, but they must ship; the static test allows for this |
| `cloud-config.json` | The online-records switch, off in this copy | Player records, at startup |
| `serve.mjs` | Local web server. It supports partial downloads, so the music can seek and loop | `npm start` (port 27182) and the tests (port 27183) |
| `tests/` | Static checks, browser smoke tests, security and data-loss tests | `npm test`, set up by `playwright.config.mjs` |
| `scripts/` | Automatic checkpoint (test, then commit) and undo | The Stop hook in `.claude/settings.json`, and npm |
| `package.json` | The npm commands: start, test, checkpoint, undo, history | npm |
| `README.md`, `CLAUDE.md` | How to run and change the game, with the audio-encoding recipe; the rules for Claude | People and Claude |
| `docs/` | Audit findings (`docs/audit/`) and this map | Reference only |
| Plan and feedback files | Refactor plan v2 and the outside reviews of it | Reference only |

A hosted copy needs two files that are not in this repo:

- `privacy.html`, the page behind the PRIVACY and TERMS links.
- `cloud-client.js`, the online-records client. Its calls match Supabase's client: Google sign-in, two tables the game reads directly, and four server functions (save progress, save a team run, set the player's profile, read the leaderboard). The game loads it only when the switch in `cloud-config.json` is on, and the hosted copy of that file also carries the service's address and key.

## 2. How the script is put together

The browser runs `js/game.js` once, top to bottom, when the page loads. It contains three kinds of code.

1. **Definitions.** Most of the file: tables, state, and functions that do nothing until something calls them.
2. **Layers.** Some parts of the file replace functions defined elsewhere with new versions, all while the page loads.
   A new version usually calls the old one and adds to it, but some change or bypass it; in co-op, for example,
   pickups and doors run new code instead. This happens 58 times, to 44 different functions:

   | Layer | Lines | Replacements |
   |---|---|---|
   | Co-op | 4546-4620, 8945-8958 | 25 |
   | Arena refinement 13 | 7470-7705 | 12 |
   | Shared arcade presentation | 7128-7379 | 7 |
   | Room editor | 8965-9357 | 6 |
   | Dev Mode | 6560-6998 | 4 |
   | Menus | 8234-8846 | 3 |
   | Playtest route | 7446-7469 | 1 |

   - **The game step is replaced four times.** Each step runs the layers from the outside in: arena refinement, then shared presentation, then Dev Mode, then co-op, then the original step.
   - **The HUD refresh is also replaced four times,** and the end of a run three times.
   - **No themed room replaces a shared function itself.** The layers above do it on their behalf.
   - **Co-op also wraps three of the sound engine's own actions** (speak a line, play a sound, stop a voice) the same way, so it can forward them to guests.
3. **Setup.** Most setup runs in two places. Smaller wiring (listeners, Ringfall's catalogue entry, the rooms' Dev Mode settings) runs as the file loads.
   - Line 8847 sets up the Gauntlet, Tilt, Robotron and Ringfall (styles, guide screens, keys and buttons), the experimental rooms' action key, the rule cards and entrance, Dev Mode, the full-screen rooms, shared presentation, the route and arena refinement. Wars of Geometry has no setup of its own.
   - The last ten lines start the game: records, the co-op lobby, the title-screen demo, the viewport, settings, the HUD, the first frame, the menus and the room editor. Last comes the marker where tests splice in their hook.

## 3. Inside `js/game.js`, top to bottom

Every line of the file is in exactly one row.

**Foundation**

| Lines | Piece | What it does |
|---|---|---|
| 1-11 | Co-op identity | The version string every online player must share, the four player colours, the online session record |
| 12-33 | Core setup | Canvas, arena size, the fixed 1/60-second step, math, random and money helpers, saved settings and best score |
| 34-62 | Voice tables | The host's voice files, the 12 announcer recordings, how cues join them, which lines win when two compete |
| 63-264 | Sound engine | Loads voice files; mixes music, effects and voice; makes the sound effects in code; queues voice lines, host and announcer alike; plays the music |
| 265-321 | Drawing kit, prizes | Pixel font, shape helpers, sprite builder, palettes, the prize list (names, cash values, how often each turns up) and prize designs, icons |
| 322-336 | Room look | Switches the arena to a room's look on entry. Rooms with their own art skip the painting, the Gauntlet paints its own floor, and Wars of Geometry's mode turns on or off. Otherwise it paints the standard floor and walls, with vault, boss and zombie colourings |
| 337-341 | World state | Clocks, the current player, the main lists of things in the world (a few more sit with the features that use them), the boss, the four doors, raw input |
| 342-479 | Combat rules | Weapons, starting perks, the final boss's phases, the list of themed rooms, gifts and boosts, weapon inventory and timers, aiming |

**Wars of Geometry**

| Lines | Piece | What it does |
|---|---|---|
| 480-930 | Wars of Geometry | A neon room drawn with vector shapes: its enemies, particles, stretchy grid, glow, and its practice mode |

**Core game**

| Lines | Piece | What it does |
|---|---|---|
| 931-970 | Vehicles, rewards, host lines | Vehicle types and stats, gun drops, boosts, bonus tiers, sponsors, the host's lines and line pools |
| 971-1029 | Viewport | Measures the screen (including phone notches), sizes the canvas, notes portrait orientation and asks the camera to re-fit; converts between screen and world positions; keeps labels upright when the view is turned; touch or mouse mode; fullscreen. The camera itself is at 7380 |
| 1030-1097 | Run lifecycle | Starting and resetting a run (including the title-screen demo), switching screens, announcements, perk choice, score, floating numbers, sparks and explosions, spawning enemies, starting and clearing a wave |
| 1098-1134 | Room travel, the vault | Crossing a door into the next room; laying out the vault's prizes |
| 1135-1248 | Player actions, pickups | Starting the final boss; screen wipes (stored or picked up); throwing the spare weapon and pulling in nearby items; the perk action and the roll; protection timers; placing and collecting pickups |
| 1249-1333 | Damage, end of run | Hurting enemies and the boss (with its phase changes), what defeated enemies drop, the chance a badly damaged vehicle can be boarded, hurting the player, ending and continuing a run |
| 1334-1421 | Player firing | Weapon damage and the standard shot patterns, including the three-weapon perk. Paint the Town, Ringfall, and the basic guns in Robotron and the Gauntlet hand off to their own firing |
| 1422-1499 | Wave pacing | Wave settings and pacing for the ordinary rooms, their combat secret rooms and Wars of Geometry: how long arrivals last, caps, which door enemies use, refilling an emptied room, how long the final boss keeps getting reinforcements |
| 1500-1674 | Rule cards, entrance | The opening rule card for each themed room (ordinary rooms have none) and simple cards for their secret rooms; the contestants' walk-on and its stage art; context prompts |

**Five experimental rooms** (Powder Keg, Haunted Hotel, Paint the Town, Star Drift, High Noon)

| Lines | Piece | What it does |
|---|---|---|
| 1675-1683 | Shared tables | Which rooms these are, and their enemies, names, bosses and colours |
| 1684-1874 | Paint the Town | Its ink weapons, its firing, its enemies' ink attacks and all of its drawing |
| 1875-2373 | Shared engine | State, controls, movement, shots, splashes, bombs, captures, enemies, waves and objectives for all five, and the drawing for the other four |
| 2374-2403 | Checks and extras | Checking these rooms' data in co-op snapshots, their menu themes, their secret-room rules |

**Rooms, circuit and the simulation**

| Lines | Piece | What it does |
|---|---|---|
| 2404-2461 | Room catalogue | Secret-room challenge rules, 18 rooms and 17 secret rooms. Ringfall and its secret room add themselves later, at 5784-5785 |
| 2462-2498 | Spawn rules, editor data | Enemy mixes for ordinary rooms, the room editor's option lists, each ordinary room's default blueprint (built at load from its room entry, wave settings and enemy mix; the slot for shipping edited rooms is empty), the editor's library key and state |
| 2499-2526 | Shared spawn plan | Picks a room's spawn plan (or the editor's test plan), chooses each arrival's enemy from its mix, and releases waves for fixed-schedule plans. The game and the editor's test play both use it |
| 2527-2599 | Circuit, secrets, doors | The current room, starting a circuit, choosing enemies, secret-room conditions and clues, doors, keeping players inside |
| 2600-2675 | Entering, finishing rooms | Entering a room, finishing rooms and prize rooms, setting out the secret prize rooms, "go to the exit" reminders |
| 2676-2689 | Circuit step | Each step: the room timer and hazards, then the current themed room's own step, secret checks, doors, reminders |
| 2690-2763 | Map, floors | The circuit map, the helper that makes text safe to put into page markup, room floors, circuit drawing |
| 2764-2858 | Host, vehicles, gifts | Picking host lines, crediting kills, hit tests for instant-hit shots, boarding and leaving vehicles, sponsor gifts, bonus and boost panels; per-step upkeep for gifts, flames, vehicle time limits and abandoned vehicles |
| 2859-3088 | Simulation | Enemy shots; the player, with one movement routine shared by the host and the guests' replay; a spatial grid; enemies; splash and rocket damage; bullets; the final boss's attacks and logic; items; effects; perk timers |
| 3089-3162 | The fixed step | One 1/60-second step (section 4) |

**Drawing and HUD**

| Lines | Piece | What it does |
|---|---|---|
| 3163-3502 | Renderer | Doors, guns, units, tanks, jeeps, helicopters, zombies, gifts, mines, the boss, pickups, warnings, shots, effects, the surroundings; the frame's draw, with camera, shake and flash |
| 3503-3530 | HUD, pause | HUD text (unchanged values are left alone), settings, the sound toggle, pause, resume, help |

**Online**

| Lines | Piece | What it does |
|---|---|---|
| 3531-3580 | Co-op: player context | The co-op rules, saved originals of 28 game functions, reviving by claiming a teammate's life, per-player fields, and swapping which player the game treats as current |
| 3581-3662 | Co-op: input, prediction | Per-step input commands with a resend window; the host replays each guest's commands; each guest predicts its own movement and corrects it |
| 3663-3860 | Co-op: connection | Room codes, sending and size limits, connection options, the signaling server and retries, direct links and their channels, the private relay, the join handshake, the player list |
| 3861-3976 | Co-op: messages, lobby | Handling incoming messages (the Gauntlet class pick is added later, by arena refinement 13), disconnects, the lobby screen, perk choice, joining, leaving, starting a match |
| 3977-4130 | Co-op: snapshots | Packing the world into a snapshot; smoothing the movement of other players, enemies, pickups and the boss on a guest's screen; checking received values; applying a snapshot |
| 4131-4229 | Co-op: events, timer, team | Events, the end and waiting screens, the 50 ms send timer, the guest's per-frame work, the team panel, doors, returning to the lobby, lobby setup |
| 4230-4545 | Player records | Counters that only go up, run and team-run tracking, the records screen, achievements, the leaderboard, optional cloud sync with Google sign-in |
| 4546-4620 | Co-op wrappers | Replace 24 game functions so the host runs player, enemy, boss, item, door, pause, map, end-of-run and HUD logic for every player; forward sounds and voice lines to guests |

**Themed rooms**

| Lines | Piece | What it does |
|---|---|---|
| 4621-5162 | Gauntlet: The Hollow Keep | Dungeon walls, gates, generators, torches, teleports, four hero classes, sight lines, enemies, food and potions, traps, the Hollow King, drawing, guide screen, practice, developer test buttons (its tuning settings are in the dev settings list), setup |
| 5163-5427 | Tilt: The Million-Dollar Machine | A pinball table: launch, magnet, banks, multiball, bumpers and targets, ball physics cut into short slices by speed so a fast ball can't pass through a target, the Tilt Engine boss (its attacks are added by arena refinement 13), drawing, guide, practice, dev settings, setup |
| 5428-5765 | Robotron: Last Human | A five-wave rescue room: humans, conversions, EMP, hulks and other robots, drawing, guide, practice, dev settings, setup |
| 5766-6295 | Halo / Ringfall | Squad combat: capturing relays, guns, ammo and reloads, cover, shields, grenades, enemy squads and hunter pairs, extraction, the boss, a radar that reveals camouflage, drawing, guide, practice, dev settings, setup. Adds itself and its secret room to the room catalogue |

**Dev Mode**

| Lines | Piece | What it does |
|---|---|---|
| 6296-6559 | Settings list | Every tunable number and switch, grouped into tabs, plus room lists and a fixed test tour |
| 6560-6998 | Tools | The tuning gateway, presets, test runs and the room tour, the panel, diagnostics and readouts, a downloadable test report; wraps the step, drawing, boss start and the end of a run |

**Presentation layers**

| Lines | Piece | What it does |
|---|---|---|
| 6999-7127 | Full-screen rooms | Marks Ringfall, Robotron and Tilt as full-screen rooms, whose entry points and exit rings sit a set distance inside the walls. Keeps the arena at its standard size with walls and doors in place, notes portrait or landscape, and each frame refreshes the camera and its view button; a few layout styles. Its heading, RESPONSIVE ROOM GEOMETRY, is out of date: nothing in the arena moves with the screen |
| 7128-7379 | Shared arcade presentation | Wraps announcements (shortened to 2.2 seconds, without their second line), gift offers, the step (a 10-second gift choice that picks by itself when time runs out), the HUD refresh, the Ringfall and Robotron starts, and starting a dev test. Also: the one-button room action and its label, the objective line, boss hints, the arena HUD, off-screen markers, gift placement, touch gestures, setup |
| 7380-7445 | Local camera | Near or full view, turning for portrait, smooth zoom; saved on the device and never sent online |
| 7446-7469 | Playtest route | The 9-level route (themed rooms stay in practice; secret rooms are earned side trips), the view button and its Z key, route notes in the lobby and on the map |
| 7470-7705 | Arena refinement 13 | Extended floor art; Tilt's three assault waves, the Tilt Engine boss's attacks and its warning; the objective line; the Gauntlet class choice screen; wrappers for the step, co-op messages and snapshots, and the HUD; setup |

**Menus and show art**

| Lines | Piece | What it does |
|---|---|---|
| 7706-7983 | Menu styles | The menus' style sheet, kept as text |
| 7984-8049 | Show art | The title screen's host, lettering, stage, curtains and prizes, drawn once at load with the game's own pixel tools |
| 8050-8233 | Show styles | The display font and the show's style sheet, kept as text |
| 8234-8846 | Menus | Menu state and the themed-room guide texts; building every screen (title with its splash, featured maps, a guide for each themed room, settings, pause, help, map, records, co-op, perks, classes, results, developer); the contestant pass; confirmations; focus, keyboard and gamepad navigation; setup |

**Wiring, input and the frame**

| Lines | Piece | What it does |
|---|---|---|
| 8847-8851 | Wiring | Runs the setup listed in section 2 (four big themed rooms, the experimental rooms' key, rule cards and entrance, Dev Mode and the presentation layers); connects the game's buttons and settings controls; listens to the keyboard |
| 8852-8944 | Pointer, touch, gamepad | Mouse and touch positions, the two touch sticks, touch targets, reading one step's input, touch drawing, the gamepad's in-game buttons (the menus add gamepad navigation) |
| 8945-8958 | Frame loop | The per-frame driver, plus a co-op wrapper that draws a guest at its predicted position |
| 8959-8964 | Map and HUD listeners | The map buttons, room selection on the map, the HUD bonus panel's keys |

**Room editor and boot**

| Lines | Piece | What it does |
|---|---|---|
| 8965-9357 | Room editor | Edit history, placing formations, a layout brush, validation, the room library on this device, import and export, test play with frame stepping, its styles, setup |
| 9358-9367 | Boot | Settings listeners, then records, the co-op lobby, the title-screen demo, the viewport, settings and the HUD, the first frame, the menus, the room editor, and the test-hook marker |

## 4. One frame, one step

**Each frame.** The browser calls the frame loop once per screen refresh.

1. Measure the time since the last frame, capped at 85 ms.
2. Fit the arena and camera to the screen (camera turns and zooms move smoothly), do a co-op guest's per-frame work, and poll the gamepad's buttons: menu navigation, plus pause, map, leaving a vehicle and each room's action buttons.
3. Run as many fixed 1/60-second steps as the elapsed time allows. The backlog is capped at 0.3 seconds, and Dev Mode can change the speed.
4. Draw the canvas.
5. Sound: start the next queued voice line (host or announcer) if one is due, and keep the music playing only during play.
6. Refresh the HUD text about every 80 ms.

If anything fails during a frame, the show pauses with BROADCAST INTERRUPTED.

**Each step.** A step passes through the four layers described in section 2.

- **On the title screen:** a demo player moves and fires by itself among up to 24 enemies.
- **In play:** rule cards and the contestant entrance hold the step. Otherwise it runs, in order:
  - the timers and each player's perk timers; a final death ends the run;
  - the player, who reads that step's input;
  - enemies, the boss and bullets, except while travelling between rooms, in prize rooms and during the final boss's death (in the jackpot, only bullets move);
  - items, effects and vehicles;
  - the circuit step, which runs the current themed room's own step, if it has one.
- **Then the room's phase moves on:**
  - the countdown;
  - combat (ordinary rooms, their combat secret rooms and Wars of Geometry spawn waves and supply drops, and clear when no enemies are left);
  - travel to the next room;
  - prize rooms on a timer;
  - the final boss's intro and death;
  - the jackpot, and the fans' gift.

**Input.** Listeners record keys, mouse and touch between frames. Each step reads them, plus the gamepad's sticks, as
that step's input; the gamepad's buttons are polled once per frame (above). Some keys act at once. During play:

- Esc or P pauses.
- Q opens the map.
- M toggles sound.
- F toggles fullscreen.
- Space fires the perk action and E leaves a vehicle.

While a menu shows, the menus take the keys first: Esc goes back, P resumes from pause, Q closes the map, M still toggles
sound, and other keys do nothing. Some rooms and screens add their own keys. For example, Z changes the camera. T is the
room action key in the Gauntlet, Tilt, Robotron, Ringfall and the five experimental rooms, and it also starts a room
from its rule card.

**A co-op guest.** A guest does not simulate the world: its step stops at the co-op layer, and the world comes from the
host's snapshots. Each frame, the guest does four things:

- If 3.5 seconds pass without news from the host, it shows WAITING FOR THE HOST.
- It smooths the movement of other players, enemies, pickups and the boss.
- It reads its own input and predicts its own movement.
- It moves bullets and effects locally until the next snapshot.

## 5. How the pieces connect

- **Rooms and the core.** There are 19 rooms: 9 on the route and 10 themed rooms played from practice. There are 18 secret rooms, one for each of those except Wars of Geometry. Themed rooms plug in five ways, though not every room uses all five:
  - The circuit step runs each themed room's own step. Wars of Geometry has none: it runs on the ordinary enemy, effects and wave code.
  - Code asks 327 times whether the current room, or an enemy, belongs to a particular themed room; 273 of those checks come from outside that room's own code. About 40 more places outside a room compare its name directly.
  - Setup at line 8847 gives the Gauntlet, Tilt, Robotron and Ringfall their styles, guide screens and keys. The experimental rooms get only their action key, and Wars of Geometry gets nothing.
  - One shared HUD serves every room, filling in its action button, objective line and boss hint. The page is also marked with the current room so that room's styles apply.
  - Dev Mode holds tuning settings for the Gauntlet, Tilt, Robotron, Ringfall and Wars of Geometry. The experimental rooms have none.

  Their state is kept as plain data so that co-op snapshots can carry it.
- **Co-op and the core.** The host runs the whole game; guests send only inputs.
  - Every 50 ms the host sends a snapshot of the world, plus any events (sounds, voice lines, effects), and each guest sends its input commands.
  - The host runs player logic for each connected player by temporarily swapping which player the game treats as current. The audit (`docs/audit/`) names this swap as the main co-op risk: any per-player value the swap does not carry becomes shared by the whole team.
  - A guest checks received values before using them.
- **Co-op network.** Players connect directly, browser to browser (WebRTC).
  - A signaling server introduces them: the public PeerJS service by default, or your own.
  - Players can also enter a TURN relay (a server that forwards traffic when a direct link fails), force relay-only mode, or turn on a private relay that carries the game through their own signaling server. In this copy none of these switches on by itself, though a page that hosts the game can preset the signaling server and switch on the private relay.
  - A guest whose version string differs from the host's is turned away.
- **Sound and the game.** The game asks for sounds and lines. The sound engine decides whether a line plays, using its own clock and the player's settings.
  - For host lines, that answer changes the game: an accepted line starts the host's cooldown, and when sound is off the line appears as a caption instead (which also starts the cooldown).
  - A co-op host forwards sounds and voice lines to guests as events.
- **Tuning.** Tuned numbers and switches pass through Dev Mode's gateway at 513 places, each with its own default written where it is used. The gateway returns that default unless Dev Mode is on, no co-op game is running, and the setting has been given a value in Dev Mode.
- **Randomness.** One shared, unseeded random stream feeds gameplay, drawing and sound: 39 direct uses, plus 120 through two helpers.
  - Small generators with fixed starting values draw repeatable patterns: the arena floors (standard, Gauntlet and Ringfall), the title art, and the vault's prize layout, which affects play.
  - Wars of Geometry bursts use such a generator with a fresh starting value each time, taken from the shared stream. The host sends that value to guests so every screen draws the same burst.
  - Room codes, session tokens and record IDs use the browser's secure random numbers.
- **Styling.** Beyond the 9 stylesheets, the script adds 12 style blocks at startup:
  - one for each of four themed rooms: Gauntlet, Tilt, Robotron and Ringfall;
  - one each for the rule cards and entrance, dev diagnostics, the full-screen rooms, shared presentation, the route's view button, arena refinement, and the room editor;
  - one for the menus and show art together.
- **Saving.** The browser keeps six entries on the device: settings and best score, the player name, records, dev tools, the camera choice, and the room library. Two more last only while the tab is open: a co-op session token, and a note to reopen records after sign-in. Online records also need a hosted copy with sign-in.
- **Menus.** The game has 24 overlay screens. The page holds 8: title, pause, help, end, perks, map, online lobby and records.
  - At startup the menu code adds 9: featured maps, settings, a confirmation box, and guide screens for Wars of Geometry and the five experimental rooms.
  - The Gauntlet, Tilt, Robotron and Ringfall each add a guide screen, which the menu code fills in with the shared guide layout.
  - Dev Mode adds its panel, arena refinement adds the Gauntlet class choice, and the room editor adds its own screen.
  - The menu code gives the title screen its show-stage look and the other screens a common menu style, and switches which one shows.
- **Room editor and the game.** The editor uses the game's spawn plan and room blueprints, test-plays rooms in the real game, and wraps six menu and game functions to fit in.

## 6. Tooling

- **Tests:**
  - Static checks: the code parses, every referenced file exists, every asset is used, and nothing is embedded in code.
  - Browser smoke tests: the title art, starting a run, every voice clip and the music, and the phone menu.
  - Security and data-loss tests, which reach inside the game through a hook spliced in only while testing.
- **Checkpoints:** when Claude finishes a turn with changes, the tests run. A green run is committed automatically. Undo sets aside unsaved changes or, when there are none, reverses the last checkpoint with a new commit, so an undo can itself be undone. History lists recent checkpoints.
- **Deployment:** none from this repo. The live site is built from a separate repository, kept apart on purpose.
