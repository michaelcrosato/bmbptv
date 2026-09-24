# Reference: sim (legacy `legacy/js/game.js` 2764-3162)

## 1. Purpose

The core per-step simulation of the ordinary game: the fixed step order (`update`), player movement, ordinary enemy AI, enemy and player bullets, splash damage, The House (final boss) attack logic, pickups, effects upkeep, vehicles (boarding, driving, leaving, timers), sponsor gifts after a room clear, perk timers, host quips and kill crediting.
Themed rooms plug in through `isX()/isHalo()/isGauntlet()/isTilt()/isRobotron()/isGeoEnemy()` branches inside these functions; their own logic is out of scope here (their specs own it).
In the rewrite this area maps to `sim/step/step-order.ts` plus `sim/players`, `sim/enemies`, `sim/bullets`, `sim/pickups`, `sim/effects`, `sim/vehicles`, `sim/broadcast` (host lines), `sim/team` (co-op parts) and the plug-in room `rooms/house` (The House boss).

## 2. Line index

All line numbers are `legacy/js/game.js`. "In range" = 2764-3162.

| Sub-feature | Lines | Notes |
|---|---|---|
| Host quip picking `pickHost`, `hostLine` | 2765-2779 | tables `HOST_LINES` 959-960, `HOST_POOLS` 961-966, `hostDeck` 967 |
| Kill crediting `creditEnemy` | 2780-2789 | vehicle first-sighting lines in `spawnEnemy` 1070-1074 |
| Instant-hit ray tests `rayCircle`, `rayWallDistance` | 2790-2802 | used by the minigun (1350-1382) and rooms |
| Boarding `boardVehicle` | 2803-2811 | `VEHICLE_TYPES`/`VEHICLE_STATS` 932-937 |
| Leaving `leaveVehicle` | 2812-2818 | |
| Sponsor gift offer `offerSponsorGifts` | 2819-2829 | `BOOSTS` 940-949, `BONUS_TIERS` 950, odds 951-956, `SPONSORS` 958, layout 7303-7306 |
| Sponsor gift choice `chooseSponsorGift` | 2830-2843 | `grantGiftStat` 396-401, `extendWeaponGift` 456-467 |
| Bonus rows / HUD / pause boost panel | 2844-2848 | `bonusText`/`giftDetail` 468-469 |
| Per-step upkeep `updateExpansion` | 2849-2857 | gifts, flames, shot lines, vehicle timers, abandoned vehicles |
| Enemy shot `emitBullet` | 2859 | |
| `updatePlayer` (timers, respawn, title demo, input, fire) | 2860-2865 | |
| `stepPlayerMovement` (shared with co-op guest replay) | 2866-2888 | |
| Spatial grid `grid`, `gridKey`, `buildGrid`, `nearby` | 2889-2892 | |
| `updateEnemies` | 2893-2956 | common 2895-2912; jeep/heli 2913-2924; gunner/tank 2925-2935; runner/zombie 2936-2937; mine 2938-2941; separation + move 2942-2948; smoke 2949; contact 2950-2953 |
| `splash` (area damage) | 2957 | |
| `rocketBlast` | 2958-2960 | |
| `updateBullets` (player then enemy bullets) | 2961-2963 | |
| House ram end point `houseChargeEnd` | 2964-2971 | |
| House cannon volley `fireHouseVolley` | 2972-2978 | |
| House core pulse `fireHousePulse` | 2979-2988 | |
| `updateBoss` (The House) | 2989-3065 | intro 2992; phase 1 3005-3015; phase 2 3016-3031; phase 3 3032-3052; drift 3053-3057; contact 3058-3059; reinforcements 3060-3064 |
| Pickup category sets | 3066 | `NON_PRIZE_PICKUPS`, `GAUNTLET_PICKUPS`, `G_RANGED` (used by other areas) |
| `updateItems` | 3067-3075 | |
| `updateEffects` | 3076 | particles, floaters, explosions, hazards, shake/flash, banner, caption, doors |
| `updatePerkTimers` | 3077-3088 | |
| `update` (the fixed step) | 3089-3162 | phase switch 3114-3161: intro 3115-3118, combat 3119-3128, transition 3130-3133, bonus 3134-3142, bossIntro 3143-3144, boss 3145-3147, bossDeath 3148-3157, jackpot 3158-3160 |

Called code that this area depends on (outside the range, owned by other specs but needed to reproduce the feel):

| Item | Lines |
|---|---|
| Constants `TAU`, `STEP=1/60`, `BOUNDS={l:12,r:948,t:22,b:538}`, `INVULNERABILITY_SECONDS=6`, `VEHICLE_ENTRY_PROTECTION_SECONDS=1.5`, `EXTRA_LIFE_SCORE=250000` | 15-17 |
| Colours `C` | 21 |
| `clamp`, `rnd`, `irnd`, `dist`, `norm` | 22 |
| `ENEMY_FIRE_SCALE=.75` | 363 |
| `HOUSE_PHASES`, `HOUSE_PHASE_BREAK=1.8`, `houseTempo`, `houseTell` | 365-373 |
| `TACTICAL_ROLL_*`, `PERK_PULL_*` | 345-346 |
| `bonusValue`, `pickupRange` | 382-391 |
| `ENEMY_SPECS` (hp, speed, radius, value) | 6297 |
| `spawnEnemy` | 1061-1076 |
| `startWave`, `clearWave` | 1077-1098 |
| `startBoss` (House initial state) | 1135 |
| `grantInvulnerability`, `updateTimedProtection`, `timedProtection` | 1173-1187, 1172 |
| `spawnPickup`, `supply`, `collect` | 1219-1248 |
| `damageEnemy` (vehicle claim roll, drops) | 1249-1289 |
| `enterHousePhase`, `damageBoss` | 1290-1322 |
| `hitPlayer` | 1324-1331 |
| `explode`, `spark`, `decal`, `floatText`, `addScore`, `announce` | 1058-1060, 1039, 1038, 1033 |
| Frame loop | 8954-8958 |
| Wrappers of this area | 4547-4596, 6985-6992, 7134-7154, 7647-7657 (section 11) |
| Drawing of these entities | 3165-3171, 3194-3309, 3310-3409, 3411-3471, 2751-2754, 3483-3503 |

## 3. Mechanics

Units: world units (the arena is 960 x 560; playable `BOUNDS` x 12..948, y 22..538), seconds, radians. Every timer uses game time (`dt` of the step), so pause, hit-stop and briefings stop them.

### 3.1 Host quips (`pickHost`, `hostLine`)

- `pickHost(pool)`: per-pool deck in `hostDeck[pool]`. When empty, refill with the pool's keys shuffled by `sort(()=>Math.random()-.5)`, then `pop()`. An unknown pool name is treated as a one-key pool.
- `hostLine(key, force=false)`:
  1. Refused unless `HOST_LINES[key]` exists and `state.mode==='play'`.
  2. Unless `force`: refused if `state.t - state.lastHost < 7` or `state.t < state.hostQuiet` (`announce` sets `hostQuiet = t + duration + 1`).
  3. `audio.say(key, force)`. If refused by audio: when sound is on (`!muted && announcerVolume>0 && audio.ctx`) return false (nothing shown). Otherwise (muted, announcer at 0, or no audio context) show the text instead: `state.quip = state.caption = HOST_LINES[key]`, `quipT = captionT = 4.4`.
  4. `state.lastHost = state.t`; return true.
- Callers and triggers: every 11th kill (`state.kills % 11 === 0`) picks `zombies` pool for `z*` enemies else `streak`; vehicle first appearance per run (`spawnEnemy` 1070-1074: `jeep`, `helicopter`, `tankline`, forced); room clear `pickHost('gifts')` forced (1094); prizes (1234: rare prize forces `bigPrizes`, else `hostLine(pickHost('prizes'))`, falling back to `audio.say('prize')`); claim roll `boardReady` forced (1264); boarding `boarded` forced; vehicle destroyed `vehicleLost` forced.

### 3.2 Crediting a kill (`creditEnemy(e)`)

Runs once per enemy (`e.credited` guard). Order:
1. `state.kills++`, `state.chain++`, `state.chainT = 2.4`.
2. If `!e.claimable`: `recordBump('kills',1, recordPlayer(e.creditPid ?? p.pid ?? 0))` (lifetime record goes to the killer).
3. In play: every connected player's (solo: `p`) `record.stats.bestChain = max(bestChain, chain)`.
4. In play with a circuit: room record `kills++`, `chain = max`, `vehicles++` if a vehicle type, `air++` if helicopter, `fire++` if a `z*` type with `e.killedBy==='fire'` (these feed secret-room challenges).
5. Multiplier `mult = min(5, 1 + floor(chain/10))` (x1 for chain 1-9, x2 10-19, ... x5 at 40+; the 10th kill already scores x2). If it changed and in play: float `'x'+mult+' CASH'` at (p.x, p.y-44), gold, size 2, and sound `cash`.
6. `addScore(e.value * mult)` (also adds to the room record score; each 250,000 grants a life with float `EXTRA LIFE`).
7. In play, if `kills % 11 === 0`: `hostLine(pickHost(zombie ? 'zombies' : 'streak'))`.
- The chain resets in `update`: when `chainT` counts down through 0, `chain=0`, `mult=1`. `startWave` and `hitPlayer` (life lost) also reset chain and mult.
- Callers: `damageEnemy` on death (1269), boarding (2805), claim timeout (2902), themed rooms (2110, 5254, 5519).

### 3.3 Instant-hit ray tests

- `rayCircle(x,y,dx,dy,cx,cy,r)` with unit direction: `o = start - centre`, `b = o·d`, `c = |o|² - r²`. If `c <= 0` (start inside) return 0. `disc = b² - c`; if `< 0` return null. `t = -b - sqrt(disc)`; return `t >= 0 ? t : null`.
- `rayWallDistance(x,y,dx,dy)`: start with the BOUNDS diagonal `hypot(936,516) ≈ 1068.8`; for each axis with `|d| > .0001`, limit to the distance to that bound. Return `max(0, X room ? xRaySurface(x,y,dx,dy,d,2).t : Gauntlet ? gRay(x,y,dx,dy,d) : d)`. The world bounds do not change with camera zoom or rotation.

### 3.4 Vehicles

Stats (`VEHICLE_STATS`, 932-937):

| type | label | enemy hp | enemy speed | r | value | player drive speed | player gun |
|---|---|---|---|---|---|---|---|
| jeep | JEEP | 7 | 92 | 18 | 700 | 230 | rapid |
| helicopter | HUEY | 8 | 104 | 18 | 850 | 285 (with inertia) | minigun |
| tank | TANK | 9 | 37 | 18 | 700 | 185 | rocket |

(`ENEMY_SPECS` at 6297 repeats the enemy hp/speed/r/value; `spawnEnemy` reads `ENEMY_SPECS`.)

Becoming boardable (in `damageEnemy` 1256-1266): the first time a vehicle enemy survives a hit with `hp <= dv('vehicle.band',2)`, one roll (`claimRolled=true`, never repeated; a lethal hit gets no roll) succeeds with chance `dv('vehicle.chance',.10)` in play mode. On success: `claimable=true`, `claimT=14`, `lock=false`, `tell=0`, burn cleared, `hp = max(1, ceil(hp))`, forced host line `boardReady`, float `KEYS INSIDE` (cyan) at y-44, sound `power`.

Claimable vehicle (each step in `updateEnemies`, before burn and AI): `claimT -= dt`. It does not move, shoot or collide, cannot be damaged (`damageEnemy` returns), is skipped by bullets and separation, and does not count in `hostileCount()` (a room can clear with it present). If the player (co-op: nearest living player without a vehicle) is on foot, alive, and `dist < e.r + p.r + 9` (= 37 on foot) → `boardVehicle(e)`. Else when `claimT <= 0`: dead, credited (score and kill, but not the lifetime record kill), decal 1, grey spark (`#828879`, 8, 50). Boarding stays possible during intermission/exit phases (enemies still update there) and the vehicle then carries through doors; a room change drops unboarded claimables (`enemies=[]`).

`boardVehicle(e)` (refused if `e.dead`, not claimable, player already in a vehicle, dead, or not in play):
- `e.dead=true`; `creditEnemy(e)` (value x mult is awarded on boarding).
- `p.vehicle = {type, hp: armor, maxHp: armor, ttl: dv('vehicle.time',60), entryInvulnT: dv('vehicle.entryProtection',1.5), entryInvulnMax: same, vx:0, vy:0, heading: e.heading, aim: p.aim, x: e.x, y: e.y, walk:0, flash:0, hit:0, shootT:1}` with `armor = dv('vehicle.armor',1)`.
- Player moves to the vehicle (clamped to BOUNDS), `p.r = 18`, `p.fireT = 0`.
- `recordBump('vehicles')`, sound `board`, forced host line `boarded`, spark cyan (25, 130), float `LABEL / n ARMOR` cyan at y-45, HUD refresh.

Driving: the vehicle replaces the player's gun with its own (`VEHICLE_STATS[type].gun`, at Specialist level 1), and special-weapon timers pause while driving (`tickSpecialWeapons` 441). Movement is in 3.6. While `entryInvulnT > 0` (`updateTimedProtection` decays it), `timedProtection(p)` blocks every hit. Hits against a vehicle (`hitPlayer` 1331): sound `hit`, `vehicle.hit=.08`, shake ≥4, gold spark (12,150); `--hp > 0` → `p.invuln=.6`; else `leaveVehicle(true)`. With the default armor 1, the first hit destroys the vehicle and ejects the player. A helicopter pilot is immune to enemy contact, mines and floor hazards (not to bullets or The House's body).

Ramming (in `updateEnemies` contact, ground enemies only, player not in a helicopter): if in a vehicle and `e.ramT <= 0`: `e.ramT=.25`, `damageEnemy(e, 2.5*(1+bonusValue('damage')))`; if the enemy survives (and is not claimable) the vehicle takes a hit. So in solo, ramming any 2-hp-or-less enemy (grunt, runner, mine, zombie, zombie hunter) is free; ramming a 3-hp gunner without a damage bonus costs the vehicle. In co-op enemy hp is multiplied by the connected player count, so with 2 players zombies (4 hp) already cost the vehicle, and with 3 players grunts (3 hp) do. The ram uses the damage bonus of the player `p` switched to for that enemy (the nearest), and a ram that drops an enemy vehicle into the claim band can make it claimable (then no hit). `ramT` is per enemy, so several enemies can be rammed in one step; with armor 1 the first surviving one destroys the vehicle and the ejection protection blocks the rest.

`leaveVehicle(destroyed=false)` (needs a vehicle and play mode): `old.entryInvulnT=0`, `p.vehicle=null`, `p.r=10`, `p.fireT=.16`, `p.invuln = max(invuln, destroyed ? 2 : 1.5)`.
- destroyed: decal 1, `explode(p.x,p.y,46)` (sound `boom`), forced host line `vehicleLost`, float `EJECTED / KEEP MOVING` cyan at y-40.
- voluntary (E key, gamepad B, room action button, or entering an X room / Ringfall which force it): push to `abandonedRides` `{...old, x:p.x, y:p.y, room:circuit.current, claimable:false, hp:0, maxHp:1}`, cyan spark (12,90), float `ON FOOT / TIMER RUNS` at y-32, sound `click`.
- HUD refresh.

Timers (`updateExpansion`, every step in every phase that reaches it, including transition and intermission): driven vehicle `flash`, `hit` decay; `ttl -= dt` unless `dv('vehicle.freezeTimer')`; `ttl <= 0` → `leaveVehicle(true)`. Each abandoned ride: `ttl -= dt` (same freeze switch); at `ttl <= 0`, if it is in the current room, `explode(x,y,46)` (visual + boom, no damage) and decal 1; removed either way. Abandoned rides can never be boarded again.

### 3.5 Sponsor gifts

`offerSponsorGifts()` (called by `clearWave` 1096 and the jackpot, 3159):
- `sponsorGifts=[]`, `giftChosen=false`.
- For each player (co-op: all `coop.players`, including disconnected): take the 8 `BOOSTS` keys, draw 3 distinct at random (splice). Each gift: `{type, tier: rollBonusTier(bonusValue('luck',q)), owner: q.pid ?? 0, index: 0..2, x:480, y:280, bob: rnd(0,TAU), lock:.9, sponsor: SPONSORS[state.round % 4]}`.
- `layoutSponsorGifts()` (7303): `x = 329 + index*151` (329, 480, 631), `y = 365` in Ringfall, `360` in Gauntlet, else `280`; `lock = .75` (overrides the .9); moved to a safe spot in Gauntlet (`gSafe` r22) and Ringfall (`hSafe` r23). In co-op every player's three gifts sit on the same three spots; each player sees only their own.
- Arcade wrapper (7134-7135): `state.giftChoiceLeft = 10`.

Tier roll `rollBonusTier(luck, random)`: cumulative percent from `bonusTierOdds(luck)`; returns tier 1-5.

Collection (`updateExpansion`): for each gift in order, `lock -= dt`; once `lock <= 0`, the collector is (co-op) a living player with `pid === owner` within 25 of the gift centre, or (solo) the alive player within 25. If found, `chooseSponsorGift(gift)` (co-op inside `coopWith(collector)`) and stop scanning this step (one gift per step, even if the choice was refused).

`chooseSponsorGift(gift)`, refused if: co-op guest, `phase !== 'intermission'`, `giftChosen`, gift not in the list, `gift.owner !== p.pid ?? 0`, or `gift.lock > 0`. Then:
1. `delta = grantGiftStat(type, tier)`: `amount = BOOSTS[type].tiers[tier-1] * (currentPerk()==='G' ? 2 : 1)` (perks are off in themed rooms, which also offer gifts through `clearWave`, so Double Deal does not double a gift taken there, and the label shows the undoubled value); `p.bonuses[type]` += amount (luck capped at 100; others rounded to 4 decimals); `bonusCount++`.
2. `state.prizes++`, `recordBump('gifts')`.
3. `ammo` or `specialization`: `extendWeaponGift(p,p,false,delta,type)` adds the new duration to the equipped, linked and stored weapon timers (and suspended themed inventories).
4. Remove every gift of this owner.
5. Spark in the tier colour (28, 150).
6. Label `'TIER '+tier+' / '+giftDetail(type,p,tier)` (e.g. `TIER 2 / +15% DAMAGE`). Local player: `announce(label, 'Your bonus lasts for this run.', '', 2.6)`; other co-op player: `coopEvent('notice', {text: name+' / '+label})`.
7. `audio.say('powerup', true)`, sound `power`, `audio.crowd()`.
8. If no gifts remain (whole team chose): `giftChosen=true`, room record `gift=true`, `phase = SECRETS[current] ? 'secretExit' : 'exit'`, `phaseT=0`, `circuit.doorLock=.6`.
9. `refreshBoostPanel()`, HUD refresh.

Timeout (arcade wrapper 7137-7150): while the phase stays `intermission`, gifts remain and none chosen, `giftChoiceLeft -= dt`; at 0 each seat (every player, even dead or disconnected) gets its first remaining gift (`personalGifts(q)[0]`, the leftmost) with `lock=0`. Dev action `gift` (6718) does the same for `sponsorGifts[0]`.

Effects of the stats (read elsewhere through `bonusValue(id,q)` = personal + legacy stacks): damage multiplies weapon damage and ram damage; rate divides fire interval; ammo adds seconds to special weapons; speed multiplies on-foot speed (not vehicles); prize multiplies prize payouts; specialization lengthens minigun time, adds spread pellets, laser width, rocket blast area; luck improves tier odds; magnet multiplies pickup pull range.

### 3.6 Player step (`updatePlayer`, `stepPlayerMovement`)

`updatePlayer(dt, demo=false)`:
1. If not demo and `state.lives <= 0`: return.
2. `updateTimedProtection(dt)`: pickup invulnerability `invulnerabilityT` and vehicle `entryInvulnT` count down (snap to 0 below 1e-7). When pickup invulnerability ends on a living player: float `INVULNERABILITY ENDED` gold at y-42, sound `shield`, a11y `Invulnerability ended.` (local player).
3. `fireT`, `invuln`, `shield` count down; `tickSpecialWeapons(dt)`.
4. If `deadT > 0`: `deadT -= dt`; when it reaches 0 with lives left, respawn: candidates (normal) (480,380), (220,290), (740,290), (480,170), (480,435); (Gauntlet) (480,420), (100,350), (860,350), (240,350), (720,350). Score each by the nearest enemy distance (cap 400) and the boss (`dist - boss.r`); take the first highest. Gauntlet `gSafe`, Ringfall `hSafe`, X rooms `xRescuePlayer`. `grantInvulnerability()` (6 s gold-star protection), gold spark (22,130). Return (no movement this step).
5. Title demo: `x = 480 + sin(t*.65)*250`, `y = 287 + sin(t*.97)*118`, `walk += dt*10`, moving; fire (demo mode) at the nearest enemy; `invuln = 999`; return.
6. `recordAlive(dt)`; `v = inputVector()`; `p.aim = v.angle`; no firing while rolling; Paint `inkPlayerTick`, Ringfall `hPlayerTick`.
7. Move: `recordBump('distance', moved)` where `moved` = co-op host for a guest (`pid ≠ 0`): `coopMoveHost(dt,v)` (replays each queued guest input with `stepPlayerMovement(STEP, input)`; extra queued steps also advance the roll timer); else `stepPlayerMovement(dt,v)`.
8. Fire: if `v.firing` and phase in `combat, boss, intro, bossIntro` → `firePlayer(v.angle)`.

`stepPlayerMovement(dt, v, {worldEffects=true})` (the one integrator used by the host, the host's replay of guest inputs, and guest prediction via `coopPredict` 4187-4195 with `worldEffects:false`):
1. `p.aim = v.angle`.
2. Vehicle: `speed = dv('vehicle.<type>.drive', stats.drive)`.
   - Helicopter: target velocity `(v.mx, v.my)*speed`; change toward it by at most `limit = (|v| > .04 ? 720 : 900) * dt` (accelerate 720 u/s², brake 900 u/s²); `d = vel*dt`.
   - Jeep/tank: velocity = input x speed instantly.
3. On foot: `speed = (phase bonus/secretBonus ? 280 : dv('player.speed', p.speed=205)) * (1 + bonusValue('speed')) * (Gauntlet ? gHero().speed : 1)`. X rooms use `xMotion`; else `d = v.m * speed * dt`.
4. Tactical roll (`rollT > 0`): `d = (cos, sin)(rollAim) * 560 * dt`, replacing all of the above.
5. Apply: X rooms `xMove(p,dx,dy,dt,worldEffects)`, Ringfall `hMove`, Gauntlet `gMove`, else add. Tilt `tPushFromBumpers(p)`. Then `clampPlayerToRoom()` (BOUNDS). A vehicle loses its velocity on any clamped axis.
6. `p.moving = hypot(d) > .03`; if moving `walk += dt*13`, vehicle `heading = atan2(dy,dx)`, vehicle `walk`.
7. Vehicle `x, y, aim` follow the player. Return the distance moved.

Input vector (`inputVector` 8896): see section 7. Movement is normalised to length ≤ 1 and rotated from screen to world (`worldVector`).

### 3.7 Spatial grid

`grid` is a `Map` from `"cx,cy"` (cell = `floor(coord/52)`) to arrays of non-dead enemies (claimables included, boss excluded). `buildGrid()` clears and refills; `nearby(x,y)` returns the 3x3 block of cells (covers at least 52 units in every direction). Rebuilt at the start and end of `updateEnemies`, and by rooms/dev after they move or spawn enemies (5404, 5493, 5732, 6247, 6706, 6720, 6731). Used for bullet hits, enemy separation and room code (643, 4878, 5271, 5559, 5592, 5607, 5950).

### 3.8 Ordinary enemies (`updateEnemies(dt, demo)`)

Spawn (`spawnEnemy` 1061): at door `d` (`doors` 339: spawn points N (480,34), E (936,280), S (480,526), W (24,280)), offset `rnd(-25,25)` along the wall; `hp = baseHp * coopHealthScale()` (connected players, or dev `test.healthScale`); `speed = base + rnd(-6,6)`; `shootT = rnd(1.2,2.1)`; `spawn = .55`; `seed = rnd(0,TAU)`; `heading = aim = angle to (480,280)`; `mineT=-1`; door `timer=.8`, `warn=.35`. Placed enemies (room editor) have `spawn=0` and a set facing.

Spawn protection from `e.spawn` (counts down from .55): `damageEnemy` itself returns while `spawn > .34` (first .21 s), so every damage source is ignored then (bullets, minigun, flames and burn ticks, splash, rams); bullets, the minigun ray and flames also skip such enemies as targets (so a bullet is not used up on them). Only a wipe gets through, because it sets `e.spawn=0` first. Contact damage needs `spawn <= .1` (first .45 s harmless); shooting needs `spawn <= 0`.

Per enemy per step, in order:
1. Skip dead. Co-op host: `coopSwitch(coopNearest(e, e.claimable))` so `p` is the nearest living player (for a claimable vehicle, the nearest one without a vehicle; if none, the local player).
2. `hit`, `spawn`, `ramT` count down; `walk += dt*speed*.16`.
3. Claimable vehicle: see 3.4, then next enemy.
4. Burn (`burnT > 0`): `burnT -= dt`; `burnTick -= dt`; at `<= 0`: `burnTick = .2`, `damageEnemy(e, burnDmg*.2, false, 'fire', burnOwner)` (burnDmg is per second; `z*` types take 1.5x fire damage in `damageEnemy`); stop if it died or became claimable. Orange ember spark (`#ffad55`) with probability `dt*12` per step.
5. Dev `sim.freezeAI` (not in the demo): skip the rest.
6. Room enemies hand off and skip the rest: X rooms, Ringfall, Robotron, Tilt, Gauntlet, Geometry.
7. `dx,dy` = player - enemy, `len = hypot || 1`, `aim = atan2`. Default velocity: unit vector toward the player at `speed = e.speed`.
8. Type behaviour (table below).
9. Separation: for each `other` in `nearby(e)` (grid from the start of the step), skipping self, dead, claimable, and the other air layer (helicopters separate only from helicopters): `min = e.r + other.r + 2`; if `0 < d < min`, push `75 * (min-d)/min` along the away vector (summed into `sx, sy`).
10. Move: Gauntlet `gMove(e, (v*speed+s)*dt)`; else `x = clamp(x + (vx*speed+sx)*dt, 10, 950)`, `y = clamp(y + (vy*speed+sy)*dt, 18, 542)`.
11. Damaged vehicles (`hp < 40%` of max) emit grey smoke (`#839082`, size 5, rising, life .6) with probability `dt*8`.
12. Contact (uses `len` from before the move): if `len < e.r + p.r`, `spawn <= .1`, not the demo, the enemy is not a helicopter and the player is not in a helicopter: vehicle ram (3.4), or on foot `hitPlayer()`.

After the loop: remove dead enemies, rebuild the grid.

Ordinary enemy table (base values from `ENEMY_SPECS`; effective fire intervals divide by `ENEMY_FIRE_SCALE=.75`):

| type | name (Dev) | hp | speed | r | value | movement | shots |
|---|---|---|---|---|---|---|---|
| grunt | Grunt | 1 | 67 | 11 | 100 | straight chase | none |
| runner | Runner | 1 | 114 | 9 | 150 | chase + weave: add perpendicular `sin(t*5+seed)*.28` | none |
| gunner | Gunner | 3 | 53 | 12 | 300 | `len >= 215`: chase; `125 < len < 215`: orbit at `sin(seed+t)*.5` of speed (can reverse); `len < 125`: back off at .4 | lock `.48 s` before firing (speed x.32 while locked, aim frozen, tell line drawn); 1 `normal` shot at 170; next `rnd(1.5,2.4)` → every 2.0-3.2 s |
| tank | Tank (boardable; Dev name `Tank`) | 9 | 37 | 18 | 700 | as gunner with reach 255 | lock .48 s (x.32); 3 `big` shots at aim + [-.18, 0, .18], speed 140; next 2.5 → every 3.33 s |
| jeep | Jeep (boardable) | 7 | 92 | 18 | 700 | `side = sign(sin(seed))` fixed per jeep. `len < 251`: circle the player (perpendicular); `len < 126`: also back off .7. The body turns toward the wanted direction at `min(1, dt*3.7)` of the angle gap per step and always drives along its heading | lock .45 s (speed x.5); 2 `normal` shots at aim ± .06, speed 185; next 2.05 → every 2.73 s |
| helicopter | Helicopter (boardable) | 8 | 104 | 18 | 850 | as jeep with reach 254 (circle under 309, back off under 184), moves directly (no turning limit); nose turns toward the player at `min(1, dt*2.4)`; speed x `(.78 + .22*sin(t*1.4+seed))` (0.56-1.00). Flies: no contact damage, separates only from helicopters | lock .45 s (speed x.65); 3 `normal` shots at aim + [-.13, 0, .13], speed 166; next 2.6 → every 3.47 s |
| mine | Mine | 2 | 37 | 10 | 200 | chase; when `len < 85` and not armed: `mineT=.9`, `e.speed=0` and own speed 0 for good. At `mineT <= 0`: removed, `explode(58, '#fa8bb8')` (with `boom`) + decal; hits the player if `len < 62` (centre distance, `len` from the top of this step) and not in a helicopter (co-op: `coopAreaHit(e,62,true)`, every living ground player within 62; the blast never hurts other enemies). No kill credit or score for a self-detonation. While armed (the .9 s fuse) the mine still gets separation pushes, still deals contact damage / can be rammed, and can still be shot: shot dead it dies with the quiet 27-radius explosion, is credited, and never blasts | none |
| zombie | Zombie | 2 | 44 | 11 | 170 | chase with lurch: speed x `(.76 + max(0, sin(t*3+seed))*.36)` (0.76-1.12) | none |
| zrunner | Zombie hunter | 2 | 96 | 10 | 240 | chase + weave `sin(t*4+seed)*.28` | none |
| zbrute | Zombie brute | 6 | 34 | 14 | 500 | zombie lurch | none |

Shooting cycle details (jeep, helicopter, gunner, tank):
- `shootT -= dt * .75 * dv('enemy.frequency') * dv('enemy.<type>.frequency')`.
- When `shootT < tellTime * sameScale` and not locked: `lock=true`, `tell=tellTime`, `aim` frozen at the current angle. Because both sides use the same scale, the warning lasts exactly `tellTime` seconds (.45 or .48).
- While locked: `tell -= dt`, speed multiplied; while not locked `aim` tracks the player every step.
- At `shootT <= 0` and `spawn <= 0`: fire (skipped in the title demo), pink muzzle spark at 20-22 units along the aim, then reset `shootT`, `lock=false`, `tell=0`.
- First shot comes `rnd(1.2,2.1)/.75` = 1.6-2.8 s after spawning.

Where they appear (spawn spec owns this): Money Pit runners/grunts; Motor Pool + jeeps/tanks; Dead Air zombies; Rotor Dome + helicopters; Crossfire gunners + mines; Furnace zombies; Last Stand everything; vehicle schedules at 2430-2455 (`vehicles:{slot:type}`). The House adds runners and grunts (3.12).

Kill results (`damageEnemy` 1269-1288, for reference): `killedBy`, `creditPid` set, `creditEnemy`. Independent 1.5% `invulnerability` drop (`pickup.invulnerabilityDrop`), not from wipes. Vehicles: explosion (43 heli / 39 other) and 45% a `rocket` (tank) or `minigun` (jeep, heli) pickup, else `gold`. Mine shot dead: quiet explosion 27. Others: death spark (zombie `#99a76b`, runner `#d66874`, gunner `#b092d4`, else `#a4b68b`; brute extra `#bac27d` 14). Non-vehicle drops by one roll: <3.5% random gun, <5.6% shield, <7.1% nuke, <10.5% prize, <15% gold, <31% cash (so 16% cash, 4.5% gold, 3.4% prize, 1.5% nuke, 2.1% shield, 3.5% gun).

### 3.9 Enemy shots (`emitBullet`, enemy half of `updateBullets`)

`emitBullet(x, y, a, speed=150, type='normal', source='house')`:
- Refused if `!dv('enemy.fire')`, or source is `house` and `!dv('boss.attacks')`, or `enemyBullets.length > 190` (cap 191, counting not-yet-removed dead ones).
- `speed *= dv('enemy.bulletSpeed') * (house ? dv('boss.bulletSpeed') : dv('enemy.<source>.bulletSpeed'))`.
- Push `{x, y, vx, vy, t: 7, r: big ? 6 : 4, type, dead: false}`.

Enemy bullet types here: `normal` (r4, pink), `big` (r6, pink), `spiral` (r4, House phase 2), `core` (r4, House phase 3). Rooms add their own types (e.g. `tiltBank`).

Enemy bullet step (after all player bullets): store `px,py`; move; `t -= dt`; Robotron `rShotStep`; Tilt bank shots bounce (`tShotWall(b,true)`); Gauntlet walls stop them (`gBulletWall`); expire at `t <= 0` or 5 units outside BOUNDS. Hit test: co-op, the first living player with `dist < q.r + b.r - 2` (bullet removed, `hitPlayer` as that player); solo, if the player is alive and `dist < p.r + b.r - 2` (on foot: 12 for normal, 14 for big; in a vehicle 20/22). The bullet is removed even when the hit is blocked by invulnerability, shield time, entry protection or a roll. Enemy bullets pass through walls in ordinary rooms.

### 3.10 Player bullets (`updateBullets`, player half)

X rooms (`xBullets`) and Ringfall (`hUpdateShots`) replace the whole function. Otherwise, for each live player bullet (created in `fireSinglePlayer` 1407-1417: `{owner, x, y, px, py, vx, vy, angle, type, t: life 1.7, r: rocket 5 / laser 3*(1+spec) / else 3, damage, blastScale: rocket sqrt(1+spec), weaponLevel, dead, hitIds: Set}`; thrown weapons (perk B) use `type:'tossed'`, `r:10`, `t:.95`, speed 520):
1. `px,py = x,y`; move; `t -= dt`. Rocket: 60% chance per step of a grey trail particle (`#84978a`, size 4, life .3).
2. Tilt: `tShotWall(b)`; stop if dead.
3. Expiry (`t <= 0` or more than 5 units outside BOUNDS): a rocket explodes where it is, clamped to x 65..895, y 75..482, with `splash(radius = rocketBlast(b)*48/61, damage = b.damage*.8)`; any other bullet sparks gold (3, 80). Removed.
4. Room contacts first: `rBulletContact`, `tBulletContact`, `gBulletWall`, `gFoodHit`, `geoTailBlocks` (each may consume the bullet).
5. Enemy hit: candidates are all enemies for a laser, else `nearby(b.x,b.y)`. The first enemy that is not dead, not claimable, `spawn <= .34`, not in `hitIds`, with `dist < e.r + b.r` (point test at the new position, no sweep).
6. Boss hit: boss alive, phase `boss`, `'boss'` not in `hitIds`, `dist < boss.r + b.r`.
7. On any hit: `state.hits++`. Rocket: removed, `splash(b.x, b.y, rocketBlast(b), b.damage, owner)`. Otherwise: enemy → `damageEnemy(hit, damage, false, 'normal', owner)`, `gMagicImpact`, add id to `hitIds`; boss → `damageBoss(damage)`, add `'boss'`, spark `#ffc59a` (5, 90); removed unless it is a laser with `dv('weapon.laser.pierce', true)` (a laser keeps flying and can hit one new enemy per step).
Then remove dead bullets.

`splash(x, y, r, dmg, owner)`: X rooms `xSplash`. Else `explode(x,y,r)` (visual, sound `boom`, shake `min(8, r/14)`); Robotron clears enemy shots within `r + shot.r`; Tilt pushes free balls (impulse 240 away, `charge = min(3, charge+1)`, owner set); every live enemy with `dist < r + e.r` (Gauntlet: and visible) takes full `dmg` (no falloff); the boss takes `dmg` if `dist < r + boss.r`. Splash never hurts players.

`rocketBlast(b) = dv('weapon.rocket.blast',61) * (1 + .3*(level-1)) * blastScale`, with level and blast scale captured on the shot at firing time.

### 3.11 Pickups (`updateItems`)

Solo, for each pickup:
1. `t -= dt`; at `<= 0` it vanishes (no effect).
2. Pull: `range = pickupRange()` = base (jackpot 210, bonus/secretBonus 69, else 55) x `(1 + magnet bonus)` x `dv('player.magnet')`. If within range, the player is alive and it is visible (Gauntlet/X line of sight), it moves toward the player by `min(d, speed*dt)` with speed 420 in the jackpot, else 285.
3. Collect: `dist < (vehicle ? 28 : 22)`, alive, visible → `collect(item)` (1221: effects of each pickup type, owned by the pickups spec).
Then remove collected.

Co-op wrapper (4566-4574): for each pickup, choose the nearest living player whose `max(pickupRange(q), 22 or 28)` reaches it (and who can see it), then run the same pull and collect as that player.

Pickup lifetimes (from spawn sites): default 14 s, supply 17 s, room start gun and clear prizes 45 s, House start items 30 s, prize rooms and jackpot 9999.

### 3.12 The House (`startBoss`, `updateBoss`, `enterHousePhase`, `damageBoss`, phase cases in `update`)

Constants: `r = 56`, base hp 850 x team size (`coopHealthScale`), three phases split at 2/3 and 1/3 of max hp. `houseTempo(b) = 2^(phase-1)` → 1, 2, 4. `houseTell(key, s) = dv(key, s) / tempo` (warnings shrink); `fireScale = .75 * dv('enemy.frequency') * dv('boss.frequency') * tempo` (attack timers run faster).

Start (`startBoss` 1135): floor `boss`; clears enemies, bullets, enemy bullets, pickups, particles, decals, hazards (not floaters, explosions, flames or shot lines); `phase='bossIntro'`, `supplyT=9`; player at the entry (`placeAtEntry(circuit.entry)`), `invuln=5`, `shield ≥ 5`, `deadT=0`, weapon reset to `spread`, stored wipes `= perk A ? min(nukes, wipeCapacity()) : 0`. Boss `{x:480, y:71, t:0, combatT:0, hit:0, shotT:1.8, ringT:5, addsT:9, chargeT:8, charge:0, tell:0, chargeDir:{0,1}, phase:1, phaseT:0, transitionT:0, volleyTell:0, aimLocks:[], sweepAngle:0, mortarT:2.5, coreTell:0, gapAngle:0, recovery:0, damageFxT:0, dead:false, deathT:0, deathBoom:0}`. North door `timer=4`. `announce('MEET THE HOUSE', ...)` voice `boss`, sound `warning`. Items: `dv('room.house.gun','rocket')` at (225,326), `laser` at (735,326), `shield` at (480,446), 30 s each. Co-op wrapper (4588): every other connected player also gets `invuln 5`, `shield ≥ 5`, `deadT=0`, spread, and the same wipe rule (perk A capped, otherwise 0). Dev wrapper (6996): dev hp tuning and start phase.

Intro: while `phase==='bossIntro'`, `updateBoss` sets `y = 71 + min(1, state.phaseT/3) * 93` (to 164 at 3 s) and returns (so Dev `sim.freezeAI` also freezes the descent at y 71). The `update` case `bossIntro` switches at `phaseT > 3.8`: `phase='boss'`, `phaseT=0`, `announce('PHASE 1 / HOUSE SECURITY', ...)`. During the intro the House has no contact damage and cannot be hit: `bossHit` and the minigun/flame boss tests require phase `boss`, so player shots pass through it without being used up (the player can fire in `bossIntro`), and splash still calls `damageBoss`, which ignores it.

`updateBoss(dt)` (co-op wrapper runs it as the nearest living player, so "the player" below is that one):
1. Return if no boss, dead, or dev `sim.freezeAI`. `t += dt`; `hit` decays.
2. `bossIntro`: descend (above) and return. Any phase other than `boss`: return.
3. `combatT += dt` (counts through phase breaks).
4. Phase break: if `transitionT > 0`, count it down and return (no attacks, no movement, no contact, no reinforcements).
5. `phaseT += dt`; `shotT -= dt*fireScale`; `addsT -= dt*dv('boss.addRate')`.
6. Damage smoke: in phases 2-3, every `.55 s` (phase 2) / `.18 s` (phase 3) a spark at body offset (-38,-32) colour `#ba9278` count 1 (phase 2) or (34,-32) `#ffa269` count 3 (phase 3), speed 42.
7. Phase attacks (`moving` starts true):
   - **Phase 1, ARMORED / HOUSE SECURITY (twin cannons):** if `volleyTell > 0`: stop moving, count down; at exactly 0 `fireHouseVolley`. Else if `shotT <= 0`: stop, `volleyTell = .52`, lock two aims from muzzles at body offsets (±48, 19) toward the player. `fireHouseVolley`: per muzzle 3 `big` shots at lock angle + [-.14, 0, .14], speed 145; gold spark (6, 90); clear locks; `shotT = 1.55`; sound `rocket`. Cycle ≈ 1.55/.75 + .52 = 2.59 s; first volley at 2.4 s + .52.
   - **Phase 2, BREACHED / ARMOR BREACH (spiral + marks):** `sweepAngle += dt*.86`; `mortarT -= dt*fireScale`. At `shotT <= 0`: 2 `spiral` shots at `sweepAngle` and `+π`, speed 138; `shotT = .24` (every .16 s at fireScale 1.5). At `mortarT <= 0` (and `boss.attacks`): target `x = clamp(p.x, 210, 750)`, `y = clamp(p.y, 148, 415)`; three marks at `x + off*88` for off -1, 0, 1, `y = clamp(y + (off===0 ? -28 : 28), 115, 445)`, `r = 36`, fuse `t = max = 1.5/2 = .75 s`, `bossMark: true` (stop early if 30 hazards exist); `mortarT = 4.1` (every 2.73 s); sound `warning`. The House keeps drifting in phase 2.
   - **Phase 3, MELTDOWN / CORE MELTDOWN (pulse + ram):** every step `ringT -= dt*fireScale`, `chargeT -= dt` (real time), `recovery` counts down. Then the first matching branch:
     1. `tell > 0` (ram warning): stop; count down; at 0 `charge = .62`, sound `rocket`.
     2. `charge > 0` (ramming): stop drifting; `charge -= dt`; `end = chargeEnd`; move `min(left, dv('boss.ramSpeed',510)*dt)` along `chargeDir`, clamped to x 137..823, y 135..397; when within `step + .01` of the end, `charge = 0`. When charge hits 0 (arrival or .62 s): `recovery = 1.2`, shake ≥ 5, sound `boom`.
     3. `coreTell > 0` (pulse warning): stop; count down; at 0 `fireHousePulse`.
     4. `recovery > 0`: stand still.
     5. `ringT <= 0`: stop; `coreTell = 1.05/4 = .2625`; `gapAngle` = angle to the player; sound `warning`.
     6. `chargeT <= 0` and `boss.ram`: stop; `tell = 1.15/4 = .2875`; `chargeDir = norm(player - boss)`; `chargeEnd = houseChargeEnd(b)`; `chargeT = 5.8`; sound `warning`.
     - `fireHousePulse`: 18 slots at `gapAngle + i*TAU/18`; skip slots 0, 1, 17 (the gap centred on the player's direction at warning time) and 8, 9, 10 (the opposite gap); 12 `core` shots at 155. `ringT = 3.6` (every 1.2 s at fireScale 3), `recovery = max(recovery, .7)`, sound `warning`.
     - `houseChargeEnd`: travel = `min(510*.62 = 316.2, distance to the box x 137..823 / y 135..397 along chargeDir)`, never negative.
     - Because `ringT` keeps counting during a ram, a pulse often follows the ram recovery at once; pulse has priority over a new ram.
8. Drift (when `moving`): target `tx = 480 + sin(t * (phase 2 ? .65 : .52)) * 235`, `ty = (phase 3 ? 225 : 178) + sin(t*.74)*37`; `x += (tx-x)*dt*(phase 2 ? .6 : .74)*move`; `y += (ty-y)*dt*.55*move`.
9. Clamp to x 137..823, y 135..397.
10. Body contact: solo `dist(b,p) < b.r + p.r - 5` → `hitPlayer()`; co-op `coopAreaHit(b, b.r-5, false, true)` (every living player within `51 + q.r`, helicopters included).
11. Reinforcements: when `addsT <= 0`, `boss.adds`, not `spawn.stop`, and `combatT < dv('boss.addDuration', 90)`: `count = max(1, round((phase 1 ? 4 : 6) * addCount))`; spawn `i%3===0 ? runner : grunt` at door `i%4` while `hostileCount() < 200`; `addsT = phase 1 ? 10 : 8`. First group at 9 s. After 90 s of fight time no more adds.

Damage (`damageBoss` 1307, owned by combat but defines the fight): ignored unless phase `boss`, no phase break, finite positive damage. `boundary = maxHp*(3-phase)/3` (0 in phase 3); `hp = max(boundary (+.01 with dev hold), hp - dmg)`: one hit can never skip a phase. Reaching the boundary → `enterHousePhase(phase+1)`: `transitionT = dv('boss.phaseBreak',1.8)`; clears tells, charge, recovery, aim locks; `shotT = 1` (phase 2) / `.9` (phase 3); `ringT=1.5`, `mortarT=2.8`, `chargeT=3.8`; `sweepAngle` = angle to player + π/2; all enemy bullets and hazards removed; every living player `invuln ≥ phaseBreak + .35`; two quiet explosions at (-36,-24) r38 and (+34,+17) r29 (colours `#f2b071`/`#ff8268`, `#f4cf61`); shake ≥ 7; announce `PHASE n / TITLE` with voice `phase2` (phase 2) or `warranty` (phase 3); sound `warning`. hp does not refill. At hp 0: `dead`, `phase='bossDeath'`, room record `livesAtDefeat` (minimum lives across connected players), all enemy bullets, hazards and enemies removed, every living player `invuln ≥ 30`, `announce('THE HOUSE IS DOWN!', ...)` voice `win`, crowd, shake 12. Wipes deal 95 (`ability.wipeBossDamage`).

Death and jackpot (`update` cases):
- `bossDeath`: `deathT += dt`; every .15 s an explosion at `boss ± (rnd 55, rnd 44)` with radius `rnd(24,55)` (each with `boom`). At `phaseT > 2.9`: `explode(boss, 135)`, `flash = .2`, `addScore(50000)` (no multiplier), `kills++` (not credited to records or chain), 15 pickups (`i%3===0 ? 'gift'` (Mystery prize $5000) `: 'gold'` ($1500)) at `boss.x + rnd(-135,135)`, `boss.y + rnd(-70,140)` (clamped by `spawnPickup`), ttl 9999; `boss = null`; `finishRoom()`; `phase='jackpot'`; announce `GRAND PRIZE: $50,000` voice `win`; sound `clear`. During `bossDeath` the enemy/boss/bullet updates do not run (player bullets hang in the air); items, effects and the player still update.
- `jackpot`: the player (moves, but cannot fire: `jackpot` is not a firing phase), bullets, items (pull range 210, pull speed 420), effects, upkeep and `updateCircuit` run; enemies and the boss do not. At `phaseT > 3.8`: `phase='intermission'`, `giftChosen=false`, `offerSponsorGifts()`, announce `A GIFT FROM THE FANS` voice `fanGift`.
- `boss` case also runs supplies: `supplyT -= dt` (if `spawn.supplies`); at 0: `supply(randomGun())`, plus `supply('shield')` if `p.shield < 1`; `supplyT = dv('room.house.supply', 10)`. First supply 9 s after the fight starts. `supply(type)`: a pickup at 75-140 units from the player in a random direction, clamped to x 150..815, y 135..421, ttl 17. `randomGun()` is uniform over spread, rapid, rocket, laser, minigun, flame.

### 3.13 Effects upkeep (`updateEffects`)

Order: room visual steps (`updateGeometryVisual`, Ringfall `hFX`, Robotron `rFX`, Tilt `tFXStep`, Gauntlet `gUpdateFX`); particles (`t -= dt`, move, `vy += gravity*dt`, `vx *= .985` per step, remove dead); floaters (`t -= dt`, `y += vy*dt`); explosions (`t += dt`, remove at `t >= max`); hazards (`t -= dt`; at 0: removed, `explode(x, y, r, '#fc99a1')`, decal 1, solo hit if `dist(h,p) < h.r` and not in a helicopter, co-op `coopAreaHit(h, h.r, true)`; the player radius is not added); `shake = max(0, shake - dt*20)`; `flash = max(0, flash - dt)`; banner `time -= dt` (removed at 0); `captionT -= dt` (not clamped); doors: `timer`, `warn` count down; target open = 1 if `timer > 0` or the door is an open exit, else 0; `open += (target - open) * min(1, dt*9)`.

Hazards come from The House's marks (above) and room floor attacks (`updateCircuit` 2680-2687: 2 marks of r35 near the player or 3 heat marks of r48 at fixed x 240/480/720, fuse 1.65 s, every 6.8 / 5.2 s). Hazard hits count only in combat-type phases (`hitPlayer` phase gate).

### 3.14 Per-step upkeep (`updateExpansion`)

1. `quipT` counts down.
2. Sponsor gift locks and collection (3.5).
3. Flame particles (from the flame thrower, 1401-1405): `t -= dt`; move; in Gauntlet / X rooms a flame that loses line of sight from its previous position dies; velocity x .99 per step; removed when dead or outside x 56..904, y 63..493.
4. Minigun shot lines: `t -= dt`, removed at 0 (life .055).
5. Driven vehicle timers and abandoned rides (3.4).
Co-op wrapper (4575-4577): also, for every other connected player with a vehicle: `ttl` (unless frozen), `flash` decay, and destruction at `ttl <= 0` (`coopBase.leaveVehicle(true)`). It does not decay their `hit`.

### 3.15 Perk timers (`updatePerkTimers`, per connected player in co-op)

Does nothing in themed rooms (`startingPerksEnabled()` false), so all perk cooldowns freeze there.
1. Roll: `rollCD`, `rollT` count down. When `rollCD` finishes (≤ 1e-7): set 0; with perk H and alive: float `ROLL READY` gold at y-34; local a11y `Tactical roll ready.`
2. `nukeCD` counts down (wipe cooldown).
3. `pullCD`, `pullT`, `pullReadyT` count down. With perk C, when `pullCD` finishes: `pullReadyT = 2.2`, float `PULL READY` cyan (1.15) at y-34; local: caption `Pull is ready.` 2.5 s, sound `power`.

### 3.16 The fixed step

Frame loop (8954-8958): `dt = min(.085, elapsed)`; `accumulator = min(.3, accumulator + dt * (play ? dv('sim.speed',1) : 1))`; while `accumulator ≥ STEP (1/60)`: `update(STEP)`. Then render, voice pump, music, HUD every .08 s. An exception pauses the game with `BROADCAST INTERRUPTED`. Dev fast-forward (6685) and room-editor stepping (9200) call `update(STEP)` in loops too.

`update` is wrapped four times; the outermost runs first:
1. **Gauntlet class choice (7647-7657):** while `state.gClassChoice.active` in Gauntlet: host/solo sets `mode='classChoice'`, counts its 10 s down only while the tab is visible, finishes on timeout or when everyone chose; `gChoiceUI()`; return (the whole sim is frozen).
2. **Arcade gift timer (7137-7154):** runs the inner step, then (play, not a guest) the gift timeout (3.5) and Gauntlet per-player class timers (10 s → default hero).
3. **Dev (6985-6991):** before the step, dev "infinite ability" refills wipes and clears wipe/pull cooldowns; "infinite weapon" keeps the special alive. After: `devTourStep(dt)`.
4. **Co-op (4547-4555):** guest returns (guests never simulate). Solo → base. Host: switch to the local player; prepare motion for all; base update; switch to local; save; prepare motion. Then in play: if no one has lives, `teamWipeT += dt`, and at 1.1 s `endRun(false)`; else `teamWipeT = 0`.

Base `update(dt)` (3089):
1. Only in `play` or `title` mode.
2. Contestant entrance active: `arcadeEntranceStep(dt)`, `arcadeHUD()`, return.
3. Room rules card open: count its `t`; at `duration` (4.5 s) dismiss; `arcadeHUD()`; return.
4. `arcadeInputLock` counts down (set to .15 s when the contestant entrance ends and .18 s when a rules card is dismissed). While it is above 0, or a rules card or the entrance is active (`arcadeInputBlocked()` 1518), the player cannot fire (`firePlayer`), cannot use the perk, cannot be hit (`hitPlayer` returns before anything else, so contact, bullets, mines and hazards do nothing) and cannot collect pickups (`collect` returns and the item stays).
5. Hit-stop: if `freeze > 0` (set to .12 on a lost life), count it down and return (nothing else moves, `t` does not advance).
6. `state.t += dt`, `phaseT += dt`.
7. Perk timers (each connected player in co-op).
8. Chain timer (3.2).
9. Final death: if `deathWait > 0` (1.1 s set when solo lives hit 0): becomes 0 at once if a life came back (score extra life), else counts down; at 0 with no lives, `endRun(false)` and return. The rest of the step keeps running meanwhile, so shots already fired can still earn the extra life.
10. Title demo: `updatePlayer(dt, true)`; while fewer than 24 enemies, with probability `dt*5` spawn a runner (15%) or grunt at door `irnd(0,3)`; `updateEnemies(dt, true)`, `updateBullets`, `updateItems`, `updateEffects`; return.
11. Player: unless phase `transition`.
12. If phase in `combat, boss, intro, bossIntro, intermission, exit, secretExit, victoryExit`: `updateEnemies`, `updateBoss`, `updateBullets`. Else if `jackpot`: `updateBullets` only. (`transition`, `bonus`, `secretBonus`, `bonusEnd`, `bossDeath` run none of the three.)
13. Items: unless phase `transition`, `intro` or `bonusEnd`.
14. `updateEffects`, `updateExpansion`, `updateCircuit` (room timer, floor hazards, room step hooks, secrets, doors, idle reminder).
15. Phase machine:
   - `intro`: count `3 - floor(phaseT)`; on change and > 0 sound `count`; at 3.2 s `startWave(0)`. (Unreachable in normal play: the contestant entrance owns `intro` and returns before this; its end calls `startWave(0)`.)
   - `combat`: themed rooms (X, Ringfall, Gauntlet, Tilt, Robotron) skip it. Otherwise `updateEncounter(dt)` (spawning, spawn spec); supplies if `dv('spawn.supplies', plan.supplies ?? true)`: `supplyT -= dt`; at 0: first drop of the wave is the room's gun (`cfg.gun || 'rapid'`), then `randomGun()`; `supplyT = dv('room.<id>.supply', plan.supplyInterval ?? 11.5)` (`startWave` sets the first at 2.5 s). If the encounter is closed, `hostileCount() === 0` and someone has lives: `clearWave()`.
   - `intermission`, `exit`, `secretExit`, `victoryExit`, `bonusEnd`: nothing.
   - `transition`: at `phaseT > 1.25` with a pending `circuit.travel`: `enterCircuitRoom(to, entry)`.
   - `bonus`, `secretBonus`: after 1.8 s, `bonusT` counts down; crossing 10 s once → `audio.say('tenSeconds', true)`; under 6 s each new whole second plays `count`. At any time, no pickups left or `bonusT <= 0` → `finishPrizeRoom()`.
   - `bossIntro`, `boss`, `bossDeath`, `jackpot`: 3.12.

Rewrite mapping (map section 2.6): legacy order is (Gauntlet class-choice gate) → dev infinite refills → timers → perk timers → chain → players → enemies → boss → bullets → items → effects/hazards → upkeep (gifts, flames, vehicles) → circuit → phase machine → co-op team wipe → dev tour → arcade gift timeout → Gauntlet per-player class timers. (The arcade wrapper wraps the dev wrapper, which wraps the co-op wrapper, so the dev tour step runs before the gift timeout.) The rewrite order matches if the gift timeout moves into the phase machine and vehicle upkeep runs at step 9.

## 4. Data tables

`HOST_LINES` (959-960; key → text):

| key | text |
|---|---|
| dollar | I'd buy that for a dollar! |
| warranty | That voids the warranty! |
| expense | Put it on the company card! |
| premium | Your insurance premium just went up! |
| helicopter | Here comes the traffic report! |
| jeep | The company cars are here! |
| tankline | Heavy metal. Light on safety! |
| deadAir | Dead air! The audience wants your brains! |
| zombieLine | They came back for the cash! |
| graveyard | Welcome to the graveyard shift! |
| boardReady | The keys are in it! Take the ride! |
| boarded | You are now the designated driver! |
| vehicleLost | Please return your rental in one piece! |
| fanGift | A gift from a fan! Pick one. Keep it! |
| sponsorGift | Our sponsor has a gift. Choose wisely! |
| killerDeal | Now that is a killer deal! |
| cleanup | Cleanup in every aisle! |
| overtime | Our legal team is working overtime! |
| reunion | Look at that crowd! A family reunion! |
| bigMoney | Big money! |
| bigPrizes | Big prizes! |
| loveIt | I love it! |

`HOST_POOLS` (961-966): prizes = dollar, bigMoney, bigPrizes, loveIt, killerDeal, expense; streak = loveIt, warranty, cleanup, overtime, premium; zombies = zombieLine, graveyard, reunion; gifts = fanGift, sponsorGift. Voice files: `VOICES` 34-35 (recorded lines), `ANNOUNCER_CUES` 42-61 (dollar/bigMoney/bigPrizes/loveIt are joined announcer clips), priorities `VOICE_PRIORITY` 62 (phase2 5, vehicleLost 4, deadAir 3, boardReady 3, boarded 2, fanGift 2, sponsorGift 2).

`BOOSTS` (940-949; tiers 1-5):

| id | name | icon | stat label | tiers |
|---|---|---|---|---|
| damage | DAMAGE | + | Damage | .10 .15 .25 .40 .60 |
| rate | FIRE RATE | > | Fire rate | .10 .15 .25 .40 .60 |
| ammo | GUN TIME | T | Weapon duration | 1 1.5 2.5 4 6 (seconds) |
| speed | MOVE SPEED | >> | Movement speed | .10 .15 .25 .40 .60 |
| prize | PRIZES | $ | Prize value | .20 .30 .50 .80 1.20 |
| specialization | SPECIALIST | W | Weapon specialization | .10 .15 .25 .40 .60 |
| luck | LUCK | ? | Luck | 5 10 15 25 40 (points, cap 100) |
| magnet | PULL RANGE | O | Item pull range | .20 .30 .50 .75 1 |

All `color` fields are `#ffffff` (unused; gifts draw in the tier colour). Perk G doubles the amount.

`BONUS_TIERS` colours (950): 1 `#ffffff`, 2 `#66e58a`, 3 `#69a9ff`, 4 `#ffad55`, 5 `#ff6666` (their `chance` fields are unused).

Tier odds `bonusTierOdds(luck)` (951-953), percent for tiers 1-5:

| luck | T1 | T2 | T3 | T4 | T5 |
|---|---|---|---|---|---|
| 0 | 65 | 20 | 10 | 4 | 1 |
| 1-10 | 55 | 30 | 10 | 4 | 1 |
| 11-25 | 40 | 40 | 15 | 4 | 1 |
| 26-45 | 25 | 50 | 20 | 4 | 1 |
| 46-70 | 20 | 45 | 25 | 8 | 2 |
| 71-98 | 15 | 40 | 30 | 12 | 3 |
| 99+ | 5 | 20 | 50 | 20 | 5 |

`bonusText(type, value)`: `'+' + (ammo ? value.toFixed(1)+'s' : luck ? value : round(value*10000)/100 + '%')`.

`SPONSORS` (958): THE FAN CLUB, TITAN MOTORS, OCTANE TV, MIDNIGHT CLUB (stored on gifts, never shown).

`HOUSE_PHASES` (365-369): 1 ARMORED / HOUSE SECURITY / hint `DODGE THE TWIN CANNONS` / `#f4cf61`; 2 BREACHED / ARMOR BREACH / `MOVE BETWEEN THE SPIRAL SHOTS / AVOID THE MARKS` / `#f29c79`; 3 MELTDOWN / CORE MELTDOWN / `DODGE THE RAM / USE THE GAPS IN THE PULSE` / `#ff7188`.

The House timing summary (defaults, solo; effective = base / fireScale for attack timers, base / tempo for warnings):

| | phase 1 (tempo 1, fireScale .75) | phase 2 (tempo 2, fireScale 1.5) | phase 3 (tempo 4, fireScale 3) |
|---|---|---|---|
| main attack | volley every 2.59 s (2.07 s timer + .52 s warning); 6 big shots at 145 | 2 spiral shots every .16 s at 138, sweep .86 rad/s | 12-shot pulse every 1.46 s (1.2 s timer + .26 s warning; the .7 s rest overlaps the timer); shots 155 |
| second attack | none | 3 marks r36, .75 s fuse, every 2.73 s | ram every 5.8 s: .29 s warning, ≤ .62 s at 510 (≤ 316 units), 1.2 s rest |
| first attack | fight start: first warning at 2.4 s, volley .52 s later | after the 1.8 s break: first spiral .67 s, first marks 1.87 s | after the break: first pulse warning .5 s, first ram warning 3.8 s |
| reinforcements | 4 every 10 s | 6 every 8 s | 6 every 8 s |

Respawn spots, supply clamps, House arena box: see 3.6, 3.12.

Pixel art (verbatim data to copy): human body rows `BODY` and palettes `PAL`, `gruntPal`, `runnerPal`, `gunnerPal` 274-282; zombie palettes 318-321; tank 3171; jeep 3210-3233; helicopter 3234-3261; zombie arms/brute details 3268-3283; mine 3309; The House 3310-3409; sponsor gift 3284-3297; enemy and player shots 3454-3455.

## 5. Player-facing text

In range:
- Floats: `x2 CASH` … `x5 CASH`; `JEEP / 1 ARMOR`, `HUEY / 1 ARMOR`, `TANK / 1 ARMOR` (label + armor); `EJECTED / KEEP MOVING`; `ON FOOT / TIMER RUNS`; `ROLL READY`; `PULL READY`.
- Gift banner: `TIER n / +x% NAME` (e.g. `TIER 3 / +25% MOVE SPEED`, `TIER 1 / +1.0s GUN TIME`, `TIER 2 / +10 LUCK`), caption `Your bonus lasts for this run.`; co-op notice `NAME / TIER n / ...`.
- Captions/a11y: `Pull is ready.`, `Tactical roll ready.`; host line texts (section 4) as captions when voice is off.
- HUD: `BONUSES · n`; rows `<stat label>` + `+value`.
- Pause boost panel (`runBoosts`): heading = perk name (`STARTING_PERKS[perk].name`, fallback `LOADOUT`) or `STARTING PERKS DISABLED` with `Themed room: use its room action. Earned sponsor stats stay active.`; weapon line (`specialWeaponLabel()`, or Ringfall guns `NAME LV n ∞` / `NAME / n rounds` joined by ` + `); `YOUR BONUSES · n` (+ ` · NEXT GIFT ×2` with perk G); bonus rows; `Bonuses stay through lives and continues. A new run resets them.`; in a vehicle `JEEP · 1 armor hit left · 42 seconds. E or B to leave.`
- The House: `PHASE 1 / HOUSE SECURITY` / `Dodge the twin cannons. Take the weapon drops. Break through all three phases.` / sub `SECRET: 90s / NO HITS OR WIPES / ALL PLAYERS 3+ LIVES`; `GRAND PRIZE: $50,000` / `The House is down. Take your winnings. Then use the cash-out door.` / sub `ONE LAST GIFT / ONE LAST DOOR`; `A GIFT FROM THE FANS` / `Pick one. Then walk through the cash-out door, or visit the secret lounge.` / sub `YOUR RUN ENDS ONLY AT THE CASH-OUT DOOR`. (The arcade `announce` wrapper 7131-7133 caps banners at 2.2 s and drops every sub line, so the subs never show.)

From callees this area triggers: `KEYS INSIDE` (1264); `INVULNERABILITY ENDED` (1184); `MEET THE HOUSE` / `The grand prize has a very large security system.` / `THREE PHASES / GRAND PRIZE $50,000` (1135); phase changes `PHASE 2 / ARMOR BREACH` + `Armor is off. Watch the rotating shots and marked strikes.`, `PHASE 3 / CORE MELTDOWN` + `The core is exposed. Step out of the ram path. Use the gaps in the pulse.` (1302-1304); `THE HOUSE IS DOWN!` / `You broke the bank! The lawyers are on their way.` (1320); `CONTESTANT DOWN`, `SHIELD BROKEN` (1331); objective line `PICK YOUR BONUS / 7s` or `WAITING FOR TEAM / 7s` (7203). Drawn labels: `BOARD`, `14S` claim countdown (3200-3203), abandoned ride `NS` (2753), mine `!`, House `RAM`, `PULSE`, mark `!`, `PHASE n` (3395-3409, 3411-3453), gift `TIER n` / name / value (3296).

## 6. State

Per run (`state`, created in `resetRun` 1031): `t`, `phase`, `phaseT`, `mode`, `score`, `kills`, `hits`, `shots`, `prizes`, `chain`, `chainT`, `mult`, `extraAt`, `lives` (per player in co-op), `deathWait`, `freeze`, `shake`, `flash`, `banner {text, sub, time, max}`, `caption`, `captionT`, `quip`, `quipT`, `lastHost` (starts -20), `hostQuiet`, `introduced {vehicleType: true}` (first-sighting lines, whole run), `round`, `supplyT`, `waveDrop`, `bonusT`, `bonusValue`, `tenSecondCalled`, `lastCount`, `giftChosen`, `giftChoiceLeft`, `nukeCD`, `pullCD`, `pullT`, `pullReadyT` (co-op personal fields, swapped by `coopSwitch`), `arcadeInputLock`, `entrance`, `roomBriefing`, `encounter`.
Globals: `enemies`, `bullets`, `enemyBullets` (cap 191), `pickups`, `particles` (cap 650), `floaters` (cap 35), `hazards` (House marks stop at 30), `explosions`, `decals` (cap 140), `flames` (cap 160), `shotLines` (cap 12), `sponsorGifts`, `abandonedRides`, `hostDeck {pool: string[]}`, `boss`, `doors[4] {x,y,a,sx,sy,open,timer,warn}`, `grid` (derived; rebuild, don't store).

Per player (`p`, 1031 + co-op fields): `x, y, r` (10 on foot, 18 in a vehicle), `speed` 205, `aim`, `moving`, `walk`, `vehicle`, `fireT`, `invuln`, `invulnerabilityT/Max`, `shield`, `deadT`, `rollT`, `rollCD`, `rollAim`, `bonuses {id: amount}`, `bonusCount`, `giftBonus`, weapon inventory fields, `pid`, `record`, co-op motion queue fields.
Vehicle (`p.vehicle`): `{type, hp, maxHp, ttl, entryInvulnT, entryInvulnMax, vx, vy, heading, aim, x, y, walk, flash, hit, shootT(unused)}`.
Abandoned ride: vehicle fields + `{room, claimable:false, hp:0, maxHp:1}`.
Sponsor gift: `{type, tier, owner, index, x, y, bob, lock, sponsor}`.

Per enemy: `{id, type, x, y, hp, maxHp, baseHp, hpScale, speed, r, value, walk, hit, spawn, seed, shootT, tell, lock, aim, heading, dead, mineT, burnT, burnTick, burnDmg, burnOwner, claimRolled, claimable, claimT, credited, killedBy, creditPid, ramT, devBase}` + room fields.
Enemy bullet: `{x, y, px, py, vx, vy, t, r, type, dead}`. Player bullet: 3.10. Hazard: `{x, y, r, t, max, dead, bossMark?}`. Flame: `{x, y, vx, vy, t, max, size, seed}`. Shot line: `{x, y, ex, ey, t, max, color}`. Pickup: `{id, type, x, y, t, max, bob, collected}`.
Boss: 3.12 plus `baseHp, hpScale, hp, maxHp, r, chargeEnd`.

Per room (`circuit.records[id]`, 2535): `kills, chain, vehicles, air, fire, score, prizes, damageHits, deaths, wipes, continues, time, gift, cleared, livesAtDefeat, ...`.

Survives between rooms: `p.vehicle` (its ttl keeps running, including during the 1.25 s transition), bonuses and bonus count, `abandonedRides` (timers run everywhere; only the current room's rides are drawn and explode visibly), `hostDeck`, `lastHost`, `introduced`, score/kills/lives/perk cooldowns. Cleared on room entry (`enterCircuitRoom` 2607): enemies, bullets, enemy bullets, pickups, particles, floaters, hazards, explosions, decals, flames, shot lines, sponsor gifts, boss. `startWave` resets chain/mult.

## 7. Controls and input

Read through `inputVector()` (8896) once per player per step: move WASD, left stick (dead zone .2), touch move stick; aim and fire with arrows or IJKL (fire while held), mouse (aim at cursor, fire while the button is held), right stick (dead zone .26, fires), RT (button 7) fires; touch aim stick fires, touch auto-aim nudges the aim toward a target (full snap for the minigun, 65% otherwise). Result `{mx, my, angle, firing}`; move length capped at 1, converted to world direction. Co-op host reads guests' queued input frames instead (`coopInputFor`, `coopTakeMotion`).
Two side effects matter for the step: (a) the gamepad perk buttons (LB/RB button 4/5, not in Ringfall, and LT button 6) are edge-detected inside `inputVector` and call `usePerkAction()` there, i.e. during `updatePlayer`, before movement and firing of that step (keyboard Space acts from the keydown handler instead); (b) with touch auto-aim on and only the move stick held, `inputVector` picks a target and sets `firing=true`, so touch players auto-fire while moving. Only the first connected gamepad is read.
Other keys that reach this area: E (keyboard) and gamepad B (button 1) → `leaveVehicle(false)`; the touch room-action button while driving → `leaveVehicle(false)` (7167); Space / LB / RB / LT → perk action (roll, wipe, throw, pull), whose timers tick here. Firing is ignored while rolling. Gift choice is by walking onto a gift.

## 8. Sounds and voice lines

| Event | Sound (`audio.play`) | Voice |
|---|---|---|
| multiplier rises | `cash` | |
| board vehicle | `board` | `boarded` (forced) |
| leave vehicle on purpose | `click` | |
| vehicle destroyed / timed out | `boom` (explode) | `vehicleLost` (forced) |
| abandoned ride expires in view | `boom` | |
| claim roll succeeds | `power` | `boardReady` (forced) |
| first jeep / helicopter / tank of the run | | `jeep` / `helicopter` / `tankline` (forced) |
| every 11th kill | | streak or zombies pool |
| sponsor gift chosen | `power` + crowd | `powerup` (forced) |
| pull ready (perk C, local) | `power` | |
| pickup invulnerability ends | `shield` | |
| House volley fires | `rocket` | |
| House mortar marks placed | `warning` | |
| House pulse warning and pulse fire | `warning` (both) | |
| House ram warning / ram starts / ram ends | `warning` / `rocket` / `boom` | |
| House phase change | `warning` | `phase2` / `warranty` |
| House down | crowd | `win` |
| House death explosions (every .15 s) | `boom` | |
| jackpot starts | `clear` | `win` (announce) |
| fans' gift offered | | `fanGift` |
| intro countdown (dead path), prize-room last 5 s | `count` | |
| prize room crosses 10 s | | `tenSeconds` (forced) |
| any non-quiet `explode` (mines, hazards, rocket splash) | `boom` | |
| enemy hit (in `damageEnemy`) | `hit` | |

`audio.play` returns silently in title mode (the demo is silent). Recipes: `audio.play` 139; voice rules: `audio.say` 157-190.

## 9. Drawing

This area draws nothing itself; `render` (3483-3503) draws its entities in this order: floor, doors, decals, `drawCircuitWorld` (abandoned rides at 55% alpha with a gold `NS` countdown at y-43, portal arrows), perk effects, `drawWarnings` (hazards, enemy tell lines, House tells), pickups, sponsor gifts (local player's only), depth-sorted enemies/boss/players, `drawShots` (player bullets, then enemy bullets), `drawExpansionEffects` (minigun lines, flames, burning-enemy flames), `drawEffects` (explosions, particles, floaters), crosshair, damage numbers, HUD.
- Enemy shot: dark disc `#0a1527` r+3, plus-shaped body in `core #ffbd70` / `spiral #f29acc` / else pink `#ff678d`, 4x4 centre `#fff0c0`.
- Player shots: normal 12-long line (`#1c2a31` width 6, then `#ff9caf` for rapid or `#f8d17b` width 4) with a `#ffffd4` head; laser 29-long triple line (`#61ccef55`, `#74ebf1`, `#eaffec`, widths scale with r/3); rocket sprite; thrown weapon spins in its weapon colour.
- Enemy tell: dashed (6,7) pink line 260 long at alpha .4 while `tell > .02`.
- Hazard: pink disc alpha `.12 + .15*progress`, ring `#ff819f`, shrinking inner ring `#ffb4ba`, pink cross; House marks add a gold `!`.
- House tells: volley dashed `#edba73` lines 430 long from each muzzle; phase 2 two short `#f69b8b` spokes (68-105) along the sweep; ram: wide pink band (alpha .18, width 104) plus dashed line to the end and `RAM`; pulse: two pink arcs (radius `83 + sin(clock*13)*3`) leaving gaps of 1.5 slots, cyan gap markers, `PULSE` below. Phase break: ring `84 + sin(t*20)*3` in the phase colour and `PHASE n`.
- Flames: squares growing with age (`#ff773c` → `#a94327`, inner `#ffc163` → `#ed7b36`, core `#fff0b2` while young); burning enemies show two flickering flame sprites.
- Vehicles: claimable ones get a pulsing cyan ring (29 ± 2), `BOARD` tag and seconds; damaged jeeps/helicopters show a gold hp bar; the player's vehicle is drawn friendly (green body, cyan lamps, `P1`), with the entry-protection cyan arc.
- Hit flash: enemies use a white sprite, vehicles `#fff6c2`/`#ffffd4` while `hit > 0`.

Effects off (`fx=false`): no screen shake and no screen flash (3487, 3500); protection stars stop rotating (1208). Nothing in this simulation changes: particle counts come from `spark()` and `dv('fx.particles')`, which ignore `fx`. The rewrite should keep `fx` presentation-only.

## 10. Tuning

`dv(key, default)` returns the Dev value only in an active local Dev session (6561); normal play uses the defaults written here.

Read in range:

| key | default | Dev schema (line: label, range/step, tab) |
|---|---|---|
| `vehicle.armor` | 1 | 6365: Vehicle armor hits, 1-20 / 1, player (Vehicles) |
| `vehicle.time` | 60 | 6364: Vehicle life, 1-600 s, player |
| `vehicle.entryProtection` | 1.5 | 6366: Vehicle entry invulnerability, 0-30 / .1, player |
| `vehicle.freezeTimer` | false | 6367: Vehicle timer does not decrease, player |
| `vehicle.<jeep/helicopter/tank>.drive` | 230 / 285 / 185 | 6368: `LABEL drive speed`, 20-650 / 5, player |
| `player.speed` | `p.speed` 205 | 6338: Movement speed, 20-650 / 5, player |
| `enemy.fire` | true | 6335: Enemies can fire, quick |
| `enemy.frequency` | 1 | 6399: Shot frequency multiplier, .1-8, enemies |
| `enemy.<type>.frequency` | 1 | 6408: only for gunner, tank, jeep, helicopter (and room enemies), .1-8, enemies |
| `enemy.bulletSpeed` | 1 | 6400: .1-5, enemies |
| `enemy.<source>.bulletSpeed` | 1 | 6409: .1-4, enemies |
| `sim.freezeAI` | false | 6333: Freeze enemy and boss behavior, quick |
| `spawn.stop` | false | 6334: Pause enemy arrivals and wave timer, quick |
| `spawn.supplies` | `plan.supplies ?? true` (combat), true (House) | 6427: Enable automatic weapon supplies, rooms |
| `room.<id>.supply` | `plan.supplyInterval ?? 11.5` | 6443: Time between weapon supplies, .5-120 / .5, rooms |
| `room.house.supply` | 10 | 6443 (house row) |
| `weapon.rocket.blast` | 61 | 6384: Explosion damage radius, 5-240, weapons |
| `weapon.laser.pierce` | true | 6385: Shots pass through enemies, weapons |
| `boss.attacks` | true | 6451: Enable boss shots and marked strikes, boss |
| `boss.frequency` | 1 | 6452: .1-8, boss |
| `boss.bulletSpeed` | 1 | 6453: .1-4, boss |
| `boss.move` | 1 | 6454: Normal movement multiplier, 0-4, boss |
| `boss.adds` | true | 6455: Enable reinforcements, boss |
| `boss.volley` | 1.55 | 6458: Cannon volley interval, .15-20 / .05, boss (advanced) |
| `boss.volleyTell` | .52 | 6459: Cannon warning time, .1-5 / .02 |
| `boss.spiral` | .24 | 6460: Spiral shot interval, .08-5 / .02 |
| `boss.spiralTurn` | .86 | 6461: Spiral rotation speed rad/s, .05-4 / .01 |
| `boss.mortar` | 4.1 | 6462: Marked strike interval, .5-30 / .1 |
| `boss.mortarTell` | 1.5 | 6463: Marked strike warning time, .2-10 / .1 |
| `boss.mortarRadius` | 36 | 6464: Marked strike radius, 8-100 |
| `boss.pulse` | 3.6 | 6465: Pulse interval, .5-30 / .1 |
| `boss.pulseTell` | 1.05 | 6466: Pulse warning time, .1-5 / .05 |
| `boss.ram` | true | 6467: Enable ram attack |
| `boss.ramSpeed` | 510 | 6468: Ram speed, 30-1200 / 10 |
| `boss.ramTell` | 1.15 | 6469: Ram warning time, .1-5 / .05 |
| `boss.ramGap` | 5.8 | 6470: Ram interval, .5-30 / .1 |
| `boss.ramRest` | 1.2 | 6471: Recovery after ram, .1-10 / .1 |
| `boss.addDuration` | 90 (`BOSS_REINFORCEMENT_SECONDS`) | 6472: Reinforcement duration, 0-600 |
| `boss.addRate` | 1 | 6473: Reinforcement frequency, .1-8 / .1 |
| `boss.addCount` | 1 | 6474: Reinforcement group size multiplier, .25-4 / .25 |

Read by callees this area relies on: `vehicle.band` 2 (6363, 1-20), `vehicle.chance` .10 (6362, 0-1 / .05), `boss.phaseBreak` 1.8 (6457, 0-10), `boss.hold` false (6450), `boss.hp` 850 (6449), `boss.startPhase` '1' (6448), `room.house.gun` 'rocket', `player.magnet` 1 (6341), `player.god` (6330), `player.respawnInvuln` 3.8 (6343), `pickup.invulnerabilitySeconds` 6 (6345), `pickup.invulnerabilityDrop` .015 (6346), `fx.particles` 1 (6476, 0-3), `test.healthScale` 1 (6328), `sim.speed` 1 (6336, .1-3), `spawn.hazards` (6428), `room.<id>.hazard` (6444), per-type `enemy.<id>.hp/speed/radius/value` and `enemy.hp/speed` (6397-6406, applied by `devEnemyTune` 6590).

Hard-coded values worth promoting to tuning in the rewrite: enemy reach/tell/interval numbers (3.8 table), `ENEMY_FIRE_SCALE .75`, claim window 14 s, boarding reach +9, ram 2.5 damage / .25 s, chain window 2.4 s and x5 cap, gift pickup radius 25 and lock .75, gift timeout 10 s, House ram length `510*.62`, House hp 850, pickup pull speeds 285/420, collect radius 22/28.

## 11. Interactions

Calls out to: `damageEnemy`, `damageBoss`, `enterHousePhase`, `hitPlayer`, `firePlayer`, `tickSpecialWeapons`, `grantInvulnerability`, `updateTimedProtection`, `spawnEnemy`, `spawnPickup`, `supply`, `randomGun`, `collect`, `explode`, `spark`, `decal`, `floatText`, `addScore`, `announce`, `recordBump`, `recordAlive`, `recordPlayer`, `roomRecord`, `finishRoom`, `finishPrizeRoom`, `clearWave`, `startWave`, `updateEncounter`, `updateCircuit`, `enterCircuitRoom`, `endRun`, `arcadeEntranceStep`, `arcadeDismissRules`, `arcadeHUD`, `grantGiftStat`, `extendWeaponGift`, `giftDetail`, `bonusText`, `bonusValue`, `pickupRange`, `layoutSponsorGifts`, `updateHUD`, `hudText`, `hudHTML`, `inputVector`, `clampPlayerToRoom`, `hostileCount`, `coopAnyAlive`, `coopLiving`, `coopNearest`, `coopSwitch`, `coopWith`, `coopAreaHit`, `coopMoveHost`, `coopEvent`, `audio.play/say/crowd`, and room hooks: X (`xEnemyUpdate`, `xBullets`, `xSplash`, `xMotion`, `xMove`, `xVisible`, `xRaySurface`, `xRescuePlayer`), Ringfall (`hEnemyUpdate`, `hUpdateShots`, `hPlayerTick`, `hMove`, `hSafe`, `hFX`), Robotron (`rEnemyUpdate`, `rBulletContact`, `rShotStep`, `rClearShot`, `rFX`), Tilt (`tEnemyUpdate`, `tBulletContact`, `tShotWall`, `tPushFromBumpers`, `tState`, `tFXStep`), Gauntlet (`gEnemyUpdate`, `gMove`, `gBulletWall`, `gFoodHit`, `gMagicImpact`, `gVisible`, `gRay`, `gSafe`, `gHero`, `gUpdateFX`), Geometry (`updateGeoEnemy`, `geoTailBlocks`, `updateGeometryVisual`), Paint (`inkPlayerTick`).

Called by: the frame loop, dev fast-forward and room editor (`update`); `coopBase` (3536) keeps the unwrapped `update`, `updatePlayer`, `updateEnemies`, `updateBoss`, `updateItems`, `updateExpansion`, `leaveVehicle`, `chooseSponsorGift`; rooms call `emitBullet` (1863, 2178-2179, 4844-4845, 4898-4899), `splash`/`rocketBlast` (2020-2023, 4829, 5611), `creditEnemy` (2110, 5254, 5519), `rayCircle` (1726, 1986-1987, 2015, 6083), `nearby`/`buildGrid`; co-op calls `stepPlayerMovement` (3618-3626 host replay, 4191 guest prediction); `leaveVehicle` from `hitPlayer` (1331), X room entry (1908), Ringfall entry (5821), the arcade room action (7167), keys (8850) and pad (8941), co-op guest action (3872); `boardVehicle` from dev (6737); `offerSponsorGifts` from `clearWave` (1096); `refreshBoostPanel` from `pauseGame` (3526); `refreshBonusHUD` from `updateHUD` (3510).

Globals read/written: `state`, `p`, `enemies`, `bullets`, `enemyBullets`, `pickups`, `particles`, `floaters`, `hazards`, `explosions`, `decals`, `boss`, `doors`, `flames`, `shotLines`, `sponsorGifts`, `abandonedRides`, `hostDeck`, `circuit`, `coop`, `dev`, `muted`, `announcerVolume`, `room`, `view.rotation` (via input).

Runtime wrappers that change behaviour (application order; the last applied runs first):
- `update`: 4547 co-op (guest no-op, per-player switching, team wipe 1.1 s), 6986 dev (infinite ability/weapon, map tour), 7137 arcade (gift timeout, Gauntlet class timers), 7648 Gauntlet class choice (freezes everything).
- `updatePlayer` 4556: co-op runs the base once per connected player with lives left (`coopLife(q) > 0`, so players waiting to respawn still count down `deadT`) inside `coopWith`, taking the guest's queued motion first (`coopTakeMotion`: at most 1 queued input per step, 3 when more than 6 are queued; a guest with no input this step stands still unless mid-roll).
- `updateEnemies` 4564: restores `p` after per-enemy switching.
- `updateBoss` 4565: runs as the nearest living player.
- `updateItems` 4566: nearest-player pickup routing.
- `updateExpansion` 4575: ticks other players' vehicle timers.
- `hitPlayer` 4579: co-op ignores disconnected or out players; posts `P2 DOWN / n LIVES LEFT`; an out player loses the vehicle silently (`p.vehicle=null`) and gets `deadT=999`.
- `leaveVehicle` 4581: a co-op guest sends `exitVehicle` instead.
- `addScore` 4582: co-op extra lives for everyone.
- `startBoss` 4588 (co-op protection for all), 6996 (dev tuning and start phase).
- `chooseSponsorGift` 4596: pass-through.
- `offerSponsorGifts` 7135: starts the 10 s gift timer.
- `announce` 7131: caps duration at 2.2 s and drops the sub line (affects every banner here).

## 12. Bugs, oddities and improvements

Proven from the code:
1. **Co-op: a guest's vehicle stays hit-tinted on the host (known bug; cause found).** `hitPlayer` sets `vehicle.hit=.08` for whoever was hit, but only the local player's vehicle `hit` decays (`updateExpansion` 2855); the co-op wrapper (4575-4577) decays other players' `flash` and `ttl`, not `hit`. Visible only when Dev `vehicle.armor` is 2 or more: with the default armor 1 the first hit destroys the vehicle, so there is no surviving tinted vehicle. All three vehicle sprites use the tint (`#fff6c2` jeep/heli, `#ffffd4` tank). Fix: one per-player vehicle upkeep loop.
2. **Abandoned vehicles can never be re-boarded.** `leaveVehicle(false)` stores the ride with `claimable:false` and nothing boards it again; it only explodes (harmlessly) when its timer ends. The float `ON FOOT / TIMER RUNS` and its drawn countdown suggest a return that does not exist. It also draws an empty gold health bar (hp 0 < maxHp 1 for jeep/heli, 3204).
3. **Banner subs and House phase hints never show.** The arcade `announce` wrapper (7131-7133) passes `''` as the sub, so `SECRET: 90s / ...`, `ONE LAST GIFT / ONE LAST DOOR`, `YOUR RUN ENDS ONLY AT THE CASH-OUT DOOR` and `HOUSE_PHASES[].hint` are dead text.
4. **Player bullets freeze during the House's death (2.9 s).** `bossDeath` is in neither phase list at 3109-3111, so `updateBullets` does not run; bullets hang in the air, then resume in the jackpot.
5. **Bullets that touch The House during a phase break are used up for nothing** (`bossHit` checks only phase `boss`; `damageBoss` ignores the damage while `transitionT > 0`).
6. **The `intro` countdown case (3115-3118) is unreachable**: the contestant entrance owns phase `intro` and returns early; its end calls `startWave(0)`.
7. **Co-op supplies favour the host.** The base step runs with `p = local player`, so `supply()` drops land near the host and The House's shield supply checks only the host's shield (3147).
8. **Dead data:** `gift.sponsor`/`SPONSORS` (never shown), `state.quip`/`quipT` (never drawn), `BONUS_TIERS[].chance`, `BOOSTS[].color`, vehicle `shootT`, gift `lock:.9` (layout overwrites .75).
9. **Host deck quirks:** `sort(()=>Math.random()-.5)` is a biased shuffle, and `pickHost` pops a line even when `hostLine` then refuses it (7 s spacing, busy voice), so lines are skipped.
10. **Records:** vehicles that became claimable never count as lifetime `kills` (`!e.claimable` check), and The House's kill is `state.kills++` with no record, chain or multiplier.
11. **House ram length ignores tuning:** `houseChargeEnd` uses the constant `510*.62` while the ram moves at `dv('boss.ramSpeed')` for at most .62 s.
12. **Flames vanish early:** culled outside x 56..904, y 63..493 (the old arena), while the floor now spans BOUNDS 12..948 x 22..538.
13. **Mine ring is smaller than its blast:** drawn radius 60 (3309) vs hit radius 62 centre-to-centre; hazards and mines also ignore the player's radius, unlike bullets.
14. **Point-test bullets:** hits are tested only at the new position. Safe at default speeds (fastest 880 u/s = 14.7 units per step vs the smallest hit diameter 24), but Dev speeds up to 1800 can tunnel through runners.
15. **Dev switches leave timers primed:** with `boss.attacks` off the House still shows volley tells, and `mortarT`/`addsT` stay ≤ 0 while disabled, so re-enabling fires at once.
16. **Gift timeout always picks the leftmost gift** (`personalGifts(q)[0]`), not the best or a random one.
17. **Phase 3 warnings are very short:** tempo 4 makes the pulse warning .26 s and the ram warning .29 s. To dodge a ram the player must move 61 units sideways before the House passes (`.29 + D/510` s at 205 u/s); assuming a .25 s reaction, a ram started within about 130 units cannot be dodged on foot. The pulse gap (80° between the nearest shots) is centred on where the player stood at the warning, so standing still is always safe from the pulse.
18. Minor: `emitBullet`'s cap counts dead bullets not yet removed; `captionT` goes negative; enemy contact in co-op checks only the nearest player; gift collection stops scanning after the first collector in a step even if the choice was refused.

Improvements for the rebuild (keep every feature):
- Determinism: this range has 10 lines using `Math.random`/`rnd`/`irnd` (2767, 2824-2825, 2908, 2933, 2949, 2961, 3105, 3150, 3153) plus `rollBonusTier`; give them named streams (enemies, gifts, boss, broadcast, demo) and move particles/sparks/smoke/embers to presentation streams. Replace `sin/cos/atan2/hypot` with `core/exact-math`. Replace the string-keyed `Map` grid with an integer cell array rebuilt each step (the World has no Maps or Sets; bullets' `hitIds` becomes a small id array).
- Make vehicle upkeep a per-player system (fixes bug 1) and let an abandoned ride be re-boarded until its timer ends (fixes 2; shows off the "keys are in it" show moment).
- Restore banner sub lines and show The House's phase hints (3).
- Keep player bullets moving (or clear them) in `bossDeath`; let bullets pass through the House during its phase break (4, 5).
- Co-op: drop supplies near a random or neediest living player; give shields when any player lacks one (7).
- Show the sponsor name on each gift ("SPONSORED BY TITAN MOTORS") instead of deleting it: cheap game-show flavour.
- Credit claimable vehicles and The House to the lifetime records; count the House kill in the chain display.
- Use swept-circle bullet tests (segment from `px,py` to `x,y`), and one shared `circleHitsPlayer(radius, addPlayerRadius)` rule for bullets, mines, hazards and the House.
- Give phase-3 warnings a floor (for example .45 s) or scale the ram warning by distance; keep the "halve each phase" idea for shots.
- Use BOUNDS for flame culling; draw the mine ring at its real radius; make the gift timeout pick at random (or the highest tier).
- Fix the shuffle (Fisher-Yates on a named stream) and only pop a host line once it is accepted; move all voice gating into `sim/broadcast` as the map requires (no device-dependent refusal).
- Drop the unreachable `intro` countdown or fold it into the entrance.
- Promote the hard-coded enemy numbers in 3.8 into a data table (`content/enemies`) with tuning declarations.

## Verifier additions

Independent check against `legacy/js/game.js` 2764-3162 and the callees named above. Earlier sections were corrected in place: ram cost list (3.4), spawn protection covers every damage source (3.8), armed-mine behaviour (3.8 table), `startBoss` clears enemy bullets and its wipe rule (3.12), House intro behaviour (3.12), jackpot runs the player and circuit (3.12), input-lock effects (3.16 step 4), Double Deal off in themed rooms (3.5), wrapper order after the base step (3.16 mapping), co-op `updatePlayer` runs for players with lives left, including dead ones (11), `VOICE_PRIORITY` phase2 (4), when bug 1 can actually be seen (12), gamepad/touch side effects of `inputVector` (7).

Spot-checked and confirmed (a selection): `VEHICLE_STATS` and `ENEMY_SPECS` rows; jeep reach 196 (circle < 251, back off < 126) and helicopter 254 (309/184); gunner/tank reach 215/255 and back-off 125 at .4; locks .45/.48 with speed x.5/.65/.32; shot speeds 185/166/170/140 and fan offsets ±.06, ±.13, ±.18; resets 2.05/2.6/2.5/`rnd(1.5,2.4)`; mine 85/.9/58/62; separation force 75 and min gap +2; enemy clamp 10..950 x 18..542; smoke below 40% hp; `emitBullet` cap (>190) and hit radius `q.r+b.r-2`; House start timers (shotT 1.8, ringT 5, addsT 9, chargeT 8, mortarT 2.5), phase-entry timers (1/.9, 1.5, 2.8, 3.8), volley 1.55/.52, spiral .24/.86, mortar 4.1/1.5/36 with 88 spacing and ∓28 y offsets, pulse 3.6/1.05 with 12 of 18 slots, ram 510/.62/1.15/5.8/1.2, drift constants and clamp 137..823 x 135..397; pickup ranges 210/69/55, pull 420/285, collect 22/28; `bonusTierOdds` table; `BOOSTS` tiers; gift layout `329+151*i`, y 365/360/280, lock .75, reach 25; frame loop `.085`/`.3`; explode shake `min(8,r/14)`; respawn spot lists; `rayCircle`/`rayWallDistance`; tossed weapon r10/.95 s/520.

### Extra mechanics not stated above

- **Rocket direct hit:** no separate impact damage. The rocket dies and `splash(b.x,b.y,rocketBlast(b),b.damage)` hits everything within `blast + e.r` for the full damage, including the struck enemy. A non-laser bullet that overlaps an enemy and The House in the same step damages both (one bullet, two hits, one `state.hits++`).
- **Grid staleness:** bullets use the grid rebuilt at the end of `updateEnemies`. Enemies added later in the same step (House reinforcements, `updateEncounter`, room steps) are not bullet targets until the next step, which is harmless because they are still spawn-protected. In `jackpot` the grid is not rebuilt, but the enemy list is empty then. Separation inside `updateEnemies` reads the grid built at loop start, using live positions of enemies already moved this step.
- **Locked shooter with `spawn > 0`:** stays locked and slowed, `tell` keeps falling below 0 (no tell line drawn), and it fires on the first step with `spawn <= 0`.
- **Respawn scoring** reads every entry of `enemies` (dead ones not yet filtered and claimables included). The default spot (480,350) is used only if every candidate scores -1 or less, which can happen only when The House overlaps all of them.
- **`stepPlayerMovement`:** `p.moving`, `walk` and the vehicle `heading` come from the intended displacement (before walls and the clamp); the returned distance (lifetime `distance` record) is the real displacement. Jeep/tank velocity is recomputed every step, so the clamp zeroing matters only for the helicopter's inertia.
- **House phase change extras:** `enterHousePhase` sets `phaseT=0` and `damageFxT=0` (the first vent smoke comes on the first step after the break). `addsT` is not reset and does not advance during breaks; `b.t` (drift clock) and `combatT` do. The break's banner duration is `phaseBreak` (1.8 s, capped at 2.2 by the arcade wrapper).
- **House contact radius** is `56 + p.r - 5`: 61 on foot, 69 in a vehicle (a helicopter pilot is hit too).
- **House death explosions** start on the first `bossDeath` step (`deathBoom` starts at 0).
- **Pickup clamp:** `spawnPickup` clamps every item to x 100..861, y 103..454, so jackpot drops near the House bunch up against those limits. In Ringfall, gun drops become weapon racks instead (`state.halo.racks`).
- **Banner cap and host quips:** through the arcade wrapper, `announce` sets `hostQuiet = t + min(2.2, duration) + 1`, so unforced host quips are blocked for up to 3.2 s after every banner. Forced lines ignore this. `captionT = max(duration + 2, 5)`.
- **Room challenge counters:** boarding and claim timeouts both go through `creditEnemy`. They add value x mult to the score and count toward the room record's `kills`, `chain`, `vehicles` (and `air` for a helicopter), though not toward the lifetime kill record.
- **Co-op extra life (`addScore` wrapper 4582):** every other connected player gains the same number of lives. Anyone who was out (`deadT > 10`) returns with `deadT=.85` and `invuln=4`, and so does the host if it had 0 lives.
- **Gift scan `break`:** when a collector is found, the later gifts in the list skip their `lock` countdown that step. That is a one-step delay, negligible.
- **`refreshBoostPanel` in co-op:** it is built from the current `p`. When `chooseSponsorGift` calls it inside `coopWith(collector)`, the host's hidden pause panel briefly holds the collector's bonuses. `pauseGame` (3526) rebuilds it, so nothing wrong is ever shown.
- **Ringfall pause panel:** Ringfall (`halo`) is a themed room, so `currentPerk()` is null. The ` LV n` suffix never shows there, the heading is always `STARTING PERKS DISABLED`, and `NEXT GIFT ×2` never shows.
- **Title demo:** extra enemies come from `spawnEnemy(type, door)` without its `demo` flag, so they enter at doors (door lights flash) with hp x `coopHealthScale()`. The first 24 come from `resetRun(true)` (every 7th a gunner, every 5th otherwise a runner, placed at random). Gunners never fire in the demo, and there is no contact damage and no mine blast damage. The demo runs no `updateBoss`, `updateExpansion` or `updateCircuit`, so flames, shot lines and gift locks do not tick. `addScore` returns in title mode, `audio.play` is silent and `hostLine` refuses, but `state.kills`/`chain` still count.
- **Phase gate on damage:** `hitPlayer` does nothing outside `combat`, `boss`, `intro` and `bossIntro`. In `intermission`, the exits and `jackpot`, contact, mines and hazards are harmless, and enemy bullets are still removed on contact.
- **Claimable edge case:** if the boarding condition holds but `boardVehicle` refuses (not play mode), the timeout branch is skipped that step.

### Extra oddities

19. **The pulse warning shows a smaller gap than the real one:** the drawn arcs leave ±1.5 slots (±30°) around each gap centre, but the nearest shots fly at ±2 slots (±40°). The warning therefore errs on the safe side.
20. **Damage smoke timer runs in phase 1:** `damageFxT` falls in phase 1 with no effect, since `enterHousePhase` resets it to 0.
21. **`hitPlayer` checks the input lock first:** the .15 s/.18 s lock after the entrance and rules card makes the player fully immune and unable to collect. Keep this if the rewrite uses an input lock, or state it as intended.
