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
  program identical. Every file is now clean in strict mode, and `npm test` keeps it that way.
- **2026-09-23 — No "unused export" cleanup (the plan's knip check).** Nothing in the game is dead (every declaration
  is used); about 300 names are exported but only used in their own file. They stay exported because the test hook
  reaches game functions by name.
- **2026-09-23 — Shared code no longer calls into any themed room directly** (94 -> 0; a unit test keeps it at 0). Every
  room is reached through its plugin hooks, including start-up, practice runs, floors, the dev panel, the controller
  and co-op. At your call ("no human would see it"), start-up now runs through the room list: the rooms' offscreen
  canvases are prepared together, and in the Dev Mode diagnostics readout the Tilt rows now come before the Robotron
  rows. Everything else, including all 368 menu and HUD screens, is identical.
- **2026-09-23 — The plan's "scheduled cleanup agent" is not set up.** It would run on your machine on a timer
  without you asking. The folder guides, ratchets and type budgets keep the code tidy for whoever works on it next;
  say if you want a periodic cleanup run anyway.
- **2026-09-23 — The refactored game is now the GitHub repository and the live game** (owner's call: keep the old
  history, but the repository is the refactored version). GitHub's old `main`, the single-file game (tag `old-main`),
  became the start of this history through a join commit; the files are exactly the refactored game's, and nothing was
  deleted on GitHub (its other branches stay). `main` publishes to https://bmbptv.vercel.app, so what the live game
  needed and this local copy had left out came back first: the build turns Vercel's public Supabase values into the
  online records and Google sign-in settings, plus the privacy page, the records database migrations and their tests
  (with a new one: the database accepts every record the game saves), the Vercel settings (old `/bmbptv.html` links
  still open the game), and GitHub's automatic test run (now the same `npm test` as every checkpoint). On the hosted
  game, which has no dev server to save into, the phone's Save replay button (and F10) downloads the replay file.
  To reverse a publish: restore the previous deployment in Vercel's dashboard, or revert the commits and push.
- **2026-09-23 — Each themed room owns its tuning numbers** (`src/rooms/<room>/tuning.js`), as the plan asks; the
  shared numbers stay in `src/sim/tuning.js`. The dev panel and every value are unchanged.
- **2026-09-23 — The simulation keeps calling sound and screen functions directly (in order) instead of queueing
  "events"** as the plan suggested: a queue would shift sounds and host lines within a frame. What the plan's check
  measures is enforced: `src/sim/` never touches the page itself (a unit test).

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
- **Themed rooms explain themselves arcade style (owner's call, 2026-09-23).** The rules card and the yellow prompt
  box are gone everywhere. A themed room opens with a short "3, 2, 1" countdown (the room waits, like the run's first
  room) with the room's name; then its hints flash on screen one at a time, 5 seconds each, over the first 30 seconds,
  without pausing: the room's action first (during the countdown), then its three steps. Standard rooms have no hints.
  This replaces the S04-4 Ringfall stage prompt, the Tilt/Robotron prompt-box hints and the room notices; screen
  readers still hear each hint and notice. The boss tip box stays.
- **Themed rooms and your gun (owner's call, 2026-09-23, replacing S11-m).** A gun comes along wherever normal guns
  exist: Tilt, Robotron, Wars of Geometry and the five experiment rooms (in Paint it becomes its ink version). Ringfall
  and the Gauntlet have their own weapons, so they put your gun away at the door and give it back when you leave, even
  if you lost a life inside (before, every themed room put the gun away, and a death inside lost it).
- **Hints speak the player's controls (S04-7):** touch players see "ROOM ACTION" / "Tap your gun to swap" instead
  of T/X/R; keyboard+pad players see both keys ("T / LB: grenade. X / Y: swap. R / X: reload.").

- **Robotron shows the wave 1 hint (decision sheet 1, "yes")** instead of overwriting it with "LAST HUMAN / Save the
  humans."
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
- **After a themed room's countdown the room starts at once (S04-missed)**, skipping the experiment rooms' and
  Ringfall's own "get ready" timers, as the rules card did: the countdown already gave the player time.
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
  themed rooms are not shown: the countdown shows the room name instead. The pixel font gained ';' and '·' for the clues.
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
- **Controller: holding the room-action button (Y) while walking into a new room no longer skips that room's rules
  card.** Whether it did depended on the room you came from (the card read the experiment rooms' own "held" flag).
  Now Y must be pressed again, like A. Found while moving the controller code into the room plugins.
- **Vehicles wait at a themed room's door (owner's call, 2026-09-23).** No themed room has vehicles, so walking into
  one leaves your vehicle parked in the room you came from, with its armour and remaining time kept (the timer stops).
  Touch it when you come back to drive on. Before, some themed rooms let you drive in, and a vehicle left anywhere could
  not be boarded again (its timer ran out).

## New features

- **F10 flight recorder.** Always on in solo play; costs ~0.3 ms per second. Keeps the current run from its start
  (about 27 minutes before it stops growing at 5 MB). F10 saves it through the dev server; co-op runs are not recorded.
  On phones and tablets (touch controls) the pause menu has a Save replay button instead (owner's call, 2026-09-23).

## UI and CSS (S2-P11)

- **Nothing on screen changes.** Every step was checked on 368 screens (92 menu, dialog, room-HUD, rule-card, guide
  and end states at desktop, phone, landscape-phone and tablet sizes): every computed style value of every element, a
  pixel screenshot of each screen, the whole page structure, and which style rule wins at every screen size and in every
  hover/focus state. No visual change was planned, so none was listed beforehand.
- **One tiny exception, before the game finishes loading:** the title screen is now written out in the page, so on a
  slow load the first split second shows the show's title layout (its artwork is drawn a moment later) instead of the
  old pre-2026 title card. Once the game has loaded nothing differs.
- **Styling layers instead of "force" markers.** The styling is ordered in four layers: base (the page and the original
  overlays), rooms (themed rooms and the arcade HUD), menus (menus, the title show, the room editor) and overrides.
  A later layer always wins, so nothing needs `!important` any more (422 → 0; a test keeps it at 0). The body classes
  `menu-ui`, `host-show` and `arcade-ui` stay on the page but no style depends on them.
- **Kept although never shown: the old page frame** around the game (station bar, masthead, desktop score strip, host
  caption bar, toolbar, key strip, footer). It is always hidden, but the replay tests pause the game through its hidden
  Pause button and a themed room still colours its weapon label. Removing it means changing those tests on purpose
  (a "behavior" commit) and a line in the room code; say if you want it gone.
- **Overlays hide with the standard `hidden` attribute, like every other element** (they used a `hidden` class).
  Done after the room move; checked identical on all 368 screens (computed styles and pixels).
- **No native `<dialog>` elements.** Only their modal mode brings anything (top layer, blocked background, built-in
  Escape), and it would change focus handling, Escape handling and where overlays sit on screen; the game's own dialog
  rules (focus stays inside, Escape goes back, tested for every dialog) already do this job.
- **Menus are written out in `index.html`.** The settings, confirm, featured-maps, guide, title, pause, help, map,
  records, co-op, perk and results screens and the room editor frame are markup (or `<template>`s filled from data);
  the code no longer rebuilds them at startup. Still built by code: the developer panel (generated from the tuning list;
  writing it out would pass the page's 50 KB limit), the themed rooms' own guides and buttons (moving with the rooms),
  and the room editor's panels (redrawn as you edit). A test counts element ids that exist only in code (208 → 107)
  and may only go down.
- **Bug fix: opening an experiment-room guide** (Powder Keg, Haunted Hotel, Paint the Town, Star Drift, High Noon) no
  longer logs an "Unknown game mode" error.
- **Test fix:** replay tests waited for the game in a way that could hang for 10 minutes on a busy computer (one co-op
  test did); they now check every 25 ms from outside the page.
