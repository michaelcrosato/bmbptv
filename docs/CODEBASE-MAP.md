# Codebase map: Big Money Big Prizes TV

The pieces of the game as it is today, and how they connect. No code.
Line numbers are approximate positions in `js/game.js` (about 9,370 lines).

## 1. Files

| Piece | What it is | Used by |
|---|---|---|
| `index.html` | Game canvas, HUD, every menu and overlay, music element | Browser; loads the styles, then the game script last |
| `css/` (9 files) | Static styling; load order is cascade order (`records.css` loads in the body so it lands last) | `index.html` |
| `js/game.js` | The whole game in one sealed script: one scope, no modules | `index.html` |
| `assets/audio/` | 12 announcer clips and about 20 host voice lines | Sound engine |
| `assets/music/` | One looping music track | Music element, mixed by the sound engine |
| `assets/fonts/`, `assets/licenses/` | Menu font; licenses that must ship | Styles; nothing loads the licenses |
| `cloud-config.json` | Online-records switch (off here) | Player records |
| `serve.mjs` | Local web server with range requests (music seeking) | Play (port 27182), tests (27183) |
| `tests/` | Static checks, browser smoke tests, security and data-loss tests | `npm test` |
| `scripts/` | Auto-checkpoint and undo | Claude Code Stop hook, npm |
| `docs/` | Audit findings and this map | Reference only |
| Plan and feedback files | Refactor plan v2 and outside reviews | Reference only |

A hosted copy also needs a privacy page and an online-records client (Supabase with Google sign-in). Neither is in this repo.

## 2. Inside game.js

**Foundation**

| Lines | Piece | Job |
|---|---|---|
| 1-10 | Co-op identity | Version-check string, player colours, shared co-op state |
| 11-31 | Core setup | Canvas, arena size, fixed 1/60 s step, math and random helpers, saved settings |
| 32-61 | Voice tables | Which clip plays for which announcer cue, with priorities |
| 62-262 | Sound engine | Mixer (master, music, effects, voice), synthesized effects, announcer queue and captions, music control |
| 263-320 | Drawing kit | Pixel font, shape helpers, sprite builder, palettes, prizes, icons |
| 320-360 | World state | Current player, enemies, bullets, pickups, particles, hazards, explosions, boss; input state; timers |

**Gameplay**

| Lines | Piece | Job |
|---|---|---|
| 930-1000 | Vehicles and viewport | Vehicle stats; camera, screen-to-world conversion, portrait rotation |
| 1030-1080 | Run lifecycle | New run, perk choice, start game, start wave |
| 1080-2500 | Core rules | Player, enemies, boss, items, damage and pickups, plus rule cards |
| 2500-2850 | Circuit and progression | 9-level route, 9 secret rooms, doors, exit reminders, host lines, vehicle boarding, bonuses |

**Themed rooms** (each also patches shared code; see section 4)

| Lines | Room |
|---|---|
| 480-720 | Wars of Geometry |
| 1760-1790 | Paint (drawing; its rules sit in the core) |
| 2240-2390 | Experiment rooms |
| 4530-5150, 7580-7700 | Gauntlet, and its hero-class picker |
| 5150-5430 | Tilt, with the Tilt Engine boss |
| 5430-5760 | Robotron |
| 5760-6290 | Ringfall (Halo) |

**Online**

| Lines | Piece | Job |
|---|---|---|
| 3530-4230 | Co-op | Player swapping, input commands and replay, prediction, links, handshake, lobby, snapshots, events, team HUD |
| 4230-4520 | Player records | Local records, achievements, prize shelf, leaderboard, optional online sync |

**Presentation**

| Lines | Piece | Job |
|---|---|---|
| 3160-3500 | Renderer | Units, tanks and jeeps, the frame, surroundings, screen shake |
| 3500-3530 | HUD glue | HUD text and markup, settings, pause, resume, help |
| 6960-7460 | Layout and camera | Screen fitting, camera turns and zoom, room styles |
| 7980-8230 | Show art | Title-screen art, drawn in code |
| 8230-8840 | Menus | Themes, contestant pass, screens, keyboard, focus and gamepad routing |

**Built-in tools**

| Lines | Piece | Job |
|---|---|---|
| 6290-6960 | Dev mode | Tuning gateway, dev panel, presets, diagnostics, test report |
| 8960-9350 | Room editor | Room library on the device, validation, import and export, layout brush, spawning, test play |

**Startup**

| Lines | Piece | Job |
|---|---|---|
| 8840-8940 | Wiring and input | Setup calls; keyboard, mouse, touch sticks, gamepad polling; per-step input |
| 8940-8960 | Frame loop | Drives update, render, sound and HUD |
| 9350-9353 | Boot | Records, co-op UI, title demo, viewport, settings, first frame, menus, room editor, test-hook marker |

## 3. One frame

1. The browser calls the frame loop.
2. Once per frame: co-op housekeeping and gamepad menu polling.
3. Zero or more fixed steps of 1/60 s. Each reads input, moves the player, enemies and boss, handles items, the circuit and rooms, and asks the announcer for lines.
4. Draw the canvas, including room-specific drawing.
5. Sound: feed the announcer queue and keep the music playing.
6. HUD text refreshes about every 80 ms.

Listeners record keys, mouse and touch between frames. Pause, map, perk and sound keys act immediately.

## 4. How the pieces connect

- **Rooms to core:** no plug-in system yet. Shared code asks "which room am I in?" about 300 times. At startup, rooms replace shared functions: 44 functions, replaced 58 times.
- **Co-op to core:** the host runs the whole game. Guests send only inputs; the host sends world snapshots on a 50 ms timer, plus events. Guests predict their own movement and correct it from snapshots. To act for a teammate, the host temporarily swaps "the current player", which has caused several co-op bugs.
- **Co-op network:** peer-to-peer data channels, set up through a signaling server, with a relay over that server as fallback. The version check refuses mismatched games.
- **Sound to game:** the game requests sounds and lines. Whether a line plays depends on the audio clock, and accepted lines write captions back into game state.
- **Tuning:** gameplay numbers pass through the dev tuning gateway, about 514 times, each repeating its own default.
- **Randomness:** one shared random source feeds gameplay, drawing and sound.
- **Styling:** 9 static stylesheets plus 12 style blocks the script injects at startup.
- **Saving:** browser storage holds settings and best score, player name, records, dev presets, camera mode and the room library. Online records work only on a hosted copy with sign-in.
- **Menus:** the page holds the overlays; menu code rearranges them at startup and switches which one shows.

## 5. Tooling

- **Tests:** static checks (the code parses, every referenced file exists, every asset is used, nothing is embedded); browser smoke tests (title, run start, audio decoding, phone menu); security and data-loss tests, which reach inside the game through a hook spliced in only while testing.
- **Checkpoints:** when Claude finishes a turn, the tests run; a green run is committed automatically. Undo steps back one checkpoint.
- **Deployment:** none. The live site is built from a separate repository, kept apart on purpose.
