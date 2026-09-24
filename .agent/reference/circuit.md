# Circuit: room catalogue, route, doors, secrets and the map

Source: `legacy/js/game.js` lines 2404-2763 (plus the pieces it depends on, cited inline).
All line numbers refer to `legacy/js/game.js` unless another file is named.

## 1. Purpose

The circuit is the run's backbone: the catalogue of every room and secret room, the shared spawn plan that ordinary rooms use, the route (9 normal levels in fixed order), door portals and travel between rooms, per-room run records, the secret-room challenges (judged once when a parent room clears), prize rooms and lounges, the "use a door" idle reminder, the per-frame circuit step (room timer, floor hazards, secret check, doors), the pause-menu circuit map, the room floor overlay, and the in-world exit markers.

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| Themed-room secret rules (`X_SECRET_RULES`) | 2396-2402 | spread into `SECRET_RULES`; outside the range but part of it |
| `SECRET_RULES` (18 rules) | 2404-2419 | clue text verbatim here |
| `ROOMS` catalogue (18 rows) | 2420-2440 | one row per line: powder 2421, haunted 2422, paint 2423, drift 2424, train 2425, robotron 2427, tilt 2428, money 2429, motor 2430, dead 2431, rotor 2432, cross 2433, furnace 2434, gauntlet 2435, geometry 2436, last 2437, vault 2438, house 2439 |
| `ROOMS.halo`, `SECRETS.reclaimer` (added later) | 5784-5785 | 19th room and 18th secret |
| Runtime text overrides for tilt/gauntlet | 7701-7703 (inside `refineSetup`, 7673) | replace `challenge`/`spawn` strings |
| `SECRETS` catalogue (17 rows) | 2442-2461 | fusebox 2443 … winners 2460 |
| `ORDINARY_SPAWN_MIXES` | 2462-2479 | comment 2462-2464 explains row shapes |
| Editor option lists | 2480-2484 | enemies, arenas, doors, tabs, bounds |
| `SHIPPED_ROOM_BLUEPRINTS`, `ROOM_BLUEPRINTS` | 2485-2496 | default plan per ordinary room |
| `ROOM_EDITOR_KEY`, `roomEditor` state | 2497-2498 | editor itself lives at ~8970-9360 |
| `roomSpawnPlan`, `roomSpawnProfile` | 2499-2500 | |
| `roomMixEnemy` | 2501-2507 | slot/override/weight pick |
| `roomScheduleStep` | 2508-2526 | "schedule" plan mode |
| Circuit globals | 2527 | `circuit, mapReturn, mapSelection, abandonedRides` |
| `roomDef` | 2528-2534 | effective room definition |
| `roomRecord` | 2535 | per-room run record |
| `initCircuit` | 2536-2541 | circuit start |
| `chooseRoomEnemy` | 2542-2547 | enemy choice incl. dev overrides |
| `conditionMet`, `clueStatus`, `checkSecret` | 2548-2571 | secret conditions and clue text |
| `portalList`, `hasOpenDoor`, `doorReached` | 2572-2585 | doors |
| `clampPlayerToRoom` | 2586 | keeping players inside |
| `checkDoors`, `placeAtEntry` | 2588-2599 | |
| `enterCircuitRoom` | 2600-2622 | entering rooms |
| `finishRoom`, `finishPrizeRoom`, `startSecretPrizes` | 2623-2644 | |
| `exitIdleAllowed`, `exitIdlePrompt`, `updateExitIdle` | 2645-2675 | exit reminders |
| `updateCircuit` | 2676-2689 | the circuit step |
| `openMap`, `closeMap` | 2690-2701 | |
| `escapeHTML` | 2702 | |
| `drawCircuitMap`, `updateMapDetail`, `selectMapRoom` | 2703-2732 | map screen |
| `paintRoomFloor` | 2733-2750 | room floor overlay |
| `drawCircuitWorld` | 2751-2763 | abandoned rides + exit chevrons |
| Related, outside range | `ENCOUNTERS` 1423-1439, `startEncounter` 1441-1447, `encounterDoor` 1450-1458, `updateEncounter` 1460-1499, `startWave` 1077-1087, `clearWave` 1088-1097, `transition` 1098-1104, `startVault` 1105-1134, `makeFloor` 323-337, `doors` 339, `BOUNDS` 15, phase switch 3114-3160, transition card 7271-7275, `CIRCUIT_ROUTE`/`circuitMain`/`circuitNext` 7447-7450, map wrappers 4606-4607 & 7465, `menuMapDetails` 8604-8611, map CSS `legacy/css/circuit.css`, map markup `legacy/index.html` line 106 |

## 3. Mechanics

### 3.1 The route and room classes

- `CIRCUIT_ROUTE` (7448) = `money, motor, dead, rotor, cross, furnace, last, vault, house` (9 levels, frozen).
- `circuitMain(id)`: `id` if on the route; else the secret's parent if that parent is on the route; else `null`.
- `circuitNext(id)`: for a secret room, its parent; else the next route id, `'finish'` after `house`; `null` for rooms off the route (themed rooms, geometry).
- Themed rooms (`geometry, gauntlet, tilt, robotron, halo, powder, haunted, paint, drift, train`, set `THEMED_ROOMS` line 375) are **not on the route**. They are reached only through practice, Dev Mode tests or the dev "play all maps" tour. Their secret rooms work the same way inside those tests.
- Room kinds (`cfg.kind`) and what starts on first entry (`enterCircuitRoom`, 2611-2619):

| kind | rooms | start call | area owner |
|---|---|---|---|
| `experiment` | powder, haunted, paint, drift, train | `xInit()` | themed rooms |
| `halo` | halo | `hStart()` | Ringfall |
| `robotron` | robotron | `rStart()` | Robotron |
| `tilt` | tilt | `tStart()` | Tilt |
| `gauntlet` | gauntlet | `gStart()` | Gauntlet |
| `bonus` | vault | `startVault()` | vault |
| `boss` | house | `startBoss()` | boss |
| `secretBonus` | fusebox, lostfound, backlot, observatory, mailcar, coinreturn, relicvault, goldroom | `startSecretPrizes()` | circuit |
| `lounge` | sanctuary, winners, reclaimer | `startSecretPrizes()` | circuit |
| (none) | money, motor, dead, rotor, cross, furnace, last, geometry, and secret combat rooms fanclub, garage, coldstore, hangar, offcamera, coldfeed, sponsors | `startWave(state.round)` | waves/encounters |

### 3.2 Effective room definition: `roomDef(id = circuit.current)` (2528-2534)

1. `original = ROOMS[id] || SECRETS[id] || ROOMS.money`.
2. `plan = roomSpawnPlan(id)`. If a plan exists, return a copy of `original` with: `name = plan.name`, `short = plan.name.replace(/^THE /,'').slice(0,24)`, `theme = plan.arena`, `color = plan.color`, `gun = plan.weapon==='none' ? null : plan.weapon`, `hazard = plan.hazard==='none' ? null : plan.hazard`, `pattern = plan.doors`, `count = plan.cycle`. (With default blueprints these equal the catalogue values; e.g. `short` of THE MONEY PIT becomes `MONEY PIT`, THE FURNACE becomes `FURNACE`, THE FAN CLUB becomes `FAN CLUB`.)
3. Room-editor test (`roomEditor.test` set and `id==='money'`): `secret = null`, `clue = ''`, `challenge = 'Clear the room.'`.
4. Dev Mode active: `gun = dv('room.<id>.gun', base.gun)`; `pattern` = `{all:[0,1,2,3], ns:[0,2], ew:[1,3], north:[0], east:[1], south:[2], west:[3]}[dv('room.<id>.doors','original')]` or `base.pattern` when `original`.

`roomSpawnPlan(id)` returns `roomEditor.test.plan` when an editor test is active, `id==='money'` and the session is solo (`devSessionAllowed()`); else `ROOM_BLUEPRINTS[id]` or `null`. `roomSpawnProfile(id)` returns `{seconds: plan.duration, target, cap, burst, interval}` from the plan, else `ENCOUNTERS[id]`, else `ENCOUNTERS.money`.

Door sides everywhere: 0 = north, 1 = east, 2 = south, 3 = west.

### 3.3 The shared spawn plan (blueprints)

`ROOM_BLUEPRINTS` (2488-2496) is built once from `ORDINARY_SPAWN_MIXES` (14 ids: the 7 ordinary route rooms and their 7 combat secrets). For each id, with `r = ROOMS[id]||SECRETS[id]` and `e = ENCOUNTERS[id]`:

```
{ id, source:id, initialEnemies:[], name:r.name, arena:r.theme, color:r.color,
  weapon:r.gun||'none', entry:2, hazard:r.hazard||'none',
  hazardInterval: r.hazard==='heat' ? 5.2 : 6.8, supplies:true, supplyInterval:11.5,
  mode:'adaptive', duration:e.seconds, cap:e.cap, target:[...e.target], burst:e.burst,
  interval:e.interval, startDelay:.12, warning:.5, surge:true, adaptivePace:true,
  doors:[...r.pattern], doorMode:'cycle', doorBatch: id==='money' ? 5 : 1,
  avoidPlayer:true, cycle:r.count,
  mix: s.mix → {type, weight, from},
  overrides: [ ...r.vehicles → {type, at:Number(slot), every:0},
               ...s.overrides → {type, at, every} ],
  waves:[{at:0, every:5, until:Math.min(30,e.seconds), type:'grunt', count:4, doors:[...r.pattern]}] }
```

If `SHIPPED_ROOM_BLUEPRINTS[id]` exists (it is `{}` today) the shipped object replaces the default: `{initialEnemies:[], ...shipped, id, source:id}`.

Plan modes: `adaptive` (default: `updateEncounter`'s adaptive pacing, not in this range), `schedule` (timed `waves` rows via `roomScheduleStep`), `layout` (only `initialEnemies`; the encounter starts closed with duration 0). `waves` is only read in `schedule` mode, so the default grunt row is inert. `entry` is read only by the editor's test runner (9185). Validation limits for edited plans are in `roomEditorClean` (9078-9105): `id` text ≤64 matching `/^[a-z0-9][a-z0-9-]*$/`; `source` null or a `ROOM_BLUEPRINTS` key; `name` ≤48 chars (trimmed, non-empty); `arena` a `ROOM_EDITOR_ARENAS` key; `color` `#rrggbb`; `weapon` `none` or a `WEAPONS` key; `entry` integer 0-3; `hazard ∈ {none, air, heat}`; `hazardInterval` .5-60; `supplies` boolean; `supplyInterval` .5-120; `mode ∈ {adaptive, schedule, layout}`; `duration` 1-600; `cap` integer 1-200; `burst` integer 1-50; `interval` .1-30; `startDelay` 0-30; `warning` 0-5; `surge`, `adaptivePace`, `avoidPlayer` booleans; `doors` 1-16 sides each 0-3; `doorMode ∈ {cycle, random}`; `doorBatch` integer 1-50; `cycle` integer 1-1000; `target` two integers 1..cap (adaptive) or 1..200; mix ≤30 rows (`type` a `ROOM_EDITOR_ENEMIES` key, `weight` 0-1000, `from` integer 0..cycle-1; at least one row with weight > 0 and `from` 0); overrides ≤64 rows (`at` integer 0..cycle-1, `every` integer 0..cycle); waves ≤40 rows (`at` 0..duration in schedule mode else 0..600, `every` 0-600 and 0 or ≥ .1, `until` at..limit, `count` integer 1-200, `doors` as above); ≤10,000 scheduled enemies in total; ≤200 initial enemies and no more than `cap`, each clamped inside `ROOM_EDITOR_BOUNDS` by its radius, `facing` 0-360 (default 0). Error texts are player-facing in the editor (e.g. `At least one enemy mix row needs positive weight starting at slot 1.`).

### 3.4 Enemy choice

`chooseRoomEnemy(id, index)` (2542-2547), called by `updateEncounter` with `index = state.spawned - (wave.initialCount||0)`:

1. `forced = dv('spawn.override','room')`; if that is `'room'`, `forced = dv('room.<id>.mix','room')`. If `forced !== 'room'` and `ENEMY_SPECS[forced]` exists and the type is allowed in this room, return it. Allowed: themed-room enemy types only in their own room (`X_SPECS` types only when `X_ENEMY_THEME[type]===id`; `GEO_SPECS` only in `geometry`; `T_SPECS` only in `tilt`; `R_SPECS` only in `robotron`; `H_SPECS` only in `halo`); ordinary types anywhere. **Gauntlet types (`G_SPECS`: gGrunt, gGhost, gDemon, gLobber, gSorcerer, gDeath, gGenerator, gWarden) have no guard**, and they are in both `ENEMY_SPECS` and the `DEV_NAMES` choice list, so a dev override can force them (even the Hollow King `gWarden`) into any room that uses `updateEncounter`.
2. `n = Math.random()` (drawn whenever step 1 did not return, even for geometry or the plain-grunt fallback, which ignore it).
3. With a plan: `roomMixEnemy(plan, index, n)`.
4. Without a plan: `geometry` → `chooseGeoEnemy(index)`; anything else → `'grunt'`.

`roomMixEnemy(plan, index, n)` (2501-2507):

1. `slot = index % plan.cycle`.
2. The first override row (list order: vehicle rows first, then mix overrides) with `slot >= at` and (`every>0 ? (slot-at) % every === 0 : slot === at`) wins; return its type.
3. `pool` = mix rows with `weight > 0` and `slot >= from`; `total` = sum of weights. Walk the pool accumulating `threshold += weight`; return the first row where `n*total < threshold`.
4. Fallback: last pool row's type, or `'grunt'`.

Resulting per-cycle composition (forced slots are exact; random slots are expected values):

| room | cycle | forced slots | random slots → expected |
|---|---|---|---|
| money | 44 | none | 44 → grunt 38.8, runner 5.2 (slots 0-14 grunts only) |
| motor | 66 | jeep 3 (9,31,53), tank 3 (20,42,64) | 60 → grunt 39, runner 13.8, gunner 7.2 |
| dead | 88 | zbrute 6 (12,25,38,51,64,77) | 82 → zombie 65.6, zrunner 16.4 |
| rotor | 78 | helicopter 7 (8,19,30,41,52,63,74) | 71 → grunt 34.1, gunner 21.3, runner 15.6 |
| cross | 80 | mine 8 (8,17,…,71) | 72 → gunner 31, grunt 26.6, runner 14.4 |
| furnace | 84 | zbrute 12 (6,13,…,83) | 72 → zombie 56.9, zrunner 15.1 |
| last | 96 | jeep 3, helicopter 3, tank 3 (7,18,29,…,95) | 87 → grunt 21.8, gunner 17.4, zombie 16.5, runner 13.9, zbrute 11.3, mine 6.1 |
| fanclub | 18 | none | 18 runners |
| garage | 20 | jeep (4), tank (14) | 18 grunts |
| coldstore | 24 | zbrute 4 (5,11,17,23) | 20 zombies |
| hangar | 22 | helicopter 2 (3,12) | 20 → grunt 12, gunner 8 |
| offcamera | 22 | mine 7 (2,5,…,20) | 15 gunners |
| coldfeed | 26 | none | 26 zrunners |
| sponsors | 28 | gunner 10 (0,3,…,27) | 18 runners |

The slot counter wraps, so a long room repeats its cycle (money's first 15 slots are grunt-only again after each 44 spawns).

Door choice for adaptive spawns is `encounterDoor(index)` (1450-1458, waves area): side = `pattern[doorMode==='random' ? irnd(0,len-1) : floor(index/doorBatch) % len]`; if `avoidPlayer !== false`, the pattern has more than one door and the player is within 92 units of that door, pick `other[index % other.length]` among pattern doors at least 150 units from the player. Money's `doorBatch 5` sends 5 consecutive arrivals through each door in turn (N, E, S, W).

### 3.5 The schedule step: `roomScheduleStep(wave, plan)` (2508-2526)

Called from `updateEncounter` when `plan.mode==='schedule'` (after `wave.elapsed` advanced, capped at `wave.duration`). `wave.next[i]` starts at `plan.waves[i].at` and `wave.queue = []` (`startEncounter`, 1441-1447).

1. `live = hostileCount()` (enemies not dead and not claimable).
2. For each wave row `i`: while `next[i] !== null && next[i] <= elapsed + 1e-7`: queue a batch `{row:i, at:next[i], left:row.count, spawned:0}`; then `next[i] = next[i] + row.every` if `row.every > 0` and that value `<= row.until + 1e-7`, else `null`.
3. If `next[i] !== null` and `next[i] - elapsed <= plan.warning`, every door in `row.doors` gets `warn = max(warn, .1)` and `timer = max(timer, .4)` (opens the door and lights it).
4. New batches are sorted by `at`, then by row index, and appended to `wave.queue`.
5. While the queue is not empty and `live < plan.cap`: take the head batch; `side = row.doors[batch.spawned % row.doors.length]`; `spawnEnemy(row.type, side)`; `state.spawned++`, `live++`, `batch.spawned++`, `batch.left--`; drop the batch when `left` hits 0. (Schedule mode ignores the mix and overrides.)
6. When `elapsed >= duration - 1e-7` and the queue is empty: `wave.closed = true`, caption `No more arrivals. Clear the remaining enemies.` for 4 s.

### 3.6 Circuit start: `initCircuit(demo)` (2536-2541)

Called at the end of `resetRun` (1031), both for the title demo (`demo=true`) and a real run.

- `circuit = {mode:'circuit', current:'money', records:{}, path: demo ? [] : ['money'], edges:[], entry:2, travel:null, doorLock:.8, hazardT:4, roomsCleared:0}`.
- `abandonedRides = []`; `roomRecord('money').visited = !demo`; `mapSelection = 'money'`.
- Real run: `makeFloor('pit')`, `paintRoomFloor()`.
- The Money Pit is **not** entered through `enterCircuitRoom`. After the perk choice, the contestant entrance (1520-1537, arcade area) runs for 4.6 s, then calls `placeAtEntry(3)` (the player arrives at the west door) and `startWave(0)`.
- Geometry practice (925, 1034), dev tests (6641) and editor tests (9185) call `enterCircuitRoom(...)` directly and then reset `circuit.path=[id]`, `circuit.edges=[]`.

### 3.7 Doors and portals

`portalList()` (2572-2581) is the single source of open exits. It returns `[]` unless `circuit` exists and `state.phase ∈ {exit, bonusEnd, secretExit, victoryExit}`. Otherwise, in priority order:

1. Room-editor test: `[{side:0, to:'finish', label:'FINISH ROOM TEST', kind:'route'}]`.
2. Dev tour active: `[{side:0, to:next, label: next==='finish' ? 'FINISH MAP TOUR' : 'NEXT TEST: '+roomDef(next).short, kind:'route'}]` with `next = devTourNextId()`.
3. In a secret room: `[{side:2, to:cfg.parent, label:'RETURN: '+ROOMS[cfg.parent].short, kind:'return'}]` (south door).
4. Otherwise: route door `{side:0, to: circuitNext(id)||'finish', label, kind:'route'}` with label `END ROOM TEST` (room not on the route), `CASH OUT` (next is finish), else `NEXT: ` + `roomDef(next).short`. Plus, if the room has a secret, `secretUnlocked` and not `secretVisited`: `{side:3, to:cfg.secret, label: roomDef(cfg.secret).short, kind:'secret'}` (west door).

The intermission phase (choosing a sponsor gift) has no portals; choosing the gift (2841) sets phase `exit`/`secretExit` and `circuit.doorLock = .6`.

`hasOpenDoor(side)` = some portal on that side. `doorReached(side)` (2583-2585), using the door centres from `doors` (339: N (480,16), E (954,280), S (480,544), W (6,280)) and `BOUNDS = {l:12, r:948, t:22, b:538}`:

| side | condition |
|---|---|
| 0 north | `p.y <= 26` and `|p.x - 480| < 36` |
| 1 east | `p.x >= 944` and `|p.y - 280| < 36` |
| 2 south | `p.y >= 534` and `|p.x - 480| < 36` |
| 3 west | `p.x <= 16` and `|p.y - 280| < 36` |

The player must walk into the wall inside a 72-unit gap centred on the door.

`checkDoors(dt)` (2588-2593): `doorLock = max(0, doorLock - dt)`; return while `doorLock > 0`, the player is dead (`p.deadT > 0`) or out of lives; else the first portal whose side is reached calls `transition(port.to, port.side)`.

`transition(to, side)` (1098-1104): re-validates (portal exists with that side and target, the side is reached, mode is play); sets `circuit.travel = {to, entry}` with `entry = 3` when leaving a secret room for its parent (arrive at the parent's west, secret door) else `(side + 2) % 4` (leave north, arrive south); stops the announcer; clears sponsor gifts, flames, shot lines, bullets, enemy bullets, enemies and hazards; clears inputs; `state.phase = 'transition'`, `phaseT = 0`, `state.transitionTo = to`; plays `clear`.

During `transition` the player does not update and items are not collected. After `phaseT > 1.25` the phase switch (3130-3132) calls `enterCircuitRoom(travel.to, travel.entry)` and clears `circuit.travel`. The HUD draws the "NEXT ON BMBP" card meanwhile (7271-7275).

### 3.8 Placing players: `placeAtEntry(side)` (2594-2599)

- `circuit.entry = side`, `circuit.doorLock = 1` (1 s before any door can be used).
- Position: fixed-layout rooms use `N (480,113)`, `E (851,280)`, `S (480,445)`, `W (109,280)`. Adaptive rooms (`adaptive.kind` set: halo, robotron, tilt) use `N (480, t+35=57)`, `E (r-35=913, 280)`, `S (480, b-35=503)`, `W (l+35=47, 280)`.
- A ridden vehicle is moved to the player and its velocity zeroed.
- `p.invuln = max(p.invuln, 2.5)`.
- Co-op wrapper (4583-4587): every connected player is placed; an out player (`lives <= 0`) is revived first with 1 life, clean inventory, no vehicle, radius 10 and fresh invulnerability; players are then spread `(i - (n-1)/2) * 32` units along the wall (x for N/S, y for E/W).

### 3.9 Keeping players inside

`clampPlayerToRoom()` (2586) clamps `p.x` to `[12, 948]` and `p.y` to `[22, 538]`. Called after every player move (2882); right after it, `updatePlayer` zeroes a ridden vehicle's `vx` (or `vy`) when the clamp changed that axis, so a vehicle stops dead against a wall. Themed rooms move first through their own movers (`xMove`, `hMove`, `gMove`) and then hit the same clamp; co-op clamps other players to the same box (4661). Floor paint is decoration only: there are no hidden collision walls in ordinary rooms.

### 3.10 Entering a room: `enterCircuitRoom(id, entrySide = 2)` (2600-2622)

Exact order:

1. `id === 'finish'` → `endRun(true)` and stop.
2. Close any rule briefing (`state.roomBriefing = null`) and the contestant entrance.
3. `from = circuit.current`, `cfg = roomDef(id)`, `record = roomRecord(id)`, `returning = record.cleared`.
4. Leaving themed state: in Ringfall and going elsewhere → `hLeave()`; in Paint the Town and going elsewhere → `inkLeave()`; target not a themed experiment room → `state.experiment = null`.
5. `circuit.current = id`; `themePerkTransition(from, id)` (starting perks off in themed rooms, restored after); clear every player's `hPickupSpot`; `resetGeometry(cfg.theme==='geometry')`; `state.encounter = null`; `circuit.entry = entrySide`; `circuit.hazardT = 4`; push `id` to `circuit.path` and `[from, id]` to `circuit.edges`.
6. Secret room: `roomRecord(parent).secretVisited = true`; `recordTeamSet('secrets', id)` (lifetime records).
7. `record.visited = true`; `state.phaseT = 0`; `state.round = (cfg.tier || ROOMS[cfg.parent]?.tier || 1) - 1`.
8. Empty `enemies, bullets, enemyBullets, pickups, particles, floaters, hazards, explosions, decals, flames, shotLines, sponsorGifts`; `boss = null`. (`abandonedRides` are kept; each remembers its room.)
9. `clearInputs()`, `makeFloor(cfg.theme)`, `paintRoomFloor()`, `placeAtEntry(entrySide)`. Returning to a cleared themed room restores it: gauntlet `gInit(true)`, tilt `tInit(true)`, robotron `rInit(true)`, halo `hInit(true)`, experiment `xInit(true)`.
10. All doors: `timer = warn = open = 0`.
11. Returning: `state.giftChosen = record.gift`; phase = `victoryExit` (house), `bonusEnd` (vault), `secretExit` (a secret), else `exit`; `announce('BACK TO '+cfg.short, 'Use the north door to continue.', '', 2, 'NORTH TO CONTINUE / Q FOR MAP')`. First visit: dispatch by kind (table in 3.1).
12. First visit: `arcadeShowRules(id)` (shows a 4.5 s paused rule card only for themed rooms and their secrets).
13. Dev tour hook `devTourEntered(id)`; `updateHUD(true)`.

`state.round` feeds the sponsor name on gifts and the HUD round label. Clear bonus in `clearWave` is `tier * 2500` (secret rooms use the parent's tier).

### 3.11 The circuit step: `updateCircuit(dt)` (2676-2689)

Runs every simulation step in `play` mode, from `update` (3113) after `updateEffects` and `updateExpansion` and before the phase switch. It does nothing during the entrance, the rule card or a hit-freeze (those return earlier in `update`, 3089-3094). Order:

1. Room clock: if the room is not cleared, phase is `combat` or `boss`, and (not a themed experiment room, or its `ready` countdown is ≤ 0): `rec.time += dt`.
2. Floor hazards: only in phase `combat`, when `cfg.hazard` is set and `dv('spawn.hazards', true)`. `circuit.hazardT -= dt`; at ≤ 0:
   - `heat` (furnace): 3 marks at x = 240, 480, 720; y = 185 if `floor(rec.time/5)` is odd, else 375 (the row alternates every 5 s of room time); radius 48.
   - `air` (rotor, last): 2 marks, each at `x = clamp(p.x + rnd(-95,95), 150, 810)`, `y = clamp(p.y + rnd(-65,65), 135, 421)`; radius 35.
   - Each mark: `{x, y, r, t:1.65, max:1.65, dead:false}` pushed to `hazards`; play `warning`; `hazardT = dv('room.<id>.hazard', plan.hazardInterval ?? (heat ? 5.2 : 6.8))`. First strike 4 s after entering (`hazardT = 4`).
   - Resolution (`updateEffects`, 3076): when `t <= 0` the mark explodes (`explode(x, y, r, '#fc99a1')`, which plays `boom` and shakes by `min(8, r/14)`), leaves a scorch decal, and calls `hitPlayer()` (25) if the player is within `r` and is not flying a helicopter (co-op: `coopAreaHit`).
3. Themed room steps: `xStep`, `hStep`, `rStep`, `tStep`, `gStep` for the active one.
4. `checkSecret()`.
5. `checkDoors(dt)`.
6. `updateExitIdle(dt)`.

### 3.12 Room records and what the secret rules read

`roomRecord(id = circuit.current)` creates on first read:
`{visited:false, cleared:false, gift:false, secretUnlocked:false, secretVisited:false, kills:0, vehicles:0, air:0, fire:0, chain:0, wipes:0, deaths:0, damageHits:0, continues:0, score:0, prizes:0, time:0}`.

Fields added later by other code: `secretChecked` (checkSecret), `vaultPerfect`, `vaultSecondsLeft` (finishPrizeRoom), `livesAtDefeat` (house boss defeat, 1316), `xSummary`, `xReturn` (themed rooms, 2127-2128), `gChests`, `gSummary` (gauntlet, 4773/4792), `tCircuits`, `tCircuit`, `tSummary` (tilt, 5247/5314), `rSaved`, `rSummary` (robotron, 5498/5622), `hMarines`, `hBoss`, `hSummary` (halo, 5853/5883/6132).

Writers of the shared counters:

| field | written by | rule |
|---|---|---|
| kills, chain, vehicles, air, fire | `creditEnemy` (2784) | every credited enemy (kill or vehicle boarding) while mode is play: `kills++`; `chain = max(chain, state.chain)`; `vehicles++` for `VEHICLE_TYPES` (jeep, helicopter, tank; 932); `air++` for helicopter; `fire++` for a type starting with `z` (zombie, zrunner, zbrute) with `killedBy === 'fire'`. `state.chain` is the live streak: +1 per credit, `chainT = 2.4` s, and it resets to 0 when `chainT` runs out, on a life lost, and at `startWave`; so an 80-kill chain means 80 credits with no gap over 2.4 s |
| score | `addScore` (1038) | every point scored while in play in this room, including the clear bonus |
| prizes | `collect` (1228), gauntlet collect (4788) | every pickup collected |
| damageHits | `hitPlayer` (1328-1330) | real impacts while not cleared, mode play, lives > 0, alive (`deadT <= 0`), not invulnerable / timed-protected / god, not in Ringfall's dying state (`p.hDying`), `amount > 0`, phase combat/boss/intro/bossIntro (Ringfall: only combat with `ready <= 0`); shields and vehicle armour still count. `hitPlayer` returns before counting while the player is mid tactical roll (`p.rollT > 0`) or input is blocked by the arcade layer (`arcadeInputBlocked()`) |
| deaths | `hitPlayer` (1331) | every life lost |
| wipes | `detonateWipe` (1139) | a wipe used in combat/boss/bossIntro |
| continues | `continueGame` (1333) | a continue used in this room |
| time | `updateCircuit` | see 3.11 |

Co-op: records belong to the team (one shared `circuit`), so any player's hit, death or wipe fails the secret.

### 3.13 Secret conditions: `conditionMet`, `checkSecret`, `clueStatus`

`conditionMet(id)` (2548-2552) is true only if a rule exists and: `cleared`, `deaths === 0`, `wipes === 0`, `continues === 0`, `damageHits <= rule.maxHits`, (`!rule.seconds` or `time <= seconds + 1e-7`), and `rule.met(record)`.

`checkSecret()` (2562-2571), called every circuit step and by some themed rooms: only for route/catalogue rooms (`ROOMS[current]`) whose `roomDef().secret` is set; only once the room is cleared and not yet `secretChecked`. It sets `secretChecked = true` (judged exactly once), and if the condition holds: `secretUnlocked = true`, caption `Secret found: <SECRET NAME>. Use the purple door.` for 5 s, float text `SECRET FOUND` at `(p.x, p.y-48)` in `#d2a2ef` size 1, sound `power`. The west portal then appears when the room reaches its exit phase.

Because `finishRoom` calls `checkSecret` immediately, every room must write its summary (xSummary, tSummary, etc.) before calling `clearWave`/`finishRoom`. All current rooms do.

`rule.met` per room (the `r` is the room record):

| room | met(r) | progress(r) (live text) |
|---|---|---|
| powder | `xSummary.bossDead && xSummary.chain >= 8 && xSummary.caches === 3` | `'CHAIN '+(live chain in powder, else xSummary.chain or 0)+'/8'` |
| haunted | `bossDead && captures >= 10 && trapMask === 7 && swingBest >= 4` | `'SWING '+swingBest+'/4'` |
| paint | `bossDead && paintBest >= .9 && murals === 5` | `'PAINT '+round(share*100)+'/90%'` |
| drift | `bossDead && delivered >= 20 && rockKills >= 4 && brakes <= 3` | `'SALVAGE '+delivered+'/20'` |
| train | `bossDead && bags === 3 && bonds === 6 && vaults >= 6` | `'BONDS '+bonds+'/6'` |
| money | `kills >= 160 && chain >= 80` | `kills+'/160 KILLS / '+chain+'/80 CHAIN'` |
| motor | `vehicles >= 16 && chain >= 80` | `vehicles+'/16 VEHICLES / '+chain+'/80 CHAIN'` |
| dead | `fire >= 200 && chain >= 120` | `fire+'/200 FIRE KILLS / '+chain+'/120 CHAIN'` |
| rotor | `air >= 18 && chain >= 100` | `air+'/18 HELICOPTERS / '+chain+'/100 CHAIN'` |
| cross | `kills >= 240 && chain >= 120` | `kills+'/240 KILLS / '+chain+'/120 CHAIN'` |
| furnace | `fire >= 220 && chain >= 120` | `fire+'/220 FIRE KILLS / '+chain+'/120 CHAIN'` |
| last | `score >= 150000 && vehicles >= 24 && chain >= 120` | `money(score)+'/ $150,000 / '+vehicles+'/24 VEHICLES / '+chain+'/120 CHAIN'` |
| gauntlet | `gChests === 4 && gSummary.bossDead && gSummary.foodLost === 0 && gSummary.potionsUsed === 0` | `(gChests||0)+'/4 CHESTS / PROTECT FOOD / NO POTIONS'` |
| robotron | `rSaved === 37 && rSummary.history.length === 5 && rSummary.total === 37 && lost === 0 && missed === 0 && converted === 0 && empUsed === 0` | `(rSaved||0)+'/37 HUMANS / PERFECT RESCUE / NO EMP'` |
| tilt | `(tCircuits||0) >= 3 && tSummary.drains === 0 && tSummary.overheats === 0 && tSummary.engineDown` | `(tCircuits||0)+'/3 CIRCUITS ON ONE BALL / NO DRAINS OR OVERHEATS'` |
| halo | `hBoss && hSummary.marines.length === 3 && every marine saved, not dead, hp >= H_MARINE_HEALTH*.8 (=80)` | `(hMarines||0)+'/3 RALLIED / KEEP EACH AT 80/100 HP'` |
| vault | `prizes === 230 && vaultPerfect && vaultSecondsLeft >= 3` | `prizes+'/230 PRIZES / FINISH WITH 3s LEFT'` |
| house | `livesAtDefeat >= 3` | `(livesAtDefeat ?? (co-op: min lives of connected players; solo: state.lives))+' MIN. LIVES / NEED 3 AT DEFEAT'` |

The themed rooms' `progress` reads the live room state (`xData().stats`, `xPaintShare()`) while the player is inside that room, else the stored `xSummary`.

`clueStatus(id)` (2553-2561), the one-line status shown on the map:

1. `secretVisited` → `VISITED`.
2. `secretUnlocked` → `SECRET DOOR OPEN` if cleared else `OPEN AFTER CLEAR`.
3. No rule → `''`.
4. `secretChecked` (judged and failed) → `MISSED THIS RUN`.
5. Already failed (any death, wipe or continue, too many hits, or time over the limit) → `MISSED THIS RUN`.
6. Otherwise `progress(r) + ' / ' + damageHits + '/' + maxHits + ' HITS'` plus `' / ' + ceil(time) + '/' + seconds + 's'` when the rule has a time limit.

### 3.14 Finishing rooms

`finishRoom()` (2623-2626): once per room: `cleared = true`, `circuit.roomsCleared++`, `recordTeamSet('rooms', current)`, `checkSecret()`. Called by `clearWave` (combat rooms and all themed rooms), the house jackpot (3154), prize rooms (below) and lounges.

`finishPrizeRoom()` (2627-2636), called from the phase switch (3141) when `pickups.length === 0` or `bonusT <= 0` in phases `bonus` / `secretBonus` (and by a dev action):

1. Only in `bonus` or `secretBonus`.
2. `isMain = current === 'vault'`; `perfect = pickups.length === 0`.
3. Vault only: `record.vaultPerfect = perfect`, `record.vaultSecondsLeft = state.bonusT`.
4. `audio.stopVoice()`; `state.bonusPerfect = perfect`; phase → `bonusEnd` (vault) or `secretExit`; `phaseT = 0`; `doorLock = .6`.
5. Perfect: `addScore(10000)` and `bonusValue += 10000`.
6. Remaining pickups vanish (`pickups = []`); `finishRoom()`.
7. `announce(perfect ? 'CLEAN SWEEP!' : 'TIME IS MONEY', money(bonusValue)+' collected. Leave through a door.', 'prize', 2.6, 'THE TIMER DOES NOT MOVE YOU / USE A DOOR')`.

Prize-room timer (phase switch 3134-3142): nothing counts down for the first 1.8 s of the phase. Then `bonusT = max(0, bonusT - dt)`; crossing from above 10 to ≤ 10 once says `tenSeconds` (forced); below 6 s every new whole second plays `count` (6 ticks: 5…0). Gold and cash collected in these phases add to `state.bonusValue`.

### 3.15 Secret prize rooms and lounges: `startSecretPrizes()` (2637-2644)

- Phase `secretExit` for a lounge (doors open at once, no timer), else `secretBonus`. `phaseT = 0`.
- `bonusT = dv('room.coinreturn.bonus', 12)` in the Coin Return, else `dv('room.goldroom.bonus', 12)` (every other secret bonus room reads the Gold Room key). `bonusValue = 0`, `lastCount = 4`, `tenSecondCalled = false`.
- Pickups (ttl 9999, effectively permanent):
  - `secretBonus`: 40 `gold` (each `prizePayout(1500)`), 10 columns × 4 rows: `x = 170 + (i%10) * 620/9` (170…790), `y = 153 + floor(i/10) * 77` (153, 230, 307, 384).
  - `lounge`: 18 `gift` (Mystery prize, `prizePayout(5000)` each), 6 columns × 3 rows: `x = 170 + (i%6) * 124`, `y = 153, 230, 307`.
  - Sanctuary only: `heart` (380,410), `invulnerability` (480,410), `shield` (580,410).
- Lounge: `finishRoom()` at once (the secret room counts as cleared).
- `announce(cfg.name, cfg.challenge, 'prize', 2.8, lounge ? 'YOUR PRIZES / LEAVE WHEN READY' : '12 SECONDS / HIDDEN GOLD RESERVE')`.
- Value on offer: a gold sweep is 40 × 1500 = $60,000 plus $10,000 for a clean sweep; a lounge is 18 × 5000 = $90,000 (before the Prize Value sponsor bonus).
- Secret combat rooms (fanclub … sponsors) are ordinary `startWave` rooms with their own plan; their clear bonus uses the parent's tier and they end with a sponsor gift, then the south return door.

### 3.16 Exit reminders (2645-2675)

Constants (359): `CLEAR_IDLE_SECONDS = 8`, `CLEAR_IDLE_REPEAT_SECONDS = 12`.

`exitIdleAllowed()`: mode `play`, lives > 0, player alive, page visible, phase in `{intermission, exit, secretExit, victoryExit, bonusEnd}`, and no hostiles left.

`updateExitIdle(dt)` each circuit step:
1. Not allowed → `state.exitIdle = null`.
2. No tracker, or room or phase changed → new tracker `{room, phase, x:p.x, y:p.y, prizes:state.prizes, elapsed:0, next:8}` and stop.
3. Moved more than 0.5 units or collected anything (`state.prizes` changed) → reset position, prizes, `elapsed = 0`, `next = 8`, remove any queued `idleGo` voice.
4. `elapsed += dt`. When `elapsed >= next`: `called = audio.say('idleGo')` ("Go!" clip, priority 2, not forced). `called` is true when the voice system accepted the job (played now or queued), not only when it played.
   - `called` true → `next = elapsed + 12`.
   - `called` false and (`muted` or `announcerVolume <= 0`) → `next = elapsed + 12`, and caption `exitIdlePrompt()` for 4 s, copied to `#a11yStatus`. This is the only path that shows the text without the clip.
   - `called` false otherwise (voice busy, a duplicate `idleGo` already queued, no audio context yet, tab hidden, wrong mode) → `next = elapsed + 1` (retry each second, silently). The duplicate check in `say` means at most one reminder is ever waiting.

When the clip plays, the voice system shows `exitIdlePrompt()` as the caption for the clip length + 3 s (224-225). A queued `idleGo` expires 1.5 s after the request (172), and the voice system drops a waiting `idleGo` when `exitIdleAllowed()` is false, the tracker is gone, `elapsed < 8`, or the phase changed (147-148).

`exitIdlePrompt()`: `Go! Take one sponsor gift. Then use an open door.` during an intermission without a chosen gift; otherwise `Go! Take any remaining power-ups. Then use an open door.`

### 3.17 Abandoned rides

`abandonedRides` holds vehicles the player stepped out of (2816: a copy of the vehicle with the player's position, `room`, `claimable:false`, `hp:0`, `maxHp:1`, caption float `ON FOOT / TIMER RUNS`) or a disconnected co-op player left (3903), each with its room id and a countdown `ttl`. `updateExpansion` (2849) counts every ride down each play step, whichever room it belongs to (2856, unless `vehicle.freezeTimer`); a ride that expires in the current room explodes cosmetically (`explode(x, y, 46)`: boom sound, shake, no damage) and leaves a scorch decal, while one that expires in another room just disappears. Rides cannot be re-boarded. The circuit only draws them (section 9) and keeps the list across rooms; it travels to co-op guests as `rides` (4009).

### 3.18 The map screen

`openMap()` (2690-2695): allowed in modes play, pause, title and map (in map it closes instead). `mapReturn = state.mode`; `mapSelection = circuitMain(current) || 'money'`; mode `map` (the simulation stops: `update` only runs in play/title); clear inputs; stop the announcer; show `mapOverlay`; `drawCircuitMap()`; focus the Back button.

Wrappers, outermost first: arcade (7465) sets `.map-head p` to `One route through every normal level. Earn optional secret rooms.` and `.map-key` to three spans `ARROWS: LEVEL ORDER`, `GREEN: YOUR PROGRESS`, `DIAMOND: OPTIONAL SECRET`; co-op (4606) lets a client open a local map while the team keeps playing and rewrites `.map-instruction`; the menu `setOverlay` wrapper (8715-8718) sets `.map-instruction` by `mapReturn`.

`closeMap()` (2696-2701): back to `mapReturn`; clear inputs; overlay `pauseOverlay` / `titleOverlay` / none; returning to play re-inits audio and focuses the canvas, else focuses `startBtn` (title) or `pauseMap` (pause); `updateHUD(true)`.

`drawCircuitMap()` (2703-2725) builds the SVG:
- `cols = view.w <= 480 ? 2 : 3`; `cell = cols===2 ? 180 : 220`; `width = cols * cell`; `rowHeight = 96`.
- Serpentine layout: node `i` → `row = floor(i/cols)`, `col = row odd ? cols-1-(i%cols) : i%cols`, `x = cell*(col+.5)`, `y = 40 + row*96`. With 3 columns: money (110,40), motor (330,40), dead (550,40), rotor (550,136), cross (330,136), furnace (110,136), last (110,232), vault (330,232), house (550,232).
- `viewBox = '0 0 '+width+' '+(ceil(9/cols)*96-16)` (660×272 or 360×464); class `compact-map`; `aria-label` `One route through nine normal levels. Select a level for its rules and optional secret requirement.`; heading text `CIRCUIT / 9 LEVELS`.
- Edges (each `<path data-from=id data-to=nextId>`) between consecutive nodes, `half = cell*.43` (94.6 at 3 columns, 77.4 at 2): vertical when x is equal (from `(x, y+27)` to `(x, nextY-32)`), else horizontal from `(x + dir*half, y)` to `(nextX - dir*(half+5), nextY)`. Class `map-link`, plus `used` if `circuit.edges` contains `[id, nextId]`; `marker-end="url(#routeArrow)"`. Marker: `viewBox 0 0 10 10`, `refX 9 refY 5`, `markerWidth/Height 5`, `orient auto-start-reverse`, path `M 0 0 L 10 5 L 0 10 z` fill `#89a7ad`.
- Node `<g tabindex=0 role=button data-room=id>` with class `map-node` + `current` (the run has a path and this is `circuitMain(current)`) + `selected` (`mapSelection`). `aria-label = '<n>. <NAME>. <status>. <secret>'` (escaped). Rect `(x-half, y-27, 2*half, 54, rx 4)`. Name text at `(x, y-5)` middle: `'<n>. '+short`. Status text at `(x-5, y+15)`.
- Status: current → `IN SECRET ROOM` (player is inside this level's secret) or `YOU ARE HERE`; cleared → `CLEARED`; visited → `VISITED`; else `LEVEL <n>`.
- Secret diamond path `M (x+half-14) (y+4) l 6 6 l -6 6 l -6 -6 Z`, class `secret-dot` + `open` when unlocked, with `<title>` `<SECRET NAME> / <secret label>`. Secret label: `SECRET VISITED`, `SECRET OPEN`, `SECRET MISSED` (clueStatus is MISSED THIS RUN), else `SECRET LOCKED`.
- Trail line `#circuitTrail`: during a route run `LEVEL <k> OF 9 · <c>/9 CLEARED · <s> SECRETS VISITED`; otherwise `ONE ROUTE · 9 NORMAL LEVELS · 9 OPTIONAL SECRETS`.
- Then `updateMapDetail()` and `menuMapDetails()`.

`updateMapDetail()` (2726-2730) fills `#mapDetail` for `id = circuitMain(mapSelection) || 'money'` (raw `ROOMS` data, ignoring editor and dev overrides): title `<n>. <NAME>`; `<p>` challenge; `<p class=map-spawn>` spawn; if `ENCOUNTERS[id]`: `<seconds> seconds of arrivals. Then clear the remaining enemies.`; secret block: `OPTIONAL SECRET: <SECRET NAME>`, the clue, `Finish without losing a life, using a wipe or continuing. Meet the room requirement to open its west purple door.`, `Return here after the secret, then take the north door to continue the circuit.`, and a state line: `VISITED`, `UNLOCKED · WEST PURPLE DOOR`, `clueStatus(id)` once visited, else `LOCKED · MEET THE REQUIREMENT`.

`menuMapDetails()` (8604-8611, menu area) fills the room picker (`<n>. <NAME>` options) and appends `NEXT LEVEL · NORTH DOOR` with a button `NEXT <next name> →` (selects that level) or, for the House, `Clear the House, then use the north door to cash out and finish the show.`

`selectMapRoom(id)` (2732): ignores ids not on the route; remembers whether focus was on a map node; sets `mapSelection`; redraws; restores focus to the same node; on screens ≤ 700 px wide scrolls the detail panel into view (smooth unless reduced motion).

`escapeHTML(text)` (2702) replaces `& < > " '` with `&amp; &lt; &gt; &quot; &#39;`. Used for names, clues and aria labels in map HTML and by the room editor.

### 3.19 Room floors: `paintRoomFloor()` (2733-2750)

Paints over `floorCanvas` right after `makeFloor(theme)` (called by `initCircuit`, `startWave`, `startVault`, `startBoss`, `enterCircuitRoom`, co-op room change 4122). Skipped when there is no circuit or in geometry, gauntlet, tilt and robotron (they draw their own floors). Colour `col = cfg.color || ROOMS[cfg.parent]?.color || C.cyan`.

1. `globalAlpha .12`: tint rectangle `(60, 67, 840, 423)` in `col`.
2. `globalAlpha .45`, by theme:
   - `motor`, `rotor`: three circle outlines (line width 2, radius 64) at (240,277), (480,277), (720,277), each with a size-4 pixel letter at y 260 (`H` rotor, `P` motor); dashed lanes: for y = 110, 150 … 430 draw 3×18 bars at x 388 and 570.
   - `cross`: for x = 130, 178 … 802: 22×2 bars at y 190 and 368; for y = 120, 158 … 424: 2×18 bars at x 327 and 630.
   - `furnace`: six grates at x ∈ {240, 480, 720} × y ∈ {185, 375}: dark box `(x-38, y-20, 76, 40)` `#0c1720`, then 8 bars `(x-32+n*9, y-17, 4, 34)` `#ad704d`. The heat strikes land exactly on these grates.
   - `zombie`, `cold`: 12 grave markers at `x = 140 + (i%6)*135`, `y = 165` or `380`: `(x-20, y-10, 40, 20)` `#91a879` and `(x-4, y-16, 8, 32)` `#596c55`.
   - `last`: two diagonal hazard stripes at x 160 and 720: 12 blocks `(x+n*6, 123+n*2, 5, 3)` in `col`.
   - `pit`, `fan`, `vault`, `boss`: tint only.
3. `globalAlpha 1`: name plate `(88, 86, 220, 19)` `#14202bea` with `cfg.short` in size-1 pixel text centred at (198, 92), no shadow, in `col`.

The base floor (`makeFloor`, 323-335, floor area) has only four palettes: `vault` (base `#343a32`, edge `#6f6542`, emblem `$$` / `TAKE IT ALL`, sign `CASH IS KING`), `boss` (base `#28303d`, edge `#584254`, emblem `08` / `THE HOUSE`, sign `THE HOUSE ALWAYS WINS`), `zombie` (base `#303f35`, edge `#69714a`, emblem `DEAD` / `AIR`), and the default (`#2c3e43` / `#37585d`, `BMBP` / `TELEVISION`) used by pit, motor, rotor, cross, furnace, last, fan and cold. The overlay above is what tells those rooms apart. `drawExtendedFloor` (7471-7486) then masks everything outside `(72, 82, 816, 395)` with a flat colour and grid (vault palette `#343a32`/`#aa9958` for any `room==='vault'`, including the secret prize rooms).

### 3.20 Themed-room secret rooms

The nine themed-room secrets are prize rooms or lounges: fusebox, lostfound, backlot, observatory, mailcar, coinreturn, relicvault (timed gold sweeps), sanctuary and reclaimer (lounges). Winner's Lounge (house) is also a lounge; the Gold Room (vault) is a gold sweep. Geometry has no secret.

## 4. Data tables

### 4.1 `ROOMS` (2421-2439, halo 5784)

| id | name | short | tier | theme | kind | count | secret | gun | color | pattern | vehicles (slot:type) | hazard | pos | ports |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| powder | POWDER KEG | POWDER KEG | 2 | powder | experiment | - | fusebox | rapid | #ecad75 | - | - | - | [570,135] | [[0,"haunted"],[1,"train"],[2,"cross"]] |
| haunted | HAUNTED HOTEL | HAUNTED HOTEL | 3 | haunted | experiment | - | lostfound | spread | #b1d9bd | - | - | - | [570,315] | [[0,"paint"],[1,"gauntlet"]] |
| paint | PAINT THE TOWN | PAINT THE TOWN | 3 | paint | experiment | - | backlot | spread | #f184b1 | - | - | - | [570,405] | [[0,"drift"],[1,"tilt"]] |
| drift | STAR DRIFT | STAR DRIFT | 4 | drift | experiment | - | observatory | laser | #91bedc | - | - | - | [350,495] | [[0,"train"],[1,"halo"]] |
| train | HIGH NOON | HIGH NOON | 4 | train | experiment | - | mailcar | spread | #deb679 | - | - | - | [570,495] | [[0,"last"],[1,"vault"]] |
| robotron | ROBOTRON / LAST HUMAN | ROBOTRON | 3 | robotron | robotron | 5 | sanctuary | rapid | #ffac88 | [0,1,2,3] | - | - | [135,425] | [[0,"last"],[1,"geometry"],[2,"tilt"]] |
| tilt | TILT / THE MILLION-DOLLAR MACHINE | TILT | 3 | tilt | tilt | 9 | coinreturn | rapid | #edc48b | [1,3] | - | - | [350,334] | [[0,"last"]] |
| money | THE MONEY PIT | MONEY PIT | 1 | pit | (none) | 44 | fanclub | minigun | #69e3d1 | [0,1,2,3] | - | - | [350,45] | [[0,"motor"]] |
| motor | MOTOR POOL | MOTOR POOL | 2 | motor | (none) | 66 | garage | rapid | #d6b46a | [1,3] | 9:jeep 20:tank 31:jeep 42:tank 53:jeep 64:tank | - | [165,137] | [[0,"dead"]] |
| dead | DEAD AIR | DEAD AIR | 2 | zombie | (none) | 88 | coldstore | flame | #b8d983 | [0,2,1,3] | - | - | [535,137] | [[0,"rotor"]] |
| rotor | ROTOR DOME | ROTOR DOME | 3 | rotor | (none) | 78 | hangar | minigun | #8dcad7 | [0,2] | 8,19,30,41,52,63,74: helicopter | air | [135,245] | [[0,"cross"]] |
| cross | CROSSFIRE | CROSSFIRE | 3 | cross | (none) | 80 | offcamera | laser | #c3a0e1 | [1,3,0,2] | - | - | [350,245] | [[0,"furnace"]] |
| furnace | THE FURNACE | FURNACE | 3 | furnace | (none) | 84 | coldfeed | flame | #ffa16b | [1,2] | - | heat | [565,245] | [[0,"last"]] |
| gauntlet | THE GAUNTLET | GAUNTLET | 3 | gauntlet | gauntlet | 4 | relicvault | spread | #d3c58c | [0,1,2,3] | - | - | [135,334] | [[0,"last"],[1,"geometry"]] |
| geometry | WARS OF GEOMETRY | WARS OF GEO | 3 | geometry | (none) | 100 | - | spread | #72dcff | [0,1,2,3] | - | - | [565,334] | [[0,"last"],[1,"tilt"]] |
| last | LAST STAND | LAST STAND | 4 | last | (none) | 96 | sponsors | rocket | #f2a0ba | [0,1,2,3] | 7:jeep 18:helicopter 29:tank 40:jeep 51:helicopter 62:tank 73:jeep 84:helicopter 95:tank | air | [350,425] | [[0,"vault"]] |
| vault | THE VAULT | THE VAULT | 5 | vault | bonus | - | goldroom | - | #f4cf61 | - | - | - | [350,514] | [[0,"house"]] |
| house | THE HOUSE | THE HOUSE | 6 | boss | boss | - | winners | rocket | #f26a8e | - | - | - | [350,603] | [[0,"finish"]] |
| halo | HALO / RINGFALL | RINGFALL | 3 | halo | halo | 3 | reclaimer | rapid | #aaca8b | [0,1,2,3] | - | - | [565,425] | [[0,"last"],[1,"robotron"]] |

Every row with a secret also has `clue: SECRET_RULES[id].clue`. `ports` and `pos` are dead data from an older branching map (nothing reads them). `count` is read only as the spawn-plan cycle for rooms with a blueprint; the themed rooms' counts (5, 9, 4, 3, 100) are unused. `gun` is the first weapon supply (dropped at wave start and as the first timed supply) and the Dev Mode default.

Challenge and spawn text (verbatim; shown by the wave banner caption, the map, Dev Mode and the rule card):

| id | challenge | spawn |
|---|---|---|
| powder | Blast open three powder magazines. Chain bombs through the brickwork. Defeat the Foreman with explosions. | Fuse runners, powder moles and the Foreman |
| haunted | Weaken spirits, tether them, and drag them onto a glowing trap. Capture nine, then capture the Night Porter. | Lobby wisps, possessed bellhops and the Night Porter |
| paint | Paint your routes. Stand on painted presses to claim all three. Paint beneath the Colour Director to expose its armor. | Splattershot crew, Splat Rollers and the Colour Director |
| drift | Thrust, coast and brake. Break wreckage for salvage; deliver twelve pieces to the centre. Defeat the Collector. | Scrap drones, salvage saucers and the Collector |
| train | Aim at a roof and vault across. Recover three mail bags from the moving cars, then crack the Golden Engine. | Rail bandits, Gatling carriages and the Golden Engine |
| robotron | Five full-screen robot waves. Touch humans to rescue them. Push indestructible Hulks away. Destroy factories and Brains. Shoot down enemy shots. T uses a rescue-powered EMP. Clear killable robots, then use the safe rescue window. | Grunts, Hulks, Spheroids, Enforcers, Brains, Progs, Quarks, Tanks, and electrodes |
| tilt | Use steel balls to break three target banks. T catches a nearby ball; T again launches it. All nine targets start multiball. Defeat the Tilt Engine with steel balls when its core is green. Rapid launches overheat the magnet. **Replaced at startup (7701) by:** Clear three 192-enemy assaults and break all nine targets. Then defeat all three Tilt Engine phases. Steel balls damage the open core. | Coil mites, bank-shot sentries, ball thieves, and the Tilt Engine. **Replaced (7702) by:** 576 attackers in three assaults / 20 per group / 120 active maximum |
| money | An infantry rush from doors that open in sequence. | Grunts and runners · rotating doors |
| motor | Jeeps and tanks cover a fast infantry push. | Jeeps, tanks, runners · east and west |
| dead | A zombie crowd. Fast hunters rush between heavy zombies. | Zombies, hunters, brutes · all doors |
| rotor | Gunships circle the floor. Air-strike marks force you to move. | Hueys, gunners, runners · north and south |
| cross | Opposite doors launch gun crews. Do not stay between them. | Gunners, mines, grunts · paired doors |
| furnace | Heavy zombies cross a floor with timed furnace blasts. | Brutes, zombies, runners · east and south |
| gauntlet | Destroy four monster generators. Collect two keys and open the gold gate. Defeat the Hollow King. Food restores vitality; shots can destroy food. T uses a magic potion. **Replaced (7703) by:** Choose one of four classes. Destroy four generators, open the gold gate, and defeat the three-phase Hollow King. | Ghosts, grunts, demons, lobbers, sorcerers, Death, and the Hollow King |
| geometry | A neon vector arena. Dodge green squares. Pink squares split into three. Hit snake heads. Flank red shields. Shoot a black hole to start its pull; destroy it for a chain blast. | Diamonds, wanderers, weavers, splitters, snakes, repulsors, black holes |
| last | Vehicles, gun crews, and zombies attack together. | Jeeps, Hueys, tanks, and infantry · all doors |
| vault | 18 seconds. 230 prizes spread across the room. Sweep the floor, then use a door. | No enemies · 230 separate prize positions |
| house | Three phases: twin cannons; spiral fire and marked strikes; core pulses and rams. Armor breaks at two-thirds and one-third health. | The House plus infantry reinforcements |
| halo | Capture three relays in any order. Break shields with plasma. Flank Jackals and Hunters. Defeat the bonded pair and the cloaked Zealot, then hold the extraction pad. R reloads, X swaps weapons, T throws a grenade, G changes grenade type, F strikes, and E takes a field weapon. | Grunt squads, shielded Elites, Jackals, snipers, Hunters, camouflaged sword Elites, and the Zealot |

### 4.2 `SECRETS` (2443-2460, reclaimer 5785)

| id | name | short | parent | theme | kind | count | gun | pattern | vehicles | color |
|---|---|---|---|---|---|---|---|---|---|---|
| fusebox | THE FUSE BOX | FUSE BOX | powder | vault | secretBonus | - | - | - | - | #ecad75 |
| lostfound | LOST AND FOUND | LOST & FOUND | haunted | vault | secretBonus | - | - | - | - | #b1d9bd |
| backlot | THE BACKLOT | THE BACKLOT | paint | vault | secretBonus | - | - | - | - | #f184b1 |
| observatory | THE OBSERVATORY | OBSERVATORY | drift | vault | secretBonus | - | - | - | - | #91bedc |
| mailcar | THE PRIVATE MAIL CAR | PRIVATE MAIL | train | vault | secretBonus | - | - | - | - | #deb679 |
| sanctuary | THE HUMAN SANCTUARY | SANCTUARY | robotron | vault | lounge | - | - | - | - | #b0f8de |
| coinreturn | THE COIN RETURN | COIN RETURN | tilt | vault | secretBonus | - | - | - | - | #f1ce8d |
| relicvault | THE RELIC VAULT | RELIC VAULT | gauntlet | vault | secretBonus | - | - | - | - | #e7d29e |
| fanclub | THE FAN CLUB | FAN CLUB | money | fan | (combat) | 18 | spread | [0] | - | #99e4c3 |
| garage | SPARE PARTS | SPARE PARTS | motor | motor | (combat) | 20 | rapid | [1,3] | 4:jeep 14:tank | #dfc276 |
| coldstore | COLD STORAGE | COLD STORAGE | dead | cold | (combat) | 24 | flame | [0,2] | - | #a2ded6 |
| hangar | HANGAR NINE | HANGAR NINE | rotor | rotor | (combat) | 22 | minigun | [0,1] | 3:helicopter 12:helicopter | #86d2e4 |
| offcamera | OFF CAMERA | OFF CAMERA | cross | cross | (combat) | 22 | laser | [3] | - | #d8b3eb |
| coldfeed | COLD FEED | COLD FEED | furnace | cold | (combat) | 26 | flame | [2,3] | - | #91cfdc |
| sponsors | SPONSOR SUITE | SPONSOR SUITE | last | fan | (combat) | 28 | rocket | [0,1,2,3] | - | #f2d798 |
| goldroom | THE GOLD ROOM | GOLD ROOM | vault | vault | secretBonus | - | - | - | - | #ffe39b |
| winners | WINNER'S LOUNGE | WINNER LOUNGE | house | fan | lounge | - | - | - | - | #b8ffe0 |
| reclaimer | THE RECLAIMER CACHE | RECLAIMER | halo | vault | lounge | - | - | - | - | #c3e6a5 |

The first five rows also carry a dead `ports: []`. No secret room has a hazard.

| id | challenge | spawn |
|---|---|---|
| fusebox | The demolition crew left its hazard pay here. Sweep the room, then return. | (none) |
| lostfound | Unclaimed luggage from guests who never checked out. Take your share. | (none) |
| backlot | Behind the finished mural: the sponsors' prize warehouse. | (none) |
| observatory | An abandoned observation deck, full of the last crew's valuables. | (none) |
| mailcar | The most valuable cargo never appeared on the manifest. Collect it. | (none) |
| sanctuary | A safe shelter for the rescued humans. Take the supplies and prizes. There is no timer. Return through the marked door. | No enemies / 18 prizes / extra life, shield, and invulnerability |
| coinreturn | A hidden payout tray. Collect the gold before the timer ends. | No enemies / 12-second gold sweep |
| relicvault | The hidden royal treasury. Collect the gold before the 12-second timer ends. | No enemies / timed relic treasury |
| fanclub | The front row fights back. Clear one door of fast fans. | Runner groups · north door |
| garage | A small armed repair crew guards a parts cache. | Jeeps, tanks, and grunts · side doors |
| coldstore | Heavy zombies guard a frozen prize shipment. | Zombies and brutes · north and south |
| hangar | Flight crews defend a hidden hangar. | Hueys and gunners · north and east |
| offcamera | A single firing line. Mines block the direct approach. | Gunners and mines · west door |
| coldfeed | Fast zombies rush the cooling room from two sides. | Zombie hunters · south and west |
| sponsors | Security has one last small-print clause. Clear the room. | Gunners and runners · all doors |
| goldroom | A hidden reserve. Collect 40 gold bars before 12 seconds pass. | No enemies · timed gold sweep |
| winners | The private prize shelf. Take every gift, then leave by the door. | No enemies · final fan gifts |
| reclaimer | A safe cache for the squad. Take the supplies, then return to the cleared ring. | No enemies / supplies and prizes |

### 4.3 `SECRET_RULES` (2396-2419)

| room | maxHits | seconds | clue (verbatim) |
|---|---|---|---|
| powder | 0 | 180 | Clear in 180s, chain 8 bombs in one blast, and open all 3 magazines. No hits, lives lost or wipes. |
| haunted | 0 | 210 | Clear in 210s, use all 3 traps, and swing one tethered spirit through 4 enemies. No hits, lives lost or wipes. |
| paint | 0 | 180 | Clear in 180s with 90% of the floor painted and all 5 murals revealed. No hits, lives lost or wipes. |
| drift | 0 | 180 | Clear in 180s, deliver 20 salvage, defeat 4 enemies with wreckage, and brake at most 3 times. No hits, lives lost or wipes. |
| train | 0 | 150 | Clear in 150s, recover all 3 mail bags and 6 bonds, and land 6 vaults on moving mail cars. No hits, lives lost or wipes. |
| money | 0 | 60 | Clear in 60s: 160 kills, an 80-kill chain, no hits or wipes. |
| motor | 0 | 75 | Clear in 75s: destroy or board 16 vehicles, an 80-kill chain, no hits or wipes. |
| dead | 0 | 75 | Clear in 75s: 200 fire kills, a 120-kill chain, no hits or wipes. |
| rotor | 0 | 90 | Clear in 90s: destroy or board 18 helicopters, a 100-kill chain, no hits or wipes. |
| cross | 0 | 90 | Clear in 90s: 240 kills, a 120-kill chain, no hits or wipes. |
| furnace | 0 | 95 | Clear in 95s: 220 fire kills, a 120-kill chain, no hits or wipes. |
| last | 0 | 105 | Clear in 105s: earn $150,000, destroy or board 24 vehicles, a 120-kill chain, no hits or wipes. |
| gauntlet | 0 | 150 | Defeat the King in 150s with all 4 chests, no hits, wipes, potions or destroyed food. |
| robotron | 0 | - | Rescue all 37 humans across five waves: none lost, missed or converted; no hits, wipes or EMP. |
| tilt | 3 | - | Finish with 3 complete bumper circuits on one ball, no drains or overheats, at most 3 hits, no lives lost or wipes. |
| halo | 3 | 180 | Extract in 180s with all 3 Marines rallied and each at 80/100 health or better; at most 3 player hits, no lives lost or wipes. |
| vault | 0 | - | Collect all 230 prizes with at least 3 seconds left on the Vault timer. |
| house | 0 | 90 | Defeat all three phases in 90s, no hits or wipes, with every player on at least 3 lives before the jackpot. |

`met` and `progress` are in 3.13.

### 4.4 `ENCOUNTERS` (1423-1439) and default blueprints (2488-2496)

| id | name | arena | weapon | hazard / interval | seconds | target | cap | burst | interval | doors | doorBatch | cycle | overrides (type@at/every) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| money | THE MONEY PIT | pit | minigun | none / 6.8 | 45 | [16,30] | 58 | 4 | .80 | [0,1,2,3] | 5 | 44 | - |
| motor | MOTOR POOL | motor | rapid | none / 6.8 | 60 | [22,38] | 68 | 4 | .82 | [1,3] | 1 | 66 | jeep@9, tank@20, jeep@31, tank@42, jeep@53, tank@64 (every 0) |
| dead | DEAD AIR | zombie | flame | none / 6.8 | 60 | [32,52] | 92 | 6 | .76 | [0,2,1,3] | 1 | 88 | zbrute@12/13 |
| rotor | ROTOR DOME | rotor | minigun | air / 6.8 | 75 | [24,42] | 74 | 4 | .84 | [0,2] | 1 | 78 | helicopter@8,19,30,41,52,63,74 (every 0) |
| cross | CROSSFIRE | cross | laser | none / 6.8 | 75 | [24,42] | 74 | 4 | .85 | [1,3,0,2] | 1 | 80 | mine@8/9 |
| furnace | THE FURNACE | furnace | flame | heat / 5.2 | 80 | [32,54] | 94 | 6 | .78 | [1,2] | 1 | 84 | zbrute@6/7 |
| last | LAST STAND | last | rocket | air / 6.8 | 90 | [34,58] | 100 | 6 | .76 | [0,1,2,3] | 1 | 96 | jeep@7, helicopter@18, tank@29, jeep@40, helicopter@51, tank@62, jeep@73, helicopter@84, tank@95 (every 0) |
| fanclub | THE FAN CLUB | fan | spread | none | 45 | [16,28] | 54 | 4 | .85 | [0] | 1 | 18 | - |
| garage | SPARE PARTS | motor | rapid | none | 50 | [18,32] | 60 | 4 | .85 | [1,3] | 1 | 20 | jeep@4, tank@14 |
| coldstore | COLD STORAGE | cold | flame | none | 50 | [24,42] | 78 | 5 | .84 | [0,2] | 1 | 24 | zbrute@5/6 |
| hangar | HANGAR NINE | rotor | minigun | none | 60 | [20,36] | 64 | 4 | .86 | [0,1] | 1 | 22 | helicopter@3, helicopter@12 |
| offcamera | OFF CAMERA | cross | laser | none | 60 | [18,34] | 60 | 4 | .90 | [3] | 1 | 22 | mine@2/3 |
| coldfeed | COLD FEED | cold | flame | none | 65 | [26,44] | 80 | 5 | .78 | [2,3] | 1 | 26 | - |
| sponsors | SPONSOR SUITE | fan | rocket | none | 75 | [28,48] | 86 | 5 | .78 | [0,1,2,3] | 1 | 28 | gunner@0/3 |
| geometry | (no blueprint) | | | | 75 | [14,36] | 88 | 4 | .91 | | | | |

The seven secret-room blueprints also carry `hazard 'none'` with `hazardInterval 6.8` (never read, because they have no hazard). All blueprints also have `entry 2`, `supplies true`, `supplyInterval 11.5`, `mode adaptive`, `startDelay .12`, `warning .5`, `surge true`, `adaptivePace true`, `doorMode cycle`, `avoidPlayer true`, `initialEnemies []`, and the inert wave row `grunt ×4 at 0, every 5, until min(30, seconds), doors = pattern`.

### 4.5 `ORDINARY_SPAWN_MIXES` (2465-2479)

Mix rows are `[enemy, weight, first slot]`; override rows are `[enemy, slot, repeat every]` (slots zero-based).

| id | mix | overrides |
|---|---|---|
| money | runner 18 from 15; grunt 82 from 0 | - |
| motor | runner 23; gunner 12; grunt 65 | - |
| dead | zrunner 20; zombie 80 | zbrute at 12 every 13 |
| rotor | gunner 30; runner 22; grunt 48 | - |
| cross | gunner 43; runner 20; grunt 37 | mine at 8 every 9 |
| furnace | zrunner 21; zombie 79 | zbrute at 6 every 7 |
| last | gunner 20; runner 16; mine 7; zbrute 13; zombie 19; grunt 25 | - |
| fanclub | runner 100 | - |
| garage | grunt 100 | - |
| coldstore | zombie 100 | zbrute at 5 every 6 |
| hangar | gunner 40; grunt 60 | - |
| offcamera | gunner 100 | mine at 2 every 3 |
| coldfeed | zrunner 100 | - |
| sponsors | runner 100 | gunner at 0 every 3 |

(All `from` values are 0 unless stated. Row order matters for the weighted pick.) Enemy stats `[hp, speed, radius, value]` (6297): grunt [1,67,11,100], runner [1,114,9,150], gunner [3,53,12,300], tank [9,37,18,700], mine [2,37,10,200], jeep [7,92,18,700], helicopter [8,104,18,850], zombie [2,44,11,170], zrunner [2,96,10,240], zbrute [6,34,14,500] (enemy area).

### 4.6 Editor option lists and state (2480-2498)

- `ROOM_EDITOR_ENEMIES`: grunt `Grunt`, runner `Runner`, gunner `Gunner`, mine `Mine`, zombie `Zombie`, zrunner `Zombie hunter`, zbrute `Zombie brute`, jeep `Jeep`, tank `Tank`, helicopter `Helicopter`.
- `ROOM_EDITOR_ARENAS`: pit `Money Pit`, motor `Motor Pool`, zombie `Dead Air`, rotor `Rotor Dome`, cross `Crossfire`, furnace `Furnace`, last `Last Stand`, fan `Fan room`, cold `Cold storage`.
- `ROOM_EDITOR_DOORS`: `North, East, South, West`. `ROOM_EDITOR_TABS`: `room, layout, spawning, share`. `ROOM_EDITOR_BOUNDS = {l:12, r:948, t:22, b:538}` (same as `BOUNDS`).
- `SHIPPED_ROOM_BLUEPRINTS = {}` (put an exported room here under its source id to ship it; local saves never change defaults).
- `ROOM_EDITOR_KEY = 'bmbp-room-editor-v1'` (localStorage; data `{version:2, rooms:[...]}`).
- `roomEditor = {rooms:[], kept:[], unreadable:false, draft:null, selected:'money', baseline:'', returnTo:null, test:null, status:'', storageOK:true, tab:'room', undo:[], redo:[], historyKey:null, placed:-1, brush:{tool:'place', type:'grunt', formation:'single', count:5, spacing:60, snap:true}, drag:null}`. `test` holds `{plan, watch, paused, log:[], total:0}` during an editor test (`roomEditorRun`, 9181-9187: cleans the plan, `resetRun(false)`, `state.devTest = true`, perk A with 1 wipe, `enterCircuitRoom('money', plan.entry)`, path/edges reset, watch mode gives `p.invuln = 1e6`); the editor itself is another area.

### 4.7 Geometry constants used here

| thing | value |
|---|---|
| Arena `W × H` | 960 × 560 |
| `BOUNDS` | l 12, r 948, t 22, b 538 |
| Door centres (`doors`, 339) | N (480,16) a 0; E (954,280) a π/2; S (480,544) a π; W (6,280) a -π/2; spawn points N (480,34), E (936,280), S (480,526), W (24,280) |
| Door trigger | within 4 of the wall and within 36 of the door centre on the other axis |
| Entry points, fixed rooms | N (480,113), E (851,280), S (480,445), W (109,280) |
| Entry points, adaptive rooms | N (480,57), E (913,280), S (480,503), W (47,280) |
| Exit chevron centres, fixed rooms | N (480,92), E (859,280), S (480,463), W (99,280) |
| Exit chevron centres, adaptive rooms | door moved 40 inward: N (480,56), E (914,280), S (480,504), W (46,280) |
| Timers | first hazard 4 s; door lock .8 (run start), 1 (room entry), .6 (prize room end, gift chosen); transition 1.25 s; prize countdown starts after 1.8 s |

## 5. Player-facing text

Banners and captions (the arcade `announce` wrapper, 7131-7133, caps every banner at 2.2 s and **drops the sub line**, so the sub strings below never appear in the shipping game; the base `announce`, 1033, then sets the caption for `max(duration + 2, 5)` = 5 s, copies it to `#a11yStatus`, sets `hostQuiet = t + duration + 1`, and forces the voice cue with `audio.say(voice, true)`):

| where | title | caption | sub (dropped) |
|---|---|---|---|
| Returning to a cleared room | `BACK TO <SHORT>` | `Use the north door to continue.` | `NORTH TO CONTINUE / Q FOR MAP` |
| Prize room ends, all taken | `CLEAN SWEEP!` | `<$amount> collected. Leave through a door.` | `THE TIMER DOES NOT MOVE YOU / USE A DOOR` |
| Prize room ends, time up | `TIME IS MONEY` | same | same |
| Secret gold sweep starts | `<SECRET NAME>` | its challenge | `12 SECONDS / HIDDEN GOLD RESERVE` |
| Lounge starts | `<SECRET NAME>` | its challenge | `YOUR PRIZES / LEAVE WHEN READY` |

Other strings:
- Caption on unlock: `Secret found: <SECRET NAME>. Use the purple door.` (5 s). Float text `SECRET FOUND`.
- Schedule mode end caption: `No more arrivals. Clear the remaining enemies.` (4 s).
- Exit reminders: `Go! Take one sponsor gift. Then use an open door.` / `Go! Take any remaining power-ups. Then use an open door.`
- Portal labels (also the HUD objective `CLEAR / <label>`, 7204, and off-screen markers `EXIT`/`SECRET`, 7282): `NEXT: <SHORT>`, `CASH OUT`, `END ROOM TEST`, `FINISH ROOM TEST`, `FINISH MAP TOUR`, `NEXT TEST: <SHORT>`, `RETURN: <PARENT SHORT>`, `<SECRET SHORT>`.
- Transition card (7271-7275): `NEXT ON BMBP` over the target's short name, or `CASH OUT`.
- Abandoned ride timer: `<seconds>S`.
- Floor plate: the room's `short`; floor letters `P` (motor) and `H` (rotor).
- Map: heading `CIRCUIT / 9 LEVELS`; statuses `YOU ARE HERE`, `IN SECRET ROOM`, `CLEARED`, `VISITED`, `LEVEL <n>`; secret labels `SECRET VISITED`, `SECRET OPEN`, `SECRET MISSED`, `SECRET LOCKED`; trail `LEVEL <k> OF 9 · <c>/9 CLEARED · <s> SECRETS VISITED` or `ONE ROUTE · 9 NORMAL LEVELS · 9 OPTIONAL SECRETS`; SVG label `One route through nine normal levels. Select a level for its rules and optional secret requirement.`; detail lines listed in 3.18; clue statuses `VISITED`, `SECRET DOOR OPEN`, `OPEN AFTER CLEAR`, `MISSED THIS RUN`, the progress line; detail states `UNLOCKED · WEST PURPLE DOOR`, `LOCKED · MEET THE REQUIREMENT`.
- Map shell text from `legacy/index.html` line 106 (eyebrow `BMBP / STUDIO ROUTE`, original heading `THE BROADCAST CIRCUIT`, original intro and key, default instruction `Select a room to read its rules. To travel, return to the game and walk through a door. Q or Escape closes this map. The game is paused.`), replaced at runtime by: intro `One route through every normal level. Earn optional secret rooms.`; key `ARROWS: LEVEL ORDER` / `GREEN: YOUR PROGRESS` / `DIAMOND: OPTIONAL SECRET`; instructions by context: title `Select a room to read its rules and secret clues. Start a run to travel through the circuit.`, co-op client `Select a room to read its rules. Your team is still playing while this map is open.` then `Combat continues while this map is open. Return to the arena to move. All survivors must use the same exit.`, co-op host `The whole team is paused. All survivors must use the same door to travel. Q or Escape closes the map.`, solo `Select a room to read its rules. Return to the game and use a door to travel. The game is paused.`; picker label `INSPECT A ROOM`, hint `Inspect a level and its secret requirement. Follow the arrows from 1 to 9.`, back button `← Back`.
- Room names, shorts, challenges, spawns and clues: tables in section 4.

## 6. State

Per run (the `circuit` object; the whole object is sent to co-op guests in every snapshot, 4007):

| field | type | meaning |
|---|---|---|
| `mode` | `'circuit'` | unused label |
| `current` | room id | room the team is in |
| `records` | `{[roomId]: RoomRecord}` | see 3.12; survives between rooms for the whole run; drives returns, secrets and the map |
| `path` | room id[] | every room entered, in order (grows on returns too) |
| `edges` | `[from, to][]` | every traversal; the map colours used route links |
| `entry` | 0-3 | door the team last entered by (the House boss spawn uses it) |
| `travel` | `{to, entry} \| null` | pending move during the transition phase |
| `doorLock` | seconds | doors ignored while > 0 |
| `hazardT` | seconds | time to the next floor strike |
| `roomsCleared` | int | count (not read anywhere) |

Other module state: `mapReturn` (`'pause' \| 'title' \| 'play'`), `mapSelection` (route id), `abandonedRides` (vehicle objects plus `room`, `ttl`), `roomEditor` (4.6). World fields this area reads or writes on `state`: `phase`, `phaseT`, `round`, `encounter`, `bonusT`, `bonusValue`, `bonusPerfect`, `lastCount`, `tenSecondCalled`, `giftChosen`, `transitionTo`, `exitIdle` (`{room, phase, x, y, prizes, elapsed, next}`, excluded from co-op snapshots), `experiment`, `roomBriefing`, `entrance`, `caption`, `captionT`, `spawned`, `prizes`, `lives`, `mode`. Per player: `x`, `y`, `invuln`, `vehicle` (position/velocity reset on entry), `hPickupSpot` (cleared on entry), `deadT`. Per enemy: nothing of its own; hazards are `{x, y, r, t, max, dead}`.

Must survive between rooms: `circuit.records` (cleared, gift, secret flags, stats, themed-room summaries and `xReturn` restore data), `path`/`edges`, `abandonedRides`, all player inventory and score (other areas). Everything in the arena lists is wiped on entry.

## 7. Controls and input

- Walking into an open door gap is the only way to travel (no button). Co-op: every connected living player must be at the same open door, and nobody may be respawning (4589-4595); only the host moves the team.
- `Q` toggles the map (8850; `KeyQ` in map mode closes it, 8794); `Escape`/`P` closes it through `togglePause`; gamepad button 8 (Back/View) opens it (8939) and closes it (8840). Buttons: `#pauseMap`, `#openMap` (HUD button, shown only while an exit is open, 7199), `#titleMap`, `#mapClose`.
- Map nodes: click, or Enter/Space on a focused node, selects it (8962-8963); the `#menuMapRoom` select and the NEXT button in the detail panel also select.
- `clearInputs()` on room entry, transition and opening/closing the map, so held keys never carry into a new room.

## 8. Sounds and voice lines

| when | sound / voice |
|---|---|
| Secret unlocked | `audio.play('power')` |
| Floor strike marked | `audio.play('warning')`; strike lands: `boom` via `explode` |
| Travel starts (`transition`) | `audio.stopVoice()`, `audio.play('clear')` |
| Prize room ends | `audio.stopVoice()`, announcer cue `prize` (variants "Big prizes!", "I'd buy that for a dollar!", "Big money!", "I love it!", taken in rotating order via `voiceVariants`, not at random; forced to priority 2 by `announce`) |
| Secret prize room or lounge starts | announcer cue `prize` |
| Prize countdown | `tenSeconds` ("Ten seconds!") on crossing 10 s; `count` tick each second below 6 s |
| Exit idle 8 s, then every 12 s | `idleGo` ("Go!", priority 2) |
| Map opens | `audio.stopVoice()`; closing to play calls `audio.init()` |
| Returning to a cleared room | no voice |

Wave and room-start voices (`wave`, `deadAir`, `go`) belong to `startWave`.

## 9. Drawing

- `drawCircuitWorld()` (2751-2763), drawn after the floor, doors and decals and before perk effects and hazard warnings (3491); also called by every themed room's world renderer. Nothing on the title screen.
  - Abandoned rides in the current room: the vehicle at `globalAlpha .55`, plus `ceil(ttl)+'S'` in gold (`#ffd766`) size 1 at `y-43`, drawn upright (counter-rotated for the rotating camera).
  - For every open portal: a pulsing ring radius 22, width 9, `globalAlpha = .13 + .05*sin(clock*4)`, colour `#d2a2ef` (secret) or cyan `#6ef1d2` (route and return); then a chevron (two width-3 lines) pointing out through the door: with outward direction `(dx, dy)` = N (0,-1), E (1,0), S (0,1), W (-1,0), `x = q.x - 8dx`, `y = q.y - 8dy`, lines from `(x - 8dx ∓ 6dy, y - 8dy ± 6dx)` to `(x + 3dx, y + 3dy)`.
- Door frames (`drawDoor`, 3163, doors area) use `hasOpenDoor`/`portalList`: exit strip cyan, secret `#d2a2ef`, warning pink, idle `#d3b355`. Door leaves slide open while `timer > 0` or the door is an exit (`d.open` eases toward the target at `dt*9`, 3076). `drawExtendedFloor` (7485) lights open gates `#7cf4c5`.
- Floor overlay: 3.19. Map SVG: 3.18, styled by `legacy/css/circuit.css` (links `#344954` 2 px, used `#77dab4` 3 px; node fill `#142731` stroke `#425f66`; selected/hover stroke `#f4cf61` 2.5; current fill `#1b413e` stroke `#82e7c3`; names 17 px bold Courier (12 px in compact map), status 11 px (8 px compact); secret dot `#23253d`/`#8d74aa`, open `#d7a8f3`/`#edcaff`).
- Effects off (`fx=false`): nothing in this area changes. The portal pulse keeps animating and the floor overlay is static either way.

## 10. Tuning

`dv(key, fallback)` returns the Dev Mode value only when Dev Mode is on and not in co-op (6561). Schema from 6429-6447 (tab `rooms`, one group per room: id `room-<id>`, title = room name, note = challenge) and 6422-6428 (group `spawnAll`, "Arrival controls").

| key | default | read in | schema (range, step, label, applies) |
|---|---|---|---|
| `room.<id>.gun` | catalogue gun | `roomDef` | choice of weapons, "First weapon supply", Restart room (rooms with a gun) |
| `room.<id>.doors` | `original` | `roomDef` | original / all / ns / ew / north / east / south / west, "Arrival doors", Next group (rooms with an encounter) |
| `room.<id>.mix` | `room` | `chooseRoomEnemy` | `room` ("Original mix") or any `DEV_NAMES` enemy, "Enemy mix", Next spawn (rooms with an encounter: geometry and the 14 ordinary/secret combat rooms) |
| `spawn.override` | `room` | `chooseRoomEnemy` | `room` or any enemy, "Enemy mix override", Next spawn (overrides every room's `.mix`) |
| `spawn.hazards` | true | `updateCircuit` | check, "Enable room floor attacks", Next attack |
| `room.<id>.hazard` | plan `hazardInterval` (heat 5.2, air 6.8) | `updateCircuit` | .5-60 s step .1, "Time between floor attacks" (rooms with a hazard) |
| `room.coinreturn.bonus` | 12 | `startSecretPrizes` | 1-300 s step 1, "Prize room timer", Restart room |
| `room.goldroom.bonus` | 12 | `startSecretPrizes` (all secret gold sweeps except Coin Return) | 1-300 s step 1, "Prize room timer", Restart room |

Related keys read by neighbours of this area: `room.<id>.seconds/low/high/cap/burst/interval` (`devProfile`, 6585-6589), `room.<id>.supply` (default 11.5, House 10), `room.vault.bonus` (18), `spawn.rate` (1, .1-8), `spawn.warning` (.5, .1-3), `spawn.surge`, `spawn.freezeClock`, `spawn.stop`, `spawn.supplies`, `test.entry` (entry door for dev tests, default `2`), `test.skipIntro` (dev entry into a prize room sets `phaseT = 2`, skipping the 1.8 s grace, and clears the banner), `vehicle.freezeTimer` (stops abandoned-ride countdowns, 2856), `player.speed` (ignored in prize phases, see Verifier additions).

## 11. Interactions

Calls out to: `makeFloor`, `adaptivePrepare` (via makeFloor), `resetGeometry`, `themePerkTransition`, `hLeave`, `inkLeave`, `gInit/tInit/rInit/hInit/xInit(true)`, `xInit`, `hStart`, `rStart`, `tStart`, `gStart`, `startVault`, `startBoss`, `startWave`, `arcadeShowRules`, `devTourEntered`, `devTourNextId`, `updateHUD`, `endRun`, `transition`, `spawnEnemy`, `hostileCount`, `chooseGeoEnemy`, `spawnPickup`, `addScore`, `announce`, `floatText`, `recordTeamSet`, `audio.play/say/stopVoice/init`, `setOverlay`, `clearInputs`, `menuMapDetails`, the themed-room step functions (`xStep`, `hStep`, `rStep`, `tStep`, `gStep`), `xData`, `xPaintShare`, `coopLife`, `drawVehicle`, `upright`, `ring`, `line`, `rect`, `pxText`, `adaptiveExitPoint`.

Called by: `resetRun` (initCircuit); `update` (updateCircuit; transition → enterCircuitRoom; bonus phases → finishPrizeRoom); `updateEncounter` (chooseRoomEnemy, roomScheduleStep, roomSpawnPlan); `startEncounter`, `devProfile` (roomSpawnProfile); `clearWave`, house jackpot (finishRoom); `hitPlayer`, `creditEnemy`, `addScore`, `collect`, `detonateWipe`, `continueGame` (roomRecord); robotron/halo/gauntlet (checkSecret mid-room, harmless before clear); render functions (drawCircuitWorld, portalList); `drawDoor`, `drawGeoDoors`, `drawExtendedFloor`, `updateEffects` (hasOpenDoor); arcade HUD/objective/markers (portalList); voice system (exitIdleAllowed, exitIdlePrompt); player movement (clampPlayerToRoom); map buttons and keys (openMap, closeMap, selectMapRoom); pause screen (roomDef().clue); dev tools (`devEnterRoom` 6623-6630 wipes a room's record and, for a secret, marks the parent cleared+gift+unlocked; dev action `unlock` 6717); room editor (ROOM_BLUEPRINTS, escapeHTML, enterCircuitRoom).

Runtime wrappers that change behaviour:
- Co-op (3536-3538 snapshot `coopBase`, then 4583-4595, 4606-4607): `placeAtEntry` (revive and fan out every connected player), `checkDoors` (host only; all living players at the same door; nobody respawning; uses `coopBase.transition`), `openMap`/`closeMap` (client-local map, instruction text).
- Arcade `announce` (7131-7133): banner ≤ 2.2 s, no sub line.
- Arcade `openMap` (7465): map intro and key text.
- Menu `setOverlay` (8815, 8715-8718): map instruction text.
- `refineSetup` (7701-7703): tilt and gauntlet catalogue text.
- `ROOMS.halo` / `SECRETS.reclaimer` added at 5784-5785.
- `endRun` wrappers (dev 6998, editor 9353) change the finish screen for tests.

Globals read or written: `circuit`, `mapReturn`, `mapSelection`, `abandonedRides`, `state`, `p`, `coop`, `dev`, `roomEditor`, `enemies`, `bullets`, `enemyBullets`, `pickups`, `particles`, `floaters`, `hazards`, `explosions`, `decals`, `flames`, `shotLines`, `sponsorGifts`, `boss`, `doors`, `BOUNDS`, `adaptive`, `room` (through the `is*` room tests), `floorCanvas`, `view`, `clock`, `muted`, `announcerVolume`, `document.hidden`.

## 12. Bugs, oddities and improvements

Provable from the code:

1. **Sub lines never show.** The arcade `announce` wrapper drops `sub`, so every hint written for the banner sub line (e.g. `NORTH TO CONTINUE / Q FOR MAP`, `12 SECONDS / HIDDEN GOLD RESERVE`, and `startWave`'s `SECRET: <clue>`) is dead text. During play the secret requirement is visible only on the pause screen and the map, and live progress only on the map.
2. **Reclaimer Cache promises supplies it does not give.** Its text says "Take the supplies", but only the Sanctuary spawns the heart, invulnerability and shield (`circuit.current === 'sanctuary'`, 2641).
3. **Secret gold-sweep timers share one key.** There are eight timed secret rooms (fusebox, lostfound, backlot, observatory, mailcar, coinreturn, relicvault, goldroom). Seven read `room.goldroom.bonus` (the Gold Room plus six themed-room secrets that borrow its key); only the Coin Return has its own. Dev Mode shows a timer field only in the Vault, Gold Room and Coin Return groups, so tuning "the Gold Room" silently retimes six other rooms. The lounge path also sets an unused `bonusT`.
4. **Hard-coded "12 SECONDS"** in the gold-sweep banner ignores the tuned timer.
5. **Last Stand progress text** is missing a space: `'$12,345/ $150,000 / …'`.
6. **Map drawing creates records.** `drawCircuitMap` and `clueStatus` call `roomRecord` for every route room, so opening the map adds nine empty records to `circuit.records` and to every co-op snapshot after that.
7. **The map ignores editor and dev overrides** (it reads `ROOMS` and `ENCOUNTERS` directly), while the rest of the game uses `roomDef`/`roomSpawnProfile`. The detail's "N seconds of arrivals" can disagree with a tuned room.
8. **Room clock is inconsistent across themed rooms.** Experiment rooms stop the clock while their `ready` countdown runs; Ringfall excludes its countdown from hit counting but not from the clock. Any room that uses a phase other than `combat`/`boss` for fighting never accrues time.
9. **Dead catalogue fields:** `ports`, `pos`, `circuit.mode`, `circuit.roomsCleared`, the themed rooms' `count`, and each blueprint's `waves` row in adaptive mode.
10. **`circuit.path` and `circuit.edges` grow on every entry, including returns**, and travel in every co-op snapshot.
11. **`chooseRoomEnemy` draws `Math.random()` even when it is not used** (geometry, which then calls `chooseGeoEnemy`, and the grunt fallback); hazard placement uses `rnd`. Spawns are not reproducible.
12. **`portalList()` is rebuilt many times per frame** (four door draws, four `hasOpenDoor` checks in `updateEffects`, extended floor, HUD, markers, doors), and each call can allocate a dev `roomDef` copy.
13. **The exit reminder reads `document.hidden`, `muted` and announcer volume inside the simulation step**, so a hidden tab changes simulated state (`state.exitIdle`).
14. **"END ROOM TEST" leads to `endRun(true)`**, so finishing a practice room shows the win screen unless a dev wrapper rewrites it.
15. **Returning into the House** shows `BACK TO THE HOUSE / Use the north door to continue.` while the north door is `CASH OUT`.
16. **The Tilt and Gauntlet text is rewritten at startup** (7701-7703), so the catalogue text in 2428/2435 is never what players read.
17. **A downed co-op player blocks travel for the whole team** until they respawn (`all.some(q => q.deadT > 0)`), and every out player is revived with 1 life on each room entry (the `placeAtEntry` wrapper). These are design choices hidden inside wrappers.
18. The portal pulse ignores `fx` (reduced motion).

Improvements for the rebuild (keep every feature and the game-show feel):

- Make each room a data row with typed fields (`kind`, tier, theme, colour, gun, hazard, doors, plan, secret id, text) plus a secret rule as data. Ordinary rules become thresholds on shared stats (`kills`, `chain`, `vehicles`, `air`, `fire`, `score`, `prizes`, `time`, hits); themed rooms provide `met`/`progress` through their contract hook. Keep `maxHits`, `seconds`, clue and progress text per rule, and give every prize room its own timer.
- Keep judging secrets exactly once at clear, and keep "no death, wipe or continue" universal. Show a small live secret-progress line on the HUD (using the existing `progress` strings) and turn it red when it becomes `MISSED THIS RUN`, so players can chase secrets without opening the map.
- Show banner sub lines (or fold the useful ones into the caption) so the door hints and timers reach players.
- Compute the portal list once per simulation step and store it in room state for drawing, HUD and co-op. Keep the door geometry: a 72-unit trigger gap, 4 units from the wall.
- Use the simulation's seeded RNG for enemy choice and hazard placement, and only draw a random number when the weighted mix needs it.
- Make `roomRecord` reads pure (return a shared empty record) and create records only on entry or on a write.
- Store `path`/`edges` as a set of first traversals, or cap them.
- Move the idle reminder's decision (8 s still, then every 12 s, 1 s retry) into presentation, driven by simulation facts (phase, hostiles, player movement, prizes).
- Freeze the portal pulse at its mean alpha (.13) when effects are off.
- Fix the Reclaimer supplies (spawn Ringfall-appropriate supplies, or change the text), the Last Stand spacing, and the House return caption ("Use the cash-out door").
- Drop the dead fields; have the map read the effective room definition.

## Verifier additions

Checked against `legacy/js/game.js` by an independent pass. More than 15 numbers and claims were checked and found correct: all `SECRET_RULES` thresholds, hit limits, time limits and clue texts; every `ROOMS`/`SECRETS` field (name, short, tier, theme, kind, count, gun, colour, pattern, vehicles, hazard, pos, ports, challenge, spawn); every `ENCOUNTERS` row; every `ORDINARY_SPAWN_MIXES` row and the per-cycle composition table; the serpentine map coordinates and viewBox sizes; the door trigger, entry and chevron coordinates; the floor-overlay geometry; the prize grids; the timers (.8/1/.6 door locks, 1.25 s transition, 1.8 s prize grace, 4 s first strike, 5.2/6.8 s strike intervals, 8/12 s idle reminder). The fixes made above: `doors` is at line 339; Gauntlet enemy types can be forced anywhere; the fuller damage-hit and chain rules; what `audio.say` returning true means for the idle reminder; the full editor validation list; the editor `test` object; the count of timed secret rooms in bug 3; and Dev Mode schema details. The rest is below.

### A. Prize-room movement and pickup reach

- In phases `bonus` and `secretBonus` the player's base walk speed is a fixed **280** units/s (then × the sponsor speed bonus, × the Gauntlet hero factor), ignoring `player.speed` (2879). Pickup magnet reach is **69** units in those phases, 210 in `jackpot`, else 55, all × (1 + magnet bonus) × `player.magnet` (391). An item is collected within 22 units (28 on a vehicle).
- `updateItems` is skipped in `bonusEnd` (and in `transition`, `intro`), so nothing is collected after the Vault ends (leftovers are cleared by `finishPrizeRoom` anyway). A lounge runs in `secretExit`, where items are collected normally.
- `spawnPickup` clamps every item to x 100-861, y 103-454 (1219). The prize grids are well inside that box.

### B. Rule cards in themed-room secret rooms

`arcadeShowRules(id)` (1539-1547) runs for themed rooms and for any secret whose parent is a themed room. `ARCADE_RULES` has entries only for the ten themed rooms, so their secret rooms get fallback cards:
- `secretBonus`: action `BONUS ROOM!`, steps `Collect as many prizes as you can.` / `Watch the bonus timer.` / `When it ends, use the return door.`
- `lounge`: action `TAKE YOUR PRIZES`, steps `This room is safe. Take the prizes.` / `There is no timer. Collect the supplies.` / `Leave through the marked return door.`
- The card lasts 4.5 s. While it is up, `update` returns early (3092), so the prize timer, the 1.8 s grace and the whole simulation wait for it. It also sets `state.banner = null`, which removes the room-name banner that `startSecretPrizes` just raised (the caption stays). The a11y status is `<NAME>. <action>. <steps joined>. Combat is paused. Enter or Let's go to start.`
- The ordinary route's secret rooms (fanclub … sponsors, goldroom, winners) get no card.
- The lounge card also promises supplies, which only the Sanctuary has (adds to bug 2).

### C. The House and the Vault clocks

- The House's 90 s limit counts only phase `boss`. The 3.8 s `bossIntro` and the 2.9 s `bossDeath` are not counted, but hits taken during `bossIntro` do count toward `damageHits`.
- `livesAtDefeat` is written when the boss reaches 0 hp (1316: solo `state.lives`; co-op the minimum over connected players), before the jackpot's `addScore(50000)` can award an extra life. `finishRoom` (and so the secret judgment) runs at the jackpot, 2.9 s later.
- After the jackpot the phase goes `jackpot` (3.8 s) → `intermission` (gift) → `exit` when the gift is chosen (2841). `victoryExit` is used only when the team comes back into the House from the Winner's Lounge.
- `startBoss` places the player with `placeAtEntry(circuit.entry)`. That is why `circuit.entry` is kept.
- The Vault's room clock never runs (phase `bonus`), which is why its rule has no `seconds` and uses `vaultSecondsLeft >= 3` instead.

### D. Global `room` is the theme

`makeFloor(which)` sets the module-level `room = which`, the **theme**, not the room id (323). `isGauntlet`, `isTilt`, `isRobotron`, `isGeoRoom` and `isHalo` test `room`, while `isX()` tests `circuit.current`. So every secret prize room and lounge whose theme is `vault` counts as `room === 'vault'` (vault palette in `drawExtendedFloor`), and `fan`/`cold`/`pit` rooms use the default palette.

### E. More oddities (provable)

19. **`paintRoomFloor` is not skipped for Ringfall or the five experiment rooms.** It paints a tint and name plate onto `floorCanvas`, which those rooms never draw (their renderers replace it). This is wasted work with no visible effect.
20. **The base floor's wall signs are never visible.** `makeFloor` paints `CASH IS KING` / `BMBP // LIVE FROM STUDIO 08` / `THE HOUSE ALWAYS WINS` / `BIG MONEY. BIG PRIZES.` / `YOUR LIFE. THEIR ENTERTAINMENT.` / `NO REFUNDS. NO REGRETS.` at y 28 and y 501. These lie outside the `drawExtendedFloor` clip window `(72, 82, 816, 395)`, which paints over everything outside it.
21. **The map detail inserts unescaped HTML.** `updateMapDetail` concatenates `cfg.name`, `cfg.challenge` and `cfg.spawn` into `innerHTML` unescaped. Only the secret name, clue and state line go through `escapeHTML`. This is safe with today's catalogue, but a rebuild should use text nodes.
22. **Dev override can force Gauntlet enemies (including `gWarden`) into ordinary rooms** (see 3.4). The field's own help text says "Other rooms keep their original mix", which is not what the code does.
23. **The idle reminder can nag about a gift that is about to be auto-picked.** In `intermission` the arcade `update` wrapper (7137-7150) auto-chooses each seat's first sponsor gift after 10 s (`giftChoiceLeft`), which moves the phase to `exit`/`secretExit`. The 8 s reminder `Go! Take one sponsor gift…` can therefore fire 2 s before the game picks for the player.
24. **Themed-room secret prize rooms never show their name banner** (see B).

### F. Player-facing text not listed above

- Pause note (3526, solo only; co-op replaces it at 4610): `<ROOM NAME> · ` + (in combat with an encounter: `<n> seconds of arrivals left.` or `Clear the remaining enemies.`, then ` · `) + (`Secret: <clue>` if the room has a clue, else its challenge). Together with the map, this is the only in-run place the secret requirement is shown.
- Secret combat rooms' `startWave` banner sub: `SECRET ROOM / <SPAWN IN CAPS>` (dropped by the arcade wrapper, like `SECRET: <CLUE>`).
- Vault start (`startVault`, 1105-1133, prize area): banner `PRIZE RUSH / 230 PRIZES`, caption `Eighteen seconds. The prizes cover the room. Use a door when time ends.`, voice `bonus`, dropped sub `SECRET: ALL 230 PRIZES / FINISH WITH 3s LEFT`.
- Abandoned ride float text: `ON FOOT / TIMER RUNS`.
- Route lobby note (7452): `9 normal levels, one route. Secret rooms open only when your team meets their requirements.`

### G. Co-op door details

- `coopAtDoor(q)` (4214) runs `portalList().find(port => doorReached(port.side))` as player `q` and returns that side or `null`. The co-op `checkDoors` needs every connected player with lives (`coopLife > 0`) at the same side, with nobody at `deadT > 0`. It then calls the unwrapped `coopBase.transition` as the first such player, which re-checks that player's `doorReached`. With no living player, nobody travels.
- The co-op HUD (4210) shows how many living players are already at a door while portals are open (co-op area).
