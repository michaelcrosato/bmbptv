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
| S2-P10 Rooms as plugins, strict types | Each themed room lives in its own folder and plugs into the game through one typed list of hooks; the shared game is sorted into folders by job (simulation, co-op, drawing, menus...); a type checker now checks every file except the menus in strict mode, so a typo in a name or a missing value is caught before the game runs | Done |
| S2-P11 Menus and styling cleanup | The styling is organised in four ordered layers instead of 422 "force this" (`!important`) markers and 463 always-true selector prefixes, both now at 0; the menus are written out in the page file instead of being rebuilt by code at startup; 210 style rules and a few hidden page leftovers that could never show were deleted. Every screen was checked identical, including hover states and every screen size | Done |
| S2-P12 Steady state | Short guides in each code folder for whoever works on the game next; the checks that reached zero (hidden code swaps, forced styles, type errors) now fail the tests if they ever come back | Done |
| Stage 2 | Everything above | Done (tag `stage2-done`) |

## Numbers

- Secret function swaps: 61 → 0 (now a hard rule).
- Exact replays guarding the game: 0 → 101 recorded runs (71 single-player, 30 co-op with 2–4 players) in 116 replay tests, plus 51 smoke tests. The
  full run takes about 5 minutes; every save runs the smoke tests and a 21-replay subset in about a minute.
- Code: one 980 KB file → about 140 modules in folders by job, none over 1,000 lines.
- Type checking: every file checked in strict mode (7,503 problems found at the start, all resolved without changing
  what the game does).
- Places where shared code asked "which room am I in?": 289 → 0. Direct calls from shared code into a room: 94 → 0 (a test keeps it at 0).
- Styling: `!important` 422 → 0; always-true selector prefixes 463 → 0; 210 rules that could never apply deleted.
- Speed: unchanged (about 0.7 ms per frame in a busy room, the same as before the modules work, measured side by side).

## What to playtest when you're back

Things you should now notice (everything else should feel the same):

1. **Paint room secret** can be earned: paint 90% of the floor and all 5 murals (the bottom-centre one used to be impossible).
2. **Room banners** stay a little longer and show a second line (each room's secret requirement, the House's "THREE PHASES / GRAND PRIZE").
3. **Colour Director** (Paint boss) is tougher: it shrugs off hits while standing on its own magenta ink.
4. **Robotron** waves 4–5: hugging the wall no longer dodges tank shells.
5. **Themed rooms** open with a "3, 2, 1" countdown and the room name, then flash one hint at a time over the first
   30 seconds, arcade style; no rules card, no yellow prompt box anywhere, and no hints in standard rooms.
6. **Themed rooms and your gear**: your gun comes into Tilt, Robotron, Wars of Geometry and the experiment rooms;
   Ringfall and the Gauntlet keep it and give it back when you leave (even after a death). Vehicles wait parked at
   the door; touch one to drive on.
7. **Reclaimer Cache** (Ringfall's secret) has a heart, a shield and an invulnerability star.
8. **Experiment rooms**: kills can drop the invulnerability star; a train vault onto a crate no longer throws you off.
9. **Controller**: Select opens the map and keeps it open; the Y room action works from any controller slot.
10. **Co-op** (2 tabs): a team continue fully heals teammates in the Gauntlet; muting your own announcer no longer mutes friends.
11. **How to Play** lists the Tactical Roll perk; Tilt enemy shots make a sound.
12. **F10** (or, on a phone, pause menu → Save replay) saves a replay of your current solo run. Tell the agent what looked wrong.
13. **Co-op**: enemies no longer pour out of a door a guest is standing in; the host's HUD never flickers to a
    teammate's lives, bonuses or weapon.
14. **How to Play** no longer mentions "Pathing Mode" / "Linear Mode" (they don't exist).
15. **Experiment-room guides** (Powder Keg, Haunted Hotel, Paint the Town, Star Drift, High Noon) open cleanly.
16. **Everything else** (menus, every room, co-op, the room editor, Dev Mode) should look and play exactly as before;
    on a slow load, the first split second shows the show's title layout instead of the old title card.
