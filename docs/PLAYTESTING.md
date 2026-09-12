# Local playtesting

Run `npm run dev` and open `http://127.0.0.1:3000`. Use the title's five **TRY** shortcuts for a room test, or open **DEV MODE / PLAYTEST TOOLS** (F8) to configure a scenario. The tools are included in the standalone HTML and require no account or server credentials.

## Starting a test

Choose a room, entry door, lives, starting perk, weapons, and optional boss phase, then select **Start test**. The panel offers separate sections for player stats, weapons, enemies, room spawns, each specialized room, the House, and effects. Search filters settings and actions. Fields show whether a change takes effect live or at the next spawn, room, or test.

During ordinary solo play, **Enable on this run** checkpoints the real progress already earned, then disables further record saving for that run. A test displays **DEV TEST · RECORDS OFF**. Test winnings, discoveries, prizes, achievements, and high scores do not enter local career records or cloud leaderboards. Ending the test returns to the title; start a new ordinary run to record progress again. Test actions are unavailable while hosting, joining, or playing online co-op.

Geometry's title shortcut uses a separate practice flag and the normal A/B/C perk selection. Its only exit ends the room test, even if the previous campaign used Linear Mode. The other shortcuts use Dev Mode. Gauntlet tests still show the class selection unless the explicit skip option is enabled.

## Inspecting a scenario

F8 opens or closes the tools. During an active test, F9 switches between play and frame inspection. In inspection, `.` advances one frame; the dock also offers larger steps. Open the panel to spawn enemies or pickups, jump rooms, restore the loadout, change boss phases, stop spawns, or inspect effects and collision overlays.

Presets and tuning values save in `bmbp-dev-tools-v1`. Reloading never enables a test automatically. Export settings as JSON to reuse a scenario; imports accept only the versioned settings format, clamp known numeric fields, validate choices, and do not execute code. The maximum import size is 250 KB. Exporting a test report captures settings and a simulation summary for debugging.

## Verification

Use Node.js 24 and the repository's npm scripts:

```sh
npm test
```

This builds the exact standalone HTML, applies all migrations to isolated PGlite databases, and runs Playwright checks. The suite covers existing gameplay and records, expanded room objectives, boss phase boundaries, perks, protection, all linear exits, practice isolation, camera changes, and native WebRTC room synchronization. All five practice rooms also run through shipped-page checks in desktop Chromium, mobile Chromium, and WebKit.

Automated checks simulate Google's account chooser and signaling, and deliberately control combat state to exercise progression boundaries. Cross-network NAT/TURN connections, physical controllers, sustained worst-case combat performance, and real Google sign-in still need device or live-service checks.
