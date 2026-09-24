# AGENTS.md: the entry map

Read this first. It is all you need to start a task. The full design is `docs/CODEBASE-MAP-REWRITE.md`.

## The game
A twin-stick arcade shooter dressed as a TV game show: a 9-level route ending with The House (the final boss), secret
rooms, ten themed rooms played in practice, and online co-op for up to four players. All art is drawn in code; the
game runs fully offline. Agents write and maintain it; the owner asks for features and playtests.

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | Play at http://127.0.0.1:27182. Tests use 27183; never use the usual dev ports (3000, 5173, 8000, 8080, 8765) |
| `npm run gate` | What every commit must pass (seconds): types, lint, boundaries, names, unit tests, budgets, assets |
| `npm run e2e` | Browser tests (Playwright, Chromium) against the test build |
| `npm test` | Gate, then browser tests |
| `npm run where <words>` | Finds a player's word, a name, an event, a tuning key, a screen or a saved key |
| `npm run budget [folder]` | A folder's load set in tokens, and its largest files |
| `npm run replay <file>` | Replays a saved session (Dev Mode's "save session") in Node; names the first step that differs |
| `npm run new:room <id>` | Creates a registered, playable empty room folder from the template |
| `npm run build` | The static site in `dist/` |
| `npm run checkpoint` / `undo` / `history` | Commit a green state by hand / step back one checkpoint / list recent ones |

Tools print a line per stage and at most five lines per failure; full logs go to `.agent/logs/`. Nothing deploys from here.

## How to read the repo
1. This file. 2. The contract file of the folder you change (`<folder>-api.ts`) and the contracts it imports.
3. The reference spec of the legacy feature you are rebuilding: `.agent/reference/<area>.md` (exact numbers, text, line
   index into `legacy/js/game.js`). 4. Only then, the bodies of the files you change. Search with `npm run where` or rg.

## Folders, what each may import, and wiring
All code is under `src/`. Dependencies point one way. Other folders are used only through their contract file.

| Folder | Holds | May import |
|---|---|---|
| `core/` | Exact math, seeded random streams, schemas, vectors, bounded lists, hashing, input frames | nothing |
| `content/` | Shared data: data rooms (route rooms, The Vault, their secret rooms), the pixel font | core |
| `tuning/` | Tuning declarations and the per-run table | core |
| `sim/` | The deterministic game: World, step order, players, weapons, perks, enemies, combat, pickups, vehicles, rewards, circuit, phases, broadcast, team, run | core, content, tuning |
| `rooms/` | One folder per plug-in room (`<room>-room.ts` sim side, `<room>-view.ts` drawing side), `kit/`, two registries | core, content, tuning, sim; views also render |
| `render/` | Everything drawn on the canvas; the camera | core, content, sim (read only) |
| `audio/` | Synthesized effects, voice clips, music | core, content, sim types |
| `input/` | Keyboard, mouse, touch, gamepad → raw input and UI actions | core, content |
| `net/` | Online co-op | core, content, sim |
| `ui/` | Screens, HUD, menu navigation, styles | core, content, tuning, sim (read only), records, persistence |
| `records/`, `persistence/` | Player records and awards; every saved key | see `tools/boundaries.mjs` |
| `dev/`, `editor/` | Dev Mode and the room editor | core, content, tuning, sim, ui, persistence |
| `app/` | Frame loop, modes, the one input router, wiring | everything above |
| `main.ts`, `main-test.ts` | Composition roots (the test root adds `testing/`) | app, room registries |

Rooms never import each other. Room code reaches the game only through `sim/sim-api.ts` (the room kit section) and
its hooks in `sim/rooms/room-contract.ts`; shared code never asks which room is active.

## Rules (each has a check)
1. A folder's code and tests plus every contract they reach stay under 40,000 tokens (`budget`).
2. Other folders only through their contract file (`boundaries`).
3. A feature's code, data, text, sprites, sounds, styles and tests live in its folder.
4. File names and exported names are unique across `src/` (`names`); contracts may republish.
5. Nothing is replaced or patched at run time: no wrappers, event bus or hidden globals (`no-import-assign`, review).
6. The simulation is exact: core, content, tuning, sim and room files (not views) use only arithmetic, `Math.sqrt`,
   the exact `Math` functions (abs, floor, ceil, round, trunc, sign, min, max, fround, imul, clz32) and
   `core/exact-math.ts`. Never `Math.random`, `Math.sin`..., `**`, clocks, the page, sound or storage (lint).
   Randomness comes from named seeded streams: `rand(s, 'my-stream')`.
7. Data is checked where it enters (network, saves, imports); every list has a cap (`sim/world/limits.ts`).
8. A fix lands with a test. Tests are never weakened, skipped or deleted to get green.
9. Tool output is short. 10. A lesson learned becomes a check or a decision record (`.agent/state/decisions/`).

Size limits (lint): files ≤ 400 lines (data files `*.data.ts` ≤ 1500), functions ≤ 60 lines, lines ≤ 120 characters.
Write classes or small named functions rather than one long factory closure.

## Where to change what
| The request is about | Go to |
|---|---|
| A themed room, or The House | `src/rooms/<room>/` |
| An ordinary route room, The Vault, or their secret rooms | `src/content/rooms/` (data only) |
| A weapon, perk, vehicle, pickup or prize | `src/sim/weapons/`, `perks/`, `vehicles/`, `pickups/` |
| "Faster", "more", "longer" | The tuning key: `npm run where "<words>"` |
| What the host or announcer says, and when | `src/sim/broadcast/` |
| Lives, revives, doors, scaling in co-op | `src/sim/team/`; the connection is `src/net/` |
| A menu, screen or setting; the HUD | `src/ui/` |
| Controls | `src/input/` (bindings are data) |
| Saves, records, sign-in | `src/persistence/`, `src/records/` |
| Dev Mode or the room editor | `src/dev/`, `src/editor/` |

## Definition of done
`npm run gate` passes; `npm run e2e` passes when ui, input, audio, net, render or app changed. New behaviour has a
test. Work lands in small commits (the Stop hook checkpoints green states automatically).
