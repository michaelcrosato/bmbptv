# Refactor status (plain language)

Updated as work lands. The plan is `BMBPTV_REFACTOR_PLAN-CCO55.md`; product calls are logged in `docs/decisions.md`.

## Where things stand

| Step | What it means for the game | Status |
| --- | --- | --- |
| P0 Safety net | "Roll back" after a failed turn no longer throws away your last good save; new "discard"; checkpoints can't silently fail | Done |
| P2 Agent-sized files | The one 980 KB code file is now ~60 files of at most 1,000 lines, proven to be the same program | Done |
| P3 Oracle | ~85 exact replays of real play (every room, every secret room, every boss stage, menus, deaths, the room editor, and 2–4 player co-op) that prove a change didn't alter the game | Done (sound-on replays come with the randomness split) |
| P4 Secret function swaps | Code that silently replaced other code at startup: 61 → 0 | Done: startup is one ordered list of steps, and one keyboard router replaced eleven competing key listeners |
| P5 One home per number/text | Every tuning number now lives in one table (`src/sim/tuning.js`); game modes, room phases, saved-data keys and a new run's starting state each have one home | Done |
| P6 Styling out of the code | All styling the code used to build is now in `css/` files; every screen checked pixel-identical | Done |
| P7 Bug fixes | 37 bugs fixed, each with a test that keeps it fixed (list below) | Done |
| P7b Flight recorder (F10) | Press **F10** (while running `npm run dev`) right after something odd happens: the run so far is saved, and an agent can replay it exactly and turn it into a test | Done |
| Stage 1 | Everything above | Done (tag `stage1-done`) |
| S2-P8 Explicit state and players | Every changing value has an owner object (`world`, `pres`, `settings`); co-op no longer secretly swaps "the player" to act for teammates; each player owns their lives, wipes and perk. Found and fixed two co-op bugs on the way (door camping, HUD flicker) | Done |
| S2-P9 Real modules | The game is now ~80 separate modules that name what they use from each other, built with Vite (the standard tool). `npm run dev` still opens the game; nothing looks or plays differently, and it is exactly as fast | Done |
| S2-P10 Rooms as plugins, strict types | Each themed room lives in its own folder and plugs into the game through one typed list of hooks; the shared game is sorted into folders by job (simulation, co-op, drawing, menus...); a type checker now checks every file except the menus in strict mode, so a typo in a name or a missing value is caught before the game runs | Done except the menu files (next) |
| S2-P11 Menus and styling cleanup | The styling is organised in four ordered layers instead of 422 "force this" (`!important`) markers and 463 always-true selector prefixes, both now at 0; the menus are written out in the page file instead of being rebuilt by code at startup; 210 style rules and a few hidden page leftovers that could never show were deleted. Every screen was checked identical, including hover states and every screen size | Done |

## Numbers

- Secret function swaps: 61 → 0.
- Exact replays guarding the game: 0 → 85 (73 single-player, 12 co-op). A full run takes about 2–3 minutes; every save runs a 16-replay subset in about 30 seconds.
- Mutation check (deleting each old swap one at a time): 47 of 61 caught before the gaps were closed; the missing scenarios were then added (co-op boss, doors, vehicles, extra lives, dev tour, room editor).
- Speed: unchanged (the game code is identical apart from the folded swaps).

## What to playtest when you're back

Things you should now notice (everything else should feel the same):

1. **Paint room secret** can be earned: paint 90% of the floor and all 5 murals (the bottom-centre one used to be impossible).
2. **Room banners** stay a little longer and show a second line (each room's secret requirement, the House's "THREE PHASES / GRAND PRIZE").
3. **Colour Director** (Paint boss) is tougher: it shrugs off hits while standing on its own magenta ink.
4. **Robotron** waves 4–5: hugging the wall no longer dodges tank shells. The wave 1 hint shows after the rules card.
5. **Tilt and Robotron** show short hints in the yellow prompt box ("BALL HELD / AIM / T: LAUNCH", "HUMAN SAVED").
6. **Ringfall** hint line follows the mission (hunters, Zealot's shield, landing pad).
7. **Reclaimer Cache** (Ringfall's secret) has a heart, a shield and an invulnerability star.
8. **Experiment rooms**: kills can drop the invulnerability star; a train vault onto a crate no longer throws you off.
9. **Controller**: Select opens the map and keeps it open; the Y room action works from any controller slot.
10. **Co-op** (2 tabs): a team continue fully heals teammates in the Gauntlet; muting your own announcer no longer mutes friends.
11. **How to Play** lists the Tactical Roll perk; Tilt enemy shots make a sound.
12. **F10** saves a replay of your current solo run (a "REPLAY SAVED" message appears). Tell the agent what looked wrong.
