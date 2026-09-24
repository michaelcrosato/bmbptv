# Wars of Geometry: rebuild reference

Source: `legacy/js/game.js` lines 480-930 (read-only), plus the call sites listed in section 11.
All line numbers below refer to `legacy/js/game.js` unless another file is named.
World units: the arena is 960 x 560; collision bounds `BOUNDS={l:12,r:948,t:22,b:538}` (line 15). Time is seconds; the fixed step is 1/60 s.

## 1. Purpose

A neon vector-arena themed room ("WARS OF GEOMETRY", tier 3): 75 seconds of adaptive enemy arrivals from eight geometric enemy types, then clear the rest, take a gift and exit.
Its signature is black holes (shoot one to switch on its pull, it swallows enemies, destroy it for a chain blast), a stretchy background grid, neon particles and bloom.
It is reachable only as a solo practice run from the main menu (Featured maps, "MAP 10") and from Dev Mode; it is not on the 9-room route and has no secret room.

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| Header comment (host sends state + burst events; clients draw sparks) | 480-481 | |
| `GEO_SPECS` enemy stats `[hp, speed, radius, value]` | 482-486 | merged into `ENEMY_SPECS` at 6297 |
| `GEO_COLORS` | 487 | |
| `geoPractice`, `geoGlow` globals | 488 | `geoGlow` loads from save (`saved.geoGlow!==false`) |
| `geo` presentation object, light (960x560) and bloom (320x187) canvases | 489-492 | |
| `isGeoRoom`, `isGeoEnemy`, `geoRandom` (seeded PRNG) | 493-495 | `geoRandom` is also used by Gauntlet floor paint (4950) |
| `resetGeometry` (grid build, body class) | 496-502 | |
| `geoParticleCap`, `geoParticle` | 503-508 | |
| `geoImpulse` (grid push) | 509-512 | |
| `geoBurst` (death explosion, wave ring, grid shove, shake, co-op event) | 513-535 | |
| `geoHit` (hit sparks, black hole activation) | 536-541 | |
| `GEO_SHAPES`, `GEO_OCTAGON`, `GEO_SHIP_BODY` | 542 | verbatim vector data |
| `PICKUP_WEAPON_LABELS`, `PICKUP_ITEM_LABELS` | 543 | |
| `geoShape`, `geoAngle` | 544-545 | |
| `initGeoEnemy` (spawn placement) | 546-557 | |
| `chooseGeoEnemy` (spawn mix) | 558-566 | |
| `geoEnemyDeath` (burst, snake links, splitter shards, hole chain blast, drops) | 567-591 | |
| `updateGeoEnemy`: black hole | 595-615 | |
| `updateGeoEnemy`: wanderer / weaver / snake / repulsor steering | 616-640 | |
| `updateGeoEnemy`: separation, easing, clamp, tail follow | 641-651 | |
| `updateGeoEnemy`: contact damage | 652-658 | |
| `geoFrontShield` (repulsor damage filter) | 659-665 | |
| `geoTailBlocks` (snake tail eats projectiles) | 666-676 | |
| `updateGeometryVisual` (particles, waves, trails, thrusters, motes, grid springs) | 677-712 | |
| `geoPath`, `geoStroke`, `geoCircle`, `geoBackdrop` | 713-718 | draw helpers |
| `drawGeoGrid` | 719-731 | |
| `drawGeoDoors` (+ double neon border) | 732-751 | |
| `drawGeoEnemy` | 752-777 | |
| `drawGeoPlayer` (vector ship) | 778-855 | copy the ship coordinates verbatim from 787-852 |
| `drawGeoPickup` | 856-870 | |
| `drawGeoShots` | 871-883 | |
| `drawGeoParticles` (batched sparks, waves, legacy particles, explosions) | 884-901 | |
| `drawGeometryWorld` (layer order, bloom) | 902-922 | |
| `beginGeometryPractice`, `leaveGeometryPractice` | 923-929 | |
| Encounter profile `ENCOUNTERS.geometry` | 1424 | `{seconds:75,target:[14,36],cap:88,burst:4,interval:.91}` |
| Rules card `ARCADE_RULES.geometry` | 1514 | |
| Combat context prompt | 1568 | |
| Room catalogue `ROOMS.geometry` | 2436 | name, tier, challenge, spawn text, gun, colour |
| Theme guide `MENU_THEMES` geometry entry | 8253-8256 | |
| Menu icon SVG path | 8270 | |
| Dev schema, Geometry behaviour group | 6412-6421 | |
| Dev schema, Effects group | 6475-6482 | |
| Dev presets `geometry` and `stress` | 6793, 6796 | |
| Stylesheet | `legacy/css/geometry.css` (5 lines) | body class `geometry-room` |
| Title button markup | `legacy/index.html` line 53 | replaced at runtime by the Featured-maps card |

## 3. Mechanics

### 3.1 Room flow (what the room gets from the shared wave runner)

Geometry has no `kind`, no spawn blueprint (`ORDINARY_SPAWN_MIXES` has no `geometry`, so `roomSpawnPlan('geometry')` is `null`) and no secret. It therefore runs the generic adaptive encounter with plan defaults.

1. `enterCircuitRoom('geometry', entrySide)` (2600): `themePerkTransition` stashes the player's inventory (`q.themeOriginal`) and resets the weapon to `blaster` because themed rooms disable starting perks (375-378, 402-412); `resetGeometry(true)`; clears all entity lists; `placeAtEntry(side)` (entry 2 = south, player at (480,445) in the standard layout or (480, BOUNDS.b-35=503) when `adaptive.kind` is set, `invuln>=2.5`, `doorLock=1`); doors reset; `startWave(state.round)` with `round = tier-1 = 2`; `arcadeShowRules('geometry')` opens the rules card.
2. `startWave` (1077-1087): phase `combat`; `startEncounter('geometry')`; `supplyT=2.5`; chain/mult reset; `announce(cfg.name, cfg.challenge, 'wave', 3, 'NEON GRID / 75 SECONDS / Q FOR MAP')`; spawns a `spread` pickup at (p.x+65, p.y-45) clamped to x 140..820, y 125..430, ttl 45; `audio.play('go')`; all four doors get `warn=1.5` (pattern `[0,1,2,3]`). **Verifier:** `announce` is wrapped at 7130-7133 (`arcadeBaseAnnounce(title,caption,voice,Math.min(2.2,duration),'')`), so every banner lasts at most 2.2 s and its subtitle is always blanked: "NEON GRID / 75 SECONDS / Q FOR MAP" is never shown. The caption lasts `max(2.2+2,5)=5` s.
3. Rules card (1539-1547): combat is frozen (`update` returns at 3092, before `state.t`, effects, the encounter clock and the grid) for 4.5 s or until dismissed (Enter, Space, T, gamepad A or Y). It sets `state.banner=null`, so the entry banner never appears at all (it is not restored afterwards); the caption and the `wave` voice still play, and the rules text replaces the caption in `#a11yStatus`. Dismissing sets `arcadeInputLock=.18`, during which `hitPlayer` ignores hits (1325, via `arcadeInputBlocked`).
4. Encounter (`updateEncounter`, 1460-1499), with geometry values: duration 75 s; target count `round(14 + 22*progress) + (surge?6:0)`; surge when `elapsed%12 >= 8` or the last 10 s; cap 88 live hostiles; base group 4 (+2 in surge, +2 when live < 55% of target); interval 0.91 s x pace (0.60 when live < target, 1.30 when live > 1.3 x target, else 1); when live < 55% of target the timer is cut to at most 0.14 s. Each group: every member picks a door by cycling `[0,1,2,3]` by spawn index (if the player is within 92 of that door, it uses another door at least 150 away); the door gets `warn>=0.6`, `timer>=0.9`; 0.5 s later the group spawns (`chooseRoomEnemy` -> `chooseGeoEnemy(state.spawned)`), stopping at the cap. First group after 0.12 s.
5. At 75 s: arrivals stop; caption "No more arrivals. Clear the remaining enemies, then use a door."; float text "LAST ENEMIES" at (480,210).
6. Supplies (3121-3125): at 2.5 s a second `spread` pickup (ttl 17, 75-140 units from the player); then every 11.5 s a random gun from `['spread','rapid','rocket','laser','minigun','flame']`.
7. Clear (`clearWave`, 1088-1096) when the encounter is closed, `hostileCount()===0` and someone is alive: +$7,500 (tier 3 x 2500); banner "ROOM CLEAR / $7,500"; 4 prizes (tv, cash, gold, cash); sponsor gifts; exit portal north. `circuitNext('geometry')` is null, so the portal is `finish`, labelled "END ROOM TEST"; walking through it calls `endRun(true)`.

### 3.2 Enemy stats (`GEO_SPECS`, 482-486)

| Type | Dev name | HP | Speed | Radius | Value ($) | Colour |
|---|---|---|---|---|---|---|
| geoDiamond | Cyan diamond | 1 | 85 | 10 | 120 | #39bfff |
| geoWander | Purple wanderer | 1 | 48 | 10 | 100 | #bb72ff |
| geoWeaver | Green weaver | 1 | 91 | 11 | 180 | #68ff4d |
| geoSpinner | Pink splitter | 2 | 63 | 13 | 240 | #ff57d5 |
| geoShard | Pink shard | 1 | 132 | 6 | 65 | #ff83e5 |
| geoSnake | Yellow snake | 2 | 108 | 10 | 400 | #ffcf4a |
| geoRepulsor | Red repulsor | 3 | 58 | 13 | 400 | #ff4c70 |
| geoBlackhole | Black hole | 10 | 0 | 16 | 1000 | #ff653b |

Generic `spawnEnemy` (1061-1075): `hp = baseHp x coopHealthScale()` (connected players in co-op; Dev `test.healthScale` in solo tests); `speed = spec + rnd(-6,6)`; `seed = rnd(0,2pi)`; `spawn=.55` (overwritten to 0.85 below); `hit=0`, `tell=0`, `ramT=0`; the door gets `timer=.8`, `warn=.35`; then `initGeoEnemy`; then `devEnemyTune` (Dev only). Player: radius 10, speed 205.

### 3.3 Spawn placement (`initGeoEnemy`, 546-557)

Geometry enemies do not walk in through doors. The door only picks an edge. Up to 24 tries:
- x: west door (3) -> 94; east (1) -> 866; otherwise `rnd(112,848)`.
- y: north (0) -> 102; south (2) -> 457; otherwise `rnd(118,443)`.
- Accept when every living party member is more than 145 away and every live black hole is more than 125 away. If all 24 fail, the last try is used.

Then: `spawn=.85`, `geoAge=0`, `gvx=gvy=0`, `geoDash=0`, `geoTurn=rnd(2.2,3.3)`, `heading=aim=atan2(280-y,480-x)` (toward the arena centre), `geoActive=false`, `geoEat=0`.
Black hole: `speed=0`, x clamped to 130..830, y to 132..426. Snake: `geoTail` = `dv('geo.tail',12)` points, all at the head.

Spawn protection (shared code): `damageEnemy` ignores an enemy while `spawn>.34` (1252), and bullets and hitscan skip it (1361, 2962). So an arrival is shootable after 0.51 s but does not move or touch anyone until `spawn` reaches 0 at 0.85 s (`updateGeoEnemy` returns while `spawn>0`, 593). `spawn` counts down in `updateEnemies` (2898).

### 3.4 Spawn mix (`chooseGeoEnemy(index)`, 558-566)

`t` = encounter elapsed seconds, `index` = `state.spawned` (arrivals so far, excluding shards), `n = Math.random()`. First match wins:

| Rule | Result |
|---|---|
| `t>24` and `index%37===19` and fewer than 2 live black holes | geoBlackhole (indexes 19, 56, 93, 130...) |
| `t>29` and `index%13===7` | geoSnake (7, 20, 33, 46...) |
| `t>43` and `index%17===5` | geoRepulsor (5, 22, 39, 56...) |
| `t>18` and `n<.20` | geoSpinner |
| `t>9` and `n<.46` | geoWeaver |
| `n<.22` | geoWander |
| otherwise | geoDiamond |

Effective random mix: 0-9 s: diamond 78%, wanderer 22%. 9-18 s: weaver 46%, diamond 54%, wanderer 0%. After 18 s: spinner 20%, weaver 26%, diamond 54%, wanderer 0% (see bug B1). Shards come only from spinner deaths.
Dev overrides (`spawn.override`, `room.geometry.mix`) replace the chooser (2543).

### 3.5 Per-step enemy update (`updateGeoEnemy`, 592-658)

Called from `updateEnemies` (2910) after the shared burn tick. In co-op the host first switches `p` to the enemy's nearest living player (2897), so "the player" below is the nearest living player.

Order: return if `spawn>0`; `geoAge += dt`; type branch; then (not black hole) steering -> speed -> separation -> easing -> move and clamp -> tail follow -> contact test.

**Black hole (595-615).** Inactive: does nothing (no pull, no contact damage, not solid). Active:
- `reach = dv('geo.range',200) + min(geoEat,10)*5` (200..250).
- For each other enemy that is alive, not a black hole and not spawning: `d` = distance. If `d < e.r + q.r*.5 + 3`: swallow with `damageEnemy(q, 9999, noDrop=true, 'gravity', geoOwner)`, `geoEat = min(15, geoEat+1)`, skip the pull. Else if `d < reach`: move q directly toward the hole by `(1-d/reach) * 165 * dv('geo.pull',1) * dt`.
- For each living player (skip `deadT>0`): if `d < reach`, move them toward the hole by `(1-d/reach) * 70 * geo.pull * dt`, clamped to BOUNDS. If `d < e.r + q.r - 1`, `hurtPlayer(q)` (skipped in the title demo).
- `e.r = dv('enemy.geoBlackhole.radius',16) + min(geoEat,10)*.45` (16..20.5).
- If `geoEat >= dv('geo.eat',14)`: collapse with `damageEnemy(e, 9999, noDrop=false, 'gravity', geoOwner)`.
- Activation happens in `geoHit` (536-541): the first damaging hit sets `geoActive=true`, `geoOwner` = the shooter's pid, and gives the grid an inward pulse (`geoImpulse(x,y,-150,190)`).

**Default chase** (diamond, spinner, shard; also the base for the others): direction = unit vector to the player; `speed = e.speed`.

**Wanderer (618-622).** Ignores the player. `heading += sin(geoAge*.8 + seed) * .75 * dt`. Bounces: within 12 of the left or right bound while moving outward -> `heading = pi - heading`; within 12 of top or bottom while moving outward -> `heading = -heading`. Direction = heading.

**Weaver (623-629).** Dodges player projectiles. For each live bullet with nonzero velocity: `r = e - b`; `ahead = (r . v)/|v|^2` (seconds until closest approach); skip if `ahead<0` or `ahead>.25`; `miss = |r - v*ahead|`; keep the bullet with the smallest `ahead` among those with `miss < 38`.
- Danger: `n` = unit bullet direction; `cross = n.x*(e.y-b.y) - n.y*(e.x-b.x)`; `sign = sign(cross)`, or when 0, `+1` if `sin(seed)>=0` else `-1`; direction = `0.28*toPlayer + 1.7*sign*(-n.y, n.x)` (sideways, away from the shot line on the side it is already on); speed x1.15.
- No danger: `s = sin(geoAge*4 + seed)*.2`; direction = toPlayer + s*(-dy/d, dx/d) (a sideways weave).
- Ignores hitscan (minigun) and flames.

**Snake (630-633).** `target = atan2(toPlayer) + sin(geoAge*4.2 + seed)*.48`; `heading += wrap(target-heading) * min(1, dt*2.7)`; direction = heading.

**Repulsor (634-639).** Every step `geoTurn -= dt`, then the first matching state:
1. Dashing (`geoDash>0`): `geoDash -= dt`; direction = heading; speed = `dv('geo.dash',238) * dv('enemy.speed',1)` (ignores the per-type speed).
2. Telling (`tell>0`): `tell -= dt`; speed 5, creeping toward the player; heading stays locked; when `tell` reaches 0: `geoDash=.55`, `geoTurn=dv('geo.dashGap',2.8)`.
3. `geoTurn<=0`: start a tell: `tell=.6`, `heading` = angle to the player (locks the charge line), speed 5.
4. Otherwise walk toward the player and keep `heading` pointed at them (the shield faces the player).
Cycle: first tell 2.2-3.3 s after spawn, then tell 0.6 + dash 0.55 + walk 2.25 s (3.4 s).

**Movement (641-651), all non-hole types.**
- `v = normalize(direction) * speed`.
- Separation: for each `other` from `nearby(e.x,e.y)` (52-unit spatial grid built at the start of the enemy pass, 3x3 cells), skipping itself, dead ones and black holes: `r = e.r + other.r + 2`; if `0 < len < r`, add `(r-len)/r * 65` along the push-apart direction.
- Easing: `ease = 1 - exp(-dt*k)`, `k = 12` for weavers and 7 for the rest; `gv += (v - gv)*ease`.
- Position `+= (gv + separation)*dt`, clamped to `BOUNDS` inset by 3 (x 15..945, y 25..535).
- Snake tail: walk links from the head; any link more than 9 from the previous point is pulled to exactly 9.

**Contact (652-657).** Skipped in the title demo. For each living player (co-op, via `coopWith`) or the solo player: skip if they are dead, in a helicopter, or the enemy is dead. Hit if `dist < e.r + p.r - 1`, or (snake) any tail link is within `p.r + 4`. On foot: `hitPlayer()` (the shared code handles invulnerability, shields and lives). In a vehicle: if `ramT<=0`, `ramT=.25`, `damageEnemy(e, 2.5*(1+damage bonus))` and, if the enemy survives, `hitPlayer()`. Enemies do not die when they touch the player.

### 3.6 Damage filters and projectile rules

**Repulsor front shield (`geoFrontShield`, 659-665).** Called by `damageEnemy` (1252) before damage. It blocks the whole hit when all hold: `dv('geo.shield',true)`; the target is a repulsor; `kind==='normal'`; `damage<4`; not telling and not dashing; and the shooter (`recordPlayer(owner)`, the shooter's current position, not the shot's) is in front: `dot(unit(shooter-e), heading) >= .38` (within about 67.7 degrees). Effect: 7 sparks (fx on) or 2 (fx off) at 16 units ahead, angle `a = heading + rnd(-.8,.8)`, velocity `(cos a * rnd(80,160), sin a * rnd(80,160))` (two separate speed draws per spark, so not strictly radial, like B15), colour #ff7892, life .26, size 1; returns true (no damage, no hit sound, no `hit` flash, no damage number, no `geoHit`). The `damage<4` test uses the final scaled damage (`weaponBaseDamage x (1+bonusValue('damage')) x dv('player.damage')`, 1346), and earned sponsor damage bonuses stay active in themed rooms, so a large enough bonus lets a small weapon through.
Consequences: blaster, spread, rapid, laser (1.6) and minigun (1.12) are blocked from the front; rockets (5.5 direct and splash), flame ('fire'), burn ticks, black-hole blasts and swallows ('gravity') and wipes ('nuke') always get through; during the tell and dash the shield is down. A blocked projectile is still consumed (a laser passes on, since its hit ids include the repulsor).

**Snake tail blocks shots (`geoTailBlocks`, 666-676).** Called for every live player projectile before the enemy hit test (2962). Only in the Geometry room; rockets pass through. For each live, non-spawning snake, tail links 3 and beyond (links 0-2 overlap the head, so the head keeps a clean hit box): if `dist(bullet, link) < b.r + 4`, the bullet dies, with 3 sparks (#ffcf4a, velocity `rnd(-70,70)` per axis, life .18). Minigun hitscan (1365) also stops at links 3+ (circle radius 5), with no tail sparks. Flame cones ignore tails.

**Hit feedback (`geoHit`, 536-541).** On every landed damage to a geometry enemy (replaces the generic spark at 1255): 5 sparks (fx) or 2, angle random, speed 35-110, life .10-.26, size 1, type colour; grid push `geoImpulse(x,y,35,45)`; black hole activation (above). `damageEnemy` also sets `hit=.08` (white outline flash) and plays `hit`.

### 3.7 Death (`geoEnemyDeath`, 567-591)

Called from `damageEnemy` after `creditEnemy` (score) and after the shared 1.5% invulnerability drop roll (`!noDrop`, 1270). Order:
1. `geoBurst(x, y, colour, radius, e.type, geoAngle(e))` with radius 80 for a black hole; else 14 when `kind==='gravity'`; else 30 for a spinner; else 24.
2. Snake: for tail links 1, 3, 5...: 6 sparks (fx) or 2, speed `rnd(40,150)` drawn separately for x and y, life .25-.75, size 1.2.
3. Spinner, unless `noDrop` or `kind==='gravity'`: `cap = devProfile('geometry').cap` (88). For `i` from 0 while `i < dv('geo.children',3)` and `hostileCount() < cap`: angle `a = seed + i*2pi/children`; spawn a geoShard via `spawnEnemy('geoShard', i%4)` (saving and restoring that door's `timer` and `warn` so no door flashes); position `e + 15*(cos a, sin a)` clamped to BOUNDS inset 7; `gvx,gvy = 180*(cos a, sin a)`; `spawn=.42`. Shards do not advance `state.spawned`.
4. Black hole: `audio.play('boom')`; unless `kind==='wipe'` (never true, see B2): every other live enemy within `dv('geo.blast',158) + min(geoEat,10)*7` (158..228) takes `damageEnemy(q, 20*coopHealthScale(), noDrop=true, 'gravity', owner)`. A second hole caught in the blast dies and chains in turn.
5. Drops, only if `!noDrop` and `state.mode==='play'`: one roll `n`: `<.034` random gun; `<.051` shield; `<.067` nuke ("WIPE") (so 3.4% / 1.7% / 1.6%). Then, if fewer than 140 pickups exist, always a `geom` gem at `+-7` jitter, ttl 10 s, `bob = e.seed`.

`noDrop` is true for swallows, chain-blast victims and wipe kills, and also for two shared-code pulses around the player: the life-loss blast (`damageEnemy(e,20,true)` to every enemy within 90, 1331) and the shield-break pulse (`damageEnemy(e,3,true)` within 65, 1331). So those give no gems, no drops and no shards, but they still score and extend the chain. Both pulses are kind `'normal'`; the 3-damage shield-break pulse is below the repulsor threshold, so a repulsor facing the player blocks it.
A black-hole collapse (14 eaten) is `noDrop=false`, kind `'gravity'`, credited to `geoOwner` (the activator): it scores 1000 x mult, rolls the 1.5% invulnerability star and the drop table, leaves a gem, bursts at 80 and chain-blasts.
Random drops use `spawnPickup`'s default ttl of 14 s (the invulnerability star too). Every pickup position is clamped at spawn to x 100..861, y 103..454 (1219), so gems from kills near the walls appear inside that box.

### 3.8 Scoring

- Kill: `e.value x state.mult` (`creditEnemy`, 2780-2789). Chain: +1 per kill, reset 2.4 s after the last kill; `mult = min(5, 1 + floor(chain/10))`; a multiplier change floats "xN CASH" and plays `cash`. Swallows and blasts are credited to the hole's activator or killer, so black holes drive the multiplier.
- Gem (`geom`): `prizePayout(65)` = $65 x (1 + prize bonus); `cash` sound; 3 green sparks (#a5ff75, speed +-30, life .2, size .8); no float text (1240, 1246). It counts as a collected prize in stats.
- Room clear: $7,500 plus prizes (tv, cash $500, gold $1,500, cash $500) and sponsor gifts. Extra life every $250,000 (shared).
- Practice: the score shows but nothing is saved (see 3.11).

### 3.9 Pickups in this room

- WIPE (`nuke`): `useNuke(true)`. Starting perks are off in themed rooms, so `wipeCapacity()` is 0 and it detonates at once: all enemies take 30 damage (co-op: `max(30, hp+1)`), kind `'nuke'`, noDrop; banner caption "Bingo! Screen cleared."; label "BINGO!".
- Shield: 12 s. Guns: special weapon pickup. Invulnerability star: 1.5% on any dropping kill.
- Magnet range 55 x (1 + magnet bonus); pickup radius 22.

### 3.10 Presentation simulation (`updateGeometryVisual`, 677-712)

Runs in `updateEffects` every play step (also on co-op guests, 4183), only in this room. Nothing here affects gameplay.
1. `geo.time += dt`. If fx is off and there are more than 420 particles, drop the oldest down to 420.
2. Particles: `t -= dt`; `px,py = x,y`; `x += vx*dt`; drag `exp(-dt*(kind===1 ? 1.6 : 2.05))` on velocity; `angle += spin*dt`; remove when `t<=0`.
3. Waves: `t += dt`; remove when `t >= max`.
4. Trails, for every live enemy (id `'e'+id`) and every living player (id `'p'+pid`): sample the position when the accumulator passes 0.025 s (then reset to 0, so in practice every second 60 Hz frame); keep 5 points for enemies and 14 for players. Players moving faster than 10 units/s get thruster sparks: `a` = movement angle + pi; 2 sparks (fx) or 1 at 8 units behind, angle `a +- .22`, speed 35-100, colours #7cf5ff then #428aff, life .16-.42, size .9; with fx on, also `geoImpulse(x,y,10,44)`. Trails of vanished ids are deleted.
5. Each active, non-spawning black hole: with probability `dt*65` (fx) or `dt*12`, one orbital mote: random angle `a`, radius 26-94, velocity inward 50-95 plus tangential 55 (`vx = -cos(a)*s - sin(a)*55`, `vy = -sin(a)*s + cos(a)*55`), hole colour, life .55, size 1, kind 2. With fx on, a continuous inward grid pull `geoImpulse(x,y,-16,150)`.
6. Bullets, fx on: sample about 8 bullets (stride `ceil(n/8)`), each `geoImpulse(x,y,9,26)`.
7. Grid springs over interior nodes: `v += (-28*x + 12*(sum of 4 neighbour offsets - 4x)) * dt` (fx off: offsets and velocities forced to 0). Then for every non-edge node: `v *= exp(-4.5*dt)`, clamp v to +-280, `x += v*dt`, clamp offset to +-30. Edge nodes never move.

**Grid (`resetGeometry`, 496-502).** 37 x 20 nodes; base `bx = 56 + x*848/36` (23.56 spacing), `by = 62 + y*431/19` (22.68); `edge` = first or last row or column. `resetGeometry(active)` also clears particles, waves and trails, sets `geo.time=0` and toggles `body.geometry-room`. Called on room entry (2604), by `makeFloor` (323), by `resetRun` (1031) with false, and lazily by `drawGeometryWorld` (903).

**`geoImpulse(x,y,strength,radius)` (509-512).** No-op when fx is off or outside the room. `strength *= dv('fx.grid',1)`. For every non-edge node with base-position distance `1 < d < radius`: `v += unit(node - point) * (1-d/radius)*strength` (a negative strength pulls inward).

**Particle budget (503-508).** `cap = min(dv('fx.cap',1900), fx ? (touch.used ? 1100 : fx.cap) : 420)`. `geoParticle(x,y,vx,vy,color,life=.6,size=1,kind=0,angle=0,spin=0)` is dropped when the list is full; `life *= dv('fx.life',1)`. Kinds: 0 spark streak, 1 line fragment (outline edge), 2 mote (drawn like 0).

**`geoBurst(x,y,color,radius=24,shape='geoDiamond',angle=0,seed=random u32,send=true)` (513-535).**
- Only in this room. `random = geoRandom(seed)` (mulberry32 variant: `s=(s+0x6D2B79F5)>>>0; t=imul(s^(s>>>15),1|s); t^=t+imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/2^32`).
- `large = radius>=65`. Spark count `round((fx ? (large?170 : touch.used?60 : 78) : (large?34:14)) * dv('fx.particles',1))`.
- If `particles + count + 20 > cap`, delete the oldest `count+20`.
- Sparks, per i (random calls in this order: angle, speed, life, x jitter, y jitter, size): angle `random()*2pi`; speed `(45 + random()*255) * (large?1.6:1)`; life `.30 + random()*(large?1.05:.80)`; colour #e8fbff when `i%9===0`, else #52e7ff when `i%7===0`, else `color`; position +-2.5 jitter; size `.7 + random()*1.4`; kind 0.
- Outline fragments, one per edge of `geoShape(shape)` scaled by the spec radius `GEO_SPECS[shape][2]` (or 12): start at the rotated edge midpoint, fly outward from the centre at `80 + random()*120`; life `.48 + random()*.5`; size = half the edge length; kind 1; angle = edge angle + `angle`; spin `(random()-.5)*11`.
- Wave ring: at most 22 (drop the oldest); `{t:0, max: large?1.05:.65, r: radius*(large?3:3.4)}`.
- Grid: `geoImpulse(x,y, large?360:170, large?270:110)`. Shake (fx on): `state.shake = max(shake, large?3.5:.65)`.
- If `send`, the co-op host queues `coopEvent('geoBurst',{x,y,color,radius,shape,angle,seed})`. Guests (4134) replay it with `send=false`, `color = GEO_COLORS[shape]`, radius clamped 10..100, only if `shape` is a geometry type.

Burst sizes in practice: normal death 24 (ring radius 81.6), spinner 30 (102), gravity victim 14 (47.6), black hole 80 (large, ring 240, sparks x1.6).

### 3.11 Practice mode

- Entry: main menu -> Featured maps -> "MAP 10 Wars of Geometry" card -> guide overlay `geoGuide` -> "START PRACTICE ->" -> `menuStartPractice('geometry')` (8323-8332, requires `devSessionAllowed()`: solo, not online) sets `menuUI.practice='geometry'` and calls `beginGeometryPractice` (923-926).
- `beginGeometryPractice`: refuses in co-op; turns Dev Mode off; `recordCheckpoint()`; `geoPractice=true`; `resetRun(false)` (3 lives, 2 continues, perk null, no records because `recordBegin` returns early when `geoPractice`, 4324); `state.mode='play'`; `enterCircuitRoom('geometry',2)`; `circuit.path=['geometry']`, `edges=[]`; closes overlays; immersive mode; focuses the canvas. There is no perk choice and no contestant entrance.
- During play: canvas footer "ROOM TEST / SCORES NOT SAVED" (3499); pause menu shows "SOLO PRACTICE" and a "WARS OF GEOMETRY guide" button.
- End (`endRun`, 1332): no new best; eyebrow "WARS OF GEOMETRY TEST", heading "GRID CLEARED." or "TRY ANOTHER LINE.", note "Practice only. Scores and player records were not saved.", rank "ROOM TEST" / "NO RECORD SAVED", again button labelled "PLAY THE FULL SHOW" but it restarts the practice (B6).
- Leaving: "Main menu" (`menuHome`, 8311-8317) clears `geoPractice`. `leaveGeometryPractice` (927-929) is unreachable (B7).
- Dev Mode tests of this room (Quick Test default room is `geometry`; presets `geometry`, `stress`) are a separate path: Dev Mode on, `dv` values live.

## 4. Data tables

**Shapes (542)**, unit coordinates scaled by the enemy radius and rotated by `geoAngle`:

| Shape | Points |
|---|---|
| geoDiamond | (0,-1.2) (.83,0) (0,1.2) (-.83,0) |
| geoWeaver, geoSpinner | square (-1,-1) (1,-1) (1,1) (-1,1) |
| geoShard | triangle (0,-1.15) (.95,.75) (-.95,.75) |
| geoSnake | arrow (1.1,0) (-.8,-.7) (-.35,0) (-.8,.7) |
| geoRepulsor | arrow (1,0) (-.75,-.95) (-.2,0) (-.75,.95) |
| geoWander | 8-point star (0,-1.2) (.3,-.3) (1.2,0) (.3,.3) (0,1.2) (-.3,.3) (-1.2,0) (-.3,-.3) |
| geoBlackhole (fallback) | `GEO_OCTAGON`: 8 points `(cos(i*pi/4), sin(i*pi/4))` |
| Player ship body (`GEO_SHIP_BODY`, world units, nose +x) | (13,0) (9,-5) (3,-8) (-3,-8) (-9,-5) (-12,0) (-9,5) (-3,8) (3,8) (9,5) |
| Snake tail link | diamond (1,0) (0,-1) (-1,0) (0,1) |
| Pickup | diamond (0,-1) (1,0) (0,1) (-1,0) |

**Rotation (`geoAngle`, 545):** snake and repulsor: `heading`; diamond: `sin(geo.time*1.8 + seed)*.12` (wobble); wanderer: `geoAge*1.8 + seed`; weaver: `geoAge*.8 + seed`; spinner, shard and black hole: `geoAge*2.4 + seed`.

**Pickup labels (543):** weapons BLASTER, SPREAD, RAPID, ROCKET, LASER, MINIGUN, FLAME (glyph "+"); items nuke -> WIPE (glyph "B"), shield -> SHIELD ("S"), heart -> LIFE ("$"); anything else -> PRIZE ("$"); invulnerability -> gold star + "INVULN".
Pickup colours: gem #8dff65; weapon `WEAPONS[type].color`; nuke #ff76df; shield #69ffef; other #ffe08a.

**Encounter profile (1424):** seconds 75, target 14 -> 36, cap 88, burst 4, interval 0.91. Room row (2436): tier 3, theme `geometry`, count 100 (unused), ports `[[0,'last'],[1,'tilt']]` (unused for travel), gun `spread`, colour #72dcff, map pos [565,334] (unused; not on the route map), pattern [0,1,2,3].

**Timers and constants summary**

| Constant | Value | Line |
|---|---|---|
| Spawn-in time (arrivals / shards) | 0.85 / 0.42 s | 553, 577 |
| Shootable when `spawn <=` | 0.34 s | 1252 |
| Spawn distance from players / holes | >145 / >125 | 550 |
| Hole pull (enemies / players) | 165 / 70 units/s at the centre, linear falloff | 605, 609 |
| Hole swallow distance | `e.r + q.r*.5 + 3` | 601 |
| Hole collapse after | 14 eaten | 613 |
| Hole blast damage | 20 x health scale | 583 |
| Repulsor tell / dash / gap / speed | 0.6 s / 0.55 s / 2.8 s / 238 units/s | 636-638 |
| Shield cone | cos >= .38 (67.7 deg), damage < 4, kind normal | 660-662 |
| Weaver look-ahead / miss radius | 0.25 s / 38 | 627 |
| Snake wiggle / turn rate | .48 rad at 4.2 rad/s / 2.7 per s | 631-632 |
| Tail link spacing / block radius | 9 / `b.r+4` (hitscan 5) | 651, 670, 1365 |
| Separation push | 65 units/s max | 646 |
| Velocity easing rate | 7 per s (weaver 12) | 648 |
| Splitter shards: count / launch speed / offset | 3 / 180 / 15 | 573-577 |
| Gem value / ttl / pickup cap | $65 / 10 s / 140 | 1240, 589 |

## 5. Player-facing text

- Room name "WARS OF GEOMETRY"; short "WARS OF GEO" (2436).
- Room challenge (2436, shown as the entry caption): "A neon vector arena. Dodge green squares. Pink squares split into three. Hit snake heads. Flank red shields. Shoot a black hole to start its pull; destroy it for a chain blast."
- Spawn line (2436): "Diamonds, wanderers, weavers, splitters, snakes, repulsors, black holes".
- Entry banner subtitle (1082): "NEON GRID / 75 SECONDS / Q FOR MAP". Dead text: the `announce` wrapper (7131) blanks every subtitle, and the rules card nulls the banner anyway. The entry banner title "WARS OF GEOMETRY" is also nulled by the rules card; the challenge text survives only as the caption.
- Rules card (1514): room "WARS OF GEOMETRY", action "READ THE SHAPES", steps "01 Shoot snake heads. Flank red shields." "02 Black holes pull enemies into chains." "03 Survive 75 seconds, then clear the grid."; perk line "STARTING PERKS OFF · EARNED STATS STAY" (1579); screen-reader text: "WARS OF GEOMETRY. READ THE SHAPES. <steps joined> . Combat is paused. Enter or Let's go to start." (1547).
- Combat context prompt (1568): "HIT SNAKE HEADS · FLANK RED SHIELDS".
- Arrivals end (1466-1469): caption "No more arrivals. Clear the remaining enemies, then use a door."; float "LAST ENEMIES".
- Clear (1093): banner "ROOM CLEAR / $7,500" (2.2 s after the wrapper), caption "Choose one floating gift. Then leave through an open door."; the subtitle "PICK ONE / WALK TO AN EXIT" is blanked by the wrapper (7131). The gift choice lasts 10 s (`offerSponsorGifts` wrapper, 7135). Exit portal label "END ROOM TEST" (2578).
- Wipe pickup (1139-1140): banner-free; caption "Bingo! Screen cleared.", float "SCREEN WIPE!" (cyan, size 2) at the player, plus the pickup float "BINGO!".
- Theme guide (8253-8256): card "MAP 10", name "Wars of Geometry", kind "Neon arena + chain blasts", "VIEW GUIDE →", aria "View Wars of Geometry guide"; eyebrow "FEATURED THEME MAP / WARS OF GEOMETRY"; title "WARS OF GEOMETRY"; intro "Survive the neon arena, then clear the last enemies and collect one gift."; rules "KEEP MOVING: Enemies arrive for 75 seconds. Clear the remaining enemies after the arrival timer ends." / "HIT THE HEAD: Shoot snake heads, not their tails. Change direction to keep a clear route through the room." / "USE BLACK HOLES: Shoot a black hole to start its pull. Destroy it to trigger a chain blast."; controls "Use the normal move and fire controls. Starting perks are disabled; earned sponsor stats stay active. Q opens the circuit map. Z changes the camera view. Neon glow can be changed in Settings."; status "Solo practice. Scores and records are not saved." (from the title) / "Room guide. Return to your current run when ready." (from pause) / "Room guide. Open a practice run from the main menu." (from help, 8344); button "START PRACTICE →". Icon SVG path at 8270. Accent colour #83ccee.
- Practice: footer "ROOM TEST / SCORES NOT SAVED"; end screen strings listed in 3.11; pause meta "SOLO PRACTICE · N LIVES"; pause button "WARS OF GEOMETRY guide" (8712).
- Unreachable today: `finishPerkSelection` announce "WARS OF GEOMETRY" / "Room test. Scores and records are not saved." / "75 SECONDS / MOVE + SHOOT / STARTING PERKS OFF" (1034); perk overlay "WARS OF GEOMETRY / PRACTICE / STARTING PERK" (8720); `index.html` button "TRY WARS OF GEOMETRY / SOLO TEST / NO SAVED SCORE" (replaced by the card); pause button "RETURN TO TITLE" (#geoExitPractice).
- Settings: "Neon room glow" (8537; original markup "NEON ROOM GLOW"); "Screen shake + flash" is the fx switch.
- Pickup labels on the canvas (bold 8px Courier New): see section 4.
- Dev Mode: group "Geometry behavior" / "Extra settings for splitters, snakes, shields, and black holes."; enemy names in section 3.2; statuses "Geometry enemies need the Geometry room. Select its shortcut in Quick Test.", "Vehicles cannot be boarded in the Geometry room.", "Open the Geometry room to test a neon burst."; shortcut "WARS OF GEOMETRY"; preset button "WARS OF GEOMETRY FX", preset status "Wars of Geometry effects preset"; override help "Geometry types require the Geometry room. Other rooms keep their original mix."

## 6. State

**Per enemy** (the geometry network field list at 3979/3986 is `gvx gvy geoAge geoDash geoTurn geoActive geoEat geoOwner geoTail` plus the common fields):

| Field | Type | Used by |
|---|---|---|
| `gvx`, `gvy` | number, units/s | eased velocity (all but hole) |
| `geoAge` | number, s | wander drift, weave, snake wiggle, spin angle |
| `geoDash` | number, s left | repulsor |
| `geoTurn` | number, s to next tell | repulsor |
| `geoActive` | boolean | black hole switched on |
| `geoEat` | int 0..15 | black hole swallow count |
| `geoOwner` | int pid | black hole credit |
| `geoTail` | array of [x,y], length `geo.tail` | snake |
| shared: `heading` (rad), `tell` (s), `spawn` (s), `seed` (rad), `hit` (s), `ramT` (s), `speed`, `r`, `hp`, `maxHp`, `value`, `id`, `type`, `x`, `y`, `dead` | | |

**Per room, presentation only** (`geo`, 489): `time` (s), `particles[] {x,y,px,py,vx,vy,c,t,max,size,kind,angle,spin}`, `waves[] {x,y,c,t,max,r}` (max 22), `trails: Map id -> {points[[x,y]], x, y, t}`, `grid[] {bx,by,x,y,vx,vy,edge}` (740 nodes), `cols`, `rows`, `active`, the light and bloom canvases, and `geoBackdropCache` (radial gradient).

**Per run:** `geoPractice` (boolean; acts as the run-config flag "practice, no records"; the room editor test also sets it, 9184). Shared run state used: encounter, chain/mult, score, `circuit.records.geometry`.

**Per player:** nothing new. Reads `x, y, r, aim, pid, hit, invuln, shield, deadT, vehicle, lives, connected`; the black hole writes `x, y`. `themeOriginal` (shared themed-room code) holds the pre-room inventory.

**Settings (persisted in localStorage `bmbp-tv-v1`):** `geoGlow` (default true), `fx` (default: not prefers-reduced-motion).

**Survives between rooms:** only `geoGlow`, `fx` and `geoPractice`. All `geo` visuals reset on entry and exit. If a cleared geometry room is re-entered (Dev tour only), the shared code shows "BACK TO WARS OF GEO".

## 7. Controls and input

- Normal twin-stick: move WASD / left stick / touch-left; aim and fire arrows / IJKL / right stick / mouse / touch-right. No room action: T does nothing here, and Space (starting perk) is disabled in themed rooms.
- Rules card: Enter, Space, T, gamepad A or Y, or the button; auto-dismiss after 4.5 s.
- Q map (shows the route map with the Money Pit selected, B19), Z camera, Esc or P pause (shared).
- Mouse: a neon crosshair (#a6eeff, width .9, arms 3-7 units) is drawn when the mouse is active, in play, and touch has not been used (920).
- `touch.used` lowers the particle cap to 1100 and small bursts to 60 sparks.

## 8. Sounds and voice

| Trigger | Sound / voice | Where |
|---|---|---|
| Room start | `go`; voice `wave` (clipLuck + clipNeed, or clipLuck) | startWave 1082-1084 |
| Any landed damage (incl. swallows, blasts) | `hit` | damageEnemy 1254 |
| Black hole dies | `boom` | 580 |
| Multiplier rises | `cash` + float "xN CASH" | 2786 |
| Gem collected | `cash` | 1245 |
| Weapon, shield, invulnerability pickup | `power` + voice `powerup` | collect |
| WIPE pickup | `nuke` + voice `nuke` | detonateWipe 1139 |
| Every 11th kill | host line from `streak` (loveIt, warranty, cleanup, overtime, premium) | 2788 |
| Room clear | `clear` + host line from `gifts` (fanGift, sponsorGift) | 1094 |
| Door crossing | `clear` | transition 1102 |

There is no room-specific music, and no sound for a shield block, tail block, hole activation, hole collapse (other than `boom`) or split.

## 9. Drawing

**Layers (902-922),** inside the shared camera transform and screen shake:
1. `drawSurround` (3474): whole view #02040d.
2. `drawGeoGrid(ctx)` (719-731): fill #02040d over 960x560; radial gradient backdrop centre (480,280), r 50 -> 520, #071322 -> #02040c, in rect (56,62,848,431); clipped to that rect: every row and column through the displaced nodes, #205272, width .7, alpha .5; then every 4th row and column, #4994b6, width .65, alpha .24.
3. `drawExtendedFloor()` (7471-7490, shared): outside rect (72,82,816,395) fill #020815 and a static 40-unit grid #17657c (width .6, alpha .5); rail `strokeRect(3,13,954,534)` width 3 #17657c; door plates (#020815, bar #7cf4c5 when the exit is open, else #17657c). This hides the stretchy grid outside the centre rectangle (B3).
4. Offscreen light canvas (960x560, round caps and joins), in order:
   - Doors (732-751): per door, a 88x30 open bracket rotated to the door, colour #72ffc8 if it is an open exit (plus a chevron, width 2), #ff54ce while `warn>0`, else #3873a2 (alpha .85), width 1.4; closed doors show a bar that shrinks as `open` rises. Double border (outer width 1.3 alpha .75, inner inset 4 width .7 alpha .26, #499dcd) along x 56..904, y 62..493 with gaps at x 437-523 and y 237-323.
   - Pickups (856-870): hidden on alternate 1/6 s frames when `t<1.5`; bob `sin(geo.time*3 + bob)` x 1.5 (gem) or 3; gem diamond r 3.3, stroke 1.2, fill alpha .65; others diamond r 10, stroke 1.5, label at -15 and glyph at +3 (text kept upright against camera rotation).
   - Enemies (752-777), geometry types only: spawn-in = two shrinking rings (r `12+spawn*35` alpha .6 width 1; r `8+spawn*20` alpha .35 width .7) and body alpha `clamp(1-spawn/.95, .1, 1)`. Black hole: ring r+5 width 2 (alpha .95 active, .48 idle); three ellipse arcs (radii r+10 x .72r, tilt .35, arc .1..1.4pi, width 1.1) rotating at 2.4 rad/s active (#ffb263) or .65 idle (type colour); active outer pulse ring `r+18+3*sin(5t)` #ff436f alpha .35; black core disc .83r #01020a; rim .88r #ffd1a0 width .7; health arc r+27 #ffe1a1 width 1.2 alpha .8 when damaged. Others: motion trail polyline (not snakes) alpha .23 width 1.5; snake chain polyline alpha .35 width 3, then link diamonds, size `max(.6, 4.6-.2i)`, alpha `max(.1, 1-.047i)`, width 1.2; body shape fill alpha .045 and stroke width 1.85 with a thin white core (#f0ffff, width .48, alpha x.62); outline white while `hit>0`; spinner inner square .53r counter-rotating, alpha .7; repulsor front arc r+4 over `a +- .95` width 2 (hidden during tell or dash), inner arrow .77r set back 7, and during the tell a dashed [5,8] 140-unit charge line at alpha .35; weaver two vertical lines at `+-.6r`, alpha .65, width .6 (not rotated).
   - Players (778-855): skipped while dead; timed protection neon (shared); colour `COOP_COLORS[pid]` (P1 #6ef1d2); trail polyline #64deff width 2.4 alpha .4; invulnerable or shielded: ring r 24 (alpha .25+.13 sin 5t) plus r 28 #b2fff0 when shielded; the vector ship (verbatim 787-852): body fill #081d31 with outline width 2.2, cockpit, fins, barrel, pulsing muzzle #9eefff, beam #b7f9ff, engine and exhaust #7fe8ff; a glow diamond r 16.5 at alpha .24; a vehicle square r 22; co-op label "P1".."P4" at y-29.
   - Shots (871-883): player bullets = wide glow stroke (alpha .22, width 5w) plus twin core lines 4w apart (width 1.3w; blaster #9cfcff, else weapon colour, fallback #9bfeff), length 16 (rocket 20, laser 32; laser w = r/3), a 2x2 #ecffff tip; minigun lines with a white core; flames as #ffb84f rings; enemy bullets #ff698e rings width 1.8.
   - Particles (884-901): batched by colour and life band (4 bands, alpha .24/.48/.72/.96, width 1.1); kind 1 = segment of half-length `size` at `angle`; others = streak of length `min(22, 2 + speed*.042)` behind the particle. Waves: with fx on, the ring radius `4 + r*(1-(1-f)^2)`, alpha `(1-f)*(r>200 ? .7 : .5)`, width `max(.45, 2.4(1-f))`; always, for `f<.14`, a white flash ring `4+20f` width 2. Shared `particles` become streaks (alpha `min(.6, t/.2)`); shared `explosions` become rings.
5. Bloom, if `geoGlow`: downsample the light canvas to 320x187; draw it back at 960x560 with `lighter` compositing: `blur(7px)` at alpha `min(1, (fx?.72:.42) * fx.glow)`, then `blur(2px)` at alpha `min(1, .65 * fx.glow)`.
6. The light canvas itself, source-over.
7. Shared overlays on the main context: exit portals (`drawCircuitWorld`), perk effects, sponsor gifts, non-damage floaters (alpha x.85, size capped at 1.15), crosshair. Then damage numbers, HUDs, the practice footer (bold 9px Courier New, #83a6c0, 14 above the bottom safe area), and the screen flash (fx only).

**Body class `geometry-room` (css/geometry.css):** hides `.scanlines`; vignette `inset 0 0 65px #0003`; `#game` image-rendering auto; `#compactScore` #a4edff; `.open-map` border #57b7ec66, background #071a32d9. Also styles the title launch button and the map node (unused).

**When fx is off:** particle cap 420 (existing extras trimmed each step); bursts 14 sparks (34 large) instead of 78/60/170; hit sparks 2 instead of 5; shield sparks 2 instead of 7; snake link sparks 2 instead of 6; thrusters 1 spark and no grid push; hole motes at 12/s and no grid pull; no bullet grid pushes; the grid is frozen flat; wave rings keep only the white flash; no screen shake or flash; the 7px bloom pass drops to alpha .42. Outline fragments stay.

**When glow is off:** no bloom passes; everything else is unchanged.

## 10. Tuning (`dv(key, default)`; `dv` returns the default unless Dev Mode is on in solo, 6561)

| Key | Default | Dev schema (range, step, unit, applies, label, tab / group, line) |
|---|---|---|
| `fx.cap` | 1900 | 100-5000, 100, particles, Live; "Neon particle limit"; Effects / effectsMain; 6478. Changing it trims live particles (6602) |
| `fx.life` | 1 | .1-3, .1, x, New effect; "Neon particle life multiplier"; 6477 |
| `fx.grid` | 1 | 0-3, .1, x, Live; "Grid movement strength"; 6479 |
| `fx.particles` | 1 | 0-3, .1, x, New effect; "Explosion spark count multiplier", help "Shape fragments and ship trails remain."; 6476 |
| `fx.glow` | 1 | 0-2, .1, x, Live; "Neon glow strength"; 6480 |
| `geo.tail` | 12 | 3-30, 1, links, New spawn; "Snake tail length"; Enemies / enemyGeo (advanced); 6414 |
| `geo.children` | 3 | 0-12, 1, shards, Next death; "Shards per splitter"; 6413 |
| `geo.shield` | true | checkbox, Live; "Repulsor front shield"; 6415 |
| `geo.dash` | 238 | 20-600, 5, units/s, Live; "Repulsor charge speed"; 6416 |
| `geo.dashGap` | 2.8 | .3-15, .1, s, Next charge; "Time between repulsor charges"; 6417 |
| `geo.pull` | 1 | 0-4, .1, x, Live; "Black hole pull strength"; 6418 |
| `geo.range` | 200 | 20-600, 5, units, Live; "Black hole base pull range"; 6419 |
| `geo.blast` | 158 | 10-600, 5, units, Next death; "Black hole base blast radius"; 6420 |
| `geo.eat` | 14 | 1-15, 1, enemies, Live; "Enemies before a black hole collapses"; 6421 |
| `enemy.geoBlackhole.radius` | 16 | 3-60, 1, units, New spawn / apply; "Collision radius"; Enemies / enemy-geoBlackhole; 6405 |
| `enemy.speed` | 1 | 0-5, .1, x, New spawn / apply; "Movement speed multiplier"; Enemies / enemyAll; 6398 |

Read indirectly through shared code: `enemy.<geoType>.hp/speed/radius/value` (6403-6406, via `devEnemyTune` at spawn), `enemy.hp` (6397), `room.geometry.seconds/low/high/cap/burst/interval/mix/doors/gun/supply` (6432-6443, via `devProfile` and the wave runner; the splitter reads `room.geometry.cap`), `spawn.*` (6422-6429), `test.healthScale` (6328), `fx.shake`, `fx.flash` (render), `sim.freezeAI` (skips the AI).
Dev presets: `geometry` = room geometry, spread, god mode, infinite weapon (6793); `stress` = geometry, god, infinite weapon, frozen clock, spawn rate 3, cap 150, targets 100-150, burst 12 (6796). Dev actions: `burst` (24-radius burst at the centre using the selected enemy's shape and colour, or #58dfff diamond), `bigBurst` (80-radius hole burst), `clearEffects` (empties `geo.particles` and `geo.waves`) (6738-6740). The Dev particle counter includes `geo.particles` (6865).

## 11. Interactions

**Calls out to shared code:** `dv`, `rnd`, `clamp`, `dist`, `norm`, `nearby` (52-unit grid), `spawnEnemy`, `damageEnemy`, `hostileCount`, `devProfile`, `coopHealthScale`, `coopLiving`, `coopWith`, `coopEvent`, `recordPlayer`, `hurtPlayer`, `hitPlayer`, `bonusValue('damage')`, `spawnPickup`, `randomGun`, `audio.play('boom')`, `state.shake`, `enterCircuitRoom`, `resetRun`, `recordCheckpoint`, `devDisable`, `setOverlay`, `enterImmersive`, `updateHUD`, `portalList`, `drawExtendedFloor`, `drawCircuitWorld`, `drawPerkEffects`, `drawSponsorGift`, `drawTacticalRoll`, `drawTimedProtection`, `drawProtectionStar`, `upright`, `pxText`, `view.rotation`, `touch.used`, `mouse`, `WEAPONS`, `COOP_COLORS`.

**Called from:**
- Settings: `save` (32), `syncSettings` (3524), the `geoGlow` checkbox listener (8849).
- Room setup: `makeFloor` (323), `resetRun` (1031), `enterCircuitRoom` (2604); `paintRoomFloor` skips this room (2734).
- Spawning: `spawnEnemy` -> `initGeoEnemy` (1067); `chooseRoomEnemy` -> `chooseGeoEnemy` (2546), with the override guard at 2543.
- Combat: `damageEnemy` -> `geoFrontShield` (1252), `geoHit` (1255), `geoEnemyDeath` (1271); `updateEnemies` -> `updateGeoEnemy` (2910); `updateBullets` -> `geoTailBlocks` (2962); minigun hitscan tail check (1365); `collect` geom sparks (1246).
- Effects: `updateEffects` -> `updateGeometryVisual` (3076); co-op guest frame (4183).
- Render: `drawSurround` (3474), `render` -> `drawGeometryWorld` (3488), practice footer (3499); `drawExtendedFloor` palette (7472, 7476).
- Co-op: field list (3979, 3986), `coopRowFields` (3991), `coopReceiveEvents` burst replay (4134).
- Records: `recordBegin` (4324), `endRun` best score and practice labels (1332).
- Menus: `MENU_THEMES` (8253), `menuStartPractice` (8331), `menuBuildTitle` removes the original direct listener (8497), `menuHome` (8315), `menuBuildPause` hides #geoExitPractice (8554, 8566), `setOverlay` wrappers (8720, 8815), top-level listeners for #geoPracticeBtn and #geoExitPractice (8849).
- Dev: 6297-6298, 6412-6421, 6560, 6580, 6602, 6669, 6729, 6737-6740, 6793-6797, 6865, 6892-6904.
- Room editor: `roomEditorRun` sets `geoPractice=true` (9184); `roomEditorReturn` clears it (9195).

**Globals it writes:** `geo.*`, `geoPractice`, `geoGlow` (through the settings listener), enemy fields, player `x/y` (black hole pull), `state.shake`, `enemies` (shards), `pickups` (drops), `coop.events`, `body.classList` (`geometry-room`), `bullets[i].dead`.

**Runtime wrappers:** none target the geometry functions (no `geoX=function` or `const old...` for them). Wrappers that change its surroundings: **`announce` (7130-7133): caps every banner at 2.2 s and blanks every subtitle** (so the room's entry and clear subtitles never show); `offerSponsorGifts` (7135, 10 s gift choice); `setOverlay` (8815, 9349), `endRun` (4605, 6998, 9353; the room-editor one overwrites the practice labels), `menuRestart` (9354), `startGame` (4604, co-op), `update` (4547, co-op), `updateEnemies`, `updateItems`, `hitPlayer`, `useNuke`, `addScore`, `placeAtEntry` (co-op 4564-4586), `render` (6994, Dev overlay). `menuBuildTitle` replaces the #geoPracticeBtn listener with `menuThemeGuide('geometry')` (8497-8498).

## 12. Bugs, oddities and rebuild opportunities

**Provable bugs and oddities**

- **B1. Wanderers disappear after 9 s.** In `chooseGeoEnemy` (563-565), once `t>9` every `n<.46` becomes a weaver, so the final `n<.22 ? 'geoWander'` can never be true. Fix: a time-gated weight table, and decide the intended share (for example about 12% wanderers throughout).
- **B2. The wipe guard is dead.** `geoEnemyDeath` skips the hole blast when `kind==='wipe'` (582), but wipes deal kind `'nuke'` (1139). A black hole killed by a wipe still blasts (harmless, since everything dies, but it adds `boom` and turns wipe kills into 'gravity' kills). Rebuild: one damage-kind enum. Recommended: no chain blast on a wipe, as the guard intended.
- **B3. The art does not match the arena.** The elastic grid and the neon double border cover the old 848x431 field (56..904 x 62..493; 500-501, 719-731, 745-750), but collision bounds are 12..948 x 22..538 (line 15). `drawExtendedFloor` paints a static grid over everything outside 72..888 x 82..477 (7472-7478). So the stretchy grid moves only in the centre, and players and enemies can cross the neon "wall" into a 44-unit dead band. Spawn edges (94/866/102/457) also belong to the old frame. Rebuild: the grid, border and spawn edges should follow `BOUNDS`.
- **B4. The shield art and the shield rule disagree.** The arc is drawn over `+-0.95` rad (54 deg, 771), but blocking uses `cos >= .38` (+-67.7 deg, 662). The test also uses the shooter's current position (661), not the shot's travel direction, so a shot fired from the side and then walked around, or a co-op partner's shot, can be judged wrongly. Rebuild: judge by the projectile's incoming direction (for splash, the blast centre), and draw the true cone.
- **B5. Blocked shots count as hits.** `updateBullets` increments `state.hits` before `damageEnemy` returns early on a shield (2962), which inflates accuracy.
- **B6. The practice "PLAY THE FULL SHOW" button restarts the practice.** `endRun` sets that label (1332), but the capture listener (8672) calls `menuRestart`, and `menuUI.practice==='geometry'` routes to `menuStartPractice` (8335). Rebuild: "PRACTICE AGAIN" plus a separate "Play the full show".
- **B7. Dead practice code.** The `geoPractice` branch in `finishPerkSelection` (1034) is unreachable, because `beginPerkSelection` is only called by `startGame`, which clears `geoPractice` first (1037). The perk-overlay label at 8720 is unreachable, and `leaveGeometryPractice` (927-929) is unreachable because #geoExitPractice is hidden for good (8566).
- **B8. `geoPractice` is overloaded.** The room-editor test sets it (9184) to suppress records, so the editor shows the geometry footer, and `endRun` writes geometry labels that `roomEditorHUD` then overwrites (9208). Rebuild: a run-config field such as `recordsEnabled:false`.
- **B9. Splitter shards freeze on spawn.** They get a launch velocity of 180 and `spawn=.42` (577), but `updateGeoEnemy` returns while `spawn>0` (593), so they hang in place for 0.42 s. They can be shot after 0.08 s, then launch. The shard spawn also runs a wasted 24-try edge placement in `initGeoEnemy` and uses a door timer save-and-restore hack (575). Rebuild: spawn shards directly, launching at once and harmless for a short grace period.
- **B10. Inactive black holes are inert.** There is no contact damage and no collision (596 returns first; 644 excludes holes from separation), yet they count as hostiles and block the room clear until destroyed (shooting only switches them on; they still need 10 HP of damage or 14 swallows). This may be intended, but it is undocumented in the guide.
- **B11. Dev-forced non-geometry enemies are invisible here.** `drawGeometryWorld` draws only geometry types (907), while `chooseRoomEnemy` allows other types in this room (2543).
- **B12. "75" is hard-coded** in the banner subtitle (1082, never shown, see 3.1), the rules card (1514), the guide (8255) and 1034, even though the duration is data (1424) and Dev-tunable.
- **B13. Weaver inner lines do not rotate** with the body (773).
- **B14. The heart pickup shows a "$" glyph** (867); it appears only through Dev.
- **B15. Snake death link sparks draw vx and vy magnitudes separately** (570), so the spread is not radial.
- **B16. The neon layer is a fixed 960x560 bitmap** (491, 916), drawn through the DPR and camera zoom, so it is soft on high-DPI screens and in the close camera, while the grid underneath is sharp.
- **B17. Burst outline fragments use the spec radius** (525), not `e.r`, which ignores a grown black hole or a Dev radius change.
- **B18. Frame-rate-dependent mote emission.** `Math.random() < dt*65` (699) yields at most one mote per frame.
- **B19. The guide promises a map it cannot show.** It says "Q opens the circuit map", but Geometry is not on the route map; `updateMapDetail` falls back to the Money Pit (2727).
- **B20. The fx switch is mislabelled.** It is labelled "Screen shake + flash" (8537), but in this room it also cuts particles, freezes the grid and removes the colour rings.
- **B21. A diamond's burst angle comes from the presentation clock** (`geo.time`, 545). The angle travels in the event today; in the rebuild, derive it from simulation time.
- **B22. Shield blocks apply to vehicle rams too.** A ram is 2.5 'normal' damage (655), so from the front the ram is blocked and the player still takes the hit. Vehicles cannot be boarded in Geometry, so this is latent.
- **B23. Co-op guests drop the burst colour** and use the shape colour (4134). Guests never see hit, shield, tail or snake-link sparks, because only bursts are sent (480-481).
- **B24. Geometry practice differs from every other themed practice.** The other practices are Dev Mode tests with 5 lives (5401, 5729, 6236); Geometry uses its own `geoPractice` path with 3 lives, 2 continues and real `dv` defaults.
- **B25. The Dev "enemy.fire" off toggle zeroes every `e.tell`** (6605), which restarts a repulsor's tell.

**Rebuild opportunities (keep every feature and the game-show feel)**

1. Split simulation and view cleanly. Simulation: enemy AI, spawn chooser, black hole, shield, tail blocking, shards, drops and scoring, using `core/exact-math` for sin, cos, atan2, exp and hypot, and named seeded streams (room chooser, placement, drops, AI seeds). View: particles, waves, trails, grid, motes and bloom, fed by events that carry seeds: `geoBurst {x,y,shape,radius,angle,seed}`, `geoHit {x,y,type}`, `geoShieldBlock {x,y,heading}`, `geoTailBlock {x,y}`, `geoHoleOn {x,y}`, `geoSnakeDeath {links}`, `geoGem {x,y}`. Guests then see every effect.
2. Data-drive the spawn mix (the B1 fix) and the room text (the B12 fix) from one table: types with a start time and weight; specials by index cadence (hole every 37 after 24 s, max 2 alive; snake every 13 after 29 s; repulsor every 17 after 43 s).
3. Make the arena art follow `BOUNDS` (B3): grid nodes across the full field, border at the real walls, spawn edges inset from `BOUNDS`. Show a spawn marker on the edge at the actual spawn point during the 0.85 s spawn-in, not only a door flash.
4. Repulsor: the true cone, a direction-based test, a "tink" sound and spark on a block, and blocked shots not counted as hits (B4, B5).
5. Black hole: a clear "dormant" look plus a hover hint; a sound when it switches on and a rising hum as `geoEat` grows; a distinct collapse cue; decide the wipe rule (B2). Optionally let it be solid while dormant.
6. Practice as a run config ("themed practice", solo), with consistent lives and loadout, correct end buttons (B6), and no dead code paths (B7, B8).
7. Presentation quality: size the light canvas to the device resolution; keep the downsample-then-blur bloom, with a manual blur fallback where `ctx.filter` is unavailable; use frame-rate-independent emission (B18); rotate the weaver lines (B13).
8. Settings: map "reduced motion" to a frozen grid, no shake or flash and no colour rings; offer a separate "effects density" choice instead of overloading the shake switch (B20); keep "Neon room glow".
9. Tests: scenario tests for each enemy (the weaver dodges a bullet line; the snake tail blocks, the head is hittable; the shield blocks inside 67.7 deg and passes outside, rockets pass; a hole activates on the first hit, swallows, collapses at 14 and blasts at 158+7k; the splitter makes 3 shards under the cap; wanderers spawn after 9 s), plus a golden practice replay.

## 13. Verifier additions

Independent check against `legacy/js/game.js`. Corrections were made in place above: 3.1 steps 1-3 (the `announce` wrapper and the banner), 3.6 (shield spark velocity, scaled-damage threshold), 3.7 (more `noDrop` sources, the collapse, drop ttl and pickup clamp), section 5 (dead subtitles, gift timer, wipe texts), section 11 (missing wrappers), B10 and B12. Items below are new.

**V1. Per-step order (`update`, 3089-3128).** Nothing advances while the rules card shows (3092) or while `state.freeze>0` (0.12 s after a lost life), including the grid and particles. Otherwise, in order: `arcadeInputLock` decays; `state.t`; perk timers; chain timer (at `chainT<=0`: chain 0, mult 1); `deathWait`; `updatePlayer` (movement and firing; minigun hitscan and flame damage land here, at once); `updateEnemies` (`buildGrid` once, then per enemy: co-op nearest-player switch, `hit/spawn/ramT` decay, burn tick, `updateGeoEnemy`); `updateBoss`; `updateBullets` (move, bounds, `geoTailBlocks`, hit test); `updateItems` (ttl, magnet pull at 285 units/s, collect within 22); `updateEffects` (`updateGeometryVisual` first); `updateExpansion`; `updateCircuit`; then the `combat` phase step: `updateEncounter` (arrivals land at the end of the step), supplies, clear check (3119-3127). Keep this order in the rebuild: arrivals after movement, bullet hits after enemy movement, visuals after simulation.

**V2. Co-op cannot reach this room today.** Entry points: `beginGeometryPractice` (refuses co-op), the unreachable `finishPerkSelection` branch, Dev tests (`devEnterRoom`, 6627; solo only through `devSessionAllowed`, 6577) and circuit travel. Travel uses `circuitNext` only, and Geometry is not in `CIRCUIT_ROUTE` (7448); the `ports` lists (this room's, and Robotron's and Gauntlet's `[1,'geometry']`) are not used for travel. So the co-op paths are latent: `coopEvent('geoBurst')` and its guest replay (4134), `coopHealthScale()>1`, co-op contact via `coopWith`, the "P1".."P4" ship labels and the network field list. `dv` also returns defaults whenever co-op runs (6561).

**V3. Snake tails stop lasers.** `geoTailBlocks` exempts only rockets (667), so a laser, which normally pierces enemies, dies on the first tail link (index 3+) it touches. Flames and rocket splash ignore tails.

**V4. Wipe details (`detonateWipe`, 1139).** Before damaging, it sets every enemy's `spawn=0`, so arrivals that are still spawning die too. It also clears enemy bullets and hazards, gives the player `invuln>=1.1`, flash .2, shake 10, a cyan shock ring (`explosions`, r 1000, drawn as a ring here), and plays `nuke` plus the `nuke` voice. Black holes (10 HP) die to its 30 damage and chain-blast (B2).

**V5. Dev Mode drops the speed spread.** With Dev Mode on, `devEnemyTune` (6590-6595) sets `e.speed = dv('enemy.<type>.speed') x dv('enemy.speed')`. That key always exists in `dev.values`, so the random +-6 from `spawnEnemy` is lost in every Dev test. `hpScale` becomes `test.healthScale`.

**V6. Dev tuning that reads the encounter clock.** `spawn.freezeClock` (set by the `stress` preset, 6796) keeps `encounter.elapsed` at 0. `chooseGeoEnemy` then always sees `t=0`, so the stress preset spawns only diamonds (78%) and wanderers (22%), never weavers, splitters, snakes, repulsors or holes, and arrivals never end (target stays at `low`, no surge). Logged as B26.

**V7. Black-hole placement.** The >145 (players) and >125 (holes) tests in `initGeoEnemy` run on the unclamped edge position. The hole is then clamped to x 130..830, y 132..426, which moves it up to 36 units inward, so it can land a little closer than 145 to a player.

**V8. Drawing notes not covered above.**
- Black hole: the ring and arcs use a fixed alpha (.95 active, .48 idle) and the core disc alpha 1, so they ignore the spawn fade; only the two spawn rings show the arrival.
- The Geometry crosshair is drawn even when the player is dead or the mouse is outside `BOUNDS`. The default renderer checks both (3496) and uses a different style (cyan, alpha .75, arms 3-8, centre dot).
- The default renderer's `drawWarnings`, decals, `drawExpansionEffects` and `drawEffects` are not called in this room. Shared damage numbers (`floatDamage` in `damageEnemy`, drawn by `drawDamageNumbers`) still appear.
- The glow "diamond" behind the ship is filled (not stroked) with the outline colour (white while `hit>0`), rotated by `aim + pi/4`, radius 16.5, alpha .24.
- The invulnerability pickup draws a gold star (size 8) with "INVULN" at y-19, not -15.

**V9. Theme guide from pause or help** hides "START PRACTICE ->" (`$(theme.start).hidden=!testing`, 8345). It shows only when opened from the title or Featured maps.

**V10. Practice start requests two voices.** `resetRun(false)` calls `announce('WELCOME, CONTESTANT!', 'Your life is the grand prize. Try not to lose it.', 'intro', 3.2)` (1031). In the same call chain, `startWave` requests the `wave` voice and replaces the banner and caption. The rebuild should play only the room's cue.

**V11. No geometry enemy shoots.** They never use `shootT`, `lock` or enemy bullets. Players take damage only from body or tail contact (`hitPlayer`) and from an active hole's core (`hurtPlayer`, 1323, the co-op-safe wrapper). The hole's core test uses the distance measured before that step's pull.

**V12. The chain also resets when a life is lost** (`hitPlayer` sets chain 0, mult 1, `chainT` 0, 1331).

**V13. What switches a dormant hole on.** Any landed damage through `damageEnemy`: player shots, rocket splash, flame hits and burn ticks, another hole's blast, the 20-damage life-loss pulse within 90, the 3-damage shield-break pulse within 65, and the wipe. `geoOwner` is that damage's `owner`, which defaults to `p.pid` for the pulses.

**Additional bugs and oddities**
- **B26. The Dev `stress` preset never shows the room's full mix** (V6). It is labelled a busy-arena stress test but never spawns the special enemies.
- **B27. The shield-break pulse is blocked by repulsor shields.** It is 3 damage of kind `'normal'` (1331), below the `damage<4` threshold, and the owner is the player, who is usually in front of the repulsor. So the pulse that clears space when a shield breaks skips the enemy most likely to be facing the player, and shows block sparks instead.
- **B28. Lasers, which pierce enemies, are stopped by snake tails** (V3). This may be intended because tails are armour, but the guide does not say so.

**Spot-checked and confirmed** (at least 40 values): all eight `GEO_SPECS` rows and colours; grid 37x20 and its spacing; particle caps 1900/1100/420; burst counts 78/60/170/14/34 and the random-draw order; wave cap 22 and ring radii; impulses (35,45), (-150,190), (360/170, 270/110), (10,44), (-16,150), (9,26); spring constants -28/12, damping 4.5, clamps 280/30; spawn edges 94/866/102/457 and ranges 112-848/118-443; distances 145/125; hole clamp 130..830/132..426; chooser gates 24/29/43/18/9 and moduli 37/13/17; the effective mix after 18 s (20/26/54); hole reach 200+5k, pull 165/70, swallow `r+q.r*.5+3`, radius 16+.45k, collapse 14, blast 158+7k at 20x scale; repulsor .6/.55/2.8/238 and cos .38; weaver .25/38/1.15/.28/1.7, ease 12 vs 7; snake 4.2/.48/2.7, tail spacing 9, block `b.r+4` from link 3, hitscan radius 5; separation 65; drops .034/.051/.067, gem $65 with ttl 10 and cap 140; shards 3/180/15/.42; encounter 75/[14,36]/88/4/.91 with surge `%12>=8`, pace .60/1.30 and refill .14; supply 2.5 then 11.5 with ttl 17 at 75-140; clear $7,500; bloom 320x187 at .72/.42 and .65 with blur 7/2; Dev field ranges 6412-6421 and 6475-6482; MAP 10 (5 experiment themes plus halo, gauntlet, tilt, robotron, geometry); bugs B1, B2, B5, B6, B7, B9, B19, B24 and B25 re-derived from the code.
