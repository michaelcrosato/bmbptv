# AGENTS.md: the entry map

Read this first. It is all you need to start a task. "The design" (as in "design 2.8") is the rebuild's plan,
`docs/CODEBASE-MAP-REWRITE.md`, kept in git history with the owner's design briefs and the audit:
`git show 5734d94:docs/CODEBASE-MAP-REWRITE.md`. The decision records in `.agent/state/decisions/` say what changed
since.

**Active plan:** `.agent/plans/2026-11-52in1.md`: the game joins 52in1 (no online services, original music, ready for
translation, full controller and DualSense support). Work from its first unticked box and keep its Log current.

## The game
A twin-stick arcade shooter dressed as a TV game show: a 9-level route ending with The House (the final boss), secret
rooms, ten themed rooms (in practice, or on a solo show's themed route through the Money Pit's south door), and
online co-op for up to four players. All art is drawn in code; the game runs fully offline. Agents write and
maintain it; the owner asks for features and playtests.

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | Play at http://127.0.0.1:27182. Tests use 27183; never use the usual dev ports (3000, 5173, 8000, 8080, 8765) |
| `npm run gate` | What every commit must pass (seconds): types, lint, boundaries, names, unit tests, budgets, assets, README facts |
| `npm run e2e` | Browser tests (Playwright, Chromium) against the test build |
| `npm test` | Gate, then browser tests |
| `npm run where <words>` | Finds a player's word, a name, an event, a tuning key, a screen or a saved key |
| `npm run budget [folder]` | A folder's load set in tokens, and its largest files |
| `npm run replay <file>` | Replays a saved session (Dev Mode's "save session") in Node; names the first step that differs |
| `npm run net-lab [-- --ping 30 --jitter 4 --guest-hz 144 ...]` | Plays a co-op show over a simulated network and reports how it looks and feels for the host and the guest (delays, smoothness, own shots) |
| `npm run new:room <id>` | Creates a registered, playable empty room folder from the template |
| `npm run build` | The whole game as one self-contained page, `bmbptv.html`, to share and test (also a static site in `dist/`) |
| `npm run checkpoint` / `undo` / `history` | Commit a green state and push it by hand / step back one checkpoint / list recent ones |
| `npm run rollback -- <commit>` | Puts the game back as it was at that commit, as one new checkpoint |
| `npm run test:saving` | Scenario tests for the saving tools in throwaway repos (a few minutes); run after changing `scripts/` |

Tools print a line per stage and at most five lines per failure; full logs go to `.agent/logs/`. Every checkpoint
carries a current `bmbptv.html`, the file the owner shares and tests (CLAUDE.md, "Sharing the game: one file").

## How to read the repo
1. This file. 2. The contract file of the folder you change (`<folder>-api.ts`) and the contracts it imports.
3. For behaviour carried over from the previous one-file game, its reference spec: `.agent/reference/<area>.md` (exact
   numbers, text, and a line index into that game, which lives in git history: see `.agent/reference/README.md`).
4. File names and exported names are unique across `src/` (`names`); contracts may republish.
5. Nothing is replaced or patched at run time: no wrappers, event bus or hidden globals (`no-import-assign`, review).
6. The simulation is exact: core, content, tuning, sim and room files (not views) use only arithmetic, `Math.sqrt`,
   the exact `Math` functions (abs, floor, ceil, round, trunc, sign, min, max, fround, imul, clz32) and
   `core/exact-math.ts`. Never `Math.random`, `Math.sin`..., `**`, clocks, the page, sound or storage (lint).
   Randomness comes from named seeded streams: `rand(s, 'my-stream')`.
7. Data is checked where it enters (network, saves, imports); every list has a cap (`sim/world/limits.ts`).
8. A fix lands with a test. Tests are never weakened, skipped or deleted to get green.
9. Tool output is short. 10. A lesson learned becomes a check or a decision record (`.agent/state/decisions/`).

Size limits (lint, decision 0015): files ≤ 800 lines (data files `*.data.ts` ≤ 3000, tests ≤ 1200), functions ≤ 120 lines,
lines ≤ 120 characters.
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
| Contestants: upgrade tables, prices, Challenge Cards | `src/sim/contestant/` (data); the shop, Prize Money and Prize Box: `src/ui/screens/contestants/`, its screens `roster/` and `hub/`; banking a show: `src/app/contestants/` |
| Controls | `src/input/` (bindings are data) |
| Saves, records, sign-in | `src/persistence/`, `src/records/`; the records database: `supabase/` |
| Dev Mode or the room editor | `src/dev/`, `src/editor/` |

## Definition of done
`npm run gate` passes (the checkpoint refreshes README facts first; by hand: `node tools/readme-facts.mjs`);
`npm run e2e` passes when ui, input, audio, net, render or app changed. New behaviour has a
test. Work lands on `main` in small commits and is pushed to GitHub (the Stop hook does both for green states);
no other branch or open pull request is left behind (CLAUDE.md, "Saving work"). Without the Claude Code hook, finish
with `npm run checkpoint`, which does the same; never open a pull request.
