# Experimental theme rooms (`experimental`)

Source: `legacy/js/game.js` lines 1675-2403 (read-only). All line numbers refer to that file.
Time is in seconds of simulation time. One step is `STEP = 1/60` s (line 15). Distances are world units in the 960x560 arena. `BOUNDS = {l:12, r:948, t:22, b:538}` (line 15). "Solo" means `coop.running === false`.

## 1. Purpose

- Five themed rooms, called "experiments" in code (`kind:'experiment'`): **Powder Keg** (`powder`), **Haunted Hotel** (`haunted`), **Paint the Town** (`paint`), **Star Drift** (`drift`) and **High Noon** (`train`). Each has its own objective, room action (T key or gamepad Y), two regular enemy types and a three-phase boss. Beating the boss clears the room.
- They share one engine: one plain-data world object `state.experiment`, ray-cast bullets, box collision, a wave spawner, supplies, boss phases, finish and return snapshots, drawing, co-op snapshot validation, menu guides and secret-room rules.
- Paint the Town also swaps the whole weapon set for seven Splatoon-style ink weapons, adds a painted floor grid, and draws everything in a smooth cel-shaded style instead of pixel art.
- **Reachability today:** these rooms are not on the circuit route (`CIRCUIT_ROUTE`, 7448, has only the 9 normal rooms). Players reach them only through Featured Maps → room guide → START PRACTICE (`menuStartPractice` → `devStart(id)`, 8330), or through Dev Mode (single test or "play all maps" tour, 6308). Both are solo only (`devSessionAllowed`, 6577). The co-op code paths inside this area exist but cannot be reached in normal play.

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| Section marker and design comment ("World state is plain data for host snapshots") | 1675-1676 | END marker at 2403 |
| `X_IDS` room ids in order | 1677 | order is load-bearing (see 11.4) |
| `X_SPECS` enemy tuples `[hp, speed, radius, value]` | 1678 | spread into `ENEMY_SPECS` (6297) |
| `X_NAMES` enemy display names | 1679 | spread into `DEV_NAMES` (6298) |
| `X_BOSSES`, `X_GHOSTS` | 1680 | |
| `X_ENEMY_THEME` (type → room, 3 per room by insertion order) | 1681 | |
| `X_COLORS` per-room accent colours | 1682 | |
| `xLocal` presentation cache (floor, key, paint canvas, pad latch; later also boxes, inkVersion, paintWorld) | 1683 | |
| Paint: comment + `INK_WEAPONS` table | 1684-1694 | |
| `INK_DROPS`, `INK_INVENTORY_FIELDS` | 1695-1696 | |
| `isPaint()` | 1697 | |
| `inkEnter(q)` / `inkLeave()` inventory swap | 1698-1703 | |
| `inkWeaponName`, `inkHitDamage`, `inkSound`, `inkBurst` | 1704-1710 | |
| `inkFire` (perk-E slot loop + single) | 1711-1715 | |
| `inkSingle` (all seven ink firing models) | 1716-1741 | charger 1721-1727, roller/brush 1728-1732, slosher 1733-1734, dualies 1735-1736, brella 1737-1738, shooter 1739 |
| `inkPlayerTick` (charge, brella guard timer, roller trail) | 1742-1747 | |
| `inkHUD` | 1748-1752 | |
| Ink drawing primitives `inkPath`, `inkEllipse`, `inkRound` | 1753-1755 | |
| `inkDrawWeapon` (7 weapon drawings) | 1756-1765 | verbatim vector data |
| `inkDrawContestant` (shared player/enemy body) | 1766-1777 | verbatim vector data |
| `inkDrawPlayer` | 1778-1788 | |
| `inkDrawEnemy` | 1789-1795 | |
| `inkFloor` (paint floor art) | 1796-1802 | |
| `inkContours` (marching squares) | 1803-1818 | |
| `inkPaintLayer` (cached 2x offscreen paint canvas) | 1819-1830 | |
| `inkDrawArena` (sign, crates, presses, murals) | 1831-1840 | |
| `inkDrawPickup` | 1841-1846 | |
| `inkDrawEffects` | 1847-1853 | |
| `inkEnemyAttack` (pink team attacks, simulation) | 1854-1864 | sits among the draw code |
| `inkDrawWorld` | 1865-1874 | |
| Accessors `isX`, `isXEnemy`, `xData`, `xPlayers`, `xBoss` | 1875-1879 | |
| `xInitEnemy`, `xSpawn`, `xNotice` | 1880-1882 | |
| `xInit(returning)` world setup per room | 1883-1920 | powder 1887-1893, haunted 1894-1895, paint 1896-1899, drift 1900-1901, train 1902-1904, return 1906, players 1907-1913, fresh start 1914-1918 |
| `xControls()` | 1921 | |
| Grid helpers `xCellCenter`, `xCellAt`, `xCarAt` | 1922-1924 | |
| `xBoxes()` walls per room (cached) | 1925-1935 | |
| `xPositionSafe`, `xRescuePlayer`, `xPlayerDeath` | 1936-1946 | |
| `xMotion` (drift inertia, paint speed and dash, tether drag) | 1947-1961 | |
| `xMove` (vault flight, box push-out, drift rocks, dash paint, roof fall) | 1962-1980 | |
| Rays `xRayRect`, `xRaySurface`, `xVisible` | 1981-1990 | |
| `xWeaponFire` (drift recoil, flame vs surfaces), `xRayImpact`, `xHitSurface` | 1991-2008 | |
| `xBullets` (swept bullet integrator for these rooms) | 2009-2030 | B3 at 2029 |
| `xSplash` | 2031-2037 | |
| `xAction` (room action per room) | 2038-2059 | |
| `xDetonate` (bomb chain) | 2060-2075 | |
| `xPaintDisk`, `xPaintLine`, `xPaintShare` | 2076-2083 | |
| `xBreakRock` | 2084-2089 | |
| `xCapture` | 2090-2095 | |
| `xDamageEnemy` (armor rules, boss phases, ghost weakness) | 2096-2108 | |
| `xDefeat` | 2109-2114 | |
| `xAwaken` (boss entry) | 2115-2123 | |
| `xFinish` (clear, summary, return snapshot) | 2124-2132 | |
| `xBossHint` | 2133-2137 | |
| `xEnemyUpdate` (AI) | 2138-2166 | |
| `xEnemyAttack` (non-paint attacks) | 2167-2180 | |
| `xWave` | 2181-2190 | |
| `xStep` (per-step world update) | 2191-2240 | spawn 2197-2200, supplies 2201, powder 2202-2205, haunted 2206-2215, paint 2216-2220, drift 2221-2231, train 2232-2239 |
| `xObjective`, `xPaintShareSafe`, `xActionLabel` | 2241-2243 | |
| Input `xPollPad`, `xSetup` | 2244-2245 | |
| `xFloor` (per-room floor art, cached) | 2246-2279 | powder 2252-2256, haunted 2257-2264, paint 2265-2266, drift 2267-2271, train 2272-2276 |
| `xText` | 2280 | |
| `xDrawPowder` | 2281-2290 | |
| `xDrawHaunted` | 2291-2296 | |
| `xDrawDrift` | 2297-2304 | |
| `xDrawTrain` | 2305-2319 | |
| `xDrawActor` (enemy and boss sprites, non-paint) | 2320-2348 | |
| `xDrawPlayer` | 2349-2362 | |
| `xDrawWorld` (layer order) | 2363-2373 | |
| `xSnapshotValid` (co-op host snapshot check) | 2374-2387 | |
| `X_MENU_THEMES` (featured-map guide data) | 2388-2394 | verbatim guide text |
| `X_SECRET_RULES` | 2396-2402 | |

Related lines outside the range that are specific to these rooms (owned by other areas; cite, do not duplicate): `THEMED_ROOMS` 375, `ARCADE_RULES` rule cards 1505-1509, context prompts 1560-1566, `ROOMS` entries 2421-2425, secret rooms 2443-2447, `menuIcon` icons 8260-8264, body-class CSS 1650-1652.

## 3. Mechanics

### 3.1 Lifecycle

**Entry (`enterCircuitRoom`, 2600-2623, not in this range).** Order on every room change:
1. If leaving Paint for another room: `inkLeave()` (2603).
2. If the new room is not one of `X_IDS`: `state.experiment = null` (2603).
3. `themePerkTransition(from, id)` (402-414): themed rooms have starting perks off, so each player's inventory is reset to the blaster (the pre-theme loadout is saved once in `q.themeOriginal`).
4. Lists are emptied (2607), the floor is rebuilt (`makeFloor` toggles `body.<id>-room`, 323), players are placed at the entry door.
5. If the room was already cleared: `xInit(true)` (2608), then phase is set to `'exit'` (2610). Otherwise `xInit()` (2611) and `arcadeShowRules(id)` shows the rule card.

**`xInit(returning=false)` (1883-1920):**
1. `state.experiment = {id, time:0, stage: returning?'clear':'intro', ready: returning?0:2.5, wave:0, spawnT:1, supplyT:5, grid:[], bombs:[], blasts:[], traps:[], paint:[], pads:[], rocks:[], salvage:[], satellites:[], cars:[], bags:[], stats:{chain:0, caches:0, captures:0, trapMask:0, swingBest:0, paintBest:0, murals:0, delivered:0, rockKills:0, brakes:0, bags:0, bonds:0, vaults:0}, nextId:0}`.
2. Room-specific world (sections 3.8-3.12).
3. If returning: `Object.assign(x, roomRecord().xReturn || {})`, then `stage='clear'`, `bombs=[]`, `blasts=[]` (1906). The arrays are shared with the saved record, not copied (bug, 12).
4. For each player (`coop.players` or `[p]`): leave any vehicle; set `xCD:0, xVX:0, xVY:0, xTether:-1, xSwingIds:[], xCargo:0, xLeap:null, xDashT:0, xLandCar:-1`; if not returning, or the current spot is unsafe (`xPositionSafe`), move to the rescue spot (`xRescuePlayer`); in Paint call `inkEnter(q)`; `invuln = max(invuln, 3)`, `shield = max(shield, 3)`.
5. If not returning: `state.phase='combat'`, `phaseT=0`, `encounter=null`, `giftChosen=false`; clear `sponsorGifts`, `boss`, `enemies`, `bullets`, `enemyBullets`; `announce(roomDef().name, roomDef().challenge, '', 2.5, xControls())` (the announce wrapper at 7131 caps it at 2.2 s and drops the sub-caption); spawn the room's gun pickup `roomDef().gun` at (480, 440), or (480, 370) in High Noon, with a 45 s lifetime. Paint also spawns `'rocket'` (SPLAT ROLLER) at (185, 422) and `'laser'` (SPLAT CHARGER) at (775, 422), 45 s each.
6. `xLocal.key = ''` forces a floor rebuild.

**Rule card and the `ready` countdown.** `x.ready` starts at 2.5 on first entry, and while it is > 0 enemies do not act, the room step does not run, Paint weapons and the room action are blocked, and `xDrawWorld` shows the `xControls()` line. In practice the rule card always appears on first entry. `update()` returns early while it is up (3092), and dismissing it (after 4.5 s or on a press) sets `ready = 0` and `stage = 'objective'` (1553). So the 2.5 s countdown never runs, and the controls line is only drawn underneath the card. The room timer (`rec.time`) counts only while `ready <= 0` (2679).

**Stages:** `'intro'` → `'objective'` (first `xStep` after `ready` reaches 0) → `'boss'` (`xAwaken`) → `'clear'` (`xFinish`).

**`xStep(dt)` (2191-2240)** runs from `updateCircuit` (2688) only when `state.phase === 'combat'`. Main update order per step (3089-3162): updatePlayer → updateEnemies (calls `xEnemyUpdate`) → updateBoss → updateBullets (calls `xBullets`) → updateItems → updateEffects → updateExpansion → updateCircuit (`xStep`, then `checkSecret`, `checkDoors`). Inside `xStep`:
1. `x.time += dt`; `x.ready = max(0, ready - dt)`; every player's `xCD` counts down.
2. If `ready > 0`, stop. If `stage === 'intro'`, set `'objective'`.
3. `living = xPlayers()` (co-op: connected, lives > 0, not dying; solo: `[p]` only when lives > 0 and `deadT <= 0`). If nobody is alive, stop. The whole room world (bombs, traps, rocks, salvage, cars, spawns, supplies) freezes during the 0.85 s death animation (see 12).
4. Drop stale tethers: a living player whose `xTether` no longer points at a live enemy held by them gets `xTether = -1`.
5. **Waves:** unless `x.spawnStopped` (Dev "end arrivals"), `dv('spawn.stop')` or `dv('sim.freezeAI')`: `spawnT -= dt`. The cap is 12 living enemies in Haunted and 26 elsewhere, bosses included. When `spawnT <= 0` and there are fewer living enemies than the cap: `xWave()`, then `spawnT` = 8 (Haunted), 9 (boss stage), or 7.5 (otherwise). At the cap, `spawnT` stays at or below 0, so a wave spawns as soon as the count drops.
6. **Supplies** (if `dv('spawn.supplies', true)`): `supplyT -= dt`. At 0: `k = floor(x.time / 10)`; `q = living[k % living.length]`; the spot is `(clamp(q.x+54, 80, 880), clamp(q.y, 100, 460))`, or q's own position if that spot is not `xPositionSafe` with r=12. The type is `'shield'` if `k % 3 === 0`, else in Paint `INK_DROPS[k % 6]`, else `roomDef().gun`. Lifetime 25 s. Then `supplyT = 10`. The first supply is 5 s after `ready` ends, and supplies come every 10 s after that.
7. Room block (sections 3.8-3.12). Each room calls `xAwaken()` every step once its objective is met; `xAwaken` returns early after the first call.

**`xWave()` (2181-2190).** Types per room are `[regular, heavy]`: powder `[xFuse, xMole]`, haunted `[xWisp, xBellhop]`, paint `[xDauber, xRoller]`, drift `[xDrone, xSaucer]`, train `[xBandit, xGatling]`. `x.wave++`. Count: 2 in the boss stage, 3 in Haunted, 4 otherwise. The last enemy of each wave is the heavy type; the rest are regular. The position for index i is `px = 90 + ((wave*197 + i*227) % 770)`, `py = i odd ? 100 : 450`. Overrides:
- Powder: pick among empty grid cells (`grid[i] === 0`) whose centre is more than 130 from every living player, at index `(wave*7 + i*11) % n`. If there are none, skip this enemy.
- Train: `e.xCar = (wave + i) % 6`; position `(car.x, car.y - 28)`.

`xSpawn(type, x, y)` (1881) calls `spawnEnemy(type, 0)` (door 0; it also sets door 0's `timer=.8, warn=.35`, which has no visible effect here), then sets the position and `spawn = .65`. `spawnEnemy` (1061-1075) gives `hp = baseHp * coopHealthScale()`, `speed = spec + rnd(-6, 6)`, `shootT = rnd(1.2, 2.1)`, runs `xInitEnemy` (sets `xAge:0, xPhase:1, xPause:0, xWeak:0, xHeld:-1, xCapture:0, xHitCD:0, xCar:-1, xOpen:0, xWindup:0, xVX:0, xVY:0`), then `devEnemyTune(e)`. In Dev Mode and practice, `devEnemyTune` overwrites hp, speed, r and value from the dev table, which removes the ±6 speed randomisation.

**`xAwaken()` (2115-2123).** Returns if the stage is already `boss` or `clear`. Sets `stage='boss'` and `spawnT=3`. The boss is `X_BOSSES[X_IDS.indexOf(id)]`, placed with `xSpawn(type, 480, train?144:124)`, then `spawn = 1.1` and `shootT = 1.8`. Per room: Drift adds 3 satellites; High Noon pins the boss to car 4 (`xCar=4`); Powder moves it to (480, 232) and clears grid rows 2-4 × columns 6-10 to floor (pillars included; magazine cells are skipped), then `gridVersion++`. Finally `announce(X_NAMES[type], xBossHint(chief), '', 2.2, 'THE FINAL ACT')`. Because `spawn > 0`, the hint is always `'PHASE CHANGE / GET READY'`, and the wrapper drops the sub-caption.

**`xFinish()` (2124-2132)** runs when a boss dies (`xDefeat`), or from Dev "finish room". It returns if there is no world, the stage is `clear`, or the room is already cleared. Steps:
1. Paint only: `stats.paintBest = xPaintShare()` (the share at this moment, not a best) and `stats.murals` = the number of stencils whose own cell and 4 neighbours are all team 1.
2. `roomRecord().xSummary = {...stats, bossDead:true}`; `stage='clear'`; `bombs=[]`; `blasts=[]`.
3. `roomRecord().xReturn = {grid: copy, gridVersion, paint: copy, paintVersion, stats: copy, pads: copies, traps: copies, rocks:[], salvage:[], satellites:[], bags: copies}`.
4. `enemies = []`, `enemyBullets = []`; each living player gets `xTether=-1, xLeap=null, xVX=xVY=0`.
5. `clearWave()` (1088-1097): phase `'intermission'`; clears enemy bullets, bullets (overwritten by B3 when the kill came from `xBullets`), flames, shot lines and hazards; adds the room bonus `tier × 2500` (Powder $5,000, Haunted and Paint $7,500, Drift and High Noon $10,000); `finishRoom()` (cleared flag, then `checkSecret`); announces "ROOM CLEAR / $…"; spawns 4 pickups (tv, cash, gold, cash) near the player; offers sponsor gifts. The arcade wrapper auto-picks a gift after 10 s (7135-7145).
6. Powder, Paint and High Noon move the sponsor gifts clear of walls: x = `220 + index*260` (train) or `329 + index*151`; y = 424 (powder), 364 (train) or 440 (paint).

The live world's drift rocks, salvage and satellites are not cleared: they stay drawn, frozen, because `xStep` stops outside combat.

**Return visit.** `xInit(true)` restores grid, paint, pads, traps, bags and stats from `xReturn`, with empty rocks, salvage and satellites. Cars are re-created at their base x. Phase is `'exit'`: no step runs, cars do not move, and nobody can fire (firing needs combat, boss, intro or bossIntro phase). The exit portal is north (`'END ROOM TEST'`, because the room is not on the route: `circuitNext` returns null for it (7450) and `portalList` falls back to `'finish'`). In the Dev "play all maps" tour the north door is instead `'NEXT TEST: <short>'` and leads to the room's own secret prize room, which follows it in `DEV_TOUR_ROUTE` (6308). An unlocked secret door is west (2572-2580).

### 3.2 Players in these rooms

- `xPlayers()` (1878) is the target list for enemy AI, bullets, objectives and supplies.
- **Rescue spots** (`xRescuePlayer`, 1937-1941): powder `(120 + pid*48, 424)`; train `(220 + pid*30, 364)`; others `(450 + pid*27, 455)`. The call also zeroes `xVX`, `xVY`, `xLeap`, `xDashT`, and sets `xTether = -1`. It is used on entry, on respawn (`updatePlayer` 2860 picks the "safest spot" and then this overrides it), and on continue (1333).
- **Death** (`hitPlayer` base, 1331): clears `p.inkOriginal` and `p.themeOriginal`, so the saved loadout is lost, which matches the guide's "unless you die". It then calls `xPlayerDeath(p)` (1942-1946): in Drift the carried cargo drops as salvage at `(q.x + i*8, q.y)` with velocity `30*(cos(2i), sin(2i))`; `xCargo=0`, `xTether=-1`, `xLeap=null`, velocity 0.
- **Movement** (`stepPlayerMovement` 2879-2882): `speed = dv('player.speed', 205) * (1 + bonus speed)`. `xMotion` gives dx, dy; the Tactical Roll overrides it (perks are off here, so never); `xMove` applies collisions; then `clampPlayerToRoom` clamps to BOUNDS (no radius).
- **`xMotion(v, speed, dt, q)`** (1947-1961), used only in combat phase; otherwise plain `v * speed * dt`:
  - Drift: `xVX = xVX*exp(-.18 dt) + v.mx*510*dt` (same for y). In boss phase 3 add a pull toward the Collector of `75*dt` along the unit vector. Cap the speed at `speed * 1.55`. Displacement is `xV * dt`.
  - Paint: `speed *= 1.35` when the cell underneath is team 1 (teal). While `xDashT > 0`: `xDashT -= dt` and move `540 * dt` along `xDashAim`, ignoring input.
  - Haunted: `speed *= .83` while tethering.
- **`xMove(q, dx, dy, dt, worldEffects = coop.role !== 'client')`** (1962-1980), for players and non-ghost, non-train enemies:
  1. Vault flight (train, combat): `j.tx = car.x + j.ox`, `j.ty = car.y + j.oy` (tracks the moving car); `j.t = min(1, j.t + dt/.38)`; the position lerps from `(j.x, j.y)`. At `t >= 1`, the landing car is `xCarAt(q)`. If its id is ≥ 3 (a mail car), differs from `q.xLandCar`, and `worldEffects` is set: `stats.vaults++`. Then set `xLandCar`, `xLeap = null`. Return (no other collision).
  2. Axis-separated box push-out: move x, then for each box overlapping by `|q-b| < w/2 + r`, set `q[axis] = b[axis] - sign(delta || q-b || 1) * (size/2 + r)`. Then the same for y.
  3. Drift (combat): for each rock with overlap `over = q.r + rock.r - d > 0`: push q out along the normal. If `dot = (qV - rockV)·n < 0`: `qV -= 1.5 * dot * n`. With worldEffects: `rockV += .2 * dot * n`, and if q is not an enemy, `rock.owner = q.pid ?? 0`. Wall "bounce": if within r of a side, `xVX *= -.7` (and the same for y). This is not a real bounce (bug, 12).
  4. Paint: while dashing (with worldEffects), `xPaintDisk(q, 30, team 1)` every step. This branch has no phase check (see V2 in the verifier additions).
  5. Train roof fall (players only, combat): if not on any car and not on the walkway strip (`319 < y < 369` and `100 < x < 860`): `x = clamp(x, 100, 860)`, `y = 344`. With worldEffects also `hurtPlayer(q)` and `xNotice('MISSED THE ROOF / AIM AT A CARRIAGE, THEN VAULT')`. `xLeap = null`.
- **Pickups** (`updateItems` 3071-3072, and its co-op wrapper 4568-4571) are attracted and collected only when `xVisible(item, player)`. Walls, bombs and rocks between them block the pickup.

### 3.3 Walls, rays and line of sight

- `xBoxes()` (1925-1935) returns axis-aligned boxes `{x, y, w, h}` (centre and size). The result is cached in `xLocal` per world object and per key `stage + ':' + (powder ? gridVersion : train ? time : 0)`:
  - powder: every non-zero grid cell, 44×44 at the cell centre (`cell` index kept);
  - haunted: `(320,210,68,38)`, `(640,210,68,38)`, `(280,362,60,36)`, `(680,362,60,36)`;
  - paint: `(320,270,45,80)`, `(640,270,45,80)`;
  - train (not in the clear stage): for every car, except car 4 during the boss stage, `(c.x-68, c.y+13, 28, 35)` and `(c.x+60, c.y-20, 30, 30)`;
  - drift: none.
- `xPositionSafe(px, py, r=10)`: inside BOUNDS with margin r, and not overlapping any box expanded by r.
- `xRayRect(px, py, dx, dy, b, pad)` (1981): slab test against the box expanded by pad. Returns the entry t ≥ 0 (0 if the start is inside), or null.
- `xRaySurface(px, py, dx, dy, limit, pad=0)` (1982-1989): nearest t ≤ limit among the boxes (`kind:'wall'`), Powder live bombs (circle r = 10 + pad, `'bomb'`), and Drift live rocks and satellites (circle r + pad, `'rock'` or `'satellite'`). Returns `{t, target, kind}`; with no hit, `t = limit` and `target = null`.
- `xVisible(a, b)` (1990): true when no surface lies on the segment (limit `d - .01`, pad 0). Bombs and rocks block sight.
- `rayWallDistance` (2796-2801, core) uses `xRaySurface(..., pad 2)` in these rooms, so the minigun hitscan stops at walls, bombs and rocks.

### 3.4 Bullets, splash and surfaces

**`xBullets(dt)`** (2009-2030) replaces `updateBullets` in these rooms (2961). It runs the same function over `bullets` (friendly) and `enemyBullets` (hostile). For each live bullet:
1. `hitIds ??= new Set()`; `px, py` = current position; `len = |v| * dt`; `n` = unit velocity.
2. `surface = xRaySurface(b, n, len, b.r || 2)`; `limit = surface.t`.
3. Targets are living players (hostile bullets) or enemies (friendly). Skip if dead, `deadT > 0`, `spawn > .34`, already in `hitIds`, or (hostile) the player is mid-vault. Collect every ray-circle hit with radius `e.r + (b.r || 2)` and `t <= limit`, then sort by t.
4. For each hit in order, while the bullet is alive: move the bullet to the hit point.
   - Paint: `xPaintLine(prev → hit, team hostile?2:1, r hostile?22:16)`, then `xPaintDisk(hit, hostile?28:48, team)`. **Painting happens before the damage below** (see 12).
   - Hostile: blocked if Paint and the player's `inkGuardT > 0` and the incoming direction (from the player to the bullet's previous point) is within 1 rad of the player's aim. If not blocked: `hitPlayer()` (via `coopWith` in co-op). Paint adds `inkBurst(hit, blocked ? '#b3fff0' : '#f34aab', 6)`. The bullet dies either way.
   - Friendly: `state.hits++`. A rocket calls `xSplash(b, rocketBlast(b), b.damage, owner)` and dies. Otherwise `damageEnemy(e, b.damage, false, 'normal', owner)`, add to `hitIds`, and the bullet dies unless it is a laser with `dv('weapon.laser.pierce', true)`.
5. If still alive: move to the limit point; Paint draws `xPaintLine(prev → b, team, hostile?20:16)`. If it reached a surface: friendly bullets call `xHitSurface(surface, b.damage || 1, owner, n)`; rockets splash there; the bullet dies. Hostile bullets simply stop at walls, bombs and rocks, so bombs act as small shields.
6. `t -= dt`; the bullet dies at `t <= 0` or outside BOUNDS. Rockets do **not** explode on timeout or at the edge here, unlike ordinary rooms (see 12).
7. Returns the filtered list, which the caller assigns: `bullets = advance(bullets, false); enemyBullets = advance(enemyBullets, true);`. **B3:** if a friendly bullet kills the boss during the first call, `clearWave()` sets `bullets = []` inside it, but the assignment then puts the old surviving bullets back. They keep flying through intermission and exit (`updateBullets` runs in those phases, 3109). In Paint they keep painting after `paintBest` was recorded; in Drift they can break the leftover rocks. Kills from traps, bombs, the charger or the roller do not trigger this.

**`xSplash(px, py, r, damage, owner)`** (2031-2037): `explode(px, py, r)` (default colour, plays "boom"); Paint paints a disk of radius r in team 1; every live enemy within `r + e.r` and visible from the centre takes `damageEnemy(e, damage, false, 'normal', owner)`; Powder bombs within r get `fuse = min(fuse, .04)` and `owner`; Drift rocks and satellites within `r + rock.r` get `xHitSurface(damage)`. There is no self-damage. The core `splash()` routes here in these rooms (2957).

**`xHitSurface(hit, damage, owner, dx, dy)`** (2003-2008):
- bomb with `fuse > .25`: `fuse = .02`, `owner = owner` (shooting a fuse sets it off at once; the shooter becomes the owner);
- rock: `v += (dx, dy) * 28`, `owner = owner`, damage number, `hp -= damage`; at `hp <= 0`, `xBreakRock`;
- satellite: damage number, `hp -= damage`; at `hp <= 0`, `dead = true` and `explode(27, '#a9c7e7', quiet)`.

**`xWeaponFire(type, a)`** (1991-1998), called from `fireSinglePlayer` for every non-paint shot in combat:
- Drift recoil: `p.xV -= (cos a, sin a) * (rocket 25 | spread 12 | other 5)`.
- Flame: `reach = dv('weapon.flame.range', 172) * (1 + .25(level-1))`; `spread = dv('weapon.flame.angle', .34) * (1 + .15(level-1))`. Three rays at offsets `-.85·spread, 0, +.85·spread` call `xHitSurface(d, .6, owner, dir)` on the first surface hit. The .6 is flat, not multiplied by damage bonuses.

**`xRayImpact(start, end, damage, owner)`** (1999-2002): the minigun ray (1375) hits the first surface within `|end - start| + .1` (pad 2).

Other core hooks in these rooms: the flame cone needs `xVisible(muzzle, e)` (1389); flame particles die when they cross a surface (2852).

### 3.5 Enemy damage, defeat, boss phases

**`xDamageEnemy(e, damage, noDrop, kind, owner)`** (2096-2108). `damageEnemy` routes every X enemy here (1250).
1. Ignore the hit if the enemy is dead, `spawn > .34`, `damage <= 0`, `xPause > 0`, or the phase is not `'combat'`.
2. Armor multipliers:
   - Foreman: ×.025 unless kind is `'powder'` or `'wipe'` (no caller passes `'wipe'`; dead check, audit B2).
   - Director (in Paint): ×.06 unless the cell under it is team 1.
   - Collector: ×.035 while any satellite is alive.
   - Engine: ×.04 while `xOpen <= 0`, unless `'wipe'`.
3. Boss in phase < 3: `damage = min(damage, max(0, hp - maxHp*(3-phase)/3))`. One hit cannot skip a phase.
4. Damage number `min(max(0, hp - (ghost ? 1 : 0)), damage)`; `hp -= damage`; `hit = .1`.
5. Boss phase change when `hp <= maxHp*(3-phase)/3 + 1e-7`: `xPhase++`, `xPause = 1.2`, `xWindup = 0`, **all enemy bullets removed** (`enemyBullets = []`), and `floatText('PHASE ' + n, e.x, e.y-55, '#ffd89a', 1.3)`. Thresholds are 2/3 and 1/3 of max hp.
6. Ghosts (`xWisp`, `xBellhop`, `xPorter`): `hp = max(1, hp)`, so they never die from damage. If `hp <= max(1, maxHp*.2)` and (not a boss, or the boss is in phase 3): if not already weak and not held, `floatText('TETHER NOW', e.x, e.y-30, '#d6fff2', .9)`; then `xWeak = 7`. Return.
7. Otherwise, if `hp <= 0`: `xDefeat`.

**`xDefeat(e, noDrop, owner, kind)`** (2109-2114): `dead=true`, `hp=0`, `creditPid=owner`, `killedBy=kind`, `creditEnemy(e)` (score `value × chain multiplier`, kill counters, a chain-multiplier sound, a host quip every 11 kills). Burst: Paint `inkBurst(e, '#f24aa5', 20)`, else `spark(e, X_COLORS[room], 15, 140)`. Kind `'wreckage'` adds `stats.rockKills++`. A boss calls `xFinish()` and returns without a drop. Otherwise, unless `noDrop`: 14% `'gold'`, else 8% `'shield'` (6.88% overall), using default pickup lifetime 14 s.

**Boss hint** (`xBossHint`, 2133-2137). It is shown by the boss-hint DOM line (7239-7243) and the context prompt (1561).

### 3.6 Enemy AI (`xEnemyUpdate`, 2138-2166)

`updateEnemies` (2893-2956) first handles `hit`, `spawn`, `ramT` and `walk` timers and flame burn ticks (burn does damage X enemies). It skips AI under `dv('sim.freezeAI')`, then calls `xEnemyUpdate(e, dt)`. X enemies skip the generic separation and contact code. In co-op the host swaps `p` to the enemy's nearest player first (2897, `coopSwitch` 3574).

1. `xAge += dt`; `xPause`, `xHitCD` and `xOpen` count down toward 0.
2. Stop if `spawn > 0`, `ready > 0`, phase ≠ combat, or `xPause > 0`. No move, no attack, no contact damage.
3. A held ghost stops here (`xStep` moves it). A weak ghost counts `xWeak` down; when it reaches 0, `hp = max(hp, maxHp*.5)`. It stops here too: weak ghosts do not move, shoot or touch.
4. `target` = nearest living player (none → stop); `a` = angle to target; `d` = distance; `e.aim = a`.
5. Direction starts as `(cos a, sin a)` at `e.speed`. Bosses use a Lissajous direction (not normalised) instead:
   - Foreman `(cos .6t, .3·sin .8t)`;
   - Porter `(cos .9t, sin .65t)`;
   - Director `(cos .45t, sin .8t)`, and it paints a team-2 disk of radius 55 under itself every step;
   - Collector `(cos .55t, sin .7t)`;
   - Engine: position = car 4 centre, speed 0.

   Here t = `xAge`. Non-bosses `xBellhop, xMole, xRoller, xSaucer, xGatling` strafe when `d < 220`: direction `(-sin a, cos a)` at `speed × .55`.
6. Paint, non-boss: paint a team-2 disk (radius 35 for xRoller, 20 otherwise) at its own position. If its cell is team 2, `speed *= 1.35`. This is always true right after painting (see 12).
7. Powder, non-boss: grid walk. Of the 4 cardinal directions, keep those where `xPositionSafe(e + n*22, e.r)`, and pick the one whose point `e + n*38` is nearest the target. If none, `speed = 0`. This replaces the direction but keeps any strafe slow-down.
8. Apply the movement:
   - train, non-boss: clamp to the enemy's car minus a 22 margin (`xCar`, fallback car index 0); crates are ignored;
   - ghosts: free flight clamped to `x ∈ [65, 895]`, `y ∈ [80, 470]`; walls are ignored;
   - others except the Engine: `xMove(e, ...)`, then clamp `x ∈ [50+r, 910-r]`, `y ∈ [66+r, 494-r]`.
9. Attack timer: `shootT -= dt * dv('enemy.frequency', 1) * dv('enemy.<type>.frequency', 1)`. If `xWindup > 0`, count it down; at 0, call `xEnemyAttack(e, target)`. Else if `shootT <= 0`: `xWindup` = .8 (boss) or .55; `heading = a` (aim locked at windup start); `shootT` = boss `3.4 - .55·phase` (2.85, 2.3, 1.75), xFuse 3.3, others 2.8. `shootT` keeps counting during the windup, so the attack period equals that value.
10. Contact: if `d < e.r + target.r` and the target is not mid-vault, `hitPlayer` on that target. Bosses deal contact damage too.

**`xEnemyAttack(e, target)`** (2167-2180), used for non-paint rooms (Paint goes to `inkEnemyAttack`). Returns if `dv('enemy.fire')` is false or the stage is `clear`.
- Foreman or xFuse: plant a bomb in the cell of the target (Foreman) or of itself (xFuse), if that cell is empty floor, there are fewer than 24 bombs, and no bomb is in the cell: `{fuse:1.7, owner:-1, barrel:false}`. xFuse then returns (it never shoots).
- Porter in phase ≥ 2, with fewer than 14 living enemies: `xSpawn('xWisp', sin(xAge) > 0 ? 780 : 180, 120)`.
- Director branch (paints `phase+1` disks): dead code, because Paint never reaches this function.
- Engine: `xOpen = 1.4` (the boiler opens as it fires).
- Bullet fan: count = boss `3 + 2·phase` (5, 7, 9), `xBellhop/xRoller/xSaucer/xGatling` 3, else 1. Angle `heading + (i - (count-1)/2) * .14`. Speed boss `155 + 12·phase`, else 155. Type `'normal'`, source `e.type`.
- Collector in phase 3: also a ring of 12 bullets at angles `xAge*.2 + i·TAU/12`, speed 110.

`emitBullet` (2859) returns without firing if enemy fire is off or there are more than 190 enemy bullets. It multiplies speed by `dv('enemy.bulletSpeed')` and `dv('enemy.<type>.bulletSpeed')`. Bullets get `t: 7`, `r: 4`.

**`inkEnemyAttack(e)`** (1854-1864), Paint only. Same guard.
- Roller attack (xRoller, or Director in phase 2): 7 rays at `heading + i*.2` (i = -3..3), length 138. Each ray that is fully visible from the enemy paints a team-2 line of radius 26; a blocked ray paints nothing. Then every living player within 155, within .85 rad of `heading` and visible takes `hurtPlayer(q)`. The brella guard does not block this. `inkBurst(e + heading*100, '#ef43a0', 14)`.
- Otherwise: `slosh` = Director in phase 1; count = Director ? (slosh ? 3 : 7) : 2. Angle spacing is .19 (slosh) or .12, speed 185 (slosh) or 215, type `'paint'`. Each created bullet gets `inkKind` = `'slosher'`, `'brella'` (Director phase 3) or `'shooter'`; `r` = 9 (slosh) or 5; `t` = 1.3 (slosh) or 1.8.

### 3.7 The room action (`xAction`, 2038-2059)

Triggers: T keydown (capture listener, `xSetup` 2245), gamepad button 3 (Y) on its rising edge (`xPollPad` 2244, polled each animation frame from `pollPadMenu` 8928), and the touch action button (`arcadeAction` 7168, bound at 7372). During the rule card, a Y press dismisses the card and latches `xLocal.pad` so the same press does not also act (8823-8824).

Guards, in order:
1. Return false if input is blocked (`arcadeInputBlocked`) or `p.rollT > 0`.
2. Return false unless: this is an X room and `id` is the current room, mode is `play`, phase is `combat`, the player is alive with lives > 0, and `ready <= 0`.
3. A co-op client sends `coopAction('experiment-' + id)` instead; the host runs `xAction(id)` as that player (3872).
4. Haunted with an active tether: release it (`e.xHeld = -1`, `p.xTether = -1`) and return true. This skips the cooldown, the click and the HUD refresh.
5. Return false if `p.xCD > 0`.

Per room (success then plays `audio.play('click')` and `updateHUD(true)`, and returns true):

| Room | Action | Conditions / failure text | Effect | Cooldown |
|---|---|---|---|---|
| powder | BOMB | Standing cell exists and is empty floor; fewer than 24 bombs; no live bomb in the cell; fewer than 3 of the player's own live non-barrel bombs. Fails silently. | Push `{id, cell, x, y (cell centre), fuse:2.2, owner:pid, barrel:false}` | .45 |
| haunted | TETHER | Nearest live enemy with `xWeak > 0`, `xHeld < 0`, within 200. None → `xNotice('WEAKEN A SPIRIT WITH YOUR GUN, THEN TETHER')` | `e.xHeld = pid`, `p.xTether = e.id`, `p.xSwingIds = []` | .2 |
| paint | SQUID ROLL | Standing cell must be team 1, else `xNotice('INK THE FLOOR FIRST / SQUID ROLL STARTS IN YOUR TEAL INK')` | `xDashT = .32`, `xDashAim = aim`, `invuln = max(invuln, .35)`, paint disk r48 team 1 at the player. The dash moves 9 units per step for 20 steps at 60 Hz (the step that takes `xDashT` to 0 still moves), so it covers 180 units, not the nominal .32 × 540 = 172.8, unless a crate stops it. | 3.5 |
| drift | BRAKE | always works | `xVX = xVY = 0`; `stats.brakes++`; salvage within 150 gets velocity 240 toward the player; `spark('#b0e5ff', 14, 120)` | 3.5 |
| train | VAULT | See below. None → `xNotice('AIM AT ANOTHER ROOF TO VAULT')` | `xLeap = {x, y, tx, ty, car, ox, oy, t:0}`, `invuln = max(invuln, .42)` | 1.1 |

Vault candidates are every car other than the one under the player (all six if the player stands on the walkway). For each: the target point is `p + aim*210`, clamped inside the car inset by 20; `d` is the distance to it and `diff` the angle to it minus the aim. Keep candidates with `40 < d < 260` and `diff < .8`, and sort by diff, then d. The flight takes .38 s, and the drawn hop height is `sin(t·π) × 32`.

### 3.8 Powder Keg (`powder`)

- **Grid:** 17 columns × 9 rows, cell 48, left 72, top 64 (covers x 72-888, y 64-496). Cell values: 0 floor, 1 pillar (indestructible), 2 brick, 3 powder magazine. Generation (1888-1891): `r odd && c odd` gives 1; otherwise `(c*7 + r*11) % 5 < 3` gives 2, else 0. Then rows 0 and 7 and columns 0, 8 and 16 are cleared to 0, and magazines are placed at (c,r) = (2,2), (14,2), (8,4). The result (B = TNT barrel on floor, M = magazine):

```
r0  ....B.B.B.B.B....
r1  .#b#.#.#.#b#b#.#.
r2  ..M.bb.b.bb.b.Mb.
r3  .#b#b#b#.#.#b#b#.
r4  Bb.bb.b.Mb.b.bb.B
r5  .#.#.#b#.#b#.#.#.
r6  ..bb.b.b..b.bb.b.
r7  .................
r8  .bb.b.bb.b.bb.b..
```
- **Barrels:** 7 at cells (4,0), (6,0), (8,0), (10,0), (12,0), (0,4), (16,4): `{fuse:999, owner:-1, barrel:true}`. A barrel's fuse only counts down once lit (below 20), by a shot (.02) or a splash (.04).
- **Bombs** tick every step (except unlit barrels). Each one at or below 0 calls `xDetonate`. Blast visuals decay (`t -= dt`, 0.42 s).
- **`xDetonate(first)`** (2060-2075). A breadth-first chain from `first`:
  - Each bomb is marked dead and added to `seen`. The chain owner becomes the first owner ≥ 0 found, so a player who lit any bomb in it owns it.
  - The bomb's own cell joins the blast. Then in each of the 4 directions, for reach 1..5: stop at the grid edge; stop at a pillar (the pillar cell is not included); otherwise add the cell and queue any live bombs in it. If the cell is a brick or magazine, set it to 0 and stop. A magazine also adds `stats.caches++`, spawns `'gold'` at the cell (45 s) and floats `'MAGAZINE OPEN'` (`'#ffd99b'`).
  - Then: `gridVersion++`; `stats.chain = max(chain, seen.size)`; push a blast `{cells, t:.42, owner}` (keep the latest 16).
  - Every live enemy whose cell is in the blast takes `damageEnemy(e, 24, false, 'powder', owner < 0 ? 0 : owner)`. Enemy-owned bombs credit player 0 (see 12). Each enemy is hit once per chain.
  - Every living player standing in a blast cell takes `hurtPlayer`. Friendly fire applies, including your own bombs.
  - `explode(first, 35, '#ffbd73')`. If `seen.size >= 3`: `floatText(n + ' BOMB CHAIN', '#fff0b0', 1.3)` and `addScore(n × 750)`. Finally, dead bombs are removed.
- **Enemies:** Fuse runner (xFuse) plants a 1.7 s bomb in its own cell every 3.3 s and never shoots. Powder mole (xMole) fires 1 bullet every 2.8 s and slows to 55% within 220. Both walk the grid.
- **Objective:** open all 3 magazines (`stats.caches === 3`), which summons **The Foreman** (hp 180, speed 32, r 38, $15,000).
- **Foreman:** only bomb blasts do full damage (24 per blast); everything else does 2.5%. In solo it needs 9 blasts (3 per phase, because phase caps absorb overflow). Each attack plants a 1.7 s bomb in the player's cell and fires a 5/7/9-bullet fan. Enemy bombs join player chains.
- **Win:** the Foreman dies.

### 3.9 Haunted Hotel (`haunted`)

- **Traps:** `[{x:180,y:180}, {x:780,y:180}, {x:480,y:420}]`, each `{t:0, used:0}`. `t` is the recharge time left.
- **Walls:** 4 furniture boxes (3.3). Ghosts ignore walls.
- **Weaken:** shooting a ghost down to 20% of max hp (at least 1 hp) makes it weak for 7 s (`xWeak`). A weak ghost freezes in place and is harmless. If not grabbed, it recovers to 50% hp when `xWeak` runs out.
- **Tether:** the T action grabs the nearest weak ghost within 200. Each step (2208-2214), for each held ghost:
  - If the holder is gone, or no longer tethers this ghost: release it and zero `xCapture`.
  - The hold point is `holder + aim*68`. The ghost moves `(hold - e) × min(1, 7·dt)` toward it, and `xWeak = 7` (it stays weak while held).
  - If farther than 210 from the holder: release.
  - **Swing:** if the ghost moved more than `22·dt` this step (faster than 22 u/s), every other live, unheld enemy within `e.r + other.r + 8` with `xHitCD <= 0` gets `xHitCD = .75`, `damageEnemy(other, 4, false, 'swing', pid)`, a `spark('#bdffdf', 8, 120)`, and its id added (once) to the holder's `xSwingIds`. `stats.swingBest = max(swingBest, len(xSwingIds))`.
  - **Capture:** find the first trap with `t <= 0` within 33 of the ghost. While on it, `xCapture += dt`, otherwise 0. At `xCapture > .5`: `xCapture(e, i)`.
- **`xCapture(e, i)`** (2090-2095): needs the ghost alive, held and weak, and the trap ready, and the holder alive. Then: holder's `xTether = -1`; trap `t = 2.5`, `used++`; `stats.trapMask |= 1 << i`; `stats.captures++`; `xDefeat(e, false, pid, 'capture')` (score and a possible drop); `floatText('SPIRIT CAPTURED', trap, '#a8f6d8', 1.2)`; `audio.play('power')`.
- **Movement** is 83% of normal speed while tethering.
- **Enemies:** Lobby wisp (xWisp) chases and fires 1 bullet. Possessed bellhop (xBellhop) strafes within 220 and fires 3. Waves are 3 enemies (2 wisps + 1 bellhop) every 8 s, capped at 12 living.
- **Objective:** 9 captures summons **The Night Porter** (ghost boss: hp 150, speed 35, r 35, $15,000).
- **Porter:** phase changes at 2/3 and 1/3. It becomes weak only in phase 3 at or below 20% hp (30 hp in solo). From phase 2, each attack also spawns a wisp at (180 or 780, 120). Each attack fires a 5/7/9-bullet fan.
- **Win:** capture the weak Porter in a trap (the 10th capture).

### 3.10 Paint the Town (`paint`)

- **Paint grid:** 28 columns × 15 rows = 420 cells, cell 32, left 32, top 40 (covers x 32-928, y 40-520). Cell values: 0 blank, 1 teal (players), 2 pink (enemies). `paintVersion` increments on every change.
  - `xPaintDisk(px, py, r, team)` (2076-2081): sets every cell whose centre lies within `r + 16` of the point.
  - `xPaintLine(a, b, team, r=17)`: disks at `max(1, ceil(d/24)) + 1` evenly spaced points.
  - `xPaintShare()` = team-1 cells / 420.
- **Presses** (`pads`): `(192,168)`, `(768,168)`, `(480,392)`, each `{progress:0, done:false}`. Each step: if the pad's centre cell is team 1 and any living player is within 48, `progress += dt`; otherwise `progress -= .15·dt`. Progress is clamped to 0..4. At 4: `done = true`, `floatText('PRESS CLAIMED', '#9affed', 1.1)`, `addScore(2500)`.
- **Mural stencils:** `(112,296)`, `(336,104)`, `(624,104)`, `(848,296)`, `(480,488)`. A mural is revealed when its cell and 4 neighbours are all team 1. They are counted only in `xFinish` (secret) and drawn live. The fifth can never count (B1, section 12).
- **Walls:** 2 crates (3.3).
- **Entry:** `inkEnter(q)` (1698-1702). If `q.inkOriginal` is unset, it snapshots `INK_INVENTORY_FIELDS` (with `weaponSlots` deep-copied). Then `resetWeaponInventory('blaster', q)` (SPLATTERSHOT), `inkCharge = 0`, `inkGuardT = 0`, and a teal disk of radius 56 at the player, so Squid Roll works at once.
- **Exit:** `inkLeave()` (1703) restores each player's `inkOriginal` (if any), clears it, zeroes charge and guard, and drops the cached paint canvas. The snapshot is always the post-`themePerkTransition` blaster loadout, because entry order resets first, so the real pre-theme loadout comes back from `themeOriginal` (402-414).
- **Weapons:** the room keeps the normal inventory (type keys; each pickup lasts `7 s + ammo bonus` (`weaponDurationValue` 393-395; halved only for perk-E linked slots, which never happen here); INKBRUSH also gets ×(1 + specialization)), but every type fires as an ink weapon (3.10.1). `firePlayer` routes to `inkFire` (1336). Names come from `inkWeaponName` in the HUD, captions and pickups (428-473).
- **Enemies:** Paint dauber (xDauber) chases and fires 2 pink shots. Heavy roller (xRoller) strafes within 220 and does a roller sweep. Both paint pink under themselves every step and always move 1.35× faster.
- **Objective:** claim all 3 presses; this summons **The Colour Director** (hp 200, speed 34, r 38 (drawn 2.05× larger), $15,000).
- **Director:** paints a pink disk of radius 55 under itself every step. It takes 6% damage unless its cell is teal. Phase 1: 3 slosher shots. Phase 2: roller sweep. Phase 3: 7 brella shots. Each attack follows a .8 s windup with a dashed aim line.
- **Win:** the Director dies.

#### 3.10.1 Ink weapons (`inkFire` 1711-1715, `inkSingle` 1716-1741, `inkPlayerTick` 1742-1747)

- **`inkFire(a, demo, release)`:** returns if the player is dead, dashing, phase ≠ combat, or `ready > 0`. The perk-E slot loop is dead, because perks are off in themed rooms.
- **`inkSingle`** returns if `fireT > 0`. Then:
  - `w = INK_WEAPONS[p.weapon]`;
  - `level = specialistLevel()` (always 1 here);
  - `power = (1 + bonus damage) × dv('player.damage', 1)`;
  - `hitDamage = inkHitDamage(type, level, inkCharge)`.
- A charger fires only on release with `inkCharge > 0`. Otherwise: `p.aim = a`; `fireT = w.rate / (1 + bonus rate)`. Dev `weapon.<type>.interval` and `player.fireRate` are ignored here.
- **Projectile helper:** `shot(angle, side=0, damage=1, r=5, life=.48, speed=480, kind)` spawns `{type:'inkShot', inkKind, x/y = muzzle + dir*16 + perpendicular*side, px/py = muzzle, v = dir*speed, t: life, r, damage: damage*power, owner: pid, hitIds}`. The muzzle is the player's position.

| Key | Name | Kind | Rate s | Base dmg | Firing model |
|---|---|---|---|---|---|
| blaster | SPLATTERSHOT | shooter | .15 | 1.4 | 1 shot at `a + rnd(-.04, .04)`, r5, life .55, speed 500 |
| rapid | SPLAT DUALIES | dualies | .17 | .9 | 2 shots at `a ∓ .018`, side ∓8, r5, life .5, speed 480. At level ≥ 2 an extra `a - .06` shot of `.65 × power` damage (not `hitDamage`), r4; at level ≥ 3 `a + .06` (both dead here) |
| spread | SLOSHER | slosher | .65 | 3.2 | 3 shots at `a + i*.16` (i = -1..1), r `10 + level` (11), life .72, speed 335 |
| laser | SPLAT CHARGER | charger | .18 | 2 | Hold to charge, release to fire. See below |
| rocket | SPLAT ROLLER | roller | .65 | 8 | Swing (below), reach 112, half-angle .67, paint r25 |
| minigun | INKBRUSH | brush | .19 | 2.3 | Swing, reach 98, half-angle .85, paint r18 |
| flame | SPLAT BRELLA | brella | .62 | .72 | `5 + level` (6) shots at `a + (i - (4+level)/2) * .09`, r4, life .4, speed 450; sets `inkGuardT = .42` |

- **Charger:**
  - While fire is held (and not rolling or dashing), `inkCharge = min(.72, inkCharge + dt)`. On release with charge > 0, `inkFire(angle, false, true)`, then charge 0.
  - `charge = clamp(inkCharge/.72, 0, 1)`. Damage `= 2 + 8·charge + 3(level-1)`, so 2-10.
  - Reach `min(160 + 490·charge, distance to BOUNDS)`. The surface ray (pad 3) sets the end point.
  - Paint a line of radius `19 + 2·level` (21) from muzzle to end, plus a disk of radius 36 at the end.
  - Every live enemy with `spawn <= .34` whose circle `r + 4` crosses the ray before the surface takes `damageEnemy(hitDamage × power, 'ink')`, `state.hits++` and `inkBurst`. It pierces all of them.
  - Shot line `{t:.18, color:'#2ee3d0'}`.
  - A release while `fireT > 0` (within .18 s of the last shot) loses the charge silently.
- **Roller and brush:**
  - `reach = base + 10(level-1)`.
  - Seven paint rays at `a + i·spread/3` (i = -3..3), each to the first surface (pad 2), paint radius 25 (roller) or 18 (brush).
  - Every live, spawned enemy with `dist < reach + e.r`, visible, and angle offset `< spread + .12` takes `hitDamage × power` (`'ink'`), with `state.hits++`.
  - `inkBurst(tip, '#29d7c4', 15 roller | 8 brush)`.
  - While the Roller is equipped and fire is held in combat, `inkPlayerTick` also paints a teal disk of radius 33 at 24 units ahead every step, leaving a rolling trail.
- **Brella guard:** `inkGuardT` counts down each step. While it is above 0, hostile bullets arriving within 1 rad of the aim are blocked (3.4). Uptime is .42 s of every .62 s.
- **After any trigger:** unless demo, `state.shots++` and `recordBump('shots')` (once per trigger); `inkSound(kind)`; cap bullets at 600 (drop the oldest).
- **`inkBurst(x, y, color='#27d7c6', count=10)`:** particles at golden-ratio angles `(i·.6180339 % 1)·TAU`, speed `55 + (i%4)·28`, `t = .28 + (i%3)·.08`, max .44, size `3 + i%4`, no gravity. Deterministic, and not scaled by `fx.particles`. Particles are capped at 650.
- Bullet damage kind is `'normal'`; charger and swing damage kind is `'ink'`.

### 3.11 Star Drift (`drift`)

- **Rocks:** 8 big rocks at angles `a = i·TAU/8` on an ellipse: `(480 + 330cos a, 280 + 178sin a)`, r 27, hp 6, velocity tangential `(22sin a, -22cos a)`, level 2, owner -1, `hitT` 0.
  - Each step they move and bounce off BOUNDS (velocity reversed, position clamped).
  - An owned rock (owner ≥ 0) moving faster than 55 with `hitT <= 0` hits the first live enemy it touches: `damageEnemy(e, 9, false, 'wreckage', owner)`, `hitT = .5`, velocity × -.7.
  - Rocks are never replenished.
- **`xBreakRock`** (2084-2089): `dead=true`; `explode(r = rock.r, '#afbecd', quiet)`; one salvage piece at the rock with velocity `rockV × .5`; a level-2 rock also splits into two level-1 rocks at `x ± 20` (clamped 45..915): r 15, hp 3, velocity `rockV + (±55, ∓25)`, owner inherited. At most 8 + 16 = 24 salvage pieces come from rocks.
- **Salvage:** moves with its velocity, damped by `exp(-.5·dt)`, clamped to x 35..925, y 45..515.
  - The first living player with cargo < 3 within 26 picks it up: `xCargo++`, `audio.play('cash')`.
  - Delivery: a player with cargo within 64 of (480, 280) scores `stats.delivered += cargo`, `addScore(cargo × 1500)`, `floatText('SALVAGE +n', 480, 250, '#ffd5a1')`, and cargo returns to 0.
- **Movement:** inertia and recoil (3.2, 3.4). BRAKE stops the player and pulls salvage (3.7).
- **Enemies:** Scrap drone (xDrone) chases and fires 1 bullet. Salvage saucer (xSaucer) strafes within 220 and fires 3.
- **Objective:** deliver 12. This summons **The Collector** (hp 180, speed 36, r 38, $15,000).
- **Satellites:** 3 at the boss, `{r:13, hp: 12 × coopHealthScale, angle: i·TAU/3}`. Each step `angle += .65·dt`, position `boss + (78cos, 65sin)`. Dead ones are removed. They block bullets and sight.
- **Collector:** takes 3.5% damage while any satellite lives. Each attack fires a 5/7/9-bullet fan. In phase 3 it adds a 12-bullet ring and pulls players toward it at 75 u/s².
- **Win:** the Collector dies.

### 3.12 High Noon (`train`)

- **Cars:**
  - Main cars, ids 0-2: `{x: 220 + i·260, y: 344, w: 228, h: 144}` (x 220, 480, 740).
  - Mail cars, ids 3-5: `{x: 220 + i·260, y: 144, w: 174, h: 105}`.
  - Each step `car.x = 220 + (id%3)·260 + (id ≥ 3 ? 57·sin(time·.42 + id·.8) : 0)`, and `dx` = the change. Living players not mid-vault who are inside a car's old rectangle move by `dx`; enemies with `xCar === id` move by `dx`.
  - A wooden walkway strip (y 319-369, x 100-860) joins the main cars. Everywhere else off a car is a fall.
- **Loot:** per mail car (3, 4, 5), one `bag` at offset 0 and two `bond`s at offsets ±49. The ids come out as 0, 4, 5, 1, 7, 8, 2, 10, 11 because of the `bags.length + 3` formula.
  - Position each step: `(car.x + offset, car.y + 27)`.
  - Collected by a living, non-vaulting player within 25: `taken = true`. A bag gives `stats.bags++`, `addScore(5000)` and `'MAIL SECURED'`; a bond gives `stats.bonds++`, `addScore(1500)` and `'GOLD BOND'` (`'#ffdc83'`).
- **Walls:** 2 crates per car (3.3). Enemies ignore them.
- **Enemies:** Rail bandit (xBandit) chases within its car and fires 1 bullet. Gatling carriage (xGatling) strafes within 220 and fires 3.
- **Objective:** recover all 3 bags. This summons **The Golden Engine** (hp 210, speed 0, r 41, $15,000) pinned to car 4 (MAIL 2); car 4's crates are removed.
- **Engine:** each attack follows a .8 s windup, fires a 5/7/9-bullet fan and opens the boiler for 1.4 s. It takes 4% damage while the boiler is closed.
- **Win:** the Engine dies.

### 3.13 Per-room summary

| Room | Tier | First gun | Objective → boss | Regular / heavy | Boss (hp, r) | Boss weakness | Action (CD) | Win |
|---|---|---|---|---|---|---|---|---|
| Powder Keg | 2 | rapid | 3 magazines | xFuse / xMole | The Foreman (180, 38) | bomb blasts only (else 2.5%) | BOMB (.45) | kill |
| Haunted Hotel | 3 | spread | 9 captures | xWisp / xBellhop | The Night Porter (150, 35) | weaken to 20% in phase 3, trap it | TETHER (.2) | capture |
| Paint the Town | 3 | spread (SLOSHER) + ROLLER + CHARGER | 3 presses | xDauber / xRoller | The Colour Director (200, 38) | teal under it (else 6%) | SQUID ROLL (3.5) | kill |
| Star Drift | 4 | laser | 12 salvage | xDrone / xSaucer | The Collector (180, 38) | break 3 satellites (else 3.5%) | BRAKE (3.5) | kill |
| High Noon | 4 | spread | 3 mail bags | xBandit / xGatling | The Golden Engine (210, 41) | boiler open (else 4%) | VAULT (1.1) | kill |

Practice (all five): Featured Maps → guide → START PRACTICE → `devStart(id)`. This is Dev Mode (records not saved). Unlike Tilt, Robotron and Halo practice, which first call `devBuiltIn('default')` (5401, 5729, 6236), X-room practice goes straight to `devStart` (8330) and so uses the viewer's saved Dev values: every `dv` key in section 10 is live, and the defaults below hold only for untouched settings. The rule card still appears (`test.skipIntro` does not skip it; it only clears the entry banner, 6629). The Dev loadout applies after `xInit`: `test.weapon` (default `'spread'`, so Paint starts with SLOSHER), `test.lives` 3, `test.shield` 0, and `invuln` 0 when `test.skipIntro` (default true). That overrides `xInit`'s 3 s shield and invulnerability. Floating damage numbers show because `inspect.damageNumbers` defaults to true in Dev. On clear: north door "END ROOM TEST" → `finish` → `endRun(true)`.

### 3.14 Secret rules (`X_SECRET_RULES`, 2396-2402)

These are spread into `SECRET_RULES` (2405). `conditionMet` (2548-2551) needs: room cleared, 0 deaths, 0 wipes, 0 continues, `damageHits <= maxHits`, `time <= seconds`, and `met(record)`. `damageHits` counts real hits, including shield breaks, but not while invulnerable (1328-1330). `clueStatus` (2553-2560) prints `progress(r) + ' / hits/max HITS / t/secs'` or `'MISSED THIS RUN'`.

| Room | Hits | Time | met(r) (r = room record) | progress |
|---|---|---|---|---|
| powder | 0 | 180 | `xSummary.bossDead && chain >= 8 && caches === 3` | `CHAIN n/8` |
| haunted | 0 | 210 | `bossDead && captures >= 10 && trapMask === 7 && swingBest >= 4` | `SWING n/4` |
| paint | 0 | 180 | `bossDead && paintBest >= .9 && murals === 5` (impossible, B1) | `PAINT n/90%` |
| drift | 0 | 180 | `bossDead && delivered >= 20 && rockKills >= 4 && brakes <= 3` | `SALVAGE n/20` |
| train | 0 | 150 | `bossDead && bags === 3 && bonds === 6 && vaults >= 6` | `BONDS n/6` |

Progress reads live stats while in the room, and `xSummary` otherwise. Secret rooms (prize rooms, `kind:'secretBonus'`): fusebox, lostfound, backlot, observatory, mailcar (2443-2447).

## 4. Data tables

**`X_SPECS` (1678)** `[hp, speed, r, value]`, plus the room from `X_ENEMY_THEME` (1681, index ÷ 3 → `X_IDS`) and names (1679):

| Type | Name | Room | hp | speed | r | $ | Attack |
|---|---|---|---|---|---|---|---|
| xFuse | Fuse runner | powder | 4 | 66 | 12 | 350 | bomb at own cell, every 3.3 s |
| xMole | Powder mole | powder | 7 | 48 | 14 | 500 | 1 bullet, strafes < 220 |
| xForeman | The Foreman | powder | 180 | 32 | 38 | 15000 | boss |
| xWisp | Lobby wisp | haunted | 6 | 75 | 13 | 550 | 1 bullet, ghost |
| xBellhop | Possessed bellhop | haunted | 10 | 48 | 16 | 850 | 3 bullets, strafes, ghost |
| xPorter | The Night Porter | haunted | 150 | 35 | 35 | 15000 | boss, ghost |
| xDauber | Paint dauber | paint | 4 | 70 | 12 | 350 | 2 pink shots |
| xRoller | Heavy roller | paint | 10 | 47 | 17 | 800 | roller sweep, strafes |
| xDirector | The Colour Director | paint | 200 | 34 | 38 | 15000 | boss |
| xDrone | Scrap drone | drift | 4 | 90 | 12 | 400 | 1 bullet |
| xSaucer | Salvage saucer | drift | 9 | 54 | 18 | 850 | 3 bullets, strafes |
| xCollector | The Collector | drift | 180 | 36 | 38 | 15000 | boss |
| xBandit | Rail bandit | train | 4 | 68 | 12 | 450 | 1 bullet |
| xGatling | Gatling carriage | train | 10 | 30 | 17 | 950 | 3 bullets, strafes |
| xEngine | The Golden Engine | train | 210 | 0 | 41 | 15000 | boss |

- `X_BOSSES = [xForeman, xPorter, xDirector, xCollector, xEngine]` and `X_GHOSTS = [xWisp, xBellhop, xPorter]` (1680).
- `X_COLORS` (1682): powder `#ffba68`, haunted `#9ff7da`, paint `#46cde1`, drift `#ffc08b`, train `#ffd178`. Used for the death spark, the controls line and the cursor.
- Menu and room colours (2389-2393, 2421-2425): powder `#ecad75`, haunted `#b1d9bd`, paint `#f184b1`, drift `#91bedc`, train `#deb679`.
- `INK_WEAPONS` (1686-1694): see 3.10.1. Colours: shooter, dualies `#23dac9`; slosher, roller `#ffc93c`; charger `#69e7dc`; brush, brella `#ee50a4`.
- `INK_DROPS = ['rocket','spread','laser','rapid','minigun','flame']` (1695).
- `INK_INVENTORY_FIELDS = ['weapon','weaponT','weaponMax','weaponLevel','weaponSlots','storedWeapon','storedWeaponT','storedWeaponMax','fireT']` (1696). Also used by `themePerkTransition` (406).
- Geometry constants: powder grid 17/9/48/72/64; paint grid 28/15/32/32/40; traps, pads, stencils, rocks, cars and bags as in 3.8-3.12; boxes in 3.3; rescue spots in 3.2. They are repeated in `xSnapshotValid` (2380-2381).
- Scores: chain ≥ 3 → `n × 750`; press 2500; salvage 1500 each; bag 5000; bond 1500; room bonus `tier × 2500`; kills `value × multiplier` (up to ×5).

## 5. Player-facing text

**Canvas floaters:** `MAGAZINE OPEN`, `<n> BOMB CHAIN`, `SPIRIT CAPTURED`, `PHASE <n>`, `TETHER NOW`, `PRESS CLAIMED`, `SALVAGE +<n>`, `MAIL SECURED`, `GOLD BOND`.

**Notices (`xNotice`: 5 s caption and the a11y status line):**
- `MISSED THE ROOF / AIM AT A CARRIAGE, THEN VAULT`
- `WEAKEN A SPIRIT WITH YOUR GUN, THEN TETHER`
- `INK THE FLOOR FIRST / SQUID ROLL STARTS IN YOUR TEAL INK`
- `AIM AT ANOTHER ROOF TO VAULT`

**`xControls()` (1921)**, used as the announce sub-caption (dropped), the pre-ready canvas line and the touch-button aria-label (7189):
- powder `T / Y / BOMB: PLACE A BOMB. SHOOT FUSES.`
- haunted `T / Y / TETHER: GRAB A WEAK SPIRIT. DRAG IT TO A TRAP.`
- paint `T / Y: SQUID ROLL FROM YOUR INK. INK + HOLD EACH PRESS.`
- drift `T / Y / BRAKE: STOP AND PULL IN SALVAGE.`
- train `T / Y / VAULT: AIM AT A ROOF AND JUMP.`

**`xActionLabel()` (2243)**, the touch action button: `RELEASE` (haunted while tethering), `READY <n.n>s` (on cooldown), `BOMB`, `TETHER`, `SQUID ROLL`, `BRAKE`, `VAULT`.

**`xObjective()` (2241)**, the canvas status line after `<route no.> <short name> / `:
- boss stage: `X_NAMES[boss]`, or `FINAL ACT`;
- powder `MAGAZINES c/3 / CHAIN n`;
- haunted `SPIRITS n/9 / WEAKEN → TETHER → TRAP`;
- paint `PRESSES n/3 / p% PAINTED`;
- drift `SALVAGE n/12 / CARRY c/3`;
- train `MAIL n/3 / BONDS n/6`.

**`xBossHint()` (2133-2137):**
- `PHASE CHANGE / GET READY` (paused or spawning);
- Foreman `BOMBS BREAK HIS ARMOR / SHOOT THE FUSES`;
- Porter `TETHER THE PORTER / DRAG HIM TO A TRAP` (weak) or `WEAKEN THE PORTER / WATCH THE PORTRAITS`;
- Director `PAINT THE FLOOR UNDER THE DIRECTOR TO HURT IT`;
- Collector `BREAK THE THREE ORBITING SHIELDS` or `CORE EXPOSED / BRAKE AGAINST THE PULL`;
- Engine `BOILER OPEN / FIRE NOW` or `DODGE THE VOLLEY / WAIT FOR THE BOILER`.

**Banners:** the room name with its challenge caption (on entry); the boss name from `X_NAMES` (at `xAwaken`). The sub-captions `xControls()` and `THE FINAL ACT` are dropped by the wrapper.

**Floor art text:**
- Powder: `POWDER KEG`, `BMBP DEMOLITION COMPANY  /  MIND THE FUSE`.
- Haunted: `THE ASTER`, `HOTEL & SPIRITS`, `◇` ×4, `PLEASE DO NOT DISTURB THE DEAD`.
- Paint: `PAINT THE TOWN`.
- Drift: `STAR DRIFT / ORBITAL SALVAGE`.
- Train: `HIGH NOON`, `THE MILLION DOLLAR MAIL RUN`.

**World text:**
- Powder: `TNT` on magazines and unlit bombs; fuse countdown `n.n`.
- Haunted: `TRAP n` / `RECHARGING` on traps; `TETHER` over weak ghosts.
- Paint: `TEAL CREW / ON AIR` (intro and objective stages); `INK` on crates; press number `01`-`03` or `OK`; `INK + HOLD 4s` or `CLAIMED`; `MURAL n`.
- Drift: `SALVAGE RECEIVER`, `n/12`.
- Train: `BMBP EXPRESS` (main cars), `MAIL 1..3`, `$` on bags.
- Players: `P1`-`P4` in co-op.

**Paint pickup labels:**
- Weapon card with the ink name;
- `BUBBLER` (shield), `INK ARMOR` (invulnerability), `SPLASHDOWN` (bomb), `$` (cash), `$$` (gold), otherwise the upper-cased prize name or type.
- Labels of 5+ characters show `+` in the badge and the label below it.

**HUD:** ink weapon names (`inkHUD` 1748-1752): the compact label is the name (a `+`-joined list for perk E), plus ` / <stored>` (perk B), plus ` / NN%` charge for the charger. The weapon label is the name. Both are coloured with the ink colour.

**Menu guide** (`X_MENU_THEMES` 2389-2393, verbatim):
- id, name, title, kind, colour, intro, 3 rules `[title, text]`, and a controls paragraph.
- Rule titles: powder LIGHT THE FUSE / REBUILD THE ARENA / BREAK THE FOREMAN; haunted WEAKEN A SPIRIT / SWING AND CAPTURE / FINAL CHECKOUT; paint SHOOT TO PAINT / CLAIM THE PRESSES / COLOUR THE DIRECTOR; drift THRUST AND COAST / BRING IT HOME / FACE THE COLLECTOR; train RIDE THE ROOFS / MAKE THE JUMP / CRACK THE ENGINE.
- Kinds: `Bomb chains + breakable arenas`, `Spirit capture + living weapons`, `Cel-shaded ink battles + territory`, `Zero-gravity salvage + weapon recoil`, `Moving train roofs + daring vaults`.
- The `.map` at 2394 adds DOM ids: `<id>Try`, `<id>Guide`, `<id>Heading`, `<id>GuideClose`, `<id>GuideStart`, and `icon:id`.

**Secret clues and progress:** 2397-2401 (table in 3.14).

**Owned elsewhere but room-specific:** rule cards 1505-1509; context prompts 1561-1566; room challenge, spawn text and secret-room names 2421-2425 and 2443-2447.

## 6. State

**Per room (`state.experiment`, plain data, and the co-op snapshot):**

| Field | Type | Rooms | Notes |
|---|---|---|---|
| id | string | all | |
| time | number | all | sim seconds in combat |
| stage | `'intro'\|'objective'\|'boss'\|'clear'` | all | |
| ready | number | all | intro countdown (effectively always 0, see 3.1) |
| wave | int | all | |
| spawnT, supplyT | number | all | |
| spawnStopped | bool? | all | Dev "end arrivals" only |
| nextId | int | all | ids for bombs, rocks, salvage and satellites |
| stats | {chain, caches, captures, trapMask, swingBest, paintBest, murals, delivered, rockKills, brakes, bags, bonds, vaults} | all | ints; paintBest is 0..1 |
| cols, rows, cell, left, top | int | powder, paint | |
| grid | int[153] (0..3) | powder | |
| gridVersion | int | powder | box cache key |
| bombs | {id, cell, x, y, fuse, owner, barrel, dead?}[] ≤ 24 | powder | owner -1 = enemy or barrel |
| blasts | {cells:int[], t, owner}[] ≤ 16 | powder | |
| traps | {x, y, t, used}[3] | haunted | |
| paint | int[420] (0..2) | paint | |
| paintVersion | int | paint | render cache key |
| pads | {x, y, progress, done}[3] | paint | |
| stencils | {x, y}[5] | paint | |
| rocks | {id, x, y, r, hp, vx, vy, level, owner, hitT, dead?}[] ≤ 24 | drift | |
| salvage | {id, x, y, vx, vy, taken?}[] ≤ 40 | drift | |
| satellites | {id, x, y, r, hp, satellite:true, angle, dead}[] ≤ 3 | drift | |
| cars | {id, x, y, w, h, dx}[6] | train | |
| bags | {id, car, kind:'bag'\|'bond', offset, taken, x?, y?}[9] | train | |

**Per player:**
- `xCD` (action cooldown);
- `xVX`, `xVY` (drift velocity);
- `xTether` (held enemy id or -1);
- `xSwingIds` (int[], unique enemies hit in the current tether);
- `xCargo` (0..3);
- `xLeap` (`null | {x, y, tx, ty, car, ox, oy, t}`);
- `xDashT`, `xDashAim`;
- `xLandCar` (-1 or a car id);
- Paint: `inkOriginal` (inventory snapshot or null), `inkCharge` (0...72), `inkGuardT`.

The core fields used are `aim`, `invuln`, `shield`, `deadT`, `pid`, `r`, `x`, `y`, `weapon*` and `fireT`.

**Per enemy:**
- `xAge`, `xPhase` (1..3), `xPause`, `xWeak`, `xHeld` (holder pid or -1), `xCapture`, `xHitCD`, `xCar` (-1 or car id), `xOpen`, `xWindup`, `xVX`, `xVY` (set but unused);
- core fields: `heading` (locked aim at windup), `aim`, `shootT`, `spawn`, `hit`, `hp`, `maxHp`, `speed`, `r`, `value`, `dead`, `creditPid`, `killedBy`.

**Per bullet:**
- Ink shots: `type:'inkShot'`, `inkKind`, plus the usual `x, y, px, py, vx, vy, angle, t, r, damage, owner, dead, hitIds`.
- Enemy paint shots: `type:'paint'`, `inkKind`, `r`, `t`.

**Per run (room record, survives between rooms):**
- `circuit.records[id].xSummary` = stats + `bossDead:true`, for secrets;
- `circuit.records[id].xReturn`, the return snapshot (3.1);
- the usual `cleared`, `time`, `damageHits`, `deaths`, `kills`, `chain`, `score` and `prizes`.

`state.experiment` is discarded on entering any non-X room and rebuilt by every `xInit`.

**Presentation only (`xLocal`, 1683), not in the World:**
- `floor` canvas and `key` (`id:W:H`);
- `paint` canvas (1920×1120), `inkVersion`, `paintWorld`;
- `pad` (gamepad Y latch);
- `boxWorld`, `boxKey`, `boxes`. The box cache sits here but is used by the simulation.

## 7. Controls and input

- **Room action:** T keydown (`KeyT`, no repeat, not in form fields). The listener is on `window` in the capture phase and calls `stopImmediatePropagation` (2245). Gamepad button 3 (Y), rising edge, first connected pad (2244). The touch action button (`#exitVehicle`, relabelled with `xActionLabel`, 7176-7189). Each input calls `xAction` directly, outside the fixed step.
- **Movement:** normal move vector `v.mx`, `v.my`.
- **Aim:** `v.angle` (sets `p.aim`, which is used for the tether hold point, dash and vault direction, brella facing, and the roller trail).
- **Fire:** held fire `v.firing` (the charger charges while held and fires on release).
- **Cursor:** a theme-coloured ring and cross (a teal ring in Paint) when the mouse is active and touch is not used.

## 8. Sounds and voice

| Trigger | Sound |
|---|---|
| Successful action (except releasing a tether) | `audio.play('click')`: 600→900 Hz square, .05 s |
| Capture | `audio.play('power')` (4-note arpeggio) |
| Salvage picked up | `audio.play('cash')` |
| Bomb chain, rocket or `xSplash` | `explode()` → `audio.play('boom')`. Rock breaks and satellite deaths are quiet |
| Every ink trigger | `inkSound(kind)`: `audio.tone(charger 670 / roller 180 / else 320 Hz, .10 s, 'sine', gain .06, slide to 110)` + `audio.hiss(.06 s, gain .035, lowpass 700)`. Skipped without an audio context or when muted; not skipped on the title screen |
| Weapon pickup (core `collect`) | `power` + voice `powerup` |
| Kills (core `creditEnemy`) | `cash` when the multiplier rises; a host quip every 11 kills |
| Room clear (core `clearWave`) | `clear` + host line `gifts` |
| Secret found (core `checkSecret`) | `power` |

No voice lines are specific to these rooms: `announce` is called with voice `''`.

## 9. Drawing

**Dispatch:** `render` (3488) calls `xDrawWorld()` inside the camera transform. Paint goes to `inkDrawWorld()`.

**`xDrawWorld` layers (non-paint, 2363-2373):**
1. `xFloor()` at 1×;
2. room layer (`xDrawPowder`, `xDrawHaunted`, `xDrawDrift` or `xDrawTrain`);
3. `drawCircuitWorld` (exit chevrons);
4. `drawPerkEffects`;
5. pickups (`drawPickup`, upright);
6. sponsor gifts;
7. enemies (`xDrawActor`);
8. players (`xDrawPlayer`);
9. `drawShots`, `drawExpansionEffects`, `drawEffects`;
10. doors, only on sides with a live portal;
11. if `ready > 0`, the `xControls()` line at (480, 475), 11px, in `X_COLORS`;
12. cursor: ring r7 plus ±11 cross lines in `X_COLORS`.

**`inkDrawWorld` layers (1865-1874):**
1. image smoothing on;
2. `xFloor()` scaled from its 2× canvas;
3. `inkDrawArena` (paint layer, `TEAL CREW` sign, crates, presses, murals);
4. `drawCircuitWorld`, `drawPerkEffects`;
5. pickups (`inkDrawPickup`, no expiry blink);
6. sponsor gifts;
7. enemies (`inkDrawEnemy`);
8. players (`inkDrawPlayer` via `xDrawPlayer`);
9. `inkDrawEffects` (ink blobs for all bullets, shot lines, ellipse particles, teal explosion rings, non-damage floaters via `xText`);
10. cursor ring r9 (dark 4px under light 2px).

Paint draws no doors and not the pre-ready controls line. `body.paint-room` turns off pixelated canvas scaling and the scanlines (1650-1652).

**Floors (`xFloor`, 2246-2279).** Each is an offscreen canvas cached by `id:W:H` (Paint at 2× scale). Rebuilding also drops the paint canvas. Verbatim art:
- powder 2253-2256: dark frame, checker cells `#434557`/`#3b3d4d`, hazard stripes;
- haunted 2258-2264: diamond carpet, gold frames, 4 portraits at x 145/345/615/815, THE ASTER sign, side lamps;
- paint `inkFloor` 1796-1802: cream rounded arena `#fff0c7` with a dark outline, diagonal stripes, yellow side rails with chevrons, pink/teal capsules, title in `Showtime`;
- drift 2268-2271: `#070f23` space, 200 stars, 6 tilted wrecks, border;
- train 2273-2276: sunset gradient `#59465e → #df9368 → #a2533d`, sun at (755, 92) r58, 9 mesas, title.

**Room layers:**
- `xDrawPowder` (2281-2290): grid blocks (pillar `#858d9f` with rivets, brick `#b75d54`, magazine `#b36b34` with a `TNT` label); bombs (barrel `#93533d`, bomb `#18243d`, ring `#f58c89` for a lit enemy bomb or `#ffd48c` otherwise, flickering spark and countdown when lit); blasts as a 3-rect glow cross per cell, alpha `min(1, t/.12)`.
- `xDrawHaunted` (2291-2296): traps (active `#91f9d3`/`#d9ffe7`, recharging `#597e7b`/`#426264`); furniture boxes; the tether (a .25-alpha 9px `#93edda` band plus a jittering two-segment line, midpoint `± 5·sin(time·32)`, `5·cos(time·27)`).
- `xDrawDrift` (2297-2304): receiver rings r64 `#335b78` and r53 `#f3bf7e`, 12 progress pips; rotating 7-sided rocks; spinning salvage squares; satellites; cargo squares orbiting the carrier at r25.
- `xDrawTrain` (2305-2319): ground streaks and rail ties scroll at `time·130` (static when `fx` is off); rails at y 144 and 344; a plank floor overlay when clear; walkways at x 330/590; cars (mail `#63808a`, main `#b56b45`) with labels; crates (hidden when clear); bags (ellipse with `$`) and bonds (gold rectangles).

**Actors (`xDrawActor`, 2320-2348):**
- A spawning actor pulses its alpha `.45 + .4·sin(spawn·20)²`. Shadow ellipse.
- Ghosts: body ellipses and 4 wobbling skirt lobes. Alpha is `.55 + .3·sin(time·9)²` when weak, otherwise .9. Bellhop and Porter wear hats. Porter colour `#ccaaec`.
- Bosses:
  - Foreman: a boxy robot with a `TNT` chest;
  - Director: this branch is dead in Paint;
  - Collector: a saucer;
  - Engine: a boiler block, glowing `#efbe70`/`#fff2af` while open.
- Drift regulars: a rotated arrow ship.
- Others: small humans (train palette differs) with a gun line; xMole and xGatling add a pack.
- Overlays: `TETHER` label; a capture ring while held on a trap; a windup aim line 100 long, `#ffcfad`, alpha .4.
- `hit > 0` flashes to a pale colour.

**Players (`xDrawPlayer`, 2349-2362):**
- `drawTacticalRoll` first (inactive here), then `drawTimedProtection`, a shadow and a jump offset `sin(leap.t·π)·32`.
- Flicker to alpha .6 while invulnerable (`floor(time·15) % 2`).
- Body colour: co-op colour, else powder `#82d1bf`, haunted `#d7c695`, drift `#e69658`, train `#c99460`.
- Room props: drift helmet ring and a thrust flame above speed 35; train hat; powder hard hat; haunted trap pack. Two-tone gun line.
- Co-op: ring and `Pn` label.

**Paint actors:**
- `inkDrawContestant` (1766-1777) is the verbatim cel body.
- Player (`inkDrawPlayer` 1778-1788):
  - teal `#25d6c3`;
  - protection bubble;
  - squid shape while dashing;
  - flicker alpha .68 at `floor(clock·14) % 2`;
  - brella guard arc r39 ± .9 rad;
  - charge ring r25 `#23f7d0`.
- Enemies (`inkDrawEnemy` 1789-1795):
  - pink `#ef3c9c` (hit `#fff9d0`);
  - Director scaled 2.05× with a yellow crown, holding the slosher, roller or brella drawing by phase;
  - Roller scaled 1.22×;
  - dashed windup line `#ff73c0`, 115 long.

**Paint layer (`inkPaintLayer` 1819-1830, `inkContours` 1803-1818):**
- Rebuilt only when `paintVersion` changes, or when the world object changes and its time went backwards (a new room instance).
- Marching squares per team over cell-centre samples, using the case table at 1805. Segments are joined into loops, smoothed with quadratic curves through edge midpoints, and filled even-odd.
- Colours: team 1 fill `#24cdb9`, stroke `#167d88`; team 2 fill `#ed3da0`, stroke `#992275`; line width 2.5. Clipped to `roundRect(32, 48, 896, 464, 14)`.
- Every 11th painted cell gets a gloss highlight (`#96fbe0` or `#ffa1d3`).

**Arena (`inkDrawArena` 1831-1840):**
- Crates: blue `#244cda` with an `INK` label.
- Presses:
  - rings: outer `#f7f1d9` (claimed `#fff19f`), inner `#e736a0` (claimed `#28d7bd`);
  - progress arc 7px `#ffdb39` running `progress/4` of a circle from the top.
- Murals: protection stars at alpha .35 (`#273956`), or full `#fff6b2` with a label once revealed.

**Text (`xText`, 2280):**
- Non-paint: `bold <size>px Courier New`.
- Paint: `800 <size>px system-ui` below 15px, otherwise `Showtime, Impact`.
- A shadow `#081320` at +1,+1, except small Paint text. `P1`-`P4` get a dark stroke in Paint.
- Drawn upright (counter-rotated for the camera).

**fx off (`fx = false`):**
- Only three things change here: the train scroll freezes (2306), the global screen shake and flash are skipped (3487, 3500), and the protection-star spin stops (1208).
- Ghost wobble, fuse flicker, tether jitter, rock and salvage spin, and ink bursts continue.
- `inkBurst` ignores `dv('fx.particles')`; `spark` honours it.

## 10. Tuning (`dv`)

| Key | Default | Where | Dev schema (line, tab/group, label, range) |
|---|---|---|---|
| `player.damage` | 1 | ink damage power (1718) | 6339 player/movement "Weapon damage multiplier", 0-20 step .1 × |
| `enemy.fire` | true | `xEnemyAttack`, `inkEnemyAttack` | 6335 quick/helpers "Enemies can fire" |
| `enemy.frequency` | 1 | shoot timer (2162) | 6399 enemies/enemyAll "Shot frequency multiplier", .1-8 |
| `enemy.<type>.frequency` | 1 | shoot timer (2162) | 6408 enemies/enemy-<type> "Shot frequency multiplier", .1-8 (created for every X type) |
| `sim.freezeAI` | false | stops waves (2197); `updateEnemies` skips AI | 6333 quick/helpers "Freeze enemy and boss behavior" |
| `spawn.stop` | false | stops waves (2197) | 6334 quick/helpers "Pause enemy arrivals and wave timer" |
| `spawn.supplies` | true | supplies (2201) | 6427 rooms/spawnAll "Enable automatic weapon supplies" |
| `weapon.flame.range` | 172 | flame vs surfaces (1994) | 6390 weapons/weapon-flame "Flame range", 20-500 step 5 units |
| `weapon.flame.angle` | .34 | flame vs surfaces (1994) | 6391 weapons/weapon-flame "Half cone angle", .05-1.4 rad |
| `weapon.laser.pierce` | true | `xBullets` laser (2020) | 6385 weapons/weapon-laser "Shots pass through enemies" |

Read indirectly through core functions used here:
- `enemy.<type>.hp|speed|radius|value` (6403-6406, applied at spawn by `devEnemyTune`), `enemy.hp`, `enemy.speed`;
- `enemy.bulletSpeed` and `enemy.<type>.bulletSpeed` (6400, 6409, in `emitBullet`);
- `test.healthScale` (6328; solo hp scale for enemies and satellites);
- `player.speed` 205 (6338);
- `weapon.<type>.seconds` 7 and `weapon.durationScale` (ink weapon durations);
- `weapon.rocket.blast` 61 (6384);
- `room.<id>.gun` "First weapon supply", default the room gun (rooms tab, 6442; changes the first pickup and non-paint supplies);
- `fx.particles` (6476, `spark` only);
- `inspect.damageNumbers` (6496);
- `player.god`, `player.respawnInvuln`, `player.shieldSeconds`.

These rooms ignore `spawn.rate`, `spawn.override`, `room.<id>.mix/seconds/cap/...`, and, in Paint, `weapon.<type>.interval/baseDamage/damage/speed/life` and `player.fireRate`.

Hard-coded values that should become tuning in the rebuild: every number in section 3 (cooldowns, fuse times, radii, speeds, armor multipliers, spawn counts and timers, scores).

## 11. Interactions

**11.1 Calls out** (core and other areas):
- enemies: `spawnEnemy`, `damageEnemy` (loops back to `xDamageEnemy`), `creditEnemy`, `emitBullet`;
- pickups and scoring: `spawnPickup`, `addScore`;
- players: `hitPlayer`, `hurtPlayer`, `coopWith`, `coopLiving`, `coopHealthScale`, `coopAction`;
- effects: `explode`, `spark`, `floatText`, `floatDamage`;
- room flow: `announce`, `clearWave`, `roomRecord`, `roomDef`;
- inventory: `leaveVehicle`, `resetWeaponInventory`, `specialistLevel`, `currentPerk`, `bonusValue`, `syncTripleLoadout`, `playerMuzzle`;
- helpers: `rayCircle`, `rocketBlast`, `recordBump`, `arcadeInputBlocked`, `updateHUD`, `hudText`, `$('a11yStatus')`, `audio.play/tone/hiss`;
- drawing: `upright`, `rect`, `line`, `ellipse`, `ring`, `drawCircuitWorld`, `drawPerkEffects`, `drawPickup`, `drawSponsorGift`, `drawShots`, `drawExpansionEffects`, `drawEffects`, `drawDoor`, `portalList`, `drawTimedProtection`, `drawTacticalRoll`, `timedProtection`, `drawProtectionStar`;
- `dv`, `norm`, `dist`, `clamp`, `rnd`.

**11.2 Called from:**
- `makeFloor` 323 (body class);
- `themePerkTransition` 406;
- the weapon label and inventory code 428-473;
- `setOverlay` 1032 (guide overlays);
- `spawnEnemy` 1067;
- `drawTacticalRoll` colour 1161;
- `damageEnemy` 1250;
- `hitPlayer` 1331;
- `continueGame` 1333;
- `firePlayer` 1336;
- `fireSinglePlayer` 1349/1375/1389;
- `arcadeDismissRules` 1553;
- `arcadeContextPrompt` 1560-1561;
- `SECRET_RULES` 2405;
- `chooseRoomEnemy` 2543;
- `enterCircuitRoom` 2603/2608/2611;
- `updateCircuit` 2679/2688;
- `rayWallDistance` 2801;
- `updateExpansion` 2852;
- `updatePlayer` 2860/2862;
- `stepPlayerMovement` 2879/2882;
- `updateEnemies` 2910;
- `splash` 2957;
- `updateBullets` 2961;
- `updateItems` 3071-3072;
- `update` 3120;
- `render` 3488;
- `updateHUD` 3515-3523;
- the co-op action host 3872;
- `COOP_FIELDS` and the row picker 3979/3990;
- co-op snapshot accept 4102;
- the co-op `updateItems` wrapper 4568-4571;
- `ENEMY_SPECS` and `DEV_NAMES` 6297-6298;
- the Dev schema 6407;
- Dev actions 6706-6737 (clear enemies keeps X bosses, end arrivals, finish room calls `xFinish`, spawn needs the matching room and a boss spawn calls `xAwaken`, board is refused);
- Dev weapon stats 6817;
- `arcadeAction` 7168;
- the `updateHUD` wrapper 7181/7189;
- `arcadeObjective` 7205;
- `arcadeBoss` 7222 (boss bar `PHASE n/3` via `xPhase`);
- `arcadeBossHint` 7232;
- `MENU_THEMES` 8236;
- `menuStartPractice` 8330;
- the pad wrapper 8823-8824;
- startup `xSetup` 8847;
- `pollPadMenu` 8928.

**11.3 Runtime wrappers that change behaviour here** (none replace an `x*` or `ink*` function directly):
- `announce` (7131): duration capped at 2.2 s and sub-caption dropped. This affects the `xInit` and `xAwaken` banners.
- `updateHUD` (4615 co-op team; 7176 action button label and aria from `xActionLabel`/`xControls`; 7672 boss hint).
- `hitPlayer` (4579 co-op elimination).
- `leaveVehicle` (4581: a client sends an action instead).
- `addScore` (4582 co-op team extra life).
- `placeAtEntry` (4583: co-op revive and offsets, then overridden by `xRescuePlayer`).
- `update` (4547 co-op, 6986 Dev, 7137 gift auto-pick after 10 s, 7648 Gauntlet modal).
- `updateItems` (4566), `updateEnemies` (4564).
- `offerSponsorGifts` (7135).
- `pollPadMenu` (8818: Y during the rule card).
- `devStart` (7325, 7646, 8814).
- `render` (6994, 8948 client pose).

**11.4 Hidden couplings:**
- `X_IDS` index ↔ `X_BOSSES` (2118) ↔ `xWave` types (2182) ↔ `X_ENEMY_THEME` (`floor(i/3)` over the `X_SPECS` key order).
- `COOP_FIELDS.enemies` has the `xAge…xVY` block last and is sliced by marker name (3979-3986).
- `xSnapshotValid` hard-codes the shapes `xInit` produces.
- Callees reassign the global lists `enemies`, `enemyBullets` and `bullets` while callers loop over the old arrays (source of B3).
- The global `p` is swapped by `coopWith`; many functions default `owner = p.pid`.

**11.5 Co-op snapshot check (`xSnapshotValid`, 2374-2387; called at 4102):** returns true for non-X rooms. Otherwise it requires:
- the world id equals the current room; `time` finite and ≥ 0; `ready` finite; `stage` in the four stages; `stats` present;
- array caps: grid 153, bombs 24, blasts 16, traps 3, paint 420, pads 3, rocks 24, salvage 40, satellites 3, cars 6, bags 9;
- all stats keys finite and ≥ 0;
- exact powder geometry (17/9/48/72/64, integer `gridVersion`, 153 cells with values 0..3);
- exact paint geometry (28/15/32/32/40, 420 cells with values 0..2, 5 stencils with x and y, 3 pads);
- haunted: 3 traps; train: 6 cars and 9 bags;
- numeric fields on bombs, traps, pads, rocks, salvage, satellites and cars;
- bomb and blast cells integers in [0, 153);
- bags with numeric id, car and offset, a valid kind and an existing car;
- every player: `xCD`, `xVX`, `xVY`, `xTether`, `xCargo`, `xDashT` finite; `xCargo` an integer 0..3; `xSwingIds` at most 150 integers; `xDashAim` finite when dashing; `xLeap` fields finite with `t ∈ [0, 1]` and an existing car.

It does not check `paintVersion`. Network enemy fields are the common set plus `xAge xPhase xPause xWeak xHeld xCapture xHitCD xCar xOpen xWindup xVX xVY`. Bullet rows include `inkKind` and `weaponKind`.

## 12. Bugs, oddities, improvements

**Confirmed bugs:**

| Id | Bug | Proof | Fix for the rebuild |
|---|---|---|---|
| **B3** | Player bullets survive a boss kill made by a bullet | 2029 `bullets=advance(bullets,false)` reassigns after `xDamageEnemy → xDefeat → xFinish → clearWave` set `bullets=[]` (2020, 2112, 2130, 1090). The survivors fly through intermission and exit (3109), keep painting in Paint and can break leftover Drift rocks. | Room clear sets a flag or clears lists at a defined point after the bullet system. Test: kill the boss with a bullet while others are in flight, then assert no player bullets remain. |
| **B1** | The Paint secret (THE BACKLOT) cannot be earned | Stencil 5 at (480, 488) is cell 406 in the last row; its lower neighbour 434 lies outside the 420-cell array (1899, 2126, 1839). At most 4 murals count, but the rule needs `murals === 5` (2399). | Move stencil 5 up a row (e.g. y 456), or treat off-grid neighbours as not required. Test that all 5 can be revealed. |
| N1 | SPLAT DUALIES are never available in Paint; SPLAT ROLLER only at the start | Supply type index `k = floor(time/10)`: `k % 3 === 0` gives a shield, else `INK_DROPS[k % 6]`, so the index is only ever 1, 2, 4 or 5. Index 0 (rocket) and 3 (rapid) never drop (2201). The only other ink pickups are the 3 at entry (slosher, roller, charger). | Rotate the weapon drops with their own counter over all six. |
| N2 | Drift walls often trap the player instead of bouncing | 1974 flips `xVX *= -.7` every step the player is within r of a wall, with no direction check, and nothing pushes the player out; the clamp (2586) only stops them at the bound itself, so they can sit inside the 10-unit band. Whether a hit bounces depends on how deep the step lands: in a verifier simulation of a 150 u/s hit on the left wall with no input, about two thirds of entry offsets bounced cleanly after 1 flip, and the rest flipped every step until the velocity decayed to 0 with the player stuck at x ≈ 21. Escaping from rest while holding away takes 0.02 s (at x 21.9) up to 2.0 s and 119 flips (pressed against x 12). The original draft's "117 flips / 1.4 s" figures are single cases of this range. | Reflect only when moving into the wall, and push the player out to `bound ± r`. |
| N3 | The Director armor rule is mostly bypassed | `xBullets` paints team 1 (disk r48 at the hit point) before `damageEnemy` (2019 → 2020), and the charger and roller paint before damaging too, so the cell under the Director is usually teal at the moment of the check (2100), even though the Director repaints pink r55 every step (2150). | Test the cell's team as it was at the start of the step, or before the shot's own paint. |
| N4 | Pink enemies always get the 1.35× "on pink" speed | Each paints a disk of radius ≥ 20 at its own position, and its own cell centre is within 22.6 < 36, before checking its cell (2154). | Check the cell before painting, or make the speed rule intended. |
| N5 | The boss-entry banner caption is always `PHASE CHANGE / GET READY` | `xAwaken` sets `spawn = 1.1` and then calls `xBossHint(chief)`, which returns that text whenever `spawn > 0` (2118, 2122, 2135). The `THE FINAL ACT` sub-caption is dropped by the announce wrapper (7131). | Use the boss's real hint and decide whether to keep the sub-caption. |
| N6 | The 2.5 s intro countdown never plays | The rule card always shows on first entry, and dismissing it sets `ready = 0` (1553). The controls line (2371) is only drawn underneath the card. | Either run the countdown after the card, or remove `ready`. |
| N7 | Releasing a tether is silent and does not refresh the HUD | It returns true at 2043, before the `click` sound and `updateHUD` at 2058. | Treat release like the other actions. |
| N8 | Rockets do not explode when they time out or leave the arena in these rooms | `xBullets` just kills them (2025); ordinary rooms splash at 80% (2961). | Pick one rule for all rooms. |
| N9 | Kills by enemy-planted bombs are credited to player 1 | `owner < 0 ? 0 : owner` (2071). | Give no credit, or credit whoever lit the chain; keep score attribution explicit. |
| N10 | High Noon enemies walk through crates | Train movement clamps to the car without calling `xMove` (2159). Bullets are still blocked. | Use the box collision. |
| N11 | The room world freezes while no player is alive | `xStep` returns when `xPlayers()` is empty (2195): bombs, traps, rocks, salvage, cars, spawns and supplies pause for the 0.85 s death animation, while enemies keep moving. | Separate "no target" from "no world step". |
| N12 | Room code keeps running after the room clears within the same step | Powder: `for(const b of [...x.bombs])` continues detonating after `xFinish` (2203), changing the grid and chain stats and adding chain score after `xSummary` was taken. The new blast is pushed to the emptied `x.blasts`, decays once in the same step, and then stays drawn frozen through intermission and exit, because blasts only decay inside `xStep`. Drift: salvage delivery and score continue in the same step. Haunted: the loop over the old `enemies` array continues after the Porter's capture, so another held ghost on a ready trap can still be captured and scored. `xSummary` is a copy, so none of this changes secrets. | Stop the room step once the stage is `clear`. |
| N13 | The return snapshot is shared, not copied | 1906 `Object.assign(x, xReturn)` shares arrays; `inkEnter`'s disk (1701) then writes into the saved `xReturn.paint`. | Deep-copy when restoring. |
| N14 | Box push-out can teleport through a wall | 1970 chooses the side from the movement sign (the position is used only when that axis's delta is 0), and always resolves the x axis first. An actor that already overlaps a box and moves away from its near side lands on the far side. This is reachable in normal High Noon play: a vault's flight (1965-1967) returns before any box test, and the landing point is clamped only to the car inset by 20, which overlaps both crates on every car, so a player can land inside a crate and the next step pops them out along x, through the crate if they are moving the other way. It also happens after a Dev teleport or a co-op correction. | Push out along the minimum overlap, and reject or nudge vault targets that overlap a crate. |
| N15 | The charger loses its charge on an early release | A release within the .18 s fire interval: `inkSingle` returns on `fireT > 0` (1717), then `inkPlayerTick` zeroes the charge (1745). | Keep the charge until the shot can fire. |
| N16 | The compact HUD in Paint hides the weapon timer | `inkHUD` (1750) overwrites `specialWeaponLabel()`'s seconds with the bare name. | Show the time. |
| N17 | The Collector's pull starts during its 1.2 s pause into phase 3 | 1951 checks only `xPhase === 3`, not `xPause`. (The spawn delay is not affected: the boss spawns in phase 1.) | Gate the pull on the boss being active. |

**Dead code:**
- Perk branches in Paint and the X rooms: the perk-E loop 1713, the perk-B stored label 1749-1750, every `level > 1` term (1705, 1729, 1734, 1736, 1738, 1995). Starting perks are off in themed rooms, so `currentPerk()` is null and `specialistLevel()` is 1.
- The Director branch in `xEnemyAttack` (2175) and the Paint branch in `xDrawActor` (2321, 2332).
- The `'wipe'` damage kind (2099, 2102).
- `xVX` and `xVY` on enemies.
- Door-warning side effects of `xSpawn`.
- `release && slot.type !== 'laser'` (1713).
- All co-op branches in these rooms, because they are practice-only and solo.

**Other oddities:**
- `paintBest` is the share at the kill, not a best.
- Bond ids use `bags.length + 3`.
- Boss phase changes delete every enemy bullet in the room.
- Hostile bullets stop at Powder bombs without lighting them.
- The brella guard does not stop roller sweeps.
- Weak ghosts are completely harmless for up to 7 s.
- Dev "finish room" writes `bossDead:true`, which can satisfy secret rules in Dev.
- Pickups need line of sight to be collected.
- The minigun hitscan and flame both interact with surfaces, and flame surface damage is a flat .6.

**Improvements for the rebuild** (keep every feature and the game-show tone):
1. **One plug-in folder per room** (`rooms/powder/`, and so on) using the contract in the rewrite map §2.4. Move the per-room `x.id` branches (about 15 functions) into hooks: enter, step, leave, enemy update, damage filter, bullet contact, action, objective, HUD, secret, dev actions, view.
2. **Shared kit:** grid cells and ray tests; boss-in-thirds phases (cap, pause, bullet clear, `PHASE n`); a wave runner (`[regular, heavy]`, count, interval, cap); carry-and-deliver (Drift salvage, and High Noon bags as a variant); a weaken-then-capture helper.
3. **Determinism:**
   - Queue the room action as an input-frame press, not a keydown call.
   - Use named random streams: drops, shooter spread and enemy speed jitter.
   - Replace `Math.sin/cos/atan2/exp/hypot` with `core/exact-math`.
   - Replace `hitIds` Sets with arrays of ids.
   - Keep `inkBurst`'s deterministic pattern as a presentation effect.
4. **Fix every bug above.** Add scenario tests per room (objective → awaken → 3 phases → finish → secret met), plus regression tests for B1, B3, N1, N2, V1 (no pickup spawns inside a box) and V2 (no dash state survives a clear).
5. **Make the room-defining numbers tunable,** declared next to each room: fuse 2.2, chain reach 5, blast damage 24, armor multipliers, weak threshold 20% and 7 s, trap 33/.5/2.5, press 48/4 s/.15 decay, dash 540×.32, drift thrust 510, damping .18 and cap 1.55×, vault .38 s and 210 reach, car sway 57, and so on.
6. **Readability for players:**
   - Show the Foreman's armor state and the Director's "exposed" state.
   - Show press progress in the HUD.
   - Count revealed murals live.
   - Blink expiring Paint pickups like the others.
   - Draw doors in Paint.
   - Respect `fx` for the tether jitter, fuse flicker and ghost wobble.
7. **Data hygiene:** derive `xSnapshotValid` limits from the state declarations; store the boss list and wave types per room, not as parallel arrays; give bonds normal ids.

## 13. Verifier additions

An independent check against legacy lines 1675-2403, plus the outside call sites the spec cites. More than 40 numbers and claims were checked against the code. These include every `X_SPECS` row, the `INK_WEAPONS` table and firing models, the Powder grid (regenerated by script: it matches the ASCII map, with 42 bricks and 24 pillars), the paint cell indexes (stencils 226, 65, 74, 249 and 406; presses 117, 135 and 322), the bag ids, the rock ring, the car geometry, boss phase caps, wave and supply rules, trap and press timings, the Dev schema lines in section 10, and the proofs for B1, B3 and N1-N17. The in-place corrections are: the Squid Roll distance (3.7), `circuitNext` and the Dev tour door (3.1), practice using saved Dev values (3.13), and bugs N2, N12, N14 and N17 (12). The additions follow.

### 13.1 New bugs

| Id | Bug | Proof | Fix for the rebuild |
|---|---|---|---|
| **V1** | Room-clear prize pickups can spawn inside a Powder block and can never be collected | `clearWave` (1095) spawns tv, cash, gold and cash at `player ± (100, 70)` with no wall check. In these rooms both the magnet and the pickup itself need `xVisible(item, player)` (3071-3072, co-op 4568-4571). A ray that starts inside a box gets `xRayRect` t = 0, so the item is never visible. A verifier Monte Carlo over the post-Foreman Powder grid puts 22% (pillars only) to 41% (no bricks destroyed) of these pickups inside a block. The same can happen in Haunted's furniture and Paint's crates, less often. High Noon enemies walk through crates (N10), so their gold or shield drops can also land inside a crate. `xFinish` moves only the sponsor gifts clear of walls (2131). | Spawn pickups only at `xPositionSafe` spots, for example with a spiral search from the chosen point. |
| **V2** | A Squid Roll that is still running when the room clears never ends | `xFinish` resets `xTether`, `xLeap`, `xVX` and `xVY` but not `xDashT` (2129). `xMotion` counts `xDashT` down only in the combat phase (1948), but `xMove`'s paint branch (1976) has no phase check. Through intermission and exit, the player is still drawn as a squid (1782), paints a teal r30 disk wherever they walk, and cannot charge the Splat Charger (`inkPlayerTick` needs `!xDashT`, 1745). Walking works normally. This lasts until the player leaves Paint. It happens when bullets already in flight, or Dev "finish room", kill the Director during the .32 s dash. | Zero `xDashT` in the finish routine, and gate dash painting on the combat phase. |

### 13.2 Mechanics and interactions not stated above

- **Enemy bombs hurt enemies too.** `xDetonate` damages every enemy in the blast cells whatever the bomb's owner (2071). A Fuse runner's own bomb can hit other enemies, and the Foreman takes full 24 `'powder'` damage from any blast that covers his centre cell, including his own bombs. Only the enemy's centre cell counts (`xCellAt(e)`), so the r38 Foreman is hit only when that cell is in the blast. Enemies and players outside the grid's area (x 72-888, y 64-496) are never in a blast.
- **Hostile bullets hit slightly harder here.** `xBullets` hits players at `q.r + b.r`. Ordinary rooms use `q.r + b.r - 2` (2961), so enemy shots are 2 units wider in these rooms. Collision is also swept along the path instead of tested at the end point. Out-of-bounds tests use the exact `BOUNDS` (ordinary rooms allow ±5). X rooms also skip the timeout spark (`C.gold`) and the rocket smoke trail of ordinary rooms.
- **Drift thrust ignores speed bonuses.** The per-step thrust `510·dt` is constant. Only the speed cap (`speed × 1.55`, where speed includes `player.speed` and the sponsor speed bonus) scales.
- **The capture timer is kept across a release.** `xCapture` is zeroed only when the holder is gone (2209) or the ghost is off a trap. It is not zeroed on a manual release (2043) or on the 210-unit leash release (2211). If a ghost is released while on a trap and grabbed again (after the .2 s cooldown) while still on a ready trap, the timer resumes and the capture needs less than .5 s more.
- **`xSwingIds` counts enemies that took no damage.** The id is pushed after `damageEnemy`, whether or not the hit landed (2212). Freshly spawned enemies (`spawn > .34`) and the Porter during its 1.2 s phase pause count toward `swingBest` and the Haunted secret's "4 enemies".
- **Paint enemies fade in at a flat alpha.** A spawning Paint enemy is drawn at a constant .55 alpha (1790), not with the pulsing formula of `xDrawActor`.
- **The non-Paint player flicker uses room time.** `xDrawPlayer`'s invulnerability flicker and the Drift thrust flame use `x.time` (2353, 2355), which stops outside combat, so both freeze during intermission and exit.
- **Continue in these rooms.** `continueGame` (1333) sets the weapon to `'spread'` (SLOSHER in Paint), removes every enemy within 160 except X bosses, and calls `xRescuePlayer`. It paints no new teal disk under the player.

### 13.3 Dead code not listed above

- The `b.type === 'tossed'` branch in `inkDrawEffects` (1848) draws thrown weapons for perk B's throw (1141). Perks are off in themed rooms, so it never runs.

### 13.4 Menu guide text (`X_MENU_THEMES`, 2389-2393, verbatim)

The guide overlay shows these strings (built into the menu at 8236). Kinds and rule titles are in section 5. The clue strings for the secret rules are recorded verbatim in `circuit.md`. The rule cards and context prompts are recorded in `rulecards-entrance.md`.

**Powder Keg** (`powder`, title `POWDER KEG`, colour `#ecad75`)
- Intro: "Turn an industrial playground into one enormous chain reaction. Open three powder magazines, then demolish the Foreman."
- LIGHT THE FUSE: "Place up to three bombs. Shoot a fuse to detonate early. Blasts travel in four directions, stop at solid pillars, and break the first brick they reach."
- REBUILD THE ARENA: "Chain bombs and TNT barrels together. Open all three marked magazines to summon the Foreman. Keep an escape route clear."
- BREAK THE FOREMAN: "Your bombs tear through his armor. His planted bombs can join your chains. Survive all three phases."
- Controls: "T, gamepad Y, or BOMB places a bomb. The fuse lasts 2.2 seconds. Bomb blasts can hurt you and teammates. Starting perks are disabled in themed rooms; earned sponsor stats stay active."

**Haunted Hotel** (`haunted`, title `HAUNTED HOTEL`, colour `#b1d9bd`)
- Intro: "Check into the Aster Hotel. Weaken its residents, drag them into traps, and send the Night Porter to his final checkout."
- WEAKEN A SPIRIT: "Your guns make ghosts vulnerable. When TETHER appears, use the room action to grab a nearby spirit."
- SWING AND CAPTURE: "Aim to swing the spirit through other enemies. Lead it onto a glowing floor trap and hold it there. Use the action again to release it."
- FINAL CHECKOUT: "Capture nine spirits to wake the Night Porter. Break all three phases, weaken him, then drag him into a trap."
- Controls: "T, gamepad Y, or TETHER grabs a weakened spirit within 200 units. Move and aim to guide it. Traps recharge after a capture. Starting perks are disabled in themed rooms; earned sponsor stats stay active."

**Paint the Town** (`paint`, title `PAINT THE TOWN`, colour `#f184b1`)
- Intro: "Make a mess with Splattershot, Splat Dualies, Slosher, Splat Charger, Splat Roller, Inkbrush and Splat Brella. Claim the presses and stop the Colour Director."
- SHOOT TO PAINT: "Splatoon ink weapons paint the floor teal. You move 35% faster on your ink. The pink team paints back with ink weapons of its own."
- CLAIM THE PRESSES: "Paint beneath each of the three circular presses and stand there for four seconds to claim it. Use Squid Roll from your ink to cross danger. A Splat Roller lays a wide lane; the charger inks a long line."
- COLOUR THE DIRECTOR: "Claim all three presses to summon the Director. Paint beneath it to expose its armor, then defeat its three phases."
- Controls: "T, gamepad Y, or SQUID ROLL launches from your teal ink toward your aim. Recharges in 3.5 seconds. Hold fire to charge the Splat Charger; release to shoot. Ink weapons replace your usual guns here; your usual loadout returns in ordinary rooms unless you die. Starting perks are disabled in themed rooms; earned sponsor stats stay active."

**Star Drift** (`drift`, title `STAR DRIFT`, colour `#91bedc`)
- Intro: "You are the smallest thing in a graveyard of spacecraft. Coast, brake, and turn drifting wreckage into cover or a weapon."
- THRUST AND COAST: "Movement adds thrust. You keep drifting after releasing the controls. Firing nudges you backwards. Bounce off wreckage and the arena field."
- BRING IT HOME: "Shoot wreckage to break out salvage. Carry up to three pieces and deliver them to the central receiver. Brake to stop and pull nearby salvage toward you."
- FACE THE COLLECTOR: "Deliver twelve pieces to wake the Collector. Shoot its three orbiting shields, then break the core through three phases. Beware its final gravity pull."
- Controls: "T, gamepad Y, or BRAKE stops your momentum and pulls nearby salvage. It recharges in 3.5 seconds. Aim and fire normally. Starting perks are disabled in themed rooms; earned sponsor stats stay active."

**High Noon** (`train`, title `HIGH NOON`, colour `#deb679`)
- Intro: "The million-dollar mail run is under attack. Fight across moving roofs, steal the mail back, and crack the Golden Engine."
- RIDE THE ROOFS: "Blue mail carriages move alongside your train. Cover, enemies, and loot move with them. Wooden walkways join your three main cars."
- MAKE THE JUMP: "Aim at another carriage and vault onto its roof. Recover all three mail bags. Gold bonds reward a more thorough search. Walking off a roof costs a hit."
- CRACK THE ENGINE: "Recover the mail to summon the Golden Engine. Dodge its volley, then shoot the boiler while it glows. Break all three phases."
- Controls: "T, gamepad Y, or VAULT jumps toward another roof in your aim direction. It recharges in 1.1 seconds. Keep moving and shooting during the heist. Starting perks are disabled in themed rooms; earned sponsor stats stay active."

Guide text that does not match the code: Star Drift's "Bounce off wreckage and the arena field" holds only in part, because of N2. Paint's "your usual loadout returns in ordinary rooms unless you die" holds, via `themeOriginal` (see 3.10).
