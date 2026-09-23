# Decisions log

Product and process calls made while the owner was away (refactor run starting 2026-09-22). One entry per decision:
what was decided, the recommended/default answer it follows, and how to reverse it. Review at leisure; each is a normal
checkpoint, so any of them can be undone with `npm run rollback -- <sha>` or by asking for the opposite.

## Process

- **2026-09-22 — Skipped the overhead-only safety process from the plan** (owner's instruction). Not installed:
  PreToolUse/PostToolUse guard hooks, protected-file lists, permission-rule changes in `.claude/settings.json`,
  the per-checkpoint LLM judge, the unattended driver, and cross-model (GPT-6 Astra) review. Kept everything that
  protects the game: golden replays, determinism checks, override checks and the test suite.
- **2026-09-22 — Test server port is 47317** (override with `BMBP_TEST_PORT`). `npm run dev` still uses 3000 for the owner.
- **2026-09-22 — "roll back" after a failed turn now only throws away the failed attempt** instead of also dropping
  the last good checkpoint. `npm run discard` does the same explicitly.
- **2026-09-23 — Strict type checking uses JSDoc types in the `.js` files instead of renaming everything to `.ts`**
  (the plan said `.ts`). TypeScript checks both the same way in strict mode; keeping `.js` means the browser, the
  build and every existing tool read the files unchanged, and `npm run same-code` can prove a typing change left the
  program identical. Files not yet clean have an error budget that only goes down (`.agent/type-debt.json`).
- **2026-09-23 — No "unused export" cleanup (the plan's knip check).** Nothing in the game is dead (every declaration
  is used); about 300 names are exported but only used in their own file. They stay exported because the test hook
  reaches game functions by name.
- **2026-09-23 — Some shared code still calls room functions directly** (room setup at boot, practice starts, a few
  HUD reads; 94 -> 64 imports after moving room entry, new runs, guest actions, shots, pickups and hurt onto plugin
  hooks; a budget that may only go down). Turning the setups into one plugin hook would change the
  order the game starts up in, for no gain the player could notice.

## Bug fixes (P7)

- **Robotron edges are no longer safe from tank shells (S10-5)** — recommended "yes" on decision sheet 1 (it makes waves 4–5 slightly harder).
  Shells now bounce off the visible walls instead of an invisible line ~55 px inside them. Reverse: restore the old
  literals in `rShotStep` (src/rooms/robotron/).
- **The screen wipe no longer sets off Wars of Geometry black-hole chain blasts (S03-6).** The code clearly meant
  wipe damage to be exempt (it tested for a 'wipe' kind that was never sent). Side effect, dev/co-op only: a wipe now
  gets through the X-room Foreman's and closed Engine's armour, which in co-op can one-shot those bosses (co-op wipes
  deal hp+1). Accepted: the wipe is a rare pickup and those rooms are practice-only.
- **Non-geometry enemies are drawn in Wars of Geometry (S02-m)**, dev spawns only. They use their normal pixel art
  without the pixel flame overlay (the neon room draws flame shots in its own style).
- **Pixel font gains '×' and '&' (S01-15):** the Long Pull pop-up reads "PULL! ×3" and the Lost & Found floor sign shows
  the ampersand. Glyph shapes are my design.
- **Ringfall's hint line follows the mission stage (S04-4)** — recommended "yes" on decision sheet 1. Wording: "FLANK THE
  HUNTERS", "PLASMA BREAKS HIS SHIELD", "HOLD THE LANDING PAD" (matching the stage notices the room already shows).
- **Not changed: dying in Ringfall (or any themed room) still costs the weapon you walked in with (S11-m).** The audit
  called this a Halo bug, but every themed room does it on purpose ("dying costs your special weapon"). Say so if you
  want themed rooms to keep your loadout on death; that would make them easier.
- **Rule cards speak the player's controls (S04-7):** touch players see "ROOM ACTION" / "Tap your gun to swap" instead
  of T/X/R; keyboard+pad players see both keys ("T / LB: grenade. X / Y: swap. R / X: reload.").
- **Tilt and Robotron hints are drawn (decision sheet 1, "yes"):** they appear for a few seconds in the yellow prompt
  box above the controls, then the normal prompt returns. Ringfall's notices are not added yet (some last 99 s).
- **Robotron shows the wave 1 hint (decision sheet 1, "yes")** instead of overwriting it with "LAST HUMAN / Save the
  humans." The big WAVE 1 banner itself stays hidden behind the rules card, as in every themed room.
- **How to Play lists Tactical Roll (decision sheet 1, "yes").**
- **A crash message is readable:** the pause card says "Restart the show to try again." (it was written to a hidden
  line), and later pauses no longer keep saying "BROADCAST INTERRUPTED".
- **The Paint room's secret can be earned (S05-1).** Mural 5 (bottom centre) sat on the last grid row, so its check
  looked at a floor cell that doesn't exist. Cells off the edge now count as painted.
- **The Colour Director's armor works (S05-2)** — the approved "difficulty" card. Hits do 6% damage while it stands on
  enemy (magenta) ink. It no longer leaves a moving magenta blob under itself, and every ink weapon's splash lands after
  the hit is judged. In a bot measurement the fight took ~11% longer.
- **Experiment-room kills can drop the invulnerability star (S03-x)**, 1.5% per kill like every other room (the X rooms
  skipped the shared kill code). Slightly easier.
- **Train vaults that land on a crate nudge you beside it (S05-14)** instead of throwing you off the roof.
- **Not changed: dismissing a room's rules card starts the room at once (S04-missed).** The audit flagged that it skips
  the X/Ringfall "ready" countdown, but that's deliberate: the card already paused the game.
- **Player shots are capped at 600 (S08-y)** — the approved "4-player co-op" card. Only reachable in extreme bullet
  storms; the oldest shots vanish first, as the ink and Ringfall guns already did.
- **Co-op teammates get the full room reset on a team continue (S09-4):** full Gauntlet health and a safe spot, and the
  experiment rooms' start point (like the host and like solo). Slightly easier for teammates.
- **Frozen guests are told why (S08-2):** "The host is sending game updates this game cannot use (N so far)" instead
  of a generic wait message, and the host gets "TOO MUCH ON SCREEN / FRIENDS ARE NOT GETTING UPDATES".
- **Dev panel settings are saved as changes only (S12-1).** Old saves stored every value, which froze yesterday's
  defaults in the tester's browser. On first load, values saved in the old format are reset once (named presets kept).
- **Tilt enemies' shots make a short blip (S01-4)** — the sound was named but never existed. Sound design is mine.
- **The Reclaimer Cache (Ringfall's secret) now contains the heart, invulnerability and shield its description
  promises (S06-9)**, like its sibling the Sanctuary. Slightly easier after a hard secret. The alternative was to
  delete the word "supplies" from its text; say so if you prefer that.
- **Each timed secret prize room has its own Dev Mode timer (S06-9)**; normal play is unchanged (all 12 s).
- **Room banners show their subtitle and full length (decision sheet 1, "yes").** About 24 banners had a second line
  (e.g. each room's secret requirement, "THREE PHASES / GRAND PRIZE $50,000") that was never drawn, and every banner
  was cut to 2.2 s. They now last as written (2.5–3.8 s) with the subtitle wrapped underneath. Banners at the start of
  themed rooms stay hidden behind the rules card, as before. The pixel font gained ';' and '·' for the clues.
- **How to Play no longer mentions "Pathing Mode" and "Linear Mode".** Neither exists: there is one route through
  the nine normal rooms, with optional secret rooms. The line now says that. The hidden "Neon Room" entry (which
  described a Crossfire east exit to Wars of Geometry that no longer exists; that room is reached from the room
  test) was never shown in the rebuilt menu, so it was deleted rather than rewritten.
- **Co-op: enemies no longer pour out of a door a guest is standing in (S04-5).** The door-camping rule (spawn from
  another door when a player is within ~90 px of the chosen one) only ever looked at the host. It now looks at every
  living player, and the replacement door must be clear of all of them. Solo play is unchanged.
- **Co-op: the host's HUD no longer flickers to a teammate's lives, money bonuses or weapon.** The old player swap
  meant any HUD refresh triggered while the game acted for a teammate (a hit, a pickup, a gift) drew that teammate's
  numbers until the next refresh. The HUD now always shows your own player. Found by the S2-P8b refactor.

## New features

- **F10 flight recorder.** Always on in solo play; costs ~0.3 ms per second. Keeps the current run from its start
  (about 27 minutes before it stops growing at 5 MB). F10 saves it through the dev server; co-op runs are not recorded.
  A pause-menu button was not added (F10 is enough for desktop play; say if you want one for phones).
