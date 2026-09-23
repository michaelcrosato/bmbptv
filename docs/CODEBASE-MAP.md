# Codebase map: Big Money Big Prizes TV

What the game is made of today, and how the pieces connect. No code, just the parts and the wiring.
Line numbers are approximate positions in `js/game.js` (about 9,370 lines).

## 1. Files at a glance

| Piece | What it is | Connects to |
|---|---|---|
| `index.html` | The page: game canvas, HUD, every menu and overlay, the music element | Loads the 9 stylesheets, then the game script last |
| `css/` (9 files) | Static styling. Load order is the cascade order; `records.css` loads in the body so it wins over runtime styles | `index.html` |
| `js/game.js` | The whole game in one sealed script (one scope, no modules) | Everything below |
| `assets/audio/announcer/` | 12 announcer clips ("Big money!", "Good luck!"...) | Sound engine |
| `assets/audio/voices/` | About 20 host voice lines | Sound engine |
| `assets/music/` | One looping music track | The page's music element, routed through the sound engine |
| `assets/fonts/` | The menu display font | Styles, menus |
| `assets/licenses/` | Font and icon licenses (must ship) | Nothing loads them |
| `cloud-config.json` | Online records switch; off in this repo | Records (fetched at start) |
| `serve.mjs` | Local web server with range requests (music seeking) | Play on port 27182, tests on 27183 |
| `tests/` | Static checks, browser smoke tests, security and data-loss tests | Playwright, `serve.mjs` |
| `scripts/` | Auto-checkpoint (runs tests, then commits) and undo | Claude Code Stop hook, npm |
| `docs/audit/` | Raw audit findings from the original split | Refactor plan |
| Plan and feedback files | Refactor plan v2 and outside reviews | Documentation only |

Not in this repo, but used on a hosted copy: the privacy page and the online-records client (Supabase with Google sign-in).

## 2. Inside game.js, top to bottom

| Region (approx. lines) | Piece | Job |
|---|---|---|
| 1-10 | Co-op identity and state | Co-op version check string, player colours, the shared co-op state object |
| 11-31 | Core setup | Canvas, arena size, fixed 1/60 s step, math and random helpers, saved settings (best score, mute, effects, volumes) |
| 32-61 | Voice tables | Which clip plays for which announcer cue, with priorities |
| 62-262 | Sound engine | Web Audio mixer (master, music, effects, voice buses), synthesized sound effects, announcer queue with captions, music control |
| 263-330 | Drawing kit | Pixel font, shape helpers, sprite builder, palettes, prize table, icons |
| 322-360 | World state | The current player, enemies, bullets, pickups, particles, hazards, explosions, boss; input state; perk timers |
| 480-720 | Wars of Geometry room | Its enemies, particles and grid effects |
| 930-1000 | Vehicles and viewport | Vehicle stats; camera, screen-to-world conversion, portrait rotation |
| 1030-1080 | Run lifecycle | New run, perk choice, start game, start wave |
| 1100-2500 | Core gameplay | Player, enemies, boss, items, damage, pickups; arcade rule cards; Paint room drawing; experiment rooms |
| 2500-2850 | Circuit and progression | Room editor state, the 9-level route and 9 secret rooms, doors, exit reminders, host lines, vehicle boarding, bonuses |
| 3160-3500 | Rendering | Unit, tank and jeep drawing, the frame renderer, surroundings, screen shake |
| 3500-3530 | HUD and menus glue | HUD text and markup, settings, pause, resume, help |
| 3531-4230 | Online co-op | Player swapping, input commands and replay, prediction, links, handshake, lobby, snapshots, events, team HUD |
| 4230-4520 | Player records | Local records, achievements, prize shelf, leaderboard, optional online sync |
| 4530-5150 | Gauntlet room | Hero classes, potions, dungeon guide |
| 5150-5440 | Tilt room | Pinball table and the Tilt Engine boss |
| 5420-5760 | Robotron room | Waves, humans, EMP |
| 5760-6290 | Ringfall (Halo) room | Guns, relays, hunters, zealot, extraction |
| 6550-6960 | Dev mode | Tuning gateway (every tunable number passes through it), dev panel, presets, diagnostics, test report |
| 6960-7460 | Adaptive layout and camera | Screen fitting, camera turns and zoom, room styles |
| 7580-7700 | Gauntlet class picker | Timed hero choice screen |
| 7980-8230 | Show art | The title-screen art, drawn in code |
| 8230-8840 | Menu system | Themes, contestant pass, screens, keyboard, focus and gamepad routing |
| 8840-8940 | Startup wiring and input | Setup calls, keyboard, mouse, touch sticks, gamepad polling, per-step input |
| 8940-8960 | Frame loop | Fixed-step loop driving update, render, sound and HUD |
| 8960-9350 | Room editor | Room library (saved on the device), validation, import and export, layout brush, spawning, test play |
| 9350-9353 | Boot | Records, co-op UI, title demo run, viewport, settings, HUD, first frame; menus; room editor; test hook marker |

## 3. How it runs: one frame

1. **Browser frame** calls the frame loop.
2. **Once per frame:** co-op housekeeping, gamepad menu polling.
3. **Zero or more fixed steps (1/60 s each):** the game update. Each step reads player input, moves the player, enemies and boss, handles items, the circuit and rooms, and asks the announcer for lines. A co-op host also sends snapshots.
4. **Draw** the canvas, including room-specific drawing.
5. **Sound:** feed the announcer queue, keep the music playing.
6. **HUD** text refresh, about every 80 ms.

Keys, mouse and touch are recorded by listeners between frames. Some keys act immediately (pause, map, perk, sound). Gamepads are polled.

## 4. How the pieces connect

- **Rooms to core:** there is no plug-in system yet. Shared code asks "which room am I in?" through about 300 checks. Rooms also change shared behaviour by replacing shared functions at startup: about 44 functions are replaced 58 times.
- **Co-op to core:** the host runs the whole game. Guests send only inputs, and the host sends world snapshots about every 50 ms plus events. Guests predict their own movement and correct it from snapshots. To act for a teammate, the host temporarily swaps "the current player" (this swapping is the source of several co-op bugs).
- **Co-op network:** peer-to-peer data channels, set up through a signaling server, with a relay fallback over the same connection. The version check refuses mismatched game versions.
- **Sound to game:** the game requests sounds and announcer lines. Whether a line is accepted depends on the audio clock, and accepted lines write captions back into game state.
- **Tuning:** gameplay numbers pass through the dev tuning gateway (about 514 uses). Each use repeats its own default.
- **Randomness:** one shared random source feeds gameplay, drawing and sound.
- **Styling:** 9 static stylesheets, plus about 12 style blocks the script injects at startup.
- **Saving:** settings and best score, player name, records, dev presets, camera mode and the room library, all in browser storage. Online records only on a hosted copy with sign-in enabled.
- **Menus:** the page holds the overlays; menu code rearranges them at startup and switches which one shows.

## 5. Tooling around the game

- **Tests:** static checks (the code parses, every referenced file exists, every asset is used, no embedded files); browser smoke tests (title, starting a run, audio decoding, phone menu); security and data-loss tests, which reach inside the game through a test hook spliced in only during tests.
- **Checkpoints:** when Claude finishes a turn, the tests run, and a green run is committed automatically. Undo steps back one checkpoint.
- **Deployment:** none from this repo. The live site is built from a separate repository, kept apart on purpose.
