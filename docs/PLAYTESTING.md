# Local playtesting

Run `npm run dev` and open `http://127.0.0.1:3000`. Open one of the title's ten **Featured Theme Maps** guides and select **Start practice** for a room test, or open **Developer tools** (F8) to configure a scenario. The tools are included in the standalone HTML and require no account or server credentials.

The [five experimental broadcasts](THEME-EXPERIMENTS.md) add bomb chains, ghost capture, painted territory, momentum-based salvage, and moving train roofs. Each has a direct practice entry, a three-phase finale, and a rare Pathing secret. Linear Mode includes all 37 rooms.

## Starting a test

Choose a room, entry door, lives, starting perk, weapons, and optional boss phase, then select **Start test**. The panel offers separate sections for player stats, weapons, enemies, room spawns, each specialized room, the House, and effects. Search filters settings and actions. Fields show whether a change takes effect live or at the next spawn, room, or test.

The fifteen quick-launch shortcuts are grouped into **Rooms**, **Bosses + late waves**, and **Bonus room**. On phones, use **Tool section** to jump directly to any of the twelve sections; changing it clears the search. **Start test** stays available across sections. The footer shows **Enable on this run** during ordinary play, and resume, inspect, and end-test actions when a test is active.

During ordinary solo play, **Enable on this run** checkpoints the real progress already earned, then disables further record saving for that run. A test displays **DEV TEST · RECORDS OFF**. Test winnings, discoveries, prizes, achievements, and high scores do not enter local career records or cloud leaderboards. Ending the test returns to the title; start a new ordinary run to record progress again. Test actions are unavailable while hosting, joining, or playing online co-op.

Geometry practice uses a separate practice flag and the normal A–G perk selection. Its only exit ends the room test, even if the previous campaign used Linear Mode. The other practice entries use Dev Mode. Gauntlet tests still show the class selection unless the explicit skip option is enabled. Guides opened during a run return to the menu that opened them and cannot start a new practice session.

All seven perks are available under **Starting perk**. For Triple Threat, set **Starting weapon**, **Reserve / second linked special**, and **Third linked special** to distinct weapons. **Specialist starting level** selects level 1–3 for a test, including Ringfall guns. Refill restores all linked timers. The [perk rules](STARTING-PERKS.md) list each weapon's upgrades and Ringfall equivalents.

Use the pause menu's **Restart run** to restart the same practice room, or **Main menu** to leave. Both actions ask for confirmation while a run is active. Use **Settings** from the title or pause menu for sound, display, and touch controls.

## Inspecting a scenario

F8 opens or closes the tools. During an active test, F9 switches between play and frame inspection. In inspection, `.` advances one frame; the dock also offers larger steps. Open the panel to spawn enemies or pickups, jump rooms, restore the loadout, change boss phases, stop spawns, or inspect effects and collision overlays.

Presets and tuning values save in `bmbp-dev-tools-v1`. Reloading never enables a test automatically. Export settings as JSON to reuse a scenario; imports accept only the versioned settings format, clamp known numeric fields, validate choices, and do not execute code. The maximum import size is 250 KB. Exporting a test report captures settings and a simulation summary for debugging.

## Verification

Use Node.js 24 and the repository's npm scripts:

```sh
npm test
```

This builds the exact standalone HTML, applies all migrations to isolated PGlite databases, and runs Playwright checks. The suite covers existing gameplay and records, expanded room objectives, boss phase boundaries, perks, protection, all linear exits, practice isolation, camera changes, and native WebRTC room synchronization. Menu checks exercise keyboard/controller navigation, focus restoration, exit confirmations, short-screen controls, and guest settings during network updates. All ten practice rooms and saved display settings also run through shipped-page checks in desktop Chromium, mobile Chromium, and WebKit.

`tests/menu-layout.spec.mjs` runs in all three browser projects. It covers persistent records sections and save status, map inspection without travel, phone and short-landscape perk/class/results controls, stationary menu action targets and edge clicks, developer navigation, and HUD node/style preservation through pause menus. The three-player native WebRTC check also exercises the visible host/join controls, host-only route changes, readiness resets, and individual perk choices. Its 60-second total budget covers three page loads, the expanded lobby flow, combat, and reconnection; per-assertion limits remain unchanged. See the [menu UI review](MENU-UI-REVIEW-2026-09-12.md) for findings and visual evidence.

To run the same full suite with less resource contention, use `npm test -- --workers=1`. To focus on menu layouts after a build, run `npx playwright test tests/menu-layout.spec.mjs`; this selects the menu tests in all three projects. The records-navigation smoke flow allows 90 seconds on WebKit because the complete sequence exceeded 60 seconds on the Linux runner; assertion timeouts remain unchanged. The dated review records validation results and GitHub follow-up fixes.

The rendering loop reuses unchanged HUD text and markup, caches the active menu, and refreshes static arena layout only when the room or viewport changes. Camera tracking still updates every frame. Regression checks ensure the HUD updates when values or rooms change. Minigun tests cover the expanded edges in portrait/landscape and ALL/NEAR views. Feedback checks also cover Tilt assault totals, boss damage hints, full respawn protection in every combat theme, and separate lobby perks/abilities across three native WebRTC players.

The audit checks cover Ringfall's touch throw-and-swap and rapid swap timing, perk availability, thrown and reflected projectiles on guests, mixed snapshots for all 61 enemy types, invalid row lengths, UTF-8 traffic accounting, and byte-based cosmetic trimming. Enemy row changes require a new `COOP_BUILD` so incompatible peers cannot join.

`tests/difficulty-feedback.spec.mjs` checks House cadence and telegraphs, 100-HP Marine health and ordered collisions, explosive damage, persistent casualties, all 18 secret challenge boundaries, real encounter supply limits, and actual Vault collection. Revival checks cover pauses, automatic revivals, last-life protection, stale requests, keyboard/controller input, and a native WebRTC guest with its real animation loop through reconnection. Phone and short-landscape revival layouts and Ringfall health visuals also run in all three browser projects. [Secret-room unlocks](SECRET-ROOM-UNLOCKS.md) is the complete balancing reference; the thresholds are intentionally demanding and still need human playtesting to measure rarity.

`tests/starting-perks.spec.mjs` covers the four added perks with actual firing and damage checks for every standard and Ringfall weapon, separate gift benefits for teammates, suspended inventories, deaths and continues, and invalid nested inventories. Its four-player native WebRTC test carries D/E/F/G through pickups, team gifts, a room change, and reconnection. The full test job allows thirty minutes for browser installation and the expanded cross-browser suite; individual assertions retain their existing limits.

To repeat the snapshot measurements, run the dev server on port 3108 (`$env:PORT='3108'; npm run dev` in PowerShell), then run `node scripts/benchmark-coop.mjs` in another terminal. The script uses the browser test helpers and closes its own browser when finished. It prints actual UTF-8 packet sizes, decoded property counts, and the median of seven batches of 100 enemy decodes. These fixed four-player scenarios are useful for comparing codec changes; they do not measure live frame rate or every possible endgame state. See the [audit report](AUDIT-2026-09-12.md) for the baseline and workload details.

Automated checks simulate Google's account chooser and signaling, and deliberately control combat state to exercise progression boundaries. Cross-network NAT/TURN connections, physical controllers, sustained worst-case combat performance, and real Google sign-in still need device or live-service checks.
