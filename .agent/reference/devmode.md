# Dev Mode: rebuild reference

Legacy source: `legacy/js/game.js` 6296-6998 (schema, gateway, tools, panel, diagnostics, wrappers), plus the three themed schema builders it calls (`tDevSchema` 5406-5408, `rDevSchema` 5734-5745, `hDevSchema` 6248-6257), the themed dev tool rows (tilt 5401-5424, robotron 5728-5762, halo 6236-6290, gauntlet 5125-5156) and the reads listed in section 11. Styles: `legacy/css/dev.css` (69 lines, linked as `#bmbpDevStyles` from `legacy/index.html` line 18), the diagnostics style block at game.js 6915-6934, and the menu restyle at 7927-7935, 7960, 7973, 7980. No markup lives in index.html: `devSetup` builds every element at start-up.

All numbers below were read from the code; the schema tables in the appendix were dumped from the running legacy game (headless Chromium), so computed defaults (room profiles, weapon rates, enemy specs) are exact.

## 1. Purpose

A local, solo-only test lab (F8) that edits 871 tuning values in 160 groups on 13 tabs, starts any of the 37 rooms directly (or a fixed 37-room tour), and turns the run into a "test" that saves no records.
It provides 24 named one-shot test actions plus manual spawn (heal, clear enemies, finish the room, spawn, board a vehicle...; section 3.13), room-specific tool rows for the four big themed rooms, presets, settings import and export, and a JSON test report.
It adds pause-and-step (F9), a game-speed control, a live diagnostics panel, debug drawing (hit circles, ranges, ids, health) and floating damage numbers. Every tuned value reaches the game through one gateway, `dv(key, fallback)`.

## 2. Line index

| Sub-feature | Legacy lines |
|---|---|
| `DEV_KEY='bmbp-dev-tools-v1'` (localStorage key) | 6296 |
| `ENEMY_SPECS`: merged `[hp, speed, radius, value]` table of all 61 enemy types (X, H, R, T, G, GEO spreads + 10 base types inline). Also used by `spawnEnemy` (1063) and the room editor (8982-9104) | 6297 |
| `DEV_NAMES`: 61 enemy display names (themed name tables spread + 18 inline names) | 6298 |
| `DEV_TABS`: 13 tab ids and labels (order = sidebar order) | 6299 |
| `DEV_SCHEMA` (null-prototype map key→field) and `DEV_GROUPS` (ordered list); `devGroup`, `devField`, `devChoice` | 6300-6305 |
| `devRoomChoices`: 37 rooms, secret names suffixed `' · SECRET'` | 6306 |
| `DEV_TOUR_ROUTE` (frozen, 37 ids, each secret right after its parent) | 6307-6308 |
| `DEV_DIAGNOSTIC_KEYS` (toggle key choices) | 6309 |
| `devGunChoices` (7 weapons) | 6310 |
| Schema: Quick Test (start, tour, loadoutAdvanced, helpers) | 6312-6336 |
| Schema: Player + perks (movement, protection, wipe, throw, pull, vehicles, boosts) | 6337-6370 |
| Schema: Weapons (weaponAll, one group per weapon) | 6371-6395 |
| Schema: Enemies (enemyAll, one group per type, enemyGeo) | 6396-6421 |
| Schema: Rooms + spawns (spawnAll, one group per room) | 6422-6446 |
| Schema: The House (bossMain, bossAdvanced) | 6447-6474 |
| Schema: Effects | 6475-6482 |
| Schema: Diagnostics (display, fields loop, visual inspection, damage feedback) | 6483-6496 |
| Schema: Gauntlet (gntStart, gntSources, gntHealth, gntThreats, 4 hero groups, gntVisuals) | 6499-6546 |
| Themed schema calls `tDevSchema(); rDevSchema(); hDevSchema();` | 6548 |
| Late additions: 5 fields appended to `tiltStart`, `gnt.kingSummonGap` to `gntThreats`, `gnt.skipClassChoice` to `gntSources` | 6549-6558 |
| `dev` singleton | 6560 |
| `dv()` gateway | 6561 |
| `devNormalize`, `devClean` | 6562-6572 |
| Start-up load from localStorage | 6573 |
| `devPersist`, `devStatus`, `devChanged`, `devSessionAllowed` | 6574-6577 |
| `devActivate`, `devDisable` | 6578-6584 |
| `devProfile` (room arrival profile with overrides) | 6585-6589 |
| `devEnemyTune` | 6590-6596 |
| `devBossTune`, `devWeaponTime` | 6597-6598 |
| `devApplyLive` | 6599-6607 |
| `devLoadout`, `devEquip` | 6608-6616 |
| `devSetBossPhase` | 6617-6622 |
| `devEnterRoom` | 6623-6631 |
| `devStart`, `devStartAll` | 6632-6644 |
| Tour: `devTourNextId`, `devTourEntered`, `devTourNext`, `devTourStep`, `devTourLabel` | 6645-6667 |
| `devResume`, `devExit` | 6668-6669 |
| `devOpen`, `devClose` | 6670-6680 |
| `devInspect`, `devAdvance` (pause and step) | 6681-6687 |
| `devAction` (24 actions + `enable`, `tourStart`, themed prefixes) | 6688-6745 |
| `DEV_ACTION_NAMES` (status names of the 24 actions) | 6746 |
| `devFieldHTML`, `devOptions`, `devButton` | 6747-6753 |
| `devResetGroup`, `devSelectTab`, `devFilter` | 6754-6769 |
| `devSyncUI` | 6770-6783 |
| Presets: `devSavePreset`, `devLoadValues`, `devBuiltIn` | 6784-6798 |
| `devDownload` | 6799 |
| Telemetry: `devStandardDamageStats`, `devWeaponStats` | 6800-6825 |
| `devDiagnosticSections` (9 sections) | 6826-6842 |
| `devDiagnosticsVisible`, `devToggleDiagnostics`, `devRenderDiagnostics` | 6843-6864 |
| `devParticleCount`, `devSnapshot` (test report) | 6865-6866 |
| `devReadouts` (Effects-tab readout grid, dock stats) | 6867-6874 |
| `devUpdateBadge` | 6875 |
| `devDrawDebug` (canvas debug layer) | 6876-6886 |
| `devSetup`: launch buttons on title, pause, end | 6888-6890 |
| Quick shortcuts, "Current test" action box, Presets section HTML | 6891-6894 |
| Per-tab panel HTML (pickers, groups, tab tool boxes) | 6895-6909 |
| Overlay shell (header, sidebar, search, footer) | 6910-6911 |
| Badge, inspect bar, diagnostics panel, their inline CSS | 6912-6934 |
| Pointer-event shielding, toggle and next-map wiring, pause dock | 6935-6937 |
| Button wiring, click and change delegation, search, pickers, presets, export, report, import | 6938-6961 |
| Keyboard handler (capture phase) | 6962-6980 |
| 250 ms refresh interval; first `devSyncUI` | 6981-6982 |
| Wrappers of `update`, `render`, `startBoss`, `endRun` | 6984-6998 |
| Floating damage numbers (`floatDamage`, `drawDamageNumbers`) | 1039-1058 (called 1254, 1311, 2006, 2007, 2104, 5253, 5860, 5862, 5872; drawn 3498) |
| Frame loop `sim.speed` | 8954 |
| Themed practice starters that run as dev tests (`gPractice`, `tPractice`, `rPractice`, `hPractice`) | 5125-5126, 5401, 5729, 6236 |
| Menu integration: `menuStartPractice`, `menuRestart` | 8323-8338 |
| Menu integration: `menuBuildDeveloper`, `menuDevSync` | 8674-8688 |

## 3. Mechanics

### 3.1 Schema model

- A **group** is `{tab, id, title, note, advanced, entity, fields[]}`. `advanced=true` groups render collapsed (`<details>` without `open`). `entity` ties a group to one weapon id, enemy type or room id; the panel shows only the group for the entity picked in that tab's picker.
- A **field** is `{key, label, value (default), min, max, step, unit, when, help, type, group, tab, entity}`; `type` is `check` when the default is boolean, `number` otherwise; `devChoice` makes a `select` with `options` (`{value: label}`), `min=max=step=0`, and default `when='Next test'`. `devField` defaults: `step=1, unit='', when='Live', help=''`.
- Keys are dotted (`area.name` or `area.<entity>.name`). Registering a key twice would overwrite `DEV_SCHEMA[key]` but keep two field rows; the legacy list has no duplicates.
- Counts (dumped): 13 tabs, 160 groups, 871 fields (Quick 21, Diagnostics 18, Player 36, Weapons 49, Enemies 307, Rooms 174, Gauntlet 49, TILT 35, Robotron 43, Halo 106, House 26, Effects 7, Presets 0). Types: 736 number, 59 check, 76 select.
- Generated groups: one per weapon (7, fields depend on the weapon), one per enemy type (61: 4 fields, or 6 for the 25 shooter types), one per room (37: 0 to 11 fields depending on whether the room has an encounter (8 fields), a first gun, a supply timer, a hazard, a prize timer), one per Gauntlet hero (4 × 3), one per Ringfall gun (10 × 3-4), one boost stack per BOOSTS entry (8), one drive speed per vehicle (3), nine diagnostics section switches.
- Defaults are taken from the live data tables at load time (`WEAPONS`, `ENEMY_SPECS`, `roomSpawnProfile(id)`, `ROOMS[id].gun`, `VEHICLE_STATS`, `BOOSTS`, `G_HEROES`, `H_GUNS`) or from constants (`INVULNERABILITY_SECONDS=6`, `VEHICLE_ENTRY_PROTECTION_SECONDS=1.5`). Many other defaults are literals that duplicate a constant elsewhere (e.g. `ability.pullRange` 71.25 = `PERK_PULL_RANGE`, `boss.phaseBreak` 1.8 = `HOUSE_PHASE_BREAK`, `boss.addDuration` 90 = `BOSS_REINFORCEMENT_SECONDS`); all such pairs match today (checked).
- Group order in the DOM = registration order, except the Quick tab, which sorts to `start, tour, helpers, loadoutAdvanced` (6900).

### 3.2 The gateway `dv(key, fallback)` (6561)

`dv(key,fallback) = dev.active && !coop.running && key in dev.values ? dev.values[key] : fallback`.

- When a test is active, **every** schema key returns its Dev value, including untouched defaults. So the Dev default, not the fallback, is what a test uses (section 12 lists where this changes behaviour).
- Outside a test (or online), the call site's fallback is used. Fallbacks are literals, constants, per-instance values (`p.speed`, `w.burnDamage`) or room-editor plan values (`plan?.surge??true`, `plan?.warning??.5`, `plan?.supplies??true`).
- All literal fallbacks equal the schema default except `inspect.damageNumbers` (default true, fallback false at 1041/1049), which is intentional: numbers only show in tests.
- 513 `dv()` calls (474 of them outside the dev range, 39 inside; verifier recount) read 286 distinct literal keys plus computed keys (`'weapon.'+type+'.seconds'` etc., list in 11.2). Every literal key read exists in the schema. Some computed keys do not (section 12, item 4).
- Direct `dev.values[...]` access (bypassing `dv`) is used where the value must apply regardless of `dev.active`: writes by the themed starters before a test begins (5126, 5156, 5401, 5424, 5729, 5762, 6236, 6290; not validated, persisted by the following `devStart`), reads in the Gauntlet tools (5136 `gnt.hero`, 5139 `gnt.holdKing` temporarily cleared) and inside dev code.

### 3.3 Values, validation and storage

- `dev.values` starts as `{key: default}` for all 871 fields (6560).
- `devNormalize(f, value, strict)`:
  - check: must be boolean; else strict throws `'Use true or false for '+label+'.'`, lenient returns default.
  - select: must be a string that is an own key of `options`; else `'Invalid option for '+label+'.'` / default.
  - number: must be a finite number; else `'Enter a finite number for '+label+'.'` / default. Then `clamp(value,min,max)`; if `step===1` → `Math.round`, else rounded to 5 decimals. Other steps are not snapped (0.37 is accepted for a step of 0.5).
- `devClean(values, strict)`: throws `'The preset must contain a settings object.'` if `values` is not a plain non-array object. Returns a full value map: every schema key, taken from `values` when present (normalized) else default. Unknown keys are dropped.
- Start-up (6573): `JSON.parse(localStorage[DEV_KEY]||'null')`; if `version===1`: `values=devClean(s.values)` (lenient) and up to 20 presets (`Object.entries(s.presets).slice(0,20)`) whose name is ≤ 40 characters, each `devClean`ed (a failing preset is skipped). Any exception → `dev.storageOK=false`.
- `devPersist()` writes `{version:1, values, presets}`; success sets `storageOK=true`, failure `false`. Called on every field change, preset save or delete, load, reset, and at every `devStart`.
- Saved values never enable Dev Mode by themselves; the sidebar says so.

### 3.4 Session rules

- `devSessionAllowed() = coop.role==='solo' && !coop.running && !coop.starting`. Every action, start, exit and the diagnostics require it.
- `devActivate()`: refuses outside a solo session. If not yet active: `recordCheckpoint()` (commits the run's records so far), `records.run=null`, `p.record=null`, `dev.active=true`, `geoPractice=false`, hides `#geoExitPractice`. Always: `state.devTest=true`.
- `devDisable()`: `active=false`, `tour=null`, removes damage floaters, `records.run=null`, `p.record=null`, hides `#devDock`, `#devBadge`, `#devInspectBar`, `#devDiagnostics`. Called by `resetRun(true)` (title demo), `startGame`, `beginGeometryPractice`, `menuHome`, the room-editor test start (9183) and `devExit`.
- Records: `recordCheckpoint` returns early when `dev.active || state.devTest` (4337); `recordBegin` skips run tracking (4323-4324); `endRun` skips the local best score (1332).

### 3.5 Starting a test: `devStart(id=test.room, phase=null, all=false)` (6632)

Order:
1. Not solo → status `'Leave online co-op before you start a local test.'`, stop. Unknown room id → stop silently.
2. `roomEditorEndSession()`. `dev.tour=null`; if `all`, `menuUI.practice=null`.
3. If `phase!==null`: `boss.startPhase=String(phase)`.
4. `test.room=id`; `devPersist()`; `devActivate()`; stop the perk-choice timer (`clearInterval(perkTimer); perkTimer=0`); `audio.init()`; `audio.resetVoice()`.
5. `resetRun(false)` (fresh `state` and `p`); `state.devTest=true`; `state.mode='play'`; `state.perk=test.perk` (the perk screen is skipped).
6. If `all`: `dev.tour={active:true,index:0,wait:null,finished:false}`.
7. `devEnterRoom(id)`; `circuit.path=[id]`; `circuit.edges=[]`; `devLoadout()`; `audio.stopVoice()`.
8. `returnMode='play'`; `setOverlay(null)`; hide dock; `clearInputs()`; focus canvas; `touchHintUntil=clock+4`; `updateHUD(true)`; `devUpdateBadge()`.

Runtime wrappers add (outermost first): the menu wrapper (8814) clears `menuUI.practice` if called from the panel (`mode` dev or devStep); the class-choice wrapper (7645-7646) switches to `mode='classChoice'` and shows the Gauntlet class overlay if `state.gClassChoice.active`; the arcade wrapper (7324-7325) calls `enterImmersive()` when the mode is play.

`devStartAll()` = `devStart(DEV_TOUR_ROUTE[0] /* 'money' */, null, true)`. The footer START button calls `devStartAll` when `test.mode==='all'`, else `devStart()`.

### 3.6 Entering a room: `devEnterRoom(id, clean=true)` (6623)

1. Needs `dev.active` and a valid id.
2. If `clean`: delete `circuit.records[id]` (the room plays as unvisited); if it is a secret room, mark its parent `cleared`, `gift`, `secretUnlocked` = true.
3. Reset travel state: `circuit.travel=null`, `state.transitionTo=null`, `state.win=false`, `deathWait=0`, `freeze=0`, `exitIdle=null`.
4. `enterCircuitRoom(id, Number(test.entry))` (entry side 0 N, 1 E, 2 S, 3 W; default 2).
5. House: `devBossTune()`; if `test.skipIntro` or `boss.startPhase!=='1'` → `devSetBossPhase(startPhase)`. (The `startBoss` wrapper does the same again; section 12.)
6. If `test.skipIntro`: `state.banner=null`; in `bonus`/`secretBonus` phases set `phaseT=2`.
7. `dev.room=id` (also moves the Rooms-tab picker target); `devUpdateBadge()`.

### 3.7 Loadout: `devLoadout()` (6608)

Only while active. In order:
- `p.vehicle=null; p.r=10; p.deadT=0; state.deathWait=0; state.lives=test.lives; p.shield=test.shield; p.invulnerabilityT=0; p.invulnerabilityMax=6; p.invuln = test.skipIntro ? 0 : 2.5`.
- `state.perk=test.perk`; `state.nukes = currentPerk()==='A' ? wipeCapacity() : 0`; `nukeCD=pullCD=pullT=0`.
- `state.boosts[k]=boost.<k>` for all 8 boost ids (each stack adds a legacy per-stack amount in `bonusValue`, 382-388: damage .2, rate .06, speed .05, ammo 7×.125=.875 s, magnet 17.5/55, prize .2, specialization .1, luck 5).
- `devEquip(test.weapon)` → `resetWeaponInventory(type)` (sets weapon, level 1, timer = `weaponTime`, clears stored and slots; perk E puts it in slot 1).
- Perk E: `pickupSpecialWeapon(test.stored)` and `(test.third)` when not `'none'`.
- Perk F: `p.weaponLevel=round(test.weaponLevel)`.
- `p.storedWeapon = perk B && test.stored!=='none' ? test.stored : null`; `storedWeaponMax=storedWeaponT=devWeaponTime(stored)` or 0.
- Gauntlet: `gSetHero(p, gnt.hero, true)`; `p.gPotions=min(gnt.startPotions, gnt.potionCap)`; `gPotionCD=0`.
- Ringfall: `hPlayerInit(p,true)`; perk F sets every `p.hGuns[i].level=round(test.weaponLevel)`.
- `updateHUD(true)`.

`devWeaponTime(type,q)` = `weaponDurationValue` (393-395): `(dv('weapon.<type>.seconds',7) × dv('weapon.durationScale',1) + ammoBonus) × (perk E ? .5 : 1) × (minigun ? 1+specialization : 1)`. The core `weaponTime` is itself defined as `devWeaponTime` (416).

### 3.8 Tuning applied to spawned things

- **Enemies** (`devEnemyTune`, called at the end of every `spawnEnemy`, 1075, and by *Apply values to live enemies*): first call stores `e.devBase={hp:e.baseHp, speed:e.speed, r:e.r, value:e.value}`. Keeps the health fraction `clamp(hp/maxHp, 0, 1)` (1 if no maxHp). Then
  - `baseHp = dv('enemy.<type>.hp') × dv('enemy.hp') × (type==='hZealot' ? dv('halo.bossHP',210)/210 : 1)`;
  - `hpScale = test.healthScale`; `maxHp = baseHp × hpScale`; `hp = max(.001, maxHp × fraction)`;
  - `speed = dv('enemy.<type>.speed') × dv('enemy.speed')`; `r = dv('enemy.<type>.radius')`; `value = dv('enemy.<type>.value')`.
  Because every key is present, the stored base values are never used during a test (the per-spawn random speed offset of ±6 is lost; checked in the browser: 8 grunts all at exactly 67).
- `test.healthScale` also feeds `coopHealthScale()` in solo (3569), so spawn-time health and themed shields scale too.
- **The House** (`devBossTune`): `ratio=hp/maxHp`; `baseHp=boss.hp`; `hpScale=test.healthScale`; `maxHp=baseHp×hpScale`; `hp=max(.001, maxHp×ratio)`.
- **Boss phase** (`devSetBossPhase(n)`, needs a live boss): `n=clamp(round(n),1,3)`; `hp=maxHp×(4-n)/3`; position `x=480, y=178`; `t=phaseT=combatT=transitionT=0`; `tell=charge=recovery=volleyTell=coreTell=0`; `shotT=.8, ringT=1.5, mortarT=2.8, chargeT=3.8, addsT=9`; `aimLocks=[]`; `sweepAngle=0`; `damageFxT=0`; `state.phase='boss'`, `phaseT=0`, `banner=null`; clears `enemyBullets` and `hazards`. With default settings (`skipIntro` on) every House test skips the intro and starts phase 1 at full health.
- `boss.hold` (1311): damage cannot take the House below `phaseBoundary + .01` (boundary = `maxHp×(3-phase)/3`, 0 in phase 3), so it never changes phase or dies.
- **Room arrivals** (`devProfile(id)`, used by 1442, 1462, 572): starts from `roomSpawnProfile(id)`; `cap=room.<id>.cap`; `low=min(cap, room.<id>.low)`; `high=min(cap, room.<id>.high)`; returns `{seconds, target:[low, max(low,high)], cap, burst:min(cap, room.<id>.burst), interval: room.<id>.interval / spawn.rate}`.
- `roomDef()` (2532-2533) returns `gun=room.<id>.gun` and a door `pattern` from `room.<id>.doors` (`all [0,1,2,3]`, `ns [0,2]`, `ew [1,3]`, `north [0]`, `east [1]`, `south [2]`, `west [3]`, `original` = unchanged).
- `chooseRoomEnemy` (2543): forced type = `spawn.override` unless `'room'`, else `room.<id>.mix`; used only when it is a known type and (X type → its own X room; GEO → geometry; T → tilt; R → robotron; H → halo). Gauntlet (G) types are not filtered. A global override that is invalid for the current room also suppresses that room's own `room.<id>.mix` (the code falls back to the normal mix, not to the per-room choice).

### 3.9 Live changes: `devApplyLive(key)` (6599)

Run after every field change, group reset and value load:
1. `inspect.damageNumbers` turned off → remove damage floaters (even when no test is active).
2. Stop if not active.
3. `fx.cap` → trim `geo.particles` from the front to the new cap.
4. `boost.<id>` → `state.boosts[id]=value`.
5. Always: `state.nukes=min(state.nukes, wipeCapacity())` (wipe capacity changes apply now).
6. `enemy.fire` turned off → every enemy `lock=false, tell=0`.
7. `updateHUD(true)`, `devReadouts()`, `devUpdateBadge()`.

Change handler (6949-6952): reads checkbox `checked`, number `Number(value)` (empty → NaN), or select value; `devNormalize(strict)`; on success `devApplyLive`, `devPersist`, `devSyncUI`, status `label+' set. '+(active ? when+'.' : 'Start a test to use it.')`; on error `devSyncUI` (restores the old value) and status = the error message. Number inputs commit on `change` (Enter blurs the field, 6971).

### 3.10 Per-step hooks (update wrapper, 6985-6992)

Before the wrapped step, if active and `mode==='play'`:
- `player.infiniteAbility`: `state.nukes=wipeCapacity()`, `nukeCD=0`, `pullCD=0`.
- `player.infiniteWeapon` and weapon not blaster: `p.weaponT=max(p.weaponT, dt+.01)`.
Then the wrapped step, then `devTourStep(dt)`.

`sim.speed` (frame loop 8954): when `mode==='play'`, `accumulator=min(.3, accumulator + dt×simSpeed)`, then fixed steps of `STEP=1/60`; the co-op pose timestamp divides by `simSpeed`. So 3× runs up to 3 steps per 60 Hz frame and the .3 s cap limits catch-up.

### 3.11 The tour (37 maps)

Route: parents `money, motor, dead, rotor, cross, furnace, last, vault, house, geometry, gauntlet, tilt, robotron, halo, powder, haunted, paint, drift, train`, each followed by `ROOMS[id].secret` when present:
`money, fanclub, motor, garage, dead, coldstore, rotor, hangar, cross, offcamera, furnace, coldfeed, last, sponsors, vault, goldroom, house, winners, geometry, gauntlet, relicvault, tilt, coinreturn, robotron, sanctuary, halo, reclaimer, powder, fusebox, haunted, lostfound, paint, backlot, drift, observatory, train, mailcar` (geometry has no secret).

- `devTourNextId()` = `route[index+1]` or `'finish'`.
- Entering any route room while the tour is active (`enterCircuitRoom` 2621 → `devTourEntered`): `index=route.indexOf(id)`, `wait=null`; if `tour.refill` → `devLoadout()` (off: inventory, boosts and lives carry over).
- Each step, `devTourStep(dt)` does nothing unless: active, tour active, solo, `mode==='play'`, not stepping, input not blocked (no room briefing, entrance or input lock), no Gauntlet class choice, player alive (`deadT<=0`, `lives>0`, `deathWait<=0`). If the phase is not one of `exit, bonusEnd, secretExit, victoryExit` → `wait=null`. Otherwise `wait` starts at `tour.delay` (default 3 s), counts down, and at 0 calls `devTourNext()`.
- `devTourNext()` (also the NEXT MAP button): needs play or devStep mode; `'finish'` → `tour.active=false; finished=true; endRun(true)`; else `devEnterRoom(next)` (clean), `clearInputs()`, `devReadouts()`, `devUpdateBadge()`.
- While the tour is active, `portalList` (2576) replaces the room's exits with one north door (side 0) to the next map, labelled `'NEXT TEST: '+short` or `'FINISH MAP TOUR'`; walking through it is an equal way to advance.
- `endRun(true)` during a tour marks it finished (wrapper 6998). `menuRestart` with a tour restarts the whole tour from map 1 (8334); otherwise a practice restarts that practice, and any other Dev test restarts `circuit.current` as a fresh single-room test (8336; this overwrites and persists `test.room`). During a test or practice the end screen's PLAY AGAIN / NEW CONTESTANT button is intercepted by a capture listener (8672) and calls `menuRestart`.
- Label (`devTourLabel`): no tour → `'Single room'`; else `('Tour finished' | 'Map i / 37') + ' · ' + roomDef().short + (wait ? ' · next in X.X s') + (active ? ' · ' + ('Finish next' | 'Next: '+short))`.

### 3.12 Panel open, close, pause and step

- `devOpen()` (F8, launch buttons, badge, dock DEV PANEL): allowed in modes `title, play, pause, end, devStep, dev`; in `dev` it closes instead. Saves `returnMode=state.mode` and the focused element, sets `mode='dev'` (the simulation stops: the base `update` runs only in play or title), `clearInputs()`, `audio.stopVoice()`, shows `#devOverlay`, hides the dock, `devSyncUI()`, `devSelectTab(dev.tab)`, focuses BACK.
- `devClose()`: `mode=returnMode`; overlay by mode (`title`→titleOverlay, `pause`→pauseOverlay, `end`→endOverlay, else none); dock shown only for devStep; restores focus (or the canvas); `updateHUD(true)`; badge. Closing from a play test resumes play at once.
- `devResume()`: refuses (status `'Start a new test to continue.'`) if the run ended (`mode end`, `returnMode end` or `lives<=0`); else play, no overlay, dock hidden, `clearInputs`, `audio.init`, focus canvas.
- `devInspect()` (PAUSE + INSPECT, F9): needs an active, unfinished test (`'Start a test first.'` / `'Start a new test to inspect it.'`); `mode=returnMode='devStep'`; no overlay; dock shown; `audio.stopVoice()`; focus STEP 1 FRAME.
- `devAdvance(frames)`: only in `dev` or `devStep` and not already stepping. Sets `stepBusy`, switches to play, clears inputs, runs `update(STEP)` up to `frames` times while the mode stays play (the full wrapped step, so tour auto-advance is suppressed by `stepBusy`, and `sim.speed` is ignored). If the mode stayed play it restores the old mode; otherwise `returnMode` becomes the new mode (e.g. `end`). Then overlay (`devOverlay` / `endOverlay` / none), dock visibility, HUD, readouts. Buttons: STEP 1 FRAME (1), ADVANCE 1 SECOND (60); `.` steps one frame in devStep.
- `devExit()` (END TEST): solo only; `roomEditorEndSession`, `devDisable`, `geoPractice=false`, stop perk timer, `audio.stopVoice`, `resetRun(true)` (title demo), title overlay, focus START.
- `enable` action (ENABLE ON THIS RUN): refused when the panel was opened from title or end, i.e. `dev.returnMode` is `title`/`end` (`'Choose a room and select Start test.'`); else `devActivate()`, status `'Current run is now a test. No further player records will be saved.'`. The run keeps its room, inventory and state; tuning takes effect immediately.

### 3.13 The 24 actions (`devAction`, 6688-6745)

Count: `DEV_ACTION_NAMES` names 24 actions; the switch has a 25th case, `spawn`, which always returns with its own status (so it never prints `Applied: ...`). Besides these, `devAction` handles `enable`, `tourStart` and the themed prefixes before the switch. The table below lists all 25 switch cases.

Common frame: not solo → `'Dev tools are local only. Leave the online game first.'`. `tourStart` → `devStartAll()`. Prefixes `halo-`, `rob-`, `tilt-` route to `hDev`, `rDev`, `tDev` (they check the room themselves). `enable` as above. Any other action without an active test → `'Start a test, or select Enable on this run first.'`. The action then runs with `state.mode` temporarily `'play'` (restored in `finally` unless the action changed it), and ends with `devSyncUI`, `devUpdateBadge`, `updateHUD(true)`. After a successful action: if `returnMode==='end'`, lives > 0, not won, and the action is `restart, jump, roomJump, heal` or `loadout`, set `returnMode='play'` (so closing resumes); status `'Applied: '+DEV_ACTION_NAMES[action]+'.'`.

| Action | Status name | Button(s) | Effect |
|---|---|---|---|
| `loadout` | selected loadout | Quick: Apply selected loadout | `devLoadout()` |
| `restart` | restart room | Quick: Restart current room | `devEnterRoom(circuit.current)` then `devLoadout()` |
| `jump` | jump to selected room | Quick: Jump to selected room | `devEnterRoom(test.room)`; keeps inventory, except in the House: base `startBoss` (run by `enterCircuitRoom`) resets the weapon to spread and sets a 5 s shield and 5 s respawn protection (verified in Chromium; also applies to `roomJump` and tour entries without `tour.refill`) |
| `roomJump` | open room | Rooms picker: OPEN THIS ROOM | `devEnterRoom(dev.room)` |
| `heal` | restore lives and shield | Quick: Restore lives + shield | `lives=test.lives; deathWait=0; deadT=0; invuln=2.5; shield=test.shield` |
| `refill` | refill weapons and abilities | Quick: Refill weapons + abilities | Perk E: every slot `t=max=weaponTime`, `syncTripleLoadout()`. Ringfall: `hDev('refill')` (health = `halo.health`, shield = `halo.shield`, `hHitT=0`, grenades set to `[4,4]` rather than `halo.frags`/`halo.stickies`, every gun full magazine with reload, heat, lock, charge and cooldown 0; ends with status `'RINGFALL / REFILL applied.'`, which the `Applied:` status then replaces). `nukes=wipeCapacity(); nukeCD=pullCD=0`; `weaponT = blaster ? 0 : devWeaponTime(weapon)`; `weaponMax=devWeaponTime(weapon)`; stored weapon timer refilled |
| `clearAttacks` | clear hostile attacks | Quick: Clear hostile attacks | `enemyBullets=[]; hazards=[]`; Ringfall also `grenades=[]` |
| `clearEnemies` | remove enemies | Quick: Remove enemies; Enemies: REMOVE ALL ENEMIES | Keeps X bosses in X rooms, `tEngine` in TILT, `gGenerator` and `gWarden` in the Gauntlet; else removes all; `buildGrid()` |
| `endArrivals` | end arrivals | Quick: End enemy arrivals | X: `spawnStopped`; Ringfall: `spawnStopped`, `drops=[]`; Robotron and TILT: `spawnStopped`; Gauntlet: `gDev('seals')` (destroys every generator); with an encounter: `closed=true, elapsed=duration, pending=[]` |
| `finishRoom` | complete room | Quick: Complete room; House: DEFEAT BOSS | X `xFinish`, Ringfall `hFinish`, Robotron `rFinish`, TILT `tFinish`; Gauntlet: `stage='clear'`, gate/flanks/crown/bossDead true, `enemies=[]` (generators and the King too), shots, hazards, `clearWave()`. Prize phases: `finishPrizeRoom()`. House with a live boss: clear `boss.hold` temporarily, `phase='boss'`, up to 3 × (`transitionT=0; damageBoss(maxHp+1)`), restore hold. `combat` or `intro`: clear enemies, close the encounter, `clearWave()`. Other phases: nothing |
| `unlock` | unlock secret door | Quick: Unlock secret door | No secret → `'This room has no secret door.'`; else `secretUnlocked=true`, caption `'DEV: secret door unlocked.'` |
| `gift` | take first gift | Quick: Take first gift | If gifts are offered: `sponsorGifts[0].lock=0; chooseSponsorGift(sponsorGifts[0])` |
| `equip` | equip weapon | Weapons picker: EQUIP | `devEquip(dev.weapon)` (the picker's weapon, not `test.weapon`) |
| `applyEnemies` | apply enemy values | Enemies picker: APPLY VALUES TO LIVE ENEMIES | `devEnemyTune` on every live enemy; `buildGrid()` |
| `applyBoss` | apply boss health | House: APPLY BOSS HEALTH | `devBossTune()` |
| `phase` | set boss phase | House: SET PHASE NOW | `devSetBossPhase(boss.startPhase)` |
| `spawn` | (own status) | Enemies: SPAWN SELECTED | Room checks in order: X type outside its room → `X_NAMES[t]+' requires '+ROOMS[theme].name+'.'`; X boss inside an X room → `xData().ready=0; xAwaken()`, `'Finale selected. Restart the room first if it is already clear.'`; H outside Ringfall `'Halo enemies require RINGFALL.'`; R `'Robotron enemies require the Robotron room.'`; T `'Pinball enemies require the TILT room.'`; G `'Dungeon enemies require the Gauntlet room.'`; GEO outside geometry `'Geometry enemies need the Geometry room. Select its shortcut in Quick Test.'`. Then `count=clamp(Number(#devSpawnCount)\|\|1,1,50)`, `side=Number(#devSpawnDoor)` (-1 = rotate doors `i%4`); spawn while live hostiles < 200; `'Spawned N NAME. Limit: 200 active enemies.'` |
| `pickup` | place pickup | Player: PLACE PICKUP | Type from `#devPickup` (7 guns, shield, invulnerability, nuke, heart, cash, gold, geom, gFood, gPotion, gKey, gChest) at `(clamp(p.x+70, AX(115), AX(840)), clamp(p.y-20, AY(125), AY(440)))`, life 120 s |
| `invulnerability` | invulnerability pickup | Quick: Grant invulnerability; Player: GRANT INVULNERABILITY | Refused if dead, out of lives or `phase==='transition'` (`'Restore the player or finish the transition first.'`); else spawn an invulnerability pickup on the player and `collect` it |
| `clearProtection` | clear timed protection | Quick and Player | `invulnerabilityT=0; invuln=0`; vehicle `entryInvulnT=0` |
| `collect` | collect all pickups | Player: COLLECT ALL PICKUPS | `collect()` every pickup |
| `board` | board vehicle | Player: BOARD VEHICLE | X room → `'These theme rooms use their own movement and room actions.'`; Geometry → `'Vehicles cannot be boarded in the Geometry room.'`; else spawn the `#devVehicle` type (jeep, helicopter, tank) at door 0, move it to the player, `spawn=0, claimable=true`, `boardVehicle(e)` |
| `burst` | neon burst | Effects: NEON BURST | Geometry only (`'Open the Geometry room to test a neon burst.'`): `geoBurst(480,280, GEO_COLORS[dev.enemy]\|\|'#58dfff', 24, geo type ? dev.enemy : 'geoDiamond')` |
| `bigBurst` | large burst | Effects: LARGE BURST | Geometry: `geoBurst(480,280,'#ff653b',80,'geoBlackhole')`; else `explode(480,280,80)` |
| `clearEffects` | clear effects | Effects: CLEAR EFFECTS | Empties TILT fx and trails, particles, floaters, explosions, decals, flames, shot lines, geometry particles and waves |

Themed tool rows (owned by the room specs, listed so the panel is complete): TILT (5422-5424): START TABLE, START TILT ENGINE, SERVE A BALL, CATCH / LAUNCH, CLEAR TARGET BANKS, JUMP TO ENGINE, COOL MAGNET, TRIGGER TILT, CLEAR STEEL BALLS, COMPLETE ROOM. Robotron (5760-5762): START ROOM, BRAIN WAVE, TANK WAVE, FINAL WAVE (waves 1, 3, 4, 5), FILL EMP, USE EMP, ADD HUMAN, RESCUE ALL, CONVERT HUMAN, ADD HULK, CLEAR ROBOTS, NEXT WAVE, RESTART WAVE, COMPLETE ROOM. Ringfall (6288-6290): FULL MISSION, HUNTER PAIR, SILENT JUDGMENT, EXTRACTION, an EQUIP ACTIVE SLOT gun select, EQUIP WEAPON, RESTORE + REFILL, BREAK PLAYER SHIELD, STRIP ENEMY SHIELDS, CAPTURE ALL RELAYS, RALLY ALL MARINES, CALL A SQUAD, BOSS PHASE 2, BOSS PHASE 3, COMPLETE MISSION. Gauntlet (6902, handler 5128-5143): START FULL DUNGEON, START HOLLOW KING, Apply hero, Restore vitality, Give 2 keys, Fill potions, Place food, Destroy generators, Jump to King, Defeat King, Spawn Death, Dungeon burst. Each themed handler needs an active test and its room (`'Start a local test first.'`, `'Enter the TILT room first.'`, `'Enter the Robotron room first.'`, `'Enter RINGFALL first.'`, `'Open the Gauntlet room first.'`) and ends with its own status (`'TILT test action applied.'`, `'Robotron: '+action+'.'`, `'RINGFALL / '+ACTION+' applied.'`, `'Gauntlet test action applied.'`).

Start buttons with data attributes (click handlers 6941-6948 and the themed setups): `data-start=<room>` (+ `data-phase`) → `devStart(room, phase)`; `data-gnt-start` sets `gnt.startStage` and `test.weapon='blaster'` then `devStart('gauntlet')`; `data-tilt-start` sets `tilt.startStage`; `data-rob-wave` sets `rob.startWave`; `data-h-stage` sets `halo.startStage`; each then `devStart(room)`. `data-reset=<group>` → `devResetGroup` (every field of the group back to default, `devApplyLive` each, persist, `'<title> settings reset.'`). `data-preset=<id>` → `devBuiltIn(id)`.

### 3.14 Presets, import, export

- Built-ins (`devBuiltIn`, 6790-6798) start from all defaults, apply overrides, then `devLoadValues` (strict clean, re-apply damage numbers and boosts live, persist, sync, status `'<name> loaded. Restart a test to apply all values.'`). Loading never starts a run.

| Id | Button | Status name | Overrides |
|---|---|---|---|
| `gauntlet` | GAUNTLET DUNGEON | Gauntlet dungeon preset | test.room gauntlet, test.weapon blaster, test.lives 5, gnt.hero warrior, gnt.startStage dungeon, player.god false, player.infiniteWeapon false |
| `geometry` | WARS OF GEOMETRY FX | Wars of Geometry effects preset | test.room geometry, test.weapon spread, player.god true, player.infiniteWeapon true |
| `boss` | BOSS PATTERNS | Boss patterns preset | test.room house, test.weapon blaster, player.god true, boss.hold true, boss.adds false |
| `weapon` | WEAPON TEST | Weapon test preset | test.room cross, test.weapon minigun, player.god true, player.infiniteWeapon true, spawn.stop true, enemy.fire false, inspect.stats true, inspect.health true |
| `stress` | BUSY ARENA | Busy arena preset | test.room geometry, player.god true, player.infiniteWeapon true, spawn.freezeClock true, spawn.rate 3, room.geometry.cap 150, room.geometry.low 100, room.geometry.high 150, room.geometry.burst 12 |
| `default` | RESET DEV SETTINGS (inside "Reset all settings") | Default settings | none |

- Named presets: SAVE PRESET trims the name to 40 characters; empty → `'Enter a preset name.'`; a 21st new name → `'The limit is 20 presets. Delete one first.'`; stores a copy of `dev.values` (via `defineProperty`, safe for names like `__proto__`), persists, selects it, status `'Preset saved: NAME.'` or `'Preset saved for this page only. Browser storage is not available.'`. LOAD SELECTED → `devLoadValues(preset, name)` or `'Choose a saved preset first.'`. DELETE SELECTED → `'Deleted preset: NAME.'`.
- EXPORT SETTINGS downloads `bmbp-dev-settings.json` = `{version:1, kind:'bmbp-dev-settings', values}` (pretty JSON, 2-space indent; the object URL is revoked after 1 s).
- IMPORT SETTINGS opens a hidden file input (`.json,application/json`): size > 250000 bytes → `'The settings file is too large. Maximum size: 250 KB.'`; must parse and have `version===1` and `kind==='bmbp-dev-settings'` (`'This is not a version 1 Dev Mode settings file.'`); then strict `devLoadValues(values,'Imported settings')`. Any error → `'Import failed. '+message`. The input is cleared afterwards.
- EXPORT TEST REPORT downloads `bmbp-test-report.json` = `devSnapshot()`:
  `{version:1, build:COOP_BUILD ('bmbp-online-27-movement-replay'), viewport:{width,height,scale,rotation,viewMode:cameraMode(),cameraX,cameraY,turnProgress,worldWidth:W,worldHeight:H,frame:adaptive.frame,adaptive:adaptive.kind}, testActive, tour:{...tour, route:[37 ids], next}|null, diagnostics:devDiagnosticSections(), weaponStats:devWeaponStats(), settings:{all 871 values}, state:{room,mode,phase,time,lives,score,perk,wipes,pullCooldown,arrival:{elapsed,duration,closed,pending(count)}|null}, ringfall|robotron|pinball|dungeon: shallow copy of the room state or null, player:{hero,vitality,potions,x,y,weapon,weaponSeconds,shield,invulnerabilitySeconds,vehicleEntrySeconds,vehicleArmor}, boss:{hp,maxHp,phase}|null, counts:{enemies,playerShots,enemyShots,particles}, enemies:[{id,type,x,y,hp,maxHp,speed,radius,shotTimer}], fps}`. Serializes without error in all 37 rooms (checked).

### 3.15 Diagnostics

- Visible (`devDiagnosticsVisible`) only when active, solo, mode play or devStep, and no room briefing, entrance or Gauntlet class choice. The inspect bar (toggle button, NEXT MAP, tour progress) shows whenever visible; the panel also needs `inspect.stats`.
- Toggle: the key in `inspect.key` (Backquote default; F6, F7, F10), ignored while typing, with any modifier, on auto-repeat, or when not visible; or the on-screen toggle. It flips `inspect.stats`, persists, re-renders. The same switch gates the debug drawing.
- Panel placement: `data-position` (`top-left` default, `top-right`, `bottom-left`, `bottom-right`) and `data-size` (`compact` 10px, `normal` 12px, `large` 15px). The inspect bar sits 8 px below the HUD bonus list (`bonuses.parent.offsetTop + bonuses.offsetTop + height + 8`, or 58 px when hidden); the panel sits 8 px below the bar.
- Content refreshes every 250 ms (interval 6981) and is only rewritten when the HTML changes (`dev.diagHTML`). Sections shown are those whose `inspect.<id>` switch is on (defaults: player, weapons, timing, perks on; movement, boosts, room, performance, input off). None on → `'Choose information in Dev Mode → Diagnostics.'`.

| Section id | Title | Rows (label: value) |
|---|---|---|
| player | Player | Lives; Ringfall: Health `hHP/halo.health`, Energy shield `hShield/halo.shield`; Gauntlet: Vitality `gHP/gHPMax`; Shield timer; Invulnerability; Respawn protection; God mode On/Off; Vehicle `type · armor N` or None |
| movement | Position + movement | Position `x, y`; Moving Yes/No; Base walk setting `dv('player.speed',p.speed) units/s`; Speed boost `1+bonus ×`; Aim degrees; Roll cooldown |
| weapons | Weapon inventory | Per weapon: `N. NAME` = `family · active/stored`; Level; ammo guns: Ammo `a / mag`, Reload, Heat / lock; others: Weapon timer `Unlimited` (blaster or vehicle) or `t / max s`; Charge; Brella guard |
| timing | Weapon firing | Per active weapon: name = cadence; Interval `x.xxx s · y cycles/s`; Cooldown; Base damage; Damage multiplier; Hit damage; Damage basis `… · before target modifiers`; flame: Base burn damage, Burn damage, Base damage to the House, Hit damage to the House; Projectile speed |
| perks | Perk + abilities | Selected perk; Effective perk (or `Disabled in this room`); Wipes / cooldown; Pull cooldown; Gauntlet: Potions / cooldown; Ringfall: Grenades, Melee cooldown |
| boosts | Earned bonuses | One row per BOOSTS stat with `bonusText` |
| room | Room + tour | Room; Phase; Game time; Tour label; Secret Locked/Unlocked; Arrivals remaining / Ended / None |
| performance | Performance | Frame rate; Simulation speed; Enemies; Shots: player / enemy; Particles (particles + geo + dungeon fx + TILT fx + Robotron bits) |
| input | Input | Held keys; Aim; Mouse firing; Touch movement; Touch aim |

Weapon telemetry (`devWeaponStats`, read only): `power=(1+bonus damage)×player.damage`, `rate=1+bonus rate`.
- Standard weapons: `interval = weapon.<id>.interval / rate / specializationScale(id) / player.fireRate`; `damageMultiplier = power × weapon.<id>.damage × (rocket ? 1+.25×(level-1) : 1)`; `damage = baseDamage × multiplier`; basis: spread `Per pellet`, rocket `Per blast; wall / expiry blasts deal 80%`, minigun `Per ray hit`, flame `Per direct flame hit`, else `Per projectile`. Flame adds boss damage (`weapon.flame.bossDamage × mult`) and burn damage (`weapon.flame.burnDamage × mult × weapon.flame.burnPower`).
- Slots: perk E uses `p.weaponSlots`; otherwise the current weapon; a vehicle replaces them with its gun (jeep rapid, helicopter minigun, tank rocket). Perk B adds the stored weapon as `Reserve`, inactive, level 1.
- Paint room: ink weapon name, family `Paint`, interval = ink rate / rate (null for the charger), damage `inkHitDamage × power`, basis texts `Current charge; 2–10 HP before boosts` (laser), `Per swing hit` (rocket, minigun), `Per ink projectile`; charge `Release shot / charge 0.72 s`.
- Gauntlet blaster: hero weapon via `gnt.<hero>.*`, family `Gauntlet`. Robotron blaster: `RESCUE BLASTER`, family `Robotron`, interval `rob.blasterInterval / rate / fireRate / (overdrive ? 1.55 : 1)`.
- Ringfall (checked first, whenever `isHalo()` and `p.hGuns` exist, even in a vehicle): one row per carried gun, family `Ringfall`, `active` = the current slot (`p.hSlot`) or every gun with perk E, level `hGunLevel`, ammo, magazine `hMagazine`, reload, heat, lock, charge, cooldown (`gun.fireT` with perk E, else `p.fireT`), interval `hFireInterval(hWeaponValue(gun,'rate'))` (null for the plasma pistol), base damage `hWeaponValue(gun,'damage')`, damage = base × power, speed `hWeaponValue(gun,'speed') × halo.shotSpeed`, damage basis `Per pellet` (shotgun), `Per strike` (sword), `Normal shot; overcharge uses separate damage` (plasma pistol), else `Per projectile`; cadence `Tap release / charge X.XX s` (plasma pistol, `hChargeTime`), `Burst cycle` (battle rifle), else `Fire interval`.
- "Projectile speed" rows appear only for Gauntlet, Robotron and Ringfall weapons; standard weapons carry no `speed` in telemetry. Paint intervals ignore `player.fireRate` and specialization; Gauntlet intervals ignore specialization.

Readout grid (Effects tab, `#devReadout`, 21 cells): Room, Phase, Game time, Frame rate, Enemies, Shots (player / enemy), Particles, Robotron wave, Humans saved, Humans lost, Rescue EMP, Steel balls, Table stage, Magnet heat, Arrivals, Weapon (`id / t s`), Invulnerability, Vehicle entry, Pull cooldown, Boss (`hp / max · phase n`), Records (`OFF` / `Normal`). Dock line: `'t X.XX s · N enemies · M hostile shots'`.

FPS: the render wrapper counts frames and every ≥ 500 ms sets `fps = frames×1000/elapsed`.

## 4. Data tables

- Enemy specs `ENEMY_SPECS` (6297) and names `DEV_NAMES` (6298): appendix A.5 (61 rows, verbatim values). Order differs: `ENEMY_SPECS` (and so the enemy groups) runs X, H, R, T, G, GEO, then the 10 base types; `DEV_NAMES` (and so the Enemy type picker, `spawn.override` and `room.<id>.mix` options) runs X, H, R, T, G, the 10 base types, then GEO.
- Tabs `DEV_TABS` (6299): `quick` Quick Test, `diagnostics` Diagnostics, `player` Player + perks, `weapons` Weapons, `enemies` Enemies, `rooms` Rooms + spawns, `gauntlet` Gauntlet, `tilt` TILT / Pinball, `robotron` Robotron / Rescue, `halo` Halo / Ringfall, `boss` The House, `effects` Effects, `presets` Presets.
- Room choices (6306): 37 ids; label `ROOMS/SECRETS[id].name`, plus `' · SECRET'` for secrets. Order: ROOMS (19) then SECRETS (18).
- Diagnostic keys (6309): `Backquote` "Backtick (&#96;)" (the label contains a literal backtick character; `&#96;` here and in A.3 is only Markdown escaping), `F6`, `F7`, `F10`.
- Gun choices (6310): minigun MINIGUN, flame FLAME THROWER, blaster BLASTER, spread SPREAD SHOT, rocket ROCKETS, laser LASER, rapid RAPID FIRE.
- Tour route (6308): section 3.11.
- `DEV_ACTION_NAMES` (6746): section 3.13 table, column 2.
- Built-in presets: section 3.14.
- Full settings list: appendix A (every group, note and field, with defaults, ranges, `when`, help and the lines that use it).
- Quick-start shortcut buttons (final order after all setups; `data-*` targets): RINGFALL (`h-stage relays`), HUNTERS (`hunters`), HALO / ZEALOT (`zealot`), ROBOTRON (`rob-wave 1`), BRAIN DRAIN (3), LAST HUMAN (5), TILT TABLE (`tilt-start banks`), TILT ENGINE (`boss`), GAUNTLET DUNGEON (`gnt-start dungeon`), HOLLOW KING (`boss`), WARS OF GEOMETRY (`start geometry`), BOSS · PHASE 1/2/3 (`start house`, `phase 1/2/3`), PRIZE RUSH (`start vault`). The menu regroups them (8675-8677) under ROOMS (relays, rob 1, tilt banks, gnt dungeon, geometry), BOSSES + LATE WAVES (the rest except vault) and BONUS ROOM (vault).

## 5. Player-facing text

All verbatim; labels, notes and help of the 871 fields are in appendix A.

- Launch buttons (6888-6890): `DEV MODE / PLAYTEST TOOLS` (title, pause, end). The menu renames them `Developer tools` (title footer text button, end-screen "Developer tools" details) and `Open playtest tools` (pause "Developer tools" details) (8487, 8563, 8668).
- Header: eyebrow `BMBP / LOCAL TEST LAB`; heading `DEV MODE`; state line `TEST ACTIVE · RECORDS OFF` / `TOOLS OFF · NORMAL PLAY IS UNCHANGED`; close button `BACK` + `ESC` (aria-label `Close Dev Mode`).
- Network note: `Dev Mode is for local tests only. Leave online co-op to use these controls.`
- Sidebar: tabs numbered `01`-`13`; `N changed settings`; `Saved values do not enable Dev Mode. A normal game uses its original rules.`; `F8 · Dev panel` / `F9 · Pause + inspect`.
- Search: hidden label `Find a setting`; placeholder `Find a setting: pull, fire, health…`; `CLEAR` (aria `Clear search`); note `N matching settings. Clear the search to show actions.`
- Footer: `Number fields apply on Enter or when you leave the field.`; buttons `START TEST` / `PLAY ALL 37 MAPS`, `ENABLE ON THIS RUN`, `RESUME TEST`, `PAUSE + INSPECT`, `END TEST`. Default status `Choose a room. Select Start test.`
- Quick tab: box `Play all maps` / `Tour all 37 rooms, including secret rooms. Start at The Money Pit and advance after each clear.` / button `PLAY ALL 37 MAPS`; box `Current test` with the 13 action labels of 3.13 and `Jump keeps your loadout. Restart applies the selected loadout. Complete room keeps the gift and exit sequence.`
- Pickers: `Weapon` + `EQUIP`; `Enemy type` + `APPLY VALUES TO LIVE ENEMIES`; `Room to edit` + `OPEN THIS ROOM`.
- Player tab box `Pickups + vehicles`: `Pickup type` (options: the 7 gun names, `SHIELD`, `INVULNERABILITY / GOLD STAR`, `WIPE`, `EXTRA LIFE`, `CASH`, `GOLD`, `GEOM`, `DUNGEON FOOD`, `MAGIC POTION`, `DUNGEON KEY`, `TREASURE CHEST`; default shield), `PLACE PICKUP`, `COLLECT ALL PICKUPS`, `GRANT INVULNERABILITY`, `CLEAR TIMED PROTECTION`, `Vehicle` (`JEEP`, `HELICOPTER`, `TANK`), `BOARD VEHICLE`.
- Enemies tab box `Manual spawn`: `Uses the selected enemy type. Geometry enemies can spawn only in the Geometry room.`; `Count` (1-50, default 1); `Door` (`All doors`, `North`, `East`, `South`, `West`); `SPAWN SELECTED`, `REMOVE ALL ENEMIES`.
- House tab: `RESTART BOSS TEST`, `SET PHASE NOW`, `APPLY BOSS HEALTH`, `DEFEAT BOSS`. Effects tab: `NEON BURST`, `LARGE BURST`, `CLEAR EFFECTS`.
- Gauntlet box `Dungeon controls` (6902): buttons of 3.13 and `Remove enemies keeps generators and the King. Complete room keeps the normal gift and exit sequence. The relic treasury unlocks after all four chests are opened.`
- Presets section (6894): `Built-in test setups`, `Load a setup, then select Start test. Loading does not start a run.`, the five preset buttons, `Save a setup`, `Preset name` (placeholder `For example: Slow green squares`), `SAVE PRESET`, `Saved presets` (first option `Choose a saved preset`), `LOAD SELECTED`, `DELETE SELECTED`, `Move settings between copies`, `EXPORT SETTINGS`, `IMPORT SETTINGS`, `EXPORT TEST REPORT`, `Settings files contain values only. Unknown fields are ignored. Numbers are limited to safe ranges. A test report includes settings, room state, and enemy state. It is not a saved game.`, details `Reset all settings` / `This resets Dev Mode values. It does not remove named presets or player records.` / `RESET DEV SETTINGS`; storage note `Settings and presets are stored in this browser.` or `Browser storage is not available. Export settings before you close this page.`
- Group footer link: `RESET THIS SECTION`. Field row: label, the `when` tag, the input with its unit, and help text.
- Badge: `DEV TEST · RECORDS OFF` (+ ` · PAUSED` while stepping); aria-label `Open Dev Mode`.
- Inspect bar: `SHOW STATS` initially, then `STATS ON · ` / `STATS OFF · ` + key (`` ` `` for Backquote, else the key code); `NEXT MAP` / `FINISH TOUR`; tour label. Diagnostics panel aria-label `Live test diagnostics`.
- Dock (aria `Paused test controls`): `PAUSED / INSPECT`, stats line, `STEP 1 FRAME`, `ADVANCE 1 SECOND`, `RESUME`, `DEV PANEL`.
- Status messages: every string quoted in 3.3-3.14.
- Arena: caption `DEV: secret door unlocked.`; tour exit labels `NEXT TEST: <short>` and `FINISH MAP TOUR`.
- End screen during a test (6998): eyebrow `MAP TOUR COMPLETE` (finished tour) or `DEV TEST COMPLETE`; note `No test scores or player records were saved. ` + `Restart to tour all 37 maps again.` (tour) or `Open Dev Mode to test another room.`; rank label `LOCAL TEST`; rank `RECORDS OFF`.
- Pause menu mode label (menu code 8710): `DEVELOPER TEST`. Priority: `ROOM TEST` (room-editor test) > `SOLO PRACTICE` (`menuUI.practice` set, so the "Try" practices show this even though they are Dev tests) > `DEVELOPER TEST` > `PLAYTEST CIRCUIT`.

## 6. State

| Where | Field | Type / default | Notes |
|---|---|---|---|
| `dev` (module) | `active` | bool, false | A test is running |
| | `tour` | `{active, index, wait:number\|null, finished}` or null | Only for Play all maps |
| | `returnMode` | mode string, `'title'` | Mode to return to on close; `'end'` blocks resume and inspect |
| | `focus` | element | Restored on close |
| | `tab` | tab id, `'quick'` | |
| | `values` | map of 871 key → value | Persisted |
| | `presets` | null-prototype map name → values, ≤ 20, names ≤ 40 | Persisted |
| | `lastStatus` | string | Re-shown on sync |
| | `storageOK` | bool | Drives the storage note |
| | `enemy`, `weapon`, `room` | pickers: `'geoDiamond'`, `'spread'`, `'geometry'` | Not persisted |
| | `query` | string | Search text |
| | `fps`, `frames`, `perfAt` | 60, 0, now | Render-rate meter |
| | `stepBusy` | bool | Guards `devAdvance` and the tour |
| | `diagHTML` | string (added lazily) | Diagnostics cache |
| run `state` | `devTest` | bool | Set by `devActivate` and `devStart`; survives rooms; cleared by the next `resetRun` |
| run `state` | `boosts[id]` | stacks | Written from `boost.*` |
| per enemy | `devBase` | `{hp, speed, r, value}` | Captured on the first tune |
| per enemy | `baseHp`, `hpScale`, `maxHp`, `hp`, `speed`, `r`, `value` | numbers | Overwritten by tuning |
| boss | `baseHp`, `hpScale`, `maxHp`, `hp`, phase timers | numbers | `devBossTune`, `devSetBossPhase` |
| circuit | `records[id]` | deleted on clean entry; parent flags set for secrets | |
| browser | `localStorage['bmbp-dev-tools-v1']` | `{version:1, values, presets}` | Only persistent state |

Between rooms: `dev.values`, `dev.tour` and `state.devTest` persist; with `tour.refill` off the player's inventory, lives and boosts carry over, with it on `devLoadout` runs on every entry. Nothing dev-related is saved in records or in a run save.

## 7. Controls and input

| Input | Condition | Effect |
|---|---|---|
| F8 | not typing in a field | `devOpen()` (toggles when open). The key is always swallowed (`preventDefault` + `stopImmediatePropagation`), even when `devOpen` refuses the current mode |
| F9 | test active, not typing | devStep → `devResume()`; otherwise `devInspect()` (also from the open panel, which it closes). Swallowed like F8; with no active test F9 falls through to the game |
| `inspect.key` (`` ` `` default, F6, F7, F10) | no modifiers, not typing, diagnostics visible | Toggle diagnostics; auto-repeats are swallowed but do not toggle. Checked before F8/F9 |
| Escape | Dev panel open | Close; in devStep: open the panel |
| Enter | in a number input | Blur (commits the value) |
| `.` (Period) | devStep | Step one frame |
| Tab / Shift+Tab | panel or devStep | Focus trap: the panel, or the dock + inspect bar + diagnostics panel |
| Arrow keys, Home, End | focus on a tab button | Previous / next tab (wraps), first, last |
| Space, Enter, arrows, PageUp/Down, Home, End | focus inside the inspect bar or diagnostics panel | Stop the game from seeing them (default action kept, so scrolling and buttons work) |
| Any key | modes dev or devStep | Never reaches the game (`stopImmediatePropagation`) |
| Pointer, mouse, touch, wheel | on the inspect bar or diagnostics | `stopPropagation` so taps do not fire or move |
| Gamepad Back (button 1) | dev → close; devStep → open panel | Menu code 8938 |
| Launch buttons, badge click | | `devOpen()` |

The keyboard listener is a window capture listener registered in `devSetup` (before the game's own bubble listener at 8850), so Dev keys pre-empt game keys. Pickers update `dev.enemy/weapon/room` and re-filter.

## 8. Sounds and voice lines

Dev Mode plays no sound of its own. It calls `audio.init()` (start, resume), `audio.resetVoice()` (start), `audio.stopVoice()` (start after loading, open, inspect, exit). Actions trigger ordinary game sounds through the functions they call: `spawn` and `board` of a jeep, helicopter or tank play that vehicle's first-appearance host line once per run (`hostLine`, 1070-1074); `collect`, `pickup`, `invulnerability` use the pickup sounds; `finishRoom` on the House plays the boss hits, the defeat announcement and crowd; a finished tour (`endRun(true)`) plays the win line (1332).

## 9. Drawing

- **Canvas debug layer** (`devDrawDebug`, drawn after the whole frame by the render wrapper). Conditions: active, solo, `inspect.stats` on, mode play, devStep, dev or pause, no entrance, no room briefing. Uses the world transform (`translate(view.cx, view.cy)`, `rotate(view.rotation)`, `scale(view.scale)`, `translate(-W/2, -H/2)`), clipped to `adaptive.frame` when the adaptive view is on; line width `1/view.scale`.
  - `inspect.ranges`: two `#70edca` circles around the player, radius `ability.pullRange` (71.25) and `pickupRange()` (55 × (1+magnet bonus) × `player.magnet`; 69 in prize rooms, 210 in the jackpot).
  - `inspect.boxes`: a circle of radius `max(1, r||4)` around the player (`#6effbb`), each live enemy and the live boss (`#ff678d`), and every player and enemy projectile (`#ffba66`, anything with `type` and `vx`).
  - `inspect.health` / `inspect.ids`: text `'#'+id+' '` and/or `hp.toFixed(1)+'/'+maxHp.toFixed(1)` above each live enemy at `y - r - 8`, `9px monospace`, centred, white fill over a `#06121c` 3 px outline, drawn upright against camera rotation.
- **Damage numbers** (1039-1058; on by default in tests, independent of `inspect.stats`): gold `#ffe6a1` for health lost, cyan `#83e7ff` for Ringfall shield damage. Text = `String(Number(amount.toFixed(2)))`, i.e. 2 decimals with trailing zeros dropped (`<0.01` below .01). Life .85 s; alpha `clamp(t/.22,0,1)`; font `bold max(12, 11/view.scale)px monospace`, `#071321` 3 px outline, round joins, bottom baseline; rises 38 units/s from `max(12, r)+14` above the target's position at the hit (the number does not follow the target); rapid hits within 40 units alternate lanes 0, -1, +1 (lane offset `size×4.5` horizontally, `6` up) and stack `size×1.35` per older number; at most 20 damage numbers and 35 floaters (the oldest damage number is removed; if all 35 floaters are other texts, the new number is dropped). Not shown in `title` mode.
- **DOM layers**: the full-screen `#devOverlay` (z-index 30, `#030c15e8` backdrop, 5 px blur), `#devBadge` (bottom-left, z 6), `#devInspectBar` and `#devDiagnostics` (z 8; colours in 6916-6933: `#071a2ef2` buttons with `#6dceea` borders, panel `#061323f2`, headings `#9de8cf`, labels `#b9cbdc`, focus outline `#ffe76c`), `#devDock` (z 25, centred above the bottom). Panel palette in `legacy/css/dev.css`: shell `#0e1b27`, heading gold `#f4cf61`, accent teal `#76ddc6`, changed field marker `#e8b969`, primary button `#e4c16b`. Layout switches at max-width 760 px, max-width 450 px, and short landscape (max-height 520 px with min-width 650 px); the menu restyle (7927-7980) replaces the sidebar with a `TOOL SECTION` select on narrow screens.
- **Effects off (`fx=false`)**: the debug layer, damage numbers and panels are unchanged. The Dev effect multipliers interact with `fx`: `fx.grid`, `fx.shake`, `fx.flash` only matter when effects are on; `fx.glow` scales both the on (.72) and off (.42) bloom alpha; `fx.cap` is further limited to 420 when effects are off (1100 on touch).

## 10. Tuning

Dev Mode *is* the tuning system: every `dv()` key is a schema entry. The complete list, with default, range, step, unit, tab, group, `when` tag, help text and the legacy lines that use each key, is appendix A. Reads made inside the dev range itself:

| Key | Default | Read by |
|---|---|---|
| `room.<id>.seconds/low/high/cap/burst/interval`, `spawn.rate` | room profile, 1 | `devProfile` 6587-6588 |
| `enemy.<type>.hp/speed/radius/value`, `enemy.hp`, `enemy.speed`, `halo.bossHP`, `test.healthScale` | specs, 1, 1, 210, 1 | `devEnemyTune` 6594-6595 |
| `boss.hp`, `test.healthScale` | 850, 1 | `devBossTune` 6597 |
| `weapon.<id>.seconds`, `weapon.durationScale` | 7, 1 | `devWeaponTime` via 393-395 |
| `weapon.<id>.interval/damage/baseDamage`, `weapon.flame.bossDamage/burnDamage/burnPower`, `player.damage`, `player.fireRate` | weapon table, 1 | telemetry 6802-6819 |
| `gnt.<hero>.interval/damage/shotSpeed`, `rob.blasterInterval` .11, `rob.blasterDamage` 1.25, `rob.blasterSpeed` 760, `halo.shotSpeed` 1 | | telemetry 6818-6819, 6811 |
| `halo.health` 100, `halo.shield` 75, `player.god`, `player.speed` 205, `sim.speed` | | diagnostics 6830-6839 |
| `ability.pullRange` 71.25 | | debug drawing 6880 |
| `test.*`, `tour.*`, `boss.startPhase/hold`, `player.infiniteAbility/infiniteWeapon`, `inspect.*`, `boost.*`, `gnt.hero/startPotions/potionCap` | | direct `dev.values` reads in tools |

## 11. Interactions

### 11.1 What Dev Mode calls

Run and rooms: `resetRun`, `enterCircuitRoom`, `roomRecord`, `roomDef`, `roomSpawnProfile`, `roomSpawnPlan`, `endRun`, `finishPrizeRoom`, `clearWave`, `startBoss` (wrapped), `damageBoss`, `buildGrid`, `hostileCount`, `spawnEnemy`, `spawnPickup`, `collect`, `boardVehicle`, `chooseSponsorGift`, `geoBurst`, `explode`, `resetWeaponInventory`, `pickupSpecialWeapon`, `syncTripleLoadout`, `weaponDurationValue`, `wipeCapacity`, `currentPerk`, `selectedPerk`, `bonusValue`, `bonusText`, `specialistLevel`, `specializationScale`, `weaponBaseDamage`, `weaponLevelDamageScale`, `pickupRange`, `recordCheckpoint`, `roomEditorEndSession`. Themed: `xFinish`, `xAwaken`, `xData`, `hFinish`, `hDev`, `hState`, `hPlayerInit`, `hGunLevel`, `hMagazine`, `hFireInterval`, `hWeaponValue`, `hChargeTime`, `rFinish`, `rDev`, `rState`, `tFinish`, `tDev`, `tState`, `gDev`, `gState`, `gSetHero`, `gHero`, `INK_WEAPONS`, `inkHitDamage`. UI: `setOverlay`, `updateHUD`, `clearInputs`, `escapeHTML`, `upright`, `audio.*`, `menuDevSync`, `cameraMode`.

### 11.2 Who calls or reads Dev Mode

- `dv()` is read at 474 places outside the dev range, across every system (appendix A, "Used at"). Computed keys: `weapon.<type>.seconds` 394, `.baseDamage` 1341, `.damage` 1346, `.interval` 1348, `.speed` 1409, `.life` 1410; `enemy.<type>.frequency` 2162, 2918, 2919, 2926, 2929, 4855, 5269, 5588, 5906; `enemy.<type>.bulletSpeed` 2859, 5269, 5547, 5896; `room.<id>.gun/doors` 2533, `.mix` 2543, `.hazard` 2685, `.supply` 3124; `vehicle.<type>.drive` 2872; `gnt.<hero>.*` 4816-4819; `halo.weapon.<id>.<stat>` 5956; `houseTell(key, seconds)` 373 reads House timing keys divided by `2^(phase-1)`.
- `devProfile` ← 572 (splitter shard cap), 1442, 1462 (waves). `devEnemyTune` ← `spawnEnemy` 1075. `devWeaponTime` ← `weaponTime` 416. `devTourEntered` ← `enterCircuitRoom` 2621. `devTourNextId` ← `portalList` 2576. `devSessionAllowed` ← damage numbers 1041/1049, `roomSpawnPlan` 2499, themed starters and tools (5126, 5129, 5401, 5403, 5729, 5731, 6236, 6238), menu 8324-8336, room editor 9167-9204. `devDisable` ← 924, 1031, 1037, 8316, 9183. `devStatus`, `devReadouts`, `devButton` ← themed dev tools. `ENEMY_SPECS` ← `spawnEnemy` 1063 and the room editor. `DEV_TABS` ← menu 8679. `devGunChoices` ← room editor 9264. `devStart`, `devStartAll`, `devBuiltIn` ← themed practice starters and `menuRestart`.
- `dev.active` gates records (4324, 4337), best score (1332), `roomDef` overrides (2532), the Gauntlet class choice skip (`gnt.skipClassChoice`, 7594), the TILT multiball start (7541), and the menu's mode label (8710) and restart (8334-8336, 8672).
- Room editor: its button is prepended to the Rooms tab (9345); starting an editor test disables Dev Mode.

### 11.3 Runtime replacements

| Target | Line | Layer order (outermost first) | Dev behaviour |
|---|---|---|---|
| `update` | 6985-6992 | refine (7647) → arcade (7136) → **dev** → co-op (4547) → base (3089) | infinite ability/weapon before; `devTourStep` after |
| `render` | 6993-6994 | co-op client (8947) → **dev** → base | debug layer and FPS after the frame |
| `startBoss` | 6995-6996 | **dev** → co-op (4588) → base (1135) | `devBossTune`, optional `devSetBossPhase` |
| `endRun` | 6997-6998 | room editor (9353) → **dev** → co-op (4605) → base (1332) | tour finished flag; end-screen texts |
| `devStart` | 7324-7325, 7645-7646, 8814 | menu → class choice → arcade → base | immersive mode; class-choice overlay; clears practice |

Themed dev hooks add click listeners on `#devOverlay` (5156, 5424, 5762, 6290) and prepend tool rows to their panels (5422, 5760, 6288) and shortcut buttons to the Quick tab (5423, 5761, 6289).

## 12. Bugs, oddities and rebuild opportunities

Proven from the code (items 1 and 2 also reproduced in headless Chromium):

1. **Editing any setting in a themed room deletes the stored wipe.** `devApplyLive` always runs `state.nukes=min(nukes, wipeCapacity())`, and `wipeCapacity()` is 0 where starting perks are disabled (themed rooms and their secrets). Perk A test: 1 wipe in The Money Pit → enter Geometry → change any field → 0, still 0 back in The Money Pit. The infinite-ability hook does the same each step but refills in normal rooms. Fix: clamp only when capacity changes and perks are enabled.
2. **Tests lose per-enemy speed variety.** `spawnEnemy` adds ±6 to speed, but `devEnemyTune` replaces it with the exact schema value because every key is present. Fix: tune as `base × (devValue / specDefault)` or apply only changed keys.
3. **The public "Try" practice modes overwrite saved Dev settings.** `gPractice`, `tPractice`, `rPractice`, `hPractice` call `devBuiltIn` ('gauntlet' or 'default'), which replaces and persists all 871 values (presets survive). Meanwhile the five X-room practices (`menuStartPractice` → `devStart(id)`) run with whatever is saved (god mode, 3× speed, ...). Practice runs also show the DEV badge, damage numbers and the "DEV TEST COMPLETE" end screen. Fix: a separate practice run config that ignores Dev values.
4. **Dead per-type fire tuning.** Ringfall and Robotron enemies read `enemy.<type>.frequency` / `.bulletSpeed` (5547, 5588, 5896, 5906), but the schema creates those fields only for X types and 10 listed types (6406), so the reads always return 1. Fix: declare fire tuning where the enemy fires.
5. **Two health controls for the Zealot multiply**: `baseHp = enemy.hZealot.hp × enemy.hp × halo.bossHP/210`. Setting both to 420 gives 840. Keep one.
6. **The enemy-mix override does not block Gauntlet types.** `chooseRoomEnemy` (2543) filters X, GEO, T, R and H types by room but not G, so a forced `gWarden` (850 HP King), `gGenerator` or `gDeath` spawns in ordinary rooms as a generic chaser, while manual spawn refuses dungeon types outside the Gauntlet (6726). Help text mentions only Geometry.
7. **House set-up runs twice** on entering the House in a test: `devEnterRoom` (6628) and the `startBoss` wrapper (6996) both tune and set the phase. Harmless today; do it once.
8. **"End enemy arrivals" in the Gauntlet destroys all four generators** (`gDev('seals')`), which also advances the dungeon (each generator whose `G_SOURCES` entry carries a key drops it, 4718/4766; the caption `'All generators destroyed. Take two keys to the gold gate.'` follows), unlike every other room where it only stops arrivals.
9. **Start-up load mislabels corrupt data as missing storage.** If `values` in storage is not an object, `devClean` throws, the outer catch sets `storageOK=false` ("Browser storage is not available") and all presets are skipped. Keep unreadable data and report it as such.
10. **Some panel buttons ignore the online lock.** `devSyncUI` (6778) disables `[data-action], [data-start], [data-gauntlet], [data-gnt-start]`, but not `[data-tilt-start]`, `[data-rob-wave]`, `[data-h-stage]` or `[data-preset]`; starts are still refused by `devStart`, but presets load and themed starters write `dev.values` unvalidated (no `devNormalize`).
11. **Invisible feedback.** Messages from F9 (`'Start a new test to inspect it.'`) or the tour while the panel is closed go to the hidden `#devStatus`. The badge is a button labelled "Open Dev Mode" but arcade and adaptive CSS set `pointer-events:none` on it (7104, 7356).
12. **Debug drawing and panel disagree**: circles and labels draw in `pause` and `dev` modes while the stats panel is hidden there; the pull circle is drawn even without Perk C.
13. **Wasted refresh work**: every 250 ms while a test is active, the Effects-tab readout grid is rebuilt (even when the panel is closed) and `devRenderDiagnostics` runs twice (from `devReadouts` and `devUpdateBadge`).
14. **Diagnostics can mislead**: "Base walk setting" shows `player.speed` even in prize rooms (fixed 280) and ignores the Gauntlet hero multiplier; irrelevant loadout fields (`test.third` without perk E, `test.weaponLevel` without perk F) are always shown.
15. **Number steps are not enforced** (only integer fields round), and inputs use `step="any"`.
16. **`sim.speed` is capped by the .3 s accumulator**, so 3× cannot keep up on slow frames; stepping ignores it.
17. **Hard-coded tour list** (`DEV_TOUR_ROUTE`) duplicates the room order; a new room must be added by hand.
18. **`devAction` fakes `mode='play'`** around every action (and the themed handlers do the same) so gameplay functions that check the mode will run; it restores the old mode only if the mode is still play. Fragile: the rebuild should call systems with an explicit context instead of mutating the mode.

Rebuild opportunities (keep every feature and the game-show feel):

- Declare each tunable next to the code that uses it, with default, range, step, unit, `when` tag, help, tab and group; generate the panel, search index and export format from the declarations (as `docs/CODEBASE-MAP-REWRITE.md` 2.3 and 2.5 plan; in git history at 5734d94). One declaration per value removes the 474 repeated fallbacks and makes gaps like item 4 impossible.
- Make dev values a frozen per-run tuning table in the run config, and deliver mid-run edits and the 24 actions as recorded commands at step boundaries, so a Dev test replays exactly and "save session" can attach to the test report.
- Store only changed values (diff from defaults) in presets and exports, with a schema version, so new defaults reach old presets; keep the 20-preset and 40-character limits and the 250 KB import cap.
- Replace the four wrapper layers with named hooks: after-step (tour), after-render (debug layer), boss-start, run-end.
- Derive the tour from room data (each route room then its secret) and let a finished tour show a per-room summary (time, deaths, clear), which suits the "broadcast" framing.
- Give practice modes their own run config (item 3), and show the DEV badge only for real Dev tests.
- Put the debug layer in the renderer with its own toggle state per run, and draw it only when the stats panel is visible (or document that it is independent).

## Appendix A. Full settings list (dumped from the running legacy game)

Every field below is created in 6312-6558 or by `tDevSchema` (5406-5409), `rDevSchema` (5734-5745) and `hDevSchema` (6248-6257). Tab `presets` has no fields. Label, note and help strings are verbatim player-facing text. "Used at" lists legacy lines that read (or, for the themed starters, write) the key; computed-key readers are given in each entity section header.

### A.1 Tabs and groups

| # | Tab id | Tab label | Groups (id: title, field count; [adv] = collapsed by default; {entity} = one per entity) | Fields |
|---|---|---|---|---|
| 1 | `quick` | Quick Test | start: Start a test (5); tour: Play all maps (2); loadoutAdvanced: More start options (7) [adv]; helpers: Test controls (7) | 21 |
| 2 | `diagnostics` | Diagnostics | diagnosticDisplay: On-screen diagnostics (4); diagnosticFields: Information to inspect (9); inspect: Visual inspection (4); damageFeedback: Damage feedback (1) | 18 |
| 3 | `player` | Player + perks | movement: Player settings (6); protection: Invulnerability pickup (2); wipe: A · Wipe Pocket (5) [adv]; throw: B · Two-Gun Act (3) [adv]; pull: C · Pull (3) [adv]; vehicles: Vehicles (9) [adv]; boosts: Sponsor boosts (8) [adv] | 36 |
| 4 | `weapons` | Weapons | weaponAll: All weapons (1); {weapon-<id>} × 7 (48 fields) | 49 |
| 5 | `enemies` | Enemies | enemyAll: All enemies (4); enemyGeo: Geometry behavior (9) [adv]; {enemy-<id>} × 61 (294 fields) | 307 |
| 6 | `rooms` | Rooms + spawns | spawnAll: Arrival controls (7); {room-<id>} × 37 (167 fields) | 174 |
| 7 | `gauntlet` | Gauntlet | gntStart: Dungeon tests (4); gntSources: Monster generators (7); gntHealth: Vitality, food and potions (12) [adv]; gntThreats: Traps, Death and the King (12) [adv]; gntHero-warrior: WARRIOR / THROWN AXES (3) [adv]; gntHero-valkyrie: VALKYRIE / PIERCING SPEARS (3) [adv]; gntHero-wizard: WIZARD / ARCANE BOLTS (3) [adv]; gntHero-elf: ELF / TWIN ARROWS (3) [adv]; gntVisuals: Dungeon effects (2) [adv] | 49 |
| 8 | `tilt` | TILT / Pinball | tiltStart: The Million-Dollar Machine (9); tiltPhysics: Steel balls and magnet (12) [adv]; tiltRisk: Heat, payouts and the Engine (14) [adv] | 35 |
| 9 | `robotron` | Robotron / Rescue | robQuick: Last Human / room tests (8); robRescue: Human rescue + conversion (8) [adv]; robPower: Rescue EMP + pulse rifle (9) [adv]; robMachines: Factories + enemy fire (15) [adv]; robEffects: Pixel effects (3) [adv] | 43 |
| 10 | `halo` | Halo / Ringfall | haloMission: RINGFALL / mission test (8); haloArmor: Spartan armor and equipment (16) [adv]; haloSquads: Squads, shields and weak points (22) [adv]; haloBoss: Silent Judgment and mission rules (10) [adv]; haloWeaponRules: Plasma and Needler rules (7) [adv]; haloGun-assault: Armory / MA5 ASSAULT RIFLE (4) [adv]; haloGun-battle: Armory / BR55 BATTLE RIFLE (4) [adv]; haloGun-magnum: Armory / M6D MAGNUM (4) [adv]; haloGun-plasmaPistol: Armory / PLASMA PISTOL (4) [adv]; haloGun-plasmaRifle: Armory / PLASMA RIFLE (4) [adv]; haloGun-needler: Armory / NEEDLER (4) [adv]; haloGun-shotgun: Armory / M90 SHOTGUN (4) [adv]; haloGun-sniper: Armory / SRS99 SNIPER RIFLE (4) [adv]; haloGun-rocket: Armory / M41 SPNKR (4) [adv]; haloGun-sword: Armory / ENERGY SWORD (3) [adv]; haloVisual: Combat display and effects (4) [adv] | 106 |
| 11 | `boss` | The House | bossMain: Boss fight (8); bossAdvanced: Attack timing (18) [adv] | 26 |
| 12 | `effects` | Effects | effectsMain: Effects (7) | 7 |
| 13 | `presets` | Presets |  | 0 |

Total: 160 groups, 871 fields.

### A.2 Group notes (verbatim, shown under each group title)

| Group id | Tab | Title | Note |
|---|---|---|---|
| `start` | quick | Start a test | Choose any room, including secret rooms. No route or unlock is required. |
| `tour` | quick | Play all maps | Visit every normal, themed and secret room once. Each secret follows its parent. Choose a gift when offered; the tour continues after the room clears. F9 pauses for inspection. |
| `loadoutAdvanced` | quick | More start options | Inventory, shield, entry door, and simulated team health. |
| `helpers` | quick | Test controls | These controls apply only after you start or enable a test. |
| `movement` | player | Player settings | Movement and damage settings also use any sponsor boosts from the current run. |
| `protection` | player | Invulnerability pickup | Collect a gold star to block damage. A second star resets the timer; it does not add time. |
| `wipe` | player | A · Wipe Pocket | Capacity changes apply now. Use Refill abilities to fill all slots. |
| `throw` | player | B · Two-Gun Act | The stored weapon keeps its remaining time. Equip a stored weapon in Quick Test. |
| `pull` | player | C · Pull | The pull is instant. Flash time changes the display, not the pull duration. |
| `vehicles` | player | Vehicles | Boarding changes affect the next eligible vehicle. Drive speed applies now. |
| `boosts` | player | Sponsor boosts | Set the number of boost stacks for this test. These values apply to the current player. |
| `weaponAll` | weapons | All weapons | Duration changes apply to the next pickup or equip action. Existing shots keep their values. |
| `weapon-<id>` | weapons | WEAPONS[id].name | Edit this weapon. Use Equip to test it now. |
| `enemyAll` | enemies | All enemies | Per-type settings and these multipliers combine. Health changes preserve the current health percentage. |
| `enemy-<id>` | enemies | DEV_NAMES[id] | Spawn this type below, or apply these values to enemies already in the room. |
| `enemyGeo` | enemies | Geometry behavior | Extra settings for splitters, snakes, shields, and black holes. |
| `spawnAll` | rooms | Arrival controls | The room still uses its normal enemy mix unless you choose an override. |
| `room-<id>` | rooms | ROOMS[id].name / SECRETS[id].name | r.challenge (room challenge text) |
| `bossMain` | boss | Boss fight | Choose any phase. Restart the boss for a clean test. Phase changes clear old attacks. |
| `bossAdvanced` | boss | Attack timing | All times use game time. Shot frequency also scales the cannon, spiral, pulse, and mortar timers. |
| `effectsMain` | effects | Effects | Performance limits still apply. Settings controls screen effects and neon glow. |
| `diagnosticDisplay` | diagnostics | On-screen diagnostics | Choose the information to show during a local test. The on-screen button and selected key toggle both the panel and visual inspection marks. F9 pauses; step through frames to inspect changes. |
| `diagnosticFields` | diagnostics | Information to inspect | Values refresh four times per second without changing the simulation. Weapon timing follows the active room weapon rules. |
| `inspect` | diagnostics | Visual inspection | Enable Show diagnostics to display these marks over the arena. |
| `damageFeedback` | diagnostics | Damage feedback | Floating numbers show actual enemy health lost (gold) and Ringfall shield damage (cyan). Local tests only, independently of Show diagnostics. |
| `gntStart` | gauntlet | Dungeon tests | Start at the entrance, or go directly to the Hollow King. A hero replaces the blaster only inside this room. |
| `gntSources` | gauntlet | Monster generators | These control generator output, not a timed wave. Individual health and speed are in Enemies. |
| `gntHealth` | gauntlet | Vitality, food and potions | A hit removes vitality in this room. Zero vitality costs one normal life. Invulnerability still blocks damage. Food does not disappear at full vitality. |
| `gntThreats` | gauntlet | Traps, Death and the King | Existing attacks remain when a control is disabled. Use Clear hostile attacks to remove them. |
| `gntHero-<id>` | gauntlet | G_HEROES[id].name+' / '+weapon | These are permanent dungeon weapons. Special gun pickups keep their original rules. |
| `gntVisuals` | gauntlet | Dungeon effects | Particle limits do not change combat. Screen Shake + Flash also lowers dungeon burst counts. |
| `tiltStart` | tilt | The Million-Dollar Machine | Local room tests. Steel balls break targets and the exposed boss core. Player shots steer balls. |
| `tiltPhysics` | tilt | Steel balls and magnet | Physics uses fixed steps and speed limits. The ball return cannot take a player life. |
| `tiltRisk` | tilt | Heat, payouts and the Engine | Heat disables the magnet and return paddles. It does not remove player control. |
| `robQuick` | robotron | Last Human / room tests | Five full-screen waves. Save humans by touch. Hulks and electrodes do not block a wave clear. |
| `robRescue` | robotron | Human rescue + conversion | Player fire is safe for humans. Hulks crush humans. Brains convert them. Destroy the converted enemy or use EMP to free them. |
| `robPower` | robotron | Rescue EMP + pulse rifle | EMP charges are shared in co-op. Each full rescue charge also starts a short pulse-rifle overdrive. |
| `robMachines` | robotron | Factories + enemy fire | Per-type health, speed, score, and fire multipliers are in the Enemies section. |
| `robEffects` | robotron | Pixel effects | Reduced screen effects keep fewer fragments and disable the outer glow. |
| `haloMission` | halo | RINGFALL / mission test | Select a stage and a two-weapon loadout. These weapons replace the normal room guns. |
| `haloArmor` | halo | Spartan armor and equipment | A hit delays shield recharge. All existing invulnerability effects still block damage. |
| `haloSquads` | halo | Squads, shields and weak points | Health, speed, radius and score are also in the per-type enemy editor. |
| `haloBoss` | halo | Silent Judgment and mission rules | Boss phase thresholds prevent one hit from skipping a complete phase. |
| `haloWeaponRules` | halo | Plasma and Needler rules | Hold fire to overcharge the plasma pistol. Release a short press for a normal shot. |
| `haloGun-<id>` | halo | 'Armory / '+H_GUNS[id].name | Changes apply to the next shot or reload. |
| `haloVisual` | halo | Combat display and effects | All art is drawn in code. No external images or weapon files are loaded. |

### A.3 Every non-entity field

Columns: key; label (verbatim); default; range/type; `when` tag (verbatim, shown as small text and echoed in the status line); help (verbatim); legacy lines that use it (mostly reads; 5401, 5729, 6236, 5126, 5156, 6290, 5424, 5762 are writes by the themed starters).

#### Tab `quick` (Quick Test)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **start** | *Start a test* | | | | | |
| `test.mode` | Test mode | `single` | select: `single` One room; `all` Play all 37 maps | Next test |  | 6775, 6939 |
| `test.room` | Start room | `geometry` | select: devRoomChoices (37 rooms) | Next test |  | 5401, 5729, 6236, 6632, 6638, 6701 |
| `test.perk` | Starting perk | `A` | select: `A` A · Wipe Pocket; `B` B · Two-Gun Act; `C` C · Pull; `D` D · Forever Armed; `E` E · Triple Threat; `F` F · Specialist; `G` G · Double Deal; `H` H · Tactical Roll | Next test |  | 6611, 6639 |
| `test.weapon` | Starting weapon | `spread` | select: devGunChoices (7 weapons) | Next test |  | 5156, 5401, 5729, 6236, 6613 |
| `test.lives` | Starting lives | 3 | 1–99 step 1 lives | Next test / loadout |  | 5401, 5729, 6236, 6610, 6703 |
| **tour** | *Play all maps* | | | | | |
| `tour.delay` | Wait after a room clears | 3 | 0–15 step 0.5 s | Next clear |  | 6660 |
| `tour.refill` | Apply selected loadout in every room | off | bool | Next room | Off carries your earned inventory and boosts between rooms. On restores the test loadout, lives and room equipment. | 6649 |
| **loadoutAdvanced** | *More start options* | | | | | |
| `test.stored` | Reserve / second linked special | `none` | select: `none` Empty + devGunChoices minus blaster | Next test |  | 6613 |
| `test.third` | Third linked special | `none` | select: `none` Empty + devGunChoices minus blaster | Next test |  | 6613 |
| `test.weaponLevel` | Specialist starting level | 1 | 1–3 step 1 level | Next test / loadout |  | 6613, 6614 |
| `test.shield` | Starting shield | 0 | 0–600 step 0.5 s | Next test / loadout |  | 6610, 6703 |
| `test.entry` | Entry door | `2` | select: `0` North; `1` East; `2` South; `3` West | Next test |  | 6627 |
| `test.skipIntro` | Skip room and boss introductions | on | bool | Next room |  | 6610, 6628, 6629, 6996 |
| `test.healthScale` | Simulated team health | 1 | 1–4 step 1 players | New spawn | Only enemy and boss health change. This does not add players. | 3569, 6594, 6597 |
| **helpers** | *Test controls* | | | | | |
| `player.god` | Invulnerable player | off | bool | Live |  | 1329, 1331, 4809, 4917, 5888, 6831 |
| `player.infiniteWeapon` | Weapon timers do not decrease | off | bool | Live |  | 442, 5795, 6989 |
| `player.infiniteAbility` | Unlimited wipes and no pull cooldown | off | bool | Live |  | 4801, 5517, 5518, 6052, 6053, 6988 |
| `sim.freezeAI` | Freeze enemy and boss behavior | off | bool | Live | Existing shots and effects continue. | 2197, 2910, 2990, 5631, 6127, 6133, 7513 |
| `spawn.stop` | Pause enemy arrivals and wave timer | off | bool | Live |  | 1462, 2197, 3060, 4857, 4929, 5575, 5848, 5877, 6127, 7513 |
| `enemy.fire` | Enemies can fire | on | bool | New attack | Shots already in flight remain. | 1855, 2169, 2859, 4874, 4876, 4897, 5269, 5546, 5896, 6605, 7556 |
| `sim.speed` | Game speed | 1 | 0.1–3 step 0.1 × | Live |  | 6839, 8954 |

#### Tab `diagnostics` (Diagnostics)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **diagnosticDisplay** | *On-screen diagnostics* | | | | | |
| `inspect.stats` | Show diagnostics | off | bool | Live |  | 6846, 6850, 6877 |
| `inspect.key` | Toggle key | `Backquote` | select: `Backquote` Backtick (&#96;); `F6` F6; `F7` F7; `F10` F10 | Live | Ignored while typing, holding modifiers, or outside a local test. | 6852, 6964 |
| `inspect.position` | Panel position | `top-left` | select: `top-left` Top left; `top-right` Top right; `bottom-left` Bottom left; `bottom-right` Bottom right | Live |  | 6860 |
| `inspect.size` | Text size | `normal` | select: `compact` Compact; `normal` Normal; `large` Large | Live |  | 6860 |
| **diagnosticFields** | *Information to inspect* | | | | | |
| `inspect.player` | Player health, lives and protection | on | bool | Live |  | 6861 |
| `inspect.movement` | Position and movement | off | bool | Live |  | 6861 |
| `inspect.weapons` | Weapon inventory and timers | on | bool | Live |  | 6861 |
| `inspect.timing` | Weapon firing and damage tuning | on | bool | Live |  | 6861 |
| `inspect.perks` | Perks and ability cooldowns | on | bool | Live |  | 6861 |
| `inspect.boosts` | Earned boost stacks | off | bool | Live |  | 6861 |
| `inspect.room` | Room and tour progress | off | bool | Live |  | 6861 |
| `inspect.performance` | Frame rate and entity counts | off | bool | Live |  | 6861 |
| `inspect.input` | Held keys and aim | off | bool | Live |  | 6861 |
| **inspect** | *Visual inspection* | | | | | |
| `inspect.boxes` | Show collision circles | off | bool | Live |  | 6881 |
| `inspect.health` | Show enemy health | off | bool | Live |  | 6884 |
| `inspect.ids` | Show enemy IDs | off | bool | Live |  | 6884 |
| `inspect.ranges` | Show pull and prize attraction ranges | off | bool | Live |  | 6880 |
| **damageFeedback** | *Damage feedback* | | | | | |
| `inspect.damageNumbers` | Floating damage numbers | on | bool | Live | Numbers rise and fade after a hit. Saves with your Dev settings. | 1041, 1049, 6600, 6789 |

#### Tab `player` (Player + perks)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **movement** | *Player settings* | | | | | |
| `player.speed` | Movement speed | 205 | 20–650 step 5 units/s | Live |  | 2879, 6833 |
| `player.damage` | Weapon damage multiplier | 1 | 0–20 step 0.1 × | New shot |  | 1346, 1717, 4816, 5617, 5964, 5965, 6058, 6234, 6811 |
| `player.fireRate` | Weapon fire frequency | 1 | 0.1–8 step 0.1 × | New shot | 2 means twice as many shots per second. | 1348, 4817, 5616, 5794, 6816, 6818, 6819 |
| `player.magnet` | Prize attraction range multiplier | 1 | 0–10 step 0.1 × | Live |  | 391 |
| `player.shieldSeconds` | Shield pickup duration | 12 | 0–600 step 0.5 s | Next pickup |  | 1237 |
| `player.respawnInvuln` | Invulnerability after a life is lost | 3.8 | 0–30 step 0.1 s | Next hit |  | 1331 |
| **protection** | *Invulnerability pickup* | | | | | |
| `pickup.invulnerabilitySeconds` | Invulnerability pickup duration | 6 | 0–120 step 0.5 s | Next pickup |  | 1174 |
| `pickup.invulnerabilityDrop` | Invulnerability drop chance | 0.015 | 0–1 step 0.005 0–1 | Next defeat | 0.015 means a 1.5% chance per defeated enemy. This is separate from other drops. Wipes and chain reactions do not drop this item. | 1270 |
| **wipe** | *A · Wipe Pocket* | | | | | |
| `ability.wipeCapacity` | Wipe capacity | 1 | 1–10 step 1 wipes | Live |  | 1138, 3962 |
| `ability.wipeCooldown` | Time between wipes | 0.8 | 0–30 step 0.1 s | Next use |  | 1139 |
| `ability.wipeDamage` | Wipe damage to enemies | 30 | 0–10000 step 1 HP | Next use |  | 1139 |
| `ability.wipeBossDamage` | Wipe damage to the House | 95 | 0–10000 step 1 HP | Next use |  | 1139 |
| `ability.wipeProtection` | Protection after a wipe | 1.1 | 0–30 step 0.1 s | Next use |  | 1139 |
| **throw** | *B · Two-Gun Act* | | | | | |
| `ability.throwDamage` | Thrown weapon damage | 9 | 0–1000 step 0.5 HP | Next throw |  | 1141, 6234 |
| `ability.throwSpeed` | Thrown weapon speed | 520 | 20–1600 step 10 units/s | Next throw |  | 1141 |
| `ability.throwLife` | Thrown weapon flight time | 0.95 | 0.1–5 step 0.05 s | Next throw |  | 1141 |
| **pull** | *C · Pull* | | | | | |
| `ability.pullCooldown` | Pull cooldown | 10 | 0–120 step 0.5 s | Next use |  | 1142 |
| `ability.pullRange` | Pull range | 71.25 | 5–1200 step 5 units | Next use |  | 1142, 3460, 3461, 3462, 6880 |
| `ability.pullFlash` | Pull flash time | 0.16 | 0.05–1 step 0.01 s | Next use |  | 1142, 3459 |
| **vehicles** | *Vehicles* | | | | | |
| `vehicle.chance` | Boarding chance | 0.1 | 0–1 step 0.05 0–1 | Next roll |  | 1261 |
| `vehicle.band` | Boarding health threshold | 2 | 1–20 step 1 HP | Next hit |  | 1259 |
| `vehicle.time` | Vehicle life | 60 | 1–600 step 1 s | Next board |  | 2806 |
| `vehicle.armor` | Vehicle armor hits | 1 | 1–20 step 1 hits | Next board |  | 2806 |
| `vehicle.entryProtection` | Vehicle entry invulnerability | 1.5 | 0–30 step 0.1 s | Next board | Damage cannot use armor during this time. The vehicle life timer continues. | 2806 |
| `vehicle.freezeTimer` | Vehicle timer does not decrease | off | bool | Live |  | 2855, 2856, 4577 |
| `vehicle.jeep.drive` | JEEP drive speed | 230 | 20–650 step 5 units/s | Live |  | 2872 |
| `vehicle.helicopter.drive` | HUEY drive speed | 285 | 20–650 step 5 units/s | Live |  | 2872 |
| `vehicle.tank.drive` | TANK drive speed | 185 | 20–650 step 5 units/s | Live |  | 2872 |
| **boosts** | *Sponsor boosts* | | | | | |
| `boost.damage` | Damage | 0 | 0–30 step 1 stacks | Live |  | 6603, 6612 |
| `boost.rate` | Fire rate | 0 | 0–30 step 1 stacks | Live |  | 6603, 6612 |
| `boost.ammo` | Weapon duration | 0 | 0–30 step 1 stacks | Live |  | 6603, 6612 |
| `boost.speed` | Movement speed | 0 | 0–30 step 1 stacks | Live |  | 6603, 6612 |
| `boost.prize` | Prize value | 0 | 0–30 step 1 stacks | Live |  | 6603, 6612 |
| `boost.specialization` | Weapon specialization | 0 | 0–30 step 1 stacks | Live |  | 6603, 6612 |
| `boost.luck` | Luck | 0 | 0–30 step 1 stacks | Live |  | 6603, 6612 |
| `boost.magnet` | Item pull range | 0 | 0–30 step 1 stacks | Live |  | 6603, 6612 |

#### Tab `weapons` (Weapons)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **weaponAll** | *All weapons* | | | | | |
| `weapon.durationScale` | Special weapon duration | 1 | 0.1–20 step 0.1 × | Next equip |  | 394 |

#### Tab `enemies` (Enemies)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **enemyAll** | *All enemies* | | | | | |
| `enemy.hp` | Health multiplier | 1 | 0.1–20 step 0.1 × | New spawn / apply |  | 6594 |
| `enemy.speed` | Movement speed multiplier | 1 | 0–5 step 0.1 × | New spawn / apply |  | 636, 6595 |
| `enemy.frequency` | Shot frequency multiplier | 1 | 0.1–8 step 0.1 × | Next attack |  | 2162, 2918, 2919, 2926, 2929, 2996, 4855, 4894, 5269, 5588, 5906, 7551 |
| `enemy.bulletSpeed` | Enemy shot speed multiplier | 1 | 0.1–5 step 0.1 × | New shot |  | 2859, 5269, 5547, 5896, 7558 |
| **enemyGeo** | *Geometry behavior* | | | | | |
| `geo.children` | Shards per splitter | 3 | 0–12 step 1 shards | Next death |  | 573, 574 |
| `geo.tail` | Snake tail length | 12 | 3–30 step 1 links | New spawn |  | 556 |
| `geo.shield` | Repulsor front shield | on | bool | Live |  | 660 |
| `geo.dash` | Repulsor charge speed | 238 | 20–600 step 5 units/s | Live |  | 636 |
| `geo.dashGap` | Time between repulsor charges | 2.8 | 0.3–15 step 0.1 s | Next charge |  | 637 |
| `geo.pull` | Black hole pull strength | 1 | 0–4 step 0.1 × | Live |  | 605, 609 |
| `geo.range` | Black hole base pull range | 200 | 20–600 step 5 units | Live |  | 597 |
| `geo.blast` | Black hole base blast radius | 158 | 10–600 step 5 units | Next death |  | 582 |
| `geo.eat` | Enemies before a black hole collapses | 14 | 1–15 step 1 enemies | Live |  | 613 |

#### Tab `rooms` (Rooms + spawns)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **spawnAll** | *Arrival controls* | | | | | |
| `spawn.rate` | Arrival frequency multiplier | 1 | 0.1–8 step 0.1 × | Next group |  | 1487, 4858, 5574, 6127, 6588, 7519, 7530 |
| `spawn.freezeClock` | Wave timer does not advance | off | bool | Live | Enemy arrivals continue. Useful for a long test. | 1463, 5330 |
| `spawn.surge` | Enable timed enemy surges | on | bool | Live |  | 1472 |
| `spawn.warning` | Group warning time | 0.5 | 0.1–3 step 0.05 s | Next group |  | 1494, 1496 |
| `spawn.supplies` | Enable automatic weapon supplies | on | bool | Next supply |  | 2201, 3121, 3122, 3146, 3147, 4932, 5331, 5488, 5644, 6150 |
| `spawn.hazards` | Enable room floor attacks | on | bool | Next attack | Existing marks remain until they expire or you clear attacks. | 2680, 7567 |
| `spawn.override` | Enemy mix override | `room` | select: `room` Use selected room rules + DEV_NAMES | Next spawn | Geometry types require the Geometry room. Other rooms keep their original mix. | 2543 |

#### Tab `gauntlet` (Gauntlet)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **gntStart** | *Dungeon tests* | | | | | |
| `gnt.hero` | Dungeon hero | `warrior` | select: `warrior` WARRIOR; `valkyrie` VALKYRIE; `wizard` WIZARD; `elf` ELF | Next room / apply hero |  | 4714, 4810, 4916, 5126, 5136, 6614 |
| `gnt.startStage` | Dungeon start point | `dungeon` | select: `dungeon` Full dungeon; `boss` Hollow King fight | Restart room |  | 4725, 5126, 5156 |
| `gnt.startPotions` | Starting potions | 1 | 0–8 step 1 potions | Next room / loadout |  | 4714, 6614 |
| `gnt.holdKing` | Do not let the Hollow King die | off | bool | Live |  | 1252, 4886, 5139 |
| **gntSources** | *Monster generators* | | | | | |
| `gnt.generators` | Generators can spawn monsters | on | bool | Live |  | 4857 |
| `gnt.genInterval` | Time between spawn groups | 3.2 | 0.2–30 step 0.1 s | Next group |  | 4858 |
| `gnt.genBurst` | Monsters per spawn group | 2 | 1–10 step 1 monsters | Next group |  | 4859 |
| `gnt.cap` | Maximum dungeon enemies | 65 | 8–120 step 1 enemies | Next spawn |  | 4858, 4906 |
| `gnt.mix` | Generator monster mix | `original` | select: `original` Use each generator type; `gGrunt` Dungeon grunt; `gGhost` Restless ghost; `gDemon` Ember demon; `gLobber` Bone lobber; `gSorcerer` Veiled sorcerer | Next spawn |  | 4861 |
| `gnt.supply` | Time between weapon supplies | 14 | 1–120 step 0.5 s | Next supply |  | 4932 |
| `gnt.skipClassChoice` | Skip class choice in Dev tests | off | bool | Next room |  | 7594 |
| **gntHealth** | *Vitality, food and potions* | | | | | |
| `gnt.vitalityScale` | Hero vitality multiplier | 1 | 0.25–5 step 0.1 × | Next room / apply hero |  | 4699 |
| `gnt.damageTaken` | Damage taken multiplier | 1 | 0–5 step 0.1 × | Next hit |  | 4811, 4813 |
| `gnt.hitGrace` | Protection after a vitality hit | 0.65 | 0.1–4 step 0.05 s | Next hit |  | 4813 |
| `gnt.drain` | Vitality drain per second | 0.35 | 0–5 step 0.05 HP/s | Live | Drain alone cannot kill. It stops during protection and after combat. | 4917, 4918 |
| `gnt.foodHeal` | Vitality per food pickup | 40 | 1–500 step 1 HP | Next pickup |  | 4791 |
| `gnt.breakableFood` | Player shots can destroy food | on | bool | Live |  | 1370, 1398, 4832, 4834 |
| `gnt.foodDrop` | Food drop chance | 0.045 | 0–1 step 0.005 0–1 | Next kill |  | 4779 |
| `gnt.potionDrop` | Potion drop chance | 0.025 | 0–1 step 0.005 0–1 | Next kill |  | 4779 |
| `gnt.potionCap` | Potion capacity | 3 | 1–8 step 1 potions | Next pickup |  | 4786, 4790, 5133, 6614 |
| `gnt.potionDamage` | Potion damage | 22 | 1–250 step 1 HP | Next use | Death is removed by a potion regardless of this value. | 4802 |
| `gnt.potionRadius` | Potion range | 300 | 50–1000 step 10 units | Next use |  | 4802 |
| `gnt.chestValue` | Cash per treasure chest | 2500 | 0–50000 step 100 cash | Next chest |  | 4792 |
| **gntThreats** | *Traps, Death and the King* | | | | | |
| `gnt.traps` | Enable spike traps | on | bool | Live |  | 4926, 4937 |
| `gnt.trapCycle` | Spike trap cycle | 5.6 | 2–20 step 0.1 s | Live |  | 4936 |
| `gnt.teleports` | Enable floor teleport pads | on | bool | Live |  | 4921 |
| `gnt.reaper` | Death can enter the dungeon | on | bool | Live |  | 4930 |
| `gnt.reaperGap` | Time between Death checks | 36 | 5–120 step 1 s | Next arrival |  | 4930 |
| `gnt.lobWarning` | Lobbed attack warning time | 1.3 | 0.4–4 step 0.1 s | New attack |  | 4848 |
| `gnt.lobRadius` | Lobbed attack radius | 33 | 10–90 step 1 units | New attack |  | 4848 |
| `gnt.teleportGap` | Sorcerer teleport interval | 8 | 1–30 step 0.5 s | Next teleport |  | 4870 |
| `gnt.kingAttack` | King attack interval | 1.9 | 0.5–12 step 0.1 s | Next attack |  | 4896 |
| `gnt.kingAdds` | King can summon monsters | on | bool | Live |  | 4906 |
| `gnt.kingCharge` | King can charge in phase 3 | on | bool | Live |  | 4903 |
| `gnt.kingSummonGap` | King reinforcement interval | 7 | 2–30 step 0.5 s | Next summon |  | 4906 |
| **gntVisuals** | *Dungeon effects* | | | | | |
| `gnt.particles` | Dungeon particle count multiplier | 1 | 0–3 step 0.1 × | Next burst |  | 4742 |
| `gnt.particleCap` | Dungeon particle limit | 650 | 50–1500 step 25 particles | Next burst |  | 4745 |

#### Tab `tilt` (TILT / Pinball)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **tiltStart** | *The Million-Dollar Machine* | | | | | |
| `tilt.startStage` | Start stage | `banks` | select: `banks` Target banks; `multiball` Multiball; `boss` The Tilt Engine | Next room |  | 5184, 5185, 5401, 5424, 7541 |
| `tilt.enemyCap` | Maximum active table enemies | 120 | 0–140 step 1 enemies | Next arrival |  | 7515 |
| `tilt.spawnGap` | Time between assault groups | 3.4 | 0.5–30 step 0.1 s | Next arrival |  | 7533 |
| `tilt.supplyGap` | Time between protection drops | 18 | 2–60 step 1 s | Next drop |  | 5331 |
| `tilt.groupSize` | Enemies per assault group | 20 | 1–30 step 1 enemies | Next group | Original rate: 1 every 3.4 seconds. Default: 20 every 3.4 seconds. Active cap limits simultaneous enemies. | 7532 |
| `tilt.waveSize` | Enemies in each assault | 192 | 20–600 step 1 enemies | Next room |  | 7493 |
| `tilt.waveMix` | Assault enemy mix | `mixed` | select: `mixed` Pinball / studio / mixed; `pinball` Pinball enemies only | Next group |  | 7506 |
| `tilt.waveBreak` | Pause between assaults | 3 | 0–10 step 0.5 s | Next assault |  | 7526 |
| `tilt.bossAdds` | Boss reinforcements per phase | 29 | 0–100 step 1 enemies | Next phase |  | 7518 |
| **tiltPhysics** | *Steel balls and magnet* | | | | | |
| `tilt.gravity` | Ball pull toward return | 78 | 0–300 step 5 units/s² | Live |  | 5305 |
| `tilt.launchSpeed` | Launch speed | 530 | 150–1000 step 10 units/s | Next launch |  | 5204, 5213, 5317 |
| `tilt.maxSpeed` | Maximum ball speed | 690 | 200–1400 step 10 units/s | Live |  | 5305 |
| `tilt.shotImpulse` | Push from player shots | 140 | 20–500 step 10 units/s | Next shot |  | 1376, 5286 |
| `tilt.bumperKick` | Push from bumpers | 105 | 0–400 step 5 units/s | Next bounce |  | 5313 |
| `tilt.ballDamage` | Base steel ball damage | 7 | 1–100 step 1 HP | Next hit |  | 5321 |
| `tilt.ballCap` | Maximum steel balls | 5 | 1–8 step 1 balls | Next serve |  | 5203 |
| `tilt.serveGap` | Ball replacement interval | 2 | 0.2–10 step 0.1 s | Next serve |  | 5328 |
| `tilt.magnetRange` | Magnet catch range | 185 | 50–1000 step 5 units | Next catch |  | 5224 |
| `tilt.holdSeconds` | Time before automatic launch | 4 | 1–20 step 0.5 s | Next catch |  | 5227 |
| `tilt.aimAssist` | Small target aim correction | on | bool | Live |  | 5207 |
| `tilt.shotBounces` | Player shot bounces | 2 | 0–8 step 1 bounces | Next bounce |  | 5288, 5296 |
| **tiltRisk** | *Heat, payouts and the Engine* | | | | | |
| `tilt.heatPerLaunch` | Heat per magnet launch | 28 | 0–100 step 1 % | Next launch |  | 5214 |
| `tilt.heatCool` | Heat removed per second | 9 | 1–50 step 1 %/s | Live |  | 5299 |
| `tilt.lockSeconds` | Tilt lock duration | 3.5 | 0.5–15 step 0.5 s | Next tilt |  | 5215, 5404 |
| `tilt.multiballSeconds` | Multiball length | 12 | 1–90 step 1 s | Next multiball |  | 5239 |
| `tilt.bossCycle` | Boss shutter cycle | 6.4 | 2–20 step 0.1 s | Live |  | 7548 |
| `tilt.bossOpen` | Boss open time in each cycle | 3.4 | 1–20 step 0.1 s | Live |  | 7548 |
| `tilt.bossFireGap` | Boss shot interval | 1.65 | 0.5–12 step 0.1 s | Next attack |  | 7555 |
| `tilt.sentryGap` | Sentry shot interval | 3.2 | 0.5–12 step 0.1 s | Next attack |  | 5269 |
| `tilt.enemyShotSpeed` | Enemy shot speed | 125 | 40–500 step 5 units/s | Next shot |  | 5269 |
| `tilt.holdBoss` | Do not defeat the final boss phase | off | bool | Live |  | 5253 |
| `tilt.bankValue` | Cash per completed target bank | 1500 | 0–50000 step 100 cash | Next bank |  | 5234 |
| `tilt.jackpot` | Room jackpot | 15000 | 0–100000 step 500 cash | Room clear |  | 5247 |
| `tilt.particles` | Table particle count | 1 | 0–3 step 0.1 × | Next burst |  | 5190 |
| `tilt.trails` | Steel ball trails | on | bool | Live |  | 5391 |

#### Tab `robotron` (Robotron / Rescue)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **robQuick** | *Last Human / room tests* | | | | | |
| `rob.startWave` | Start wave | `1` | select: `1` 1 / BREAKOUT; `2` 2 / THE ROBOT FACTORY; `3` 3 / BRAIN DRAIN; `4` 4 / RICOCHET; `5` 5 / LAST HUMAN | Next room |  | 5455, 5729, 5762 |
| `rob.waveSize` | Robot formation size | 1 | 0.1–2.5 step 0.1 × | Next wave |  | 5486 |
| `rob.humans` | Human count | 1 | 0–3 step 0.1 × | Next wave |  | 5481 |
| `rob.enemyCap` | Maximum enemies | 110 | 10–140 step 1 enemies | New spawn |  | 5470 |
| `rob.loopWave` | Repeat the same wave | off | bool | Wave end |  | 5641 |
| `rob.spawnWarning` | Spawn warning | 1.2 | 0.6–5 step 0.1 s | Next wave |  | 5471, 5478, 5675 |
| `rob.safeRadius` | Clear space around players | 145 | 90–220 step 5 px | New formation |  | 5461 |
| `rob.rescueWindow` | Safe rescue time between waves | 6 | 1–30 step 0.5 s | Next clear |  | 5646 |
| **robRescue** | *Human rescue + conversion* | | | | | |
| `rob.rescueValue` | Base rescue value | 1000 | 0–10000 step 100 cash | Next rescue |  | 5498, 5499 |
| `rob.rescueRadius` | Contact rescue distance | 25 | 12–100 step 1 px | Live |  | 5636 |
| `rob.humanSpeed` | Human movement speed | 21 | 0–100 step 1 px/s | Live |  | 5633 |
| `rob.freezeHumans` | Stop human movement | off | bool | Live |  | 5631 |
| `rob.humansVulnerable` | Hulks can kill humans | on | bool | Live |  | 5568 |
| `rob.convertSeconds` | Time to convert a human | 2.8 | 0.5–15 step 0.1 s | Live |  | 5566 |
| `rob.captureRange` | Brain capture distance | 78 | 20–180 step 1 px | Live |  | 5565, 5630 |
| `rob.waveBonus` | Wave clear base bonus | 1500 | 0–10000 step 100 cash | Next clear |  | 5647 |
| **robPower** | *Rescue EMP + pulse rifle* | | | | | |
| `rob.startEMP` | Starting EMP charges | 1 | 0–5 step 1 charges | Next room |  | 5448 |
| `rob.empCap` | Maximum EMP charges | 2 | 1–5 step 1 charges | Live |  | 5448, 5499, 5732 |
| `rob.rescuesPerEMP` | Rescues per EMP charge | 3 | 1–10 step 1 humans | Live |  | 5499, 5517 |
| `rob.empDamage` | EMP damage | 4 | 0–100 step 1 HP | Next use |  | 5519 |
| `rob.empStun` | EMP stun time | 2 | 0.1–10 step 0.1 s | Next use |  | 5519, 5535 |
| `rob.overdriveSeconds` | Rescue overdrive duration | 4 | 0–20 step 0.5 s | Next charge |  | 5499 |
| `rob.blasterInterval` | Pulse rifle fire interval | 0.11 | 0.035–1 step 0.005 s | New shot |  | 5616, 6819 |
| `rob.blasterSpeed` | Pulse rifle shot speed | 760 | 200–1600 step 10 px/s | New shot |  | 5617, 6819 |
| `rob.blasterDamage` | Pulse rifle damage | 1.25 | 0.1–50 step 0.05 HP | New shot |  | 5617, 6819 |
| **robMachines** | *Factories + enemy fire* | | | | | |
| `rob.electrodes` | Include electrodes | on | bool | Next wave |  | 5485 |
| `rob.hulkPush` | Hulk push per hit | 110 | 0–300 step 5 px/s | Next hit |  | 5534 |
| `rob.factoryGap` | Time between factory spawns | 4 | 0.5–30 step 0.1 s | Next spawn |  | 5468, 5577 |
| `rob.factoryLimit` | Children per factory | 4 | 0–10 step 1 enemies | Next spawn |  | 5575, 5694 |
| `rob.factoryRate` | Factory rate multiplier | 1 | 0–5 step 0.1 × | Live |  | 5574 |
| `rob.fireRate` | Room enemy fire multiplier | 1 | 0–5 step 0.1 × | Live |  | 5588 |
| `rob.enforcerFire` | Enforcer shot interval | 2.1 | 0.3–20 step 0.1 s | Next attack |  | 5590 |
| `rob.brainFire` | Brain missile interval | 2.9 | 0.3–20 step 0.1 s | Next attack |  | 5590 |
| `rob.tankFire` | Tank shot interval | 2.6 | 0.3–20 step 0.1 s | Next attack |  | 5590 |
| `rob.sparkSpeed` | Enforcer shot speed | 175 | 40–500 step 5 px/s | New shot |  | 5547 |
| `rob.shellSpeed` | Tank shell speed | 150 | 40–500 step 5 px/s | New shot |  | 5547 |
| `rob.cruiseSpeed` | Cruise missile speed | 126 | 40–400 step 5 px/s | New shot |  | 5547 |
| `rob.cruiseTurn` | Cruise missile turn speed | 1.7 | 0–6 step 0.1 rad/s | Live |  | 5599 |
| `rob.shellBounces` | Tank shell bounces | 3 | 0–10 step 1 bounces | Live |  | 5604 |
| `rob.supplyGap` | Time between supplies | 15 | 3–60 step 1 s | Next supply |  | 5478, 5644 |
| **robEffects** | *Pixel effects* | | | | | |
| `rob.particles` | Pixel burst amount | 1 | 0–3 step 0.1 × | Next burst |  | 5524 |
| `rob.particleCap` | Pixel fragment limit | 650 | 0–1400 step 25 particles | Next burst |  | 5525 |
| `rob.glow` | Small sprite glow | on | bool | Live |  | 5686 |

#### Tab `halo` (Halo / Ringfall)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **haloMission** | *RINGFALL / mission test* | | | | | |
| `halo.startStage` | Starting stage | `relays` | select: `relays` Three relays; `hunters` Bonded Hunters; `zealot` Silent Judgment; `extract` Extraction | Next room |  | 5825, 6236, 6290 |
| `halo.primary` | Primary weapon | `assault` | select: `assault` MA5 ASSAULT RIFLE; `battle` BR55 BATTLE RIFLE; `magnum` M6D MAGNUM; `plasmaPistol` PLASMA PISTOL; `plasmaRifle` PLASMA RIFLE; `needler` NEEDLER; `shotgun` M90 SHOTGUN; `sniper` SRS99 SNIPER RIFLE; `rocket` M41 SPNKR; `sword` ENERGY SWORD | Next loadout |  | 5802, 6236 |
| `halo.secondary` | Secondary weapon | `plasmaPistol` | select: `assault` MA5 ASSAULT RIFLE; `battle` BR55 BATTLE RIFLE; `magnum` M6D MAGNUM; `plasmaPistol` PLASMA PISTOL; `plasmaRifle` PLASMA RIFLE; `needler` NEEDLER; `shotgun` M90 SHOTGUN; `sniper` SRS99 SNIPER RIFLE; `rocket` M41 SPNKR; `sword` ENERGY SWORD | Next loadout |  | 5802, 6236 |
| `halo.enemyCap` | Maximum active enemies | 32 | 8–80 step 1 enemies | Next spawn |  | 5846, 6127 |
| `halo.captureSeconds` | Relay capture time | 4 | 0.2–30 step 0.1 s | Live |  | 6138 |
| `halo.evacSeconds` | Extraction hold time | 12 | 1–90 step 1 s | Live |  | 6149, 6205, 7211 |
| `halo.fireRate` | Enemy attack frequency | 1 | 0–4 step 0.1 × | Live |  | 5906 |
| `halo.incomingDamage` | Incoming damage | 1 | 0–5 step 0.1 × | Live |  | 5890 |
| **haloArmor** | *Spartan armor and equipment* | | | | | |
| `halo.health` | Player health | 100 | 10–500 step 5 HP | Next loadout |  | 5802, 5894, 6123, 6132, 6146, 6239, 6245, 6830, 7254 |
| `halo.shield` | Player energy shield | 75 | 10–300 step 5 HP | Live |  | 5802, 5852, 5894, 6008, 6138, 6239, 6830, 7258 |
| `halo.shieldDelay` | Shield recharge delay | 4 | 0.1–20 step 0.1 s | Next hit |  | 5890 |
| `halo.shieldRate` | Shield recharge per second | 24 | 0–150 step 1 HP/s | Live |  | 6008 |
| `halo.reloadScale` | Reload time scale | 1 | 0.1–4 step 0.1 × | Next reload |  | 6003 |
| `halo.frags` | Starting frag grenades | 2 | 0–4 step 1 grenades | Next loadout |  | 5802 |
| `halo.stickies` | Starting plasma grenades | 2 | 0–4 step 1 grenades | Next loadout |  | 5802 |
| `halo.grenadeFuse` | Player grenade fuse | 1.6 | 0.6–5 step 0.1 s | Next throw |  | 6054 |
| `halo.grenadeRadius` | Player grenade radius | 86 | 30–180 step 2 units | Next throw |  | 6054 |
| `halo.fragDamage` | Frag blast damage | 28 | 1–100 step 1 HP | Live |  | 6074 |
| `halo.stickyDamage` | Plasma grenade damage | 40 | 1–150 step 1 HP | Live |  | 6074 |
| `halo.meleeDamage` | Melee damage | 12 | 1–100 step 1 HP | Live |  | 6058 |
| `halo.meleeReach` | Melee reach | 54 | 20–160 step 2 units | Live |  | 6058 |
| `halo.meleeCooldown` | Melee cooldown | 0.8 | 0.2–4 step 0.05 s | Live |  | 6058 |
| `halo.swordReach` | Sword reach | 82 | 30–220 step 2 units | Live |  | 6058 |
| `halo.pickupRange` | Weapon pickup range | 48 | 20–200 step 2 units | Live |  | 6022 |
| **haloSquads** | *Squads, shields and weak points* | | | | | |
| `halo.eliteShield` | Elite shield health | 20 | 0–100 step 1 HP | New spawn |  | 5845 |
| `halo.jackalShield` | Jackal shield health | 28 | 0–150 step 1 HP | New spawn |  | 5845 |
| `halo.eliteRetreat` | Elites retreat when shields break | on | bool | Live |  | 5927 |
| `halo.eliteDodge` | Elites evade shots and grenades | on | bool | Live |  | 5944 |
| `halo.dodgeGap` | Time between evasive moves | 2.4 | 0.5–10 step 0.1 s | Next dodge |  | 5947 |
| `halo.gruntPanic` | Panic after leader death | 4.5 | 0–20 step 0.5 s | Leader death |  | 5881 |
| `halo.enemyRegen` | Elite shield recharge | on | bool | Live |  | 5904 |
| `halo.enemyRegenDelay` | Enemy shield recharge delay | 4.2 | 0.5–20 step 0.1 s | Next hit |  | 5859 |
| `halo.enemyShieldRate` | Enemy shield recharge speed | 6 | 0–80 step 1 HP/s | Live |  | 5904 |
| `halo.plasmaShield` | Plasma damage against shields | 2.8 | 0.1–10 step 0.1 × | Live |  | 5862 |
| `halo.kineticShield` | Ballistic damage against shields | 0.7 | 0.05–3 step 0.05 × | Live |  | 5862 |
| `halo.precisionBonus` | Precision damage without shields | 2 | 1–5 step 0.1 × | Live |  | 5870 |
| `halo.hunterArmor` | Hunter front damage scale | 0.12 | 0.01–1 step 0.01 × | Live |  | 5868 |
| `halo.hunterWeakness` | Hunter back / recovery damage | 3.4 | 1–8 step 0.1 × | Live |  | 5867 |
| `halo.hunterWarning` | Hunter attack warning | 1.2 | 0.4–4 step 0.1 s | Live |  | 5930 |
| `halo.hunterGap` | Hunter fuel-rod interval | 4.8 | 1–15 step 0.1 s | Live |  | 5919 |
| `halo.sniperWarning` | Sniper warning time | 1.25 | 0.4–4 step 0.05 s | Live |  | 5934 |
| `halo.sniperGap` | Sniper shot interval | 4.3 | 1–15 step 0.1 s | Live |  | 5918 |
| `halo.sniperSpeed` | Enemy beam speed | 900 | 250–1600 step 25 units/s | Live |  | 5918 |
| `halo.enemyGrenades` | Elite grenade attacks | on | bool | Live |  | 5943 |
| `halo.enemyShotSpeed` | Enemy shot speed scale | 1 | 0.25–3 step 0.05 × | Live |  | 5896 |
| `halo.swordDash` | Enemy sword charge speed | 470 | 150–750 step 10 units/s | Live |  | 5910 |
| **haloBoss** | *Silent Judgment and mission rules* | | | | | |
| `halo.bossHP` | Zealot body health | 210 | 30–2000 step 10 HP | New spawn |  | 6594 |
| `halo.bossShield` | Zealot shield health | 38 | 0–300 step 2 HP | New spawn |  | 5845 |
| `halo.holdBoss` | Do not defeat the final boss phase | off | bool | Live |  | 5875 |
| `halo.captureRadius` | Capture radius | 43 | 20–120 step 1 units | Live |  | 6137 |
| `halo.contestRadius` | Enemy contest radius | 75 | 20–160 step 1 units | Live |  | 6137 |
| `halo.evacRadius` | Extraction pad radius | 85 | 35–180 step 5 units | Live |  | 6149, 6205 |
| `halo.dropWarning` | Dropship warning | 2.4 | 1–8 step 0.1 s | Next drop |  | 5848 |
| `halo.supplyGap` | Medkit and grenade supply interval | 20 | 3–90 step 1 s | Next supply |  | 6150 |
| `halo.marineFire` | Marine supporting fire | on | bool | Live |  | 6134 |
| `halo.marineDamage` | Marine bullet damage | 1.4 | 0–10 step 0.1 HP | Next shot |  | 6134 |
| **haloWeaponRules** | *Plasma and Needler rules* | | | | | |
| `halo.overchargeTime` | Plasma pistol charge time | 0.8 | 0.2–2 step 0.05 s | Live |  | 5796 |
| `halo.overheatTime` | Plasma rifle cooldown | 2 | 0.4–6 step 0.1 s | Live |  | 5997 |
| `halo.needleCount` | Needles for a supercombine | 7 | 2–15 step 1 needles | Live |  | 5873 |
| `halo.needleWindow` | Needle attachment window | 2.2 | 0.5–8 step 0.1 s | Live |  | 5873 |
| `halo.needleBlast` | Supercombine damage | 30 | 5–150 step 1 HP | Live |  | 5873 |
| `halo.needleTurn` | Needler tracking rate | 2.6 | 0–8 step 0.1 rad/s | Live |  | 6088 |
| `halo.shotSpeed` | Player shot speed scale | 1 | 0.25–3 step 0.1 × | Live |  | 5963, 6812 |
| **haloVisual** | *Combat display and effects* | | | | | |
| `halo.particles` | Particle amount | 1 | 0–3 step 0.1 × | Live |  | 6153 |
| `halo.particleCap` | Local particle limit | 450 | 50–900 step 25 particles | Live |  | 6153 |
| `halo.enemyBars` | Always show enemy health bars | off | bool | Live |  | 6187 |
| `halo.radar` | Visible motion-tracker sweep | on | bool | Live |  | 6230 |

#### Tab `boss` (The House)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **bossMain** | *Boss fight* | | | | | |
| `boss.startPhase` | Starting phase | `1` | select: `1` 1 · Armored / twin cannons; `2` 2 · Breached / spiral + marks; `3` 3 · Meltdown / pulse + ram | Next test |  | 6628, 6637, 6722, 6996 |
| `boss.hp` | Base health | 850 | 3–50000 step 10 HP | New boss / apply |  | 6597 |
| `boss.hold` | Hold current phase and prevent defeat | off | bool | Live |  | 1311, 6715 |
| `boss.attacks` | Enable boss shots and marked strikes | on | bool | New attack | Ram movement has a separate switch below. | 2859, 3022 |
| `boss.frequency` | Shot frequency multiplier | 1 | 0.1–8 step 0.1 × | Next attack |  | 2996 |
| `boss.bulletSpeed` | Boss shot speed multiplier | 1 | 0.1–4 step 0.1 × | New shot |  | 2859 |
| `boss.move` | Normal movement multiplier | 1 | 0–4 step 0.1 × | Live |  | 3056 |
| `boss.adds` | Enable reinforcements | on | bool | Next group |  | 3060 |
| **bossAdvanced** | *Attack timing* | | | | | |
| `boss.phaseBreak` | Pause between phases | 1.8 | 0–10 step 0.1 s | Next phase |  | 1292 |
| `boss.volley` | Cannon volley interval | 1.55 | 0.15–20 step 0.05 s | Next volley |  | 2977 |
| `boss.volleyTell` | Cannon warning time | 0.52 | 0.1–5 step 0.02 s | Next volley |  | 3010 |
| `boss.spiral` | Spiral shot interval | 0.24 | 0.08–5 step 0.02 s | Next shot |  | 3020 |
| `boss.spiralTurn` | Spiral rotation speed | 0.86 | 0.05–4 step 0.01 rad/s | Live |  | 3017 |
| `boss.mortar` | Marked strike interval | 4.1 | 0.5–30 step 0.1 s | Next strike |  | 3030 |
| `boss.mortarTell` | Marked strike warning time | 1.5 | 0.2–10 step 0.1 s | Next strike |  | 3028 |
| `boss.mortarRadius` | Marked strike radius | 36 | 8–100 step 1 units | Next strike |  | 3028 |
| `boss.pulse` | Pulse interval | 3.6 | 0.5–30 step 0.1 s | Next pulse |  | 2987 |
| `boss.pulseTell` | Pulse warning time | 1.05 | 0.1–5 step 0.05 s | Next pulse |  | 3048 |
| `boss.ram` | Enable ram attack | on | bool | Live |  | 3049 |
| `boss.ramSpeed` | Ram speed | 510 | 30–1200 step 10 units/s | Live |  | 3039 |
| `boss.ramTell` | Ram warning time | 1.15 | 0.1–5 step 0.05 s | Next ram |  | 3050 |
| `boss.ramGap` | Ram interval | 5.8 | 0.5–30 step 0.1 s | Next ram |  | 3050 |
| `boss.ramRest` | Recovery after ram | 1.2 | 0.1–10 step 0.1 s | Next ram |  | 3042 |
| `boss.addDuration` | Reinforcement duration | 90 | 0–600 step 1 s | Live |  | 3060 |
| `boss.addRate` | Reinforcement frequency | 1 | 0.1–8 step 0.1 × | Next group |  | 2996 |
| `boss.addCount` | Reinforcement group size multiplier | 1 | 0.25–4 step 0.25 × | Next group |  | 3061 |

#### Tab `effects` (Effects)

| Key | Label | Default | Range / type | When | Help | Used at |
|---|---|---|---|---|---|---|
| **effectsMain** | *Effects* | | | | | |
| `fx.particles` | Explosion spark count multiplier | 1 | 0–3 step 0.1 × | New effect | Shape fragments and ship trails remain. | 515, 1058, 6153 |
| `fx.life` | Neon particle life multiplier | 1 | 0.1–3 step 0.1 × | New effect |  | 507 |
| `fx.cap` | Neon particle limit | 1900 | 100–5000 step 100 particles | Live |  | 503, 6602 |
| `fx.grid` | Grid movement strength | 1 | 0–3 step 0.1 × | Live |  | 510 |
| `fx.glow` | Neon glow strength | 1 | 0–2 step 0.1 × | Live |  | 913, 914 |
| `fx.shake` | Screen shake strength | 1 | 0–2 step 0.1 × | Live |  | 3487 |
| `fx.flash` | Screen flash strength | 1 | 0–1 step 0.1 × | Live |  | 3500 |

### A.4 Per-weapon fields (`weapon.<id>.*`, tab `weapons`, one group per weapon, note "Edit this weapon. Use Equip to test it now.")

Shared field specs: `interval` "Time between shots" .02–3 step .001 s, New shot, help "Lower values increase fire frequency. The player fire multiplier also applies." · `baseDamage` "Base damage" 0–200 step .01 HP, New shot, help "Per projectile, pellet, ray or flame hit, before multipliers and Specialist upgrades. Themed replacement weapons use their own damage rules." · `damage` "Damage multiplier" 1, 0–20 step .1 ×, New shot · `seconds` "Time per pickup" 7, .1–600 step .5 s, Next equip (not for blaster) · `speed` "Shot speed" 40–1800 step 10 units/s, New shot, and `life` "Shot flight time" 1.7, .1–8 step .1 s, New shot (not for flame, minigun). Readers: interval 1348, 6816; baseDamage 1341; damage 1346, 6802, 6816; seconds 394; speed 1409; life 1410.

| Weapon id | Name | interval | baseDamage | damage × | seconds | speed | life | Extra fields |
|---|---|---|---|---|---|---|---|---|
| `minigun` | MINIGUN | 0.042 | 1.12 | 1 | 7 | — | — | `weapon.minigun.range` "Ray length (0 = full arena)" 0 (0–3000 step 10 units, New shot; help: Full arena follows the world boundaries in either camera view. Dungeon walls still stop shots.; read 1356) |
| `flame` | FLAME THROWER | 0.075 | 0.62 | 1 | 7 | — | — | `weapon.flame.bossDamage` "Base damage to the House" 0.95 (0–200 step 0.01 HP, New hit; help: Per flame hit before multipliers. The House takes direct damage only, without a burn.; read 1396,6805)<br>`weapon.flame.burnDamage` "Base burn damage" 2.4 (0–200 step 0.1 HP/s, New hit; help: Before player, weapon and burn damage multipliers. Burn ticks every 0.2 seconds.; read 1390,6806)<br>`weapon.flame.range` "Flame range" 172 (20–500 step 5 units, New shot; read 1384,1995)<br>`weapon.flame.angle` "Half cone angle" 0.34 (0.05–1.4 step 0.01 rad, New shot; read 1384,1995)<br>`weapon.flame.burn` "Burn duration" 1.65 (0–15 step 0.05 s, New hit; read 1390)<br>`weapon.flame.burnPower` "Burn damage multiplier" 1 (0–10 step 0.1 ×, New hit; read 1390,6806) |
| `blaster` | BLASTER | 0.105 | 1 | 1 | — | 680 | 1.7 |  |
| `spread` | SPREAD SHOT | 0.18 | 1 | 1 | 7 | 680 | 1.7 | `weapon.spread.pellets` "Shots per burst" 5 (1–15 step 1 shots, New shot; read 1413)<br>`weapon.spread.angle` "Half spread angle" 0.26 (0–1.5 step 0.01 rad, New shot; read 1413) |
| `rocket` | ROCKETS | 0.24 | 5.5 | 1 | 7 | 410 | 1.7 | `weapon.rocket.blast` "Explosion damage radius" 61 (5–240 step 1 units, Impact; read 2960) |
| `laser` | LASER | 0.073 | 1.6 | 1 | 7 | 880 | 1.7 | `weapon.laser.pierce` "Shots pass through enemies" on (bool, Impact; read 2020,2962) |
| `rapid` | RAPID FIRE | 0.052 | 1 | 1 | 7 | 680 | 1.7 |  |

### A.5 Per-enemy-type fields (`enemy.<type>.*`, tab `enemies`, 61 groups, note "Spawn this type below, or apply these values to enemies already in the room.")

Shared specs: `hp` "Base health" .1–5000 step .1 HP · `speed` "Base movement speed" 0–600 step 1 units/s · `radius` "Collision radius" 3–60 step 1 units · `value` "Score per kill" 0–100000 step 10 points (all four: "New spawn / apply"; read in devEnemyTune 6594-6595, plus `enemy.geoBlackhole.radius` at 612). Shooter types also get `frequency` "Shot frequency multiplier" 1, .1–8 step .1 ×, Next attack (read 2162, 2918, 2919, 2926, 2929, 4855, 5269, 5588, 5906) and `bulletSpeed` "Shot speed multiplier" 1, .1–4 step .1 ×, New shot (read 2859, 5269, 5547, 5896). Shooter set = every X_SPECS type plus tEngine, tSentry, gunner, tank, jeep, helicopter, gDemon, gLobber, gSorcerer, gWarden. Defaults are ENEMY_SPECS [hp, speed, radius, value].

| Type id | Name (DEV_NAMES) | hp | speed | radius | value | frequency / bulletSpeed fields |
|---|---|---|---|---|---|---|
| `xFuse` | Fuse runner | 4 | 66 | 12 | 350 | yes |
| `xMole` | Powder mole | 7 | 48 | 14 | 500 | yes |
| `xForeman` | The Foreman | 180 | 32 | 38 | 15000 | yes |
| `xWisp` | Lobby wisp | 6 | 75 | 13 | 550 | yes |
| `xBellhop` | Possessed bellhop | 10 | 48 | 16 | 850 | yes |
| `xPorter` | The Night Porter | 150 | 35 | 35 | 15000 | yes |
| `xDauber` | Paint dauber | 4 | 70 | 12 | 350 | yes |
| `xRoller` | Heavy roller | 10 | 47 | 17 | 800 | yes |
| `xDirector` | The Colour Director | 200 | 34 | 38 | 15000 | yes |
| `xDrone` | Scrap drone | 4 | 90 | 12 | 400 | yes |
| `xSaucer` | Salvage saucer | 9 | 54 | 18 | 850 | yes |
| `xCollector` | The Collector | 180 | 36 | 38 | 15000 | yes |
| `xBandit` | Rail bandit | 4 | 68 | 12 | 450 | yes |
| `xGatling` | Gatling carriage | 10 | 30 | 17 | 950 | yes |
| `xEngine` | The Golden Engine | 210 | 0 | 41 | 15000 | yes |
| `hGrunt` | Grunt / morale | 6 | 62 | 10 | 180 | — |
| `hElite` | Elite / shield tactics | 18 | 90 | 13 | 700 | — |
| `hJackal` | Jackal / directional shield | 9 | 65 | 12 | 450 | — |
| `hSniper` | Jackal / beam rifle | 8 | 63 | 11 | 650 | — |
| `hHunter` | Hunter / bonded pair | 90 | 46 | 24 | 2500 | — |
| `hStalker` | Elite / active camouflage | 16 | 110 | 12 | 850 | — |
| `hZealot` | Zealot / Silent Judgment | 210 | 90 | 20 | 15000 | — |
| `rGrunt` | Robotron / Grunt | 1 | 82 | 10 | 100 | — |
| `rHulk` | Robotron / Indestructible Hulk | 1 | 42 | 17 | 0 | — |
| `rSphere` | Robotron / Spheroid | 7 | 29 | 16 | 800 | — |
| `rEnforcer` | Robotron / Enforcer | 2 | 71 | 11 | 250 | — |
| `rBrain` | Robotron / Brain | 10 | 48 | 15 | 1000 | — |
| `rProg` | Robotron / Converted human | 3 | 116 | 10 | 350 | — |
| `rQuark` | Robotron / Quark | 8 | 23 | 15 | 900 | — |
| `rTank` | Robotron / Tank | 5 | 36 | 15 | 500 | — |
| `rElectrode` | Robotron / Electrode | 1 | 0 | 9 | 0 | — |
| `tMite` | Coil mite | 2 | 59 | 11 | 180 | — |
| `tSentry` | Bank-shot sentry | 4 | 24 | 14 | 360 | yes |
| `tThief` | Ball thief | 5 | 72 | 13 | 500 | — |
| `tEngine` | The Tilt Engine | 300 | 0 | 37 | 12000 | yes |
| `gGrunt` | Dungeon grunt | 2 | 61 | 11 | 160 | — |
| `gGhost` | Restless ghost | 1 | 76 | 10 | 130 | — |
| `gDemon` | Ember demon | 3 | 49 | 12 | 320 | yes |
| `gLobber` | Bone lobber | 3 | 42 | 12 | 360 | yes |
| `gSorcerer` | Veiled sorcerer | 4 | 55 | 12 | 450 | yes |
| `gDeath` | Death | 20 | 65 | 13 | 1200 | — |
| `gGenerator` | Monster generator | 24 | 0 | 18 | 1000 | — |
| `gWarden` | The Hollow King | 850 | 55 | 27 | 8500 | yes |
| `geoDiamond` | Cyan diamond | 1 | 85 | 10 | 120 | — |
| `geoWander` | Purple wanderer | 1 | 48 | 10 | 100 | — |
| `geoWeaver` | Green weaver | 1 | 91 | 11 | 180 | — |
| `geoSpinner` | Pink splitter | 2 | 63 | 13 | 240 | — |
| `geoShard` | Pink shard | 1 | 132 | 6 | 65 | — |
| `geoSnake` | Yellow snake | 2 | 108 | 10 | 400 | — |
| `geoRepulsor` | Red repulsor | 3 | 58 | 13 | 400 | — |
| `geoBlackhole` | Black hole | 10 | 0 | 16 | 1000 | — |
| `grunt` | Grunt | 1 | 67 | 11 | 100 | — |
| `runner` | Runner | 1 | 114 | 9 | 150 | — |
| `gunner` | Gunner | 3 | 53 | 12 | 300 | yes |
| `tank` | Tank | 9 | 37 | 18 | 700 | yes |
| `mine` | Mine | 2 | 37 | 10 | 200 | — |
| `jeep` | Jeep | 7 | 92 | 18 | 700 | yes |
| `helicopter` | Helicopter | 8 | 104 | 18 | 850 | yes |
| `zombie` | Zombie | 2 | 44 | 11 | 170 | — |
| `zrunner` | Zombie hunter | 2 | 96 | 10 | 240 | — |
| `zbrute` | Zombie brute | 6 | 34 | 14 | 500 | — |

### A.6 Per-room fields (`room.<id>.*`, tab `rooms`, 37 groups; group title = room name, note = room challenge text)

Shared specs (only rooms with an ENCOUNTERS entry get the first eight): `seconds` "Arrival duration" 1–600 step 1 s, Restart room · `low` "Early target count" 1–150 enemies, Next group · `high` "Late target count" 1–150 enemies, Next group · `cap` "Maximum active enemies" 1–200 enemies, Next spawn · `burst` "Base group size" 1–30 enemies, Next group · `interval` "Base group interval" .1–15 step .05 s, Next group, help "Adaptive pacing and group warning time also affect arrivals." · `mix` "Enemy mix" select `room` "Original mix" + DEV_NAMES, Next spawn, help "Geometry types require the Geometry room." · `doors` "Arrival doors" select `original` Original pattern; `all` All doors; `ns` North + south; `ew` East + west; `north`/`east`/`south`/`west` X only, Next group. Rooms with `r.gun`: `gun` "First weapon supply" select devGunChoices, Restart room. Encounter rooms and the House: `supply` "Time between weapon supplies" .5–120 step .5 s, Next supply (default 10 for house, else 11.5). Rooms with `r.hazard`: `hazard` "Time between floor attacks" .5–60 step .1 s, Next attack (5.2 for heat, 6.8 otherwise). vault/goldroom/coinreturn: `bonus` "Prize room timer" 1–300 step 1 s, Restart room (18 vault, else 12). Readers: seconds/low/high/cap/burst/interval 6587-6588 (devProfile); gun/doors 2533 (gun also read literally: `room.house.gun` 1137, `room.tilt.gun` 5183, `room.robotron.gun` 5491, 5644); mix 2543; hazard 2685; supply 3124 (+3147 house); bonus 1107 (vault), 2638 (goldroom, coinreturn).

| Room id | Title | seconds | low | high | cap | burst | interval | mix / doors | gun | supply | hazard | bonus |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `powder` | POWDER KEG | — | — | — | — | — | — | — | `rapid` | — | — | — |
| `haunted` | HAUNTED HOTEL | — | — | — | — | — | — | — | `spread` | — | — | — |
| `paint` | PAINT THE TOWN | — | — | — | — | — | — | — | `spread` | — | — | — |
| `drift` | STAR DRIFT | — | — | — | — | — | — | — | `laser` | — | — | — |
| `train` | HIGH NOON | — | — | — | — | — | — | — | `spread` | — | — | — |
| `robotron` | ROBOTRON / LAST HUMAN | — | — | — | — | — | — | — | `rapid` | — | — | — |
| `tilt` | TILT / THE MILLION-DOLLAR MACHINE | — | — | — | — | — | — | — | `rapid` | — | — | — |
| `money` | THE MONEY PIT | 45 | 16 | 30 | 58 | 4 | 0.8 | yes | `minigun` | 11.5 | — | — |
| `motor` | MOTOR POOL | 60 | 22 | 38 | 68 | 4 | 0.82 | yes | `rapid` | 11.5 | — | — |
| `dead` | DEAD AIR | 60 | 32 | 52 | 92 | 6 | 0.76 | yes | `flame` | 11.5 | — | — |
| `rotor` | ROTOR DOME | 75 | 24 | 42 | 74 | 4 | 0.84 | yes | `minigun` | 11.5 | 6.8 | — |
| `cross` | CROSSFIRE | 75 | 24 | 42 | 74 | 4 | 0.85 | yes | `laser` | 11.5 | — | — |
| `furnace` | THE FURNACE | 80 | 32 | 54 | 94 | 6 | 0.78 | yes | `flame` | 11.5 | 5.2 | — |
| `gauntlet` | THE GAUNTLET | — | — | — | — | — | — | — | `spread` | — | — | — |
| `geometry` | WARS OF GEOMETRY | 75 | 14 | 36 | 88 | 4 | 0.91 | yes | `spread` | 11.5 | — | — |
| `last` | LAST STAND | 90 | 34 | 58 | 100 | 6 | 0.76 | yes | `rocket` | 11.5 | 6.8 | — |
| `vault` | THE VAULT | — | — | — | — | — | — | — | — | — | — | 18 |
| `house` | THE HOUSE | — | — | — | — | — | — | — | `rocket` | 10 | — | — |
| `halo` | HALO / RINGFALL | — | — | — | — | — | — | — | `rapid` | — | — | — |
| `fusebox` | THE FUSE BOX | — | — | — | — | — | — | — | — | — | — | — |
| `lostfound` | LOST AND FOUND | — | — | — | — | — | — | — | — | — | — | — |
| `backlot` | THE BACKLOT | — | — | — | — | — | — | — | — | — | — | — |
| `observatory` | THE OBSERVATORY | — | — | — | — | — | — | — | — | — | — | — |
| `mailcar` | THE PRIVATE MAIL CAR | — | — | — | — | — | — | — | — | — | — | — |
| `sanctuary` | THE HUMAN SANCTUARY | — | — | — | — | — | — | — | — | — | — | — |
| `coinreturn` | THE COIN RETURN | — | — | — | — | — | — | — | — | — | — | 12 |
| `relicvault` | THE RELIC VAULT | — | — | — | — | — | — | — | — | — | — | — |
| `fanclub` | THE FAN CLUB | 45 | 16 | 28 | 54 | 4 | 0.85 | yes | `spread` | 11.5 | — | — |
| `garage` | SPARE PARTS | 50 | 18 | 32 | 60 | 4 | 0.85 | yes | `rapid` | 11.5 | — | — |
| `coldstore` | COLD STORAGE | 50 | 24 | 42 | 78 | 5 | 0.84 | yes | `flame` | 11.5 | — | — |
| `hangar` | HANGAR NINE | 60 | 20 | 36 | 64 | 4 | 0.86 | yes | `minigun` | 11.5 | — | — |
| `offcamera` | OFF CAMERA | 60 | 18 | 34 | 60 | 4 | 0.9 | yes | `laser` | 11.5 | — | — |
| `coldfeed` | COLD FEED | 65 | 26 | 44 | 80 | 5 | 0.78 | yes | `flame` | 11.5 | — | — |
| `sponsors` | SPONSOR SUITE | 75 | 28 | 48 | 86 | 5 | 0.78 | yes | `rocket` | 11.5 | — | — |
| `goldroom` | THE GOLD ROOM | — | — | — | — | — | — | — | — | — | — | 12 |
| `winners` | WINNER'S LOUNGE | — | — | — | — | — | — | — | — | — | — | — |
| `reclaimer` | THE RECLAIMER CACHE | — | — | — | — | — | — | — | — | — | — | — |

### A.7 Gauntlet hero weapons (`gnt.<hero>.*`, tab `gauntlet`, [adv], note "These are permanent dungeon weapons. Special gun pickups keep their original rules.")

Specs: `interval` "Time between shots" .04–2 step .01 s · `damage` "Damage per shot" .1–30 step .1 HP · `shotSpeed` "Shot speed" 100–1500 step 10 units/s; all "Next shot". Read at 4816-4819, 6818.

| Hero | Group title | interval | damage | shotSpeed |
|---|---|---|---|---|
| `warrior` | WARRIOR / THROWN AXES | 0.27 | 3.1 | 445 |
| `valkyrie` | VALKYRIE / PIERCING SPEARS | 0.22 | 1.9 | 650 |
| `wizard` | WIZARD / ARCANE BOLTS | 0.23 | 1.9 | 430 |
| `elf` | ELF / TWIN ARROWS | 0.16 | 1 | 740 |

### A.8 Ringfall armory (`halo.weapon.<id>.*`, tab `halo`, [adv], note "Changes apply to the next shot or reload.")

Specs: `damage` "Shot damage" .1–200 step .1 HP, Next shot · `rate` "Fire interval" .04–4 step .01 s, Next shot · `reload` "Reload time" .1–10 step .05 s, Next reload · `speed` "Projectile speed" 100–3000 step 25 units/s, Next shot (only when the gun has a speed). Read at 5956.

| Gun | Group title | damage | rate | reload | speed |
|---|---|---|---|---|---|
| `assault` | Armory / MA5 ASSAULT RIFLE | 1.7 | 0.092 | 1.65 | 930 |
| `battle` | Armory / BR55 BATTLE RIFLE | 2.6 | 0.42 | 2 | 1150 |
| `magnum` | Armory / M6D MAGNUM | 6 | 0.34 | 1.35 | 1080 |
| `plasmaPistol` | Armory / PLASMA PISTOL | 1.8 | 0.15 | 2.3 | 510 |
| `plasmaRifle` | Armory / PLASMA RIFLE | 1.4 | 0.11 | 2.2 | 620 |
| `needler` | Armory / NEEDLER | 1 | 0.11 | 1.8 | 420 |
| `shotgun` | Armory / M90 SHOTGUN | 2.5 | 0.82 | 2.1 | 920 |
| `sniper` | Armory / SRS99 SNIPER RIFLE | 18 | 0.95 | 2.5 | 2400 |
| `rocket` | Armory / M41 SPNKR | 34 | 0.9 | 2.7 | 460 |
| `sword` | Armory / ENERGY SWORD | 26 | 0.68 | 2.4 | — |

## Verifier additions

Added by an independent check against `legacy/js/game.js` (static reading plus a headless-Chromium dump of `DEV_SCHEMA`/`DEV_GROUPS` and runtime probes through the `/*TEST_HOOK*/` splice). Everything below was read from the code; runtime-verified items say so.

### V.1 Panel DOM model and sync (`devFieldHTML` 6747-6751, `devSyncUI` 6770-6783)

- Field row: `<div class="dev-field [dev-check]" data-field="<key>">` containing `<label for="dev-<key with dots replaced by dashes>">LABEL<small>WHEN</small></label>`, the input, then `<span class="dev-help">HELP</span>` when help is set. Inputs carry `data-dev="<key>"`: checkbox (`checked`), `<select>` (options via `devOptions`, selected = `String(value)`), or number `<input type="number" inputmode="decimal" min max step="any">` followed by a unit `<span>`. Group: `<details class="dev-group" id="dev-group-<id>" [open unless advanced]><summary>TITLE</summary><div class="dev-group-body"><p>NOTE</p><div class="dev-fields">…</div><button class="dev-reset" data-reset="<id>">RESET THIS SECTION</button>`.
- `devSyncUI` (called on open and after every field change, action, reset, preset or import operation; a no-op before `devSetup`) rewrites every one of the 871 inputs from `dev.values`, toggles `.dev-changed` (value `!==` default; CSS marks it with a `#e8b969` left border) on each row, then sets: header state line, `N changed settings`, the footer START label (`PLAY ALL 37 MAPS` when `test.mode==='all'`), the tour status, the network note (shown when not solo).
- Disable rules: every `[data-action]`, `[data-start]`, `[data-gauntlet]`, `[data-gnt-start]` inside the overlay plus `#devStart`, `#devResume`, `#devInspect`, `#devExit` are disabled when not solo; `#devResume`, `#devInspect`, `#devExit` also when no test is active; `#devResume`, `#devInspect` also when `returnMode==='end'`. All `[data-dev]` inputs are disabled when not solo. `#devEnable` is disabled when not solo, when a test is active, or when `returnMode` is `title`/`end`. Not covered (bug 10): `[data-tilt-start]`, `[data-rob-wave]`, `[data-h-stage]`, `[data-preset]`, `[data-reset]`, the preset, import and export buttons.
- The saved-preset `<select>` is rebuilt on every sync with `Choose a saved preset` selected (only `devSavePreset` re-selects the new name), so any sync resets the user's pick.
- Status line: `devSyncUI` re-shows `dev.lastStatus` or `'Choose a room. Select Start test.'`; it then runs `devFilter`, `devReadouts`, `menuDevSync`.
- The storage note is written only by the 250 ms interval while the panel is open (blank for up to 250 ms after the first open).

### V.2 Search and tabs (`devFilter` 6756-6769, `devSelectTab` 6755)

- Search matches the lower-cased, trimmed query as a substring of `label + key + help + group title + tab label`.
- With a query: every tab panel is shown, `.dev-custom` blocks (pickers, action boxes, shortcuts, themed tool rows, readout) are hidden, groups with no match are hidden, groups with matches are forced open, entity groups show for every entity (not just the picked one), non-matching rows are hidden, and the note reads `N matching settings. Clear the search to show actions.` (N counts all tabs).
- Without a query: only the current tab's panel shows; entity groups show only for the picked weapon (Weapons), enemy (Enemies) or room (Rooms, and any other entity group); all rows are visible.
- `devSelectTab(tab)`: unknown ids fall back to `quick`; sets `aria-selected` and a roving `tabIndex` (0 on the selected tab, -1 elsewhere), re-filters, scrolls `#devBody` to the top, calls `menuDevSync`. Tab buttons: `id="dev-tab-<id>"`, `role="tab"`, `aria-controls="dev-panel-<id>"`, content `<span>01</span>Label`; panels: `id="dev-panel-<id>"`, `role="tabpanel"`.
- Pickers (`#devWeaponSelect`, `#devEnemySelect`, `#devRoomSelect`) set `dev.weapon/enemy/room` and re-filter; they are not persisted and start at spread, geoDiamond, geometry. `devEnterRoom` also moves `dev.room`, but the `<select>` is not updated (it shows the old choice until changed).

### V.3 Per-tab layout order (built in `devSetup`, then themed setups prepend)

- Quick: Play all maps box (`PLAY ALL 37 MAPS` button, `#devTourStatus`), shortcut grid (final order in section 4), groups `start, tour, helpers, loadoutAdvanced`, then the Current test action box.
- Weapons: picker, groups. Enemies: picker, groups, Manual spawn box. Rooms: room-editor button `Open room editor` (prepended by 9345), picker, groups. Player: groups, Pickups + vehicles box. Gauntlet: groups, Dungeon controls box. TILT, Robotron, Halo: themed tool row (prepended), groups. The House: groups, action row. Effects: group, action row, `#devReadout`. Presets: presets box only.

### V.4 Menu integration (`menuBuildDeveloper` 8674-8682, `menuDevSync` 8683-8688)

- The shortcut grid gets class `menu-dev-presets` and three titled sections (`ROOMS`, `BOSSES + LATE WAVES`, `BONUS ROOM`, see section 4).
- A `TOOL SECTION` `<select id="menuDevSection">` (one option per tab) is prepended to `.dev-main`; changing it clears the search and selects that tab. Each tab button gets `aria-label` = its label. CSS (7960) hides the sidebar and shows this select on narrow screens.
- `menuDevSync` **hides** (not only disables) footer buttons: `#devEnable` when a test is active or `returnMode` is `title`/`end`; `#devResume` and `#devInspect` when no test is active or `returnMode==='end'`; `#devExit` when no test is active. It also keeps the select on `dev.tab`.

### V.5 Diagnostics placement (inline style 6916-6933)

- Inspect bar: `top: var(--dev-toolbar-top)` (JS: 8 px below the HUD bonus list, 58 px if hidden), left 12 px, width `min(310px, 100% - 86px)`, buttons min-height 44 px, `#devTourProgress` full width.
- Panel: 320 px wide, `top = bar bottom + 8 px`; right-hand positions anchor 12 px from the right; bottom positions use `bottom: max(116px, safe area)` unless the HUD bonus list is open, in which case they move back under the bar; `max-height: min(48%, 100% - bar bottom - 24px)`, scrolls internally (`overscroll-behavior: contain`, `touch-action: pan-y`), focusable (`tabIndex 0`). In short landscape (min-width 600 px, max-height 450 px) with the bonus list open, the bar moves to the right side (top 58 px, 66 px from the right edge, width `min(310px, 100% - 340px)`) and the panel to the right edge.
- Section rows are a two-column `<dl>` grid (label left `#b9cbdc`, value right-aligned); sections after the first get a top rule.

### V.6 Further findings (verified)

19. **`test.skipIntro` does not skip themed-room briefings.** Its label is "Skip room and boss introductions", but it only clears the announce banner, shortens prize-room lead-ins and skips the House intro. `enterCircuitRoom` still calls `arcadeShowRules`, so every room in `THEMED_ROOMS` (375: Geometry, Gauntlet, TILT, Robotron, Ringfall and the five X rooms) and their secret rooms open with the 4.5 s rules briefing when a rule exists (verified: `devStart('tilt')` leaves `state.roomBriefing` set). During it input is blocked and the diagnostics bar is hidden.
20. **"Jump keeps your loadout" is false for the House.** `jump`, `roomJump`, and tour entries with `tour.refill` off reach the House through base `startBoss`, which resets the weapon to spread, sets `shield=max(shield,5)`, `invuln=5` and clamps wipes. Only `devStart`/`restart` follow with `devLoadout` (verified: a rocket became spread with a 5 s shield). The same reset happens in normal play, so a rebuild should decide whether a Dev jump should keep the loadout.
21. **The saved-preset selection is lost on any sync** (V.1). This is harmless because LOAD and DELETE read the select right away, but the rebuild should keep the selection.
22. **Start-up preset loading takes the first 20 entries and only then drops names longer than 40 characters**, so a bad entry lowers the count instead of letting a later entry in.
23. **`devResume` and `devAdvance` do not check `devSessionAllowed`**. Online sessions cannot have `dev.active` today, so this is latent only.
24. **The Rooms picker drifts**: `devEnterRoom` sets `dev.room`, which changes which room group is shown, but the `#devRoomSelect` value is not updated (V.2).

### V.7 Spot checks performed (all matched the spec unless noted)

1. 871 fields, 160 groups, 13 tabs; per-tab counts; 736 number, 59 check, 76 select (static count and Chromium dump).
2. All 311 non-entity fields in A.3: label, default, min, max, step, unit, `when`, help (dump comparison, 0 mismatches apart from the summarized option lists fixed above).
3. All 61 `ENEMY_SPECS` rows, names and shooter flags (A.5).
4. All 37 room groups: profile numbers, gun, supply, hazard, bonus (A.6; `ENCOUNTERS` 1423-1439, `SHIPPED_ROOM_BLUEPRINTS` is empty).
5. Weapons (A.4), Gauntlet heroes (A.7), Ringfall armory (A.8) against `WEAPONS`, `G_HEROES`, `H_GUNS`.
6. `DEV_TOUR_ROUTE` (37 ids) and the final shortcut order and menu regrouping (dump).
7. `bonusValue` per-stack amounts (382-388: .2, .06, .05, 7×.125, 17.5/55; `BOOSTS` tiers[0] .2, .1, 5) and `weaponDurationValue` (393-395).
8. `dv()` count: 513 calls, 286 literal keys, all present in the schema; **474** outside the dev range (spec said 473, fixed).
9. Literal fallbacks versus defaults: only `inspect.damageNumbers` differs; the constant-backed ones (`PERK_PULL_*` 345, `HOUSE_PHASE_BREAK` 370, `BOSS_REINFORCEMENT_SECONDS` 1440, `p.speed` 205) match.
10. Built-in preset overrides (6792-6796) and status names.
11. `boss.hold` boundary (1309-1311) and `devSetBossPhase` timers (6619-6621).
12. Wrapper chains: update refine 7648 → arcade 7137 → dev 6986 → co-op 4547 → base 3089; `devStart` menu 8814 → refine 7646 → arcade 7325 → base; `startBoss` called from `enterCircuitRoom` 2617.
13. Grunt speed exactly 67 in tests (bug 2) and wipe loss after a field edit in Geometry (bug 1), both at runtime.
14. Zealot health 210 with defaults; Gauntlet test start switches to `classChoice` (runtime).
15. 36 of 61 enemy types have no `frequency`/`bulletSpeed` fields, including every Ringfall and Robotron type (bug 4).
16. `tDevSchema` spans 5406-5408 (spec said 5409, fixed); `dev.css` third breakpoint is height-based (fixed).
17. Damage-number offset is `max(12, r)+14`, with trailing zeros trimmed (fixed).
