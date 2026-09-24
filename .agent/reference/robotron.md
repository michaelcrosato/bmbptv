# Robotron / Last Human: rebuild reference

Source: `legacy/js/game.js` (read-only). Line numbers below are legacy lines. Core range 5428-5765; dev schema entries live inside it (5734-5745) and are registered from the 6296-6559 block (`rDevSchema()` call at 6548).

## 1. Purpose

A themed plug-in room modelled on Robotron 2084: five full-screen waves of robots in one arena; the player rescues wandering humans by touching them while Hulks crush them and Brains convert them.
Rescues pay escalating cash, charge a room-wide EMP (the T action) and briefly overdrive the pulse rifle. Clearing every killable robot opens a short safe rescue window before the next wave.
After wave 5 the room clears normally (gift, exits) and a perfect, EMP-free rescue of all 37 humans unlocks the secret room THE HUMAN SANCTUARY.

## 2. Line index

| Sub-feature | Legacy lines | Notes |
|---|---|---|
| Header comment | 5428-5429 | "The co-op host owns humans, conversion, and EMP." |
| `R_SPECS` enemy stats | 5430 | `[hp, speed, radius, value]` per type |
| `R_NAMES` dev names | 5431 | |
| `R_COLORS` | 5432 | used for bursts, glow, spawn box, pips |
| `R_WAVES` five waves | 5433-5439 | copy verbatim (names, hints, humans, type counts, key order matters) |
| `rLocal` presentation state | 5440 | bits, rings, pad edge, sprite cache |
| Small helpers | 5441-5446 | `isRobotron`, `rState`, `isREnemy`, `rLiving`, `rActiveCount`, `rNotice` |
| `rInit` room state | 5447-5451 | starting values, returning-room restore |
| `rStart` | 5452-5456 | entry: positions, wave 1 |
| `rSafeSpot` | 5457-5467 | spawn placement scoring |
| `rInitEnemy` | 5468 | per-enemy fields |
| `rSpawn` | 5469-5472 | enemy creation with warmup |
| `rHuman` | 5473-5476 | human creation |
| `rWave` | 5477-5494 | wave setup, supplies, banner |
| `rRescue` | 5495-5501 | rescue scoring, EMP charge, overdrive |
| `rConvert` / `rRestore` | 5502-5512 | Brain conversion, Prog kill frees human |
| `rEMP` | 5513-5521 | T action |
| `rRing` / `rBurst` / `rFX` | 5522-5529 | effects |
| `rDamageFilter` | 5530-5537 | spawn immunity, Hulk push |
| `rEnemyDeath` | 5538-5544 | death burst, Prog restore, Brain release, drops |
| `rEmit` | 5545-5549 | enemy shot creation |
| `rEnemyUpdate` | 5550-5595 | all robot AI |
| `rShotStep` | 5596-5608 | cruise homing, shell bounce, Hulk shields |
| `rClearShot` / `rBulletContact` | 5609-5613 | shooting down enemy shots |
| `rFire` | 5614-5619 | pulse rifle |
| `rFinish` | 5620-5623 | room clear, summary for records/secret |
| `rStep` | 5624-5649 | per-step room logic: humans, rescue window, supplies, wave clear |
| `R_ART` sprite rows | 5651-5658 | verbatim pixel rows: rGrunt 5652, rHulk 5653, rBrain 5654, rEnforcer 5655, rProg 5656, rTank 5657 |
| `rSprite` palette | 5659 | letter palette verbatim |
| `rText` | 5660 | canvas text helper |
| `rDrawHuman` | 5661-5672 | human pixel figure, capture bar |
| `rDrawEnemy` | 5673-5696 | code-drawn Electrode/Spheroid/Quark, sprites, overlays |
| `rDrawPlayer` | 5697-5706 | the room's own player figure |
| `rDrawWorld` | 5707-5727 | full world pass, layer order |
| `rGuide` / `rPractice` | 5728-5729 | menu guide, practice start |
| `rDev` actions | 5730-5733 | Dev Mode buttons |
| `rDevSchema` | 5734-5745 | 43 tuning fields, five groups |
| `rSetup` | 5746-5765 | CSS, guide overlay shell, buttons, dev tools, T key |
| Room catalogue entry | 2427 | `ROOMS.robotron` |
| Secret rule | 2414 | `SECRET_RULES.robotron` |
| Secret room | 2449, 2637-2643 | `SECRETS.sanctuary`, lounge prizes |
| Rule card | 1512 | `ARCADE_RULES.robotron` |
| Context prompt | 1568 | |
| Menu guide data | 8249-8252, icon 8269 | `MENU_THEMES` entry |
| Room entry hooks | 2608, 2613 | `rInit(true)` on return, `rStart()` |
| Wrapper | 7309 | `rStart` wrapped to announce LAST HUMAN |
| HUD bits | 476, 7159-7162, 7170, 7183, 7188, 7213, 7220, 7285 | weapon name, body class, action, objective, markers |
| Floor/frame overdraw | 7471-7490 | `drawExtendedFloor` (robotron palette, no grid) |
| Gamepad Y | 8824, 8929 | |
| Touch aim excludes Hulks | 8887 | |
| Co-op fields/events | 3872, 3979-3994, 4136-4139 | |
| Sound recipes | 139 | `go`, `cash`, `power`, `warning`, `shield`, `clear`, `shot`, `hit` |

## 3. Mechanics

World is 960 x 560. `BOUNDS={l:12,r:948,t:22,b:538}`. `AX`/`AY` are identity (7007-7008). Fixed step 1/60 s (frame loop 8954). All `rnd` below is `Math.random` (the rebuild must use the room's seeded stream).

### 3.1 Entry (`rStart`, 5452; called from `enterCircuitRoom` 2613)
Reachability: not in `CIRCUIT_ROUTE` (7448). Players reach it through the featured-map guide's START PRACTICE (`rPractice`, solo only: `devBuiltIn('default')`, `test.room='robotron'`, `test.lives=5`, `test.weapon='blaster'`, `rob.startWave=String(wave)`, `devStart`) or Dev Mode (wave buttons, quick shortcuts, the Start room picker, and the PLAY ALL MAPS tour, `DEV_TOUR_ROUTE` 6308: `... tilt, robotron, sanctuary, halo ...`). The catalogue `ports` field (and Halo's `[1,'robotron']` port) is dead data: `portalList` never reads it. Every entry is therefore a dev session, which matters (see V1). Its route exit is side 0 (`END ROOM TEST` to finish); the secret door is side 3.
Order on first entry: generic room reset and `placeAtEntry` (player invuln >= 2.5), then:
1. `rInit()` (fresh state, 3.2 below); `state.phase='combat'`, `phaseT=0`, `encounter=null`, `giftChosen=false`.
2. Each player i (solo: i=0) placed at `x=480+(i-1.5)*27`, `y=290` (solo x = 439.5).
3. `rWave(Number(dv('rob.startWave','1')))`.
4. Wrapper (7309) then calls `announce('LAST HUMAN','Save the humans.','',2)`.
5. `enterCircuitRoom` then calls `arcadeShowRules('robotron')` (robotron is in `THEMED_ROOMS`, 375): a 4.5 s rule card during which `update()` does nothing (3092); it also sets `state.banner=null`, so neither the WAVE 1 nor the LAST HUMAN banner is seen (see 12).
Returning to a cleared room (from the secret room): `rInit(true)` at 2608: stage `'clear'`, state rebuilt from `roomRecord().rSummary` (deep copy) with `humans:[]`, `ready:0`, `overdrive:0`; if no summary, `rescued=rSaved`; notice `HUMANITY SURVIVES / USE AN OPEN EXIT` for 12 s. Phase becomes `'exit'`.

### 3.2 Room state start values (`rInit`, 5448)
`stage:'wave'` (or `'clear'`), `wave:1, time:0, ready:0, breakT:0, humans:[], serial:0, rescued:0, lost:0, missed:0, converted:0, recovered:0, total:0, chain:0, bestChain:0, waveSaved:0, waveLost:0, waveTotal:0, history:[], emp:min(empCap 2, startEMP 1)=1, charge:0, empCD:0, empUsed:0, overdrive:0, supplyT:12 (dead: rWave sets supplyGap 15 right away), notice:'SAVE THE HUMANS / SURVIVE THE MACHINES', noticeT:5, shotDown:0`. Also clears `rLocal.bits` and `rLocal.rings`. `spawnStopped` is added only by the dev "end arrivals" action.

### 3.3 Wave setup (`rWave(n)`, 5477)
1. `n=clamp(floor(n),1,5)`; `wave=n; stage='wave'; ready=spawnWarning(1.2)+0.35=1.55; chain=0; waveSaved=waveLost=waveTotal=0; humans=[]; supplyT=supplyGap(15); overdrive=0`.
2. `state.phase='combat'`, `phaseT=0`, global kill chain reset (`chain=0, chainT=0, mult=1`). Clears `enemies, enemyBullets, bullets, hazards, flames, shotLines, pickups` (uncollected pickups vanish) and `rLocal.bits` (rings kept).
3. Every living player: `invuln=max(invuln, ready+0.6)` = 2.15 s. (On room entry this is then overwritten: practice and Dev starts call `devLoadout()` after `devEnterRoom`, which sets `p.invuln = test.skipIntro ? 0 : 2.5`, default 0. Harmless because robots are inert while `ready>0`/`spawn>0`, but the first-wave grace is really zero.)
4. Humans: `count=clamp(round(cfg.humans*dv('rob.humans',1)),0,40)`; `rHuman()` each, placed first.
5. Robots: for each `[type,count]` in `cfg.types` key order (skip `rElectrode` if `rob.electrodes` false): `round(count*dv('rob.waveSize',1))` calls of `rSpawn(type,null,ready)` (warmup = 1.55 s).
6. Supplies, if `spawn.supplies`: q = first living player (or p). Wave 1: `invulnerability` pickup at `(clamp(q.x+73,140,820), clamp(q.y+42,125,430))`, ttl 30 s. Waves 2-5: room gun `dv('room.robotron.gun','rapid')` at (480,350), ttl 35 s. (`spawnPickup` further clamps to 100..861 x 103..454.)
7. `buildGrid()`; `rNotice(hint,6)`; `announce('WAVE '+n+' / '+name, hint, '', 1.9, 'ROBOTRON / LAST HUMAN')` (the sub line is dropped by the announce wrapper, 7131); sound `go`.

### 3.4 Placement (`rSafeSpot(radius=12, avoidHumans=true)`, 5457)
Up to 100 candidates uniform in `[l+radius+8, r-radius-8] x [t+radius+8, b-radius-8]`. Score starts 500, then min with: each living player `dist - safeRadius(145) - radius`; each live enemy `dist - e.r - radius - 8`; if `avoidHumans`, each alive human `dist - radius - 28`. Return the first candidate with score >= 0, else the best. (Initial fallback `{130,120}` is unreachable.) Robots use radius = `R_SPECS[type][2]` (the untuned table radius, even if `enemy.<type>.radius` changes `e.r`); humans use `rSafeSpot(11,false)` (they avoid players and live robots, not each other). At wave start `enemies` was just emptied and humans are placed first, so wave humans only avoid players (>= 156 px away); only dev ADD HUMAN runs against live robots.

### 3.5 Spawning a robot (`rSpawn(type, spot, warmup)`, 5469)
Returns null if no room state, unknown type, or live enemies >= `rob.enemyCap` (110). Position = spot or `rSafeSpot(radius)`. Creates via generic `spawnEnemy(type, door 0)` (1061): `hp=baseHp*coopHealthScale`, `speed=spec+rnd(-6,6)`, `walk=rnd(0,10)`, `seed=rnd(0,TAU)`, `hit=0`, `tell=0`; side effect: door 0 `timer=.8, warn=.35` (never visible here). Then `rInitEnemy` (5468): `rAge=0, rStun=0, rDX=0, rDY=0, rMade=0, rSpawnT=factoryGap(4), rTarget=0, rHuman=null, shootT=rnd(.8,1.8)`; then `devEnemyTune` (dev only). Final `x=clamp(v.x,l,r)`, `y=clamp(v.y,t+e.r,b-e.r)`, `spawn = warmup ?? spawnWarning(1.2)`.
Warmups used: wave start 1.55; factory child 1.0; Prog from conversion 0.7; dev spawns 1.2.
While `spawn>0` the robot does nothing (no AI, no contact damage) and takes no damage (`rDamageFilter`); generic bullets skip it while `spawn>.34` (2962) but are absorbed without damage when `0<spawn<=.34`. `spawn` counts down in `updateEnemies` (2898) every step, including during `ready`.

### 3.6 Humans (`rHuman`, 5473; movement in `rStep`)
Cap 60 in `r.humans` (per wave; list reset each wave). Fields: `id=++serial, x, y, style=serial%3` (unless given), `status:'alive'`, `angle=rnd(0,TAU)`, `turnT=rnd(.3,1.5)`, `captor:0`, `progress:0`, `walk=rnd(0,6)`, `safeT:1.8`. `total++`, `waveTotal++`.
Statuses: `alive`, `saved`, `lost` (crushed by Hulk), `converted` (became a Prog), `missed` (alive when the rescue window ended). Only `alive` humans are drawn, targeted, rescued.
Each step in `rStep` for each human, in order:
1. If `converted` and no live enemy has `rHuman===h.id`: back to `alive` in place, `safeT=2.2, progress=0, captor=0, recovered++`.
2. Skip if not alive. `safeT=max(0,safeT-dt)`.
3. Captor check: captor valid only if an enemy with that id is alive, `rStun<=0`, `spawn<=0`, and within `captureRange+5` (83). Otherwise `captor=0` and `progress=max(0,progress-2*dt)`.
4. Movement (only if `ready<=0`, not `sim.freezeAI`, not `rob.freezeHumans`): `turnT-=dt`; when <=0: `turnT=rnd(.6,1.8)`, `angle+=rnd(-1.7,1.7)`. Speed `humanSpeed(21)*(captor?0.32:1)`. `walk+=6*dt`. Walk box x 94..866, y 105..458: leaving x reflects `angle=PI-angle` and clamps; leaving y reflects `angle=-angle` and clamps.
5. Rescue: first living player q with `dist(h,q) < rescueRadius(25) + (q.vehicle?9:0)` rescues (`rRescue(h,q)`). Runs in every stage while phase is combat, including during `ready` and the rescue window.
Player fire and enemy shots never touch humans.

### 3.7 Rescue (`rRescue(h,q)`, 5495)
Requires alive human, `q.deadT<=0`, q in `rLiving()`. Then: `status='saved'`, captor/progress 0; `rescued++, waveSaved++, chain++, bestChain=max`. Value `= rescueValue(1000) * min(chain,5)` (1000, 2000, 3000, 4000, 5000, 5000...). `addScore(value)`; `roomRecord().rSaved++`. `charge++`; if `charge>=rescuesPerEMP(3)`: `charge=0`, `emp=min(empCap(2),emp+1)`, `overdrive=overdriveSeconds(4)`, notice `RESCUE POWER / EMP CHARGED / RAPID FIRE` (3 s), sound `power`; else notice `HUMAN SAVED / $v / NEXT $next` (2.1 s) where next `= rescueValue*min(chain+1,5)`. Effects: `rBurst(h,'#a9fff4',1.2)`, `rRing(h,'#a9fff4',75,.5)`, float `SAVED $v` at `(h.x,h.y-23)` colour `#b6fff1` size 1.1; sound `cash`; `checkSecret()` (no-op, room not cleared yet).
`r.chain` resets on: new wave, a human lost to a Hulk, player losing a life (1331). Not on conversion or missed humans.

### 3.8 Brain conversion (`rEnemyUpdate` Brain branch, `rConvert` 5502, `rRestore` 5509)
- Brain picks target human: `rTarget` if still alive, else nearest alive human (sticky). If none alive, it chases the nearest player instead.
- Capture ignores the human's `safeT` (only Hulk crushes check it), so a freshly placed or just-freed human can be grabbed at once.
- Within `captureRange` (78) of its human: Brain speed 0. If human has no captor or this Brain is captor: `captor=brain.id`, `progress=min(1, progress + dt/convertSeconds(2.8))`. At 1: `rConvert`. If another Brain is captor, this Brain just waits (it keeps its `rTarget`).
- Captive human walks at 32% speed; release hysteresis 78 capture / 83 release (3.6 step 3).
- `rConvert(h,e)`: `rSpawn('rProg',{x:h.x,y:h.y},0.7)`; if the cap blocks it, `h.progress=.95` and retry later. Else `prog.rHuman=h.id`, `h.status='converted'`, captor/progress 0, `converted++`, `e.rTarget=0`; `rBurst(h,'#ff76cd',1.3)`, `rRing(h,'#ff76cd',55,.4)`, notice `HUMAN CONVERTED / DESTROY THE PROG TO FREE THEM` (3 s), sound `warning`.
- `rRestore(prog)` (on Prog death or EMP): matching converted human becomes `alive` at the Prog's position, `safeT=2.2`, captor/progress 0, `recovered++`, `prog.rHuman=null`; `rBurst(h,'#afffdb',.7)`; float `HUMAN FREE` at `y-23`, `#aaffde`, size 1.
- Brain death releases every human whose `captor===brain.id` (progress 0).

### 3.9 Hulks
Indestructible (`rDamageFilter` always blocks their damage). Target the nearest alive human (sticky `rTarget`), else nearest player. Crush: `dist < e.r+9` (26) and `h.safeT<=0` and `rob.humansVulnerable` -> human `lost`, captor/progress 0, `lost++, waveLost++, chain=0`, `rBurst(h,'#f5bc72',.7)`, notice `HUMAN LOST / PUSH HULKS AWAY FROM PEOPLE` (2 s), float `LOST` at `y-20`, `#ff8476`, size 1.
The crush test only runs against the Hulk's current target `h` (the sticky `rTarget` human); a Hulk that walks over any other human does not hurt it. A stunned Hulk (step 3 of 3.10 returns) cannot crush.
Push: any damage event on a Hulk (while not spawning, `ready<=0`, stage wave) sets `burnT=burnDmg=0`, `hit=.09`, and adds `norm(hulk - shooter) * hulkPush(110)` to `rDX/rDY`, each clamped to [-210, 210]. Shooter = player whose `pid===owner`, else p. Kind `'nuke'` also stuns (`rStun=max(rStun,empStun 2)`). Knockback moves the Hulk each step `x+=rDX*dt` (clamped to BOUNDS) and decays `rDX*=exp(-7*dt)`, applied even while stunned. Hulks absorb enemy shots (3.11) and kill players on contact. Excluded from touch auto-aim (8887) and from wave-clear counting. Label `PUSH` drawn under them.

### 3.10 Robot AI (`rEnemyUpdate`, 5550), exact order per step
Skipped entirely if `sim.freezeAI` (2910). Returns early if no room state, stage not `'wave'`, `ready>0`, or `spawn>0`.
1. `rAge+=dt`; `rStun=max(0,rStun-dt)`.
2. Knockback (Hulk push; any type can have it only through Hulk code, so Hulks only).
3. If `rStun>0`: return (stunned robots do not move, shoot or hurt on contact). `shootT` and `tell` freeze too, so a robot stunned mid-tell keeps drawing its `!` for the whole stun.
4. `live=rLiving()`; if empty return (robots freeze while the solo player is dead). `gunTarget` = nearest living player; `target=gunTarget`; `speed=e.speed`; `angle`, `distance` to target.
5. Electrode: contact `dist < e.r+q.r-2` hurts each player; any non-spawning Grunt within `g.r+e.r` of it: both marked dead directly (no score, no kill credit, no drop), `rBurst(e,'#ff8860',1.1)`, stop. Return (never moves).
6. Hulk/Brain targeting (3.8, 3.9).
7. Spheroid/Quark (factories): `angle = seed + sin(rAge*0.6)*1.3` (ignores players), `speed*=0.7`. `rSpawnT -= dt*factoryRate(1)*spawn.rate(1)`. When `rSpawnT<=0` and not `spawn.stop` and not `r.spawnStopped` and `rMade<factoryLimit(4)`: child `rEnforcer` (Spheroid) or `rTank` (Quark) at `(clamp(x+rnd(-26,26),90,870), clamp(y+rnd(-26,26),98,464))`, warmup 1 s; on success `rMade++` and `rBurst(e,color,.7)`; `rSpawnT=factoryGap(4)` either way.
8. Enforcer: `angle += distance<170 ? 0.68*PI : distance<300 ? 0.42*PI*sign(sin(seed)||1) : 0`; `speed *= 0.8 + sin(rAge*3+seed)*0.2`.
9. Tank: if `distance<220`, `angle += PI/2` (circles).
10. Grunt: `angle += sin(rAge*2+seed)*0.055`. Prog: `angle += sin(rAge*5+seed)*0.25`.
11. `vx,vy = cos/sin(angle)*speed`; `e.aim = atan2(target - e)` (target may be a human).
12. Shooters (Enforcer, Brain, Tank): `shootT -= dt * enemy.frequency * enemy.<type>.frequency * rob.fireRate`. `tell = shootT<0.38 ? max(.01,shootT) : 0`. At `shootT<=0`: aim at `gunTarget` (always a player), `rEmit` Brain `rCruise`, Tank `rShell`, Enforcer `rSpark`; reset `shootT` to brainFire 2.9 / tankFire 2.6 / enforcerFire 2.1.
13. Separation: for every other live non-electrode enemy in the 3x3 grid cells (cell 52, grid built at the start of `updateEnemies`): if `0.01<d<e.r+o.r`, push `(min-d)/min*48` along the separating direction, summed.
14. Move `x=clamp(x+(vx+sx)*dt, 12, 948)`, `y=clamp(y+(vy+sy)*dt, 22, 538)` (centre clamp, radius ignored).
15. Contact: each living player with `dist < e.r+q.r-2` gets `hurtPlayer` (player r=10).

Player hit rules are generic (`hitPlayer`, 1324): one hit costs a life unless shield (breaks, 1.2 s invuln, 3 damage to enemies within 65) or invulnerability. Death: 20 damage to enemies within 90 (pushes Hulks), shots within 155 removed, respawn invuln 3.8, weapon reset to blaster, `r.chain=0`.

### 3.11 Enemy shots (`rEmit` 5545, `rShotStep` 5596)
Not emitted if `enemy.fire` false or 150 enemy bullets exist. Speed `base * enemy.bulletSpeed * enemy.<type>.bulletSpeed`.

| Type | Source | Base speed (dv) | Radius | Life | Behaviour | Colour |
|---|---|---|---|---|---|---|
| `rSpark` | Enforcer | 175 `rob.sparkSpeed` | 4 | 6 s | straight | `#ffda72` |
| `rShell` | Tank | 150 `rob.shellSpeed` | 5 | 6 s | bounces off x 67/893, y 77/481; each bounce `rBounces++`, `rBurst(b,'#87bdff',.25)`; dies when bounces > `shellBounces`(3), i.e. on the 4th wall | `#94baff` |
| `rCruise` | Brain | 126 `rob.cruiseSpeed` | 4 | 5 s | homes on nearest living player while stage is wave: wanted = bearing + `sin(rAge*8)*0.32`; turn limited to `cruiseTurn(1.7)*dt` rad; speed kept at `rSpeed` | `#ffa2ff` |

Every `r*` shot touching a non-spawning Hulk (`dist < e.r+b.r`) dies with `rBurst(b,'#7bff9e',.25)`. Generic handling (2963): shots move, die when `t<=0` or 5 px outside BOUNDS, and hit a player at `dist < q.r+b.r-2`.

### 3.12 Shooting down shots
- Player projectiles (`rBulletContact`, 5610): after moving, swept segment `(px,py)->(x,y)` against each live enemy shot, hit if closest distance `< shot.r+b.r+2`. Hit: `rClearShot(shot)` (`shotDown++`, `rBurst(shot,'#fff2bd',.32)`); rockets explode (`splash` with `rocketBlast`); lasers pierce and continue; other bullets die. A bullet that clears a shot cannot hit a robot that step. Does not count `state.hits`.
- Minigun hitscan (1371, 1376): enemy shots are ray targets (radius shot.r+2); nearest wins. Unlike bullets, a minigun shot-clear does count `state.hits`.
- Flame cone (1399): clears shots within reach + shot.r and half-angle + 0.1.
- Any `splash` (2957) clears shots within its radius.
- EMP and wipes clear all enemy shots (not counted in `shotDown`).

### 3.13 Pulse rifle (`rFire`, 5614; routed from `fireSinglePlayer` 1344)
Any firing is blocked while stage is not `'wave'` or `ready>0`. When not in a vehicle and holding `blaster`: `fireT = blasterInterval(.11) / (1+bonus rate) / player.fireRate / (overdrive>0 ? 1.55 : 1)`. Bullet: spawn at `p + dir*12`, `px,py = p`, speed `blasterSpeed(760)`, damage `blasterDamage(1.25) * (1+bonus damage) * player.damage`, `type:'blaster'`, `t:1.3`, `r:3`, owner pid, `hitIds`. Counts `state.shots` and record `shots` unless demo; sound `shot`. HUD name `PULSE RIFLE` (476); dev stats call it `RESCUE BLASTER` (6819). Other guns (supply pickups) use generic firing and do not get the overdrive rate.
Shots to kill with the base rifle: Grunt 1, Electrode 1, Enforcer 2, Prog 3, Tank 4, Spheroid 6, Quark 7, Brain 8.

### 3.14 EMP (`rEMP`, 5513)
Triggers: T key, gamepad button 3 (Y), HUD action button (`arcadeAction`, 7170), co-op action `robotronEMP`. Order:
1. Fail silently if `arcadeInputBlocked()` or `p.rollT>0`; or no room state, mode not play, phase not combat, stage not wave, player dead, no lives, or `ready>0`.
2. Co-op guest: send action, return true.
3. Fail if `empCD>0`. If `emp<=0` and not `player.infiniteAbility`: notice `SAVE n HUMANS TO CHARGE AN EMP` (n = rescuesPerEMP - charge), 2 s; fail.
4. `emp--` (unless infinite), `empCD=0.6`, `empUsed++`; clear `enemyBullets` and `hazards`; `rRing(p,'#9efffb',1000,.75)`; co-op event `rEMP`.
5. Every live enemy: `rStun=empStun(2)`, `burnT=0`; a Prog holding a human dies directly (credited, human restored, no death burst/drop); every other non-Hulk takes `damageEnemy(e, empDamage 4, noDrop, 'robotEMP')` (kills Grunt, Electrode, Enforcer, Prog; survivors at default HP: Tank 1, Spheroid 3, Quark 4, Brain 6; spawning robots take no damage but are stunned, and because `rEnemyUpdate` returns before the `rStun` countdown while `spawn>0`, their full 2 s stun starts only when the warmup ends, with `STOP` drawn over the spawn box meanwhile). EMP kills are credited (score, kill, chain) but never drop anything (`noDrop`). Hulks only stunned.
6. Every human: `progress=0`, `captor=0`.
7. Notice `EMP / SHOTS CLEARED / MACHINES STOPPED` (2 s), `state.shake=max(shake,3)`, sound `shield`.

### 3.15 Wave clear, rescue window, next wave (`rStep`, 5624)
Per step, after enemies, bullets, items and effects (update order 3109-3113):
1. Return if no state or phase `'transition'`. `time+=dt`; `noticeT`, `empCD`, `overdrive` count down.
2. Return if phase not combat or stage `'clear'`. `ready` counts down.
3. Human loop (3.6).
4. Return if no living player (the rescue timer pauses while the solo player is dead).
5. Stage `'rescue'`: `breakT-=dt`; at 0: every alive human becomes `missed` (`missed++`); push `{wave, saved:waveSaved, lost:waveLost, total:waveTotal}` to `history`; then `rob.loopWave` ? `rWave(wave)` : wave>=5 ? `rFinish()` : `rWave(wave+1)`. Return.
6. Return if `ready>0`.
7. Supplies (if `spawn.supplies`): `supplyT-=dt`; at 0: pickup `wave%2 ? 'shield' : room gun ('rapid')` at `(clamp(q.x+70,130,830), clamp(q.y+45,125,440))` for q = first living player, ttl 20 s; `supplyT=supplyGap(15)`.
8. If `rActiveCount()==0` (live, non-claimable enemies other than Hulks and Electrodes; spawning ones count): stage `'rescue'`, `breakT=rescueWindow(6)`; clear enemy shots, player bullets, hazards and all enemies (Hulks and Electrodes vanish); living players `invuln=max(invuln,.8)`; `addScore(waveBonus(1500)*wave)` (1500..7500, 22,500 total); notice `WAVE CLEAR / RESCUE THE REMAINING HUMANS` for breakT s; `rRing(480,280,'#9fffda',450,.65)`; sound `clear`.

### 3.16 Room clear (`rFinish`, 5620)
No-op if stage already clear. `stage='clear'`, `ready=0`, `overdrive=0`, clear enemies/shots/hazards. `roomRecord().rSaved=max(rSaved,rescued)`; `roomRecord().rSummary={wave, rescued, lost, missed, total, converted, recovered, empUsed, history (copy), bestChain, shotDown}`; `checkSecret()` (no-op before `clearWave`); `clearWave()` (generic 1088: phase intermission, `+tier 3 * 2500 = $7,500`, `finishRoom` which marks cleared and runs the real secret check, banner `ROOM CLEAR / $7,500`, host gift line, sound `clear`, 4 prize pickups, sponsor gifts); notice `HUMANITY SURVIVES / n SAVED / TAKE ONE GIFT` (15 s); `rRing(480,280,'#acfff3',500,1)`; sound `clear` again.

### 3.17 Deaths and drops (`rEnemyDeath`, 5538; via `damageEnemy` 1249-1271)
On a normal kill: `creditEnemy` (kills, global chain, `mult=min(5,1+floor(chain/10))`, score `value*mult`); generic 1.5% invulnerability drop (`pickup.invulnerabilityDrop`, not Electrodes, not noDrop); then `rBurst(e, R_COLORS[type], Brain 2 / Grunt 0.8 / else 1.2)`; Prog restores its human; Brain releases captives. Unless noDrop or Electrode, one roll n: `n<.018` random gun (`spread, rapid, rocket, laser, minigun, flame`) ttl 25; `n<.04` shield ttl 25; `n<.12` cash ttl 22.

### 3.18 Scoring summary
Kill value x global multiplier (table 4.1); rescue 1000 x min(chain,5); wave clear 1500 x wave; room clear 7,500; plus generic pickups/gifts. Extra life every $250,000 (generic).

### 3.19 Secret (2414; generic check 2548-2570)
Unlock needs: room cleared, 0 deaths, 0 wipes, 0 continues, 0 damage hits, and `rSaved===37 && rSummary.history.length===5 && total===37 && lost===0 && missed===0 && converted===0 && empUsed===0`. Progress text `n/37 HUMANS / PERFECT RESCUE / NO EMP`. Unlock: caption `Secret found: THE HUMAN SANCTUARY. Use the purple door.`, sound `power`; purple door on side 3.
Sanctuary (2449, 2637-2643): lounge, theme vault, no enemies or timer; 18 `gift` pickups in a 6-column grid at `x=170+(i%6)*124`, `y=153+floor(i/6)*77`; plus `heart` (380,410), `invulnerability` (480,410), `shield` (580,410), all ttl 9999; announce name + challenge, voice `prize`, sub `YOUR PRIZES / LEAVE WHEN READY`; return door side 2.

## 4. Data tables

### 4.1 `R_SPECS` (5430) plus derived behaviour
| Type | HP | Speed | Radius | Value | Colour | Role |
|---|---|---|---|---|---|---|
| rGrunt | 1 | 82 | 10 | 100 | `#ff493e` | chases nearest player, slight wobble; dies on Electrodes |
| rHulk | 1 (immune) | 42 | 17 | 0 | `#53ff76` | hunts humans, pushable, shot-proof shield |
| rSphere | 7 | 29 | 16 | 800 | `#ff71ed` | factory: 4 Enforcers, one per 4 s |
| rEnforcer | 2 | 71 | 11 | 250 | `#ffbe50` | kites; spark every 2.1 s |
| rBrain | 10 | 48 | 15 | 1000 | `#d880ff` | converts humans; cruise missile every 2.9 s |
| rProg | 3 | 116 | 10 | 350 | `#ff738f` | converted human; kill to free |
| rQuark | 8 | 23 | 15 | 900 | `#77e4ff` | factory: 4 Tanks, one per 4 s |
| rTank | 5 | 36 | 15 | 500 | `#688fff` | circles inside 220; shell every 2.6 s |
| rElectrode | 1 | 0 | 9 | 0 | `#ee5662` | static mine |
`spawnEnemy` adds `rnd(-6,6)` to speed, but in every reachable session (practice and Dev Mode, see V1) `devEnemyTune` then sets `speed = dv('enemy.<type>.speed')*dv('enemy.speed')`, which is the exact table value, so the jitter never survives (the random draw is still consumed). HP x number of connected co-op players (solo: `test.healthScale`, default 1). Dev per-type overrides `enemy.<type>.hp/speed/radius/value`.
`R_NAMES` (5431): `Robotron / Grunt`, `/ Indestructible Hulk`, `/ Spheroid`, `/ Enforcer`, `/ Brain`, `/ Converted human`, `/ Quark`, `/ Tank`, `/ Electrode`.

### 4.2 `R_WAVES` (5433-5439)
| # | Name | Hint | Humans | Robots (spawn order) | Total |
|---|---|---|---|---|---|
| 1 | BREAKOUT | TOUCH HUMANS TO SAVE THEM / PUSH HULKS WITH SHOTS | 5 | Grunt 26, Hulk 3, Electrode 9 | 38 |
| 2 | THE ROBOT FACTORY | DESTROY SPHEROIDS BEFORE THEY BUILD ENFORCERS | 6 | Grunt 23, Sphere 2, Enforcer 4, Hulk 3, Electrode 8 | 40 (+8 built) |
| 3 | BRAIN DRAIN | BRAINS CONVERT HUMANS / BREAK THE PURPLE LINK | 10 | Grunt 20, Brain 3, Hulk 4, Electrode 6 | 33 |
| 4 | RICOCHET | QUARKS BUILD TANKS / SHOOT DOWN THE BOUNCING SHELLS | 6 | Grunt 22, Quark 3, Tank 3, Hulk 3, Electrode 8 | 39 (+12 built) |
| 5 | LAST HUMAN | EVERY MACHINE IS ACTIVE / SAVE WHO YOU CAN | 10 | Grunt 26, Sphere 2, Brain 3, Quark 2, Tank 3, Enforcer 4, Hulk 5, Electrode 8 | 53 (+16 built) |
Humans total 37 (the secret number).

### 4.3 Sprites and palettes
- `R_ART` rows 5652-5657 (copy verbatim). Sizes: rGrunt 12x14, rHulk 14x16, rBrain 14x15, rEnforcer 13x12, rProg 12x13, rTank 12x10. Sphere, Quark and Electrode have no rows (code-drawn, 4.4).
- Palette (5659): `y #ffd477, k #08090f, r #ff5048, R #e82d35, w #fff6d7, g #3cff68, G #c2ff88, f #e6e5c0, p #a548e4, P #e4a6ff, b #477cef, B #99bcff`. `.` is transparent.
- Draw scales: Hulk 2.35, Brain 2.15, Tank 2.5, others 1.9. Bob: Enforcer `sin(walk)*2`; Grunt/Prog `floor(sin(walk)*1.2)`; `walk += dt*speed*0.16` (2898).
- Human colours by style: `#66e6ff`, `#ffb4da`, `#ffe36a`; scale 1.9 (style 2: 1.7). Human rects 5663-5668.
- Player figure rects 5699-5704 (colour `#9efff2` solo, `COOP_COLORS[pid]` in co-op).

### 4.4 Code-drawn robots (5675-5683)
- Electrode: rects `(-8,-6,16,12,#671d3a)`, `(-7,-5,14,10,#fa4b64)`, `(-4,-9,8,18,#fa4b64)`, `(-2,-7,4,14,#ffe582)`, `(-6,-2,12,4,#ffb468)`.
- Spheroid: 4 nested square outlines, half-size 17,13,9,5, line 2, colours alternate R_COLOR / `#ffcdfa`; core rect `(-4,-4,8,8,#fff0fd)`; bar `(-20,-2+pulse,40,3,#ff71ed)`, `pulse = fx ? sin(rAge*5)*2 : 0`.
- Quark: rotate `rAge*0.6`, then 3 squares each rotated a further PI/4, half-size 14,11,8, colours R_COLOR / `#bdfaff`; core `(-3,-3,6,6,#e9ffff)`.

### 4.5 Effects constants
| Effect | Values |
|---|---|
| Burst | count `round((fx?20:5)*power*rob.particles)`; speed `rnd(38,210)*sqrt(power)`; life `rnd(.22,.58)`; size `irnd(1,3)` drawn as `2*size` square; damping x0.975 per step; cap `rob.particleCap` 650 (oldest dropped); power >= 1.1 adds ring `25+13*power` radius, life `.22+.1*power` |
| Ring | square outline growing to `radius` over `life`; alpha `(1-f)*0.65`; line 3 while f<.15 else 1; max 24 rings |
| Burst colours | rescue `#a9fff4`; convert `#ff76cd`; restore `#afffdb`; lost `#f5bc72`; electrode-grunt `#ff8860`; shell bounce `#87bdff`; Hulk block `#7bff9e`; shot cleared `#fff2bd`; death R_COLOR (fallback `#b2fff6`) |
| Ring uses | rescue 75/.5; convert 55/.4; EMP 1000/.75 `#9efffb`; wave clear (480,280) 450/.65 `#9fffda`; room clear 500/1 `#acfff3` |

### 4.6 Other numbers
Enemy cap 110; human cap 60/wave (40 via count clamp); enemy shot cap 150; capture 78 (release 83); rescue 25 (+9 in a vehicle); Hulk crush 26; human safeT 1.8 new / 2.2 freed; wave invuln `ready+0.6`; rescue-window invuln 0.8; EMP cooldown 0.6; tell window 0.38 s; overdrive fire rate x1.55; separation strength 48; knockback clamp 210, decay exp(-7t).

## 5. Player-facing text
- Catalogue (2427): name `ROBOTRON / LAST HUMAN`, short `ROBOTRON`, challenge `Five full-screen robot waves. Touch humans to rescue them. Push indestructible Hulks away. Destroy factories and Brains. Shoot down enemy shots. T uses a rescue-powered EMP. Clear killable robots, then use the safe rescue window.`, spawn `Grunts, Hulks, Spheroids, Enforcers, Brains, Progs, Quarks, Tanks, and electrodes`, `gun:'rapid'`, `color:'#ffac88'`, `pos:[135,425]`, `tier:3`, `count:5`, `ports:[[0,'last'],[1,'geometry'],[2,'tilt']]`, `pattern:[0,1,2,3]`, `secret:'sanctuary'`.
- Secret clue (2414): `Rescue all 37 humans across five waves: none lost, missed or converted; no hits, wipes or EMP.`
- Sanctuary (2449): `THE HUMAN SANCTUARY` / `SANCTUARY`; challenge `A safe shelter for the rescued humans. Take the supplies and prizes. There is no timer. Return through the marked door.`; spawn `No enemies / 18 prizes / extra life, shield, and invulnerability`; colour `#b0f8de`.
- Rule card (1512): `SAVE THE HUMANS`; `Touch humans before robots reach them.` / `Rescues charge your T: EMP.` (T: shown as `T / Y:` or `ROOM ACTION:`) / `Clear 5 waves. Hulks cannot be killed.`
- Context prompt (1568): `T / Y: EMP · TOUCH HUMANS TO RESCUE` (touch: `ROOM ACTION: ...`).
- Menu guide (8249-8252): name `Robotron / Last Human`, title `LAST HUMAN`, kind `Human rescue + five waves`, colour `#f49aab`; intro `Save the humans. Keep moving through five waves of robots.`; rules `SAVE THE HUMANS` / `Touch a human to rescue them. Do not let the robots reach them first.`, `CHARGE THE EMP` / `Rescues charge the EMP. Use it to clear nearby threats when the room becomes crowded.`, `SURVIVE FIVE WAVES` / `Move and fire in different directions. Keep a route open as new enemies enter.`; controls `T, gamepad Y, or the EMP button uses an EMP. Starting perks are disabled in themed rooms; earned sponsor stats stay active. Touch a human to rescue them. Use the normal move and fire controls.`; icon SVG 8269.
- Banners: `WAVE n / <NAME>` (caption = hint), `LAST HUMAN` / `Save the humans.`, generic `ROOM CLEAR / $7,500`.
- Notices (a11y only, see 12): `SAVE THE HUMANS / SURVIVE THE MACHINES`; the five hints; `RESCUE POWER / EMP CHARGED / RAPID FIRE`; `HUMAN SAVED / $v / NEXT $n`; `HUMAN CONVERTED / DESTROY THE PROG TO FREE THEM`; `HUMAN LOST / PUSH HULKS AWAY FROM PEOPLE`; `SAVE n HUMANS TO CHARGE AN EMP`; `EMP / SHOTS CLEARED / MACHINES STOPPED`; `WAVE CLEAR / RESCUE THE REMAINING HUMANS`; `HUMANITY SURVIVES / n SAVED / TAKE ONE GIFT`; `HUMANITY SURVIVES / USE AN OPEN EXIT`.
- World text: floats `SAVED $v`, `HUMAN FREE`, `LOST`; `HELP!` over captives; `STOP` over stunned robots; `PUSH` under Hulks; `P1`..`P4` in co-op; centre panel `RESCUE WINDOW` + `ns / TOUCH THE HUMANS`.
- HUD: weapon `PULSE RIFLE`; action button `EMP n` (aria `Use rescue EMP`); objective `WAVE n/5 / SAVED n` plus ` / RESCUE ns` in the window; off-screen markers `HUMAN` and `!` (when 3 or fewer non-Hulk, non-Electrode enemies remain).
- Setup/dev (dead or dev-only): `TRY ROBOTRON / LAST HUMAN`, `ROBOTRON / RESCUE RULES`; dev buttons `START ROOM`, `BRAIN WAVE`, `TANK WAVE`, `FINAL WAVE`, `FILL EMP`, `USE EMP`, `ADD HUMAN`, `RESCUE ALL`, `CONVERT HUMAN`, `ADD HULK`, `CLEAR ROBOTS`, `NEXT WAVE`, `RESTART WAVE`, `COMPLETE ROOM`; quick shortcuts `ROBOTRON`, `BRAIN DRAIN`, `LAST HUMAN`; statuses `Start a local test first.`, `Enter the Robotron room first.`, `Robotron: <action>.`, `Robotron enemies require the Robotron room.`

## 6. State

| Scope | Fields |
|---|---|
| Room (`state.robotron`) | `stage:'wave'|'rescue'|'clear'`, `wave:1..5`, `time`, `ready`, `breakT`, `humans[]`, `serial`, `rescued`, `lost`, `missed`, `converted`, `recovered`, `total`, `chain`, `bestChain`, `waveSaved`, `waveLost`, `waveTotal`, `history[{wave,saved,lost,total}]`, `emp`, `charge`, `empCD`, `empUsed`, `overdrive`, `supplyT`, `notice`, `noticeT`, `shotDown`, `spawnStopped?` |
| Human | `id`, `x`, `y`, `style 0..2`, `status`, `angle`, `turnT`, `captor (enemy id or 0)`, `progress 0..1`, `walk`, `safeT` |
| Enemy (room part) | `rAge`, `rStun`, `rDX`, `rDY`, `rMade`, `rSpawnT`, `rTarget (human id)`, `rHuman (human id or null)`; uses common `shootT`, `tell`, `aim`, `seed`, `walk`, `spawn`, `hit`, `burnT`, `speed`, `r`, `hp` |
| Enemy shot | `type 'rSpark'|'rShell'|'rCruise'`, `rAge`, `rBounces`, `rSpeed`, plus `x,y,vx,vy,t,r,dead,px,py` |
| Per player | none of its own; uses shared `aim`, `fireT`, `invuln`, `deadT`, `vehicle`, `rollT`. EMP stock, charge and overdrive are room-wide (shared in co-op). |
| Presentation (`rLocal`) | `bits[]`, `rings[]`, `pad` (gamepad edge), `sprites` cache |
| Survives rooms (`roomRecord('robotron')`) | `rSaved`, `rSummary{wave,rescued,lost,missed,total,converted,recovered,empUsed,history,bestChain,shotDown}` plus generic `cleared, gift, secretUnlocked, secretChecked, secretVisited, damageHits, deaths, wipes, continues, time, score, kills, chain` |
Co-op network fields today: enemy `rAge rStun rDX rDY rMade rSpawnT rTarget rHuman` (3979-3994); enemy shot `rAge rBounces rSpeed`; the whole `state.robotron` travels in the world snapshot (4006).

## 7. Controls and input
- Move, aim, fire: standard. Firing blocked outside stage wave or during `ready`.
- EMP: T keydown (capture listener, not repeat, not in form fields; a room-briefing listener registered earlier takes T first to dismiss the card); gamepad button 3 rising edge (8929; pad state synced during the briefing, 8824); HUD action button tap or hold (`arcadeAction`: in a vehicle it leaves the vehicle instead).
- Escape closes the guide when `state.mode==='robGuide'`.
- Touch auto-aim ignores Hulks (8887).
- Custom mouse reticle (5726).

## 8. Sounds and voice
Synth recipes at line 139. `go` at every `rWave`; `cash` per rescue; `power` when a rescue charges the EMP (and on secret unlock); `warning` on conversion; `shield` on EMP; `clear` at wave clear and twice at room clear (`clearWave` + `rFinish`); `shot` per rifle shot; `hit` on damaging hits (not on Hulks). Generic: `death` + voice `death`, shield break, `x2 CASH` multiplier `cash`, host streak line every 11 kills, host gifts line on room clear, voice `prize` on entering the sanctuary. No room-specific voice lines.

## 9. Drawing (`rDrawWorld`, 5707) in layer order
Surround outside the arena view `#070b15` (3473). Inside the camera transform (screen shake only if fx):
1. Fill `#070a13`, inner `(24,24,W-48,H-48)` `#000208`; red frame line 2 `#ff524c` at `(26,27,W-52,H-54)`; outer line `#562d4a` `(18,18,W-36,H-36)`; chase lights top/bottom (9x2 every 18 px, lit `#ff7261` when `(x/18+floor(time))%9<3`, else `#54223f`); side ticks 2x9 every 20 px `#652c54`; corner crosses `#783044`. All of step 1 outside (72..888, 82..477) is then painted over by step 2 (see 12).
2. `drawExtendedFloor()` (7471): fill everything outside `(72,82,816,395)` with `#000208`, no grid for robotron, 3 px rail `#ff524c` at `(3,13,954,534)`, door rails (open doors `#7cf4c5`). Then perk effects and warnings.
3. Capture links: dashed `[4,7]` line 2 `#db84ff`, alpha `.45+.4*progress`, Brain to captive.
4. Alive humans (upright): figure, dashed `[2,4]` 30x41 box in the human colour, or solid `#f19fff` box + progress bar (30x4, bg `#352642`, fill `#e791ff`) + `HELP!` when captive; otherwise a small chevron.
5. Pickups. 6. Enemies (R types via `rDrawEnemy`, others `drawUnit`). 7. Living players via `rDrawPlayer` (tactical roll and vehicles use their own drawing; invuln/shield box `#c4fff8`/`#6ffff0`; muzzle flash while `fireT>.055`; timed-protection ring).
8. Player bullets: 3 px line from previous position, colour `#ffd967` during overdrive else weapon colour (fallback `#bafff5`), 4x4 `#fcfff1` head (every weapon type drawn this way).
9. Enemy shots: cruise = 13 px tail + 6x6 `#ffe9ff`; shell = spinning (`time*3`) 10x10 outline + 4x4 `#f0f4ff`; spark (and any foreign type) = plus sign 12x2/2x12 + 4x4 `#fffae2`.
10. Bits (alpha t/max), rings. 11. Generic expansion effects (shot lines, flames), explosions/particles/floaters, sponsor gifts, open doors, circuit world.
12. Rescue stage: centre panel `(W/2-103,H/2-29,206,43,#041915dc)`, `RESCUE WINDOW` 14 px `#b0fff0`, countdown 9 px `#7edaac`.
13. Mouse reticle: 12x12 outline + horizontal 20 px line `#d4fff5`.
Enemy overlays (`rDrawEnemy`): spawn box (alpha .25 fill `(r+6)` square + alpha .8 outline shrinking from `r+15` to `r+5` over the last 1.2 s; sprite at alpha .35); glow `(r+5)x(r+7)` at alpha .13 if `rob.glow && fx`; Tank turret `(0,-3,24,6,#aacaff)` + `(18,-3,6,6,#e4f9ff)` rotated to `aim+view.rotation`; hit flash `#eaffff` alpha .5; stun `STOP` 7 px + outline `#a9ffff`; tell `!` `#fff5ad`; `PUSH` 6 px `#9af5ad`; factory pips `min(8,factoryLimit)` 4x3 at `(-13+7i, 24)`, used `#523859`.
Text uses canvas `bold Npx "Courier New"` (`rText`), not the pixel font.
fx=false: bursts use 5 instead of 20 fragments per power, Spheroid bar does not pulse, sprite glow off, no screen shake.

## 10. Tuning
Dev tab `robotron` ("Robotron / Rescue"). `devField(g,key,label,default,min,max,step,unit,when)`. Groups: robQuick (basic), robRescue, robPower, robMachines, robEffects (advanced).

| Key | Default | Range / step | Unit | Label | Applies | Group |
|---|---|---|---|---|---|---|
| rob.startWave | '1' | choice 1-5 (`n / NAME`) | | Start wave | Next room | robQuick |
| rob.waveSize | 1 | .1-2.5 /.1 | x | Robot formation size | Next wave | robQuick |
| rob.humans | 1 | 0-3 /.1 | x | Human count | Next wave | robQuick |
| rob.enemyCap | 110 | 10-140 /1 | enemies | Maximum enemies | New spawn | robQuick |
| rob.loopWave | false | check | | Repeat the same wave | Wave end | robQuick |
| rob.spawnWarning | 1.2 | .6-5 /.1 | s | Spawn warning | Next wave | robQuick |
| rob.safeRadius | 145 | 90-220 /5 | px | Clear space around players | New formation | robQuick |
| rob.rescueWindow | 6 | 1-30 /.5 | s | Safe rescue time between waves | Next clear | robQuick |
| rob.rescueValue | 1000 | 0-10000 /100 | cash | Base rescue value | Next rescue | robRescue |
| rob.rescueRadius | 25 | 12-100 /1 | px | Contact rescue distance | Live | robRescue |
| rob.humanSpeed | 21 | 0-100 /1 | px/s | Human movement speed | Live | robRescue |
| rob.freezeHumans | false | check | | Stop human movement | Live | robRescue |
| rob.humansVulnerable | true | check | | Hulks can kill humans | Live | robRescue |
| rob.convertSeconds | 2.8 | .5-15 /.1 | s | Time to convert a human | Live | robRescue |
| rob.captureRange | 78 | 20-180 /1 | px | Brain capture distance | Live | robRescue |
| rob.waveBonus | 1500 | 0-10000 /100 | cash | Wave clear base bonus | Next clear | robRescue |
| rob.startEMP | 1 | 0-5 /1 | charges | Starting EMP charges | Next room | robPower |
| rob.empCap | 2 | 1-5 /1 | charges | Maximum EMP charges | Live | robPower |
| rob.rescuesPerEMP | 3 | 1-10 /1 | humans | Rescues per EMP charge | Live | robPower |
| rob.empDamage | 4 | 0-100 /1 | HP | EMP damage | Next use | robPower |
| rob.empStun | 2 | .1-10 /.1 | s | EMP stun time | Next use | robPower |
| rob.overdriveSeconds | 4 | 0-20 /.5 | s | Rescue overdrive duration | Next charge | robPower |
| rob.blasterInterval | .11 | .035-1 /.005 | s | Pulse rifle fire interval | New shot | robPower |
| rob.blasterSpeed | 760 | 200-1600 /10 | px/s | Pulse rifle shot speed | New shot | robPower |
| rob.blasterDamage | 1.25 | .1-50 /.05 | HP | Pulse rifle damage | New shot | robPower |
| rob.electrodes | true | check | | Include electrodes | Next wave | robMachines |
| rob.hulkPush | 110 | 0-300 /5 | px/s | Hulk push per hit | Next hit | robMachines |
| rob.factoryGap | 4 | .5-30 /.1 | s | Time between factory spawns | Next spawn | robMachines |
| rob.factoryLimit | 4 | 0-10 /1 | enemies | Children per factory | Next spawn | robMachines |
| rob.factoryRate | 1 | 0-5 /.1 | x | Factory rate multiplier | Live | robMachines |
| rob.fireRate | 1 | 0-5 /.1 | x | Room enemy fire multiplier | Live | robMachines |
| rob.enforcerFire | 2.1 | .3-20 /.1 | s | Enforcer shot interval | Next attack | robMachines |
| rob.brainFire | 2.9 | .3-20 /.1 | s | Brain missile interval | Next attack | robMachines |
| rob.tankFire | 2.6 | .3-20 /.1 | s | Tank shot interval | Next attack | robMachines |
| rob.sparkSpeed | 175 | 40-500 /5 | px/s | Enforcer shot speed | New shot | robMachines |
| rob.shellSpeed | 150 | 40-500 /5 | px/s | Tank shell speed | New shot | robMachines |
| rob.cruiseSpeed | 126 | 40-400 /5 | px/s | Cruise missile speed | New shot | robMachines |
| rob.cruiseTurn | 1.7 | 0-6 /.1 | rad/s | Cruise missile turn speed | Live | robMachines |
| rob.shellBounces | 3 | 0-10 /1 | bounces | Tank shell bounces | Live | robMachines |
| rob.supplyGap | 15 | 3-60 /1 | s | Time between supplies | Next supply | robMachines |
| rob.particles | 1 | 0-3 /.1 | x | Pixel burst amount | Next burst | robEffects |
| rob.particleCap | 650 | 0-1400 /25 | particles | Pixel fragment limit | Next burst | robEffects |
| rob.glow | true | check | | Small sprite glow | Live | robEffects |

Group notes (verbatim): robQuick `Last Human / room tests` / `Five full-screen waves. Save humans by touch. Hulks and electrodes do not block a wave clear.`; robRescue `Human rescue + conversion` / `Player fire is safe for humans. Hulks crush humans. Brains convert them. Destroy the converted enemy or use EMP to free them.`; robPower `Rescue EMP + pulse rifle` / `EMP charges are shared in co-op. Each full rescue charge also starts a short pulse-rifle overdrive.`; robMachines `Factories + enemy fire` / `Per-type health, speed, score, and fire multipliers are in the Enemies section.`; robEffects `Pixel effects` / `Reduced screen effects keep fewer fragments and disable the outer glow.`
All 43 `rob.*` keys read in code have a schema entry, and vice versa.
Shared keys this room reads: `player.infiniteAbility` (false, quick "Unlimited wipes and no pull cooldown"), `enemy.fire` (true), `enemy.frequency` (1, .1-8), `enemy.bulletSpeed` (1, .1-5), `enemy.<rType>.frequency` and `enemy.<rType>.bulletSpeed` (1; no schema entry for R types, always 1), `spawn.supplies` (true), `room.robotron.gun` ('rapid', choice "First weapon supply", Restart room), `spawn.rate` (1, .1-8), `spawn.stop` (false), `sim.freezeAI` (false), `player.fireRate` (1, .1-8), `player.damage` (1, 0-20), `pickup.invulnerabilityDrop` (.015), per-type `enemy.<rType>.hp/speed/radius/value` (from R_SPECS; ranges .1-5000, 0-600, 3-60, 0-100000), `enemy.hp`, `enemy.speed`, `test.healthScale`. `dv()` returns defaults unless Dev Mode is active in solo (6561).

## 11. Interactions

Calls out: `spawnEnemy`, `devEnemyTune`, `spawnPickup`, `randomGun`, `announce`, `addScore`, `money`, `floatText`, `hurtPlayer`, `damageEnemy`, `creditEnemy`, `splash`, `rocketBlast`, `bonusValue`, `recordBump`, `roomRecord`, `checkSecret`, `clearWave`, `buildGrid`, `nearby`, `coopLiving`, `coopEvent`, `coopAction`, `arcadeInputBlocked`, `menuThemeGuide`, `devBuiltIn`, `devStart`, `devSessionAllowed`, `devStatus`, `devReadouts`, `devButton`, `devGroup/devField/devChoice`, `updateHUD`, `drawExtendedFloor`, `drawPerkEffects`, `drawWarnings`, `drawPickup`, `drawUnit`, `coopDrawPlayer`, `drawTacticalRoll`, `drawTimedProtection`, `drawExpansionEffects`, `drawEffects`, `drawSponsorGift`, `drawDoor`, `hasOpenDoor`, `drawCircuitWorld`, `upright`, `makeSprite`, `rect`, `line`, `audio.play`.

Called from (legacy line: hook it maps to in the rebuild contract):
- 2608/2613 `enterCircuitRoom`: enter (fresh or returning). 323 `makeFloor` sets `room`. 2734 skips floor painting.
- 2688 `updateCircuit`: `rStep` (room step). 3120: generic combat phase logic skipped.
- 2910 `updateEnemies`: `rEnemyUpdate` (enemy update); 1067 `spawnEnemy`: `rInitEnemy`.
- 1252/1271 `damageEnemy`: `rDamageFilter`, `rEnemyDeath` (damage filter, enemy death).
- 2962 `updateBullets`: `rBulletContact` (bullet contact); 2963: `rShotStep`; 2957 `splash`, 1371/1376 minigun, 1399 flame: `rClearShot`.
- 1344 `fireSinglePlayer`: fire gate + `rFire`.
- 1331 `hitPlayer`: resets `r.chain` on a lost life.
- 3076/4183 `updateEffects`: `rFX`. 3473 surround; 3488 `render`: `rDrawWorld`.
- 7170 `arcadeAction`, 5763 T key, 8929 pad, 3872 co-op action: `rEMP` (player action).
- 8887 targeting hook: skip Hulks.
- 7183/7188/7213/476: HUD label, count, objective, weapon name. 7285 markers `HUMAN`; 7220 passive types.
- 2414 secret challenge; 2449/2641 secret room.
- 6548 `rDevSchema`; 6691 `rob-*` buttons: `rDev`; 6707 end arrivals: `spawnStopped`; 6711 finish room: `rFinish`; 6726 spawn guard; 6819 weapon stats; 6865/6866/6870 readouts.
- 8329 `menuStartPractice`: `rPractice`; 8249 guide data; 8285 overlay map; 8560 pause "Room guide".
- 8847 `rSetup()` (before `menuSetup()` at 9364, which rebuilds the title and pause cards).
- 1031 `resetRun` clears `rLocal.bits/rings`.

Globals read/written: `room`, `state` (`robotron`, `phase`, `phaseT`, `encounter`, `giftChosen`, `chain`, `chainT`, `mult`, `shake`, `shots`, `mode`, `lives`), `p`, `coop`, `enemies`, `enemyBullets`, `bullets`, `hazards`, `flames`, `shotLines`, `pickups`, `doors`, `BOUNDS`, `W`, `H`, `view.rotation`, `mouse`, `touch`, `fx`, `dev.values`, `circuit`.

Runtime wrappers that change behaviour:
- 7309 `rStart` wrapped: extra `announce('LAST HUMAN','Save the humans.','',2)` after the wave banner.
- 7131 `announce` wrapped: duration capped at 2.2 s, sub line dropped.
- 4564 co-op `updateEnemies` (switches `p` to the nearest player per enemy), 4579 `hitPlayer`, 4582 `addScore` (team extra lives), 4547 `update` (guests do not simulate; `rFX` runs from 4183 instead).
- 6986 dev `update` (infinite ability refills wipes; `rEMP` checks `player.infiniteAbility` itself).
- No other replacement targets an `r*` function.
Co-op events: `rEMP` and `rRing`/`rBurst` (colour must match `#rrggbb`; power clamped .1-4, radius 1-1000, life .05-3).

## 12. Bugs, oddities, improvements

Proven from the code:
1. Room notices are invisible. `rNotice` writes `r.notice` and the screen-reader `a11yStatus`; nothing ever draws `r.notice` (only assignments exist). Sighted players never see "HUMAN CONVERTED...", "SAVE n HUMANS TO CHARGE AN EMP", "HUMAN LOST...", the EMP charged message, or the per-wave hint after the banner. The hint is not visible at all: the canvas banner (`drawArenaHUD`, 7267) draws only the title `WAVE n / NAME`, and the `announce` caption goes to `#caption` inside `.broadcast-bar`, which `responsive-layout.css` hides with `display:none!important`. Rebuild: a visible notice strip.
2. The arena frame art is dead. `drawExtendedFloor` (7473-7474) fills everything outside (72..888, 82..477) with `#000208` after `rDrawWorld` drew the red frame, chase lights, side ticks and corner crosses there (5708-5712), so none of them show and `r.time` animates nothing visible. Rebuild: draw the frame (chase lights included) in the room view on top of the floor.
3. Inconsistent bounds: players and robots use 12..948 x 22..538; humans 94..866 x 105..458; shells bounce at 67..893 x 77..481; factory children 90..870 x 98..464; pickups 100..861 x 103..454; humans spawn inside 31..917 x 41..507 and snap into their walk box on their first move. A player hugging an edge (x < about 52) cannot be hit by shells. Rebuild: one arena rectangle with per-entity radius.
4. First wave banner never shows: `rWave` announces WAVE 1, the wrapper replaces it with LAST HUMAN, then `arcadeShowRules` sets `state.banner=null`. Also the `sub` argument is always dropped by the announce wrapper. Rebuild: show `WAVE 1 / BREAKOUT` when the rule card closes.
5. Co-op guests get two EMP rings: `rEMP` calls `rRing` with `send=true` (emits `rRing`) and also emits `rEMP`, whose handler draws the same ring again (4136-4137).
6. Room clear plays `clear` twice in one step (`clearWave` and `rFinish`).
7. Two `checkSecret()` calls are no-ops (in `rRescue` and in `rFinish` before `clearWave`), because the room is not cleared yet; the real check is in `finishRoom`.
8. Dev `enemy.<rType>.frequency/bulletSpeed` are read but have no schema entries (the loop at 6401-6411 adds them only for X_SPECS and a fixed id list at 6407, excluding R types), so they are always 1, while the robMachines note says fire multipliers are in the Enemies section.
9. Overdrive only affects the pulse rifle (`rFire`); with a supply gun the notice still says RAPID FIRE and all bullets turn gold, but fire rate is unchanged.
10. A full EMP stock wastes the charge: at `empCap` the third rescue still resets `charge`, says EMP CHARGED and grants overdrive, but adds nothing.
11. Factories (Spheroid, Quark) steer by `seed + sin(rAge*.6)*1.3`, ignoring position, so they drift into a wall and slide or sit clamped there.
12. A second Brain whose target is already being converted by another Brain parks at speed 0 beside the human and never picks another target until that conversion ends.
13. Dead UI from `rSetup`: the pause button `ROBOTRON / RESCUE RULES` is removed when `menuBuildPause` rebuilds the card (it keeps only listed ids); `robTry` loses its text, `.rob-launch` class and click handler to `menuBuildThemes`; the empty `#robGuide` shell is filled by the menu. The rebuild keeps only guide data.
14. Per-wave `history` stores saved/lost/total but not missed or converted; `rob.loopWave` and dev NEXT WAVE change `history.length`, which the secret requires to be exactly 5; the secret hard-codes 37 humans, so changing `rob.humans` makes it impossible. Rebuild: compare against the computed wave total.
15. Bullets are absorbed without damage by robots with `0 < spawn <= .34` (generic hit test uses .34; `rDamageFilter` blocks any `spawn>0`).
16. Grunts killed by Electrodes and Progs killed by EMP skip `rEnemyDeath` or kill credit in different ways (Electrode kills: no score, no kill; EMP Prog: credited, no death burst).
17. Keyboard T (and gamepad Y) in a vehicle fires the EMP; the HUD button leaves the vehicle instead. Only reachable in Dev Mode: R robots are never `VEHICLE_TYPES` (`rTank` is not `tank`), so a vehicle exists here only if a dev spawn adds a jeep, helicopter or tank. The vehicle rescue bonus (+9) is likewise dev-only.
18. `rSpawn` goes through the door-based `spawnEnemy`, which sets door 0's `timer/warn` for every robot (harmless here, invisible).
19. `rDrawWorld` draws every player projectile type as the same line, so rockets, lasers and spread shots lose their normal look; foreign enemy shots draw as sparks.
20. `rWave` with a non-numeric start wave yields `NaN` (clamp passes NaN) and crashes on `R_WAVES[NaN]`; only reachable through a bad dev value.
21. Randomness is `Math.random` and motion uses `sin/cos/atan2/hypot/exp`; the rebuild needs the room's seeded stream and `core/exact-math.ts`.

Improvements that keep every feature and the game-show spirit:
- Visible notice line plus announcer lines on rescue chains (for example a cheer at chain 5) and on "HUMAN LOST"; use the existing announcer clips through the broadcast schedule.
- Show EMP stock and rescue charge (pips) near the player or in the HUD; show `EMP FULL` or pay a cash bonus when a charge would overflow.
- Draw the wave hint on screen for its 6 s, and a per-wave summary (saved/lost/missed) during the rescue window.
- Factories bounce off walls; Brains retarget when their human is already captured.
- Make overdrive apply to whatever gun is held (or rename the notice).
- Store `missed` and `converted` in each history row and a `wavesPlayed` flag for the secret.
- Keep co-op paths (shared EMP, host-owned humans) in the contract's network fields even though themed rooms are solo-only today.

## Verifier additions

Checked against `legacy/js/game.js` 5428-5765, 6296-6559 and the call sites. Over 40 numbers and claims were re-derived from the code (R_SPECS, R_WAVES counts and totals, rSafeSpot scoring, warmups, rescue value and chain cap, capture 78/83, crush 26, knockback clamp and decay, factory clamps, shell bounce walls, fire intervals, overdrive 1.55, shots-to-kill, EMP, wave bonus 22,500, 7,500 clear, all 43 dev fields and ranges, sprite sizes, palette, draw scales, ring and burst formulas, secret rule, sanctuary layout). They match except where edited above.

### V1. The room only runs as a dev session
`rPractice` and every other entry go through `devStart` (6632): `devActivate()` sets `dev.active=true`, `state.devTest=true`, and `records.run=null` (the guide says "Solo practice. Scores and records are not saved."). Consequences:
- `dv(key)` returns `dev.values[key]` (6561). `rPractice` first loads `devBuiltIn('default')`, so every key equals its schema default. Dev Mode wave buttons and quick shortcuts (`data-rob-wave`) do not reset values, so they use whatever values were stored earlier (`devPersist`, localStorage).
- `devEnemyTune` (6590) runs on every spawn: `baseHp = enemy.<t>.hp * enemy.hp`, `hpScale = test.healthScale`, `speed = enemy.<t>.speed * enemy.speed` (drops the ±6 jitter), `r = enemy.<t>.radius`, `value = enemy.<t>.value`.
- After the room is entered, `devLoadout()` (6608) sets `lives = test.lives` (practice forces 5), `shield = test.shield` (0), `invuln = test.skipIntro ? 0 : 2.5` (default 0), and the weapon from `test.weapon` (practice forces `blaster`). `devEnterRoom` also sets `state.banner=null` when `test.skipIntro` is on (default true).
- Starting perks are off in themed rooms and their secrets (`startingPerksEnabled`, 376): `currentPerk()` is null in robotron and in the sanctuary. Sponsor `bonusValue` stats still apply.
- Tour: in the PLAY ALL MAPS tour the side-0 exit is `NEXT TEST: SANCTUARY`. Entering the sanctuary through `devEnterRoom` marks the parent robotron record `cleared/gift/secretUnlocked`, whether or not the secret was earned.

### V2. `rDev(action)` semantics (5730-5733)
Guards: `!dev.active||!devSessionAllowed()` gives `Start a local test first.`; not in the room gives `Enter the Robotron room first.` The body runs with `state.mode` forced to `'play'` (so `rEMP` passes its mode check). A `finally` block always restores the mode, then calls `devReadouts()`, `updateHUD(true)` and `devStatus('Robotron: '+action+'.')`. Every successful action ends with `buildGrid()`.
| Button (data-action `rob-<k>`) | k | Effect |
|---|---|---|
| FILL EMP | `emp` | `emp=empCap`, `empCD=0` |
| USE EMP | `pulse` | `rEMP()` (all normal gates still apply) |
| ADD HUMAN | `human` | `rHuman({x:clamp(p.x+55,110,850), y:p.y})` (y not clamped; adds to `total`/`waveTotal`) |
| RESCUE ALL | `save` | `rRescue(h,p)` for each alive human in list order (chain climbs, full cash, EMP charges and overdrive) |
| CONVERT HUMAN | `convert` | first alive human; Brain = first live `rBrain`, or `rSpawn('rBrain')` at a safe spot (warmup 1.2); then `rConvert` immediately (Prog warmup .7) |
| ADD HULK | `hulk` | `rSpawn('rHulk',{x:clamp(p.x+100,120,840), y:p.y})`, warmup 1.2 |
| CLEAR ROBOTS | `clearWave` | `enemies=[]`, `enemyBullets=[]`; the next `rStep` (stage wave, `ready<=0`) runs the normal wave clear with bonus |
| NEXT WAVE | `next` | `wave>=5 ? rFinish() : rWave(wave+1)`; no history row, alive humans are not marked missed |
| RESTART WAVE | `restartWave` | `rWave(wave)`; `total` keeps growing (the secret's `total===37` then fails) |
| COMPLETE ROOM | `finish` | `rFinish()` (history shorter than 5, so no secret) |
The four wave buttons START ROOM, BRAIN WAVE, TANK WAVE and FINAL WAVE (`data-rob-wave` 1/3/4/5) and the three Quick-tab shortcuts ROBOTRON (1), BRAIN DRAIN (3) and LAST HUMAN (5) set `rob.startWave` and call `devStart('robotron')` from a `#devOverlay` click listener.

### V3. Generic Dev actions in this room (6700-6730)
- `clearEnemies`: `enemies=[]` (robotron keeps nothing), which leads to a wave clear on the next step.
- `endArrivals`: `r.spawnStopped=true` stops factory births only. `rWave` never resets it, so it lasts for the rest of the room.
- `finishRoom`: `rFinish()`. `restart`: `devEnterRoom(current)` then `devLoadout()` (a fresh room).
- Enemy spawner: R types are refused outside the room (`Robotron enemies require the Robotron room.`). Inside it they go through plain `spawnEnemy(type, door)`, not `rSpawn`. They appear at a door with generic `spawn=.55`, with `rInitEnemy` applied, not clamped by `rSafeSpot`. They ignore `rob.enemyCap` (the limit is 200 hostiles). `applyEnemies` re-runs `devEnemyTune` on live robots.
- Readouts (6870): `Robotron wave`, `Humans saved`, `Humans lost`, `Rescue EMP`. `devParticleCount` includes `rLocal.bits`.

### V4. Dev schema outside `rDevSchema`
- `DEV_TABS.robotron = 'Robotron / Rescue'` (6299). `ENEMY_SPECS` and `DEV_NAMES` spread in `R_SPECS` and `R_NAMES` (6297-6298).
- Enemies tab (6401-6411): one group per R type (`enemy-rGrunt` ...), titled with `R_NAMES`. Note: `Spawn this type below, or apply these values to enemies already in the room.` Fields: `hp` (.1-5000 /.1 HP), `speed` (0-600 /1 units/s), `radius` (3-60 /1 units), `value` (0-100000 /10 points), all `New spawn / apply`. There are no `frequency`/`bulletSpeed` fields (bug 8).
- Rooms tab (6430-6444): group `room-robotron` titled `ROBOTRON / LAST HUMAN` with the catalogue challenge as its note. Its only field is `room.robotron.gun` (choice, default `rapid`, `First weapon supply`, `Restart room`). There is no `ENCOUNTERS.robotron`, so no arrival fields, and no hazard. Group `room-sanctuary` has no fields. `spawn.override`/`room.*.mix` list R types, but robotron never uses the generic mix.
- More shared keys read on these paths: `player.respawnInvuln` (3.8, on death), `player.god`, `player.infiniteWeapon` (dev update keeps a supply gun forever), `test.lives`, `test.weapon`, `test.shield`, `test.skipIntro`, `test.entry` (entry door 2; the position is overridden by `rStart`), `fx.shake` (1, shake multiplier).

### V5. Setup styles and body classes
`rSetup` injects these rules verbatim (5748-5754). `.rob-launch` targets the dead `robTry` styling; the rest is live:
```
.rob-launch{width:100%;margin-top:10px!important;border-color:#fa7969!important;background:linear-gradient(100deg,#41222d,#122e36)!important;color:#ffcaad!important}
.robotron-room #compactProtection{top:calc(174px + var(--safe-top))!important}.robotron-room .exit-vehicle{left:calc(15px + var(--safe-left));transform:none}.robotron-room .vignette{box-shadow:inset 0 0 26px #0004}
@media(max-width:650px){.robotron-room #compactProtection{top:calc(185px + var(--safe-top))!important}}
@media(max-height:520px) and (min-aspect-ratio:1/1){.robotron-room #devBadge{left:auto;right:12px;bottom:4px;font-size:6px;padding:3px}.robotron-room #compactProtection{top:auto!important;bottom:calc(70px + var(--safe-bottom));left:calc(10px + var(--safe-left))!important;max-width:150px!important;font-size:8px}}
```
Plus the adaptive rule (7112): `body.adaptive-room:not([data-arena-layout=side]).robotron-room .exit-vehicle{left:calc(12px + var(--safe-left));bottom:calc(15px + var(--safe-bottom));transform:none}`. `rHUD()` (7162, called from `updateHUD` 3511) toggles `body.robotron-room` whenever `room==='robotron'`. Robotron is an adaptive theme (`adaptiveTheme`, 7006), so the body also gets `adaptive-room` and a `data-arena-layout` of `wide` or `portrait`.
No stylesheet in `legacy/css/` mentions robotron.

### V6. Menu guide shell (generic `menuBuildThemes` 8513 and title menu 8463-8497)
Robotron is 4th in `MENU_THEMES` (halo, gauntlet, tilt, robotron, geometry). Its featured tile reads `MAP 04` / `Robotron / Last Human` / `Human rescue + five waves` / `VIEW GUIDE →` (aria `View Robotron / Last Human guide`), and its theme colour is `#f49aab`. The dialog `#robGuide` (heading id `robHeading`) has the eyebrow `FEATURED THEME MAP / ROBOTRON / LAST HUMAN`, the title `LAST HUMAN`, a `← Back` button (`robGuideBack`), the intro with the icon, three numbered rules, a `Controls + room rules` details section, a status line and `START PRACTICE →` (`robGuideStart`, shown only when opened from the title or featured screen). Status line variants: `Solo practice. Scores and records are not saved.`, `Room guide. Return to your current run when ready.` (pause), `Room guide. Open a practice run from the main menu.` The pause menu's `Room guide` button (8560) opens it during a run.

### V7. Smaller behaviour notes
- Captive drawing keys off `h.progress>0`, not `h.captor`. After a Brain lets go, the solid box, bar and `HELP!` stay until progress decays to 0 at 2/s.
- Robots stay frozen for the 0.85 s death animation as well (`rLiving()` needs `deadT<=0`). Knockback and stun countdown still run then; the rescue window and supplies pause.
- Pickups: the generic invulnerability drop uses the default ttl of 14 s. `clearWave` spawns 4 room-clear prizes (`tv`, `cash`, `gold`, `cash`) within ±100/±70 of the player, ttl 45, and its banner caption is `Choose one floating gift. Then leave through an open door.`
- On the return from the sanctuary, `enterCircuitRoom` also announces `BACK TO ROBOTRON` / `Use the north door to continue.` Because `secretVisited` is now set, the purple door stays closed.
- The factory countdown keeps falling below 0 while `spawn.stop`, `spawnStopped` or the child limit blocks it. A child is born on the first step after the block lifts.
- A blocked `rConvert` (enemy cap) sets `progress=.95`, so a capturing Brain retries every ~0.14 s (`.05*2.8`).
- Floating texts (`SAVED $v`, `HUMAN FREE`, `LOST`, `SECRET FOUND`) are drawn by the generic `drawEffects` in the pixel font. Only `rText` labels use Courier New.
