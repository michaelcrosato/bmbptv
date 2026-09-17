# Room editor

Open **Room editor** from the title or pause menu. It is also available in **Developer tools → Rooms + spawns**. The editor covers the seven ordinary combat levels and their seven combat secrets, with ten ordinary enemy types: grunts, runners, gunners, mines, zombies, zombie hunters, zombie brutes, jeeps, tanks, and helicopters.

## Create or edit a room

1. Select a game room to inspect its current setup, or choose **New room**.
2. In **Room**, set its name, arena appearance, accent color, player entry, weapon pickups, and optional floor attacks. All rooms use the game's standard four-door arena.
3. In **Layout**, place enemies that should already be in the room when the player enters. Use formations or position individual enemies.
4. In **Spawning**, choose adaptive pressure, timed waves, or **Starting enemies only**. Starting layouts work with all three modes.
5. Use **Play room** to play the draft, **Watch spawns** to observe with an invulnerable player, or **Inspect start** in Layout to begin paused at time zero. Saving first is optional.
6. Select **Edit room** during the test to pause and return to the draft. Closing the editor resumes the current test. **Play room** or **Watch spawns** starts a fresh test with the edited draft.

The test bar shows actual simulation time, active enemies, the total spawned, and any queued enemies. The editor's **Last test** panel lists the latest 80 actual arrivals, including time, enemy and door or starting position. Pause the game to **Advance 1 frame**, **Advance 1 second**, or **End test + edit**. A frame advances 1/60 second. The normal room-clear, gift and north-exit sequence finishes a test. Results include **Back to room editor**.

Opening the editor from an ordinary paused run lets you inspect, edit and save without changing the run. Starting a room test ends that run after the usual confirmation. Tests do not save winnings, high scores, achievements or career records. Room editing and custom tests are local solo tools; the launch controls are unavailable during online co-op.

The first weapon pickup appears on entry. Combat supplies begin after 2.5 seconds, then follow the supply interval. Floor attacks begin after four seconds, then follow the floor attack interval. Either recurring system can be disabled in **Room**.

## Starting enemy layouts

Choose an enemy and a formation: **Single enemy**, **Horizontal line**, **Vertical line**, **Grid**, or **Ring**. Click or tap empty space on the arena to place it, or use **Place at center**. Formations support up to 40 enemies at once, with adjustable spacing. Near walls, the entire formation shifts inward to fit. If its size or count exceeds the arena or active enemy cap, placement is refused without changing the draft.

Drag a marker to move an enemy. **Select / move** prevents accidental placement on empty space; **Erase enemies** removes a clicked marker. The placed-enemy list also selects markers. The inspector edits the selected enemy's type, exact X/Y position and initial facing. **Duplicate enemy**, **Remove enemy**, and **Clear layout** are all undoable.

Positions use the same 960 × 560 world on every device. The editor keeps enemy bodies inside the arena. Grid snapping moves placements in 20-unit increments; turn it off for finer dragging. Facing is measured clockwise: 0° points right, 90° down, 180° left, and 270° up. Enemy AI takes over when play begins. The gold **P** marks player entry; warnings flag enemies near the player or overlapping each other.

Starting enemies appear at their saved positions before simulation time advances, without a door-entry delay. They count toward **Maximum active enemies**, and the layout cannot exceed that cap (up to 200 enemies). Adaptive or timed arrivals wait for available capacity. Starting enemies do not consume adaptive spawn-cycle slots. **Starting enemies only** disables later arrivals and the arrival timer; defeat the layout to clear the room. Cleared rooms do not respawn the layout when revisited.

## Faster editing and shortcuts

**Undo / Redo** covers room fields, starting enemies, formations, enemy mixes and wave edits. A drag or field edit is one undo step. The editor retains up to 100 steps for the current draft, including across saves; opening a different room, importing, creating a new draft or reloading resets this history. Undo changes the draft; save again to update the stored room.

| Shortcut | Action |
| --- | --- |
| Ctrl/Cmd+Z | Undo |
| Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y | Redo |
| Ctrl/Cmd+S | Save the current room |
| Arrow keys with the arena focused | Move the selected enemy 20 units with snapping, or 5 without |
| Shift+arrow keys | Move 1 unit |
| Ctrl/Cmd+D with the arena focused | Duplicate the selected enemy |
| Delete / Backspace with the arena focused | Remove the selected enemy |

Text fields retain their native undo behavior while typing. Use the **Undo / Redo** buttons for room history from within a field. Formation settings and selection are tools, so changing them does not add an undo step.

## Adaptive pressure

Game rooms open with their actual runtime definitions, including the original enemy probabilities, vehicle slots, door order and timing.

- **Arrival duration** ends new arrivals; survivors must still be cleared.
- **Early / late target counts** set a linear target for enemies on screen. This is a pressure target, not a fixed spawn count.
- **Maximum active enemies** is a hard cap. Vehicles available for boarding do not count as hostile enemies.
- **Base group size / interval**, **first group delay**, and **door warning** control pacing. A group's warning completes before its enemies arrive; the group interval continues afterward.
- **Door order** accepts N, E, S and W separated by commas. Repeated doors are allowed. Cycle mode follows that order, holding a door for the specified number of spawns. Random mode chooses from the list. Camping avoidance can redirect arrivals to another allowed door.
- **Adaptive refill** adds two enemies below 55% of target and shortens the refill timer to 0.14 seconds. Group intervals use a 0.6 multiplier below target and 1.3 above 130% of target. The cap still applies.
- **Surges** run during seconds 8–12 of each 12-second cycle and the final ten seconds. They add six to the target and two to each group.

Enemy **weights** give relative odds among rows available at the current spawn slot. For example, weights 75 and 25 give 75% and 25% when both rows are eligible. **From slot** delays an enemy's eligibility within each repeating cycle. The Money Pit's first fifteen slots contain only grunts.

Under **Repeating spawn cycle + fixed enemies**, set the cycle length and overrides. UI slots start at 1. An override's **At slot** replaces the weighted choice; **Every N slots** repeats it within that cycle, with 0 meaning only the specified slot. The first matching override wins. The cycle restarts after its last slot. Existing vehicle placements and periodic mines/brutes are represented this way.

## Timed waves

Each row controls one enemy type, a total count, doors, its first arrival time, and optional repeats. Counts are distributed across the row's doors in order. They are not multiplied by the number of doors.

For example, `Spawn at: 5`, `Repeat every: 10`, and `Last repeat by: 25` produces waves at 5, 15, and 25 seconds. A repeat interval of 0 produces a single wave. Door warnings appear before arrival when the start time allows; a wave at time 0 arrives on the first simulation step.

Waves reaching the active cap queue in row order for simultaneous times. Queued enemies arrive as space opens, including after the arrival duration has elapsed. The room clears after all scheduled and queued enemies have arrived and the remaining hostiles are defeated. The preview plots planned arrival times; the test history reports actual arrival times, including cap-related delays.

Use **Duplicate** on a wave to copy all its settings into the next row, then adjust its time or enemy. The up/down buttons change row order and therefore priority for arrivals at the same time; they do not change arrival times. Duplication, reordering and removal support undo/redo.

The editor accepts up to 40 wave rows, 200 active enemies, a ten-minute arrival window, and 10,000 scheduled enemies per room. These bounds also apply to imported files.

## Save, import and export

**Save a copy** creates a local copy of a game room. **Save room** updates a saved custom room. **Duplicate** starts another draft; **Delete** removes a saved room after confirmation. Changing library entries or starting a fresh draft asks before discarding unsaved edits. Closing the editor keeps the current draft in memory; use Save or Export before reloading the page.

Up to 50 rooms save in browser storage under `bmbp-room-editor-v1`. Local saves never alter the normal circuit. If storage is unavailable or full, the draft stays available and the editor asks you to export a backup.

**Export** downloads a `.room.json` file. **Import / export** also supports copying JSON, selecting a file or pasting an export. Imports open as new drafts, so they do not overwrite existing rooms. Files are limited to 250 KB and validated against a versioned data schema. Themed enemies, boss mechanics, unsupported arenas and executable code are not part of the format.

New exports use version 2 and include `initialEnemies`, an array of `{ type, x, y, facing }` entries. Version 1 exports and local saves remain readable and receive an empty starting layout. Existing browser storage keeps the same key; saving upgrades its contents to version 2. Room files contain the layout and spawn settings; editing history is temporary.

## Publishing a gameplay change

The standalone `bmbptv.html` remains the source of truth. A file exported from a game-room copy contains its original `source` ID and a complete `room` object.

To publish that room's settings:

1. Find `SHIPPED_ROOM_BLUEPRINTS` in `bmbptv.html`.
2. Add the exported `room` object under its original source ID, such as `motor`. The runtime normalizes its internal ID to that source ID.
3. Run the build and relevant gameplay tests, then review the room in the editor and in play.

The game and editor both consume `ROOM_BLUEPRINTS`. Default definitions are assembled from `ROOMS` / `SECRETS`, `ENCOUNTERS`, and `ORDINARY_SPAWN_MIXES`; a shipped blueprint replaces the complete assembled definition for that ordinary combat room. A custom room with `source: null` is a standalone authoring file; adding it to a published circuit also requires an explicit route decision.

Changes apply locally only until the exported definition is deliberately added to the source and deployed. Boss rooms, prize-only rooms, themed room objectives and secret-unlock requirements are outside this editor.

## Verification

`tests/room-editor.spec.mjs` covers authoring, persistence, actual exported files, imports, original enemy-selection compatibility, real spawn timing and caps, paused editing, test completion/restart, record isolation, validation and storage failures. `tests/room-layout.spec.mjs` covers starting layouts in tests and ordinary room entry, cap handling, formations, version 1 migration, undo/redo across saves, and wave duplication. `tests/room-editor-ui.spec.mjs` covers keyboard shortcuts, dragging, touch placement, and desktop, phone and short-landscape layouts in Chromium, mobile Chromium and WebKit.
