# Gauntlet: The Hollow Keep (rebuild reference)

Legacy source: `legacy/js/game.js` (read-only). All line numbers below refer to that file. World space is 960 x 560 units (`W`,`H`, line 14); `BOUNDS={l:12,r:948,t:22,b:538}` (line 15). The Gauntlet is not adaptive (`adaptiveTheme`, 7006), so `AX/AY/AP` are identity here.

## 1. Purpose

A themed dungeon room (Gauntlet homage, original art): pick one of four hero classes, destroy four monster generators, carry two keys to the gold gate, and beat the three-phase Hollow King. Heroes replace the blaster with a class weapon and use a vitality bar on top of lives; potions (T) purge nearby threats, and food heals but can be shot.
It is reachable only through practice (Featured maps guide), Dev Mode tests and the dev map tour; it is not on the normal route (`CIRCUIT_ROUTE`, 7448), and all practice/dev entry requires solo play.

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| Header comment | 4621-4622 | |
| `G_SPECS` enemy stats `[hp,speed,r,value]` | 4623 | |
| `G_NAMES` display names | 4624 | used by Dev Mode only |
| `G_HEROES` four classes | 4625 | copy verbatim (names, weapons, colours, desc) |
| `G_WALLS` 14 wall rects | 4626-4634 | |
| `G_GATES` 4 gate rects | 4635 | |
| `G_SOURCES` 4 generator sources | 4636 | |
| `G_TORCHES` 11 torch points | 4637 | |
| `G_TELEPORTS` 2 pads | 4638 | |
| `gRuntime` (caches, fx) | 4639 | presentation/cache, not simulation state |
| `isGauntlet`, `gState`, `isGEnemy`, `gHero` | 4640-4643 | |
| `gWalls` (walls + closed gates, cached) | 4644-4648 | |
| `gIntersects`, `gBlocked`, `gSafe` | 4649-4656 | circle/rect, free-spot search |
| `gMove` (sub-stepped, axis-separated) | 4657-4664 | |
| `gRay`, `gVisible` (slab ray, line of sight) | 4665-4675 | |
| `gFlow` (BFS flow field steering) | 4676-4696 | |
| `gSetHero` | 4697-4700 | |
| `gInitEnemy`, `gSpawn`, `gDrop` | 4701-4709 | |
| `gInit` (room state, per-player reset) | 4710-4715 | |
| `gStart` (placements, initial monsters, banner) | 4716-4727 | wrapped at 7643-7644 |
| `gSkipToBoss` | 4728-4734 | dev / `gnt.startStage='boss'` |
| `gAwaken` (King spawn) | 4735-4740 | |
| `gBurst`, `gUpdateFX` (dungeon particles) | 4741-4751 | |
| `gDamageFilter` (Death immunity, King pause) | 4752-4760 | |
| `gDeath` (kills, generators, King, drops) | 4761-4781 | |
| `gCollect` (key, potion, food, chest) | 4782-4794 | |
| `gPotion` (ARCANE PURGE) | 4795-4807 | |
| `gAbsorbHit` (vitality) | 4808-4814 | |
| `gFire` (hero shots) | 4815-4823 | |
| `gBulletWall`, `gBreakFood`, `gFoodHit`, `gMagicImpact` | 4824-4842 | |
| `gAttack` (demon, sorcerer, lobber attacks) | 4843-4851 | |
| `gEnemyUpdate` (generators, monsters) | 4852-4881 | |
| `gKing` (Hollow King AI) | 4882-4908 | |
| `gStep` (room step) | 4909-4933 | |
| `G_TRAPS`, `gTrap` | 4934-4939 | |
| Torch glow sprite (offscreen canvas) | 4940-4942 | |
| `gPath`, `gRune` (drawing helpers) | 4943-4948 | |
| `gPaintFloor` (seeded floor art) | 4949-4967 | copy verbatim; RNG order matters |
| `gStone` (wall bricks) | 4968-4975 | |
| `gDrawGate` | 4976-4983 | |
| `gDrawTeleports` | 4984-4989 | |
| `gDrawTrap` | 4990-4992 | |
| `gDrawArch` (door arches) | 4993-4999 | |
| `gDrawHero` (four hero sprites) | 5000-5025 | copy verbatim |
| `gDrawMonster` (all dungeon monsters, generator, King) | 5026-5067 | copy verbatim |
| `gDrawPickup` (key, food, potion, chest) | 5068-5076 | copy verbatim |
| `gDrawShots` (hero shots, enemy shots) | 5077-5088 | |
| `gDrawFX` | 5089-5094 | |
| `gDrawWorld` (layer order) | 5095-5123 | |
| `gGuide`, `gPractice` | 5124-5127 | |
| `gDev` (dev test buttons) | 5128-5143 | |
| `gSetup` (CSS, dead guide, T key, dev clicks) | 5144-5161 | CSS 5145-5150; guide HTML 5153 (dead, see 12) |
| Class choice: state, accept, finish, select, UI | 7589-7629 | |
| Class choice: gamepad | 7630-7642 | |
| Wrappers: `gStart`, `devStart`, `update`, `coopMessage`, `coopReceiveState`, `updateHUD` | 7643-7672 | |
| Class overlay CSS + markup + keyboard | 7673-7699 | `refineSetup` |
| `drawExtendedFloor` (margin paint over the floor, border, door rails) | 7471-7490 | shared, Gauntlet palette and 32 grid |
| `devEnemyTune` (Dev overwrite of enemy stats on spawn) | 6590-6596 | affects every reachable run (V1) |
| `detonateWipe` (King 95, others 30) | 1139 | see V3 |
| `ROOMS.gauntlet.challenge` override | 7703 | |
| Dev schema, Gauntlet tab | 6500-6545, 6556-6557 | |
| Dev per-enemy tuning for G types (Enemies tab) | 6396-6411 | generic, keyed by `G_SPECS` |
| Other touch points outside the range | see section 11 | |
| Live guide text (`MENU_THEMES` entry) | 8241-8244 | |
| Live class-choice card rebuild | 8654-8660 | CSS 7908-7912, 7971, 7977 |
| Menu icon SVG path | 8267 | |
| Room row `ROOMS.gauntlet`, secret `relicvault` | 2435, 2451 | |
| Secret rule `SECRET_RULES.gauntlet` | 2413 | |
| Room briefing `ARCADE_RULES.gauntlet` | 1510 | |

## 3. Mechanics

### 3.1 Layout (fixed, not generated)

The keep is one hand-authored layout; there is no procedural generation. Only the floor texture uses randomness, from the seeded `geoRandom(19585)` (495), so it is identical every time.

Map (each char = 16x16 units; row label = y of the row's top; column c covers x = 16c..16c+15). `:` outer stone band (drawn only, not solid), `#` wall, `G` gold gate, `F` flank gates, `C` crown gate, `^` spike trap, `1-4` generator sources, `T`/`t` teleport pads I/II, `K` King spawn, `S` player start, `$` chest, `f` food, `p` potion, `*` invulnerability star, `s` spread gun.

```
  0 ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
 64 :::......................................................:::
 80 :::..................#######CCCC#######..................:::
 96 :::..................#######CCCC#######..................:::
112 :::..................##..............##..................:::
128 :::....T.............##.......*......##..................:::
144 :::...............##.##..............##.##...............:::
160 :::...............##.##..............##.##...............:::
176 :::........1...f..##.FF.......K......FF.##...f...3.......:::
192 :::...............##.FF..............FF.##...............:::
208 :::...............##.FF..............FF.##...............:::
224 :::....$..........##.FF.......f......FF.##...........$...:::
240 :::..................##..............##..................:::
256 :::...........^^^....##..............##...^^^............:::
272 :::....#######^^^....#######GGGG#######...^^^.#######....:::
288 :::..................#######GGGG#######..................:::
304 :::......................................................:::
320 :::...............##....................##...............:::
336 :::...............##.......^^^^^........##...............:::
352 :::...............##.......p.....p......##...............:::
368 :::............f..##....................##...f...........:::
384 :::........2......##..........s.........##.......4.......:::
400 :::......................................................:::
432 :::............$.............................$.......t...:::
448 :::...........................S..........................:::
480 :::......................................................:::
496 ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
```

- Inner keep: x 336-624, y 80-304, closed by four gates. Gold gate `gate` (bottom, 448-512 x 272-304), two `flanks` gates (left 336-368, right 592-624, both y 176-240), `crown` gate (top, 448-512 x 80-112).
- Floor tiles are painted on x 56-920, y 64-512 (loops `x<904`, `y<492` step 32), but `drawExtendedFloor` (7471) over-paints everything outside the rect (72,82,816,395) with flat #272b29 plus a faint 32-unit grid, and the outer stonework covers x<56, x>904, y<64, y>494. So the visible tile floor is x 72-888, y 82-477; between it and the stonework is a flat 16-18 unit strip. (The map above marks column 56, x 896-911, as floor; it is half stone.) The outer stone ring (x 24-936, y 24-534) is drawn but is **not** a collider; movement is limited only by `BOUNDS`. Doors (`doors`, 339) sit on the bounds edge: N (480,16), E (954,280), S (480,544), W (6,280).
- **The flank gates are unusable.** The pillars (288,144,32,96) and (640,144,32,96) stand 16 units in front of the flank openings and cover their full height (y 144-240 vs 176-240). The only way into a flank opening is the 16-unit corridor between pillar and keep wall, which fits only circles of radius <= 8. Players (r 10) and every walking monster (r 11-13, King 27) cannot pass; only ghosts/Death (ignore walls) and shots cross. Verified by flood fill: with the gold gate closed and flanks open, r 10 cannot leave the keep; r 8 can. So "The side gates are open" has no gameplay effect; the gold gate is the only real entrance until the crown opens at clear.

### 3.2 Collision

- `gWalls()` (4644): `G_WALLS` plus every `G_GATES` entry whose key (`gate`/`flanks`/`crown`) is false in room state. Cached by key string `gate,flanks,crown` (or `'closed'` with no room state); any change clears the flow-field cache.
- `gIntersects(x,y,r,w)`: closest point on rect to circle centre; hit if squared distance `< r*r`.
- `gBlocked(x,y,r=10)`: outside `BOUNDS` or intersects any current wall.
- `gSafe(x,y,r=10)` (4651): clamp to `[BOUNDS.l+r/4, BOUNDS.r-r/4] x [BOUNDS.t+r/4, BOUNDS.b-r/4]`; if free, return it. Else search rings `rad = 8, 16, ... < 900` with 20 angles each (`k*TAU/20`, k=0..19, starting at angle 0 = +x) and return the first free point. Fallback `{x:480,y:420}`. Used for every spawn, drop, respawn, gift and lob target.
- `gMove(q,dx,dy,ghost)` (4657):
  - ghost=true (ghosts, Death): add the delta, clamp to `BOUNDS`, no wall test.
  - otherwise: `steps = max(1, ceil(max(|dx|,|dy|)/7))`; per sub-step try x then y separately, each only if the moved circle (radius `q.r||10`) hits no wall (sliding). Then clamp: the player uses `clampPlayerToRoom` (bounds), others clamp to `BOUNDS`. Finally, if the unit is inside a wall (spawn/resize/test jumps), snap it out once with `gSafe`.
- Players and monsters never collide with each other through `gMove`; the player walks through generators and monsters (contact damage only). Monsters separate softly (3.10).

### 3.3 Sight lines and rays

- `gRay(x,y,dx,dy,limit=2000,pad=0)` (4665): slab test of the ray against every current wall expanded by `pad`; returns the nearest entry distance (0 if the origin is inside an expanded wall), capped at `limit`. Directions with `|d| < 1e-5` on an axis use a containment test for that axis.
- `gVisible(a,b,pad=0)`: true if `dist < .01` or `gRay(a, dir(a->b), dist, pad) >= dist - .1`.
- Users (pad in brackets): ranged-monster `canSee` (2); flow-field direct steering (`q.r+1`); King charge start (`e.r`); pickup magnet and collection (0; 3071-3072, 4568-4571); wizard splash (0); flamethrower cone and flame particles (0; 1389, 1398, 2852); hitscan weapons via `rayWallDistance` (0; 2801); touch auto-aim target filter (1; 8887). Potions, traps, lobbed attacks and teleports ignore walls. There is no fog of war.

### 3.4 Pathfinding: `gFlow(q,target)` (4676)

1. If `gVisible(q,target,q.r+1)`: head straight at the target.
2. Else use a BFS distance field on a grid: cell 16, `nx=60`, `ny=34`, origin `(0,10)`. Target cell = clamp(floor((t.x-0)/16), 0..59), clamp(floor((t.y-10)/16), 0..33). Cache key `tx,ty,sizeClass` where sizeClass = `q.r>18 ? 1 : 0` (only the King is large).
   - A cell is passable if its centre `(16i+8, 10+16j+8)` is not `gBlocked` with radius 28 (large) or 13 (small).
   - If the target cell is blocked, start from the passable cell with the smallest squared cell distance.
   - 4-neighbour BFS, `Int16Array` distances, -1 = unreached.
3. From the unit's own cell, examine the 3x3 neighbourhood (including itself): skip out-of-grid or unreached cells, and cells whose centre is not visible from the unit (pad `q.r+1`); cost = `field*16 + dist(q, centre)`; head for the cheapest centre. If none qualify, head straight at the target.
- The cache is cleared every 0.25 s (`gRuntime.fieldT`, in `gStep`), and whenever walls change (`gWalls`, `gAwaken`, `gInit`).
- Consequence (corrected by the verifier; the earlier claim that the King can leave through the flank gates is wrong): with the King's radius-28 field, BFS from inside the keep reaches 78 cells, all inside the keep. The flank exits are blocked by the pillars (the corridor cell x 344 is 24 from the pillar at x 320) and the gold gate cells (x 472/488) are 24 from the posts. So when the target is outside the keep and not in padded line of sight, the King's own cell is unreached and it heads straight at the target, sliding along the keep walls. Physically a r-27 King fits through the gold gate only with its centre in x 475-485, so it can leave only when walking or charging straight through it. The small field (r 13) leaves the keep only through the gold gate.

### 3.5 Heroes

| id | name | weapon | colour | vitality | speed mult | interval s | damage/proj | shot speed | projectiles | shot type | shot radius |
|---|---|---|---|---|---|---|---|---|---|---|---|
| warrior | WARRIOR | THROWN AXES | #f3b564 | 120 | .95 | .27 | 3.1 | 445 | 1 | `blaster` | 6 |
| valkyrie | VALKYRIE | PIERCING SPEARS | #9be9ee | 100 | 1 | .22 | 1.9 | 650 | 1 | `laser` (pierces) | 4 |
| wizard | WIZARD | ARCANE BOLTS | #b59dff | 90 | 1 | .23 | 1.9 | 430 | 1 (+splash) | `blaster` | 4 |
| elf | ELF | TWIN ARROWS | #b8e685 | 90 | 1.16 | .16 | 1 | 740 | 2 (angle +-.045 rad) | `blaster` | 4 |

Derived (no bonuses): move speed = 205 x mult (warrior 194.75, elf 237.8); range = speed x 2 s lifetime (890 / 1300 / 860 / 1480); single-target DPS 11.5 / 8.6 / 8.3 (+55% splash) / 12.5.

- `gSetHero(q,id,refill)` (4697): unknown id -> warrior. `ratio = gHPMax ? clamp(gHP/gHPMax,0,1) : 1`; sets `gHero=id`, `gHPMax = hero.hp * dv('gnt.vitalityScale',1)`, `gHP = refill ? gHPMax : gHPMax*ratio`, `gChosen=true`.
- Movement: `stepPlayerMovement` (2879) multiplies speed by `gHero().speed` and moves with `gMove`. Tactical roll ignores the multiplier.
- Firing: `fireSinglePlayer` (1344) calls `gFire` only when `p.weapon==='blaster'` and no vehicle. Any special gun pickup replaces the hero weapon for its normal timer (starting spread gun, supplies, drops). When the special runs out, the float shows the hero weapon name in hero colour (454) and the HUD weapon label is the hero weapon name (476).
- `gFire(a,demo)` (4815):
  - `power = (1+bonusValue('damage')) * dv('player.damage',1) * dv('gnt.<hero>.damage', hero.damage)`.
  - `p.fireT = dv('gnt.<hero>.interval', hero.rate) / (1+bonusValue('rate')) / dv('player.fireRate',1)`; `p.aim=a`.
  - For each offset (elf `[-.045,.045]`, else `[0]`): `start = min(17, gRay(p, dir, 17, pad 3))`; push bullet `{owner:pid, x:p+dir*start, px,py:p (the player centre), vx,vy:dir*v, angle, type, gHero, t:2, r, damage:power, hitIds:Set, dead:false}` with `v = dv('gnt.<hero>.shotSpeed', hero.shotSpeed)`.
  - Unless demo: `state.shots++`, `recordBump('shots')`. Sound `laser` (wizard) or `shot` (others), once per trigger.
- Shared bullet loop (2961-2962), per step: move; lifetime/bounds; then in order `gBulletWall(b)` (3.3 ray from previous to new position with pad `b.r`; stop 0.3 short of the wall; rockets `splash(x,y,rocketBlast(b),damage*.8)`; else spark in hero colour or `#e9c584`, 3 sparks, speed 60), then `gFoodHit(b)`, then enemy hits (`e.r+b.r`, skipping dead, claimable, `spawn>.34`, already-hit ids). `laser` type tests all enemies and survives hits (pierce, unless `weapon.laser.pierce` false); others die on first hit.
- Wizard `gMagicImpact(b,hit)` (4838): every other live enemy within `42+e.r` of the bolt and visible from it takes `b.damage*.55` (kind `normal`), then burst `#b59dff` power .45.

### 3.6 Vitality, damage and lives

Every player hit goes through `hitPlayer(amount)` (1324), which first calls `gAbsorbHit(amount)` (4808).
- `gAbsorbHit` applies only if: room state exists, phase `combat` or `intro`, mode `play`, alive, lives > 0, `invuln<=0`, `timedProtection<=0`, `shield<=0`, no vehicle, not `player.god`. Otherwise it returns false and the normal rules run (shield breaks, vehicle takes the hit, invulnerability blocks).
- If `gHP` is not finite, set the default hero with refill.
- `gHP = max(0, gHP - amount*dv('gnt.damageTaken',1))`.
- If `gHP <= 0`: refill `gHP = gHPMax` and return false, so `hitPlayer` removes one life as usual (death animation, respawn, `player.respawnInvuln` 3.8 s, weapon reset, chain reset, "CONTESTANT DOWN").
- Else: `invuln = dv('gnt.hitGrace',.65)`, `state.shake = fx?3:0`, burst `#f2b883` power .35, sound `hit`, float `-N` (rounded amount x damageTaken) colour `#ffaaa0`. Return true (no life lost).
- `hitPlayer` first returns if the player is rolling (`rollT>0`, full immunity) or input is blocked. Every impact during combat while not invulnerable, not under timed protection and not god also counts `roomRecord().damageHits++` (1326-1330), including absorbed vitality hits and shield-broken hits. This matters for the secret challenge (no hits).
- Damage amounts: enemy bullet 25, lobbed/King rune mark 25, monster contact 25, Death contact 45, spike trap 28, King contact 35, King charge 38.
- Drain (in `gStep`): each living player with `invuln<=0`, not rolling, no timed protection, no vehicle, not god: `gHP = max(.1, gHP - dv('gnt.drain',.35)*dt)`. Drain never kills. Runs only in phase `combat`.
- Respawn after a lost life (2860): candidate spots (480,420), (100,350), (860,350), (240,350), (720,350); choose the one farthest from its nearest enemy (distance capped at 400, first spot wins ties), then `gSafe(...,p.r)`; then `grantInvulnerability()` (6 s timed protection, `pickup.invulnerabilitySeconds`, which also stops drain and traps) and a gold spark (22, 130). The life loss itself (1331) also deals 20 noDrop `normal` damage to every enemy within 90 (Death and a paused King are immune; generators survive with 4 hp), removes enemy shots within 155, and freezes the sim for .12 s.
- Continue (1333): `gHP = gHPMax`, `gSafe` position, and every enemy within 160 is removed except generators and the King.

### 3.7 Potions: ARCANE PURGE (`gPotion`, 4795)

Order of checks:
1. Return false if input is blocked (room briefing, entrance, input lock) or the player is rolling.
2. Return false unless: Gauntlet, mode `play`, phase `combat`, alive, lives > 0.
3. Co-op guest: send action `gauntletPotion` to the host (unreachable today).
4. No potions: float `FIND A POTION` (`#b7a1df`), return false.
5. Cooldown `gPotionCD>0`: return false.
Effect: consume one (not with `player.infiniteAbility`); `gPotionCD=.6`; `potionsUsed++` (room state, created lazily).
- Radius `R = dv('gnt.potionRadius',300)`, damage `dv('gnt.potionDamage',22)`. Every live enemy with `dist(e,p) <= R + e.r` takes `damageEnemy(e, Death ? 100000 : damage, false, 'magic', pid)`. No line-of-sight test.
- Removes enemy bullets and hazards whose centre is within `R` (strictly: kept if `dist > R`).
- Burst `#c6a3ff` power 2; shock ring explosion `{r:R, max:.6, color:'#c6a3ff', shock:true}`; `invuln = max(invuln,.45)`; float `ARCANE PURGE` (`#d5c3ff`, size 1.4); sound `nuke`.
- `damageEnemy` ignores targets with `spawn>.34`, so monsters (and Death) in their first 0.46 s after spawning survive a potion; the King is immune while `gPause>0`.
- Start count `dv('gnt.startPotions',1)`, capacity `dv('gnt.potionCap',3)`.

### 3.8 Pickups: key, potion, food, chest, drops

All placed with `gDrop(type,x,y,ttl=9999)` = `spawnPickup` then `gSafe(...,12)`. Pickups are drawn upright and bob (fx only). Magnet range 55 x bonuses; magnet pull and collection (within 22, or 28 in a vehicle) both require line of sight (3071-3072).

`gCollect(item)` (4782) runs before the shared `collect` (1223):
- Not a dungeon pickup (`gKey`,`gPotion`,`gFood`,`gChest`), or not in the Gauntlet: return false (shared rules apply to cash, gold, guns, invulnerability).
- If already collected, mode not `play`, dead, no lives, or phase `transition`: return true and do nothing.
- Potion at capacity, or food at full vitality: leave it on the floor.
- Otherwise: mark collected, `state.prizes++`, `roomRecord().prizes++`, `recordBump('pickups')`, then:

| item | effect | float text | colour | sound |
|---|---|---|---|---|
| gKey | `keys++` (room-wide) | `KEY n/2` | #e8c778 | cash |
| gPotion | `gPotions = min(cap, +1)` | `POTION / T` | #b69cff | power |
| gFood | heal `min(dv('gnt.foodHeal',40), max-hp)` | `FOOD +ceil(heal)` | #bbdf93 | power |
| gChest | `chests++`, `roomRecord().gChests=chests`, `addScore(prizePayout(dv('gnt.chestValue',2500)))`, burst #f5cd6e 1.4, if chests==4 `checkSecret()` | `TREASURE +$N` | #e8c778 | cash |

Then float (y-24, size 1), `spark(color, 9, 70)`, `updateHUD(true)`.

Breakable food (`dv('gnt.breakableFood',true)`):
- `gFoodHit(b)` (4833): for each uncollected food, segment from `(px,py)` to `(x,y)` against a circle of radius `b.r+10`; on hit `gBreakFood` and the bullet dies (rockets vanish without exploding).
- Minigun hitscan treats food as a target (radius 10) and breaks it (1370, 1376). The flamethrower breaks visible food within `reach+10` and `halfAngle+.05` (1398).
- `gBreakFood(item)` (4832): collected, `foodLost++`, burst `#cd9a59` .5, float `FOOD DESTROYED` (`#ecb784`, .9), sound `hit`. Enemy shots, potions and explosions do not break food.

Kill drops, in `gDeath` (skipped for `noDrop` or kind `gauntletFinish`): `n = random()`; `n < foodDrop(.045)`: food, ttl 45; else `n < foodDrop+potionDrop(.025)`: potion, ttl 50; else `n < .32`: 25% `gold` / 75% `cash`, ttl 25. Independently, 2.5%: `randomGun()` (939), ttl 30. The shared `damageEnemy` also rolls `pickup.invulnerabilityDrop` (1.5%) for any non-`noDrop` kill before `gDeath` (1270).

### 3.9 Generators (seals)

- Stats: hp 24, speed 0, radius 18, value 1000. `gInitEnemy` sets `speed=0`, `gKind='gGrunt'`, `shootT=2`; `gStart` overrides with `gKind` = source type, `gKey`, `gSource=i`, `shootT = 1.8 + i*.45` (1.8, 2.25, 2.7, 3.15).
- Update (4855-4862): nothing while `spawn>0`, `spawn.stop`, `!gnt.generators`, or stage not `seals`. `shootT -= dt*dv('spawn.rate',1)`. When `<=0`: `shootT = dv('gnt.genInterval',3.2)`; `cap = min(coop?70:120, dv('gnt.cap',65))`; up to `dv('gnt.genBurst',2)` attempts while live enemies (all types, generators included) `< cap`:
  - angle = random, candidate `gSafe(e + 35*dir, 13)`; if any living player is within 58 of it, skip this attempt (no retry);
  - type = `dv('gnt.mix','original')` if not `original`, else 13% `gSorcerer`, otherwise the generator's `gKind`;
  - `gSpawn(type, pos)`, burst `#93cdb0` power .18.
- No contact damage; generators do not move and are ignored by monster separation.
- Death (`gDeath`, 4765): if it has a `gSource`: `destroyed = min(4, destroyed+1)` and, if `gKey`, drop a key at its position. Always drop a potion at (x+25, y) and gold at (x-22, y) ttl 60; float `GENERATOR DOWN` (`#bcf2c3`); sound `boom`; burst `#82ddbb` power 1.8. When `destroyed>=4`: caption `All generators destroyed. Take two keys to the gold gate.` (5 s). Keys come from the two lower sources (grunt 176,384 and lobber 784,384).
- A wipe (30 damage) kills every generator outright (hp 24). In practice the player has no wipes here, see V3.

### 3.10 Monsters

Common (`gEnemyUpdate`, 4852; the shared `updateEnemies` has already reduced `hit`, `spawn`, `ramT` and advanced `walk += dt*speed*.16`, 2896):
1. `gAge += dt`; `gPause = max(0, gPause-dt)`.
2. If `spawn>0`: return (frozen). Spawned monsters have `spawn=.8` and are also immune to damage while `spawn>.34`.
3. Target = `p` (in co-op, the nearest living player via `coopSwitch`). `range`, `aim` to target, `freq = dv('enemy.frequency',1) * dv('enemy.<type>.frequency',1)`.
4. `canSee` = true for lobbers, else `gVisible(e,target,2)`. Heading `a` = direct `aim` for ghosts and Death, else `gFlow`.
5. Ranged (`G_RANGED` = demon, sorcerer, lobber; 3066): if `110 < range < 245` and `canSee`, `speed *= .12` (hold range).
6. Sorcerer teleport (uses the `gSummon` timer, start 5): when it reaches 0, reset to `dv('gnt.teleportGap',8)`; only if `range < 175`, try 10 random angles at radius 105 (`gSafe(...,e.r)`) and take the first spot more than 110 from the target and more than 45 from itself: burst `#b8a2ff` .4 at both ends, move, `spawn=.6` (0.6 s frozen, 0.26 s immune).
7. Ranged attack cycle: `shootT -= dt*freq` (initial `shootT` from `spawnEnemy` = rnd(1.2, 2.1)). When `shootT<=.65` and not locked and `canSee` and `enemy.fire`: lock, `tell=.65`, freeze `aim`. While locked `tell` counts down and `speed *= .25`. When `shootT<=0`: if `canSee` and `enemy.fire`, `gAttack`; reset `shootT` (lobber 3.6, demon 2.4, sorcerer 3.0), unlock, `tell=0`. Non-ranged monsters just keep `aim` current.
8. Separation: for each nearby (52-unit grid) live non-generator other within `e.r+o.r+2`: add `(e-o)/d * overlap * 2` to velocity.
9. Move `gMove(e, (cos a*speed + sx)*dt, (sin a*speed + sy)*dt, ghostFlag)`.
10. Contact: if `dist < e.r + target.r` and target alive: vehicle ram (`ramT` .3, 3 damage to the monster, then `hitPlayer()`), else `hitPlayer(Death ? 45 : 25)`. A ghost then destroys itself (`damageEnemy(e,100,true)`, credited kill, no drops), even if the hit was blocked.

`gAttack(e,type)` (4843), then spark `#ffc28a` x4 speed 60:
- demon: 3 `ember` shots at `aim + {-.14, 0, .14}`, speed 156.
- sorcerer: 2 `arcane` shots at `aim +- .25`, speed 177.
- lobber: target = `gSafe(clamp(p.x+rnd(-18,18),110,850), clamp(p.y+rnd(-18,18),110,450), 10)` (current position, not the locked aim); if `hazards.length < 30` push `{x,y, r:dv('gnt.lobRadius',33), t:max:dv('gnt.lobWarning',1.3), gnt:true}`.
- Enemy shots (`emitBullet`, 2859): radius 4, lifetime 7 s, speed x `enemy.bulletSpeed` x `enemy.<type>.bulletSpeed`; refused when more than 190 are live. They die on walls (`gBulletWall`, pad 4) and hit a player within `p.r + b.r - 2` for 25.
- Hazards (3076): when `t<=0`: `explode(x,y,r,'#fc99a1')`, decal, and `hitPlayer()` (25) if the player is within `r` (not in a helicopter).

### 3.11 Death (the reaper)

- Stats hp 20, speed 65, radius 13, value 1200; ghost movement (straight through walls); contact 45.
- `gDamageFilter` (4752): Death ignores every damage kind except `magic` (potion), `nuke` (wipe) and `gauntletFinish`. Blocked hits still kill the bullet; if `e.hit<=0` they set `hit=.12` (white flash), spark `#bca4e9` x3, and when `tipT<=0` float `USE A POTION / T` (`#d8b6ff`) and `tipT=3`.
- Arrival (in `gStep`, stage `seals` only, not `spawn.stop`): `reaperT -= dt` (starts 28; it keeps falling below 0 while fewer than 2 seals are broken, so if 28 s have passed Death arrives on the step the second generator falls). When `reaperT<=0` and `destroyed>=2` and `gnt.reaper` and no live Death: `reaperT = dv('gnt.reaperGap',36)`; spawn Death in the corner opposite the host (`x = p.x<480 ? 840 : 120`, `y = p.y<280 ? 440 : 120`); drop a potion at (480,360) ttl 60; announce `DEATH WALKS THE KEEP` / `Normal shots do not harm Death. Use a potion or a screen wipe.` (sub `T / POTION`, dropped by the wrapper).
- Death is not removed when the King wakes; it keeps hunting until killed.

### 3.12 Keys, gold gate and awakening

- In `gStep`, for each living player with the gold gate closed and within 42 of (480,323): with `keys>=2`: `keys -= 2`, `gate=true`, burst `#efce87` power 2 at (480,288), sound `clear`, announce `THE GOLD GATE IS OPEN` / `Destroy all four generators to break the royal ward.` (2 s; sub `ENTER THE INNER KEEP` dropped). With fewer keys and `tipT<=0`: `tipT=3`, float `GATE NEEDS 2 KEYS` (`#f2cf7e`) at (480,321).
- After the player loop: if `destroyed>=4 && gate`, call `gAwaken` (4735). Guard: no state, stage already `king`, King dead, fewer than 4 seals, or gate closed. Effect: stage `king`, `flanks=true` (side gates open, but nothing that walks can use them, see 3.1), clear flow cache, spawn the King at (480,180) with `spawn=2`, `gPause=2`, burst `#c8a4ff` power 2, announce `THE HOLLOW KING` / `The side gates are open. Move away from the marked attacks.` (sub `PHASE 1 / THE CROWN AWAKES` dropped), sound `warning`.
- In stage `king`, generators stop (none remain) and Death stops arriving.
- While stage is `seals` the floor shows a translucent King behind the ward and `WARDED / N SEALS` (N = 4 - destroyed).

### 3.13 The Hollow King (`gKing`, 4882)

Stats: hp 850 (x co-op/test health scale), speed 55 +- 6 outside Dev (exactly 55 in every reachable run, see Verifier additions V1), radius 27, value 8500. `gInitEnemy`: `shootT=1.7`, `gSummon=7`, `gPhase=1`.

Per step (after `gEnemyUpdate`'s age/pause update; the King is frozen while `spawn>0`):
1. `if gPause>0: return`.
2. Phase from hp: `hp > 2/3*max + .001` -> 1, `hp > 1/3*max + .001` -> 2, else 3. If higher than `gPhase`: set it, `gPause=1.4`, clear action and tell, `shootT=1.7`, `gSummon=5`, **clear all enemy bullets and hazards**, burst `#d6b5ff` power 2, announce `THE HOLLOW KING / 2` caption `THE CURSE SPREADS` (sub `DODGE THE RUNE MARKS`) or `THE HOLLOW KING / 3` caption `THE LAST CROWN` (sub `DODGE THE CHARGE`), return.
   - `damageEnemy` (1253) never lets one hit skip a phase: while `gPhase<3` and kind is not `gauntletFinish`, damage is capped so hp cannot go below `max*(3-gPhase)/3`.
3. `gnt.holdKing`: hp floored at 4% of max (and `damageEnemy` 1252 caps damage at `hp-.01`).
4. `aim` at the target, `d` = distance.
5. Charging (`gAction==='charge'`): `gWindup -= dt`; while > 0 stand still with `tell = gWindup` and return (so during the windup there is no contact damage and `shootT`/`gSummon` do not tick). During the run `gPause` is forced to 0 each step (King damageable). Then move `gMove(e, gVX*dt, gVY*dt)` (walls stop it), `gChargeT -= dt`; if it moved less than 1 unit this step or `gChargeT<=0`: end the charge (`gAction=''`, `gPause=.75`, `tell=0`, `shootT=2`, burst `#f0b46f` 1.2). The .75 s recovery pause makes the King immune (filter 4758) and the boss hint reads `PHASE CHANGE / WAIT TO ATTACK` (7234). Contact during a charge `hitPlayer(38)` (checked every run step, including the step the charge ends). Return.
6. If `d > 120`: walk along `gFlow` at `speed`.
7. `shootT -= dt * enemy.frequency * enemy.gWarden.frequency`; `tell = shootT < .7 ? max(0,shootT) : 0`.
8. When `shootT<=0`: `shootT = dv('gnt.kingAttack',1.9) / (1 + (phase-1)*.18)` (1.9 / 1.61 / 1.397 s), `tell=0`. If `enemy.fire`:
   - Phase 1: 7 `royal` shots at `aim + k*.19`, k = -3..3, speed 195.
   - Phase 2/3: a ring of 20 (phase 2) or 24 (phase 3) `arcane` shots at angles `i*TAU/n + gAge*.25`, speed 165 or 205; plus, if `hazards.length<25`, 3 rune marks at `gSafe(p.x+rnd(-90,90), p.y+rnd(-75,75), 10)` with `r=32`, `t=max=1.4`.
   - Phase 3 only, if `gnt.kingCharge` and `d>85` and `gVisible(e,p,e.r)`: start a charge: `gWindup=.95`, velocity `aim*385`, `gChargeT=.65` (max 250 units), `tell=.95`. The telegraph line is drawn for the whole windup.
9. If not charging: `gSummon -= dt`. When `<=0` and `gnt.kingAdds`: `gSummon = dv('gnt.kingSummonGap',7)`; spawn `phase*2+2` adds (4/6/8) at the King +- 70 (random, `gSafe`), stopping when live enemies reach `min(100, gnt.cap)`. Types: phase 1 all grunts; phase 2 alternate grunt, demon (i even grunt); phase 3 `i%3 ? ghost : sorcerer` (sorcerer at i=0,3,6). With adds off the timer keeps running below 0 and fires at once if re-enabled.
10. Contact `hitPlayer(35)`.

Timeline: spawn 2 s (immune) with `gPause` 2 s; first attack about 1.7 s later; first adds about 7 s after the pause ends. Immune while `gPause>0` (spark `#e8d2ff`, filter 4758).

Death of the King (`gDeath`, 4772): `bossDead=true`, stage `clear`, all gates open, record `gChests` and `gSummary={bossDead:true, foodLost, potionsUsed}`; every other live enemy takes 100000 `gauntletFinish` damage (credited kills, no drops); clear enemy bullets and hazards; sound `clear`; `shake = fx?9:0`; `clearWave()` (room bonus tier 3 x 2500 = 7500, phase `intermission`, 4 floating cash/gold/tv pickups, sponsor gifts at y 360, x 329+151i, each `gSafe` r 22; 1088-1097, 7304-7305); then announce `THE CROWN IS BROKEN` / `The dungeon is clear. Take a sponsor gift, then choose your exit.` (sub `THE GAUNTLET / CONQUERED` dropped).

### 3.14 Spike traps

- Three plates (`G_TRAPS`). Per trap i: `cycle = dv('gnt.trapCycle',5.6)`, `t = (room.time + i*1.75) % cycle`; `warn` when `t > cycle-1.8`, `active` when `t > cycle-.8`; both only in phase `combat` with traps enabled.
- With the default cycle: trap 0 active at time mod 5.6 in (4.8, 5.6); trap 1 in (3.05, 3.85); trap 2 in (1.3, 2.1).
- Hit test (in `gStep`) for each living player with no vehicle, `invuln<=0` and no timed protection: centre inside the plate expanded by `q.r` on every side -> `hitPlayer(28)`. Monsters are not affected. Because the active window (0.8 s) is longer than the hit grace (0.65 s), a player standing still can be hit twice per activation.
- Trap 0 guards the gap between the left divider wall and the left pillars, trap 1 the right gap, trap 2 lies in front of the gold gate.

### 3.15 Teleport pads

- Pad I (112,128) links to pad II (848,432) and back. For each living player with `gTeleCD<=0` and teleports enabled, within 18 of a pad: burst `#b99cf5` .65 at both ends, move to the other pad's centre, `gTeleCD=2.4`, `invuln = max(invuln,.6)`, `teleports++`. Monsters never teleport.
- A player standing still on a pad is sent back every 2.4 s.

### 3.16 Weapon supplies

While phase `combat` and `spawn.supplies`: `supplyT -= dt` (starts 11); at 0: `supplyT = dv('gnt.supply',14)`, drop `randomGun()` at `gSafe(p.x+rnd(-80,80), p.y+rnd(-65,65))`, ttl 30. Runs in every stage, including the King fight.

### 3.17 Room start, flow and exit

Room entry (`enterCircuitRoom`, 2600): clears all lists, `makeFloor('gauntlet')` (paints the floor once, 323), `placeAtEntry`, then:
- Returning to a cleared Gauntlet: `gInit(true)` -> stage `clear`, all gates open, `destroyed=4`, `bossDead=true`, no monsters, no hero reset; phase `exit`; banner `BACK TO GAUNTLET`.
- First visit: `gStart()` (wrapped, 7644: `gStart` then `gChoiceBegin`), then `arcadeShowRules` (room briefing card).

`gInit(false)` (4710): new room state (section 6); clear flow cache, wall cache and fx; for each player: `gSetHero(dv('gnt.hero','warrior'), refill)`, `gChosen = dev.active`, `gChoiceLeft=10`, `gPotions = dv('gnt.startPotions',1)`, `gPotionCD=0`, `gTeleCD=0`.

`gStart` (4716), in order:
1. `gInit()`; phase `combat`, `phaseT=0`, `encounter=null`, `giftChosen=false`, chain and multiplier reset.
2. Spawn the 4 generators (3.9).
3. Food at (240,176), (720,176), (240,368), (720,368); chests at (112,224), (240,432), (720,432), (848,224); potions at (432,360), (528,360); invulnerability star at (480,136) and food at (480,224), both inside the keep; spread gun at (480,392), ttl 40.
4. Players at `x = 480 + (i-(n-1)/2)*26`, y 454; `invuln >= 2.5`.
5. Two monsters per source at `(s.x +- 40, s.y + 44)`: source 2 uses sorcerers instead of demons, so: ghosts (136,220),(216,220); grunts (136,428),(216,428); sorcerers (744,220),(824,220); lobbers (744,428),(824,428).
6. If `dv('gnt.startStage','dungeon')==='boss'`: `gSkipToBoss()`.
7. Announce `THE GAUNTLET` / `Destroy four generators. Take two keys to the gold gate. Defeat the Hollow King.` (sub `4 GENERATORS / 2 KEYS / 1 KING` dropped); sound `go`.

Then the class choice modal (3.18), then the briefing card (`ARCADE_RULES.gauntlet`, 4.5 s or Enter, simulation paused; 1546, 3092), then play. The briefing clears the start banner; `gChoiceFinish` announces again.

`gSkipToBoss` (4728): clear enemies, enemy bullets, hazards and all dungeon pickups; `destroyed=4`, `keys=0`, gate and flanks open, crown closed, stage `seals`, `bossDead=false`; food at (240,368), (720,368); potions at (432,360), (528,360); player to (480,376), `invuln=2.5`; `gAwaken()`. Chests are removed, so the secret cannot be earned from here.

Exit: after the King falls, the normal gift and exit flow runs. Because the Gauntlet is off-route, the north door reads `END ROOM TEST` and leads to the finish (a dev tour shows `NEXT TEST: ...`). The west door leads to the Relic Vault once the secret is unlocked.

Secret challenge (`SECRET_RULES.gauntlet`, 2413; judged once at clear by `conditionMet` 2548 and `checkSecret` 2562): cleared, 0 deaths, 0 wipes, 0 continues, `damageHits <= 0`, room time <= 150 s (time counts only in phases `combat`/`boss`, 2679), `gChests===4`, `gSummary.bossDead`, `foodLost===0`, `potionsUsed===0`. Unlocks `relicvault` (2451; a 12-second `secretBonus` treasure room, shared prize-room code).

Scoring: kills pay `value x chain multiplier` (`creditEnemy`, 2780); chests pay `prizePayout(2500)`; cash 500 and gold 1500 (shared `collect`); room clear 7500.

### 3.18 Class choice (7589-7699)

- `gChoiceBegin` (7593): skipped if not in the Gauntlet, stage is `clear`, or Dev Mode is on with `gnt.skipClassChoice`. Co-op guests do nothing (the host owns it). Creates `state.gClassChoice = {active:true, token: runEpoch + ':' + (++gChoiceSerial) + ':' + circuit.path.length, left:10, chosen:{}}`; sets `gChosen=false` for eligible players (connected with a life left, or the solo player); mode `classChoice`; `clearInputs`; `audio.stopVoice()`; show `gClassOverlay` (music stops because the mode isn't `play`); refresh UI; latch the current gamepad A state so a held A doesn't pick; focus the Warrior button; co-op save and broadcast.
- While active, the `update` wrapper (7648) replaces the whole step: the host counts `left -= dt` (not while `document.hidden`) and finishes on timeout (`left <= 1e-5`) or when every eligible player has chosen; guests only refresh the UI. Nothing else runs: no combat, drain, cooldowns or protection timers.
- `gChoiceSelect(hero)` (7614): guests send `{t:'gclass', token, hero}` to the host; otherwise `gChoiceAccept(localPlayer, hero, token)`.
- `gChoiceAccept` (7602): rejects a wrong token, unknown hero, missing or disconnected player, ineligible player, or a player who already chose. Stores the choice, `gSetHero(q, hero, false)` (keeps the vitality ratio; full at room start), `gChosen=true`; finishes if everyone has chosen, else refreshes UI and broadcasts.
- `gChoiceFinish` (7607): each eligible player without a choice gets `gChoiceDefault` (current `gHero` if valid, else warrior; normally warrior); `gSetHero(...,false)`, `gChosen=true`, `gChoiceLeft=0`, `invuln = max(invuln, 2.5)`. Then `active=false`, `left=0`, mode `play`, banner cleared, inputs cleared, overlay hidden, announce `THE GAUNTLET` / `Destroy the generators. Open the gold gate.` (1.8 s), focus the canvas, update the HUD, co-op broadcast.
- `gChoiceUI` (7619): shown when the choice is active and mode is `classChoice`, `netwait` or `play`. Timer text: before choosing `AUTO: <DEFAULT NAME> IN <left.toFixed(1)>s`, after `START IN <left>s`. Status: `WAITING FOR THE TEAM` (ineligible), `<NAME> SELECTED` plus ` / r/n READY` with more than one player, or `Choose one class. Combat is paused.`. Buttons are disabled once chosen or when ineligible; `aria-pressed` marks the choice. Also hides `#coopWait`.
- Co-op wrappers: `coopMessage` handles `gclass` on the host (7658); `coopReceiveState` re-shows the overlay on guests (7665).
- Legacy fallback (dead in practice, see 12): the floor hero runes (`gStep` 4919, drawn 5099-5101) and the per-player `gChoiceLeft` countdown (7151-7154) that auto-assigns after 10 s for players who were not in the modal.

### 3.19 Where the room runs in a frame

Shared `update` (3089): room briefing and freeze return early; then `updatePlayer` (movement via `gMove`, firing via `gFire`) -> `updateEnemies` (`gEnemyUpdate`/`gKing`) -> `updateBoss` -> `updateBullets` (`gBulletWall`, `gFoodHit`, `gMagicImpact`) -> `updateItems` (`gCollect`) -> `updateEffects` (hazards, `gUpdateFX`) -> `updateExpansion` -> `updateCircuit` (room time, then `gStep`, `checkSecret`, `checkDoors`).

`gStep(dt)` (4909), in order:
1. Return without room state or outside mode `play`.
2. `time += dt`; `tipT` down; flow cache cleared every 0.25 s.
3. Return unless phase `combat`.
4. For each living player: `gPotionCD`, `gTeleCD` down; skip if dead; ensure a hero; drain; floor-rune pick (only if `!gChosen && time>.35 && moving && !vehicle`: within 20 of (384+64i, 440)); teleport; gold gate; traps.
5. `gAwaken` check.
6. Death arrival (stage `seals`).
7. Weapon supply.

### 3.20 Practice and Dev entry

- Practice (`menuStartPractice('gauntlet')`, 8327 -> `gPractice()`, 5125): requires solo; `devBuiltIn('gauntlet')` replaces every Dev value with the schema defaults and saves them (`devLoadValues` -> `devPersist`, so starting practice wipes the user's saved Dev settings), plus `test.room` gauntlet, `test.weapon` blaster, `test.lives` 5, `gnt.hero` warrior, `gnt.startStage` dungeon, `player.god` false, `player.infiniteWeapon` false; 6790-6797); set `gnt.hero` and `gnt.startStage`; `devStart('gauntlet')`; then `p.gChosen=true` and `gSetHero(p, hero, true)`; hide `#gntGuide`. So practice is a Dev Mode test: `dv()` reads Dev values, records are off, the class choice still appears (unless `gnt.skipClassChoice`).
- `devStart` (6632) -> `devEnterRoom` -> `enterCircuitRoom`, then `devLoadout` (6608-6615): in the Gauntlet `gSetHero(p, dev.values['gnt.hero'], true)`, `gPotions = min(startPotions, potionCap)`, `gPotionCD=0`. With `test.skipIntro` (default true) the start banner is cleared and `invuln=0` (the class choice then grants 2.5). The wrapper at 7646 re-asserts the class-choice overlay after `devStart`.
- Dev tab buttons (6902): `START FULL DUNGEON` / `START HOLLOW KING` (`data-gnt-start`: set `gnt.startStage`, `test.weapon='blaster'`, `devStart('gauntlet')`, 5156) and `data-gauntlet` actions handled by `gDev` (5128):

| action | label | effect |
|---|---|---|
| hero | Apply hero | `gSetHero(p, dev.values['gnt.hero'], true)` |
| vitality | Restore vitality | `gHP = gHPMax` |
| keys | Give 2 keys | `keys = 2` |
| potions | Fill potions | `gPotions = potionCap` |
| food | Place food | food at (p.x+40, p.y) |
| seals | Destroy generators | each live generator: `spawn=0`, 1e6 `magic` damage (drops still happen) |
| king | Jump to King | `gSkipToBoss()` |
| killKing | Defeat King | `spawn=0`, `gPause=0`, `holdKing` off temporarily, 1e6 `gauntletFinish` damage |
| death | Spawn Death | as the reaper spawn, without potion or banner |
| burst | Dungeon burst | `gBurst(p.x+45, p.y, '#e4c98f', 3)` |

  `gDev` requires an active local test (`Start a local test first.`) and the Gauntlet (`Open the Gauntlet room first.`); it temporarily sets mode `play`, then restores it and reports `Gauntlet test action applied.`, `devReadouts()`, `gHUD()`.
- Shared Dev actions with Gauntlet branches (6706-6713): `clearEnemies` keeps generators and the King; `endArrivals` runs `gDev('seals')`; `finishRoom` sets stage `clear`, opens all gates, `bossDead=true`, clears enemies, bullets and hazards, `clearWave()` (does not write `gSummary`). The generic enemy spawner refuses dungeon enemies outside the Gauntlet (`Dungeon enemies require the Gauntlet room.`, 6728); the pickup spawner offers `DUNGEON FOOD`, `MAGIC POTION`, `DUNGEON KEY`, `TREASURE CHEST`.
- Dev readouts: weapon stats use the hero weapon (6818), `Vitality x / max` (6830), `Potions / cooldown` (6836); particle count includes `gRuntime.fx` (6865). Preset button `GAUNTLET DUNGEON` (6894).

### 3.21 Co-op (coded, unreachable today)

Themed rooms are solo-only (off-route; practice and tests require solo). The code nevertheless handles co-op: per-player hero, vitality, potions and teleports; enemies and pickups act on the nearest living player; generator spawn avoidance and traps check every living player; health scales with connected players; enemy caps drop to 70; `gBurst` is sent to guests as a `gBurst` event (validated: finite x/y, `#rrggbb`, power clamped .1-4; 4141); the potion is a host action; the class choice uses tokens and a ready count. Enemy network fields: `gAge gPhase gPause gKind gKey gSource gAction gWindup gVX gVY gSummon` (3980-3988; `gChargeT` is missing). Host-only code uses `p` for Death spawn corner, supplies and `gSkipToBoss`.

## 4. Data tables

`G_SPECS` (4623), `[hp, speed, radius, value]`; `spawnEnemy` adds rnd(-6,6) to speed and multiplies hp by the co-op/test health scale (1064). In Dev Mode (which covers every reachable entry) `devEnemyTune` (6590, run last in `spawnEnemy`) then overwrites hp/speed/r/value with the schema values `enemy.<type>.*` x `enemy.hp`/`enemy.speed`, so the speed jitter is erased (see V1):

| type | name (`G_NAMES`) | hp | speed | r | value | behaviour |
|---|---|---|---|---|---|---|
| gGrunt | Dungeon grunt | 2 | 61 | 11 | 160 | melee, flow field |
| gGhost | Restless ghost | 1 | 76 | 10 | 130 | melee, through walls, dies on contact |
| gDemon | Ember demon | 3 | 49 | 12 | 320 | ranged, 3-shot fan |
| gLobber | Bone lobber | 3 | 42 | 12 | 360 | ranged, lobbed area over walls |
| gSorcerer | Veiled sorcerer | 4 | 55 | 12 | 450 | ranged 2-shot, teleports away |
| gDeath | Death | 20 | 65 | 13 | 1200 | through walls, immune to normal damage, contact 45 |
| gGenerator | Monster generator | 24 | 0 | 18 | 1000 | spawner |
| gWarden | The Hollow King | 850 | 55 | 27 | 8500 | boss |

Hero table: section 3.5 (`G_HEROES`, 4625; `desc` strings in section 5).

`G_WALLS` (4626-4634), `{x,y,w,h}`: (288,144,32,96), (288,320,32,80), (640,144,32,96), (640,320,32,80), (336,80,112,32), (512,80,112,32), (336,112,32,64), (336,240,32,64), (592,112,32,64), (592,240,32,64), (368,272,80,32), (512,272,80,32), (112,272,112,24), (736,272,112,24).

`G_GATES` (4635): gate (448,272,64,32); flanks (336,176,32,64); flanks (592,176,32,64); crown (448,80,64,32).

`G_SOURCES` (4636): 0 (176,176) gGhost, no key; 1 (176,384) gGrunt, key; 2 (784,176) gDemon, no key; 3 (784,384) gLobber, key. Seal labels `SEAL 1`-`SEAL 4` = index+1.

`G_TORCHES` (4637): (80,96), (272,128), (320,256), (688,128), (880,96), (272,416), (688,416), (400,116), (560,116), (80,458), (880,458).

`G_TELEPORTS` (4638): I (112,128) -> II; II (848,432) -> I.

`G_TRAPS` (4934): (232,264,48,32), (680,264,48,32), (440,336,80,24); phase offset 1.75 s x index.

Hero floor runes (legacy picker): centres x = 384, 448, 512, 576 (warrior, valkyrie, wizard, elf), y 440, radius 20.

Respawn spots: (480,420), (100,350), (860,350), (240,350), (720,350).

Kill colours for bursts (`gDeath`): ghost #a2e6d5, demon #ffac68, sorcerer and Death #b996ff, generator #82ddbb, others #d0b592; power 1.8 generator, 4 King, 1 others.

Generator glow by kind (drawing): ghost #a2e6db, demon #eeaa71, lobber #cea3ef, grunt #b2d784.

Enemy shot colours: arcane #aa8ce0, royal #edc87e, ember/other #f49256; core #ffe0b2.

Timers at a glance: reaper first 28 s then 36 s; supply first 11 s then 14 s; generator groups 3.2 s; sorcerer teleport 5 s then 8 s; King attack 1.9 / 1.61 / 1.40 s by phase (1.9 divided by 1, 1.18, 1.36); King adds 7 s (5 after a phase change); King phase pause 1.4 s; charge windup .95 s, run .65 s, recovery .75 s; potion cooldown .6 s; teleport cooldown 2.4 s; hit grace .65 s; class choice 10 s; room briefing 4.5 s; tip cooldown 3 s.

## 5. Player-facing text

Announcements (`announce(title, caption, voice='', duration, sub)`; the wrapper at 7131 caps duration at 2.2 s and **drops the sub**):

| When | Title | Caption | Sub (never shown) |
|---|---|---|---|
| Room start | THE GAUNTLET | Destroy four generators. Take two keys to the gold gate. Defeat the Hollow King. | 4 GENERATORS / 2 KEYS / 1 KING |
| Class choice ends | THE GAUNTLET | Destroy the generators. Open the gold gate. | |
| Gold gate opens | THE GOLD GATE IS OPEN | Destroy all four generators to break the royal ward. | ENTER THE INNER KEEP |
| King wakes | THE HOLLOW KING | The side gates are open. Move away from the marked attacks. | PHASE 1 / THE CROWN AWAKES |
| Phase 2 | THE HOLLOW KING / 2 | THE CURSE SPREADS | DODGE THE RUNE MARKS |
| Phase 3 | THE HOLLOW KING / 3 | THE LAST CROWN | DODGE THE CHARGE |
| Death arrives | DEATH WALKS THE KEEP | Normal shots do not harm Death. Use a potion or a screen wipe. | T / POTION |
| King dies | THE CROWN IS BROKEN | The dungeon is clear. Take a sponsor gift, then choose your exit. | THE GAUNTLET / CONQUERED |

Caption only: `All generators destroyed. Take two keys to the gold gate.` (5 s).

Floating texts: `KEY n/2`, `POTION / T`, `FOOD +N`, `TREASURE +$N`, `FOOD DESTROYED`, `GENERATOR DOWN`, `FIND A POTION`, `ARCANE PURGE`, `-N` (vitality hit), `USE A POTION / T`, `GATE NEEDS 2 KEYS`, hero name on floor-rune pick, hero weapon name when a special gun expires (454). Colours in section 3.

World labels: `WARDED / N SEALS`, `SEAL 1`-`SEAL 4` (or `SPAWNER` for a generator without a source), pickup labels `KEY`, `FOOD`, `POTION`, `TREASURE`, teleport numerals `I`, `II`, floor rune initials `W V W E` and names.

HUD and hints (outside the range):
- Objective (7215): `SEALS n/4 / KEYS k` (intended `THE HOLLOW KING` in the boss stage, see 12); prefixed by `GAUNTLET / ` in the circuit line; after clear `CLEAR / END ROOM TEST`.
- Context prompt (1568): `T / Y: POTION · 4 GENERATORS → 2 KEYS → KING` (`ROOM ACTION: ...` on touch).
- Boss bar name `THE HOLLOW KING`, `PHASE n/3` (7225, 7266); hint `PHASE CHANGE / WAIT TO ATTACK` during spawn or pause, else `SHOOT THE KING / DODGE THE SPELLS` (7234-7236).
- Off-screen markers: `SEAL` for generators; `!` for the King (7287-7289).
- Room action button: `POTION n`, aria-label `Use a magic potion` (7185-7190). Weapon label: hero weapon name (476).

Room briefing card (`ARCADE_RULES.gauntlet`, 1510): action `BREAK THE DUNGEON`; steps `Destroy 4 monster generators.`, `Take 2 keys to the gold gate.`, `T: potion. Save food for healing.`

Room row (2435): name `THE GAUNTLET`, short `GAUNTLET`, spawn `Ghosts, grunts, demons, lobbers, sorcerers, Death, and the Hollow King`, challenge replaced at 7703 by `Choose one of four classes. Destroy four generators, open the gold gate, and defeat the three-phase Hollow King.` (original: `Destroy four monster generators. Collect two keys and open the gold gate. Defeat the Hollow King. Food restores vitality; shots can destroy food. T uses a magic potion.`). Secret clue `Defeat the King in 150s with all 4 chests, no hits, wipes, potions or destroyed food.`; progress `n/4 CHESTS / PROTECT FOOD / NO POTIONS` + shared ` / h/0 HITS / t/150s`. Secret room `THE RELIC VAULT` / `RELIC VAULT`, `The hidden royal treasury. Collect the gold before the 12-second timer ends.`, spawn `No enemies / timed relic treasury`.

Live guide (`MENU_THEMES`, 8241-8244; built by `menuBuildThemes`, 8513): card name `The Gauntlet`, kind `Dungeon + class choice`, colour #e9c583, icon `gauntlet` (SVG path 8267); eyebrow `FEATURED THEME MAP / THE GAUNTLET`, title `THE GAUNTLET`; intro `Enter the Hollow Keep. Choose a class, break the seals, and defeat the Hollow King.`; rules `01 CHOOSE A CLASS`: `Select one of four classes before combat. The class selection screen shows each weapon and ability.`; `02 OPEN THE KEEP`: `Destroy four generators. Collect the keys and open the gold gate. Food restores vitality, but shots can destroy it.`; `03 DEFEAT THE KING`: `Break all four seals to wake the King. Survive his three phases. Use a potion or a wipe against Death.`; details `Controls + room rules`: `T, gamepad Y, or the POTION button uses a potion. Starting perks are disabled in themed rooms; earned sponsor stats stay active. Purple pads teleport you. Spike plates give a warning before they activate. Collect all four chests to unlock the Relic Vault.`; footer status (shared) and `START PRACTICE →`, back `← Back`.

Dead guide from `gSetup` (5153; replaced at startup, but the richer hero cards are worth reusing): eyebrow `GAUNTLET / DUNGEON CHAPTER 01`, title `THE HOLLOW KEEP`, copy `Break the summoning stones. Take the keys. Open the keep.` / `Four heroes. One cursed crown. Choose a hero to start a room test.`; per hero card name, weapon, desc, `START ROOM TEST`; rules `01 / BREAK THE SEALS` `Four generators create monsters until destroyed. The two lower generators drop keys. Collect all four chests to unlock the Relic Vault.`; `02 / SURVIVE THE KEEP` `Hits reduce vitality. Zero vitality costs one life. Food restores vitality, but shots can destroy it. Purple pads teleport you. Spike plates warn before they activate.`; `03 / BREAK THE CROWN` `Take two keys to the gold gate. All four seals must be broken before the King wakes. T, gamepad Y, or POTION clears nearby threats.`; foot `Move and fire with the normal controls. Starting perks are off; earned sponsor stats stay. Special guns keep their normal timers. Death resists normal shots: use a potion or a wipe. An unofficial homage with original dungeon art.` Also dead: button `TRY THE GAUNTLET`, pause button `GAUNTLET / FIELD GUIDE`.

Hero descriptions (`G_HEROES.desc`): warrior `Heavy axes. 120 vitality. Strong single hits.`; valkyrie `Spears pass through enemies. 100 vitality.`; wizard `Bolts burst on impact. 90 vitality.`; elf `Two fast arrows per shot. 90 vitality. Fast movement.` (The numbers are hard-coded and ignore `gnt.vitalityScale`.)

Class choice card (markup 7690, rebuilt by `menuBuildClasses` 8654-8660): eyebrow `THE GAUNTLET / CLASS SELECT`, heading `CHOOSE YOUR CLASS` (original markup had a trailing period), each button `PRESS n` kicker + name + weapon + desc, footer status and timer (initial `AUTO: WARRIOR IN 10.0s`, aria-label `Time before Warrior is selected automatically`), status texts in 3.18.

Dev Mode texts: group titles and notes, field labels and help (section 10); button labels (3.20); status messages `Start a local test first.`, `Open the Gauntlet room first.`, `Gauntlet test action applied.`; dev-tab paragraph `Remove enemies keeps generators and the King. Complete room keeps the normal gift and exit sequence. The relic treasury unlocks after all four chests are opened.`

## 6. State

Room state (`state.gauntlet`, created by `gInit`; replaced on every entry, left stale in `state` after leaving):

| field | type | meaning |
|---|---|---|
| time | number s | room clock (mode `play`, all phases); drives traps and animations |
| stage | 'seals' / 'king' / 'clear' | progress |
| destroyed | 0-4 | seals broken |
| keys | 0-2 | shared keys held |
| gate, flanks, crown | bool | gate open flags |
| chests | 0-4 | chests opened |
| foodLost | int | food destroyed by shots |
| potionsUsed | int | lazily created |
| reaperT | s | Death timer (28 at start) |
| supplyT | s | supply timer (11 at start) |
| bossDead | bool | |
| tipT | s | shared tip cooldown (gate and Death tips) |
| kills, teleports, rev, trapT | int | written, never read (drop or turn into stats) |

Per player (on the player object; survives leaving the room, is reset by `gInit(false)`): `gHero` (id), `gHP`, `gHPMax`, `gChosen` (bool), `gChoiceLeft` (s, legacy fallback), `gPotions` (int), `gPotionCD` (s), `gTeleCD` (s). Shared fields read: `x y r aim moving walk invuln deadT rollT shield vehicle weapon fireT pid`.

Per enemy (added by `gInitEnemy` / `gSpawn` / `gStart`): `gAge` (s), `gPhase` (1-3, King), `gAction` ('' / 'charge'), `gWindup` (s), `gVX gVY` (charge velocity), `gChargeT` (s), `gSummon` (s; King adds timer, sorcerer teleport timer), `gPause` (s), `gKind` (generator output type), `gKey` (bool), `gSource` (0-3); plus shared `hp maxHp speed r value spawn hit shootT tell lock aim walk ramT`.

Class choice (`state.gClassChoice`): `{active, token, left, chosen: {pid: heroId}}`; module counters `gChoiceSerial`; UI-only `gClassPad {axis, confirm, index, next, cols}`.

Room record (`roomRecord()`, survives the run): `gChests`, `gSummary {bossDead, foodLost, potionsUsed}`; shared `cleared time damageHits deaths wipes continues prizes kills chain secretUnlocked secretChecked secretVisited`.

Presentation/caches (`gRuntime`, not simulation): flow-field cache `fields` (Map), `fieldT`, wall cache `walls`/`wallKey`, particles `fx` (cap 650), gamepad latch `potionPad`. Cleared by `resetRun` (1031) and `gInit`.

Between rooms: nothing but the room record is needed. A revisit shows the cleared keep (all gates open, no monsters). The rebuild should drop room state on leave and reset per-player Gauntlet fields on entry.

## 7. Controls and input

- Move, aim and fire: shared controls (keyboard/mouse, touch sticks, gamepad). The mouse crosshair is drawn in the hero colour.
- Potion: `KeyT` (capture listener in `gSetup`, 5159; not on key repeat, not while typing in inputs; stops other T handlers); gamepad button 3 (Y) on a rising edge, read from gamepad slot 0 only (8931); touch room-action button (`arcadeAction` -> `gPotion`, 7172). Blocked while rolling or while input is locked.
- Wipe (shared) kills Death and generators, but the player has no wipe source in this room (V3).
- Class choice: click/tap a card; `Digit1-4` = warrior, valkyrie, wizard, elf; Tab/Shift+Tab focus trap; Enter/Space activate the focused card; every other key is swallowed (arrows do nothing, Escape cannot pause) (7692-7699). Gamepad: d-pad 12/13/14/15 or left stick beyond .65 moves focus (vertical moves by the number of grid columns, 2 or 4 from CSS), repeat every 220 ms; A (button 0) confirms on a rising edge (7630-7642).
- Guide overlay (mode `gntGuide`): Escape closes, Tab trap, other keys stopped (5158).
- Dev overlay clicks: `data-gauntlet`, `data-gnt-start` (5156).

## 8. Sounds and voice

All sounds are synthesized (`audio.play`, 139). No Gauntlet voice lines: every `announce` passes an empty voice.

| sound | trigger |
|---|---|
| go | room start |
| warning | King wakes |
| boom | generator destroyed |
| clear | gold gate opens; King dies (then `clearWave` plays `clear` again) |
| cash | key, chest |
| power | potion pickup, food pickup, floor-rune hero pick |
| nuke | potion used |
| boom | every lobbed attack and King rune mark when it detonates (`explode()` in the shared hazard loop, also shake `min(8, r/14)`); generator destroyed |
| hit | vitality hit; food destroyed; also every enemy damage (shared) |
| laser / shot | wizard / other heroes firing (shared 70 ms / 47 ms throttles) |

Shared sounds and voices that still happen here: life lost (`death` sound, `death` voice), room clear host line (`gifts`), chain multiplier `cash`, special-gun pickups (`power`, `powerup` voice). The class choice calls `audio.stopVoice()` and music pauses while the overlay is up.

## 9. Drawing

Background outside the arena `#111a16` (3473). `gDrawWorld` (5095) layers, in order:
1. Floor canvas painted once by `gPaintFloor` (4949): base #141717; 32x32 tiles from (56,64) to x<904, y<492 (grout #171e1d; face #343a36 / #3b4039 / #414439 at v<.2 / <.65 / else; highlight #565b492c; shadow #1c252446; 18% crack #252d29; 25% speck #73785328); carpet #471f2c (378,122,204,137) with border #ae855533 and stripes #782e393d; runes (480,192) r51 #d3b16d66 and (480,392) r43 #81987e36; generator bases (ellipse 55x31 #10191860 + rune r37 #62958044); 90 debris marks (skipped inside x 330-630, y<300); 4 skulls at alpha .34. Copy verbatim: the RNG call order defines the pattern. Then `drawExtendedFloor` (7471; Gauntlet palette #272b29 / #8c8970): fills everything outside the rect (72,82,816,395) with #272b29 (even-odd clip), draws a 32-unit grid at alpha .18 (line width .6) over that margin, a 3-px border rect (3,13,954,534) in #8c8970, and a rail at each door (#7cf4c5 when open). This hides the floor tiles outside x 72-888, y 82-477.
2. Teleport pads: ellipse 31x25 #b9a2ff alpha .12; rune r23 #b7a1e2 alpha .8 (rotates `time*.25` with fx); numeral `I`/`II`.
3. Traps (4990): plate #242b25; holes #090f10 every 12x10; when active, spikes #c2c3ab / #ede2c0; warning overlay #efbe69 pulsing `.16+.1*sin(clock*12)` (active: #f28856 at .25) with outline #e4b668.
4. While sealed: translucent King preview at (480,181) alpha .48 (drawn with `gPause` so its pause rune shows), rune r56 #bc99d5 alpha .22 (rotates `time*.12` with fx), label `WARDED / N SEALS` #cab5ce.
5. Floor hero runes if `!p.gChosen` in combat (dead path).
6. Pickups (upright).
7. Walls (`gStone`, 4968): shadow (+6,+8) #060d0bc9, base #202727, staggered 32x16 bricks (#596050, top #8a8c70; outer #4b5045 / #767765; bottom #303a32; joint #363e33), top edge #adb19788, bottom band #2a352e.
8. Closed gates (`gDrawGate`, 4976): colour gold #d4ae59, crown #a4acc0, flanks #8c75b2; horizontal gates have vertical bars every 9 with crossbars #6f5a39, vertical gates have horizontal bars and two posts; the gold gate shows a lock icon; other gates show a rune r11 alpha .5 (rotates `time*.35` with fx).
9. Outer stonework: four `gStone(...,true)` rects (24,24,912,40), (24,494,912,40), (24,64,32,430), (904,64,32,430).
10. Door arches (`gDrawArch`, 4993): bars when closed, green glow #92f0a5 when open; sill #addca1 open / #796f54 closed.
11. Torches: glow sprite (192x192 radial gradient #ffcc753b -> #dc9a4924 -> transparent) with `screen` blending at alpha `.7+.08*sin(time*8+x)` (fx) or .65; bracket and two-tone flame (#e48e46, #ffe1a0) flickering `sin(time*15+x)*2` with fx.
12. `drawPerkEffects()`.
13. Hazards: disc #dbaeef alpha .15; rune #d9a6e4 alpha .8 (rotating with fx); shrinking ring #fff0c2 from r to 2 over the warning.
14. King charge telegraph during windup: 250-unit band #f49e83 alpha .25, width 2r; dashed [8,8] centre line #efc991.
15. Units sorted by `cameraDepth`: monsters (`gDrawMonster`, 5026) and heroes (`gDrawHero`, 5000); non-dungeon enemies use `drawUnit`.
16. Sponsor gifts, `drawCircuitWorld`, `gDrawShots` (5077), `drawExpansionEffects` (flames, hitscan lines), `drawEffects`, `gDrawFX` (5089).
17. Mouse crosshair (ring r6 plus 20-unit cross) in the hero colour, when using the mouse in play.

Sprites (vector shapes; copy the lines):
- Heroes 5000-5025: shadow, body polygon in hero colour, legs and boots with walk step `sin(walk)*2`; class head/costume (wizard hat, elf hood and bow, warrior horned helm, valkyrie plume); weapon arm rotated to the screen aim: axe, spear tip, orb, or bow, or a generic gun in `WEAPONS[type].color` while a special gun is held; shield ring r21; invulnerability flicker alpha .58 at 12 Hz; co-op name tag. Vehicle and roll states defer to shared drawers.
- Monsters 5026-5067: spawn rune r25 #90c99b with flicker; shadow; generator (pillared shrine, rune window in its glow colour, own hp bar and `SEAL n` label); ghost and Death (Death darker with scythe); King (cape, legs, armour, pauldrons, rune in phase colour #976044 / #926fb7 / #c15e67, belt, head with glowing eyes, crown, staff with gem, rune r41 #d5b8e8 while paused); grunt, demon (horns, wings), lobber (bone ball), sorcerer (robe, hood, staff); hit flash #fff3ce; tell dot #ffc28d above the head; hp bar for damaged monsters except generator and King.
- Pickups 5068-5076: key, food (plate, roast, bone), potion (glow, flask), chest; label under each.
- Shots 5077-5088: hero shots get a 2-wide trail in hero colour (length v*.014); axe spins at `clock*18`; wizard orb; spear/arrow shaft with head in hero colour. Special-gun shots: 14x4 rect. Enemy shots use `lighter` blending, trail length v*.03, width r, bright core.
- `gDrawFX` 5089-5094: `lighter` blending; alpha `min(1, life/(max*.45))`; kind 4 expanding ring (radius `size*(1-life/max)`, width `1+2*life/max`); kind 0 diamond; kinds 1-3 streaks (length `size + life*3`).
- `gBurst(x,y,color,power,send)` (4741): `count = round((fx?24:8) * power * dv('gnt.particles',1))` particles: random angle, speed `rnd(30,180)*sqrt(power)`, life `rnd(.3,.85)` (max .85), spin `rnd(-8,8)`, size `rnd(1.5,4.5)`, kind `i%4`; plus one ring (kind 4, life .5, size `36*power`). Oldest trimmed beyond `dv('gnt.particleCap',650)`. Update: drag `exp(-3dt)`, rings don't move.

HUD pieces outside the range: vitality bar under the hero (28 wide, cyan, 7252-7258); boss bar with 1/3 and 2/3 ticks (7266).

Effects off (`fx=false`): bursts use 8 instead of 24 particles per power unit; gate, teleport, seal-ward and hazard runes stop rotating; torches don't flicker (glow fixed at .65); pickups don't bob; no screen shake (vitality hit, King death, render shake). Not gated (still animate with fx off): generator rune, King rune, spawn rune, axe spin, trap warning pulse, invulnerability flicker.

## 10. Tuning

Dev Mode tab `gauntlet` (label `Gauntlet`, 6299). `devField(group, key, label, default, min, max, step, unit, when, help)`; checkboxes are 0-1. Call-site defaults match the schema.

Group `gntStart` "Dungeon tests" (6500): note `Start at the entrance, or go directly to the Hollow King. A hero replaces the blaster only inside this room.`

| key | default | range / options | label | when |
|---|---|---|---|---|
| gnt.hero | warrior | warrior/valkyrie/wizard/elf (hero names) | Dungeon hero | Next room / apply hero |
| gnt.startStage | dungeon | dungeon: Full dungeon, boss: Hollow King fight | Dungeon start point | Restart room |
| gnt.startPotions | 1 | 0-8 step 1 potions | Starting potions | Next room / loadout |
| gnt.holdKing | false | check | Do not let the Hollow King die | Live |

Group `gntSources` "Monster generators" (6505): note `These control generator output, not a timed wave. Individual health and speed are in Enemies.`

| key | default | range | label | when |
|---|---|---|---|---|
| gnt.generators | true | check | Generators can spawn monsters | Live |
| gnt.genInterval | 3.2 | .2-30 step .1 s | Time between spawn groups | Next group |
| gnt.genBurst | 2 | 1-10 step 1 monsters | Monsters per spawn group | Next group |
| gnt.cap | 65 | 8-120 step 1 enemies | Maximum dungeon enemies | Next spawn |
| gnt.mix | original | original: Use each generator type, or gGrunt/gGhost/gDemon/gLobber/gSorcerer (G_NAMES) | Generator monster mix | Next spawn |
| gnt.supply | 14 | 1-120 step .5 s | Time between weapon supplies | Next supply |
| gnt.skipClassChoice | false | check (added 6557) | Skip class choice in Dev tests | Next room |

Group `gntHealth` "Vitality, food and potions" (advanced, 6512): note `A hit removes vitality in this room. Zero vitality costs one normal life. Invulnerability still blocks damage. Food does not disappear at full vitality.`

| key | default | range | label | when / help |
|---|---|---|---|---|
| gnt.vitalityScale | 1 | .25-5 step .1 × | Hero vitality multiplier | Next room / apply hero |
| gnt.damageTaken | 1 | 0-5 step .1 × | Damage taken multiplier | Next hit |
| gnt.hitGrace | .65 | .1-4 step .05 s | Protection after a vitality hit | Next hit |
| gnt.drain | .35 | 0-5 step .05 HP/s | Vitality drain per second | Live; `Drain alone cannot kill. It stops during protection and after combat.` |
| gnt.foodHeal | 40 | 1-500 step 1 HP | Vitality per food pickup | Next pickup |
| gnt.breakableFood | true | check | Player shots can destroy food | Live |
| gnt.foodDrop | .045 | 0-1 step .005 | Food drop chance | Next kill |
| gnt.potionDrop | .025 | 0-1 step .005 | Potion drop chance | Next kill |
| gnt.potionCap | 3 | 1-8 step 1 potions | Potion capacity | Next pickup |
| gnt.potionDamage | 22 | 1-250 step 1 HP | Potion damage | Next use; `Death is removed by a potion regardless of this value.` |
| gnt.potionRadius | 300 | 50-1000 step 10 units | Potion range | Next use |
| gnt.chestValue | 2500 | 0-50000 step 100 cash | Cash per treasure chest | Next chest |

Group `gntThreats` "Traps, Death and the King" (advanced, 6525): note `Existing attacks remain when a control is disabled. Use Clear hostile attacks to remove them.`

| key | default | range | label | when |
|---|---|---|---|---|
| gnt.traps | true | check | Enable spike traps | Live |
| gnt.trapCycle | 5.6 | 2-20 step .1 s | Spike trap cycle | Live |
| gnt.teleports | true | check | Enable floor teleport pads | Live |
| gnt.reaper | true | check | Death can enter the dungeon | Live |
| gnt.reaperGap | 36 | 5-120 step 1 s | Time between Death checks | Next arrival |
| gnt.lobWarning | 1.3 | .4-4 step .1 s | Lobbed attack warning time | New attack |
| gnt.lobRadius | 33 | 10-90 step 1 units | Lobbed attack radius | New attack |
| gnt.teleportGap | 8 | 1-30 step .5 s | Sorcerer teleport interval | Next teleport |
| gnt.kingAttack | 1.9 | .5-12 step .1 s | King attack interval | Next attack |
| gnt.kingAdds | true | check | King can summon monsters | Live |
| gnt.kingCharge | true | check | King can charge in phase 3 | Live |
| gnt.kingSummonGap | 7 | 2-30 step .5 s (added 6556) | King reinforcement interval | Next summon |

Groups `gntHero-<id>` "<NAME> / <WEAPON>" (advanced, 6537-6542), note `These are permanent dungeon weapons. Special gun pickups keep their original rules.`: `gnt.<id>.interval` (hero rate, .04-2 step .01 s, `Time between shots`, Next shot), `gnt.<id>.damage` (hero damage, .1-30 step .1 HP, `Damage per shot`, Next shot), `gnt.<id>.shotSpeed` (hero speed, 100-1500 step 10 units/s, `Shot speed`, Next shot).

Group `gntVisuals` "Dungeon effects" (advanced, 6543): note `Particle limits do not change combat. Screen Shake + Flash also lowers dungeon burst counts.` `gnt.particles` 1 (0-3 step .1 ×, Dungeon particle count multiplier, Next burst); `gnt.particleCap` 650 (50-1500 step 25 particles, Dungeon particle limit, Next burst).

Shared keys this area reads: `player.god` false, `player.infiniteAbility` false (potions not consumed), `player.damage` 1, `player.fireRate` 1, `player.speed` 205, `spawn.stop` false, `spawn.rate` 1 (generator timers), `spawn.supplies` true, `enemy.fire` true, `enemy.frequency` 1, `enemy.<type>.frequency` 1 (demon, lobber, sorcerer, King), `enemy.bulletSpeed` 1, `enemy.<type>.bulletSpeed` 1, `weapon.laser.pierce` true (valkyrie), `pickup.invulnerabilityDrop` .015, `test.healthScale` 1, `sim.freezeAI` false (skips monster AI). The Enemies tab also has per-type `enemy.<type>.hp/speed/radius/value` for every `G_SPECS` type (6401-6406) and `enemy.hp`, `enemy.speed` multipliers, applied by `devEnemyTune` (6590).

## 11. Interactions

Calls out: `spawnEnemy`, `spawnPickup`, `damageEnemy`, `hitPlayer`, `emitBullet`, `splash`/`rocketBlast`, `announce`, `floatText`, `spark`, `addScore`, `prizePayout`, `money`, `updateHUD`, `recordBump`, `roomRecord`, `checkSecret`, `clearWave`, `randomGun`, `bonusValue`, `timedProtection`, `clampPlayerToRoom`, `nearby` (enemy grid), `dist`, `clamp`, `rnd`, `geoRandom`, `audio.play/stopVoice`, `dv`, co-op helpers (`coopEvent`, `coopAction`, `coopWith`, `coopLiving`, `coopLife`, `coopLocal`, `coopSend`, `coopSave`, `coopBroadcast`, `coopSnapshot`), Dev helpers (`devSessionAllowed`, `devBuiltIn`, `devStart`, `devStatus`, `devReadouts`), `menuThemeGuide`, `arcadeInputBlocked`, `clearInputs`, `setOverlay`, and drawing helpers (`rect line ring ellipse pxText upright screenVector cameraDepth drawTacticalRoll drawPlayerVehicle coopDrawPlayer drawTimedProtection drawUnit drawPickup drawSponsorGift drawCircuitWorld drawExpansionEffects drawEffects drawPerkEffects drawExtendedFloor hasOpenDoor`).

Called by (outside the range):
| caller | line | calls |
|---|---|---|
| `makeFloor` | 323 | `gPaintFloor` |
| `enterCircuitRoom` | 2608, 2615 | `gInit(true)`, `gStart` |
| `updateCircuit` | 2688 | `gStep` |
| `spawnEnemy` | 1067 | `gInitEnemy` |
| `damageEnemy` | 1252-1253, 1271 | `gDamageFilter`, holdKing and phase caps, `gDeath` |
| `hitPlayer` | 1331 | `gAbsorbHit` |
| `collect` | 1223 | `gCollect` |
| `fireSinglePlayer` | 1344 | `gFire` |
| minigun / flame | 1370-1398 | food targets, `gBreakFood`, `gVisible` |
| `rayWallDistance` | 2801 | `gRay` |
| flame particles | 2852 | `gVisible` |
| `updatePlayer` / `stepPlayerMovement` | 2860, 2879, 2882 | respawn spots, `gSafe`, hero speed, `gMove` |
| `updateEnemies` | 2910, 2948 | `gEnemyUpdate`, `gMove` for shared enemy types |
| `updateBullets` | 2962-2963 | `gBulletWall`, `gFoodHit`, `gMagicImpact` |
| `updateItems` (+co-op) | 3071-3072, 4568-4571 | `gVisible` |
| `updateEffects` | 3076 | `gUpdateFX` |
| `render` / `drawSurround` | 3473, 3488 | background, `gDrawWorld` |
| `updateHUD` | 3511 | `gHUD` (toggles `body.gauntlet-room`) |
| `continueGame` | 1333 | vitality refill, `gSafe`, keep generators/King |
| weapon expiry / label | 454, 476 | hero weapon name |
| co-op action / event | 3872, 4141 | `gPotion`, `gBurst` |
| Dev loadout, actions, stats | 6614, 6706-6733, 6818-6836, 6865, 6902 | |
| arcade HUD/objective/prompt/boss/markers | 7151-7215, 7225-7289, 1568 | |
| gift layout | 7305 | `gSafe` |
| touch auto-aim | 8887 | `gVisible`, skip Death if potions > 0 |
| gamepad | 8824, 8931 | potion latch, `gPotion` |
| practice | 8327 | `gPractice` |
| setup | 8847 | `gSetup` |

Runtime wrappers that change this area:
- `announce` (7130-7133): duration capped at 2.2 s and the `sub` argument dropped for every Gauntlet banner.
- `gStart` (7643-7644): appends `gChoiceBegin`.
- `update` (7647-7657): freezes the whole step during the class choice. Also the arcade `update` wrapper (7136-7154): per-player `gChoiceLeft` auto-hero for players still `!gChosen`.
- `devStart` (7645-7646): re-shows the class overlay; `menuSetup` wraps it again (8814) to clear `menuUI.practice` when started from the Dev menu.
- `coopMessage` (7658-7664), `coopReceiveState` (7665-7670): class-choice networking.
- `updateHUD` (7175-7208: POTION action label and count; 7671-7672: `gChoiceUI` and `syncBossHint`; 9352: room editor).
- Co-op `update`, `updatePlayer`, `updateEnemies`, `updateItems` (4547-4575): switch `p` to each or the nearest player.
- `menuBuildThemes` (8513-8533) replaces the `#gntGuide` contents built by `gSetup`; `menuBuildPause` (8552) drops the `GAUNTLET / FIELD GUIDE` pause button; `menuBuildClasses` (8654-8660) restyles the class card; `ROOMS.gauntlet.challenge` is overwritten at 7703.

Globals read or written: `room`, `state` (`gauntlet`, `gClassChoice`, `mode`, `phase`, `phaseT`, `caption`, `captionT`, `banner`, `shake`, `prizes`, `shots`, `lives`, `encounter`, `giftChosen`, `chain`, `chainT`, `mult`), `p`, `enemies`, `bullets`, `enemyBullets`, `hazards`, `pickups`, `explosions`, `sponsorGifts`, `shotLines`, `fx`, `clock`, `dev`, `coop`, `circuit`, `floorCanvas`, `ctx`, `mouse`, `touch`, `view`, `doors`, `BOUNDS`.

## 12. Bugs, oddities and improvements

Proven from the code:
1. **Wrong boss objective.** `arcadeObjective` (7215) tests `stage==='boss'`, but stages are `seals`/`king`/`clear`, so during the King fight the objective reads `SEALS 4/4 / KEYS 0`. Fix: `king` -> `THE HOLLOW KING / PHASE n/3`; also show `KEYS n/2 → GOLD GATE` once keys matter.
2. **Death chains.** `reaperT` only resets when Death spawns (4930). If the 36 s timer runs out while a Death is alive, killing it spawns the next Death (with banner and potion) on the next step. Fix: restart the timer when Death dies, or count only while none is alive.
3. **Subtitles never shown.** The `announce` wrapper drops `sub` and shortens every banner to 2.2 s, so all eight Gauntlet sub-lines are lost (section 5). Decide: show them (the phase hints `DODGE THE RUNE MARKS` / `DODGE THE CHARGE` are useful) or delete them.
4. **Room-clear banner overwritten.** On the King's death `clearWave()` announces `ROOM CLEAR / $7,500`, then `gDeath` replaces banner and caption in the same step, and `clear` plays twice. Sequence them.
5. **Dead guide and buttons.** `gSetup`'s guide (hero cards, rules, homage line), its `TRY THE GAUNTLET` button styling and the `GAUNTLET / FIELD GUIDE` pause button are replaced or removed at startup (8513, 8552). `gPractice(hero)`'s argument is only used by the dead hero cards. Keep one guide; consider restoring the hero cards (with stats) in it.
6. **Dead hero-rune picker.** Every reachable entry sets `gChosen=true` (class modal, `devLoadout`, `gPractice`), so the floor runes and the 10 s per-player fallback (4919, 5099-5101, 7151-7154) never act. Drop them, or keep the fallback only for a late-joining co-op player.
7. **Unreachable co-op paths** (3.21): keep the per-player shapes, but test only solo until co-op is enabled. `gChargeT` is missing from the network fields; Death corner, supplies and `gSkipToBoss` use the host only.
8. **Auto-aim wastes shots on Death.** Touch auto-aim skips Death only when the player has potions (8887); with none it locks onto an immune target. Always skip Death.
9. **Rockets vanish on food** without exploding (`gFoodHit` kills the bullet before the rocket splash). Explode them (and break the food).
10. **Ghost score for blocked touches.** A ghost always self-destructs on contact and pays its kill score, even when invulnerability or a shield blocked the hit (4880).
11. **Trap double hit.** Active window .8 s > hit grace .65 s: two hits per activation. Hit each player at most once per activation.
12. **Teleport ping-pong.** Standing on a pad teleports back every 2.4 s. Require leaving the pad before it can fire again.
13. **Walkable wall art.** The outer stone band (x 12-56 and 904-948, y 22-64 and 494-538) is drawn as wall but has no collision; players and monsters walk on it, and `gSafe` can place things there. Make it solid except the door openings (doors need the bounds edge).
14. **Fresh spawns survive potions.** `damageEnemy` ignores targets with `spawn>.34`, so a potion used within 0.46 s of a spawn (including Death's) does nothing to them.
15. **Generator spawn suppression.** A spawn position within 58 of a player is skipped, not retried, so hugging a generator lowers its output. Retry another angle, or keep it as a deliberate tactic and say so in the guide.
16. **Write-only state:** `kills`, `teleports`, `rev`, `trapT` (never read). Hazard `decal`s are added but never drawn in this room.
17. **Hard-coded hero text.** Descriptions state vitality numbers that ignore `gnt.vitalityScale`. Generate them from data.
18. **Class choice keyboard.** Arrow keys are swallowed (only digits, Tab, Enter/Space work), unlike the gamepad. The gamepad column count is cached and goes stale if the layout switches between 2 and 4 columns mid-choice.
19. **Shake overwrite.** `gAbsorbHit` sets `state.shake=3`, which can cut short a larger shake. Use `max`.
20. **Shared tip cooldown.** The gate tip and the Death tip share `tipT`, so one can suppress the other. `FIND A POTION` has no cooldown.
21. **Chests lost in boss start.** `gSkipToBoss` removes chests, so a boss-stage test can never meet the secret. Fine for Dev, but label it.
22. **Legacy nondeterminism:** `Math.random` for drops, spawn angles, jitter, sorcerer teleports and particles; flow-field cache on a 0.25 s timer; `Map`/`Set` in state (`hitIds`, `fields`). The rebuild needs named room streams (for example `gauntlet.ai`, `gauntlet.drops`) plus a presentation stream for `gBurst`, step-based cache refresh (or recompute on wall change and target-cell change), array `hitIds`, and `exact-math` for trig and hypot.

Improvement opportunities (keep every feature and the game-show spirit):
- One entry flow: class choice (with hero stat bars: vitality, speed, fire rate, special), then the briefing. Consider merging the two pauses into one screen.
- A HUD line for vitality as a number and potions on desktop (today only the touch action button shows `POTION n`).
- Announcer beats using existing clips (for example `good-luck` when the class locks in, `woo` when the gold gate opens, `yeah` on the King's defeat), scheduled through the shared voice system.
- Telegraph Death's arrival (a brief rune at the spawn corner) and show its timer in Dev readouts.
- Show the King's phase in the objective and keep the phase-hint sub-lines.
- Balance note: solo King kill time is roughly 850 / hero DPS (74-103 s without bonuses) against a 150 s secret limit; playtest before changing.
- Consider letting the potion respect walls, or say in the guide that it passes through them (lobbers also fire over walls by design).
- Put `trapCycle`, trap offsets and the 1.75 s stagger into data so the rebuild can test them; add scenario tests: gate needs 2 keys, King waits for 4 seals, phase caps, Death immunity, food breakage, secret judging.

## Verifier additions

Checked independently against `legacy/js/game.js` 4621-5162, 7470-7705 and the touch points listed in section 11. About 40 numbers and claims were spot-checked and matched: `G_SPECS`, `G_HEROES`, `G_WALLS`/`G_GATES`/`G_SOURCES`/`G_TORCHES`/`G_TELEPORTS`/`G_TRAPS`, `gSafe` rings, the flow grid (60x34, origin (0,10), radius 28/13), trap windows, potion radius and damage, drop chances, gate trigger (480,323) r 42, reaper 28/36 and corner rule, supply 11/14, generator `shootT` 1.8+.45i, the `gStart` placements, King volley and ring counts and speeds, charge 385 / .65 / .95, add counts and types, the class-choice token and timer text, the `announce` wrapper, damage amounts, respawn spots, the dev field ranges, the dev buttons, the room clear bonus of 7500, and magnet 55. Corrections were made in place: flank gates and King pathing (3.1, 3.4, 3.12), the floor extent (3.1, 9), the King attack timer summary, the devEnemyTune jitter (3.13, 4), the devBuiltIn wording, and 8815 -> 8814. The additions follow.

### V1. Dev Mode rewrites enemy stats on spawn
Every reachable entry (practice, Dev tests, the tour) is a Dev test, and `dv()` returns Dev values whenever `dev.active && !coop.running`. `spawnEnemy` ends with `devEnemyTune(e)` (1075, 6590). It records `devBase` from the spawned values after `gInitEnemy`, then sets `baseHp = dv('enemy.<type>.hp') * dv('enemy.hp')`, `hpScale = test.healthScale`, `maxHp = baseHp*hpScale` (hp keeps its fraction), `speed = dv('enemy.<type>.speed') * dv('enemy.speed')`, `r = dv('enemy.<type>.radius')`, `value = dv('enemy.<type>.value')`. Because `devBuiltIn` fills every schema key, the `rnd(-6,6)` speed jitter is replaced by the exact table speed (grunt 61, King 55, and so on). The rebuild must decide whether speeds get jitter; today's players never see it.

### V2. Practice and Dev start sequence (exact order)
`gPractice()` (always warrior from the menu) -> `devBuiltIn('gauntlet')` -> `devStart('gauntlet')`, which runs through the wrappers 8814 (clears `menuUI.practice` only from Dev mode) -> 7646 -> 7325 -> base 6632: `resetRun`, mode `play`, `devEnterRoom` -> `enterCircuitRoom` -> wrapped `gStart` (sets mode `classChoice` in `gChoiceBegin`) -> `arcadeShowRules` (briefing queued, banner cleared) -> `test.skipIntro` clears the banner -> `devLoadout` (5 lives from the preset `test.lives`, `invuln=0`, `gSetHero(p, gnt.hero, true)` which sets `gChosen=true` again, potions `min(startPotions, potionCap)`) -> `setOverlay(null)`. Then 7325 skips `enterImmersive()` because the mode is `classChoice`, not `play` (immersive starts only on the next canvas tap, 7330). 7646 re-shows the class overlay. Last, `gPractice` sets `gChosen=true`, refills the hero and hides `#gntGuide`. The default hero in the choice is `p.gHero`, which is `dev.values['gnt.hero']` (warrior from practice; whatever the Dev tab says for Dev tests).

### V3. Wipes are effectively unavailable in the Gauntlet
Stored wipes need starting perk A (`wipeCapacity`, 1138), and `startingPerksEnabled()` is false in themed rooms (376), so `state.nukes` is 0 (the Dev loadout also gives 0). Dungeon kills return from `damageEnemy` into `gDeath` (1271) before the shared drop table (1280-1286), so no `nuke` or `shield` pickup ever drops. A wipe is possible only from a Dev-spawned `nuke` pickup, which fires at once (`useNuke(true)` with capacity 0 -> `detonateWipe`). The Death banner (`Use a potion or a screen wipe.`), the guide (`Use a potion or a wipe against Death.`) and the King-death rules therefore point at something the player cannot get. For reference, `detonateWipe` (1139): sets `spawn=0` on every enemy first (so, unlike potions, it hits fresh spawns), deals 30 (`ability.wipeDamage`) with kind `nuke` and noDrop to monsters, generators and Death, and 95 (`ability.wipeBossDamage`) to the King (the King's pause filter and phase cap still apply). It clears enemy shots and hazards, grants `invuln >= 1.1`, and counts `roomRecord().wipes++`. Generators killed by a wipe still drop their key, potion and gold, because the generator branch of `gDeath` ignores `noDrop`.

### V4. More proven oddities (continue the numbering in section 12)
23. **Flank gates do nothing** (3.1): the pillars leave a 16-unit corridor, so opening `flanks` at the King stage has no effect on players or walking monsters. Fix: move the pillars or widen the corridor to at least 2 x 13 + margin (King: at least 56), or drop the flank gates.
24. **Fresh adds survive the King's death.** `gDeath` finishes the other enemies through `damageEnemy`, which returns early for `spawn>.34` (1252). Adds summoned in the 0.46 s before the killing blow survive and roam the cleared room. They are harmless, because `hitPlayer`/`gAbsorbHit` ignore phase `intermission` and `updateEnemies` keeps running in intermission/exit (3109), and they still pay score when shot. Fix: remove them directly.
25. **Gold-gate banner lost.** If all four seals are already broken when the keys are delivered (the usual order), `gAwaken` runs in the same `gStep` and replaces the gate banner and caption (`Destroy all four generators...`). That caption only shows when seals remain, which is possible because the keys come from seals 2 and 4 alone.
26. **Room-clear prizes can be stuck in walls.** `clearWave` (1095) places its four `tv`/`cash`/`gold` pickups with plain `spawnPickup` (clamped to x 100-861, y 103-454, no `gSafe`) around the player. A pickup whose centre lands inside a wall is never visible (`gRay` from inside a wall returns 0), so it can be neither pulled nor collected, and it expires after 45 s.
27. **Fourth-chest `checkSecret()` is a no-op.** The secret is judged once, by `finishRoom` -> `checkSecret` inside `clearWave`, after `gDeath` has written `gChests`/`gSummary`. Before clear the call returns (`!r.cleared`); after clear `secretChecked` is already set. Chests opened after the King falls never count, so the clue's "with all 4 chests" means before the kill. Say so in the guide.
28. **Uncollectable pickups follow the player.** The magnet (3071) pulls potions at capacity and food at full vitality even though `gCollect` leaves them on the floor, so they trail the player. With drain on, full vitality lasts at most one step outside protection, so this is mostly visible with potions at cap.
29. **Death timer overdue** (3.11): see the note there. Combined with bug 2, Death arrivals can come back-to-back.
30. **Practice wipes Dev settings** (3.20): `devBuiltIn` persists defaults over the user's saved Dev values.
31. **Hidden door side effect.** `gSpawn` calls `spawnEnemy(type, 2)`, which sets the south door's `timer=.8` and `warn=.35` on every spawn (1069). Doors aren't drawn in this room (`gDrawArch` ignores `warn`), but the values travel in co-op door sync. Harmless; don't copy it.
32. **Muzzle gap.** `gFire` stores `px,py` = player centre, but `updateBullets` overwrites `px,py` with the current position before the first move (2961), so the first 17 units (player to muzzle) are never tested against food. (Walls are covered by the `gRay(...,17,3)` start clamp.) Food lying under or beside the player, off the muzzle line (for example 10 units to the side), is not broken, although a segment starting at the centre would hit it. This rarely matters, because such food is collected unless vitality is full.

### V5. Missing data and text
- `ROOMS.gauntlet` (2435), full row: `tier 3`, `theme/kind 'gauntlet'`, `count 4`, `ports [[0,'last'],[1,'geometry']]` (map links only; the live exits come from `portalList`), `secret 'relicvault'`, `gun 'spread'`, `color '#d3c58c'`, `pos [135,334]` (map position), `pattern [0,1,2,3]`. `THEMED_ROOMS` (375) includes `gauntlet`, which disables starting perks here and in the Relic Vault. The shared `combat` phase handler skips encounters and shared supplies for the Gauntlet (3120).
- Exit doors (`portalList` 2572): the north door (side 0) is labelled `END ROOM TEST` (the Gauntlet is off `CIRCUIT_ROUTE`); during a Dev tour only `NEXT TEST: <SHORT>` / `FINISH MAP TOUR` is offered, with no secret door. The secret door is west (side 3), labelled `RELIC VAULT`, and shows only while the secret is unlocked and not yet visited. Returning from the Vault re-enters the Gauntlet as `returning` (3.17).
- Guide footer (8526, 8344): `Solo practice. Scores and records are not saved.` (from the title or featured menus, with `START PRACTICE →` shown), `Room guide. Return to your current run when ready.` (from pause), `Room guide. Open a practice run from the main menu.` (from help; the start button is hidden). The guide opens only from modes `title`, `featured`, `pause` and `help`.
- Dev tab box heading: `Dungeon controls` (6902). Preset load status: `Gauntlet dungeon preset loaded. Restart a test to apply all values.` (6789, 6797).
- Pickup label colours (5075): `POTION` #c8b5ee, `FOOD` #bdd1a4, `KEY`/`TREASURE` #e4c88a; label at y+21, size .8. Bob `sin(clock*3 + item.bob)*2` with fx.
- Announcement durations as coded, then capped at 2.2 s by the wrapper: room start 3.4, King wakes 3, gold gate 2, phase change 2.3, Death 2.5, King dies 3.2, class choice ends 1.8. Every caption lasts `max(duration+2, 5)` = 5 s (1033).
- `gDrawShots` also draws the hitscan `shotLines` (5087; alpha `min(1, t/max)`, width 2). An expired hero shot (2 s) sparks `C.gold` (3, 80), not the hero colour.
- `continueGame` (1333) in full for this room: player to (480,408) then `gSafe`, `invuln 4`, `shield 6` s, spread gun, 6 s timed protection, vitality refilled, enemies within 160 removed except generators and the King, enemy shots and hazards cleared, banner `BACK ON AIR!`.
- The gold star at (480,136) is the shared `invulnerability` pickup: 6 s timed protection (`pickup.invulnerabilitySeconds`), which blocks vitality hits, drain and traps.
- Class-choice gamepad: `gChoicePad` writes `padPrevious` (confirm/start/back/map) every frame, and `pollPadMenu` (8928) returns early while it is active, so Start/Back/Map do nothing during the choice. Horizontal input wins over vertical; the focus index wraps across enabled buttons only.
- Shared keys also involved: `ability.wipeDamage` 30, `ability.wipeBossDamage` 95, `pickup.invulnerabilitySeconds` 6, `player.respawnInvuln` 3.8, `player.magnet` 1, `test.lives` (3 by schema; 5 in the Gauntlet preset), `test.skipIntro` true, `enemy.hp`/`enemy.speed` 1.
