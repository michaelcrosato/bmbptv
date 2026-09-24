# core-player: reference spec (legacy lines 1135-1499)

## 1. Purpose

The shared combat core for the contestant: perk actions (wipe, throw-and-swap, pull, tactical roll), the three protection timers, pickups (placement, collection, drops), damage to enemies and to The House (with its phase breaks), boardable damaged vehicles, the player being hit, game over and continues, every weapon's firing pattern, and adaptive wave pacing for ordinary rooms, their secret rooms and Wars of Geometry, plus the start of The House fight and its infantry reinforcements.
Everything here runs in classic (non-themed) rooms; themed rooms reach in through hooks (filters, overrides) listed in section 11.
Exception: Wars of Geometry is in `THEMED_ROOMS` (so starting perks are off there), yet it runs the classic combat case: wave pacing (3.13), automatic weapon supplies (3.7) and the shared invulnerability-drop roll in `damageEnemy` (its other drops come from `geoEnemyDeath`, not the classic table).

All file references are to `legacy/js/game.js` unless another file is named. Line numbers are exact for the current tree.

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| `startBoss` (House fight setup, boss object, entry drops) | 1135-1137 | boss object literal spans 3 lines |
| `wipeCapacity` | 1138 | |
| `detonateWipe` (screen wipe) | 1139 | |
| `useNuke` (wipe from key or pickup) | 1140 | |
| `throwEquippedWeapon` (perk B) | 1141 | |
| `activateLongPull` (perk C) | 1142 | |
| `canUsePerkAction` | 1143-1150 | phase whitelist for perk H at 1146 |
| `usePerkAction` (dispatcher) | 1151 | |
| `activateTacticalRoll` (perk H) | 1152-1158 | |
| `drawTacticalRoll` | 1159-1168 | colours at 1161 |
| protection comments + `timedProtection` | 1170-1172 | |
| `grantInvulnerability` | 1173-1178 | |
| `updateTimedProtection` | 1179-1188 | |
| `drawProtectionStar` | 1189-1192 | |
| `drawTimedProtection` | 1193-1212 | |
| `drawInvulnerabilityPickup` | 1213-1217 | |
| `spawnPickup` (incl. Halo weapon-rack mapping) | 1219 | |
| `supply` (weapon supply placement) | 1220 | |
| `collect` (pickup effects) | 1221-1248 | weapon and prize branches 1229-1234, per-type switch 1235-1243 |
| `damageEnemy` | 1249-1289 | vehicle claim roll 1256-1268; invulnerability drop 1270; themed death routing 1271; vehicle/mine/infantry death 1272-1279; drop table 1280-1288 |
| `enterHousePhase` | 1290-1306 | |
| `damageBoss` | 1307-1322 | |
| `hurtPlayer` | 1323 | |
| `hitPlayer` | 1324-1331 | |
| `endRun` (end screen) | 1332 | all end-screen strings on this line |
| `continueGame` | 1333 | |
| `firePlayer` (perk E triple fire) | 1334-1340 | |
| `weaponBaseDamage`, `weaponLevelDamageScale` | 1341-1342 | |
| `fireSinglePlayer` | 1343-1421 | preamble 1343-1349; minigun hitscan 1350-1382; flame cone 1383-1406; projectiles 1407-1416; tail 1418-1420 |
| `ENCOUNTERS` table | 1423-1439 | 1422 is a comment |
| `BOSS_REINFORCEMENT_SECONDS` | 1440 | used at 3060 |
| `startEncounter` | 1441-1447 | |
| `incomingSeconds`, `hostileCount` | 1448-1449 | |
| `encounterDoor` | 1450-1459 | |
| `updateEncounter` | 1460-1499 | |

Related code outside the range that an implementer must read with this area:

| What | Lines |
|---|---|
| Constants: `INVULNERABILITY_SECONDS=6`, `VEHICLE_ENTRY_PROTECTION_SECONDS=1.5`, `EXTRA_LIFE_SCORE`, colours `C` | 16-21 |
| `PRIZES` table, `pickPrize` | 283-291 |
| `WEAPONS` table | 342 |
| Perk constants (`PERK_PULL_*`, `TACTICAL_ROLL_*`), `STARTING_PERKS` | 345-355 |
| `HOUSE_PHASES`, `HOUSE_PHASE_BREAK`, `houseTempo`, `houseTell` | 365-373 |
| `THEMED_ROOMS`, `startingPerksEnabled`, `selectedPerk`, `currentPerk`, `bonusValue`, `specializationScale`, `extraSpreadPellets`, `pickupRange`, `prizePayout`, `weaponDurationValue` | 375-395 |
| `themePerkTransition` (perk state on entering/leaving themed rooms) | 401-416 |
| Weapon inventory: `weaponTime`, `specialistLevel`, `syncTripleLoadout`, `resetWeaponInventory`, `pickupSpecialWeapon`, `tickSpecialWeapons` | 417-452 |
| `playerMuzzle` (= player position) | 478 |
| `announce`, `addScore`, `floatText`, `floatDamage`, `spark`, `explode`, `decal`, `spawnEnemy` | 1033-1076 |
| `startWave`, `clearWave` (callers of `startEncounter`; room-clear drops) | 1077-1097 |
| `VEHICLE_TYPES`, `VEHICLE_STATS`, `GUN_DROPS`, `randomGun`, `BOOSTS` | 932-949 |
| `HOST_LINES`, `HOST_POOLS` | 959-966 |
| Room data (`ROOMS` pattern/count/vehicles), `ORDINARY_SPAWN_MIXES`, `ROOM_BLUEPRINTS`, `roomSpawnPlan`, `roomSpawnProfile`, `roomMixEnemy`, `roomScheduleStep`, `roomDef`, `roomRecord`, `chooseRoomEnemy` | 2420-2546 |
| `pickHost`, `hostLine`, `creditEnemy` | 2765-2789 |
| `rayCircle`, `rayWallDistance` | 2790-2802 |
| `boardVehicle`, `leaveVehicle` | 2803-2819 |
| `updateExpansion` (flames, shot lines, vehicle life timer) | 2848-2856 |
| `updatePlayer` (timers, respawn, firing gate), `stepPlayerMovement` (roll motion at 2881) | 2860-2887 |
| `updateEnemies` claimable-vehicle tick and burn ticks | 2893-2909 |
| `splash`, `rocketBlast`, `updateBullets` (projectile hits) | 2957-2962 |
| `updateBoss` reinforcement block | 2989-2996, 3060-3064 |
| `updateItems` (magnet and touch collection) | 3067-3075 |
| `updatePerkTimers` | 3077-3087 |
| `update` phase switch (combat 3119-3128, bossIntro to boss 3143-3144, boss supplies 3145-3147, bossDeath 3148-3157, jackpot 3158-3160) | 3089-3162 |
| Drawing: `drawUnit` player blink/shield 3165, player vehicle 3265, claimable vehicle 3199-3203, `drawExpansionEffects` 3298-3306, `drawPickup` 3410, `drawShots` (tossed weapon) 3454, `drawPerkEffects` 3456-3469, `drawEffects` (shock ring) 3470 | see cell |
| Coop wrappers (`coopBase` and replacements) | 3536-3538, 4579-4605 |
| Dev wrappers | 6986-6998 |
| End overlay markup | `legacy/index.html` 124-126 |

## 3. Mechanics

Conventions: world is 960 x 560; `BOUNDS={l:12,r:948,t:22,b:538}`; the fixed step is 1/60 s; angles in radians with y down; `p` is the current player (in co-op the host swaps `p` and the per-player `state` fields, see 11.4). "dv(key, d)" means the tuning value (section 10), `d` when Dev Mode is off.

### 3.1 Step order (where this area runs inside `update`, 3089-3162)

1. Mode must be `play` or `title`. Entrance animation or rule card active: nothing below runs (combat, timers and cooldowns freeze).
2. `state.arcadeInputLock` decays; `state.freeze>0` (hit-stop): decrement and return.
3. `state.t`, `state.phaseT` += dt.
4. `updatePerkTimers(dt)` per connected player (3077): does nothing in themed rooms. Else: `rollCD`, `rollT` decay; when `rollCD` crosses to 0 (perk H, alive): float "ROLL READY" gold, a11y "Tactical roll ready."; `nukeCD` decays; `pullCD`, `pullT`, `pullReadyT` decay; when `pullCD` crosses to 0 (perk C): `pullReadyT=2.2`, float "PULL READY" cyan 1.15, caption "Pull is ready." 2.5 s, sound `power` (local player only).
5. Chain timer decay.
6. `state.deathWait>0`: if lives>0 it becomes 0 (a late extra life saved the run); else decays; at 0 with lives<=0: `endRun(false)`.
7. `updatePlayer` (not in `transition`): `updateTimedProtection`, `fireT`, `invuln`, `shield` decay by dt, `tickSpecialWeapons`, death/respawn, input, roll-or-walk movement, fire if firing and phase in {combat, boss, intro, bossIntro}.
8. In {combat, boss, intro, bossIntro, intermission, exit, secretExit, victoryExit}: `updateEnemies` (claim timers, burn ticks), `updateBoss` (reinforcements), `updateBullets` (projectile damage). In `jackpot` only bullets.
9. `updateItems` unless phase in {transition, intro, bonusEnd}.
10. Effects, `updateExpansion` (vehicle life), circuit, then the phase switch: `combat` runs `updateEncounter`, weapon supplies and the clear check; `bossIntro` becomes `boss` after 3.8 s; `boss` runs House supplies; `bossDeath` runs the jackpot sequence.

### 3.2 The House: start (`startBoss`, 1135-1137)

Called by `enterCircuitRoom` when the room kind is `boss` (2617), after the room reset (enemies, bullets, pickups, boss cleared; doors closed; player placed at the entry door). The House has no rule card. Order:
1. `makeFloor('boss')`, `paintRoomFloor()`.
2. Clear enemies, bullets, enemyBullets, pickups, particles, decals, hazards.
3. `state.phase='bossIntro'`, `phaseT=0`, `supplyT=9`.
4. `placeAtEntry(circuit.entry)` (sets `circuit.doorLock=1`, `p.invuln>=2.5`, moves a carried vehicle too).
5. `p.invuln=5`; `p.shield=max(p.shield,5)`; `p.deadT=0`.
6. `resetWeaponInventory('spread')`: equipped spread at full duration; stored weapon and extra slots are discarded (perk E gets one spread slot).
7. `state.nukes = perk A ? min(nukes, wipeCapacity()) : 0` (no refill).
8. `boss = {baseHp:850, hpScale:coopHealthScale(), x:480, y:71, hp:850*scale, maxHp:850*scale, r:56, t:0, combatT:0, hit:0, shotT:1.8, ringT:5, addsT:9, chargeT:8, charge:0, tell:0, chargeDir:{x:0,y:1}, phase:1, phaseT:0, transitionT:0, volleyTell:0, aimLocks:[], sweepAngle:0, mortarT:2.5, coreTell:0, gapAngle:0, recovery:0, damageFxT:0, dead:false, deathT:0, deathBoom:0}`. `coopHealthScale()` = number of connected players (min 1) in co-op, else `dv('test.healthScale',1)`.
9. `doors[0].timer=4` (north door opens for 4 s: the House rolls in from the north).
10. `announce('MEET THE HOUSE', 'The grand prize has a very large security system.', voice 'boss', 3.6 s, sub 'THREE PHASES / GRAND PRIZE $50,000')`; sound `warning`.
11. Three entry pickups, 30 s each: `dv('room.house.gun','rocket')` at (225,326), `laser` at (735,326), `shield` at (480,446).

Intro and after (outside the range, part of this flow):
- `updateBoss` in `bossIntro`: `boss.y = 71 + min(1, phaseT/3)*93` (reaches y=164 at 3 s); nothing else runs, no contact damage.
- At `phaseT>3.8`: `phase='boss'`, `phaseT=0`, `announce('PHASE 1 / HOUSE SECURITY', 'Dodge the twin cannons. Take the weapon drops. Break through all three phases.', no voice, 2 s, 'SECRET: 90s / NO HITS OR WIPES / ALL PLAYERS 3+ LIVES')` (3144).
- In `boss` (3145-3147): `supplyT -= dt` (only while `spawn.supplies`); at <=0: `supply(randomGun())`, and `supply('shield')` if `p.shield<1`; `supplyT = dv('room.house.supply',10)`. First supply is therefore 9 s into the fight.
- Co-op wrapper (4588): after the base, every other connected player gets the same invuln 5, shield>=5, deadT 0, spread reset, wipe clamp.
- Dev wrapper (6996): `devBossTune()` (base HP from `boss.hp`, scale from `test.healthScale`, keeps HP fraction) and, when `test.skipIntro` or `boss.startPhase` is not 1, `devSetBossPhase` (6617: jumps straight to `boss` at the chosen phase with HP `maxHp*(4-phase)/3`).

### 3.3 Reinforcements during the House (3060-3064, constant 1440)

- `b.combatT += dt` every step in phase `boss`, including phase breaks. `b.addsT -= dt*dv('boss.addRate',1)` only outside phase breaks.
- When `addsT<=0` and `boss.adds` and not `spawn.stop` and `combatT < dv('boss.addDuration', BOSS_REINFORCEMENT_SECONDS=90)`:
  - `count = max(1, round((phase1 ? 4 : 6) * dv('boss.addCount',1)))`;
  - for i in 0..count-1 while `hostileCount()<200`: `spawnEnemy(i%3===0 ? 'runner' : 'grunt', door i%4)`. Phase 1: runner N, grunt E, grunt S, runner W. Phases 2-3: that plus grunt N, grunt E.
  - `addsT = phase1 ? 10 : 8`.
- First group at 9 s of combat. After 90 s of combat the check fails forever (addsT stays <=0), so reinforcements stop for good.
- Reinforcements are ordinary enemies: they use the normal drop table (3.9), so they feed weapons, shields and wipes into the fight.

### 3.4 Phase changes (`enterHousePhase`, 1290-1306) and boss damage (`damageBoss`, 1307-1322)

`damageBoss(dmg)` is ignored unless: boss exists and is alive, `state.phase==='boss'` (not intro, not death), `transitionT<=0` (not during a phase break), `dmg` finite and >0. Then:
1. `boundary = phase<3 ? maxHp*(3-phase)/3 : 0` (2/3 and 1/3 of max HP).
2. `hp = max(boundary + (dv('boss.hold') ? .01 : 0), hp - dmg)`: one hit can never cross a phase boundary (and with 4 players the HP is 4x, boundaries stay fractions).
3. Damage number (dev only), `b.hit=.075`, sound `hit`.
4. If `phase<3` and `hp <= boundary + 1e-6`: `enterHousePhase(phase+1)`, return.
5. If `hp<=0`: death: `hp=0`, `dead=true`, `deathT=0`; `state.phase='bossDeath'`, `phaseT=0`; `roomRecord().livesAtDefeat` = lowest lives among connected co-op players, else `state.lives` (captured before the jackpot can award an extra life); clear `tell, charge, coreTell, volleyTell, transitionT`; clear enemy bullets and hazards; every enemy marked dead and removed (no score); every living player `invuln=max(invuln,30)`; `announce('THE HOUSE IS DOWN!', 'You broke the bank! The lawyers are on their way.', 'win', 3.5)`; `audio.crowd()`; shake 12.
- `boss.hold` in phase 3 keeps HP at 0.01 (never dies); in phases 1-2 it keeps HP 0.01 above the boundary (never changes phase).

`enterHousePhase(next)` (only when `next===phase+1` and `next<=3`):
1. `phaseBreak = dv('boss.phaseBreak', 1.8)`; `phase=next`; `phaseT=0`; `transitionT=phaseBreak` (boss attacks and damage pause; `updateBoss` returns early while it runs).
2. Reset attack state: `tell=charge=recovery=volleyTell=coreTell=0`, `aimLocks=[]`; timers `shotT = next===2 ? 1 : .9`, `ringT=1.5`, `mortarT=2.8`, `chargeT=3.8`; `sweepAngle = atan2(p.y-b.y, p.x-b.x) + PI/2`; `damageFxT=0`. `addsT` is not reset.
3. Clear enemy bullets and hazards ("old attacks cannot carry through a phase change; health does not refill").
4. Every living player: `invuln = max(invuln, phaseBreak + .35)` (2.15 s).
5. Two quiet explosions: (b.x-36, b.y-24) r38 colour `#f2b071` (phase 2) or `#ff8268` (phase 3); (b.x+34, b.y+17) r29 `#f4cf61`; shake >= 7.
6. `announce('PHASE '+next+' / '+HOUSE_PHASES[next-1].title, caption, voice, phaseBreak, HOUSE_PHASES[next-1].hint)`: phase 2 caption "Armor is off. Watch the rotating shots and marked strikes." voice `phase2`; phase 3 caption "The core is exposed. Step out of the ram path. Use the gaps in the pulse." voice `warranty`.
7. Sound `warning`. Returns true.

Boss death sequence (3148-3157, outside range): `deathT += dt`; every 0.15 s an explosion at boss ±55 x, ±44 y, r 24-55. After 2.9 s: explosion r135, flash .2, `addScore(50000)`, kills+1, 15 pickups (every third `gift`, others `gold`) at boss x±135, y-70..+140, TTL 9999; `boss=null`; `finishRoom()`; phase `jackpot`; `announce('GRAND PRIZE: $50,000', 'The House is down. Take your winnings. Then use the cash-out door.', 'win', 3.5, 'ONE LAST GIFT / ONE LAST DOOR')`; sound `clear`. After 3.8 s of jackpot (3158-3160): `intermission`, sponsor gifts, `announce('A GIFT FROM THE FANS', 'Pick one. Then walk through the cash-out door, or visit the secret lounge.', 'fanGift', 2.7, 'YOUR RUN ENDS ONLY AT THE CASH-OUT DOOR')`.

### 3.5 Perk actions

Perks A-H are chosen at run start (`STARTING_PERKS`, 347-355). `currentPerk()` is null in themed rooms (`THEMED_ROOMS` and their secret rooms), so every perk action is off there. Only A, B, C and H have an action; D, E, F, G are passive (E and F change firing, 3.10).

`canUsePerkAction()` (1143-1150): false unless perks are enabled here, mode `play`, lives>0, alive (`deadT<=0`), and input not blocked (`arcadeInputBlocked`: rule card, entrance, or input lock). Then per perk:
- H: not in a vehicle, not mid-leap (`p.xLeap`), `rollCD<=0` and `rollT<=0`, phase in {combat, boss, bossIntro, bonus, bonusEnd, secretBonus, exit, intermission, secretExit, victoryExit}.
- A: phase not `transition`, `nukes>0`, `nukeCD<=0`.
- B: Halo: phase combat, has Halo guns, no throw/swap cooldown. Otherwise: not in a vehicle and a stored weapon exists.
- C: `pullCD<=0` and phase not `transition`.
- Others: false.

`usePerkAction()` (1151): co-op and out of lives: `coopClaimLife()` instead (Space claims a teammate's spare life). If not allowed: false. Co-op guest: send `coopAction('perk')` to the host. Else dispatch: H `activateTacticalRoll`; Halo+B `hThrowSwap`; A `useNuke(false)`; B `throwEquippedWeapon`; C `activateLongPull`.

#### A. Wipe Pocket (`wipeCapacity`, `useNuke`, `detonateWipe`)

- Capacity: `dv('ability.wipeCapacity',1)` with perk A, else 0. Perk A starts the run with 1 wipe (`finishPerkSelection`, 1034). Capacity is never refilled automatically; wipes come from `nuke` pickups.
- `useNuke(fromPickup=false)`:
  1. From a key press: fails if input blocked or rolling.
  2. Fails if mode not `play`, lives<=0, dead, phase `transition`, or (key press and `nukeCD>0`).
  3. From a pickup (`fromPickup===true`): if capacity>0 and `nukes<capacity`: store it: `nukes++`, sound `power`, float "WIPE STORED" cyan 1.4 at player y-35, caption "Wipe stored. Press Space to use it." 3 s, HUD refresh, true. Otherwise detonate at once (every perk other than A, full pocket, or themed room).
  4. From a key press: needs perk A and `nukes>0`; `nukes--`; detonate.
- `detonateWipe()` (fails if mode not play, lives<=0, dead, or `transition`):
  1. Halo: clear Halo grenades.
  2. If in the circuit and phase in {combat, boss, bossIntro}: `roomRecord().wipes++` (any wipe fails the room's secret challenge). `recordBump('wipes')`.
  3. `nukeCD = dv('ability.wipeCooldown', .8)`.
  4. Clear all enemy bullets and hazards.
  5. Shock ring: `{x:p.x, y:p.y, r:1000, t:0, max:.8, color:C.cyan, shock:true}`.
  6. For every enemy: `spawn=0` (removes spawn immunity), then `damageEnemy(e, dmg, noDrop=true, 'nuke')` where dmg = 95 (`ability.wipeBossDamage`) for the Gauntlet's Hollow King (`gWarden`); in co-op `max(30, e.hp+1)` (always lethal); else `dv('ability.wipeDamage',30)`. Enemies appended during the loop (e.g. splitter shards) are also hit. Claimable vehicles are immune (damageEnemy ignores them). Dead enemies are filtered out.
  7. If the House is alive and phase is `boss`: `damageBoss(dv('ability.wipeBossDamage',95))` (ignored during a phase break).
  8. `p.invuln = max(p.invuln, dv('ability.wipeProtection',1.1))`; flash .2; shake 10.
  9. Sound `nuke`; voice `nuke` (forced); caption "Bingo! Screen cleared." 3 s; float "SCREEN WIPE!" cyan size 2 at y-35; HUD refresh.

#### B. Two-Gun Act (`throwEquippedWeapon`)

- Storing: when a special is picked up while a non-blaster special is equipped and the reserve is empty, it goes to the reserve (`pickupSpecialWeapon`, 434) with full time: caption "<NAME> stored. Press Space to throw your equipped special and swap." When the equipped special runs out, the reserve moves in automatically (`tickSpecialWeapons`, 450-451: float the weapon name, caption "<NAME> moved from inventory.").
- Throw (needs perk B, a stored weapon, no vehicle, alive, mode play):
  1. `a = p.aim ?? -PI/2`; muzzle = player position; speed `dv('ability.throwSpeed',520)`.
  2. Push a projectile: `{owner:pid, x,y,px,py: muzzle, vx,vy: speed along a, angle:a, type:'tossed', weaponKind:<thrown weapon>, t:dv('ability.throwLife',.95), r:10, damage: dv('ability.throwDamage',9) * (1+bonusValue('damage')), dead:false, hitIds:new Set()}`.
  3. Equip the reserve: `weapon=stored`, `weaponT=storedT` (its remaining time is kept), `weaponMax=storedMax || weaponTime()`; clear the reserve.
  4. `fireT=.12` (short pause before the new gun fires); sound `power`; float "THROW + SWAP" in the new weapon's colour, size 1.2, y-33; HUD refresh.
- The thrown gun hits like a bullet (2962): first enemy (spatial grid) or the House, deals its damage once and vanishes; at the end of its life it just sparks (gold, 3). It does not explode.

#### C. Pull (`activateLongPull`)

Needs perk C, mode play, `pullCD<=0`, alive.
1. `pullT = dv('ability.pullFlash',.16)` (display only), `pullCD = dv('ability.pullCooldown',10)`, `pullReadyT=0`.
2. For each pickup not collected, with `t>0` and within `dv('ability.pullRange',71.25)` of the player: spark at it (cyan, 4, 70), move it onto the player, `collect(item)`. Count it.
3. Remove collected pickups. Sound `power`. Float "PULL! ×N" (N>0) or "PULL!" cyan 1.05 at y-32. Caption "N item(s) pulled in." or "Nothing in pull range." 1.8 s. HUD refresh.
- The range is fixed: it does not scale with the "PULL RANGE" sponsor stat (see 12).

#### H. Tactical Roll (`activateTacticalRoll`)

1. Re-check `canUsePerkAction()` and perk H.
2. Direction: movement input (host reads a guest's last input; locally `inputVector(false)`, which skips the gamepad perk edge); if movement length > .1 roll that way, else toward `p.aim`.
3. `rollT = .38` (`TACTICAL_ROLL_SECONDS`), `rollCD = 3` (`TACTICAL_ROLL_COOLDOWN`), zero Star Drift velocity (`xVX, xVY`).
4. Sound `click`; HUD refresh.
- While `rollT>0`: movement is replaced by 560 units/s (`TACTICAL_ROLL_SPEED`) along `rollAim` (2881), then wall-clamped. Nominal distance 560 x .38 = 212.8, but `updatePerkTimers` decrements `rollT` before `updatePlayer` moves, so at 60 Hz only 22 steps move: about 205 units; firing is off (`v.firing=false`; `firePlayer`/`fireSinglePlayer` return); `hitPlayer` returns at once (complete invulnerability, and the hit is not counted against the room's secret challenge); wipe keys and the Gauntlet potion are blocked.
- Losing a life sets `rollT=0`. Cooldown readiness is announced by `updatePerkTimers` (3.1).

### 3.6 Protection (1170-1217)

Four separate layers plus the roll:

| Layer | Field | Source | Effect |
|---|---|---|---|
| Hit grace | `p.invuln` (s) | spawn 3.5, room entry >=2.5, boss start 5, shield break 1.2, vehicle hit .6, eject 2 / exit 1.5, wipe >=1.1, phase break 2.15, respawn 3.8, continue 4, boss death 30 | blocks damage; player sprite blinks at 9 Hz (hidden on alternate 1/18 s slices, only when no timed protection). Life loss sets 3.8 at the moment of death, so about 2.95 s remain after the .85 s death pause |
| Pickup invulnerability | `p.invulnerabilityT`, `p.invulnerabilityMax` | star pickup, respawn, continue, co-op revive: `grantInvulnerability()` | blocks damage; gold ring with 4 orbiting stars |
| Vehicle entry | `vehicle.entryInvulnT`, `entryInvulnMax` | boarding: `dv('vehicle.entryProtection',1.5)` | blocks damage (so armour is not used); cyan ring |
| Shield | `p.shield` (s, decays) | shield pickup 12, boss start >=5, continue 6 | absorbs one hit then breaks |
| Roll | `p.rollT` | perk H | ignores hits entirely |

- `timedProtection(q) = max(q.invulnerabilityT, q.vehicle?.entryInvulnT)`.
- `grantInvulnerability()`: `duration = dv('pickup.invulnerabilitySeconds', 6)`; `invulnerabilityT = max(current, duration)` (a second star resets, it does not add); `invulnerabilityMax = max(invulnerabilityT, duration, .001)`; returns the new time.
- `updateTimedProtection(dt)` (first thing in `updatePlayer`): both timers decrease by dt and snap to 0 when <=1e-7. When the pickup timer reaches 0 from above and the player is alive: float "INVULNERABILITY ENDED" gold size 1 at y-42, sound `shield`, a11y "Invulnerability ended." (local player only in co-op). Entry protection ends silently.
- Death sets `invulnerabilityT=0`. Respawn (2860): after `deadT` (.85 s) the player moves to the spot among 5 candidates farthest from enemies and the boss edge (classic: (480,380), (220,290), (740,290), (480,170), (480,435); Gauntlet uses its own list and safe helpers), gets `grantInvulnerability()` (6 s) and a gold spark (22, 130).

### 3.7 Pickups: placement (`spawnPickup`, `supply`)

- `spawnPickup(type, x, y, ttl=14)`:
  - Halo room with a weapon type: becomes a weapon rack instead: `{id:++uid, x: clamp(x,100,861), y: clamp(y,103,454), gun: map[type], t: ttl, dropped:true}` pushed to `state.halo.racks`; map: blaster→assault, spread→shotgun, rapid→plasmaRifle, minigun→assault, laser→sniper, rocket→rocket, flame→needler.
  - Else `{id:++uid, type, x: clamp(x,100,861), y: clamp(y,103,454), t:ttl, max:ttl, bob: rnd(0,TAU), collected:false}` pushed to `pickups` (no cap). Returns it.
- Lifetime: `updateItems` subtracts dt; at `t<=0` the item vanishes. Drawn blinking at 9 Hz in its last 3 s.
- `supply(type)`: random angle, distance 75-140 from the player, position clamped to x 150-815, y 135-421, TTL 17.
- Automatic weapon supplies in classic combat rooms (3121-3125; the Star Drift family (`isX`), Halo, Gauntlet, Tilt and Robotron skip this case at 3120; Wars of Geometry does not skip it): `supplyT` starts at 2.5 on room start and decreases while `dv('spawn.supplies', plan.supplies ?? true)`. First supply: the room's gun (`cfg.gun || 'rapid'`); after that `randomGun()` (spread, rapid, rocket, laser, minigun, flame, uniform). Interval `dv('room.<id>.supply', plan.supplyInterval ?? 11.5)`. (`startWave` also drops the room gun near the player at start, TTL 45.)
- Magnet and touch (3067-3075): items within `pickupRange()` = (55; 69 in prize rooms; 210 in jackpot) x (1+magnet bonus) x `dv('player.magnet',1)` fly toward the player at 285 units/s (420 in jackpot); within 22 units (28 in a vehicle) `collect` runs. In co-op the nearest living player in range owns each item.

### 3.8 Pickups: collection (`collect`, 1221-1248)

Order:
1. Input blocked: return (item stays).
2. Gauntlet items (`gKey`, `gPotion`, `gFood`, `gChest`) go to `gCollect` and return.
3. Already collected: return.
4. Unless on the title demo: return if mode not `play`, dead, lives<=0, or phase `transition` (never consumed during pause, travel or a death animation).
5. Halo `hCollect` may take it and return.
6. `collected=true`. `recordBump('pickups')`. Real prize types also add to the player's record (`record.prizes[type]++`, `recordBump('prizeValue', payout)`).
7. `state.prizes++`; in the circuit `roomRecord().prizes++` (every item counts, not only prizes).
8. By type:

| Type | Effect | Label, colour | Sounds / voice |
|---|---|---|---|
| weapon (`WEAPONS` key) | `pickupSpecialWeapon(type)` (equip, store for B, slot for E, level up for F; sets caption), `captionT=4` | returned label (e.g. "ROCKETS", "ROCKETS STORED", "ROCKETS ADDED", "ROCKETS / LV 2"), weapon colour | `power`; voice `powerup` |
| prize (`PRIZES` key) | value = `prizePayout(prize.value)` (x(1+prize bonus), rounded) | "NAME  $value" (upper case, two spaces), gold; car: pink | car: host line `bigPrizes` (forced); others: host line from the `prizes` pool, or announcer cue `prize` if the host line is refused |
| `invulnerability` | `grantInvulnerability()`; caption "Invulnerable for S seconds. Keep moving." (or "Invulnerability duration is zero in Dev Mode.") 3 s, also a11y | "INVULNERABLE / S.Ss" (or "INVULNERABILITY OFF"), gold | `power`; voice `powerup` |
| `shield` | `p.shield = min(max(20, sec), max(p.shield, sec))`, sec = `dv('player.shieldSeconds',12)` | "SHIELD UP", cyan | `power`; voice `powerup` |
| `nuke` | `useNuke(true)` (store or detonate) | "BINGO!", cyan | (from useNuke) |
| `heart` | `state.lives++` | "EXTRA LIFE", pink | `power`; voice `powerup` |
| `geom` | value `prizePayout(65)` | no text; 3 green particles | `cash` |
| `cash` | value `prizePayout(500)` | "$value" size 2, gold | `cash` |
| `gold` | value `prizePayout(1500)` | "$value" size 2, gold | `cash` |

9. If value: `addScore(value)` (which can award an extra life at each $250,000); in `bonus`/`secretBonus` also `state.bonusValue += value`; sound `cash`.
10. Feedback: non-geom: float text at (item.x, item.y-14), size 1 with a label else 2; spark (colour, 8, 90). Geom: 3 geometry particles (`#a5ff75`, velocity ±30, life .2, size .8).
11. On the title demo, `state.prizes` is reset to 0.

### 3.9 Damage to enemies, drops, boardable vehicles (`damageEnemy`, 1249-1289)

`damageEnemy(e, dmg, noDrop=false, kind='normal', owner=p.pid??0)`; kinds seen: `normal`, `fire`, `nuke`, `magic`, `gauntletFinish`, `hRaw`.
1. Themed enemy routing: Star Drift/Powder Keg/etc. enemies (`isXEnemy`) go to `xDamageEnemy` and return. Halo enemies (unless `kind==='hRaw'`) go to `hDamage` and return.
2. Ignore if dead, claimable (a boardable vehicle), or `spawn>.34` (enemies are immune for their first 0.21 s; `spawn` starts at .55).
3. Room filters may cancel the hit: `rDamageFilter` (Robotron), `tDamageFilter` (Tilt), `gDamageFilter` (Gauntlet).
4. Gauntlet Hollow King: with `gnt.holdKing` clamp `dmg <= hp-.01`; `geoFrontShield` may block a Geometry hit; while `gPhase<3` the King's phase boundaries clamp damage like the House (`dmg <= max(0, hp - maxHp*(3-gPhase)/3)`) unless `kind==='gauntletFinish'`.
5. Fire on zombies (`type` starts with `z`): `dmg *= 1.5`.
6. Damage number (dev only), `hp -= dmg`, `hit=.08`, sound `hit`; spark at (x, y-5), 3, 70: vehicle `#ffd786`, zombie `#aabd74`, other `#b1c6a1` (Geometry uses `geoHit`).
7. Survived (`hp>0`), boardable roll: a vehicle (jeep, helicopter, tank) that has not rolled yet and has `hp <= dv('vehicle.band',2)` rolls once (`claimRolled=true`). In `play` with `random < dv('vehicle.chance',.10)`: becomes claimable: `claimable=true`, `claimT=14`, `lock=false`, `tell=0`, burn cleared, `hp=max(1,ceil(hp))`; forced host line `boardReady` ("The keys are in it! Take the ride!"); float "KEYS INSIDE" cyan at y-44; sound `power`. A lethal shot gives no roll; a failed roll never repeats. Return.
8. Killed: `dead=true`, `killedBy=kind`, `creditPid=owner`, `creditEnemy(e)` (kills, chain, cash multiplier up to x5 per 10 chain, score `value*mult`, room record kills/vehicles/air/fire-on-zombies, a streak host line every 11 kills).
9. Invulnerability drop: if not `noDrop`, type not `rElectrode`, mode `play`, `random < dv('pickup.invulnerabilityDrop',.015)`: `spawnPickup('invulnerability', e.x, e.y)` (TTL 14). This applies to classic, Geometry, Gauntlet, Tilt and Robotron enemies, and to Halo enemies too (Halo's `hDamage` finishes through `damageEnemy(..., 'hRaw')` at 5876, which reaches this roll before `hDeath`), independently of the table below. Star Drift-family enemies never reach it (`xDamageEnemy`).
10. Themed death hooks take over and return: `hDeath`, `rEnemyDeath`, `tEnemyDeath`, `gDeath`, `geoEnemyDeath`.
11. Classic deaths: scorch decal (type 1 for vehicles, else 0). Vehicle: explosion r43 (helicopter) or r39, then unless `noDrop` one pickup: 45% the vehicle's gun drop (tank `rocket`, jeep/helicopter `minigun`), 55% `gold`. Mine: quiet explosion r27 `#ed92b2` (visual only here). Infantry: spark (8, 130) zombie `#99a76b`, runner `#d66874`, gunner `#b092d4`, other `#a4b68b`; zombie brute adds (`#bac27d`, 14, 150).
12. Classic non-vehicle drop table (not `noDrop`, mode not `title`), one roll `r`:

| r range | Chance | Drop |
|---|---|---|
| < .035 | 3.5% | random special weapon |
| .035-.056 | 2.1% | shield |
| .056-.071 | 1.5% | nuke (wipe) |
| .071-.105 | 3.4% | random prize (`pickPrize` weights) |
| .105-.15 | 4.5% | gold ($1,500) |
| .15-.31 | 16% | cash ($500) |
| >= .31 | 69% | nothing |

Other drop sources for context: room clear drops `tv`, `cash`, `gold`, `cash` near the player, TTL 45 (1095); Geometry has its own table (585-589); the House jackpot (3.4).

Boardable vehicles after the roll (2899-2903): a claimable vehicle is not hostile (`hostileCount` skips it, so a room can clear with one parked), takes no damage, shows "BOARD" and a seconds countdown (3199-3203). Each step: `claimT -= dt`; if the player (not in a vehicle, alive) touches it (`dist < e.r + p.r + 9`) → `boardVehicle(e)`; else at `claimT<=0` it is scrapped (dead, credited, decal, grey spark). `boardVehicle` (2803): vehicle `{type, hp:dv('vehicle.armor',1), maxHp, ttl:dv('vehicle.time',60), entryInvulnT:1.5, entryInvulnMax:1.5, ...}`, `p.r=18`, sound `board`, host line `boarded`, float "<JEEP|HUEY|TANK> / N ARMOR". The player fires the vehicle's gun (`VEHICLE_STATS.gun`: jeep rapid, helicopter minigun, tank rocket). E key leaves (`leaveVehicle(false)`, abandoned ride keeps its timer); life timer 0 or a hit with no armour left ejects (`leaveVehicle(true)`). A vehicle is carried into the next room, including The House.

### 3.10 Weapons: damage and every shot pattern (1334-1421)

Data (`WEAPONS`, 342):

| id | Name | Colour | Interval (s) | Base damage | Extra |
|---|---|---|---|---|---|
| minigun | MINIGUN | `#f5eca0` | .042 | 1.12 | hitscan |
| flame | FLAME THROWER | `#ff9956` | .075 | .62 | bossDamage .95, burnDamage 2.4 |
| blaster | BLASTER | cyan `#6ef1d2` | .105 | 1 | default gun, no timer |
| spread | SPREAD SHOT | gold `#ffd766` | .18 | 1 | 5 pellets |
| rocket | ROCKETS | `#ff9d62` | .24 | 5.5 | splash |
| laser | LASER | `#90e7fa` | .073 | 1.6 | pierces |
| rapid | RAPID FIRE | pink `#ff678d` | .052 | 1 | alternating barrels |

`firePlayer(a, demo)`:
1. Not demo and (rolling or input blocked): return.
2. Paint the Town: `inkFire` (its own weapons) and return.
3. Unless perk E applies (perk E, not Halo, not in a vehicle, at least one slot): `fireSinglePlayer(a)`.
4. Perk E (Triple Threat): for each of up to 3 slots `{type,t,max,fireT}` whose `fireT<=0`: set `p.weapon=slot.type`, `p.fireT=0`, `fireSinglePlayer(a)`, then `slot.fireT=p.fireT`. Each special fires on its own cadence, simultaneously. Then `syncTripleLoadout()` (HUD weapon = first slot; `p.fireT` = smallest slot cooldown). With no slots the blaster fires normally. Slot rules (`pickupSpecialWeapon`): duplicate refreshes, a fourth replaces the oldest, each lasts half the normal duration.

`fireSinglePlayer(a, demo)`:
1. Return if `p.fireT>0` or dead. Halo: `hFire`. Robotron: nothing unless its wave is live; on foot with the blaster: `rFire`. Gauntlet on foot with the blaster: `gFire`.
2. `type` = vehicle gun or `p.weapon`; `level = specialistLevel()` (perk F, on foot, not blaster: 1-3; else 1).
3. `power = (1 + bonus damage) * dv('player.damage',1) * dv('weapon.<type>.damage',1)`.
4. `damage = dv('weapon.<type>.baseDamage', WEAPONS.damage) * levelScale * power`, `levelScale` = rocket `1 + .25*(level-1)`, else 1.
5. `p.fireT = dv('weapon.<type>.interval', rate) / (1 + bonus rate) / specializationScale / dv('player.fireRate',1)`; `specializationScale` = minigun `1 + bonus specialization`, else 1. `p.aim=a`.
6. Muzzle = player position. Star Drift and others: `xWeaponFire(type,a)` hook.

Minigun (hitscan, no projectile), repeated `level` times (pierce count = level):
- `nearest = rayWallDistance(muzzle, dir)` (arena bounds; themed walls via hooks), capped by `dv('weapon.minigun.range',0)` when >0.
- Candidates, first hit along the ray wins: enemies (not dead/claimable/spawning, not already pierced) as circles of `e.r+2`; Geometry snake tail segments from index 3 (r5, block only); the House (r56, phase `boss` only); Gauntlet food (r10, when breakable); Robotron enemy shots (`r+2`); Tilt free balls (`r+2`).
- Line from `muzzle + dir*min(19,nearest)` to `muzzle + dir*nearest`; Star Drift gets `xRayImpact`.
- On a target: Robotron shot cleared; Tilt ball pushed `dir * dv('tilt.shotImpulse',140) * .55`, owner set, charge +.08 (max 3); food broken; House `damageBoss(damage)`; enemy `damageEnemy(target, damage)`; `hits++`; spark end (`#fff2b0`, 4, 115). No target: spark (`#e6cc80`, 2, 75).
- Tracer `{x,y,ex,ey,t:.055,max:.055,color:'#f6e3a0'}` into `shotLines` (max 12, oldest dropped).
- Stop unless the target was an enemy; else mark it pierced and cast again from the muzzle.
- `shots++` once per trigger.

Flame (cone):
- `reach = dv('weapon.flame.range',172) * (1 + .25*(level-1)) * (1 + bonus specialization)`; `halfAngle = dv('weapon.flame.angle',.34) * (1 + .15*(level-1))`.
- Each eligible enemy with `d < reach + e.r` and `|angle diff| < halfAngle + asin(min(1, e.r/max(d,1)))` (and line of sight in Gauntlet/Star Drift rooms): `burnT = dv('weapon.flame.burn',1.65) * (1 + .25*(level-1))`; `burn = dv('weapon.flame.burnDamage',2.4) * power * dv('weapon.flame.burnPower',1)`; if `burn >= e.burnDmg` the shooter owns the burn; `burnDmg = max(burnDmg, burn)`; `damageEnemy(e, damage, false, 'fire')`; `hits++`.
- Burn (2905-2908): every 0.2 s `damageEnemy(e, burnDmg*.2, false, 'fire', burnOwner)` while `burnT>0`, i.e. `burnDmg` HP per second (x1.5 on zombies).
- The House in the cone (radius 56): `damageBoss(dv('weapon.flame.bossDamage',.95) * power)`, no burn.
- Gauntlet food in the cone is broken; Robotron shots within `halfAngle+.1` are cleared; Tilt balls in the cone get `+70` along the aim, charge +.18.
- 7 flame particles: start `muzzle + dir*22`, spread `rnd(-half,half)`, speed `rnd(300,410)*reach/172`, life `rnd(.28,.43)`, size `rnd(5,10)`; list capped at 160. `updateExpansion` moves them with 0.99 drag and removes them outside x 56-904, y 63-493.
- `shots++` once per trigger.

Projectiles (blaster, spread, rapid, laser, rocket): `shot(angle, side)` pushes `{owner, x: muzzle.x + cx*19 - cy*side, y: muzzle.y + cy*19 + cx*side, px,py: muzzle, vx,vy: speed along angle, angle, type, t: dv('weapon.<type>.life',1.7), r: rocket 5 / laser 3*(1+spec) / 3, damage, blastScale: rocket sqrt(1+spec), weaponLevel: level if >1, dead:false, hitIds:new Set()}`; speed `dv('weapon.<type>.speed', rocket 410 / laser 880 / other 680)`; `shots++` per projectile. (`cx,cy` = unit aim; `side` offsets perpendicular to the aim.)
- Spread: `n = dv('weapon.spread.pellets',5) + 2*(level-1) + extraSpreadPellets()`; `half = dv('weapon.spread.angle',.26)`; pellet i at `a + (n===1 ? 0 : (i/(n-1)*2-1)*half)` (evenly across ±half). `extraSpreadPellets` = 2 x (whole part of the specialization bonus + 1 with probability equal to its fraction).
- Rapid: `level` shots, each `a + rnd(-.025,.025)`; level 1 alternates barrels `side = state.shots%2 ? 4 : -4`; higher levels fan side offsets `(i-(level-1)/2)*8`.
- Laser: `level` parallel beams, `side=(i-(level-1)/2)*10`.
- Blaster, rocket: one shot.

Tail: in a vehicle `vehicle.aim=a`, `vehicle.flash=.06`; sound `minigun`/`flame`/`rocket`/`laser`/`shot` (not in demo); muzzle spark at `muzzle + dir*26`, weapon colour, 1 (flame) or 2 particles, speed 60.

Projectile flight and hits (`updateBullets`, 2961-2962): move; rockets leave smoke 60% of steps; at end of life or 5 units outside the bounds: rocket splashes at the clamped point with radius `rocketBlast*48/61` and damage x.8, others spark. Hit test: lasers check every enemy, others the 52-unit spatial grid; circle overlap `e.r + b.r`, skipping dead/claimable/spawning/already-hit ids; the House `boss.r + b.r` in phase `boss` only. Rocket hit: `splash(x, y, rocketBlast(b), damage)` with `rocketBlast = dv('weapon.rocket.blast',61) * (1 + .3*(level-1)) * blastScale`; splash damages every enemy within `r + e.r` and the House within `r + 56`. Others: `damageEnemy` / `damageBoss`, record the id; die unless laser and `dv('weapon.laser.pierce',true)`.

Specialist (perk F) level effects summary: rocket +25% damage and +30% blast radius per level; spread +2 pellets; rapid +1 stream; laser +1 beam; minigun +1 pierce; flame +25% reach and burn time, +15% cone. Blaster has no levels.

Durations (`weaponDurationValue`, 391): `(dv('weapon.<type>.seconds',7) * dv('weapon.durationScale',1) + ammo bonus) * (perk E ? .5 : 1) * (minigun ? 1 + specialization : 1)`. Perk D never counts down. Timers only run in `combat`, `boss` and the demo, and not in a vehicle.

### 3.11 The player being hit (`hurtPlayer`, `hitPlayer`, 1323-1331)

`hurtPlayer(q)`: in co-op run `hitPlayer()` as player q, else `hitPlayer()`. `hitPlayer(amount=25)`; `amount` matters only to Halo shields/health and Gauntlet vitality. Order:
1. Rolling or input blocked: return.
2. Secret-challenge hit count: `roomRecord().damageHits++` if in the circuit, room not yet cleared, mode play, lives>0, alive, no hit grace, no timed protection, not god mode, not in Halo's dying state, `amount>0`, phase in {combat, boss, intro, bossIntro}, and (not Halo, or Halo combat with its ready timer done). Shield breaks, vehicle hits and Gauntlet vitality hits all count.
3. `hAbsorbHit(amount)` (Halo shields and health) and `gAbsorbHit(amount)` (Gauntlet vitality) may absorb it and return.
4. God mode (`player.god`): return. Title demo, hit grace, timed protection, dead, or phase outside {combat, boss, intro, bossIntro}: return.
5. In a vehicle: sound `hit`, `vehicle.hit=.08`, shake >= 4, gold spark (12, 150); `--vehicle.hp`; if armour remains `p.invuln=.6`; else `leaveVehicle(true)` (ejected: `p.invuln>=2`, explosion r46, host line `vehicleLost`, float "EJECTED / KEEP MOVING"). Return.
6. Shield up: `shield=0`, `invuln=1.2`, quiet cyan explosion r48 at the player, sound `shield`, float "SHIELD BROKEN" cyan, every enemy within 65 takes 3 damage (no drops). Return.
7. Life lost: `lives--`; `rollT=0`; clear `inkOriginal` and `themeOriginal` (a themed-room death loses the saved perk inventory); Star Drift `xPlayerDeath`; `deathTotal++`; Robotron chain 0; `recordBump('deaths')`; `lifeMs=0`; `invulnerabilityT=0`; `roomRecord().deaths++`; chain, multiplier and chain timer reset; `deadT=.85`; `invuln=dv('player.respawnInvuln',3.8)`; `resetWeaponInventory()` (blaster, reserve and slots lost); `hOriginal=null`; hit-stop `freeze=.12`; flash .13; shake 8; quiet explosion r45 `#a9f5cf`; sound `death`; voice `death` (forced); float "CONTESTANT DOWN" pink size 2 at y-25; enemies within 90 take 20 (no drops); enemy bullets within 155 removed; caption "Walk it off. Your contract is not done yet." (lives left) or "A brief pause for a new contestant." 4 s; solo with 0 lives: `deathWait=1.1`; HUD refresh.
- Co-op wrapper (4579): ignored for a disconnected or already-out player; after a life loss a notice "P# DOWN / N LIVES LEFT"; at 0 lives `deadT=999`, vehicle dropped, `outSince=state.t`, `outSerial++`. The team run ends 1.1 s after every player is out (4554).

### 3.12 End of run and continues (`endRun`, `continueGame`, 1332-1333)

`endRun(won)` (from the cash-out door `finish` at 2601, the solo death wait, the co-op team wipe, the dev tour):
1. `mode='end'`, `win=won`; `recordCheckpoint()`, `recordSync()` (records).
2. Caption: won "Broadcast complete. The grand prize is yours." else "Signal lost. Use a free credit to return to this room." (`captionT=999`). Clear inputs.
3. Won: stop voice, say `win` (forced). Lost: `audio.finishDeathVoice()` (only the death cheer may finish).
4. High score: new best if not Geometry practice, not Dev Mode, not a dev test, and score > best; saved to `localStorage` key `bmbp-tv-v1`.
5. End screen fields (see section 5 for text): eyebrow, heading, score, kills, prizes, air time (`mm:ss` of `state.t`), rank label, rank, continue button (shown only when lost with credits), again button text and style, note; open `endOverlay`; a11y "You won. " / "Game over. " + "Total winnings: $N".
6. Rank when won: any continue used → "B · CROWD FAVORITE"; else fewer than 3 deaths → "S · PRIME TIME"; else "A · MAIN EVENT".
7. Geometry practice overrides five texts (section 5).
- Wrappers: co-op host broadcasts the end and the again button reads "RETURN TEAM TO LOBBY"; co-op guests see a disabled "WAITING FOR HOST / N CREDITS" (4152-4153); Dev Mode replaces eyebrow/note/rank texts; the room editor refreshes its HUD.

`continueGame()` (continue button, Enter on the end screen). Only when mode `end`, not won, credits >0 (run starts with 2):
1. Stop voice; `continues--`; `usedContinues++`; `roomRecord().continues++` (fails the room's secret).
2. `mode='play'`; `lives=3`; `deathWait=0`; drop vehicle, `r=10`; `deadT=0`; `outSince=null`.
3. `grantInvulnerability()` (6 s), `invuln=4`, `shield=6`, `resetWeaponInventory('spread')`; wipes kept only with perk A (not refilled). This test uses `selectedPerk()`, not `currentPerk()`, so a perk-A player keeps wipes when continuing inside a themed room. Roll/pull cooldowns are not reset.
4. Place at (480,408). Remove enemies within 160 of that point, except Gauntlet generators and King and Star Drift bosses (not credited). Gauntlet: full vitality and a safe spot; Halo: fresh Halo loadout and safe spot; Star Drift: `xRescuePlayer`.
5. Clear enemy bullets and hazards; clear inputs; resume audio; `announce('BACK ON AIR!', 'Our next contestant looks strangely familiar.', 'luckNeed', 2)`; close the overlay; focus the canvas; HUD.
- The room, its phase, its wave timer, the House's HP and phase, and the score all carry on.
- Co-op wrapper: guests cannot trigger it; the host also restores every other connected player (lives 3, wipe CD 0, invulnerability, invuln 4, shield 6, spread, positions `480+(pid-1)*38, 408`).

### 3.13 Wave pacing (1422-1499)

Applies to the 7 ordinary rooms, their 7 combat secret rooms, and Wars of Geometry (which has no blueprint and uses the `ENCOUNTERS` row with default pacing flags). Themed rooms, the Vault, prize rooms and The House do not use it.

Profile and plan: `roomSpawnPlan(id)` is the room's blueprint (`ROOM_BLUEPRINTS`, built at 2488 from `ORDINARY_SPAWN_MIXES`, `ENCOUNTERS` and `ROOMS`/`SECRETS`), or the room editor's plan during an editor test, or null (Geometry). `roomSpawnProfile` gives `{seconds, target, cap, burst, interval}` from the plan, else `ENCOUNTERS[id]`, else `ENCOUNTERS.money`. In Dev Mode `devProfile` overrides each with `room.<id>.*` and divides the interval by `spawn.rate`.

Blueprint pacing fields and their defaults (shipped rooms all use these): `mode:'adaptive'`, `startDelay:.12`, `warning:.5`, `surge:true`, `adaptivePace:true`, `doors: ROOMS.pattern`, `doorMode:'cycle'`, `doorBatch: money 5 else 1`, `avoidPlayer:true`, `cycle: ROOMS.count`, `supplies:true`, `supplyInterval:11.5`. Editor rooms may use `mode:'schedule'` (fixed timed waves, `roomScheduleStep` 2508) or `mode:'layout'` (only placed enemies).

`startEncounter(id)` (from `startWave`): `state.encounter = {id, elapsed:0, duration:profile.seconds, pending:[], warningT:0, closed:false, surge:false, target:profile.target[0]}`; layout mode: duration 0 and closed; schedule mode: `next = waves.map(w=>w.at)`, `queue=[]`; `state.spawnT = plan.startDelay ?? .12`. `startWave` then spawns any placed `initialEnemies` and stores `initialCount`.

`updateEncounter(dt)` each `combat` step:
1. Return if no encounter or closed, or `spawn.stop`.
2. `elapsed = min(duration, elapsed + dt)` unless `spawn.freezeClock`.
3. Schedule mode: `roomScheduleStep` and return.
4. Deadline (`elapsed >= duration - 1e-7`): `elapsed=duration`, `closed=true`, pending group discarded; caption "No more arrivals. Clear the remaining enemies, then use a door." 4 s; float "LAST ENEMIES" gold at (480,210). Return.
5. `progress = elapsed/duration`. `surge = dv('spawn.surge', plan.surge ?? true) && (elapsed % 12 >= 8 || duration - elapsed <= 10)`: a 4-second surge in every 12 s, and the whole last 10 s.
6. `target = round(low + (high-low)*progress) + (surge ? 6 : 0)`.
7. `live = hostileCount()` (alive and not claimable).
8. A group is pending: `warningT -= dt`; while >0 return. Then spawn each pending item unless `live >= cap` (the rest are dropped): `spawnEnemy(chooseRoomEnemy(id, spawned - initialCount), item.side)`, `spawned++`. Return. (`spawnT` does not run during the warning.)
9. `spawnT -= dt`. Adaptive refill: if `adaptivePace` and `live < target*.55`: `spawnT = min(spawnT, .14/spawn.rate)`.
10. `spawnT>0`: return. `live >= cap`: `spawnT=.20`, return.
11. `amount = min(cap - live, burst + (surge ? 2 : 0) + (adaptive && live < target*.55 ? 2 : 0))`.
12. For i < amount: `side = encounterDoor(spawned - initialCount + i)`; push `{side}`; door warning `warn = max(warn, warning + .1)`, `timer = max(timer, warning + .4)` (the door lights and opens before the group).
13. `warningT = dv('spawn.warning', plan.warning ?? .5)`.
14. `pace` = 1 without adaptive pacing; else .60 if `live < target`, 1.30 if `live > target*1.30`, else 1. `spawnT = interval * pace`.

`encounterDoor(index)`: `pattern = roomDef().pattern || [0,1,2,3]` (0 north, 1 east, 2 south, 3 west); side = `pattern[random]` in random door mode, else `pattern[floor(index/doorBatch) % len]`. Camping guard (unless `avoidPlayer===false`, pattern has 2+ doors): if the player is within 92 of that door's position, pick from doors at least 150 away: `other[index % other.length]`.

Enemy choice (`chooseRoomEnemy`, 2542): a Dev override type, else the blueprint mix (`roomMixEnemy`: slot = index % cycle; override rows first (vehicles at fixed slots, e.g. Motor Pool jeep at 9, tank at 20...); else weighted pick among mix rows whose `from <= slot`), else Geometry's own chooser.

Room clear (3126): when the encounter is closed, `hostileCount()===0`, and anyone is alive → `clearWave()`.

`incomingSeconds()` = `max(0, ceil(duration - elapsed))` (HUD "INCOMING Ns", pause note). `hostileCount()` also caps House reinforcements at 200.

Effective rhythm with defaults: one group per `warning + interval*pace` (the `spawnT` set when a group is queued only starts counting after its warning), e.g. Money Pit slightly behind target (live between 55% and 100% of target): 0.5 + 0.8*0.6 = 0.98 s per group of 4 (6 in a surge). Badly behind (live < 55% of target): `spawnT` is cut to .14, so about 0.5 + 0.14 = 0.64 s per group of 6 (8 in a surge). Above 130% of target: 0.5 + 1.04 = 1.54 s. Never above the cap of 58.

## 4. Data tables

`ENCOUNTERS` (1423-1439): seconds of arrivals, target [early, late], cap (max active), burst (base group), interval (base seconds between groups).

| Room id | Room | seconds | target | cap | burst | interval |
|---|---|---|---|---|---|---|
| geometry | Wars of Geometry | 75 | 14-36 | 88 | 4 | .91 |
| money | The Money Pit | 45 | 16-30 | 58 | 4 | .80 |
| motor | Motor Pool | 60 | 22-38 | 68 | 4 | .82 |
| dead | Dead Air | 60 | 32-52 | 92 | 6 | .76 |
| rotor | Rotor Dome | 75 | 24-42 | 74 | 4 | .84 |
| cross | Crossfire | 75 | 24-42 | 74 | 4 | .85 |
| furnace | The Furnace | 80 | 32-54 | 94 | 6 | .78 |
| last | Last Stand | 90 | 34-58 | 100 | 6 | .76 |
| fanclub | The Fan Club (secret of money) | 45 | 16-28 | 54 | 4 | .85 |
| garage | Spare Parts (secret of motor) | 50 | 18-32 | 60 | 4 | .85 |
| coldstore | Cold Storage (secret of dead) | 50 | 24-42 | 78 | 5 | .84 |
| hangar | Hangar Nine (secret of rotor) | 60 | 20-36 | 64 | 4 | .86 |
| offcamera | Off Camera (secret of cross) | 60 | 18-34 | 60 | 4 | .90 |
| coldfeed | Cold Feed (secret of furnace) | 65 | 26-44 | 80 | 5 | .78 |
| sponsors | Sponsor Suite (secret of last) | 75 | 28-48 | 86 | 5 | .78 |

Door patterns and spawn cycles used by pacing (from `ROOMS`/`SECRETS`, 2427-2458; owned by the room-data area): money [0,1,2,3] cycle 44; motor [1,3] 66; dead [0,2,1,3] 88; rotor [0,2] 78; cross [1,3,0,2] 80; furnace [1,2] 84; last [0,1,2,3] 96; geometry [0,1,2,3] 100; fanclub [0] 18; garage [1,3] 20; coldstore [0,2] 24; hangar [0,1] 22; offcamera [3] 22; coldfeed [2,3] 26; sponsors [0,1,2,3] 28. Enemy mixes: `ORDINARY_SPAWN_MIXES` 2465-2478; vehicle slots in `ROOMS.vehicles`.

House constants: base HP 850, radius 56, start (480,71), intro target y 164, phase break 1.8 s, reinforcement window 90 s, first adds 9 s, then 10 s (phase 1) / 8 s (phases 2-3), group 4 / 6. `HOUSE_PHASES` (365-369):

| Phase | name | title | hint | colour |
|---|---|---|---|---|
| 1 | ARMORED | HOUSE SECURITY | DODGE THE TWIN CANNONS | `#f4cf61` |
| 2 | BREACHED | ARMOR BREACH | MOVE BETWEEN THE SPIRAL SHOTS / AVOID THE MARKS | `#f29c79` |
| 3 | MELTDOWN | CORE MELTDOWN | DODGE THE RAM / USE THE GAPS IN THE PULSE | `#ff7188` |

Perk constants (345-346): `PERK_PULL_COOLDOWN=10`, `PERK_PULL_FLASH=.16`, `PERK_PULL_RANGE=71.25`, `TACTICAL_ROLL_SECONDS=.38`, `TACTICAL_ROLL_COOLDOWN=3`, `TACTICAL_ROLL_SPEED=560`. Protection: `INVULNERABILITY_SECONDS=6`, `VEHICLE_ENTRY_PROTECTION_SECONDS=1.5`. Base weapon time `BASE_WEAPON_SECONDS=7`.

`PRIZES` (283-290): toaster $1,000 w22; tv "Color TV" $2,500 w12; dvd "DVD player" $1,250 w12; phone "Smart phone" $1,800 w8; dishwasher $2,200 w7; fridge $3,000 w6; hotTub "Hot tub" $7,500 w3; mower "Lawn mower" $2,000 w7; couch $2,800 w9; knives "Steak knives" $750 w13; car $20,000 w1 rare; gift "Mystery prize" $5,000 w0 (never random). `pickPrize` rolls 0-100 against the weights in that order (weights sum to 100; the toaster fallback is unreachable).

Fixed pickup values: cash $500, gold $1,500, geom $65 (all x prize bonus). Enemy stats used here (`ENEMY_SPECS`, 6297: [hp, speed, radius, value]): grunt [1,67,11,100], runner [1,114,9,150], gunner [3,53,12,300], tank [9,37,18,700], mine [2,37,10,200], jeep [7,92,18,700], helicopter [8,104,18,850], zombie [2,44,11,170], zrunner [2,96,10,240], zbrute [6,34,14,500].

Weapon, vehicle and boost tables: `WEAPONS` 342 (in 3.10), `VEHICLE_STATS` 933-937, `BOOSTS` 940-949.

Sprite and icon data for pickups (drawn by `drawPickup`, 3410): `ICONS` cash/gold/tv/gift/toaster/heart rows 292-299, `prizePalette` and `prizePixels` 301-313 (all 16x16 cells drawn at 2x). Copy verbatim.

## 5. Player-facing text

Banners (`announce(title, caption, voice, seconds, sub)`):
- "MEET THE HOUSE" / "The grand prize has a very large security system." / sub "THREE PHASES / GRAND PRIZE $50,000" (3.6 s).
- "PHASE 1 / HOUSE SECURITY" / "Dodge the twin cannons. Take the weapon drops. Break through all three phases." / sub "SECRET: 90s / NO HITS OR WIPES / ALL PLAYERS 3+ LIVES" (3144).
- "PHASE 2 / ARMOR BREACH" / "Armor is off. Watch the rotating shots and marked strikes." / sub "MOVE BETWEEN THE SPIRAL SHOTS / AVOID THE MARKS".
- "PHASE 3 / CORE MELTDOWN" / "The core is exposed. Step out of the ram path. Use the gaps in the pulse." / sub "DODGE THE RAM / USE THE GAPS IN THE PULSE".
- "THE HOUSE IS DOWN!" / "You broke the bank! The lawyers are on their way."
- "GRAND PRIZE: $50,000" / "The House is down. Take your winnings. Then use the cash-out door." / "ONE LAST GIFT / ONE LAST DOOR" (3155).
- "BACK ON AIR!" / "Our next contestant looks strangely familiar."

Captions: "Bingo! Screen cleared." · "Wipe stored. Press Space to use it." · "N item pulled in." / "N items pulled in." · "Nothing in pull range." · "Pull is ready." · "Invulnerable for S.S seconds. Keep moving." · "Invulnerability duration is zero in Dev Mode." · "Walk it off. Your contract is not done yet." · "A brief pause for a new contestant." · "No more arrivals. Clear the remaining enemies, then use a door." · "Broadcast complete. The grand prize is yours." · "Signal lost. Use a free credit to return to this room." · weapon captions from `pickupSpecialWeapon` (425-440): "<NAME> / S.S seconds.", "<NAME> / No time limit.", "<NAME> / LV n / S.S seconds. Collect it again to upgrade." (or "Maximum upgrade."), "<NAME> / k of 3 specials. Each lasts S.S seconds.", "<NAME> stored. Press Space to throw your equipped special and swap.", "<NAME> moved from inventory.".

Floating text: "SCREEN WIPE!" · "WIPE STORED" · "THROW + SWAP" · "PULL! ×N" / "PULL!" · "PULL READY" · "ROLL READY" · "INVULNERABILITY ENDED" · "INVULNERABLE / S.Ss" / "INVULNERABILITY OFF" · "SHIELD UP" · "BINGO!" · "EXTRA LIFE" · "<PRIZE NAME>  $N" · "$N" · "KEYS INSIDE" · "SHIELD BROKEN" · "CONTESTANT DOWN" · "LAST ENEMIES" · "EJECTED / KEEP MOVING" · weapon labels ("<NAME>", " STORED", " ADDED", " REFRESHED", " / LV n").

On-canvas labels: "INVULN" (invulnerability pickup), "BOARD" and "<n>S" (claimable vehicle), pickup labels "ROCKET", "FLAME", "SPREAD", "RAPID", "LASER", "MINIGUN", "SHIELD", "WIPE".

Accessibility (`#a11yStatus`): "Invulnerability ended." · "Tactical roll ready." · the invulnerability caption · every banner caption · "You won. Total winnings: $N" / "Game over. Total winnings: $N".

End screen (`legacy/index.html` 125 holds the static defaults; `endRun` sets):

| Element | Won | Lost |
|---|---|---|
| `endEyebrow` | BROADCAST COMPLETE | SIGNAL LOST |
| `endHeading` | YOU BROKE THE BANK. | OFF THE AIR. |
| labels (static) | TOTAL WINNINGS · TAKEDOWNS · PRIZES · AIR TIME | same |
| `endRankLabel` | SHOW RATING | THE SHOW IS NOT OVER |
| `endRank` | B · CROWD FAVORITE / S · PRIME TIME / A · MAIN EVENT | "N FREE CREDIT(S) LEFT" |
| `continueBtn` | hidden | "BACK ON AIR · N CREDIT(S)" (shown if N>0) |
| `againBtn` | PLAY AGAIN (primary) | NEW CONTESTANT (secondary; primary when N=0) |
| `endNote` | "All prizes are fictional. The glory is real." | "Continue from this room, or start a new run." |
| new best | "NEW HIGH SCORE · Saved on this device." or "NEW HIGH SCORE · Saved for this session only." | same |

Geometry practice: eyebrow "WARS OF GEOMETRY TEST", heading "GRID CLEARED." / "TRY ANOTHER LINE.", note "Practice only. Scores and player records were not saved.", again "PLAY THE FULL SHOW", rank label "ROOM TEST", rank "NO RECORD SAVED". Dev Mode (6998): eyebrow "MAP TOUR COMPLETE" / "DEV TEST COMPLETE", note "No test scores or player records were saved. " + "Restart to tour all N maps again." or "Open Dev Mode to test another room.", rank label "LOCAL TEST", rank "RECORDS OFF". Co-op: "RETURN TEAM TO LOBBY", "WAITING FOR HOST / N CREDITS", "HOST CONTROLS THE NEXT SHOW", "The host can continue or return the team to the lobby.", notices "P# DOWN / N LIVES LEFT", "P# CLAIMED A SPARE LIFE FROM P# / N LEFT".

Perk descriptions (`STARTING_PERKS` hints, 348-355) and HUD perk status strings (3518-3521: "WIPE n/cap", "STORED: <NAME>" / "STORED: EMPTY", "PULL: S.Ss" / "PULL: READY", "ROLL / INVULNERABLE", "ROLL: S.Ss" / "ROLL: READY", "STARTING PERKS OFF", touch button "USE WIPE", "THROW + SWAP", "PULL", "ROLL", "PERKS OFF", and its aria labels) are owned by the HUD/perk-select areas but describe these actions.

## 6. State

Per run (`state`, created in `resetRun` 1031): `lives` (3), `continues` (2), `usedContinues`, `deathTotal`, `deathWait`, `score`, `kills`, `prizes` (items collected), `shots`, `hits` (never read), `chain`, `chainT`, `mult`, `extraAt`, `nukes`, `nukeCD`, `pullCD`, `pullT`, `pullReadyT`, `perk`, `encounter`, `spawnT`, `spawned`, `supplyT`, `waveDrop`, `bonusValue`, `caption`, `captionT`, `banner`, `shake`, `flash`, `freeze`, `win`, `devTest`. In co-op `lives`, `nukes`, `nukeCD`, `perk`, `pullCD`, `pullT`, `pullReadyT` are per player (swapped in and out by `coopSwitch`, list `coopPersonal` 3567).

Per player (`p`): `x, y, r` (10; 18 in a vehicle), `aim`, `weapon`, `weaponT`, `weaponMax`, `weaponLevel`, `weaponSlots[{type,t,max,fireT}]`, `storedWeapon`, `storedWeaponT`, `storedWeaponMax`, `fireT`, `invuln`, `invulnerabilityT`, `invulnerabilityMax`, `shield`, `deadT`, `rollCD`, `rollT`, `rollAim`, `vehicle` (`{type, hp, maxHp, ttl, entryInvulnT, entryInvulnMax, vx, vy, heading, aim, x, y, walk, flash, hit, shootT}`), `inkOriginal`, `themeOriginal`, `hOriginal`, `lifeMs`, `record`, `bonuses`, `giftBonus`; co-op: `pid`, `connected`, `outSince`, `outSerial`, `lives`.

Per enemy (fields this area reads or writes): `id`, `type`, `hp`, `maxHp`, `baseHp`, `hpScale`, `r`, `value`, `hit`, `spawn`, `dead`, `killedBy`, `creditPid`, `credited`, `claimRolled`, `claimable`, `claimT`, `lock`, `tell`, `burnT`, `burnTick`, `burnDmg`, `burnOwner`.

The House (`boss`): all fields listed in 3.2; this area writes `hp`, `hit`, `phase`, `phaseT`, `transitionT`, attack timers and tells, `sweepAngle`, `damageFxT`, `dead`, `deathT`.

Shots: player `bullets[]` (fields in 3.10 and `tossed`: `weaponKind`, r 10), `shotLines[]` (max 12), `flames[]` (max 160). Pickups: `pickups[]` (`id, type, x, y, t, max, bob, collected`). Explosions `{x,y,r,t,max,color,shock}`.

Per room: `state.encounter` (`id, elapsed, duration, pending[{side}], warningT, closed, surge, target, initialCount`, schedule `next[]`, `queue[]`); door `warn` and `timer`; `roomRecord(id)` fields written here: `wipes`, `prizes`, `damageHits`, `deaths`, `continues`, `livesAtDefeat` (House), plus `kills`, `chain`, `vehicles`, `air`, `fire` via `creditEnemy`.

Survives between rooms: lives, continues, score and counters, perk and its wipes and cooldowns, weapon inventory (equipped gun and its time, reserve, slots, level), shield and all protection timers, hit grace, a boarded vehicle (moved to the entry door), abandoned rides (each tied to its room), bonuses, room records. Reset on entering a room: enemies, bullets, pickups, effects, boss, encounter. Themed rooms stash and restore the perk inventory (`themePerkTransition`); The House resets the weapon to spread.

## 7. Controls and input

- Perk action: Space (keydown, not repeat, mode play; 8850); gamepad buttons 4 or 5 (bumpers, not in Halo) or 6 (left trigger), edge-triggered inside `inputVector` (8911-8912); touch button `#touchPulse` (pointerdown, and keyboard-click; disabled when `canUsePerkAction()` is false); a co-op guest's `perk` action message; Halo's `perk` action. Co-op with no lives left: the same input claims a spare life.
- Roll direction: current movement (WASD, left stick >.2, touch move stick); else aim.
- Firing (read by `updatePlayer`, 2861-2864): arrows or IJKL (fire in that direction), mouse aim with button held, touch aim stick (auto-aim assist when enabled), right stick >.26 or right trigger (button 7). Firing only in combat, boss, intro, bossIntro, and never while rolling.
- Vehicles: board by touching a claimable vehicle; leave with E (8850), gamepad button 1 (8941), or the touch action slot (`arcadeAction`, 7167).
- End screen: continue button, again button; Enter (8795-8796) or gamepad Start (8839) run `menuDefaultAction` (8754-8763), which presses Continue when it is visible, else Again.
- Co-op, out of lives: the perk input (Space, touch, gamepad 4/5/6 polled even while out at 8936-8937) claims a spare life.
- Wipe from a pickup needs no input.

## 8. Sounds and voice lines

Sound effects (recipes in `Sound.play`, 139; synthesized, no files):

| Name | When (this area) |
|---|---|
| `warning` | House start; each phase change |
| `nuke` | wipe detonation |
| `power` | wipe stored; throw and swap; pull; pull ready; weapon, shield, heart, invulnerability pickups; vehicle keys inside |
| `click` | roll starts |
| `shield` | invulnerability pickup ends; shield breaks |
| `cash` | any valued pickup |
| `hit` | enemy or House damaged; player's vehicle hit |
| `death` | life lost |
| `minigun`, `flame`, `rocket`, `laser`, `shot` | each trigger (rate-limited: minigun/shot 47 ms, laser 70 ms, flame 80 ms) |
| `boom` | non-quiet explosions (vehicle death, eject) |
| `board` | boarding (2808, vehicle code) |
| crowd | House defeated |

Voice (announcer cues and host lines; the voice scheduler lives in `Sound.say`, 157-191, and `pumpVoice`, 203-228):
- `boss` ("Good luck! You'll need it!") at House start; `phase2` (voice file, no caption text) at phase 2; `warranty` ("That voids the warranty!") at phase 3; `win` ("Big money! Big prizes! I love it!") at House defeat and on winning; `luckNeed` on continue.
- `nuke` ("Bingo!", priority 7, repeatable) on every wipe.
- `death` (crowd cheer clip, caption "Crowd cheers.", priority 8, repeatable) on each life lost; `finishDeathVoice` lets only it finish on game over.
- When a voice clip starts, its text replaces the caption for the clip's length plus 1 s (222-226), so e.g. "Bingo! Screen cleared." becomes "Bingo!". Priority 1 lines are dropped when anything else is speaking or queued, within 1.25 s of the last line ending or 3.8 s of its start, or within 10 s of the same clip; `force` raises priority to at least 2.
- `powerup` ("Yeah!" / "Woo!" alternating, priority 4) on weapon, shield, heart and invulnerability pickups.
- Prizes: car → host line `bigPrizes` (forced); others → host line from pool `prizes` (dollar, bigMoney, bigPrizes, loveIt, killerDeal, expense; deck shuffled), else cue `prize`.
- `boardReady` ("The keys are in it! Take the ride!") when a vehicle becomes claimable; `boarded`, `vehicleLost` in the vehicle code.
- Streak lines every 11 kills (via `creditEnemy`).

## 9. Drawing

Layers: floor, then units (player drawn with protection rings under the sprite), shots, effects, floating text; screen flash and shake applied at render (3487, 3500).

- Tactical roll (`drawTacticalRoll`, 1159-1168): replaces the player sprite while `rollT>0` (every room's player drawer calls it first). Colour: Paint `#29dac9`, co-op the player colour (`COOP_COLORS`: `#6ef1d2`, `#ff91ba`, `#9fbdff`, `#ffd766`), else `#ffcf32`. Rotated to `rollAim`: three trail ellipses (radii 13 and 10) at x = -30, -20, -10 with alpha .12, .24, .36; then a spin of 1.5 turns over the roll: body ellipse (radii 14 and 11) in the colour with a 3 px `#11172b` outline; head circle r6 at (5,-5) `#ffe2a8` outlined; arc r19 from .2 to 4.8 rad, `#fff8cf`, 2 px.
- Timed protection (`drawTimedProtection`, 1193-1212): nothing if dead or unprotected. Centre y offset 0 (neon rooms), -5 (vehicle) or -3; radius 44 (helicopter), 37 (other vehicle), 25 (neon), 29 (on foot); additive blending in neon rooms (Geometry, Robotron). Each timer is a ring: fill alpha .07, full outline alpha .28 width 1, and a progress arc from 12 o'clock clockwise (fraction of time left), alpha .95, width 2.5. Entry protection: cyan, radius +5 when both show. Pickup invulnerability: gold, plus 4 stars (r 3.4, `#ffe9a8`) on the ring turning at 0.9 rad/s.
- `drawProtectionStar` (1189-1192): 5-point star, inner radius .44 r, first point up; fill at 20% of the current alpha, outline 1.7 px, round joins.
- Invulnerability pickup (1213-1217): gold glow r25 alpha .13; dark box 34x34 `#17252e`; gold 2 px frame 32x32; star r11; "INVULN" pixel text size 1 under it (y+23).
- Other pickups (`drawPickup`, 3410): bob ±3 px at 4 rad/s, blink in the last 3 s; weapons/shield/wipe in a framed tile with a drawn icon and label; prizes and money as `ICONS` sprites at 2x with a shine glint.
- Hit grace blink: player sprite skipped on alternate 1/18 s frames when `invuln>0` and no timed protection (3165).
- Shield bubble: cyan ellipse and three orbiting squares (3165).
- Tossed weapon (3454): spinning bar 22x8 in the weapon colour with a 7x5 grip `#b7c9bc`, rotating at 12 rad/s.
- Minigun tracers: `#f6e3a0` 1 px at alpha up to .45 (3299). Flames: layered squares growing with age (3300-3304); burning enemies show two flickering flames (3306).
- Wipe shock ring: ring radius grows to 1000 over .8 s, alpha (1-f)*.7, width 14*(1-f) (3470). Pull (perk C): for the flash time, a filled circle `#69e3d1` alpha .18f at the pull range, a ring `#dfffe6` 4 px alpha .95f at the range and a cyan 2 px ring alpha .65f at range-5 (f = pullT/flash). When the pull recharges, a "ready" double ring for 2.2 s: f = pullReadyT/2.2, radius `24 + (1-f)*34 + sin(clock*10)*3` (it grows from 24 to 58 while fading), cyan 3 px plus `#dfffe6` 1 px at r+9, alpha .35+.35f (3456-3468). Only drawn for perk C, in play, alive.
- Claimable vehicle: cyan ground ellipse 33x16 alpha .16, pulsing ring r29±2 at 5 rad/s, "BOARD" on a dark tag `#07211fed`, seconds left in `#b6ffdb` (3199-3203).
- Effects off (`fx=false`, saved setting, default off with reduced motion): no screen shake or flash; the invulnerability stars stop turning. Particle counts follow `fx.particles`. Everything else draws the same.

## 10. Tuning

`dv(key, default)` returns the Dev Mode value only in a local solo Dev session (`dev.active && !coop.running`), else the default. Schema entries (6296-6559 unless noted): tab / group, label, range, step, unit, when applied.

| Key | Default | Tab / group | Label, range, step, unit, when |
|---|---|---|---|
| `ability.wipeCapacity` | 1 | player / A · Wipe Pocket | Wipe capacity, 1-10, 1, wipes |
| `ability.wipeCooldown` | .8 | player / A | Time between wipes, 0-30, .1, s, next use |
| `ability.wipeDamage` | 30 | player / A | Wipe damage to enemies, 0-10000, 1, HP |
| `ability.wipeBossDamage` | 95 | player / A | Wipe damage to the House, 0-10000, 1, HP |
| `ability.wipeProtection` | 1.1 | player / A | Protection after a wipe, 0-30, .1, s |
| `ability.throwDamage` | 9 | player / B · Two-Gun Act | Thrown weapon damage, 0-1000, .5, HP |
| `ability.throwSpeed` | 520 | player / B | Thrown weapon speed, 20-1600, 10, units/s |
| `ability.throwLife` | .95 | player / B | Thrown weapon flight time, .1-5, .05, s |
| `ability.pullCooldown` | 10 | player / C · Pull | Pull cooldown, 0-120, .5, s |
| `ability.pullRange` | 71.25 | player / C | Pull range, 5-1200, 5, units |
| `ability.pullFlash` | .16 | player / C | Pull flash time, .05-1, .01, s |
| `pickup.invulnerabilitySeconds` | 6 | player / Invulnerability pickup | Invulnerability pickup duration, 0-120, .5, s, next pickup |
| `pickup.invulnerabilityDrop` | .015 | player / Invulnerability pickup | Invulnerability drop chance, 0-1, .005, next defeat; help: "0.015 means a 1.5% chance per defeated enemy. This is separate from other drops. Wipes and chain reactions do not drop this item." |
| `player.shieldSeconds` | 12 | player / Player settings | Shield pickup duration, 0-600, .5, s |
| `player.respawnInvuln` | 3.8 | player / Player settings | Invulnerability after a life is lost, 0-30, .1, s |
| `player.damage` | 1 | player / Player settings | Weapon damage multiplier, 0-20, .1, x |
| `player.fireRate` | 1 | player / Player settings | Weapon fire frequency, .1-8, .1, x |
| `player.god` | false | quick / Test controls | Invulnerable player |
| `vehicle.band` | 2 | player / Vehicles | Boarding health threshold, 1-20, 1, HP |
| `vehicle.chance` | .10 | player / Vehicles | Boarding chance, 0-1, .05 |
| `weapon.<id>.interval` | `WEAPONS.rate` | weapons / per weapon | Time between shots, .02-3, .001, s |
| `weapon.<id>.baseDamage` | `WEAPONS.damage` | weapons / per weapon | Base damage, 0-200, .01, HP |
| `weapon.<id>.damage` | 1 | weapons / per weapon | Damage multiplier, 0-20, .1, x |
| `weapon.<id>.speed` | rocket 410, laser 880, else 680 | weapons (not flame/minigun) | Shot speed, 40-1800, 10, units/s |
| `weapon.<id>.life` | 1.7 | weapons (not flame/minigun) | Shot flight time, .1-8, .1, s |
| `weapon.spread.pellets` | 5 | weapons / Spread | Shots per burst, 1-15, 1 |
| `weapon.spread.angle` | .26 | weapons / Spread | Half spread angle, 0-1.5, .01, rad |
| `weapon.minigun.range` | 0 | weapons / Minigun | Ray length (0 = full arena), 0-3000, 10 |
| `weapon.flame.range` | 172 | weapons / Flame | Flame range, 20-500, 5 |
| `weapon.flame.angle` | .34 | weapons / Flame | Half cone angle, .05-1.4, .01, rad |
| `weapon.flame.burn` | 1.65 | weapons / Flame | Burn duration, 0-15, .05, s |
| `weapon.flame.burnDamage` | 2.4 | weapons / Flame | Base burn damage, 0-200, .1, HP/s |
| `weapon.flame.burnPower` | 1 | weapons / Flame | Burn damage multiplier, 0-10, .1 |
| `weapon.flame.bossDamage` | .95 | weapons / Flame | Base damage to the House, 0-200, .01 |
| `boss.phaseBreak` | 1.8 | boss / Attack timing | Pause between phases, 0-10, .1, s |
| `boss.hold` | false | boss / Boss fight | Hold current phase and prevent defeat |
| `room.house.gun` | rocket | rooms / The House | First weapon supply (choice of guns), restart room |
| `spawn.stop` | false | quick / Test controls | Pause enemy arrivals and wave timer |
| `spawn.freezeClock` | false | rooms / Arrival controls | Wave timer does not advance |
| `spawn.rate` | 1 | rooms / Arrival controls | Arrival frequency multiplier, .1-8, .1 |
| `spawn.surge` | true (plan) | rooms / Arrival controls | Enable timed enemy surges |
| `spawn.warning` | .5 (plan) | rooms / Arrival controls | Group warning time, .1-3, .05, s |
| `gnt.breakableFood` | true | gauntlet / Vitality, food and potions | Player shots can destroy food |
| `gnt.holdKing` | false | gauntlet / Dungeon tests | Do not let the Hollow King die |
| `tilt.shotImpulse` | 140 | tilt / Steel balls and magnet (5407) | Push from player shots, 20-500, 10, units/s |

Read by closely related code (same features): `boss.adds` (true), `boss.addCount` (1, .25-4), `boss.addRate` (1, .1-8), `boss.addDuration` (90, 0-600), `room.house.supply` (10, .5-120), `spawn.supplies` (true), `room.<id>.supply` (11.5), `room.<id>.seconds|low|high|cap|burst|interval|mix|doors` (per `ENCOUNTERS`), `boss.hp` (850, 3-50000), `test.healthScale` (1, 1-4), `boss.startPhase`, `vehicle.armor` (1, 1-20), `vehicle.time` (60, 1-600), `vehicle.entryProtection` (1.5, 0-30), `weapon.<id>.seconds` (7, .1-600), `weapon.durationScale` (1), `weapon.rocket.blast` (61, 5-240), `weapon.laser.pierce` (true), `player.magnet` (1), `player.infiniteWeapon`, `player.infiniteAbility`, `inspect.damageNumbers`, `fx.particles`, `sim.freezeAI`.

## 11. Interactions

11.1 Calls out: `makeFloor`, `paintRoomFloor`, `placeAtEntry`, `resetWeaponInventory`, `pickupSpecialWeapon`, `weaponTime`, `syncTripleLoadout`, `specialistLevel`, `specializationScale`, `extraSpreadPellets`, `bonusValue`, `prizePayout`, `currentPerk`, `selectedPerk`, `startingPerksEnabled`, `coopHealthScale`, `announce`, `hostLine`, `pickHost`, `audio.play/say/crowd/stopVoice/finishDeathVoice/init`, `floatText`, `floatDamage`, `spark`, `explode`, `decal`, `geoParticle`, `addScore`, `creditEnemy`, `spawnEnemy`, `chooseRoomEnemy`, `roomDef`, `roomSpawnPlan`, `devProfile`, `roomScheduleStep`, `roomRecord`, `recordBump`, `recordCheckpoint`, `recordSync`, `save`, `updateHUD`, `setOverlay`, `clearInputs`, `leaveVehicle`, `rayWallDistance`, `rayCircle`, `playerMuzzle`, `inputVector`, `arcadeInputBlocked`, `randomGun`, `pickPrize`, `money`, `timeString`, `$` (DOM).

11.2 Room hooks called from here (each becomes a room-contract hook): collect `gCollect`, `hCollect`; damage filters `rDamageFilter`, `tDamageFilter`, `gDamageFilter`, `geoFrontShield`, damage replacements `xDamageEnemy`, `hDamage`, `geoHit`; enemy death `hDeath`, `rEnemyDeath`, `tEnemyDeath`, `gDeath`, `geoEnemyDeath`; player hit `hAbsorbHit`, `gAbsorbHit`, `xPlayerDeath`; placement `gSafe`, `hSafe`, `hPlayerInit`, `xRescuePlayer`; weapons `inkFire`, `hFire`, `rFire`, `gFire`, `xWeaponFire`, `xRayImpact`; ray/cone extras `gVisible`, `xVisible`, `gBreakFood`, `rClearShot`, Tilt balls, Geometry snake tails; perk B in Halo `hThrowSwap`; Halo grenades clear.

11.3 Called by: `enterCircuitRoom` (`startBoss`, `endRun(true)`), `startWave` (`startEncounter`), `update` (`updateEncounter`, `supply`, `endRun(false)`), `updatePlayer` (`updateTimedProtection`, `firePlayer`, `grantInvulnerability`), `updateItems` (`collect`), `updateBullets` and `splash` (`damageEnemy`, `damageBoss`), `updateEnemies` (burn `damageEnemy`), `updateBoss` and hazards and every enemy contact (`hitPlayer`/`hurtPlayer`), themed rooms (`hurtPlayer`, `damageEnemy`, `spawnPickup`, `collect`, `drawTacticalRoll`, `drawTimedProtection`, `drawProtectionStar`, `timedProtection`), HUD (`canUsePerkAction`, `wipeCapacity`, `incomingSeconds`, `hostileCount`, `timedProtection`), input handlers (`usePerkAction`), co-op message handler (`usePerkAction`, `useNuke`), Dev Mode (`damageBoss` defeat button 6715, `wipeCapacity`, `weaponBaseDamage` readouts 6802, spawn/collect pickups 6733-6734), end-screen buttons (`continueGame`, `startGame`).

11.4 Globals read or written: `state`, `p`, `enemies`, `bullets`, `enemyBullets`, `pickups`, `particles`, `decals`, `hazards`, `explosions`, `flames`, `shotLines`, `boss`, `doors`, `circuit`, `coop`, `dev`, `best`, `storageOK`, `geoPractice`, `fx`, `clock`, `uid`. Co-op runs every per-player function inside `coopWith(q, fn)`, which swaps the global `p` and the per-player `state` fields; the rewrite should pass the player explicitly.

11.5 Runtime replacements of functions in this area:
- `hitPlayer` (4579), `useNuke` (4580), `startBoss` (4588), `continueGame` (4597-4603), `endRun` (4605): co-op wrappers over `coopBase` (3536).
- `startBoss` (6995-6996) and `endRun` (6997-6998): Dev Mode wrappers.
- `endRun` (9353): room editor wrapper (`roomEditorHUD`).
- `update` (6986-6990): Dev wrapper refills wipes and clears wipe/pull cooldowns each step with `player.infiniteAbility`, holds `weaponT` with `player.infiniteWeapon`.
- `updateItems` (4566-4573), `updatePlayer` (4556-4562), `updateBoss` (4565), `placeAtEntry` (4583-4587, revives out players on room entry with `grantInvulnerability`): co-op wrappers that change who collects, who is hit and who is aimed at.
- `devApplyLive` (6604) clamps `state.nukes` to `wipeCapacity()`.

## 12. Bugs, oddities and rebuild improvements

Bugs and oddities (provable from the code):
1. Pull's reach falls below the passive magnet once the player's "PULL RANGE" bonus reaches +.30 (a tier-2 gift, or two tier-1 gifts): `pickupRange` = 55 x (1+magnet bonus) (386), +.30 (948) makes it 71.5, but perk C's pull range is a fixed 71.25 (1142). A tier-1 gift alone (+.20 → 66) stays under it. The pull still collects instantly, but it no longer reaches anything the magnet does not already draw in. Fix: pull range = max(71.25, magnet range) x a perk factor, or scale 71.25 by the magnet bonus.
2. End screen tells an out-of-credits player to continue: the caption "Use a free credit to return to this room.", rank label "THE SHOW IS NOT OVER" and note "Continue from this room, or start a new run." ignore `state.continues` (1332). Only the rank ("0 FREE CREDITS LEFT") and the hidden button differ.
3. Collecting a `nuke` with a free pocket slot stores it but still floats "BINGO!" at the item (1238) next to "WIPE STORED".
4. `state.prizes` and `roomRecord().prizes` count every pickup (weapons, shields, cash), yet the end screen labels it "PRIZES" (1228).
5. Shot statistics are inconsistent: spread counts one shot per pellet, minigun and flame one per trigger, while hits count per enemy touched, so the (currently unused) `state.hits` can exceed shots. `state.hits` is never read.
6. A pending spawn group is discarded when the cap is reached during its warning (1479-1480): the warned doors light up and nothing arrives. Geometry splitters can raise `live` during a warning, so this happens in play.
7. The House reinforcement window counts phase-break time (`combatT` increments before the transition return, 2994-2995), while `addsT` does not.
8. `enterHousePhase` aims `sweepAngle` at the global `p` (1295); in co-op that is whichever player's context was active, not the nearest.
9. Thrown-weapon damage ignores `player.damage` and weapon multipliers (1141), while Halo's throw includes `player.damage` but not the damage bonus (6234). Pick one formula.
10. Wipe damage differs by mode: solo deals 30, co-op `max(30, hp+1)` (always lethal). With Dev team-health scaling a solo wipe leaves tanks alive. State the rule once ("a wipe kills every ordinary enemy").
11. A wipe during `bossIntro` counts as a wipe for the House secret (fails it) but cannot damage the House (1139).
12. A shield pickup can lower an existing shield above the cap: `min(max(20, 12), max(shield, 12))` cuts a 30 s Dev shield to 20 (1237).
13. `NON_PRIZE_PICKUPS` (3066) is defined but never read. (Correction: `heart` pickups do spawn outside Dev Mode: the Sanctuary lounge places one at (380,410) with TTL 9999, next to an invulnerability star at (480,410) and a shield at (580,410) (2641). They are otherwise only in the Dev pickup tool, 6733.)
14. Dead branches: perks are disabled in all themed rooms, so `p.xLeap` (1146), the Star Drift velocity reset (1156), the Halo perk-B branch (1148, 1151, `hThrowSwap` 6234) and the Halo grenade clear in `detonateWipe` can never run from a perk action.
15. `updatePerkTimers` returns early in themed rooms, so wipe, pull and roll cooldowns freeze there and resume afterwards.
16. `burnDmg` only ever rises (`max`), so a later weaker flame keeps the earlier stronger burn rate.
17. Continuing places the player at a fixed (480,408) with no safe-spot search (respawn uses one): in the House fight the boss's reachable area (y up to 397, radius 56) overlaps that point; only the 6 s protection saves the player.
18. Level-1 rapid-fire barrel alternation uses the shared `state.shots` parity, so in co-op one player's shots flip another's barrel.
19. Projectile hits test only the end point of each step: a laser moves 14.7 units per step against a 12-unit hit radius on a runner, so glancing shots can pass through; faster Dev speeds tunnel outright.
20. The `phase2` voice has no caption text (not in `HOST_LINES`, so the job text is `''`), unlike every other host line. `pumpVoice` only replaces the caption when the text is non-empty (221-226), so the phase-2 banner caption stays; the spoken line simply has no subtitle (an accessibility gap, not a blanked caption).
21. Perk B has no phase check: a throw during door travel or in a prize room swaps weapons but the thrown gun never flies (13.3). Picking up the gun you already hold stores a duplicate instead of refreshing it (13.3).
22. Co-op continue puts P2 (pid 1) on the host's spot, (480,408), and clears enemies only around the host (13.7).
23. In co-op every automatic supply lands near the host, and the House's shield supply checks only the host's shield (13.7).

Improvements for the rebuild (keeping every feature and the show's spirit):
- One per-player "protection" record with typed sources (hit grace, pickup star, vehicle entry, shield, roll, phase break) and one `isProtected(player)` query; emit an event when each ends.
- Move `nukes`, cooldowns and pull state onto the player; delete the `coopSwitch` swapping.
- Named RNG streams for drops, vehicle claim rolls, spread extra pellets, rapid jitter, supply placement and prize picks; presentation streams for pickup bob and flame particles.
- Swept (segment) collision for projectiles, reusing the minigun's ray tests.
- Weapons as data rows: pattern (hitscan, cone, projectile fan, parallel beams, alternating barrels), per-level effects and tuning, so perks E and F and Dev tuning read one table.
- Wave pacing as a pure function of (profile, plan, elapsed, live count) returning spawn orders and door warnings; re-queue capped pending items instead of dropping them.
- Make the House a plug-in room (per the rewrite map) that owns reinforcements, phases, supplies and the jackpot, and receives damage through the shared damage pipeline with its boundary clamp.
- Clear, honest end screen when out of credits ("THAT'S THE SHOW" rather than "NOT OVER"), and count "prizes" as prizes only (show items separately if wanted).
- Show the boardable-vehicle chance to players once (a host line already exists) and let the claim window scale with team size.

## 13. Verifier additions

Independent check against `legacy/js/game.js` (range 1135-1499 plus the related lines in section 2). Numbers confirmed as written include: the House object literal and entry pickups; `enterHousePhase` timers, explosions and 2.15 s grace; `damageBoss` boundary clamp and death sequence; every `ENCOUNTERS` row; room door patterns and cycles; the classic drop table thresholds; vehicle claim roll (band 2, chance .10, `claimT` 14); wipe numbers (30 / 95 / .8 / 1.1); throw (520, .95, 9, r10); pull (71.25, 10, .16); roll constants; `WEAPONS`, `PRIZES`, `HOUSE_PHASES`, `BOOSTS`; hit/shield/death numbers in `hitPlayer`; end-screen strings and rank rules; schema ranges in section 10. Corrections were made in place (roll distance, blink rate, supply skip list, King clamp condition, Halo invulnerability drops, pacing rhythm example, `ENEMY_SPECS` line, pull-ready ring, bugs 1, 13 and 20). The items below were missing.

### 13.1 First weapon supply per room

`startWave` sets `supplyT=2.5`, `waveDrop=false`; the first automatic supply is `roomDef().gun || 'rapid'` (Dev: `room.<id>.gun`, applied through `roomDef`, "Restart room"), later ones `randomGun()`. The same gun is dropped near the player at wave start (TTL 45).

| Room | Gun | Room | Gun |
|---|---|---|---|
| money | minigun | fanclub | spread |
| motor | rapid | garage | rapid |
| dead | flame | coldstore | flame |
| rotor | minigun | hangar | minigun |
| cross | laser | offcamera | laser |
| furnace | flame | coldfeed | flame |
| last | rocket | sponsors | rocket |
| geometry | spread | house | rocket (`room.house.gun`, entry pickup only; House supplies are always `randomGun()`) |

### 13.2 Freezes and early returns that change timing

- `updatePlayer` returns at once when `state.lives<=0` (not demo): during the solo `deathWait` (and for out co-op players) timed protection, `fireT`, `invuln`, `shield` and weapon time do not tick.
- `updateBoss` returns at once with `sim.freezeAI`; `combatT` and `addsT` then freeze too, so reinforcements pause. In co-op `updateBoss` runs inside `coopWith(coopNearest(boss))`.
- `devSetBossPhase` (6617) also sets `x=480, y=178, t=0, combatT=0, addsT=9, shotT=.8` (not .9/1), `sweepAngle=0`, clears the banner, enemy bullets and hazards, so the "PHASE 1" banner and the reinforcement clock restart. `test.skipIntro` defaults to true, so in Dev Mode the House intro is skipped by default.
- `coopLiving()` returns `[p]` in solo even when the player is dead, so phase-break and defeat grace (`invuln`) are written regardless.

### 13.3 Perk B details

- Neither `canUsePerkAction` (B branch) nor `throwEquippedWeapon` checks the phase. A throw is allowed in `transition` (bullets are not updated and the next room clears them, so the swap happens and the thrown gun does nothing), and in `bonus`/`secretBonus`/`bonusEnd`/`bossDeath` the thrown gun hangs in place (drawn spinning) because `updateBullets` does not run there.
- `pickupSpecialWeapon` stores into an empty reserve whenever a non-blaster special is equipped, even if the pickup is the same weapon: picking up a second ROCKETS while holding rockets stores a duplicate instead of refreshing the timer.

### 13.4 Burn details (flame)

- `burnTick` starts at 0 (`spawnEnemy`), so the first burn tick lands on the next enemy update after ignition, then every .2 s. `burnTick` is never reset afterwards, so a re-ignited enemy continues the old cadence.
- Each flame hit overwrites `burnT` (not `max`), so a lower-level flame can shorten an existing burn, while `burnDmg` only rises (bug 16).
- Flame particles also carry `seed: Math.random()`, which no drawer reads (classic 3300-3305, Geometry 880); drop it or use it for flicker.

### 13.5 Projectile details (`updateBullets`, `splash`)

- Rocket end-of-life splash point is clamped to x 65-895, y 75-482.
- A projectile can hit an enemy and the House in the same step; each hit event does `state.hits++` (even in the demo). Non-rocket House hits add a `#ffc59a` spark (5, 90) and record `'boss'` in `hitIds` (a rocket touching the House just splashes), so a piercing laser damages the House once per shot.
- `splash(x,y,r,dmg,owner)`: non-quiet `explode(x,y,r)` (visual and `boom`), clears Robotron enemy shots within `r+shot.r`, pushes free Tilt balls 240 units/s away with charge +1 (max 3) and sets their owner, damages enemies within `r+e.r` (Gauntlet: only with line of sight, `gVisible`) with `kind='normal'`, and the House within `r+56`. Star Drift uses `xSplash`.
- Weapon sounds share one throttle timestamp (`Sound.lastShot`) across minigun, flame, shot and laser, so in co-op one player's firing can suppress another's shot sounds. Rockets are not throttled.
- Level-1 rapid fire does not alternate barrels in the title demo (`state.shots` only counts outside the demo).

### 13.6 Vehicles

- `boardVehicle` credits the vehicle as a kill (`creditEnemy`: kill count, chain, score at the current multiplier), `recordBump('vehicles')`, cyan spark (25, 130), `p.fireT=0`, and moves the player onto it. A scrapped vehicle (claim timer out) is credited too. A claimable vehicle is therefore scored exactly once, whichever happens.
- Vehicle life (`ttl`) ticks in `updateExpansion` every play step (including intermission and door travel) unless `vehicle.freezeTimer`; at 0 the player is ejected. `leaveVehicle` also sets `entryInvulnT=0` and `p.fireT=.16`; on a voluntary exit it leaves an abandoned ride (float "ON FOOT / TIMER RUNS", sound `click`) that explodes (r46) when its timer ends if the player is in that room.

### 13.7 Co-op specifics missing above

- Automatic supplies (combat and House) are placed around the global `p`, which is the host during `update`, and the House's extra shield supply checks only the host's shield (`p.shield<1`).
- The door camping guard in `encounterDoor` measures only the host's distance.
- Co-op continue (4597-4603) places other players at `480+(pid-1)*38, 408`; pids are 0-3, so P2 (pid 1) lands exactly on the host at (480,408). Only enemies within 160 of the host's spot are removed, guests' Gauntlet vitality is not refilled, and Star Drift rescue runs only for the host. Guests also get `nukeCD=0`; the host does not.
- Co-op `useNuke` wrapper: a client sends `coopAction('bomb')`; the host runs `coopBase.useNuke(false)` as that player (3872).

### 13.8 Missing tuning keys

| Key | Default | Where | Schema |
|---|---|---|---|
| `room.<id>.gun` | room's gun | `roomDef` (2533): first combat supply and wave-start drop | rooms / per room, "First weapon supply", choice, Restart room |
| `spawn.override` | `'room'` | `chooseRoomEnemy` | rooms / Arrival controls, "Enemy mix override", Next spawn |
| `vehicle.freezeTimer` | false | `updateExpansion` | player / Vehicles, "Vehicle timer does not decrease" |
| `sim.freezeAI` | false | `updateBoss` early return | quick / Test controls, "Freeze enemy and boss behavior", Live |
| `test.skipIntro` | true | Dev `startBoss` wrapper | quick / More start options, "Skip room and boss introductions", Next room |
| `player.infiniteAbility` | false | Dev `update` wrapper | "Unlimited wipes and no pull cooldown" (does not clear the roll cooldown) |
| `player.infiniteWeapon` | false | Dev `update` wrapper, `tickSpecialWeapons` | "Weapon timers do not decrease" |
| `room.<id>.low/high/cap/burst` | `ENCOUNTERS` | `devProfile` (6585) | low/high 1-150, cap 1-200, burst 1-30; low/high/burst are clamped to cap, high to at least low |

### 13.9 Small text and position details

- Float y-offsets: "SHIELD BROKEN" y-28 (size 1), "EJECTED / KEEP MOVING" y-40, "ON FOOT / TIMER RUNS" y-32, vehicle label y-45, "x<N> CASH" y-44 (size 2, on multiplier change, sound `cash`), "EXTRA LIFE" from score y-38 (size 2, caption "A new life. The show must go on." 4 s).
- The `powerup` voice after weapon, shield, heart and invulnerability pickups is requested with `force=true`.
- `announce()` always forces its voice, sets `captionT = max(duration+2, 5)`, writes the caption to `#a11yStatus`, and sets `hostQuiet` so unforced host lines wait until `duration+1` s have passed.
