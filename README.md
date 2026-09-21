# Big Money Big Prizes TV

A standalone arcade twin-stick shooter: **The Broadcast Circuit**. `bmbptv.html` is the source of truth and contains the game code, styles, canvas graphics, music, announcer recordings, and sound effects. Edit that file to change the game.

## Local development

Use Node.js 24 and npm:

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>. Refresh after editing the source. To use another port, set the `PORT` environment variable.

The **Host's Big Show** splash opens with **Press Start**, then **Start Show** launches the playtest circuit. Under it, the **contestant pass** carries Google sign-in and the current record. **Online co-op**, **Circuit map** and **Player records** share the row below the pass. The title's **Circuit Map** previews its fixed nine-level route. The cobalt, hot-pink and gold comic artwork features the host and prizes; [artwork sources and preparation](design/host-big-show/README.md) are retained with the project.

Solo and co-op contestants start on the host's matching show set, then run off-screen into the Money Pit. The nine normal circuit levels and their optional secrets start without instruction cards or tutorial pauses. Themed practice rooms and their linked secrets still pause for a short, three-step instruction card. Enter, gamepad A, or **Let's go** starts immediately; otherwise play begins after 4.5 seconds. Themed room-action reminders remain visible during play. These pauses stop challenge clocks and personal cooldowns.

All game assets and gameplay code are embedded in the HTML. Solo play works offline when opening the HTML directly; scores, settings, prize collections, achievements, and lifetime records save in the browser. No environment variables or API keys are required to build or play solo. The build uses esbuild to bundle the optional Supabase browser client; Playwright and PGlite are used for testing.

Online co-op supports up to four players using native browser WebRTC and the default PeerJS signaling service. It needs an internet connection and may need a TURN relay on restrictive networks. Optional custom signaling and relay settings are available under **Advanced connection settings** in the co-op menu; no private signaling or TURN server is included in this repository.

Guests predict their own movement immediately. The host acknowledges fixed movement steps, and guests replay only steps the host has not processed; lost input packets are resent automatically. Other contestants and enemies use a short interpolation buffer, and the near camera follows the same smoothed position as your contestant. Distance from the host can still delay authoritative actions and hits, but ordinary movement no longer repeatedly pulls backward toward old host updates. See [co-op movement and latency testing](docs/NETCODE.md).

## Playtest circuit and starting perks

Solo and co-op use one route through all nine normal levels:

**Money Pit → Motor Pool → Dead Air → Rotor Dome → Crossfire → The Furnace → Last Stand → The Vault → The House → Cash out.**

After clearing a level, its **north door** leads to the next level. Each has one optional secret, unlocked only by meeting its existing performance requirement. Enter an earned secret through the **west purple door**, then use its **south return door** to return to the cleared parent level and continue north. Secrets can be skipped and never replace a normal level. Themed rooms are available in practice and developer tests, outside the circuit. Multiple main branches will return after further playtesting and tuning; there is no route selector or automatic-secret tour.

Open **Circuit map** from the title or pause menu, or press Q during a run. **Inspect a room**, the numbered diagram, and **Next level** buttons select rules and secret clues without moving the player. The map shows all nine normal levels connected by eight arrows; green marks progress and purple diamonds identify optional secrets. While visiting a secret, the map highlights its parent level. On phones, the diagram appears first; selecting a level scrolls to its details, and the picker stays above the scrolling content.

For multiplayer, open **Online co-op** and enter a contestant name. Under **Host a game**, select **Create room**, then share the room code. Friends enter that code under **Join friends**. The connected lobby shows the fixed playtest circuit, the code, roster, and each player's perk together. Guests select **Ready** before the host starts.

Solo runs begin with a paused, ten-second perk choice. Choose one of eight cards or press A–H. Wipe Pocket is selected if time runs out. In the co-op ready screen, every player (including the host) chooses their own starting perk. Each seat shows its selection; changing a guest perk cancels that player's Ready status. Perks and cooldowns stay separate during the run and survive reconnection.

**All starting perks are disabled in the ten featured themed rooms and their linked secret rooms.** Only earned sponsor stat upgrades stay active. The rule covers actions, spare/linked guns, upgrades, unlimited duration/ammo and Double Deal. Room actions on T / Y remain available. The selected perk resumes in ordinary rooms.

| Perk | Pickup behavior in ordinary rooms | Space / perk button |
| --- | --- | --- |
| A · Wipe Pocket | Start with one stored wipe. An empty slot stores the next wipe; a full slot detonates the pickup. | Spend the stored wipe. |
| B · Two-Gun Act | Keep an equipped special and one reserve. Later pickups replace the equipped special. The reserve retains its duration until equipped. | Throw the equipped special and equip the reserve. |
| C · Pull | Wipes detonate on pickup. | Instantly collect nearby items, then recharge for ten seconds. |
| D · Forever Armed | Specials never expire. Pickups replace the equipped gun. | Always active. |
| E · Triple Threat | Fire up to three distinct specials together, each with half duration. Duplicates refresh; a fourth replaces the oldest. | Always active. |
| F · Specialist | A duplicate of the equipped special upgrades its effect and refreshes its timer, up to level 3. A different pickup starts at level 1. | Always active. |
| G · Double Deal | Your own sponsor gift gives twice its listed bonus. Teammates keep their own choices and benefits. | Always active. |
| H · Tactical Roll | Wipes detonate on pickup. | Roll in the movement direction, or toward your aim when stationary. Invulnerable for the entire 0.38-second roll; recharges in 3 seconds. |

Special weapons normally last seven seconds; the blaster has no time limit. After a combat room, every contestant receives three personal sponsor gifts and chooses one. Each option rolls a tier using that contestant's accumulated Luck. White, green, blue, orange and red text identifies tiers 1–5; at zero Luck their chances are 65%, 20%, 10%, 4% and 1%. After ten seconds, each contestant who has not chosen receives their own first option. One contestant's choice never consumes another's gifts or grants them a bonus. Walk through a door once the choices finish. An extra life is awarded at each **$250,000**.

Sponsor gifts improve Damage, Fire Rate, Weapon Duration, Movement Speed, Prizes, Weapon Specialization, Luck or Item Pull Range. Percentage bonuses add together, duration adds seconds, and Luck caps at 100. Expand **Bonuses** beneath your money and lives to see your accumulated totals; the pause screen also shows your loadout and personal benefits. Bonuses survive lives and continues and reset for a new run. See [all sponsor tiers and Luck chances](docs/SPONSOR-BONUSES.md).

Triple Threat starts at 3.5 seconds per special and keeps each gun's firing rate and timer separate. Specialist improves pellets, parallel shots, penetration, blast size, or flame reach depending on the weapon. Weapon inventories and upgrade levels reset on death; the selected perk and sponsor bonuses stay. See [starting-perk rules and upgrade levels](docs/STARTING-PERKS.md).

Tactical Roll uses **Space**, the **left trigger**, or the touch perk button in ordinary rooms. It respects walls, grants immunity for the complete 0.38-second roll, and recharges in three seconds. It cannot activate in themed rooms or while driving.

The ordinary weapon inventory is suspended during themed rooms and their secret wings. These rooms use a single normal special or their own weapon system: Ringfall retains two full magazines and fires the selected gun; Paint the Town uses ink weapons. On returning to an ordinary room, the saved inventory and starting perk resume. Death discards the saved weapons. Weapon Duration bonuses extend live and saved special weapons. Earned Double Deal stat bonuses remain permanent, but gifts collected in a themed room grant only their listed benefit and are never doubled later.

Gold-star pickups block all damage for six seconds, including while driving. Returning after a death, a team revival, or a continue grants the same full six seconds from the moment the player returns. Another star refreshes the duration. Boarding also gives the vehicle 1.5 seconds of entry protection. After that, its armor absorbs one hit; vehicles expire after 60 seconds. Pausing stops these timers.

Out-of-lives co-op players see their revival conditions and a 30-second countdown. The next room or next $250,000 team milestone revives them automatically. After 30 seconds of active play, Space, the perk trigger, or **Claim a spare life** transfers one life from a living teammate with at least two lives. The donor with the most lives is chosen and always keeps one; the host validates the request and prevents duplicate or stale claims. The normal respawn animation is followed by six seconds of protection.

Secrets require exceptional room completions, with counters, time limits and strict mistake limits. Challenges are checked once at completion, so an early achievement cannot survive a later failure. The nine circuit secrets and nine additional themed practice secrets are documented in [Secret-room unlocks](docs/SECRET-ROOM-UNLOCKS.md). No secret is included automatically.

## Themed practice rooms

These ten rooms are separate from the playtest circuit. Their mechanics and optional secrets remain available for solo practice and developer testing.

| Room | Objective and special action | Secret |
| --- | --- | --- |
| Powder Keg | Open three powder magazines with cross-shaped bomb chains, then demolish the three-phase Foreman. T / Y places a bomb; shooting triggers fuses early. | Eight-bomb chain and all magazines within 180 seconds, no hits, for the Fuse Box. |
| Haunted Hotel | Weaken spirits, tether and swing them, then hold them on traps to capture. Nine captures summon the Night Porter; capture him after all three phases. | Use every trap and swing one spirit through four enemies within 210 seconds, no hits, for Lost and Found. |
| Paint the Town | Cel-shaded ink battles using Splattershot, Splat Dualies, Slosher, Splat Charger, Splat Roller, Inkbrush and Splat Brella. Hold three inked presses for four seconds each, then ink beneath the Colour Director. T / Y performs a Squid Roll from teal ink. | Finish with 90% teal floor and all five murals within 180 seconds, no hits, for the Backlot. |
| Star Drift | Thrust and coast, break wreckage for salvage, and deliver twelve pieces. T / Y brakes and pulls nearby salvage. Defeat the shielded Collector. | Twenty salvage, four wreckage kills, at most three brakes and 180 seconds, no hits, for the Observatory. |
| High Noon | Vault between moving train roofs and recover three mail bags. T / Y vaults toward the aimed carriage. Shoot the Golden Engine's open boiler through three phases. | All bags, six bonds, six moving-car vaults and 150 seconds, no hits, for the Private Mail Car. |
| Wars of Geometry | Survive a 75-second neon encounter, then clear the remaining enemies. Flank red shields, hit snake heads, and trigger black-hole chain reactions. | — |
| Robotron / Last Human | Clear five robot waves. Rescue humans during combat and six-second safe windows; rescues power an EMP. Hulks cannot be killed. | Rescue all 37 without loss, conversion, hits or EMP for the Human Sanctuary. |
| The Gauntlet | Choose Warrior, Valkyrie, Wizard, or Elf while combat pauses for up to ten seconds. Destroy four generators, use two keys at the gold gate, and defeat the three-phase Hollow King. Potions harm Death; food restores vitality and can be shot. | All four chests and the King within 150 seconds, no hits, potions or destroyed food, for the Relic Vault. |
| TILT | Clear three 192-enemy assaults and all nine targets. Multiball leads to the three-phase Tilt Engine; steel balls damage its open core. Catch and launch balls with the magnet. | Three bumper circuits on one ball, no drains or overheats, at most three hits, for the Coin Return. |
| Halo / Ringfall | Capture three relays, defeat the bonded Hunters and three-phase Zealot, then hold the extraction pad. Carry two weapons, use cover, break shields, and throw grenades. | Extract within 180 seconds with all three recruits rallied at 80/100 health or better, at most three player hits, for the Reclaimer Cache. |

Every secret also requires no lives lost, wipes detonated or continues in its parent room. Ringfall Marines have 100 health, lose one point per impact, stop player and hostile bullets, and remain dead after falling. Marine fire does not harm other Marines; players still cannot damage each other. Their health and casualty labels stay visible in the arena.

The title's **Featured Maps** button opens ten room guides. Select **Start practice** in a guide to launch a solo room test whose scores and career records are not saved. Ringfall also offers starting weapon choices. Practice starts without a starting-perk choice; Gauntlet still offers its room-specific class choice. [Playtesting notes](docs/PLAYTESTING.md) explain tuning, presets, and stepping the simulation.

The [five experimental broadcasts](docs/THEME-EXPERIMENTS.md) have full controls, objectives, secrets, and playtest notes. The circuit contains nine normal levels and nine optional secrets; the ten themed rooms and their nine secrets are outside that route.

New runs begin in a [pixel contestant stage](design/contestant-stage/README.md) with four numbered booths. The ordinary player sprites wait in their booths, run down to a shared aisle, then exit through the right-hand door into the Money Pit. The room uses the splash and menu's cobalt, pink and gold palette. The 4.6-second entrance pauses combat and works for solo and online parties of up to four.

Paint the Town uses smooth outlined contestants, curved pools of ink, ink droplets, roller and brush flicks, Charger lines, and Brella shields. Hold fire to charge the Charger, then release to shoot. Ordinary guns are suspended on entry and return in the next ordinary room with their remaining timers; death discards them. Starting perks are disabled; earned sponsor stats remain active. See the [instruction-card and ink-room review](design/arcade-evolution/README.md).

Minigun rays reach the current arena boundary in every direction, including the expanded edges. Zooming or turning the camera keeps the same world range; dungeon walls still block shots.

The mouse aiming reticle also follows the current arena bounds.

Themed boss fights show a short hint beside the health bar. Tilt calls out when to catch a steel ball and when the core is open to launch it; the other themed bosses show shield or phase advice. Tilt has 576 assault enemies in total (20% fewer), plus 29 reinforcements per boss phase.

The House halves its projectile intervals and warning lengths in phase 2, and halves them again in phase 3. Phase breaks, projectile speeds and reinforcement timing retain their existing settings.

All rooms share the same world dimensions on every device. **ALL** shows the full arena and turns it to fit a portrait screen; **NEAR** follows the player. Press Z or use the view button to switch. The turn takes one second, respects reduced-motion preferences, and keeps movement aligned with the screen. Portrait and landscape choices save separately; changing the view never moves the shared world.

## Room editor

Open **Room editor** from the title or pause menu to create ordinary combat rooms, or inspect and edit the game's 14 existing ordinary combat-room setups. In **Layout**, arrange enemies before room entry with drag-and-drop, exact positions, facing, and line/grid/ring formations. Add adaptive arrivals or timed waves, or choose **Starting enemies only**. Undo/redo, enemy duplication and wave duplication/reordering speed up editing. Set entry doors, group sizes, warnings, arrival duration, enemy caps, weapon supplies and floor attacks.

**Play room** runs the draft; **Watch spawns** uses an invulnerable player. **Inspect start** begins paused so you can check the arrangement before enemies move. Return to editing during a test, inspect recent spawn times, or pause and advance one frame or one second at a time. Save rooms on this device and import/export `.room.json` files for sharing and game updates; older files remain supported. Local edits and test scores do not affect normal circuit runs or career records. See the [room editor guide](docs/ROOM-EDITOR.md) for the controls, timing rules and publishing workflow.

## Build and preview

```sh
npm run build
npm run preview
```

The build copies `bmbptv.html` without changing its contents to `dist/index.html` and `dist/bmbptv.html`. Both `/` and `/bmbptv.html` serve the game. It also copies `privacy.html` and writes `cloud-client.js` and `cloud-config.json` for optional online records. The browser only loads the Supabase client when configured. Generated files are ignored by Git; edit the original HTML, then rebuild.

Dev and test servers keep their cloud assets in memory. Starting an offline test server does not replace the configured production files in `dist/`; preview continues to use the last build's configuration.

## The contestant pass

The main menu carries a **contestant pass** directly under **Start show**. It names the contestant, states where the record is kept, and shows four standing numbers: best show, takedowns, levels cleared, and achievements earned.

Below those numbers the pass shows one of two things. A contestant who is signed out on a connected copy gets **Continue with Google**, the full width of the menu column. Everyone else gets the **spotlight**: one rotating line of host patter about the record, with a progress meter when it names an objective. The spotlight prefers the achievement nearest completion, then a missing prize, an unbeaten House, or a standing number worth being proud of; each visit to the main menu moves to the next of the three strongest lines.

## Prizes and player records

Open **Player records** from the title, pause, or result screen. The persistent section buttons open **Stats**, **Prize shelf**, **Achievements**, **Leaderboard**, and **Account**. Save status stays visible while scrolling or changing sections.

Stats group the 18 lifetime metrics into show history, combat, winnings/prizes, and circuit progress. Records include a prize shelf, 12 achievements, lifetime survival time, longest life, deaths, personal enemy kills, shots, toasters and other pickups, prize value, winnings, vehicles boarded, screen wipes, sponsor gifts, continues, room discoveries, and separate solo/co-op bests.

Circuit progress counts the current nine normal levels and nine circuit secrets. Older themed-room discoveries stay saved, but do not increase those playtest circuit totals.

The merchandise pool includes a toaster, color TV, DVD player, smart phone, dishwasher, fridge, hot tub, lawn mower, couch, steak knives, and a rare car. Mystery prizes are still in prize rooms. All merchandise shares one 16 × 16 pixel cell, drawn at 32 × 32 in the arena. Cars make up 1% of merchandise drops. The Vault has 230 separate pickups and five mystery gifts; specialized rooms also provide their own supplies and rewards.

Records count actual play, not the title demo or time in menus. Death animations do not add alive time. Co-op kills, shots, deaths, and pickups belong to their actual player (including projectiles and delayed fire kills). Winnings, kill chains, room discoveries, and victories are shared. Boarding is tracked separately from killing an enemy. Continues keep the same show. A new show resets sponsor boosts but keeps lifetime records. This is a career record, not a cross-device mid-combat resume slot.

## Google sign-in and shared leaderboards

Sign in from the **contestant pass** on the main menu, or open **Player records → Account** to sign in or out, edit the public arcade name, choose whether to appear on the leaderboard, or retry a cloud save. The **Leaderboard** section shows the public solo and co-op boards. Both sign-in buttons run the same redirect; the pass hides its button on a copy with no cloud configuration and says the record is kept in this browser instead.

The Supabase project is provisioned, the migration is applied, and Google Auth is enabled for external users in production. Real Google sign-in and record recovery have been verified on the live game. The [Supabase setup guide](supabase/README.md) records the deployed configuration. For a fresh local checkout, copy `.env.example` to `.env.local` and supply the project's public URL and publishable key. The dev server and build read `.env.local`; Vercel builds can use the same named environment variables. Only the two explicitly public values go into the browser configuration; service-role/secret keys are rejected.

Sign-in carries guest records into that Google account once. Subsequent accounts have separate records. Saves happen every five seconds, on exit/visibility changes, and at run boundaries. Cloud sync runs on sign-in, every 30 seconds, on reconnection, and when opening the record. Offline progress merges with the cloud when connectivity returns. A run stays attached to the account that started it; signing out changes the owner of new runs. Google sign-in navigates back to the title screen, preserving the current run's career stats.

Players choose a public arcade name and opt into the leaderboard. Google names, emails, account IDs, and private lifetime records are not exposed by the public leaderboard. Scores come from the browser and are suitable for a casual arcade board, not a tamper-proof competition.

The **solo** board ranks contestants: one best score each, continues allowed.

The **co-op** board ranks team shows. A team show is one result, so it gets one row naming the contestants who played it, and a team keeps only its best show. Each contestant enters only their own membership in a run, so a row can never carry a name that did not play it. A teammate who keeps their scores private is counted in the team size and shown as "+1 MORE" rather than named; when they add their name later, every show they played names them. A contestant who leaves part way through keeps the score as it stood when they left and does not enter that show. **Add my name to the board** on the leaderboard itself opts a signed-in contestant in without hunting through Account.

Team shows also stay on each contestant's own record as their best co-op team show, whether or not they ever join the leaderboard.

## Tests

Install the test browsers once, then run the suite:

```sh
npm ci
npm run test:install
npm test
```

`npm test` builds the production files, runs the database/security checks, and starts a local test server on port 3108 when needed. It checks gameplay, co-op, player records, and the cloud client in Chromium, plus the shipped page, all ten practice rooms, and responsive menu layouts in desktop Chromium, mobile Chromium, and WebKit. Expansion checks cover perk selection and abilities, protection, all nine circuit levels and their optional secret return trips, room objectives and boss phases, practice-record isolation, and camera/world separation. `npm run test:records-db` runs the SQL checks separately. `npm run test:game` builds and runs the Chromium checks; `npm run test:ui` builds and opens Playwright's test interface. Screenshots and failure traces are saved under the ignored `test-results/` directory.

The suite uses two workers by default. On a busy machine, `npm test -- --workers=1` runs the same checks serially without changing timeouts or assertions.

Gameplay tests inject a private test hook into intercepted browser responses to control simulation time and construct edge cases. The source and production HTML do not expose that API. The co-op suite includes real native WebRTC between two, three, and four browser pages using mocked signaling, plus deterministic signaling, reconnect, cancellation, and relay failure cases. Perk checks cover all eight choices, independent timers and cadences, every Specialist weapon level, personal team-gift benefits, Ringfall ammunition, room changes, and continues. These tests require no public signaling service or credentials; cross-network NAT/TURN connectivity and physical controllers still need device testing.

Co-op snapshots pack common enemy fields plus fields for each enemy's room. Guests retain thrown-weapon identity and reflected-shot visuals. Packet limits and traffic counters use UTF-8 bytes; cosmetic effects are trimmed first when a snapshot grows large. All players must use the same game build because the row format is versioned. The [September 12 audit](docs/AUDIT-2026-09-12.md) records the fixes, regression coverage, and measured snapshot improvements. The [September 14 audit](docs/AUDIT-2026-09-14.md) records the follow-up bug fixes, dead-code removal, and hot-path optimizations.

Cloud tests run the actual bundled Supabase client against every SQL migration, in filename order, in PGlite. HTTP transport and Google's account chooser are simulated, including PKCE callback exchange, sign-out, second-device restoration, offline saves, and lost acknowledgements. Database tests verify ownership, row security, input validation, expanded room discoveries, retry merging, and public leaderboard fields. These tests do not substitute for completing a real Google sign-in against the configured project.

GitHub Actions runs the full suite on pushes and pull requests, with individual test progress and failure annotations. Menu tests cover focus return and trapping, keyboard and controller navigation, confirmation actions, settings persistence, short screens, and guest menus during native WebRTC updates. HUD checks verify that unchanged refreshes preserve text nodes while score, time, and room changes still update. For Linux development, install browser system dependencies with `npx playwright install --with-deps chromium webkit`.

Contestant pass checks cover the standing numbers, spotlight selection and its rotation, the progress meter, the Google redirect through the real bundled client, the signed-in and arcade-name paths, a copy with no cloud configuration, single-line menu labels at three desktop sizes, and a full record keeping the pass and the menu links on the first screen of a 390 by 844 phone.

Team record checks play a real two-browser co-op show between two separate Google accounts, each with its own browser storage, over native WebRTC and the bundled Supabase client. They verify that both contestants keep the team score and neither keeps it as a solo score, that shots stay with the seat that fired them, that the board shows one row naming both, that a private teammate is counted but never named until they opt in, that a contestant who leaves mid-show keeps only what they played for, and that player records ride a tenth of the co-op packets without a seat ever losing one.

The [menu UI review](docs/MENU-UI-REVIEW-2026-09-12.md) records the rebuilt layouts, local validation, and fixes from GitHub test results. Responsive regressions also cover persistent records navigation, map inspection without travel, phone and short-landscape class/results screens, stationary menu action targets and edge clicks, developer sections, and preservation of the in-game HUD through menu round trips.

## Controls

- Move: WASD or the left gamepad stick
- Aim and fire: arrow keys, IJKL, the right gamepad stick, or aim with the mouse and hold left click
- Starting perk: Space or left trigger, in ordinary rooms
- Room action: T (bomb, tether, Squid Roll, brake, vault, potion, EMP, magnet, or grenade); gamepad Y in Gauntlet, Robotron, TILT, and the five experimental rooms
- Pause and settings: Escape or P
- Circuit map: Q
- Leave a vehicle: E
- View: Z or the ALL / NEAR button
- Mute: M
- Fullscreen: F (outside Ringfall)
- Touch: drag on the left to move and auto-fire; drag on the right to aim and fire

On touch screens, available perk and room-action buttons stay at the bottom. Themed rooms hide the starting-perk button. In Ringfall, tap the weapon name to swap, hold it to change grenade type, tap the grenade button to throw, or hold it for melee. Keyboard shortcuts are X to swap, R to reload, G to change grenade type, F to strike, and E to take a nearby weapon; walking over a field weapon also collects it, and empty guns reload automatically.

**Settings** is available from the title and pause menu, with Audio, Display, and Controls tabs. Changes save immediately. The pause menu also links to the current room guide, map, player records, and **How to Play**. Restarting or leaving an active run asks for confirmation; canceling returns to the paused run. Earned career records are kept when leaving an ordinary run.

In menus, use Tab or the arrow keys to navigate, Enter to activate, and Escape to go back. A controller's D-pad or left stick moves focus; left/right switches tabs and adjusts sliders or selection fields, A activates controls, and B goes back. F8 opens Dev Mode from the title, play, pause, or result screen; F9 toggles frame inspection during a local test.

Dev Mode's **Play all 37 maps** tours every normal, themed and secret room, automatically advancing after each clear and gift sequence. **Diagnostics** lets you select player and weapon stats, ability cooldowns, boosts, room progress, performance and inputs; choose a panel corner/text size and assign its toggle key. Backtick (`) and the on-screen Stats button toggle the overlay by default. Test reports include the diagnostics and tour state. These local tools do not save career scores or change the nine-level campaign. See [Local playtesting](docs/PLAYTESTING.md).

**Dev Mode → Diagnostics → Floating damage numbers** toggles hit feedback during Dev tests. Enabled by default, gold numbers show actual health damage and cyan numbers show Ringfall shield damage. The setting saves locally and works independently of the stats overlay; ordinary and online play do not show damage numbers.

## GitHub and Vercel

Private repository: <https://github.com/michaelcrosato/bmbptv>

Live game: <https://bmbptv.vercel.app>

Vercel project: <https://vercel.com/michaelcrosato-1122s-projects/bmbptv>

Vercel is connected to the GitHub repository with `main` as the production branch. Pushing to `main` deploys the game automatically. It uses the settings in `vercel.json`: the **Other** framework preset, `npm ci` to install, `npm run build` to build, and `dist` as the output directory.

Only the generated game files are deployed. Local dependencies, `.vercel` settings, and environment files are ignored by Git.
