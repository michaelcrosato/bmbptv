# Refactor status (plain language)

Updated as work lands. The plan is `BMBPTV_REFACTOR_PLAN-CCO55.md`; product calls are logged in `docs/decisions.md`.

## Where things stand

| Step | What it means for the game | Status |
| --- | --- | --- |
| P0 Safety net | "Roll back" after a failed turn no longer throws away your last good save; new "discard"; checkpoints can't silently fail | Done |
| P2 Agent-sized files | The one 980 KB code file is now ~60 files of at most 1,000 lines, proven to be the same program | Done |
| P3 Oracle | ~85 exact replays of real play (every room, every secret room, every boss stage, menus, deaths, the room editor, and 2–4 player co-op) that prove a change didn't alter the game | Done (sound-on replays come with the randomness split) |
| P4 Secret function swaps | Code that silently replaced other code at startup: 61 → 0 | Done; boot steps and one input router still to do |
| P5 One home per number/text | | To do |
| P6 Styling out of the code | | To do |
| P7 Bug fixes | | To do |
| P7b Flight recorder (F10) | | To do |
| Stage 2 | Modules, type checking, rooms as plugins | To do |

## Numbers

- Secret function swaps: 61 → 0.
- Exact replays guarding the game: 0 → 85 (73 single-player, 12 co-op). A full run takes about 2–3 minutes; every save runs a 16-replay subset in about 30 seconds.
- Mutation check (deleting each old swap one at a time): 47 of 61 caught before the gaps were closed; the missing scenarios were then added (co-op boss, doors, vehicles, extra lives, dev tour, room editor).
- Speed: unchanged (the game code is identical apart from the folded swaps).

## What to playtest when you're back

Nothing yet should feel different. Once the fixes land, this section will list exactly what changed.
