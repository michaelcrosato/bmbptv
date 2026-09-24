# Room editor: rebuild reference

Legacy source: `legacy/js/game.js` 8965-9357 (the editor), 2462-2526 (shared spawn data, blueprints, editor state and the plan helpers), plus the consumers cited inline (startWave 1077-1087, startEncounter/encounterDoor/updateEncounter 1441-1499, roomDef 2528-2534, chooseRoomEnemy 2542-2547, portalList 2572-2574, updateCircuit hazards 2676-2689, combat supplies 3119-3127). The editor has no markup in `legacy/index.html` and no rules in `legacy/css/`; it builds its DOM in `roomEditorSetup` and injects its own stylesheet (`ROOM_EDITOR_CSS`, 9210-9240).
All line numbers refer to `legacy/js/game.js`. Behaviour marked "(probed)" was confirmed by running the legacy game in headless Chromium.

## 1. Purpose

An in-game tool to author ordinary combat rooms: name, arena look, accent colour, entry door, first weapon, floor attacks, supplies, one of three spawn modes (adaptive pressure, timed waves, starting enemies only) and hand-placed starting enemies.
Rooms are validated, kept in a local library (browser storage, up to 50), exported and imported as `bmbp-room` JSON files (versions 1 and 2), and play-tested locally with a watch mode, a paused "inspect start" and frame stepping. Tests never save scores or records.
The same plan schema drives the real circuit: `ROOM_BLUEPRINTS` turns the 14 ordinary rooms (7 route rooms and 7 of their secrets) into plans that the shared encounter code runs.

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| Spawn-rule comment | 2462-2464 | mix rows `[enemy, weight, first slot]`, override rows `[enemy, slot, every]`, slots zero-based |
| `ORDINARY_SPAWN_MIXES` (14 rooms) | 2465-2479 | table in section 4.2 |
| `ROOM_EDITOR_ENEMIES` (10 labels) | 2480 | |
| `ROOM_EDITOR_ARENAS` (9 labels) | 2481 | |
| `ROOM_EDITOR_DOORS` | 2482 | `['North','East','South','West']` |
| `ROOM_EDITOR_TABS` | 2483 | `['room','layout','spawning','share']` |
| `ROOM_EDITOR_BOUNDS` | 2484 | `{l:12,r:948,t:22,b:538}` (same as `BOUNDS`, line 15) |
| `SHIPPED_ROOM_BLUEPRINTS` + comment | 2485-2487 | always `{}` |
| `ROOM_BLUEPRINTS` | 2488-2496 | default plan per ordinary room |
| `ROOM_EDITOR_KEY` | 2497 | `'bmbp-room-editor-v1'` |
| `roomEditor` state object | 2498 | section 6 |
| `roomSpawnPlan`, `roomSpawnProfile` | 2499-2500 | plan lookup, test override |
| `roomMixEnemy` | 2501-2507 | slot, override, weighted pick |
| `roomScheduleStep` | 2508-2526 | timed-waves mode |
| Section banner comment | 8965 | |
| `roomEditorClone`, `roomEditorResetHistory`, `roomEditorRemember`, `roomEditorHistory`, `roomEditorHistoryUI` | 8966-8980 | edit history |
| `roomEditorPosition` | 8981-8984 | clamp and snap |
| `roomEditorAddFormation` | 8985-9001 | layout brush |
| `roomEditorMovePlaced` | 9002-9008 | drag and nudge |
| `roomEditorPlacedAction` | 9009-9019 | clear, remove, duplicate |
| `roomEditorSelection` | 9020-9024 | selected-enemy fields |
| `roomEditorMapMarkup` | 9025-9038 | arena SVG (colours and abbreviations at 9026) |
| `roomEditorLayoutRender` | 9039-9044 | layout tab markup (help text verbatim at 9041) |
| `roomEditorLayoutPreview` | 9045-9053 | canvas, count, list, warnings |
| `roomEditorLayoutPoint`, `roomEditorLayoutPointer` | 9054-9062 | pointer to world coordinates, click tools |
| `roomEditorKeydown` | 9063-9075 | editor shortcuts |
| `roomEditorClean` | 9076-9106 | validation and normalisation |
| `roomEditorParse` | 9107-9112 | import parsing |
| `ROOM_EDITOR_UNREADABLE`, `roomEditorRead`, `roomEditorPersist` | 9113-9133 | library storage |
| `roomEditorStatus`, `roomEditorDirty`, `roomEditorChange` | 9134-9138 | |
| `roomEditorLoad`, `roomEditorNew`, `roomEditorSave` | 9139-9156 | |
| `roomEditorExport`, `roomEditorImport` | 9157-9164 | |
| `roomEditorOpen`, `roomEditorClose`, `roomEditorEndSession` | 9165-9174 | |
| `roomEditorPlay`, `roomEditorRun` | 9175-9187 | test play |
| `roomEditorTrace` | 9188-9191 | spawn log |
| `roomEditorReturn`, `roomEditorStep` | 9192-9201 | back to editor, frame stepping |
| `roomEditorHUD` | 9202-9209 | test bar and end screen text |
| `ROOM_EDITOR_CSS` | 9210-9240 | all editor styling, section 9 |
| `roomEditorField`, `roomEditorRows` | 9241-9254 | form field factory, mix/override/wave rows |
| `roomEditorSetTab` | 9255-9258 | |
| `roomEditorRender` | 9259-9269 | library list, Room and Spawning panels (help texts verbatim at 9264-9265) |
| `roomEditorPreview` | 9270-9295 | validity, buttons, timeline, summary, map, test log |
| `roomEditorSetup` | 9296-9357 | DOM build 9297-9304, events 9305-9342, entry buttons 9343-9345, test bar 9346, pause tools 9347, end button 9348, six wrappers 9349-9354, Again capture 9355 |
| Setup call | 9365 | after `menuSetup()` (9364), so its wrappers are outermost |
| Consumers of the plan | 1077-1087, 1441-1499, 2528-2534, 2542-2547, 2572-2574, 2685, 3119-3127 | section 3.3-3.9 |
| Other hooks that read `roomEditor` | 1037, 1075, 4324, 6635, 6669, 7248, 8312, 8710, 8770 | section 11 |

## 3. Mechanics

### 3.1 The room plan (one schema for blueprints, drafts, saved rooms and files)

Every room the editor touches is a plain object in this shape. `roomEditorClean` (9076) returns exactly these keys in this order and drops anything else.

| Field | Type, valid range | UI label (tab) | Used by mode | New-room value |
|---|---|---|---|---|
| `id` | string, 1-64 chars, `/^[a-z0-9][a-z0-9-]*$/` | none | all | `'room-'+UUID` |
| `source` | `null` or a `ROOM_BLUEPRINTS` key | badge "Based on ..." | none (info) | `null` |
| `name` | string, trimmed, non-empty, raw length <= 48 | Room name (Room) | all | `'MY NEW ROOM'` |
| `arena` | one of 9 `ROOM_EDITOR_ARENAS` keys | Arena appearance | all (floor theme) | `'pit'` |
| `color` | `#rrggbb` (case-insensitive) | Accent color | all (UI and HUD colour) | `'#69e3d1'` |
| `weapon` | `'none'` or a `WEAPONS` key | First weapon pickup | all | `'minigun'` |
| `entry` | int 0-3 (N,E,S,W) | Player entry | tests only | `2` |
| `hazard` | `'none'`, `'air'`, `'heat'` | Floor attacks | all | `'none'` |
| `hazardInterval` | 0.5-60 s | Floor attack interval (s) | all | `6.8` |
| `supplies` | boolean | Drop weapon supplies during combat | all | `true` |
| `supplyInterval` | 0.5-120 s | Weapon supply interval (s) | all | `11.5` |
| `mode` | `'adaptive'`, `'schedule'`, `'layout'` | Spawning mode (Spawning) | | `'schedule'` |
| `duration` | 1-600 s | Arrival duration (s) | adaptive, schedule | `30` |
| `cap` | int 1-200 | Maximum active enemies | all | `30` |
| `burst` | int 1-50 | Base group size | adaptive | `4` |
| `interval` | 0.1-30 s | Base group interval (s) | adaptive | `0.8` |
| `startDelay` | 0-30 s | First group delay (s) | adaptive | `0.12` |
| `warning` | 0-5 s | Door warning (s) | adaptive, schedule | `0.5` |
| `surge` | boolean | Add periodic surges and a final rush | adaptive | `true` |
| `adaptivePace` | boolean | Refill faster when the arena is quiet; slow down when crowded | adaptive | `true` |
| `doors` | 1-16 ints 0-3 | Door order (N, E, S, W) | adaptive (and the lit doors) | `[0,1,2,3]` |
| `doorMode` | `'cycle'`, `'random'` | Choose doors | adaptive | `'cycle'` |
| `doorBatch` | int 1-50 | Spawns before switching door | adaptive | `5` |
| `avoidPlayer` | boolean | Use another allowed door when the player is camping an entrance | adaptive | `true` |
| `cycle` | int 1-1000 | Spawn cycle length | adaptive | `44` |
| `target` | `[early, late]`, ints 1..cap (adaptive) or 1..200 (other modes) | Early / Late target count | adaptive | `[10,20]` |
| `mix` | <= 30 rows `{type, weight 0-1000, from int 0..cycle-1}` | Enemy mix | adaptive | `[{runner,18,from 15},{grunt,82,from 0}]` |
| `overrides` | <= 64 rows `{type, at int 0..cycle-1, every int 0..cycle}` | Repeating spawn cycle + fixed enemies | adaptive | `[]` |
| `waves` | <= 40 rows `{type, at, every, until, count, doors}` | Timed waves | schedule | `[{at:1,every:5,until:26,type:'grunt',count:4,doors:[0,2]}]` |
| `initialEnemies` | <= 200 and <= cap rows `{type, x, y, facing}` | Starting enemies (Layout) | all | `[]` |

A new room is a clone of the Money Pit blueprint with the "New-room value" overrides (9143-9148); unlisted values come from the Money Pit (so the new room carries an unused adaptive setup with cycle 44 and the Money Pit mix). All numbers except those marked int may be fractional. `mix.from` and `overrides.at` are stored zero-based and shown one-based (field offset 1).

### 3.2 Blueprints of the real rooms (2488-2496)

For each id in `ORDINARY_SPAWN_MIXES` (in that key order: money, motor, dead, rotor, cross, furnace, last, fanclub, garage, coldstore, hangar, offcamera, coldfeed, sponsors), with `r = ROOMS[id] || SECRETS[id]` and `e = ENCOUNTERS[id]`:

- If `SHIPPED_ROOM_BLUEPRINTS[id]` exists: `{initialEnemies:[], ...shipped, id, source:id}` (the hook for shipping an exported edit; the table is empty).
- Otherwise: `id, source:id, initialEnemies:[], name:r.name, arena:r.theme, color:r.color, weapon:r.gun||'none', entry:2, hazard:r.hazard||'none', hazardInterval: heat ? 5.2 : 6.8, supplies:true, supplyInterval:11.5, mode:'adaptive', duration:e.seconds, cap:e.cap, target:[...e.target], burst:e.burst, interval:e.interval, startDelay:0.12, warning:0.5, surge:true, adaptivePace:true, doors:[...r.pattern], doorMode:'cycle', doorBatch: id==='money' ? 5 : 1, avoidPlayer:true, cycle:r.count, mix` from the mix rows, `overrides` = first one `{type, at:Number(slot), every:0}` per entry of `r.vehicles`, then the mix table's override rows; `waves:[{at:0, every:5, until:min(30, e.seconds), type:'grunt', count:4, doors:[...r.pattern]}]` (a placeholder, unused in adaptive mode).

All 14 blueprints pass `roomEditorClean` (probed). Resulting values are in section 4.3.

### 3.3 How a plan reaches the game

- `roomSpawnPlan(id = circuit.current)` (2499): returns `roomEditor.test.plan` when a test is running AND `id === 'money'` AND `devSessionAllowed()` (solo, no co-op running or starting); otherwise `ROOM_BLUEPRINTS[id]` or `null`. The editor test always runs in the Money Pit's slot.
- `roomSpawnProfile(id)` (2500): `{seconds:duration, target, cap, burst, interval}` from the plan, else `ENCOUNTERS[id] || ENCOUNTERS.money`. Dev Mode's `devProfile` (6585) layers its overrides on this.
- `roomDef(id)` (2528-2534): when a plan exists, the room definition is the original row with `name`, `short = name.replace(/^THE /,'').slice(0,24)`, `theme = arena`, `color`, `gun = weapon==='none' ? null : weapon`, `hazard = hazard==='none' ? null : hazard`, `pattern = doors`, `count = cycle` replaced. During a test, for `'money'`, also `secret=null`, `clue=''`, `challenge='Clear the room.'`. Dev Mode (inactive in tests) may then override `gun` and `pattern`.
- `startWave` (1077-1087), on room entry for ordinary rooms: phase `combat`; `startEncounter`; `supplyT = 2.5`; `waveDrop = false`; floor from `cfg.theme`; announce `cfg.name` / `cfg.challenge`, voice `'deadAir'` for dead, coldstore and coldfeed, else `'wave'` (a test is always `'money'`, so always `'wave'`); if `cfg.gun`, a weapon pickup at `(clamp(p.x+65,140,820), clamp(p.y-45,125,430))` lasting 45 s; sound `'go'`; every door's `warn` = 1.5 if the mode is not `schedule` and the door is in `pattern`, else 0; then each `initialEnemies` row is spawned with `spawnEnemy(type, 0, false, row)` and `state.spawned++`, and `state.encounter.initialCount = initialEnemies.length`; in `layout` mode all door warnings are then reset to 0.
- `startEncounter(id)` (1441-1447): `state.encounter = {id, elapsed:0, duration:profile.seconds, pending:[], warningT:0, closed:false, surge:false, target:profile.target[0]}`; `layout`: `duration=0, closed=true`; `schedule`: `next = waves.map(w=>w.at)`, `queue = []`; `state.spawnT = plan.startDelay ?? 0.12`.
- The combat step (3119-3127): `updateEncounter(dt)`; supplies (3.9); the room clears when `encounter.closed && hostileCount()===0 && coopAnyAlive()`. `hostileCount` counts enemies that are neither dead nor claimable.

### 3.4 Adaptive pressure (`updateEncounter`, 1460-1499)

Per 1/60 s step, in this order:

1. Stop if there is no encounter or it is closed; stop if `dv('spawn.stop')`. If the plan mode is `schedule`, run 3.7 instead after the clock update.
2. Clock: `elapsed = min(duration, elapsed + dt)` unless `dv('spawn.freezeClock')`.
3. Deadline: when `elapsed >= duration - 1e-7`: `elapsed = duration`, `closed = true`, `pending = []` (a warned group that has not appeared is cancelled), caption "No more arrivals. Clear the remaining enemies, then use a door." for 4 s, floating text "LAST ENEMIES" at (480,210), gold, size 1. Stop.
4. `progress = elapsed/duration`. `surge = surgeOn && (elapsed % 12 >= 8 || duration - elapsed <= 10)` where `surgeOn = dv('spawn.surge', plan.surge ?? true)`.
5. `target = round(t0 + (t1 - t0) * progress) + (surge ? 6 : 0)`.
6. `live = hostileCount()` (placed starting enemies count).
7. If a warned group is pending: `warningT -= dt`; while `warningT > 0` stop. Then spawn each pending item in order until `live >= cap` (remaining items are dropped): type `chooseRoomEnemy(id, state.spawned - initialCount)`, door `item.side`; `state.spawned++`, `live++`. Clear `pending`. Stop.
8. `spawnT -= dt`. If `adaptivePace !== false` and `live < target * 0.55`: `spawnT = min(spawnT, 0.14 / dv('spawn.rate',1))`.
9. If `spawnT > 0` stop. If `live >= cap`: `spawnT = 0.20`, stop.
10. `amount = min(cap - live, burst + (surge ? 2 : 0) + (adaptivePace && live < target*0.55 ? 2 : 0))`.
11. For `i` in `0..amount-1`: `side = encounterDoor(state.spawned - initialCount + i)`; push `{side}`; `doors[side].warn = max(warn, W + 0.1)`, `doors[side].timer = max(timer, W + 0.4)` with `W = dv('spawn.warning', plan.warning ?? 0.5)`.
12. `warningT = W`. `pace = adaptivePace === false ? 1 : live < target ? 0.60 : live > target*1.30 ? 1.30 : 1`. `spawnT = interval * pace`.

Because step 7 returns before step 8, the group timer only runs after a group lands: the period between groups is `W + interval*pace` (the editor's help text says "Door warnings add to the time between groups"). The first group is warned at `startDelay` and lands `W` later (probed: first Money Pit arrivals at t = 0.65 s).

### 3.5 Enemy mix and fixed enemies (`chooseRoomEnemy` 2542-2547, `roomMixEnemy` 2501-2507)

- `chooseRoomEnemy(id, index)`: Dev Mode overrides first (`spawn.override`, else `room.<id>.mix`; ignored in tests because Dev Mode is off). Then `n = Math.random()` and, if a plan exists, `roomMixEnemy(plan, index, n)`; without a plan, geometry uses its own picker, anything else `'grunt'`.
- `roomMixEnemy(plan, index, n)`:
  1. `slot = index % cycle`.
  2. The first override (list order) with `slot >= at` and (`every ? (slot - at) % every === 0 : slot === at`) wins; return its type.
  3. `pool` = mix rows with `weight > 0` and `slot >= from`; `total` = sum of pool weights; walk the pool accumulating weights and return the first row with `n * total < cumulative`.
  4. Fallback `pool.at(-1)?.type || 'grunt'`.
- `index` counts door arrivals only (placed starting enemies are subtracted through `initialCount`), so slot 0 is the first arrival. With the Money Pit cycle 44, runners only appear from the 16th arrival of each 44-arrival cycle.

### 3.6 Door choice (`encounterDoor`, 1450-1459)

`pattern = roomDef().pattern` (the plan's `doors`, or a Dev Mode choice). `side = pattern[doorMode==='random' ? irnd(0, len-1) : floor(index / (doorBatch || 1)) % len]`. If `avoidPlayer !== false`, `len > 1` and the player is within 92 units of that door (door centres at N (480,16), E (954,280), S (480,544), W (6,280)): candidates = pattern doors at least 150 units from the player; if any, `side = candidates[index % candidates.length]`. Duplicates in `doors` are allowed and act as weights.

### 3.7 Timed waves (`roomScheduleStep`, 2508-2526)

Called every step after the clock update (elapsed is still capped at `duration`). Mix, overrides, cycle, target, burst, interval, startDelay, surge, adaptivePace, doorMode, doorBatch and avoidPlayer are ignored.

1. `live = hostileCount()`.
2. For each wave row `i`: while `next[i] !== null && next[i] <= elapsed + 1e-7`: add `{row:i, at:next[i], left:count, spawned:0}` to a due list; `candidate = next[i] + every`; `next[i] = every > 0 && candidate <= until + 1e-7 ? candidate : null`. Then, if `next[i] !== null && next[i] - elapsed <= plan.warning`, every door in the row's `doors` gets `warn = max(warn, 0.1)` and `timer = max(timer, 0.4)` (refreshed each step, so a door glows for the whole warning window).
3. Sort due entries by `at`, then row index; append to `queue`.
4. While the queue is non-empty and `live < cap`: take the head batch; `side = row.doors[batch.spawned % row.doors.length]`; `spawnEnemy(row.type, side)`; `state.spawned++`, `live++`, `batch.spawned++`, `batch.left--`; drop the batch when `left` is 0. A whole wave appears in the same step, spread over its doors in order (probed: count 6 on E,W with cap 4 and one placed enemy gave 3 runners E,W,E at t = 2.00 and queued 3).
5. When `elapsed >= duration - 1e-7` and the queue is empty: `closed = true`, caption "No more arrivals. Clear the remaining enemies." for 4 s (no floating text). Queued enemies keep arriving after the clock ends; the room cannot close before `duration` even with no waves.

Occurrences per wave: `every ? floor((until - at)/every + 1e-7) + 1 : 1`.

### 3.8 Starting enemies (every mode) and "Starting enemies only"

- Placed enemies spawn at room start at their exact `x, y` with heading `facing * PI/180` (0 = right, 90 = down), `spawn = 0` (no spawn-in delay) and no door warning (1062-1073). They count toward `cap`, targets and `live`. Each is logged by the test trace with side `null`.
- `layout` mode: the encounter starts closed with duration 0; no door warnings; the room clears when all enemies are dead. The HUD shows "N LEFT". With zero placed enemies the room clears on the first combat step (probed).

### 3.9 Supplies and floor attacks from the plan

- Supplies (3121-3125): while `dv('spawn.supplies', plan.supplies ?? true)`, `supplyT -= dt`; at <= 0 a pickup drops 75-140 units from the player at a random angle, clamped to x 150-815, y 135-421, lasting 17 s (`supply`, 1220). The first drop (2.5 s after entry) is `cfg.gun || 'rapid'`, later drops `randomGun()`. Next drop after `dv('room.<id>.supply', plan.supplyInterval ?? 11.5)`. A weapon of `'none'` removes only the entry pickup; the first supply is then RAPID FIRE.
- Floor attacks (2680-2686), only in phase `combat`, when `cfg.hazard` and `dv('spawn.hazards', true)`: `hazardT` starts at 4 on entry; at <= 0: heat makes 3 marks at x 240/480/720, y = 185 if `floor(rec.time/5)` is odd else 375 (`rec.time` is the room record's combat time, which `updateCircuit` advances while the room is uncleared in phase combat/boss), radius 48; air makes 2 marks each at the player plus a uniform random offset `rnd(-95,95)` x / `rnd(-65,65)` y, clamped x 150-810, y 135-421, radius 35; each mark lives 1.65 s; sound `'warning'`; next after `dv('room.<id>.hazard', plan.hazardInterval ?? (heat ? 5.2 : 6.8))`. Damage from marks belongs to the combat reference.

### 3.10 Opening and closing the editor

- Entry points (created in setup): title utility button "Room editor" (`#roomEditorTitle`, appended to `.show-utility`, which the editor CSS turns into 4 columns, 2 columns at <= 900 px wide or <= 560 px tall); pause menu "Room editor" (`#roomEditorPause`, disabled unless `devSessionAllowed()`); Dev Mode rooms panel "Open room editor" (`#roomEditorDev`, prepended); test bar "Edit room".
- `roomEditorOpen` (9165): only from modes title, pause, dev, end, play. If not solo: Dev Mode status "Room editing is available outside online co-op." and stop (the message goes to the Dev Mode panel, invisible from the title). Saves `returnTo = {mode, focused element}`, mode `roomEditor`, clears inputs, stops the voice. If a test exists, snapshots `lastTest = {name, total, log copy}`. First open loads the current circuit room if it is an ordinary room, else the Money Pit; later opens re-render the in-memory draft (unsaved drafts survive closing until the page reloads). Shows the overlay and focuses Back.
- `roomEditorClose` (Back, Escape): restores `returnTo` (or title) with its focus; the draft stays in memory. Closing from a running test resumes it.

### 3.11 Library, storage and saving

- Storage key `bmbp-room-editor-v1`, value `{"version":2,"rooms":[...]}`. Read once at setup (`roomEditorRead`, 9116):
  - Missing: empty library.
  - `version` not 1 or 2, `rooms` not an array, or more than 50 rows, or a JSON error: the library is "unreadable". Saving is disabled (every save shows `ROOM_EDITOR_UNREADABLE`) and the stored value is never overwritten. `storageOK = false`.
  - Otherwise each row is cleaned. A row that fails, whose id is a game room id, or whose id repeats an earlier loaded row is kept verbatim in `kept` and written back unchanged on every save. Status "N saved rooms could not be loaded. They stay saved on this device." (1: "1 saved room could not be loaded. It stays saved on this device.").
- `roomEditorPersist(rooms)` writes `{version:2, rooms:[...rooms, ...kept]}`; on success sets `rooms` and `storageOK = true`; on exception, status "Browser storage is unavailable or full. Export your room to keep a copy." and returns false.
- Library dropdown (9262): group "Game rooms" (every blueprint name, plus " · Secret" for secret rooms), group "My saved rooms", and, if the selection is neither (new or imported draft), an extra "<name> · Draft" option. Choosing a room resets the select to the current selection, then loads through the discard check.
- Discard check (`roomEditorChange`): dirty means `JSON.stringify(draft) !== baseline`. If dirty, confirm "DISCARD ROOM CHANGES?" / "Your unsaved edits will be replaced. Saved rooms stay in your library." / "Discard edits", else run at once. Used by the library select, New room and Import. Not used by Duplicate or Delete.
- Load: draft = cleaned copy, baseline = its JSON, history reset, status cleared, full render.
- New room: see 3.1; baseline `''` (so always dirty), status "New room. Save it to keep it on this device.", focus the name field.
- Duplicate (no discard check): clone of the current draft including unsaved edits (even an invalid one), new id, name `name.slice(0,41) + ' COPY'`, source kept, baseline `''`, history reset, and (same code path as New room, `roomEditorNew(true)`) status "New room. Save it to keep it on this device." and focus on the name field.
- Save (button, or Ctrl/Cmd+S from anywhere in the editor): clean (on failure show the message, return false); a game-room id gets a new `'room-'+UUID` (button reads "Save a copy" for game rooms, "Save room" otherwise); refuse when `others + kept >= 50` ("Your library holds 50 rooms. Export or delete a room to make space."); the saved room moves to the end of the list; on success every undo/redo snapshot gets the new id (so undo does not turn the copy back into the game room), draft = clone, baseline = JSON, status "Saved on this device.", full render.
- Delete (enabled only for saved rooms): confirm "DELETE SAVED ROOM?" / "Delete this room from your device? Export it first if you want a backup." / "Delete room"; persist without it; on success load the Money Pit.
- Footer marker: "UNSAVED CHANGES" when dirty, else "GAME DEFAULT" for a game-room id, else "SAVED LOCALLY".

### 3.12 Edit history

- `roomEditorRemember(key)`: if `key` equals the current `historyKey`, do nothing (coalesce); else push a deep clone of the draft on `undo` (drop the oldest beyond 100), clear `redo`, set `historyKey = key`.
- Keys: field edits use the field path; drag uses `'drag'`; keyboard nudges use `'nudge'`; structural edits (formations, row add/remove/duplicate/move, clear, remove, duplicate) use no key (always a new step).
- `historyKey` is cleared on focus leaving any element in the overlay, on every `keyup` in the overlay, on pointer up/cancel of a drag, and after undo/redo or save. Consequence: each typed character is its own undo step (probed: typing "123" made 3 steps); holding an arrow key or dragging is one step.
- Undo/redo (`roomEditorHistory`): move the current draft to the other stack, pop the target, clear `drag`, clamp `placed` to the new list, full re-render, status "Edit undone." / "Edit restored.", restore focus to the element with the same id if it still exists and is enabled. Buttons `↶ Undo` / `↷ Redo` are disabled when their stack is empty. History resets on load, new, duplicate and import.

### 3.13 Field editing (setup 9306-9315)

One handler on the overlay's `input` and `change` events reads `data-re-path` (dot path into the draft, e.g. `waves.2.until`, `target.0`, `initialEnemies.4.x`):
- checkbox: `checked`; doors text: upper-case, split on spaces/commas, each token mapped by `'NESW'.indexOf` (a token that is not a substring of "NESW" becomes -1 and fails validation, so "NS" or "NORTH" is invalid; but a token that IS a substring maps to the index of its first letter, so "NE" gives [0], "SW" gives [2] and "NESW" gives [0] (North only), silently, see Verifier additions V1); number: empty string becomes NaN, else `Number(value) - offset`; `entry` select: `Number`; other selects and text: the string.
- No change (JSON-equal) does nothing; otherwise remember(path), write, and if an `initialEnemies.N.type` changed, re-clamp that enemy for the new radius and refresh the selection panel; then `roomEditorPreview`.
- Number inputs use `step="any"`, `inputmode="decimal"`, and min/max attributes from the render (these go stale when `cycle` or `duration` changes until the next full render; validation is authoritative).

### 3.14 Rows

- Add (`+ Add enemy`, `+ Add fixed enemy`, `+ Add wave`): maximum 30 mix, 64 overrides, 40 waves ("Maximum N rows."). New rows: mix `{type:'grunt', weight:10, from:0}`; override `{type:'jeep', at:0, every:0}`; wave `{type:'grunt', at:0, every:0, until:0, count:4, doors:[0]}`.
- Remove (`×` on mix and override rows, "Remove wave N"): no minimum, no status.
- Waves also have Duplicate (inserted after, refused at 40 with "Maximum 40 waves."), ↑ (disabled on the first), ↓ (disabled on the last), which swap neighbours. Status "Wave duplicated. Edit its time or enemy to vary it." / "Wave order updated. Earlier rows win ties at the same time."
- Row edits re-render the row lists only (`roomEditorRows`), keeping the details panel open.

### 3.15 Layout tab: brush, formations, selection, drag and keys

- Brush (not saved, not in history): tool `place` / `select` / `erase`, enemy type, formation `single` / `row` / `column` / `grid` / `ring`, count (1-40), spacing (32-160), snap (20-unit grid). Defaults: place, grunt, single, 5, 60, snap on. Count and spacing are disabled for `single`. Brush fields update on `change` only.
- `roomEditorPosition(type, x, y, snap)`: `step = snap ? 20 : 1`; `x = clamp(round(x/step)*step, 12 + r, 948 - r)`, `y = clamp(round(y/step)*step, 22 + r, 538 - r)`, `r = ENEMY_SPECS[type][2]`.
- Formation (`roomEditorAddFormation(x = 480, y = 280)`):
  1. `n = single ? 1 : count`, `gap = single ? 60 : spacing`, `cols = ceil(sqrt(n))`.
  2. Reject unless `n` is an integer 1-40 and `gap` is finite 32-160: "Use 1–40 enemies and spacing between 32 and 160."
  3. Reject if `placed + n > cap`: "This formation exceeds the <cap> enemy cap. Raise Maximum active enemies in Spawning first."
  4. Offsets: row `((i-(n-1)/2)*gap, 0)`; column `(0, (i-(n-1)/2)*gap)`; ring angle `i*TAU/n - PI/2` (first at the top, then clockwise on screen), radius `max(gap, n*gap/TAU)`; grid `((i%cols-(cols-1)/2)*gap, (floor(i/cols)-(ceil(n/cols)-1)/2)*gap)` (a short last row is left-aligned); single `(0,0)`.
  5. Reject if the offset span exceeds `936 - 2r` wide or `516 - 2r` tall: "The formation does not fit. Reduce its count or spacing."
  6. Centre = `roomEditorPosition(type, x, y, snap)`, then clamped so the whole formation stays inside (`x` in `[12 + r - minX, 948 - r - maxX]`, same for `y`).
  7. Remember (one step), append `{type, ...roomEditorPosition(type, cx+ox, cy+oy) (no snap), facing: 90}` per point, select the last one, status "N starting enemies placed." ("1 starting enemy placed.").
  Probed: ring of 6, spacing 60 at the centre gives (480,220) (532,250) (532,310) (480,340) (428,310) (428,250); grid of 5 clicked at (20,20) gives (23,33) (83,33) (143,33) (23,93) (83,93).
- Canvas pointer (primary button only; focuses the canvas): on a marker, select it; with the erase tool remove it; otherwise start a drag (pointer captured). On empty floor: place tool adds a formation at the point; select and erase tools clear the selection. Clicking a marker with the place tool selects/drags rather than placing.
- Drag: new position = start position + pointer delta, through `roomEditorPosition` with the brush snap; unchanged positions do nothing; one history step per drag; the X/Y fields update live.
- "Place at center": formation at (480,280). "Clear layout" (disabled when empty): remove all, deselect, status "Starting layout cleared. Undo restores it.". "Inspect start": test with watch and paused (3.19).
- Selected enemy panel: "Selected enemy N" with type, "Facing (degrees clockwise)" 0-360, "X position" (12-948 shown, real range depends on radius), "Y position" (22-538 shown), and buttons "Duplicate enemy", "Remove enemy". With nothing selected: the hint text. The "Select a placed enemy" dropdown lists "Select an enemy…" then "i. Name · x, y".
- Remove: select the next row (or the new last). Duplicate: refused at the cap ("Raise Maximum active enemies in Spawning before duplicating."); copy at +20,+20, using -20 on an axis where `+20` would pass `948 - r` / `538 - r`; no snap; status "Enemy duplicated." Remove status "Enemy removed."
- Keys while the canvas has focus: Delete or Backspace removes the selection; Ctrl/Cmd+D duplicates; arrows move the selection by 1 with Shift, else 20 with snap on, else 5 (the new position is not snapped, so an off-grid enemy stays off-grid). Key repeat is ignored for delete and duplicate, not for arrows. With nothing selected, arrow keys fall through to menu focus navigation and move focus off the canvas (probed).
- Warnings under the canvas: "Enemies are close to the player entry." when any enemy is within 60 units of the entry point; "Some starting enemies overlap; they may separate as play begins." when any pair is closer than the sum of their radii.
- Count badge: "N / cap placed".

### 3.16 Validation (`roomEditorClean`, 9076-9106)

Runs on every preview, save, export, copy, test start and import. It throws on the first failure; the message is shown in red in the footer and Save, Play room, Watch spawns, Export and Inspect start are disabled. Order and messages:

1. Not a plain object: "Choose a room definition."
2. `id` (text, 64): "Enter id (up to 64 characters)."; pattern: "Room ID must use letters, numbers and hyphens."
3. `source` neither `null` nor a blueprint key (a missing `source` also fails): "Unknown source room."
4. `color`: "Choose a room accent color."
5. Then, in object order: name, arena, weapon, entry, hazard, hazardInterval, supplies, supplyInterval, mode, duration, cap, burst, interval, startDelay, warning, surge, adaptivePace, doors, doorMode, doorBatch, avoidPlayer, cycle. Messages: text "Enter name (up to 48 characters)."; choice "Choose a valid <key>."; boolean "Choose a value for <key>."; number "<key> must be [a whole number ]between <min> and <max>."; doors "Use at least one door: N, E, S or W."
6. `target` not a 2-element array: "Set the early and late target counts."; each int 1..(adaptive ? cap : 200) (message key is "0" or "1", for example "0 must be a whole number between 1 and 4.").
7. `mix` (list max 30: "Use at most 30 mix rows.", also shown when the field is missing), each row type "Only ordinary room enemies are supported.", weight 0-1000, from int 0..cycle-1 (message is zero-based although the field is one-based: "from must be a whole number between 0 and 43."). Then at least one row with weight > 0 and from 0: "At least one enemy mix row needs positive weight starting at slot 1."
8. `overrides` (max 64): type, at int 0..cycle-1, every int 0..cycle.
9. `waves` (max 40): type; `limit = schedule ? duration : 600`; at 0..limit; every 0-600; until at..limit; `0 < every < 0.1`: "Repeated waves must be at least 0.1 seconds apart."; count int 1-200; doors.
10. Total scheduled enemies > 10,000: "A timed room can contain at most 10,000 scheduled enemies."
11. `initialEnemies ?? []`: not an array or more than 200: "Use at most 200 starting enemies."; more than cap: "Starting enemies exceed the maximum active enemies. Raise the cap or remove a placement."; each type; x in `[12 + r, 948 - r]`; y in `[22 + r, 538 - r]`; facing 0-360 (missing becomes 0).

Mix, overrides, target and cycle are validated in every mode, and waves in every mode (with a 600 s limit outside schedule mode), so a hidden section can block saving.

### 3.17 Import, export and copy (the room file format)

- File: `{"format":"bmbp-room","version":2,"room":{...}}`, pretty-printed with 2-space indent, room keys in the 3.1 order. The file name is the room name lower-cased, runs of non `[a-z0-9]` replaced by `-`, cut to 48 chars, plus `.room.json` (via `devDownload`, a blob of `application/json`). Export also fills the Room JSON box; status "Room exported. The file contains the complete setup."
- `roomEditorParse(raw)`: UTF-8 size over 250,000 bytes: "Room files must be smaller than 250 KB."; bad JSON: "This is not valid room JSON."; `format !== 'bmbp-room'` or `version` not 1 or 2: "Choose a BMBP room export (version 1 or 2)."; then `roomEditorClean(data.room)`. Versions 1 and 2 are treated identically; version 1 files evidently predate starting enemies, which the cleaner defaults (`initialEnemies ?? []`, missing `facing` = 0).
- Import (file picker accepting `.json,application/json`, or "Import pasted JSON"): files over 250,000 bytes are refused before reading. After the discard check the room gets a fresh `'room-'+UUID` (every import is a new draft, never an overwrite), baseline `''`, history reset, status "Imported as a new draft. Save to keep this room." `source` is kept from the file.
- Copy current room JSON: writes the file JSON into the box and the clipboard: "Room JSON copied."; on any failure (invalid room or clipboard refused): "Use Export to download this room, or select and copy the JSON."
- Every full render rewrites the box with the current room's JSON when valid (pasted text is lost on undo, load or save).
- Shipping a room: put the exported `room` object into `SHIPPED_ROOM_BLUEPRINTS` under its source id (comment 2485-2486); saves never change defaults.

### 3.18 Preview panel (9270-9295)

Runs after every edit. It toggles the adaptive and schedule sections by mode, validates, sets button states, the history buttons and the dirty marker, and stops there if the room is invalid (the rest below keeps its old content).
- Name, badge "Based on <blueprint name>" or "New room".
- Arrival timeline (SVG 600x165): axes `M28 130H570M28 20V130`, labels "0s" at (28,151) and "<duration>s" at (570,151).
  - layout: replaces the axes with "<n> enemies ready at entry" at (300,70) in the accent colour, size 25, and "No later arrivals" at (300,108). Summary "Defeat the starting enemies to finish. No arrival timer."
  - adaptive: `y(n) = 128 - n/cap*100`; filled area from (28,128) up to (28,y(t0)), across to (570,y(t1)), down to 128, accent colour at opacity 0.22; target line width 4; label "<t0> → <t1> target / <cap> cap" at (36,18). Summary "Target enemies on screen, before surges." then one line per mix row "Name: P%" (`round(weight/sumOfAllWeights*100)`, plus " from slot N" if from > 0), then "N fixed spawn rules." if any overrides.
  - schedule: one dot (r 5) per occurrence at `x = 28 + t/duration*542`, `y = 32 + (row % 6)*16`, at most 300 dots; summary "<total> enemies in <events> waves.", "<cap> active at once; excess enemies queue.", "Each dot marks a scheduled wave."
  - The summary is prefixed by "<n> starting enemies." (no singular form).
- Room map (3.18 drawing in section 9) for the preview and the layout canvas.
- Last test: hidden until a test has run; "<name> · <total> spawned" and a newest-first table (Time "12.34s", Enemy name, Arrival: door name or "Placed · x, y" rounded) of the last 80 spawns.

### 3.19 Test play

- Buttons: "Play room" (primary), "Watch spawns" (player invulnerable), "Inspect start" on the Layout tab (watch + paused at the first frame). Each validates first (message on failure). Outside solo play: "Leave online co-op before starting a local room test."
- If no test is running and the editor was opened from play, pause or Dev Mode and `state.lives > 0`: confirm "START ROOM TEST?" / "This ends your current run and starts a local room test. Test scores and records are not saved." / "Start room test".
- `roomEditorRun(plan, watch, paused)` order (9181-9187): stop unless solo; re-clean; save the current real run's record checkpoint; turn Dev Mode off; clear any practice choice and the perk timer; start audio and reset voices; `roomEditor.test = {plan: clone, watch, paused, log:[], total:0}`; `geoPractice = true` (reused as the "practice, no records" flag); `resetRun(false)` (fresh lives 3, score 0, continues 2, "WELCOME, CONTESTANT!" announce, music reset, circuit reset; records skip because a test exists); `state.devTest = true`, mode `play`, perk A (Wipe Pocket) with 1 wipe; enter `'money'` at `plan.entry` (player at N (480,113), E (851,280), S (480,445), W (109,280), 3.5 s spawn protection from `resetRun` (entry grants at least 2.5); combat starts at once, with no perk screen, entrance or countdown); reset the path to `['money']` and edges; input lock 0; if watching, `p.invuln = 1,000,000`; `returnTo` = title; hide overlays; focus the canvas; pause if requested; refresh HUD and draw.
- The test plays like the Money Pit slot: room tier 1 (clear bonus $2,500, gifts), no secret, challenge "Clear the room.", map (Q) still shows the real circuit. After the room clears, the only door is north: "FINISH ROOM TEST", which ends the run as a win.
- Trace (`roomEditorTrace`, called by every `spawnEnemy`): only during a test, in play, in `'money'`: `total++` and log `{time: state.t, type, side (null when placed), x, y}`, keeping the last 80.
- Test bar (top centre of the play screen, shown only in play during a test): "ROOM TEST · 12.3s · N active · N spawned" (" · N queued" when timed-wave enemies wait; "WATCHING" instead of "ROOM TEST" in watch mode), refreshed with the HUD (about every 0.08 s); buttons "Edit room" (opens the editor over the paused test; Back resumes it) and "Restart" (reruns the same plan and flags, no confirm).
- Pause menu during a test: meta "ROOM TEST · N LIVES", plus "Advance 1 frame", "Advance 1 second", "End test + edit". Restart run (confirmed) reruns the test through the `menuRestart` wrapper.
- Frame stepping (`roomEditorStep(frames = 60)`): only while paused in a test; sets mode `play`, calls the full `update(1/60)` up to `frames` times while still in play, then (always) returns to pause if still in play, shows the overlay for the current mode (the end screen if the player died), refreshes HUD and draws. "Advance 1 second" is 60 steps; with hit-stop freezes it advanced game time by only 0.867 s in a probe.
- End screen during a test (texts replaced after every end and HUD refresh): eyebrow "ROOM TEST COMPLETE" / "ROOM TEST ENDED", heading "ROOM CLEARED." / "TRY ANOTHER RUN.", rank label "LOCAL PLAYTEST", rank "NO RECORD SAVED", Again button "RESTART ROOM TEST" (reruns the test), note "Return to the editor to adjust this room. Test scores and records are not saved.", extra button "Back to room editor". On a loss the normal continue button ("BACK ON AIR · N CREDITS") still works.
- Return (`roomEditorReturn`: "End test + edit", "Back to room editor"): snapshot `lastTest`, end the session, clear `geoPractice`, stop the voice, `resetRun(true)` (title demo), mode title, open the editor, status "Returned to your draft. Change the setup and play it again." Back then goes to the title.
- The session also ends (`roomEditorEndSession`: `test = null`, hide the bar) on a new game, Main menu, Dev Mode exit and any Dev Mode test start.

## 4. Data tables

### 4.1 Editor option lists

| Key | `ROOM_EDITOR_ENEMIES` label | Marker abbreviation | Marker colour | Radius (`ENEMY_SPECS[type][2]`) | Full spec `[hp, speed, r, value]` (6297) |
|---|---|---|---|---|---|
| grunt | Grunt | G | `#ffab97` | 11 | 1, 67, 11, 100 |
| runner | Runner | R | `#f3d57b` | 9 | 1, 114, 9, 150 |
| gunner | Gunner | GN | `#c3a0ff` | 12 | 3, 53, 12, 300 |
| mine | Mine | M | `#ff84b5` | 10 | 2, 37, 10, 200 |
| zombie | Zombie | Z | `#87cfac` | 11 | 2, 44, 11, 170 |
| zrunner | Zombie hunter | ZH | `#65e5c4` | 10 | 2, 96, 10, 240 |
| zbrute | Zombie brute | ZB | `#b8ce71` | 14 | 6, 34, 14, 500 |
| jeep | Jeep | J | `#8bbfea` | 18 | 7, 92, 18, 700 |
| tank | Tank | T | `#93aacc` | 18 | 9, 37, 18, 700 |
| helicopter | Helicopter | H | `#e2ce97` | 18 | 8, 104, 18, 850 |

Unknown types fall back to colour `#eee`, abbreviation `?`, radius 15 on the map.

| `ROOM_EDITOR_ARENAS` key | Label |
|---|---|
| pit | Money Pit |
| motor | Motor Pool |
| zombie | Dead Air |
| rotor | Rotor Dome |
| cross | Crossfire |
| furnace | Furnace |
| last | Last Stand |
| fan | Fan room |
| cold | Cold storage |

Weapon choices: `none` "No weapon pickup", then `devGunChoices` (6310) in `WEAPONS` order: minigun "MINIGUN", flame "FLAME THROWER", blaster "BLASTER", spread "SPREAD SHOT", rocket "ROCKETS", laser "LASER", rapid "RAPID FIRE".
Other selects: entry North/East/South/West (0-3); hazard none "None", air "Air strikes", heat "Heat marks"; mode adaptive "Adaptive pressure", schedule "Timed waves", layout "Starting enemies only"; doorMode cycle "Follow the door order", random "Random from the door list"; tool place "Place enemies", select "Select / move", erase "Erase enemies"; formation single "Single enemy", row "Horizontal line", column "Vertical line", grid "Grid", ring "Ring".

### 4.2 `ORDINARY_SPAWN_MIXES` (2465-2479)

| Room | Mix `[type, weight, first slot]` | Overrides `[type, slot, every]` |
|---|---|---|
| money | runner 18 from 15, grunt 82 | |
| motor | runner 23, gunner 12, grunt 65 | |
| dead | zrunner 20, zombie 80 | zbrute 12 / 13 |
| rotor | gunner 30, runner 22, grunt 48 | |
| cross | gunner 43, runner 20, grunt 37 | mine 8 / 9 |
| furnace | zrunner 21, zombie 79 | zbrute 6 / 7 |
| last | gunner 20, runner 16, mine 7, zbrute 13, zombie 19, grunt 25 | |
| fanclub | runner 100 | |
| garage | grunt 100 | |
| coldstore | zombie 100 | zbrute 5 / 6 |
| hangar | gunner 40, grunt 60 | |
| offcamera | gunner 100 | mine 2 / 3 |
| coldfeed | zrunner 100 | |
| sponsors | runner 100 | gunner 0 / 3 |

Vehicle overrides come from each room's `vehicles` map (2429-2458) and precede these.

### 4.3 Resulting blueprints (probed; every one: mode adaptive, entry 2, supplies on every 11.5 s, startDelay 0.12, warning 0.5, surge, adaptivePace, avoidPlayer, doorMode cycle, placeholder wave grunt x4 every 5 s from 0 to 30 on the room's doors)

| id | name | arena | colour | weapon | hazard | duration | cap | target | burst | interval | doors | batch | cycle | fixed spawns (zero-based slot / every) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| money | THE MONEY PIT | pit | #69e3d1 | minigun | none | 45 | 58 | 16→30 | 4 | 0.80 | N E S W | 5 | 44 | none |
| motor | MOTOR POOL | motor | #d6b46a | rapid | none | 60 | 68 | 22→38 | 4 | 0.82 | E W | 1 | 66 | jeep 9, tank 20, jeep 31, tank 42, jeep 53, tank 64 |
| dead | DEAD AIR | zombie | #b8d983 | flame | none | 60 | 92 | 32→52 | 6 | 0.76 | N S E W | 1 | 88 | zbrute 12/13 |
| rotor | ROTOR DOME | rotor | #8dcad7 | minigun | air 6.8 | 75 | 74 | 24→42 | 4 | 0.84 | N S | 1 | 78 | helicopter 8, 19, 30, 41, 52, 63, 74 |
| cross | CROSSFIRE | cross | #c3a0e1 | laser | none | 75 | 74 | 24→42 | 4 | 0.85 | E W N S | 1 | 80 | mine 8/9 |
| furnace | THE FURNACE | furnace | #ffa16b | flame | heat 5.2 | 80 | 94 | 32→54 | 6 | 0.78 | E S | 1 | 84 | zbrute 6/7 |
| last | LAST STAND | last | #f2a0ba | rocket | air 6.8 | 90 | 100 | 34→58 | 6 | 0.76 | N E S W | 1 | 96 | jeep 7, helicopter 18, tank 29, jeep 40, helicopter 51, tank 62, jeep 73, helicopter 84, tank 95 |
| fanclub | THE FAN CLUB | fan | #99e4c3 | spread | none | 45 | 54 | 16→28 | 4 | 0.85 | N | 1 | 18 | none |
| garage | SPARE PARTS | motor | #dfc276 | rapid | none | 50 | 60 | 18→32 | 4 | 0.85 | E W | 1 | 20 | jeep 4, tank 14 |
| coldstore | COLD STORAGE | cold | #a2ded6 | flame | none | 50 | 78 | 24→42 | 5 | 0.84 | N S | 1 | 24 | zbrute 5/6 |
| hangar | HANGAR NINE | rotor | #86d2e4 | minigun | none | 60 | 64 | 20→36 | 4 | 0.86 | N E | 1 | 22 | helicopter 3, 12 |
| offcamera | OFF CAMERA | cross | #d8b3eb | laser | none | 60 | 60 | 18→34 | 4 | 0.90 | W | 1 | 22 | mine 2/3 |
| coldfeed | COLD FEED | cold | #91cfdc | flame | none | 65 | 80 | 26→44 | 5 | 0.78 | S W | 1 | 26 | none |
| sponsors | SPONSOR SUITE | fan | #f2d798 | rocket | none | 75 | 86 | 28→48 | 5 | 0.78 | N E S W | 1 | 28 | gunner 0/3 |

Rooms without a hazard still carry `hazardInterval` 6.8. `ENCOUNTERS` (1423-1439) also has `geometry` (75 s, 14→36, cap 88, burst 4, 0.91), which has no blueprint.

### 4.4 Positions and geometry

| Item | Values |
|---|---|
| Arena bounds | x 12-948, y 22-538 (enemy centres further inset by their radius) |
| Player entry points | N (480,113), E (851,280), S (480,445), W (109,280) (same as `placeAtEntry` 2594-2598) |
| Door centres (distance checks) | N (480,16), E (954,280), S (480,544), W (6,280); spawn points N (480,34), E (936,280), S (480,526), W (24,280), +-25 random along the wall (339, 1066-1067) |
| Door markers on the map | N (480,30) 0°, E (940,280) 90°, S (480,530) 180°, W (20,280) 270°; each 88x24 |
| Default formation centre | (480,280) |
| Snap grid | 20 |
| Nudge | 1 (Shift), 20 (snap on), 5 (snap off) |
| Duplicate offset | +-20 each axis |
| Near-entry warning | < 60 units |

## 5. Player-facing text

Verbatim text lives at these lines; the short strings are quoted in sections 3 and 4.

| Where | Lines |
|---|---|
| Header: eyebrow "BMBP / BUILD + PLAY", title "ROOM EDITOR", subtitle "Create rooms. Tune enemy arrivals. Play, watch, and refine.", "← Back" | 9299 |
| Toolbar: "ROOM LIBRARY", "New room", "Duplicate", "Delete", delete confirm | 9300 |
| Tabs "Room", "Layout", "Spawning", "Import / export"; "↶ Undo", "↷ Redo", hint "Ctrl/Cmd+Z · Shift+Z to redo · Ctrl/Cmd+S to save"; Import/export panel ("Take your room with you", its two notes, "Import room file", "Copy current room JSON", "Room JSON", "Import pasted JSON") | 9302 |
| Preview cards: "ROOM PREVIEW", "Lit doors spawn enemies. Gold marks the player entry.", "ARRIVAL TIMELINE", "LAST TEST · RECENT SPAWNS", table heads "Time", "Enemy", "Arrival" | 9303, 9294 |
| Footer buttons "Export", "Save room" / "Save a copy", "Watch spawns", "Play room"; markers "UNSAVED CHANGES", "GAME DEFAULT", "SAVED LOCALLY" | 9304, 9263, 9276 |
| Room tab labels and note "All arenas use the same four-door layout. Room tests start with three lives and Wipe Pocket." | 9264 |
| Spawning tab labels, "Pace + entry doors", the "How adaptive pacing works" explainer, "Enemy mix" note, "Repeating spawn cycle + fixed enemies" note, "Timed waves" note | 9265 (copy verbatim) |
| Row labels, empty-list notes "No fixed enemies. Every spawn uses the weighted mix." and "Add a wave to bring enemies into this room.", "WAVE N", "Duplicate", "Remove wave N", aria labels | 9250-9253 |
| Layout tab: "Starting enemies", intro note, brush labels, buttons, canvas help, warnings, "Select a placed enemy", "Select an enemy…" | 9041, 9047, 9051 |
| Selected-enemy panel and empty hint | 9022 |
| Timeline and summary strings | 9278-9291 |
| Status messages (history, formation, placement, library, save, export, import, copy, test) | 8977, 8987-9000, 9015-9018, 9115, 9126, 9132, 9145-9155, 9158, 9163, 9167, 9177, 9196, 9332-9337, 9341-9342 |
| Validation and parse messages | 9077-9111 |
| Confirms: discard, start test, delete | 9137, 9179, 9300 |
| Entry buttons "Room editor" (title, pause), "Open room editor" (Dev Mode) | 9343-9345 |
| Test bar "Edit room", "Restart"; pause tools "Advance 1 frame", "Advance 1 second", "End test + edit"; end "Back to room editor"; stats text | 9346-9348, 9206 |
| End-screen texts | 9207 |
| In-game: challenge "Clear the room." (2531); door label "FINISH ROOM TEST" (2574); canvas footer "ROOM TEST / SCORES NOT SAVED" (3499); pause meta "ROOM TEST" (8710); schedule caption "No more arrivals. Clear the remaining enemies." (2525) | |

The "How adaptive pacing works" text (9265) states: target ramps early to late; below 55% of target groups gain two and the refill timer shortens to 0.14 s; intervals run at 60% below target and 130% above 130% of target; surges at seconds 8-12 of each 12-second cycle and in the final 10 seconds add six to the target and two to each group; door warnings add to the time between groups; the cap is always respected; pending arrivals stop at the deadline. The rebuild must keep this text true.

## 6. State

| Scope | Field | Type | Notes |
|---|---|---|---|
| Editor session (in memory, per page load) | `rooms` | plan[] | loaded, valid saved rooms |
| | `kept` | unknown[] | stored rows that did not load, written back verbatim |
| | `unreadable` | boolean | library unreadable, saving off |
| | `draft` | plan or null | the room being edited (may be invalid) |
| | `selected` | string | id shown in the library select, default `'money'` |
| | `baseline` | string | JSON of the last loaded or saved draft (`''` for new, duplicate, import) |
| | `returnTo` | `{mode, focus}` or null | where Back goes |
| | `test` | `{plan, watch, paused, log[], total}` or null | the running test |
| | `lastTest` | `{name, total, log[]}` or undefined | shown in the preview |
| | `status` | string | footer status |
| | `storageOK` | boolean | written, never read |
| | `tab` | `'room'`, `'layout'`, `'spawning'`, `'share'` | persists across opens |
| | `undo`, `redo` | plan[] (max 100 undo) | |
| | `historyKey` | string or null | coalescing key |
| | `placed` | int (-1 none) | selected starting enemy |
| | `brush` | `{tool, type, formation, count, spacing, snap}` | |
| | `drag` | `{id, start:{x,y}, x, y}` or null | pointer drag |
| Device (localStorage) | `bmbp-room-editor-v1` | `{version:2, rooms:[plan...]}` | only saved rooms; drafts, brush, tab and tests are not stored |
| Per run (during a test) | `state.devTest = true`, `geoPractice = true`, `state.perk = 'A'`, `state.nukes = 1`, `p.invuln = 1e6` when watching | | the test is a normal run in the `'money'` slot |
| Per room (encounter, all plan-driven rooms) | `state.encounter`: `id, elapsed, duration, pending[{side}], warningT, closed, surge, target, initialCount`; schedule adds `next[]` (per wave, seconds or null) and `queue[{row, at, left, spawned}]` | | plus `state.spawnT`, `state.spawned`, `state.supplyT`, `state.waveDrop`, `circuit.hazardT` |
| Per door | `warn`, `timer` | seconds | set by warnings and spawns |
| Per enemy | placed enemies set `x, y, heading = aim = facing`, `spawn = 0` | | |

Nothing of a test survives into a real run; `resetRun` and `roomEditorEndSession` clear it. Between rooms nothing carries (a test is a single room).

## 7. Controls and input

| Input | Where | Effect |
|---|---|---|
| Ctrl/Cmd+S | anywhere in the editor, even in a field | save (not on key repeat) |
| Ctrl/Cmd+Z; Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z | outside any input, select, textarea or contenteditable | undo; redo (inside a field the browser's own undo runs and becomes a new edit) |
| Delete, Backspace | canvas focused | remove selected enemy |
| Ctrl/Cmd+D | canvas focused | duplicate selected enemy |
| Arrows (Shift for 1 unit) | canvas focused, enemy selected | nudge |
| Left/Right, Home/End | on a tab | previous/next tab with wrap, first, last (roving tabindex) |
| Escape | anywhere, even in a field | Back (close the editor) |
| Tab / Shift+Tab | | focus trapped inside the editor |
| Arrows | on buttons (not fields, not tabs) | spatial focus move (shared menu code) |
| M | outside fields | toggle sound (shared menu code) |
| Pointer primary button | canvas | place / select+drag / erase per tool (`touch-action: none`) |
| Alt+key | | editor shortcuts ignored |

Shortcut handling runs first inside the shared capture-phase menu handler (8770) only while mode is `roomEditor`. During a test all normal play controls apply; Escape or P pauses.

## 8. Sounds and voice lines

The editor UI is silent. Opening it and every confirm stop the current voice, and the music stops outside play mode.
A test start calls `audio.init()` and `audio.resetVoice()`, then `resetRun` resets the music and says `'intro'` ("WELCOME, CONTESTANT!"), and `startWave` says `'wave'` and plays `'go'` right after. Inside the test: first appearance of a jeep, tank or helicopter plays its host line (`'jeep'`, `'tankline'`, `'helicopter'`); floor attacks play `'warning'`; the room clear plays `'clear'` and a gifts host line (`'fanGift'` or `'sponsorGift'`); the finish door plays `'clear'` and the win says `'win'`; a loss plays the death voice. Returning to the editor stops the voice.

## 9. Drawing

The editor is DOM plus inline SVG, drawn over the game canvas; nothing in it depends on `fx` (screen shake and flash settings affect only the test's normal play).

- Overlay: `#roomEditorOverlay`, dialog role, z-index 50, backdrop `#06121ce8`, padding 14. Shell: width `min(1240px,100%)`, height `min(940px, 100dvh - 28px)`, background `#10252e`, border `#557178`, text `#e5eee2`. Header, toolbar (`#0c1c25`), a scrolling workspace (form plus a 300 px sticky preview column; 230 px at <= 900 px; one column at <= 700 px, where the preview cards go two per row), footer (`#0a1b23`).
- Colours: tabs `#b4cac5`, selected tab border `#70e2cc`, text `#95f5df`, background `#19373e`; inputs `#071920` on border `#526c71`, text `#eff4df`, focus outline `#7fefd3`; section titles in the display font 22 px `#e7d8a4`; notes `#abc4bf`; rows `#142d37` on `#3c5760`; details summary `#e0d09b`; preview cards `#0b1e27` on `#49636b`; preview name display font 23 px `#f2de9d`; badge `#88e2c9` on `#4d746e`; status `#acd8c8`; validation `#ffb2a2`; dirty marker `#e6cc88`; primary button `#71ddc0` with text `#082129`; history, layout and wave-tool buttons `#133b98`, text `#f9f5dc`, border `#5270bf`, hover `#234fae` with border `#fff02e`, disabled opacity 0.4; layout warning `#f1cf9e`; canvas background `#071920`, border `#73938b`, crosshair cursor, focus outline `#82f4d4`. Full rules and breakpoints (900, 700 px wide; 500, 560 px tall) at 9210-9240.
- Layout tab open: class `re-layout-open` hides the preview column and the header eyebrow and subtitle, and splits the tab into the map (sticky) and a 300 px control column (245 px at <= 900, stacked at <= 700). Canvas max height `max(130px, 100dvh - 340px)`, 150 px when <= 500 px tall.
- Room map SVG (viewBox 960x560, same coordinates as the game): floor rect (12,22) 936x516, corner radius 6, fill `#102731`, stroke accent 3; grid lines every 40 (x 40-920, y 40-520) in `#29454e` width 1; four door plates (88x24, rotated, letter N/E/S/W in `#071920`, size 20, rotated with the plate) lit in the accent colour when the door spawns (adaptive: `doors`; schedule: union of wave doors; layout: none), else `#47616b`; entry marker circle r 26, fill `#f4da8322`, stroke `#f4da83` dashed "5 4", "P" size 18 `#ffe8a7`; per enemy: tooltip "<Name> <i+1> at x, y", invisible hit circle r 27, facing line length 33 width 3 in the enemy colour, body circle radius `max(15, r)` in the enemy colour with stroke `#071920` width 2 (selected on the canvas: `#fff` width 5), abbreviation bold 14 in `#071920`.
- Test bar: absolute, top 12 px, centred, width `min(640px, 100% - 200px)` (<= 700 px: top 91 px, width `100% - 24px`, 40 px buttons), background `#091d28ed`, border `#607c78`; stats 10 px mono `#b7e6d4`; buttons `#14323a`, border `#65847c`, text `#d8ebdf`.
- Canvas label during tests (shared with Geometry practice, 3499): "ROOM TEST / SCORES NOT SAVED", bold 9 px Courier New, `#83a6c0`, centred 14 px above the bottom safe area, only in play.
- HUD during tests: room title without the "n/9" route stage (7248).
- Title utility row becomes 4 columns (26 units font), 2 columns (20 px) on small screens (9211-9212).
- Watch mode uses spawn protection, so the player sprite blinks (alpha 0.7 on alternate 1/15 s) for the whole test (3265).

## 10. Tuning

The editor range reads no `dv()` keys. Plans feed the shared encounter code, which reads these with the plan value as the default (Dev Mode is off during tests, so tests always use the plan):

| Key | Default | Dev schema (6296-6559) |
|---|---|---|
| `spawn.stop` | false | "Pause enemy arrivals and wave timer", quick tab, helpers group (6334) |
| `spawn.freezeClock` | false | "Wave timer does not advance", rooms tab, Arrival controls (6424) |
| `spawn.rate` | 1 | "Arrival frequency multiplier" 0.1-8 step 0.1 × (6423); divides the 0.14 s refill and the room interval in `devProfile` |
| `spawn.surge` | `plan.surge ?? true` | "Enable timed enemy surges" (6425) |
| `spawn.warning` | `plan.warning ?? 0.5` | "Group warning time" 0.1-3 step 0.05 s (6426); adaptive only (schedule uses `plan.warning` directly) |
| `spawn.supplies` | `plan.supplies ?? true` | "Enable automatic weapon supplies" (6427) |
| `spawn.hazards` | true | "Enable room floor attacks" (6428) |
| `spawn.override` | `'room'` | "Enemy mix override" (6429) |
| `room.<id>.seconds` / `.low` / `.high` / `.cap` / `.burst` / `.interval` | blueprint duration / target[0] / target[1] / cap / burst / interval | "Arrival duration" 1-600 s; "Early target count" 1-150; "Late target count" 1-150; "Maximum active enemies" 1-200; "Base group size" 1-30; "Base group interval" 0.1-15 step 0.05 s (6433-6438), per-room groups on the rooms tab |
| `room.<id>.mix` | `'room'` | "Enemy mix" (6439) |
| `room.<id>.doors` | `'original'` | "Arrival doors": all, ns, ew, north, east, south, west (6440) |
| `room.<id>.gun` | room gun | "First weapon supply" (6442) |
| `room.<id>.supply` | `plan.supplyInterval ?? 11.5` | "Time between weapon supplies" 0.5-120 step 0.5 s (6443) |
| `room.<id>.hazard` | `plan.hazardInterval ?? (heat ? 5.2 : 6.8)` | "Time between floor attacks" 0.5-60 step 0.1 s (6444) |
| `test.healthScale` | 1 | enemy health scale in `spawnEnemy` (off in tests) |

Editor ranges are wider than Dev Mode's for the same values (targets 200 vs 150, burst 50 vs 30, interval 30 vs 15 s, warning 0-5 vs 0.1-3 s).

## 11. Interactions

- Calls out: `ENEMY_SPECS`, `WEAPONS`/`devGunChoices`, `ROOMS`, `SECRETS`, `ENCOUNTERS`; menu kit `menuEl`, `menuButton`, `menuHeader`, `menuNewOverlay`, `menuSnapshot`, `menuRestore`, `menuConfirm`, `menuOverlayFor`, `setOverlay`, `menuSync`; `devOptions`, `devDownload`, `devStatus`, `devSessionAllowed`, `devDisable`, `dev.active`; `recordUUID`, `recordCheckpoint`; `escapeHTML`, `hudText`, `clamp`, `TAU`, `STEP`; run control `resetRun`, `enterCircuitRoom`, `pauseGame`, `update`, `render`, `updateHUD`, `clearInputs`, `hostileCount`; `audio.init/resetVoice/stopVoice`; `navigator.clipboard`, `localStorage`, `TextEncoder`, `structuredClone`.
- Globals written: `state.mode` (`roomEditor`, `play`, `pause`, `title`), `state.devTest`, `state.perk`, `state.nukes`, `state.arcadeInputLock`, `p.invuln`, `circuit.path`, `circuit.edges`, `geoPractice`, `menuUI.practice`, `perkTimer`, end-screen element texts, `#roomEditorPause.disabled`.
- Called by / reads of `roomEditor` elsewhere: `startGame` (1037), `devStart` (6635), `devExit` (6669), `menuHome` (8312) end the session; `spawnEnemy` (1075) traces; `recordBegin` (4324) skips records; `menuSync` (8710) labels the pause meta; `drawCircuitHUD` (7248) hides the route stage; `menuKeydown` (8770) routes shortcuts; `roomDef` (2529-2531), `chooseRoomEnemy` (2544), `portalList` (2574), `startWave` (1078), `startEncounter` (1442), `encounterDoor` (1451), `updateEncounter` (1462), combat step (3121), `updateCircuit` (2685) read plans via `roomSpawnPlan`; `devProfile` (6586) and the Dev schema (6431) read `roomSpawnProfile`.
- Runtime wrappers installed by the editor (9349-9355), outermost of all wrappers because setup runs last:
  1. `setOverlay(name)`: previous chain, then show/hide the editor overlay, `menuSync(name)` again, `roomEditorHUD()`.
  2. `menuOverlayFor(mode)`: `'roomEditor'` maps to `'roomEditorOverlay'` (lets confirms and stepping return to the editor).
  3. `menuBack()`: in the editor, close it; otherwise previous.
  4. `updateHUD(...)`: previous, then `roomEditorHUD()`.
  5. `endRun(...)`: previous (coop 4605, then Dev Mode 6998 wrappers), then `roomEditorHUD()` so the test texts win.
  6. `menuRestart()`: during a test, rerun it; otherwise previous.
  Plus a capture-phase click listener on `#againBtn` that reruns the test and stops the normal "new game" handler (registered after the menu's own capture listener at 8672, which ignores tests). No other code wraps editor functions (`roomEditor*`, `roomSpawnPlan`, `roomMixEnemy`, `roomScheduleStep` are never reassigned). The shared `announce` wrapper (7130-7133) caps every banner at 2.2 s and drops its subtitle, which also applies in tests.

## 12. Bugs, oddities and improvements

Proven bugs:
1. Library warnings never reach the player. `roomEditorRead` sets the "could not be loaded" or "unreadable" status at page load, but the first open calls `roomEditorLoad`, which clears the status before rendering (probed: status empty after opening with one bad row). Show these on open, and list unreadable rows in the library with an export option (today they are invisible but still count toward the 50).
2. The layout canvas and preview freeze while the room is invalid. `roomEditorPreview` returns before redrawing the map, count, list and warnings, so an enemy placed while, for example, the name is empty is added but not drawn (probed: 1 enemy in the draft, 0 markers, badge "0 / 58 placed"). Always draw the layout; validation should only gate Save, Play and Export.
3. Validation messages use internal keys and zero-based slots: "0 must be a whole number between 1 and 4." (target), "from must be a whole number between 0 and 43." for a field shown as slots 1-44, "x must be between 23 and 937.", and "Use at most 30 mix rows." when the field is missing. Report the field label, the row number and one-based slots, and mark the offending field.
4. Every keystroke is its own undo step, because `keyup` clears the coalescing key (probed). Coalesce per field until focus leaves or a short pause.
5. Arrow keys on the canvas with nothing selected move focus to another control (probed). Keep focus on the canvas (or select the nearest enemy).
6. Mix, overrides, targets and waves are validated in modes that ignore them; an error in a hidden section blocks saving a timed-waves or layout room. Validate what the mode uses (keep the other data).
7. "Starting enemies only" with no enemies is valid and the room clears instantly (probed). Require at least one enemy in that mode.
8. "No weapon pickup" removes only the entry pickup; the first supply (2.5 s) is still RAPID FIRE because of `cfg.gun || 'rapid'`. Either label it "No starting pickup" or make the first supply random.
9. The Start-test confirm ("This ends your current run") appears when the editor was opened from Dev Mode on the title screen, where no run exists (`state.lives` is 3 in the title demo).
10. Pasted JSON in the Room JSON box is overwritten by any full render (undo, load, save).
11. Delete does not check for unsaved edits; Duplicate carries unsaved edits into the copy and leaves the original unsaved (acceptable, but say so).
12. The test runs in the Money Pit's slot: the map (Q) shows the real circuit and Money Pit secret clues, the voice scope is `money`, and any code keyed to `'money'` applies. Give tests their own room id and hide the map, or show only the test room.
13. Watch mode is 1,000,000 s of spawn protection, so the player blinks for the whole test. Use a proper invulnerable flag with no blink.
14. "Advance 1 second" runs 60 steps, not one second of game time: hit-stop freezes make it less (0.867 s in a probe). Label it "Advance 60 frames" or step until game time has moved 1 s.
15. Adaptive groups that meet a full cap drop their remaining warned enemies silently, while timed waves queue them. Keep the difference but document it in the explainer, or queue both.
16. `roomEditor.storageOK` is written and never read; `SHIPPED_ROOM_BLUEPRINTS` is always empty. Drop both: in the rebuild the shipped rooms are the data-room rows the editor also writes.
17. The library is read once per page load; two tabs overwrite each other's saves. Re-read before each save or listen for storage events.
18. Number field min/max attributes go stale after changing `cycle` or `duration` until the next full render.
19. The title "Room editor" button is not disabled outside solo play; its refusal message goes to the hidden Dev Mode status line.
20. The summary says "1 starting enemies." (no singular).

Rebuild recommendations (keep every feature and the game-show spirit):
- One room schema in `content/rooms/` (sections 3.1 and 4.3) shared by the circuit, the editor and Dev Mode, with one set of ranges (today the editor and Dev Mode disagree, section 10). Keep reading `bmbp-room` versions 1 and 2 and the `bmbp-room-editor-v1` library; write a new version with a schema number.
- Deterministic simulation: `roomMixEnemy`'s draw, `encounterDoor`'s random door and the spawn offsets must use the run's seeded RNG. The editor test becomes a run config `{kind:'editorTest', room, watch, startPaused}`; frame stepping becomes recorded step commands, so a test is replayable and can be attached to a bug report.
- Keep the test flow: play, watch, inspect start, restart, edit and resume, spawn log, "FINISH ROOM TEST" door, no records.
- Timed waves spawn a whole wave in one step on the same doors (up to the cap), which stacks enemies; consider a short stagger (for example 0.1 s per enemy at a door), noting it changes feel.
- Put the adaptive explainer text next to the numbers it describes, generated from the same constants (0.55, 0.14, 0.60, 1.30, 12 s cycle, surge window 8-12, final 10 s, +6 target, +2 group) so it stays true.
- Accessibility: keep the roving tabs, focus trap, labelled canvas, keyboard nudges and live status regions; announce validation per field.

## 13. Verifier additions

Independent check against `legacy/js/game.js` (every item below was read in the code; nothing here was probed in a browser).

Corrections made inline above: setup call is line 9365 after `menuSetup()` at 9364; `updateEncounter` spans 1460-1499 (consumer range 1441-1499); the heat-mark row uses `rec.time`, and air-mark offsets are uniform random; the door-text parser does not reject every multi-letter token; Duplicate sets the "New room" status and focuses the name field; editor undo/redo is skipped in selects as well as text fields.

Confirmed by spot check (no change needed): all 10 `ENEMY_SPECS` rows (6297); all 14 `ORDINARY_SPAWN_MIXES` rows; every `ENCOUNTERS` value in 4.3 including geometry; blueprint name, theme, colour, gun, hazard, `pattern`, `count` and `vehicles` for all 14 rooms; storage key, `{version:2}` envelope, the 50-room limit counting `kept`; the 250,000-byte limit (UTF-8 via `TextEncoder`, plus `file.size` before reading); 100 undo steps; 80 log rows; formation limits 1-40 / 32-160, the ring and grid probe coordinates (recomputed by hand); snap 20, nudge 1/20/5, duplicate ±20, near-entry 60; every validation range and message; timeline geometry (28..570, `y = 128 - n/cap*100`, dots at `32 + (row%6)*16`, 300-dot limit); door and entry coordinates (339, 2594-2598); Dev schema lines and ranges 6334 and 6423-6444; HUD refresh 0.08 s (8958); `STEP = 1/60` (15); the six wrappers and the Again capture listener (9349-9355, 8672).

### V1. Door-list text parsing (bug, proven by reading)
`el.value.toUpperCase().split(/[\s,]+/).filter(Boolean).map(s=>'NESW'.indexOf(s))` (9309). `indexOf` finds substrings, so "NE" → 0, "ES" → 1, "SW" → 2, "NES" → 0, "ESW" → 1, "NESW" → 0. Typing "NESW" with no separators gives a valid one-door list `[0]` with no warning; "NS", "EW", "WN" and full words give -1 and fail validation. The field is not re-rendered while typing, so it still shows "NESW" until the next full render shows "N". Rebuild: parse one letter per door (or accept only exact single-letter tokens) and report bad tokens.

### V2. Start-test confirm skips lost runs that still have credits (oddity, proven by reading)
The confirm needs `state.lives > 0` (9179). After a loss, `lives` is 0 but `state.continues` may be above 0 ("BACK ON AIR"). Opening Developer tools from the end screen, then "Open room editor" (returnTo mode `dev`), then Play room ends that run with no confirm. Rebuild: ask whenever a real run can still continue.

### V3. Pause note during a test
`pauseGame` (3526) writes `#pauseNote` as `<room name> · <"N seconds of arrivals left." | "Clear the remaining enemies."> · Clear the room.` (the test's `clue` is empty, so the challenge is shown). Frame stepping (`roomEditorStep`) restores the pause overlay through `setOverlay`/`menuSync` but never calls `pauseGame`, so the note (the seconds left) goes stale after "Advance 1 frame/second". Meta and score refresh through `menuSync`.

### V4. Timed-wave HUD after the clock ends
The HUD objective (7216) is `'INCOMING '+ceil(duration-elapsed)+'s'` while the encounter is not closed, else `'<n> LEFT'`. In `schedule` mode the encounter stays open while enemies are queued after the clock, so the HUD reads "INCOMING 0s" until the queue drains (the test bar shows " · N queued"). In `layout` mode it reads "N LEFT" from the start.

### V5. Library read failures
`roomEditorRead` wraps `localStorage.getItem` in the same `try` as the parse, so storage that is blocked at page load is reported as `ROOM_EDITOR_UNREADABLE` ("Your saved rooms could not be read...") and saving stays off for the whole page load, even if storage would accept writes. A stored value that parses to something falsy (`null`, `0`, `""`) counts as an empty library. Only write failures in `roomEditorPersist` give "Browser storage is unavailable or full...". (The status is then cleared on first open anyway, bug 1.)

### V6. Test plan snapshot vs. live draft
`roomEditorRun` stores `roomEditorClone(plan)` in `roomEditor.test.plan`. Editing the draft while a test is paused behind the editor ("Edit room", pause "Room editor") does not change the running test: Back resumes the old plan, and the test-bar "Restart", pause "Restart run" and end-screen "RESTART ROOM TEST" all rerun the old snapshot with its old `watch`/`paused` flags (an Inspect-start test restarts paused again). Only "Play room", "Watch spawns" or "Inspect start" apply the edits (no confirm while a test exists). `lastTest` is snapshotted on every `roomEditorOpen` while a test exists and on `roomEditorReturn`.

### V7. Positions are whole units once touched
`roomEditorPosition` rounds with `step = 1` when snap is off, so formation points, drags, nudges, duplicates and a type change (re-clamp) all store integers. Validation only range-checks `x`/`y` (not integer), so imported or typed fractional positions are kept until the enemy is moved. The map skips a marker whose `x` or `y` is not finite (for example a cleared X field, which is NaN); validation then fails anyway.

### V8. Door flashes on spawn
Besides the warnings in 3.4 and 3.7, every door arrival (`spawnEnemy` with no placement, 1069) sets that door's `timer = 0.8` and `warn = 0.35`; placed starting enemies do not touch the doors. At room start `startWave` sets `warn = 1.5` on the lit doors (not `schedule`), and `layout` then zeroes them.

### V9. Keyboard details
- Editor shortcuts test `e.code` (physical keys `KeyS`, `KeyZ`, `KeyY`, `KeyD`, `Delete`, `Backspace`, arrows), so on AZERTY/QWERTZ layouts Ctrl+Z/Y/S/D follow the key position, not the printed letter. Tab keys (Left/Right/Home/End) use `e.key`.
- On the canvas, Delete/Backspace and Ctrl/Cmd+D are swallowed (preventDefault + stopImmediatePropagation) even with nothing selected; only arrows fall through (bug 5).
- Inside the editor, a held Enter or Space outside fields is swallowed (shared rule), and Enter on a non-button target (canvas, log) is prevented and does nothing.
- Tab traps use `menuFocusables(overlay)`: enabled buttons, links, inputs, selects, textareas, `summary`, and `[tabindex]` elements with `tabIndex >= 0` that are visible and not inside `[hidden]`/`[inert]`. The hidden file input (`tabindex=-1`) is excluded; the canvas and the spawn log (`tabindex=0`) are included.

### V10. Small UI facts not listed above
- Tab changes scroll the workspace (`.re-scroll`) to the top only when the tab actually changes; a tab click calls `roomEditorSetTab` without the focus flag (only the browser's own click focus applies), while Left/Right/Home/End on a tab move focus to the new tab. Unselected tabs have `tabIndex = -1`, so Tab visits only the selected one.
- Layout-canvas markers have `cursor: grab`; markers in the preview map (`#reArena`, aria-label "Room entry doors and player start") carry no `data-re-enemy` and ignore the pointer (the pointer handler only acts inside `#reLayout`).
- Test bar: `#reTestBar` is appended to `#screenWrap` with z-index 12, flex-wrapped, stats span `#reTestStats`; buttons `#reTestEdit`, `#reTestRestart`. Pause tools `#rePauseTools` (`#reTestFrame`, `#reTestStep`, `#rePauseReturn`) are appended to `#pauseOverlay .menu-body`; `#reEndEdit` to `#endOverlay .menu-result-actions`.
- At <= 700 px wide the overlay padding is 0 and the shell fills `100dvh` with no border or radius; at <= 500 px tall the subtitle hides and the preview column stops being sticky.
- Import returns before the discard confirm resolves; cancelling the confirm leaves the draft untouched and shows no status. The file input value is cleared after every attempt so the same file can be chosen again.
- `roomEditorRender` returns silently if the draft is null or the form is missing; `roomEditorPreview` hides `#reAdaptive` unless mode is `adaptive` and `#reSchedule` unless `schedule`, so in `layout` mode only the top grid (mode, duration, cap, warning) is shown on the Spawning tab, although duration and warning do nothing in that mode.

### V11. Additional bugs and oddities for section 12
21. Door-list parsing accepts "NESW" as North only (V1).
22. Lost runs with credits left are ended without the Start-test confirm (V2).
23. Pause note goes stale during frame stepping (V3).
24. "INCOMING 0s" while timed-wave enemies are still queued (V4).
25. Blocked storage at load is reported as an unreadable library and disables saving for the session (V5).
26. The Spawning tab shows Arrival duration and Door warning in "Starting enemies only" mode, where they have no effect (V10).
