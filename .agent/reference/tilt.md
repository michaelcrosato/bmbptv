# TILT / The Million-Dollar Machine: rebuild reference

Legacy source: `legacy/js/game.js` 5163-5427 (room core, art, guide, practice, Dev Mode, setup) and 7490-7587 (assault waves, the Tilt Engine attack wrapper, boss warning, objective wrapper), plus the call sites and hooks listed in sections 2 and 11. No markup in `legacy/index.html` and no rules in `legacy/css/` mention TILT: all of its DOM and CSS is created at runtime by `tSetup` (5409-5426) and the shared menu builder (8245-8248, 8513-8528).

World units: the world is 960 x 560, `BOUNDS={l:12,r:948,t:22,b:538}` (line 15). `AX(x)` and `AY(y)` are the identity (7007-7008); every `AX(480)` below is just 480. The step is fixed at `STEP=1/60` s (line 15, loop at 8954-8957). All angles are radians, 0 = +x, +y is down (screen).

## 1. Purpose

A pinball table turned into a combat room. Players shoot or magnet-launch steel balls into bumpers, nine drop targets and enemies, survive three enemy assaults, then break the three-phase Tilt Engine boss, whose armour only a steel ball can hurt, and only while its core is open.
It is a themed, tier-3 room reached today only through practice, Dev Mode and the map tour (it is not in `CIRCUIT_ROUTE`, 7448). Its secret room is The Coin Return.

## 2. Line index

| Sub-feature | Legacy lines |
|---|---|
| Header comment | 5163-5164 |
| `T_SPECS` (hp, speed, radius, score) | 5165 |
| `T_NAMES` | 5166 |
| `T_BUMPERS` (3) | 5167 |
| `T_TARGETS` (9, bank, letter) | 5168 |
| `T_COLORS` (bank and bumper colours) | 5169 |
| `tLocal` (presentation-only state) | 5170 |
| `isTilt`, `tState`, `isTEnemy` | 5171-5173 |
| `tInitEnemy` (per-enemy fields) | 5174 |
| `tInit` (room state), later wrapped at 7494-7495 | 5175-5179 |
| `tStart` (entry), later wrapped at 7540-7541 | 5180-5187 |
| `tNotice` (a11y notice) | 5188 |
| `tBurst` (particles, co-op event) | 5189-5194 |
| `tFXStep` (particles, bumper flash, trails) | 5195-5201 |
| `tServe` (new ball) | 5202-5205 |
| `tAim` (aim assist) | 5206-5211 |
| `tLaunch` (launch, heat, tilt) | 5212-5216 |
| `tMagnet` (the T action) | 5217-5229 |
| `tBankHit` (target, bank, combo) | 5230-5238 |
| `tMultiball`, later wrapped at 7536-7537 | 5239 |
| `tSkipBoss`, later wrapped at 7538-7539 | 5240 |
| `tAwaken` (Engine spawn) | 5241-5246 |
| `tFinish` (jackpot, room clear) | 5247 |
| `tDamageFilter` (Engine armour, phases, death) | 5248-5257 |
| `tEnemyDeath` | 5258-5262 |
| `tEnemyUpdate` (mite, sentry, thief), wrapped for the Engine at 7543-7575 | 5263-5274 |
| `tPushFromBumper`, `tPushFromBumpers` | 5275-5276 |
| `tReflect` (circle bounce) | 5277-5281 |
| `tBulletContact` (player shots vs balls, bumpers, targets) | 5282-5291 |
| `tShotWall` (bouncing shots) | 5292-5297 |
| `tStep` (per-step room logic, ball physics) | 5298-5332 |
| Art helpers `tPath`, `tText`, `tMetal` | 5333-5336 |
| `tFloor` (cached painted playfield) | 5337-5352 |
| `tDrawBumper` | 5353-5355 |
| `tDrawEnemy` (Engine and small enemies) | 5356-5373 |
| `tDrawWorld` (layer order) | 5374-5399 |
| `tGuide` | 5400 |
| `tPractice` | 5401 |
| `tDev` (Dev Mode actions) | 5402-5405 |
| `tDevSchema` (three Dev Mode groups) | 5406-5408 |
| `tSetup` (CSS, guide overlay, buttons, dev buttons, key listener) | 5409-5426 |
| `drawExtendedFloor` (shared; TILT palette) | 7471-7490 |
| `T_ASSAULT_NAMES`, `tAssaultInit`, `tInit` wrapper | 7492-7495 |
| `tSpawnAssaultGroup` | 7496-7511 |
| `tAssaultStep` (assaults and boss adds) | 7512-7535 |
| `tMultiball`, `tSkipBoss`, `tStart` wrappers | 7536-7541 |
| Tilt Engine behaviour (`tEnemyUpdate` wrapper) | 7542-7575 |
| `tBossWarning` (aim telegraph) | 7576-7579 |
| `arcadeObjective` wrapper (assault line) | 7580-7587 |
| Room text overrides (`ROOMS.tilt.challenge`, `.spawn`) inside `refineSetup` | 7701-7702 |
| Extra Dev Mode fields (assaults, boss adds) | 6549-6555 |
| `ROOMS.tilt` catalogue row | 2428 |
| `SECRET_RULES.tilt` | 2415 |
| `SECRETS.coinreturn` row | 2450 |
| `ARCADE_RULES.tilt` (rule card) | 1511 |
| Context prompt (tilt entry) | 1568 |
| `MENU_THEMES` tilt entry (guide text) | 8245-8248 |
| Guide icon SVG path | 8268 |
| Gamepad Y for the magnet | 8930 |
| HUD: `tHUD`, action button, objective, boss bar/hint, markers | 7163, 7171, 7184, 7189, 7214, 7220-7226, 7233, 7266, 7286 |
| Co-op: action, enemy fields, burst event, guest FX | 3872, 3979/3986/3993, 4140, 4183 |
| Shared hooks that branch on TILT | 323, 1031, 1067, 1252, 1271, 1372, 1376, 1400, 2543, 2608, 2614, 2688, 2734, 2882, 2910, 2957, 2961-2963, 3076, 3120, 3473, 3488, 6706-6712, 6727, 7005-7012 |

## 3. Mechanics

### 3.1 Room flow

Stages in `state.tilt.stage`: `banks` -> `multiball` -> `boss` -> `clear`.

1. **Entry, first visit** (`enterCircuitRoom` 2600-2616): clears all lists, `makeFloor('tilt')` (323: no floor paint, sets `room='tilt'`), places players at the entry, then `tStart()` (the wrapper), then `arcadeShowRules('tilt')` shows the rule card, which freezes the whole simulation (3092) for up to 4.5 s or until Enter/Space/T. After dismissal the player's input is locked 0.18 s (`arcadeInputLock`).
2. **`tStart` (original, 5180-5187), in order:**
   1. `tInit()` (the wrapper: base init, then `assault=tAssaultInit(false)`).
   2. `state.phase='combat'`, `phaseT=0`, `encounter=null` (the generic wave system never runs here), `giftChosen=false`.
   3. Every player (co-op: all; solo: `p`), index i: `x=480+(i-1)*32`, `y=403`, `invuln=max(invuln,3)`. Solo therefore stands at x=448.
   4. `tServe(474,390)` (straight up at launch speed), then that ball is held by player 0: `held=players[0].pid??0`, `holdT=7`.
   5. Pickups: `invulnerability` at (255,389) and the room gun `dv('room.tilt.gun','rapid')` at (705,389), both with a 40 s lifetime.
   6. Dev only: `tilt.startStage==='boss'` calls `tSkipBoss()`. `'multiball'` fills targets and banks and calls `tMultiball()`, which the wrapper refuses (assaults not done).
   7. `audio.play('go')`.
3. **`tStart` wrapper (7541):** if Dev Mode is active and `startStage==='multiball'`, sets `assault=tAssaultInit(true)` and calls `tMultiball()` (now allowed). Then `announce(stage==='banks'?'TILT / COIL RUSH':'TILT', stage==='banks'?'Clear three assaults. Break the target banks.':'Break the target banks.','',2)`.
4. **Banks stage:** three assaults run (3.10); balls break targets (3.7). Multiball starts only when all 9 targets are down **and** the assaults are done. Whichever comes second triggers it: `tBankHit` calls `tMultiball` when the 9th target falls; `tAssaultStep` calls it when wave 3 ends with all targets already down.
5. **Multiball stage:** 12 s (`tilt.multiballSeconds`), no enemies spawn (the assault step returns for any stage other than `banks` and `boss`). The timer pauses under `spawn.freezeClock`. At 0, `tAwaken()`.
6. **Boss stage:** the Tilt Engine (3.11) plus 29 reinforcements per phase (3.12). Its death calls `tFinish()`.
7. **Clear:** `tFinish` (3.14) calls `clearWave()`, so `state.phase='intermission'`, gifts, then an exit. `tStep` runs only while `state.phase==='combat'`, so nothing on the table simulates after the clear.
8. **Returning to a cleared room** (2608): `tInit(true)`: stage `clear`, all targets and banks true, no balls, assault done. The phase is `'exit'` and `tStart` is not called. The table is drawn with all targets marked (check marks) and no serve ring.
9. **Exits:** `portalList` (2572-2580). The route door is north (side 0), labelled `END ROOM TEST` (TILT is not in `CIRCUIT_ROUTE`; during the Dev map tour it reads `NEXT TEST: ...`) and leading to `finish`. The secret door is west (side 3) to `coinreturn` when unlocked and not yet visited. `ROOMS.tilt.ports=[[0,'last']]` and `pattern:[1,3]` are unused for this room.

### 3.2 Order of one step

The frame (3095-3113) runs `updatePlayer` (player move, then `tPushFromBumpers(p)`, 2882), `updateEnemies` (TILT enemies go to `tEnemyUpdate`, 2910), `updateBoss`, `updateBullets` (`tShotWall`, `tBulletContact`, 2961-2963), `updateItems`, `updateEffects` (`tFXStep`, hazard fuses, 3076), `updateExpansion`, then `updateCircuit` (room time, then `tStep`, 2688). The generic `combat` case skips TILT (3120), so there are no generic supplies or encounter.

`tStep(dt)` (5298-5332), only while `state.phase==='combat'`:
1. `time+=dt`; `noticeT`, `lockT`, `flipper`, `comboT` count down to 0; `heat=max(0,heat-9*dt)` (`tilt.heatCool`); when `comboT===0`, `combo=0`.
2. Every player's `tMagnetCD` counts down to 0.
3. For each ball (3.4).
4. Remove dead balls. If `stage==='clear'` (the Engine died this step), return.
5. Serve: `serveT-=dt`; if `balls.length < (stage==='banks'?1:3)` and `serveT<=0`: `tServe(480,415,-PI/2+rnd(-.28,.28))` and `serveT=2` (`tilt.serveGap`). The timer keeps running below 0 while enough balls exist, so a lost ball is replaced at once if 2 s have passed since the last serve.
6. `tAssaultStep(dt)` (3.10, 3.12).
7. If `stage==='multiball'` and not `spawn.freezeClock`: `multiT-=dt`; at `<=0` `tAwaken()`.
8. If `spawn.supplies`: `supplyT-=dt`; at `<=0`, spawn `Math.random()<.5?'invulnerability':'shield'` at x `Math.random()<.5?245:715`, y 380, lifetime 20 s; `supplyT=18` (`tilt.supplyGap`). The first drop comes at 13 s.

### 3.3 Steel ball data

`tServe(x=480,y=424,angle=-PI/2,owner=0)` (5202): refuses (returns null) when there is no room state, `stage==='clear'`, or `balls.length>=5` (`tilt.ballCap`). Otherwise it pushes `{id:++serial,x,y,vx:cos(angle)*530,vy:sin(angle)*530,r:10,charge:0,mask:0,owner,held:-1,holdT:0,hitCD:0,age:0}` (530 = `tilt.launchSpeed`) and bursts `'#b2ede3'` at power 0.6. Every serve fires the ball at full launch speed.

- `charge` 0..3: bonus damage (+2 per point) and theft immunity (charge >= 1).
- `mask` bits 0-2: bumpers hit since the last circuit. `circuits`: completed circuits on this ball (added on first use).
- `owner`: pid credited for the ball's damage. `held`: -1, or the holder's pid. `holdT`: seconds left before the auto-launch. `hitCD`: scoring and damage cooldown.

### 3.4 Ball physics (per ball, inside `tStep`)

1. `age+=dt`; `hitCD=max(0,hitCD-dt)`.
2. **Held ball:** find the holder: pid matches, `deadT<=0`, alive (co-op: `q.lives>0`; solo: `state.lives>0`), `connected!==false`.
   - No valid holder: `held=-1`, `vy=140` (drops; `vx` unchanged), then falls through to the physics below.
   - Otherwise it snaps to `x=clamp(q.x+cos(q.aim)*26, l+10, r-10)`, `y=clamp(q.y+sin(q.aim)*26, t+10, b-10)`, `holdT-=dt`, and at `holdT<=0` calls `tLaunch(q,b,true)` (an auto-launch). Then `continue`: held balls skip physics and do **not** block enemy shots.
3. Gravity: `vy+=78*dt` (`tilt.gravity`). Speed cap: if `|v|>690` (`tilt.maxSpeed`) scale v down to 690.
4. **Sliced movement:** `steps=max(1,ceil(speed*dt/4))`, `h=dt/steps`, so no substep moves more than 4 units (3 substeps at 690 u/s). For each substep, in this order, stopping if the ball dies:
   1. `x+=vx*h; y+=vy*h`.
   2. **Side walls:** if `x<l+8` or `x>r-8`: clamp into [20,940] and `vx*=-1` (a sign flip, not `abs`).
   3. **Top:** if `y<t+8`: `y=30`, `vy=|vy|`.
   4. **Bottom:** if `y>b-8` (530): if `428<x<532` (within 52 of 480) the ball **drains**: `dead=true`, `drains++`, `combo=0`, `comboT=0`, burst `'#ed9b94'` at (x,534) power 0.7, notice `BALL LOST / FREE REPLACEMENT INCOMING` (2 s), break. Otherwise `y=530`, `vy=-|vy|*0.95`.
   5. **Bumpers** (i=0..2): `tReflect(b,s.x,s.y,28,kick)` with `kick = lockT>0 ? 0 : 105` (`tilt.bumperKick`). On contact **and** `hitCD<=0`: `hitCD=.09`; `charge=min(3,charge+1)`; `mask|=1<<i`; `bumperFlash[i]=.2`; burst in `T_COLORS[i]` at power 0.55; score `(i+1)*100 * (banks[1]?2:1) * (stage==='multiball'?2:1)`; sound `cash`. If `mask===7`: `mask=0`; `circuits++`; `roomRecord().tCircuits=max(existing, circuits)`; the first circuit in this room record also sets `tCircuit=true` and scores 2,500; notice `BUMPER CIRCUIT n/3 ON THIS BALL / KEEP IT ALIVE` (3 s).
   6. **Flippers** (automatic return paddles), only if `vy>0` and `lockT<=0`, for side -1 (left) then +1 (right):
      - pivot `(480+side*163, b-42)` = (317,496) or (643,496); angle `a = side*(flipper>0 ? .50 : -.10)`.
      - tip `ex=pivot-side*108*cos(a)`, `ey=496-side*108*sin(a)`. At rest the tips are (424.5,506.8) and (535.5,506.8); raised, (411.8,444.2) and (548.2,444.2).
      - Closest point on the segment pivot->tip (clamped parameter u). If the distance is under `b.r+8` (18): launch angle `-PI/2 - side*.42` (the left flipper sends the ball up and right, the right flipper up and left), `v=530`, `y=cy-b.r-9`, `flipper=.2`, burst `'#b3e7dd'` power 0.3. There is no score and no charge, and the owner is unchanged.
   7. **Targets:** for each unbroken target, `tReflect(b,s.x,s.y,17,25)`. On the first contact call `tBankHit(i)` and break (at most one target per substep). Collision is a circle of radius 17 even though the target is drawn as a 34x34 square.
   8. **Enemies** (all types, including studio grunts, runners and gunners): skip if `dead`, `spawn>.34`, or `dist>=e.r+b.r`.
      - A thief (`tThief`) not already carrying, with `b.charge<1`: `e.tCarry=true`, `e.tOwner=b.owner`, the ball dies, notice `BALL THIEF / SHOOT IT TO RELEASE THE BALL` (3 s), break.
      - Else if `hitCD<=0`: `tReflect(b,e.x,e.y,e.r,15)`, `hitCD=.12`, damage `7 + charge*2 + (banks[0]?3:0)` (`tilt.ballDamage`; charge is fractional) through `damageEnemy(e,d,false,'pinball',b.owner)`, then `charge=max(0,charge-.4)`. While `hitCD>0` the ball passes **through** enemies (the cooldown is shared with bumpers).
   9. Cap the speed at 690 again.
5. After the substeps, if the ball is still alive: every enemy bullet within `b.r+eb.r` is destroyed (spark `'#fff0b7'`, 2, 40). Free balls are shields.

`tReflect(b,x,y,r,kick=0)` (5277): `d=|b-c|`, `rr=r+b.r`. No contact if `d>=rr`. Otherwise the normal is `n=(b-c)/d` (or (0,1) when d<=.001), the ball is placed at `c+n*(rr+.1)`, and if `v·n<0` the velocity is reflected (`v-=2(v·n)n`). Then `v+=n*kick` is always added. Returns true.

`tPushFromBumper(q,s)` / `tPushFromBumpers(q)` (5275-5276): pushes a player or enemy circle out of each bumper (radius `q.r+28`), and out of the live Engine once its `spawn<=0` (radius `q.r+e.r`, 37 unless Dev-tuned). At a centre distance of .001 or less it pushes toward +x. The Engine lookup is cached per render frame (`tLocal.coreClock` vs the wall-clock `clock`).

### 3.5 Player weapons vs the table

- **Projectile bullets** (`updateBullets` 2961-2962): each tick, `tShotWall(b)` runs first, then `tBulletContact(b)` before the normal enemy hit test.
- `tShotWall(b,hostile=false)` (5292): if x leaves [l,r] or y leaves [t,b] (the true bounds, no inset), clamp and flip that velocity component. Then `tBounces++`. A player shot dies when `tBounces>2` (`tilt.shotBounces`); otherwise `damage*=1.2` and `hitIds.clear()` (it can hit the same enemy again). `angle` is updated. Hostile `tiltBank` shots die at `tBounces>1` (one bounce) and keep their damage. Because the clamp keeps shots inside the bounds, the generic out-of-bounds death never happens: shots end by bounce count, lifetime or a hit. Rockets: one that runs out of lifetime (`b.t<=0`) still splashes at its clamped position (2961); one killed by the bounce count, by touching a free ball or by an unbroken target dies with **no** splash (those paths `continue` before the splash code); one bouncing off a bumper just reflects.
- `tBulletContact(b)` (5282-5291), first match wins:
  1. **Free balls:** swept test on the segment from (`b.px`,`b.py`) to (`b.x`,`b.y`); hit if the closest distance is under `ball.r+b.r+1`. Ball `v += dir(b.v)*140` (`tilt.shotImpulse`), `owner=b.owner??0`, `charge=min(3,charge+.12)`, the shot dies, spark `'#94e9dc'` (3, 65).
  2. **Bumpers:** `tReflect(b,s.x,s.y,28)` (no kick): `tBounces++`, `damage*=1.2`, angle updated, `hitIds.clear()`, dies if `tBounces>2`, spark `'#e8d28d'` (3, 65).
  3. **Unbroken targets** within `19+b.r`: the shot dies. A hint `STEEL BALLS BREAK TARGETS` (`'#e8d28d'`, size .7) appears at (x, y+24), at most once per 3 s (`tLocal.hitHint`, shared with the Engine hint).
- **Minigun (hitscan, 1372, 1376):** free balls join the ray test with radius `ball.r+2`. A hit ball gets `v += dir*140*.55` (77), `owner=p.pid`, `charge+=.08` (max 3). The ray stops at the ball (no pierce past it). The ray ignores bumpers and targets and does not bounce.
- **Flamethrower (1400):** each free ball within `reach+ball.r` and inside the cone (`halfAngle+.1`) gets `v += aimDir*70`, `charge+=.18` (max 3), `owner=p.pid`.
- **Splash** (rockets, 2957): each free ball within `r+ball.r` of the blast gets `v += n*240` (away from the centre), `charge=min(3,charge+1)`, `owner`. Hazard explosions use `explode`, not `splash`, so they do not move balls.
- **Screen wipe** (`detonateWipe`): sets every enemy's `spawn=0` (the Engine too), clears enemy bullets and hazards, and deals `'nuke'` damage, which the Engine filter rejects.

### 3.6 Magnet, launch, heat and tilt

`tMagnet()` (5217-5229), the T action for the local player `p`:
1. Returns false if `arcadeInputBlocked()` or `p.rollT>0`.
2. Returns false unless the room state exists, `state.mode==='play'`, `state.phase==='combat'`, `p.deadT<=0` and `state.lives>0`.
3. Co-op guest: `coopAction('tiltMagnet')`, returns true (the host runs `tMagnet` as that player, 3872).
4. Returns false if `p.tMagnetCD>0`.
5. If `p` holds a ball: `tLaunch(p,ball)`. This works even during a tilt lock.
6. If `lockT>0`: notice `MAGNET COOLING / {ceil(lockT)}s` (1 s), returns false.
7. `range = 185 * (banks[2] ? 1.4 : 1)` (`tilt.magnetRange`; 259 with the AIM bank). Find the nearest free ball with `dist<range` (strict).
8. None found: notice `MOVE CLOSER TO A STEEL BALL` (2 s), `tMagnetCD=.2`, false.
9. Catch: `held=p.pid??0`, `holdT=4` (`tilt.holdSeconds`), `vx=vy=0`, `tMagnetCD=.25`, notice `BALL HELD / AIM / T TO LAUNCH` (4 s), sound `power`, burst `'#84eed6'` power 0.4, true. The ball teleports to the player's hands on the next step; there is no pull animation. Each player holds at most one ball.

`tAim(q,b)` (5206-5211): start from `q.aim` (or `-PI/2` if not finite). If `tilt.aimAssist` is on: the candidates are every unbroken target plus the live Engine (even when closed). Take the candidate whose bearing **from the ball** is within 0.24 rad of the aim and closest to it, and snap to that bearing.

`tLaunch(q,b,automatic=false)` (5212-5216), in order:
1. `a=tAim(q,b)`, `held=-1`, `holdT=0`, `owner=q.pid??0`, `v=530` along a, `charge=max(charge,1)` (a launched ball is always charged), `hitCD=.08`, `q.tMagnetCD=.28`.
2. `flipper=.22` (both flippers flick up), `heat=clamp(heat+28,0,100)` (`tilt.heatPerLaunch`), burst `'#b4f6e5'` power 0.65, sound `laser`.
3. If `heat>=100`: `lockT=3.5` (`tilt.lockSeconds`), `overheats++`, notice `TILT! / MAGNET COOLING / KEEP SHOOTING` (3.5 s), sound `warning`.
4. Otherwise notice `AUTO LAUNCH / MAGNET READY` if automatic, else `BALL LAUNCHED / BANK A SHOT` (1.7 s).

Heat facts: it cools at 9 per second, so four quick launches (28 x 4 = 112) tilt the machine (three never can: 84) and a launch every 28/9 = 3.11 s or slower never does. Auto-launches add heat too. While `lockT>0`: catching is refused, bumpers give no kick and are drawn grey, and the flippers do not collide (so balls drain more easily) and are drawn dull. The player keeps full move and fire control. Heat is not shown anywhere on screen (see 12).

### 3.7 Targets, banks, combo, multiball

`tBankHit(i)` (5230-5238): ignored if the target is already down or `stage!=='banks'`.
1. `targets[i]=true`, `combo++`, `comboT=3`, score `250*min(6,combo)`, burst in the bank colour at power 1.5, float `TARGET DOWN` at (x, y+17) in the bank colour (size .8), sound `cash`.
2. If this completes the bank (its 3 targets) and it was not yet banked: `banks[bank]=true`, score 1,500 (`tilt.bankValue`), pickup at (480,392) with a 25 s lifetime: bank 0 `spread`, bank 1 `shield`, bank 2 `invulnerability`. Notice (4 s): `POWER BANK / BALL DAMAGE UP`, `CASH BANK / BUMPER PAYOUT DOUBLED` or `AIM BANK / MAGNET RANGE UP`. Sound `clear`.
3. If all 9 are down: `tMultiball()`.

Bank effects, permanent for the visit: POWER (bank 0) adds +3 ball damage; CASH (bank 1) doubles bumper payouts; AIM (bank 2) multiplies magnet range by 1.4.

The combo resets 3 s after the last target and on any drain.

`tMultiball()` wrapper (7537): if assaults are not done, notice `BANKS CLEAR / FINISH THE ASSAULTS` (3 s) and stop. Base (5239): refused in stages `multiball`, `boss` and `clear`. Otherwise `stage='multiball'`, `multiT=12`, `lockT=0`, `heat=0`, three serves at (380,375), (480,375), (580,375) with angles `-PI/2 + (i-1)*.4` (each respects the ball cap), `enemyBullets=[]`, notice `MULTIBALL / DOUBLE BUMPER PAYOUTS` (5 s), `announce('MULTIBALL!','Three target banks are down. Keep the balls alive. The machine is waking up.','',2.5,'SHOOT / CATCH / BANK / CASH')`, sound `nuke`.

### 3.8 Scoring

| Event | Cash |
|---|---|
| Target down | 250 x min(6, combo) |
| Bank complete | 1,500 (`tilt.bankValue`) |
| Bumper hit (0, 1, 2) | 100 / 200 / 300, x2 with the CASH bank, x2 in multiball |
| First bumper circuit in this room record | 2,500 once |
| Kill (value x chain multiplier 1-5, via `creditEnemy`) | mite 180, sentry 360, thief 500, Engine 12,000; studio grunt 100, runner 150, gunner 300 |
| Enemy drop (20% of TILT enemy deaths, not when `noDrop`) | 65% `cash` / 35% `gold` pickup |
| Engine defeated (`tFinish`) | 15,000 jackpot (`tilt.jackpot`) + 12 pickups (8 cash, 4 gold) |
| Room clear (`clearWave`) | tier 3 x 2,500 = 7,500 + 4 pickups (tv, cash, gold, cash) + gifts |

### 3.9 Small enemies

Specs from `T_SPECS` (`[hp, speed, radius, score]`, fed through `spawnEnemy` 1061-1076). HP is multiplied by `coopHealthScale()` (connected players in co-op, `test.healthScale` in Dev Mode) and speed gets `rnd(-6,6)`.

`tInitEnemy(e)` (5174): `tAge=0, tPhase=1, tOpen=false, tPause=0, tCarry=false, tTell=0, tAttack=0, shootT=2.2`. Assault groups then set `spawn=1.2`, `shootT=1.5+(i%7)*.18`.

`tEnemyUpdate(e,dt)` (5263-5274), for all TILT types except the Engine (the wrapper at 7544 sends the Engine elsewhere). In co-op, `p` is switched to the nearest player per enemy (2897).
1. `tAge+=dt`; return while `spawn>0` (the spawn countdown runs in `updateEnemies`: -dt per step).
2. **Target:** a thief not carrying chases the nearest free ball (`held<0`), or `p` if there is none. Everyone else targets `p`. `dir` is the unit vector to the target; `factor=1`.
3. **Sentry** (`tSentry`): `factor = d<220 ? -.35 : d<270 ? 0 : 1` (backs off, holds, approaches). `shootT-=dt` (not scaled). While `0<shootT<.5`: `tTell=shootT`, `aim=atan2(p-e)` (it re-aims every step, so the shot tracks the player until release). At `shootT<=0` and `enemy.fire`: angle `a=aim`, speed `125*enemy.bulletSpeed*enemy.tSentry.bulletSpeed` (`tilt.enemyShotSpeed`), `tTell=0`. If `enemyBullets.length<180`, push `{x:e.x+cos(a)*18,y:e.y+sin(a)*18,vx,vy,r:4,t:5,type:'tiltBank',dead:false,tBounces:0}` (it bounces once off walls). `shootT=3.2/enemy.frequency/enemy.tSentry.frequency` (`tilt.sentryGap`). Sound `enemyShot`, which has no recipe (12).
4. **Carrying thief:** `factor=-.65` (flees from `p` at 0.65 x speed). If `x<l+18`, `x>r-18` or `y<t+18`, it escapes: `dead=true` with no credit and no drop, notice `BALL STOLEN / A NEW BALL IS ON ITS WAY` (2 s), return. The bottom edge is not an exit.
5. **Separation:** `v=dir`; for each other live non-Engine enemy from the grid (`nearby`) within 30 units, add `(e-o)/l` (not normalised afterwards, so crowded enemies move faster).
6. Move: `x=clamp(x+vx*speed*factor*dt, l, r)`, same for y. Then `tPushFromBumpers(e)`.
7. **Contact:** if `p.deadT<=0` and `dist(e,p)<e.r+p.r-2`, `hitPlayer()` (one hit, 25). The enemy survives contact.

Coil mites (`tMite`) chase the player at 59 u/s and do contact damage. Thieves chase balls at 72 u/s.

Damage to small TILT enemies is the generic `damageEnemy` (1249-1271): hp, `hit=.08`, sound `hit`, and a 1.5% `invulnerability` drop (`pickup.invulnerabilityDrop`) before `tEnemyDeath`. Balls, shots, flames, splash and wipes all damage them.

`tEnemyDeath(e,noDrop)` (5258-5262): burst (thief `'#d49eec'`, others `'#f5c47a'`) at power 1.1. A carrying thief releases its ball: `tServe(e.x,e.y,-PI/2,e.tOwner||0)` (ball cap applies). If `!noDrop` and `random<.2`: `spawnPickup(random<.65?'cash':'gold',e.x,e.y)` (14 s lifetime).

Studio enemies (grunt, runner, gunner) spawned by assaults use the standard AI and sprites (`drawUnit`). They are not pushed out of bumpers.

### 3.10 Assault waves (banks stage)

`tAssaultInit(done=false)` (7493): `{wave:1, waveSize:192, left:done?0:192, totalSpawned:0, pulse:0, gap:1, breakT:0, done}` (`tilt.waveSize`, read at init).

`tAssaultStep(dt)` (7512-7535), called from `tStep`:
1. Returns if `spawn.stop`, `sim.freezeAI`, or `t.spawnStopped` (Dev "end arrivals"). Creates `t.assault` lazily (done if the stage is not `banks`).
2. `cap = min(140, max(0, 120))` (`tilt.enemyCap`); `live` = living non-Engine enemies.
3. Boss stage: see 3.12, then return.
4. Returns if `a.done` or the stage is not `banks`.
5. If `a.left<=0` and `live===0`:
   - wave 3: `done=true`, notice `ASSAULTS CLEAR / FINISH THE TARGET BANKS` (3 s); if all targets are down, `tMultiball()`; return.
   - else `wave++`, `left=waveSize`, `breakT=3` (`tilt.waveBreak`), `gap=0`, `announce('TILT / '+wave+' OF 3', T_ASSAULT_NAMES[wave-1],'',1.6)`, `enemyBullets=[]`.
6. If `breakT>0`: count it down and return.
7. `gap-=dt*spawn.rate`. If `left>0`, `gap<=0` and `live<cap`: `made=tSpawnAssaultGroup(min(round(20), left, cap-live), wave)` (`tilt.groupSize`), `left-=made`, `gap = made ? 3.4 : .25` (`tilt.spawnGap`).

Wave 1 therefore opens 1 s into combat with 20 enemies, adds 20 every 3.4 s while fewer than 120 are alive, and holds 192 in total (9 groups of 20 plus 12). The next wave starts 3 s after the last enemy of a wave dies. There are 576 enemies over the three waves.

`tSpawnAssaultGroup(count,wave,bossGroup=false)` (7496-7511). `group=a.pulse++`; `players=coopLiving()`. For i in 0..count-1:
- Try up to 24 positions: `side=(group+i+attempt)%4`, `u=.09+((i*37+group*17+attempt*23)%83)/100`.
  - side 0: `(l+u*(r-l), t+30)`; side 1: `(r-30, t+u*(b-t))`; side 2: `(l+u*(r-l), b-30)`; side 3: `(l+30, t+u*(b-t))`.
  - Accept if every living player is more than 130 away and every bumper centre more than 50 (`s.r+22`) away. If none of the 24 is valid, skip this enemy.
- `n=(totalSpawned+i)%20`. `pin = tilt.waveMix==='pinball' || wave===1 || bossGroup`.
- Type from `n` (table 4.4). `spawnEnemy(type,(group+i)%4)`, then override the position, `spawn=1.2`, `shootT=1.5+(i%7)*.18`, `made++`.
- `totalSpawned+=made`; return `made`.

### 3.11 The Tilt Engine

**`tSkipBoss()`** (Dev "boss" start and `JUMP TO ENGINE`; `tPractice(stage)` could pass `'boss'`, but its only caller, `menuStartPractice` 8328, calls `tPractice()`, so practice always starts at `banks`): the wrapper (7539) sets the assault to done; the base (5240) fills targets and banks, sets `stage='banks'`, clears enemies, enemy bullets, hazards and balls, serves at (380,380) and (580,380), then `tAwaken()`.

**`tAwaken()`** (5241-5246): refused in `boss` and `clear`.
1. `stage='boss'`, `multiT=0`, `lockT=0`, `heat=0`, `enemyBullets=[]`, `hazards=[]`.
2. `e=spawnEnemy('tEngine',0)` (hp 300 x scale, r 37, speed 0; door 0 flashes), then `x=480`, `y=168`, `spawn=1.6`, `tPause=.3`, `shootT=3`, `tOpen=false`.
3. If fewer than 2 balls, `tServe()` (480,424, straight up).
4. Every living player: `invuln=max(invuln,2.5)`.
5. `announce('THE TILT ENGINE','Launch steel balls into the core when its shutters open. Normal gunfire cannot break its armor.','',3,'WATCH THE CORE / CHARGE BALLS ON BUMPERS')`, sound `warning`.

**Behaviour** (`tEnemyUpdate` wrapper, 7544-7575), each step:
1. Return while `spawn>0`. `tPause=max(0,tPause-dt)`; return while `tPause>0`. So `tAge`, the shutters, movement and the shot timer all freeze during the spawn and the phase break.
2. `tAge+=dt`; `phase=tPhase`.
3. **Shutters:** `cycle=max(2, 6.4-(phase-1)*.6)` (`tilt.bossCycle`), `window=min(cycle-.7, 3.4-(phase-1)*.25)` (`tilt.bossOpen`), `tOpen = (tAge % cycle) >= cycle-window`. Each cycle starts closed.

   | Phase | Cycle | Closed | Open |
   |---|---|---|---|
   | 1 | 6.4 s | 3.0 s | 3.4 s |
   | 2 | 5.8 s | 2.65 s | 3.15 s |
   | 3 | 5.2 s | 2.3 s | 2.9 s |

4. **Sway** (phases 2 and 3, only while closed): `targetX=480+sin(tAge*.65)*(phase===3?145:80)`; x moves toward it at up to 140 u/s. y stays at 168.
5. **Shot timer:** `shootT-=dt*enemy.frequency*enemy.tEngine.frequency`. When `shootT<=.7` and `tTell<=0`: `aim=atan2(p-e)` (locked once, not re-aimed), `tTell=.7`. Then every step `tTell=max(0,min(tTell,shootT))`, so the telegraph lasts the final 0.7 s.
6. **Fire** at `shootT<=0`: `tAttack++`, `tTell=0`, `shootT=1.65/(1+(phase-1)*.16)` (`tilt.bossFireGap`: 1.65 / 1.4224 / 1.25 s; the divisor is 1, 1.16, 1.32). If `enemy.fire`:
   - `shot(a,speed,bank)` spawns at `e+44*(cos a,sin a)` with r 4, lifetime 6 s, type `'tiltBank'` if bank else `'tilt'`, `tBounces:0`, capped at 180 enemy bullets.
   - `speed=(155+phase*18)*enemy.bulletSpeed*enemy.tEngine.bulletSpeed` (173 / 191 / 209). `tilt.enemyShotSpeed` does not apply.
   - **Aimed fan** when `phase===1` or `tAttack` is odd: for k from -(phase+2) to phase+2, `shot(aim+k*.16, speed, phase===1)`. That is 7 / 9 / 11 shots; only phase 1's fan bounces.
   - **Ring** otherwise (phases 2-3 on even attacks): `n = phase===3 ? 22 : 18`, `offset=tAttack*.31`. For k in 0..n-1, if `k % floor(n/2) > 1`, `shot(offset+k*TAU/n, speed*.85, true)`. This gives 14 shots (phase 2) or 18 (phase 3), with two opposite gaps two slots wide, rotating each ring.
   - Sound `enemyShot` (silent, 12).
   - **Floor marks** (phase >= 2 and `spawn.hazards`; this runs even when `enemy.fire` is off): for each living player, push `{x:clamp(q.x,l+36,r-36), y:clamp(q.y,t+36,b-36), r: phase===3?42:34, t:1.25, max:1.25, dead:false}` while `hazards.length<24`. The shared effect step (3076) counts `t` down; at 0 it calls `explode` (sound `boom`), leaves a decal, and hits every player inside r (`coopAreaHit` in co-op; helicopters are exempt).
7. **Magnetic pull** (phase 3, while closed): every free ball gets `v += unit(e-b)*155*dt`.

There is no contact damage (the wrapper never reaches the contact check). Players and TILT enemies are pushed out of the core (radius +37). Balls bounce off it via the enemy loop in 3.4 (kick 15, every 0.12 s).

**`tBossWarning()`** (7576-7579), drawn under everything else: if the Engine is alive, `tTell>0` and `spawn<=0`, a dashed line (`setLineDash([9,9])`, alpha .28, `'#ffd998'`, width 2) from the Engine 600 units along `aim`.

**`tDamageFilter(e,damage,kind,owner)`** (5248-5257), called from `damageEnemy` after its `spawn>.34` guard. It returns false for anything but the Engine, and true (handled) for the Engine:
1. Blocked if `tPause>0`, `!tOpen` or `kind!=='pinball'`: at most once per 2.5 s (`tLocal.hitHint` against `state.t`), float `SHUTTERS CLOSED` (if not open) or `USE A STEEL BALL` at (x, y+53), `'#e4c785'`, size .85.
2. Otherwise `bound = tPhase<3 ? maxHp*(3-tPhase)/3 : 0`. `hp=max(bound + (tilt.holdBoss && tPhase===3 ? .01 : 0), hp-damage)`. Then `floatDamage`, `hit=.13`, burst `'#f4c978'` at power 1, sound `boom`.
3. If `hp<=0`: `dead=true`, `creditEnemy(e)` (the 12,000 score; `creditPid` is not set), `tFinish()`.
4. Else if `tPhase<3` and `hp<=bound+.001`: `tPhase++`, `tPause=1.6`, `tAge=0`, `tOpen=false`, `enemyBullets=[]`, `hazards=[]`, every living player `invuln>=2`, then `announce('ENGINE / PHASE '+tPhase, ...)`, with duration 1.8:
   - phase 2: caption `Watch the red shot fans. Keep a ball ready for the open core.`, sub `OVERDRIVE`;
   - phase 3: caption `The core pulls steel balls inward. Use its pull to set up a shot.`, sub `MAGNETIC MELTDOWN`.

Each phase is a third of max hp (100 solo). Surplus damage never carries into the next phase. A fresh launch deals 9 (12 with POWER); a fully charged ball with POWER deals 16.

### 3.12 Boss reinforcements

Inside `tAssaultStep`, stage `boss`: `e` is the living Engine; return if there is none, or while `spawn>0` or `tPause>0`. If `t.bossAssault` is missing or its phase differs from `e.tPhase`, it becomes `{phase:e.tPhase, left:29, gap:3}` (`tilt.bossAdds`). Then `gap-=dt*spawn.rate`. If `left>0`, `gap<=0` and `live<min(cap,72)`: `made=tSpawnAssaultGroup(min(6,left,min(cap,72)-live), e.tPhase, true)` (the pinball mix), `left-=made`, `gap=made?4.8:.25`. Per phase that is 6, 6, 6, 6, 5 enemies at 4.8 s intervals, the first about 3 s after the phase goes live.

### 3.13 Pickups and supplies

| When | Pickup | Where | Lifetime |
|---|---|---|---|
| Room start | `invulnerability` | (255,389) | 40 s |
| Room start | `dv('room.tilt.gun','rapid')` | (705,389) | 40 s |
| POWER bank | `spread` | (480,392) | 25 s |
| CASH bank | `shield` | (480,392) | 25 s |
| AIM bank | `invulnerability` | (480,392) | 25 s |
| Every 18 s, first at 13 s (`spawn.supplies`) | 50% `invulnerability` / 50% `shield` | x 245 or 715 (50/50), y 380 | 20 s |
| TILT enemy death, 20% | 65% `cash` / 35% `gold` | enemy position | 14 s |
| Any enemy death via `damageEnemy`, 1.5% | `invulnerability` | enemy position | 14 s |
| Jackpot | `i%3?'cash':'gold'` for i=0..11 | x 280+(i%6)*80, y 240+floor(i/6)*80 | 45 s |

`spawnPickup` clamps positions to x 100..861, y 103..454.

### 3.14 Finish

`tFinish()` (5247), refused if the stage is already `clear`:
1. `roomRecord().tSummary={drains, overheats:overheats||0, engineDown:true}`.
2. `stage='clear'`, `balls=[]`, `lockT=0`, `heat=0`, `enemies=[]` (remaining adds vanish uncredited), `enemyBullets=[]`, `hazards=[]`.
3. The 12 jackpot pickups, then `addScore(15000)`, then a burst `'#f8d980'` at (480,168), power 3.
4. `clearWave()`: phase `intermission`, room bonus 7,500, `finishRoom()`, `announce('ROOM CLEAR / $7,500','Choose one floating gift. Then leave through an open door.','',3,'PICK ONE / WALK TO AN EXIT')`, a host "gifts" voice line, sound `clear`, 4 pickups, `offerSponsorGifts()`.
5. Notice `JACKPOT! / TAKE ONE GIFT / USE A DOOR` (8 s), sound `clear` (a second time in the same step).

### 3.15 Secret challenge and The Coin Return

`SECRET_RULES.tilt` (2415): `maxHits:3`, no time limit. It is met when `tCircuits>=3`, `tSummary.drains===0`, `tSummary.overheats===0` and `tSummary.engineDown`. `conditionMet` (2548-2551) also needs the room cleared with 0 deaths, 0 wipes, 0 continues and `damageHits<=3`. It is judged once, when the room clears (`checkSecret` 2562).
- Clue: `Finish with 3 complete bumper circuits on one ball, no drains or overheats, at most 3 hits, no lives lost or wipes.`
- Progress: `{tCircuits}/3 CIRCUITS ON ONE BALL / NO DRAINS OR OVERHEATS`, followed by the shared ` / {hits}/3 HITS`.

"Circuits on one ball": `b.circuits` counts per ball object. A ball can carry its count from the banks stage through multiball into the boss stage. A stolen or drained ball loses it, and the room record keeps the best.

`SECRETS.coinreturn` (2450): name `THE COIN RETURN`, short `COIN RETURN`, parent `tilt`, theme `vault`, kind `secretBonus`, challenge `A hidden payout tray. Collect the gold before the timer ends.`, spawn `No enemies / 12-second gold sweep`, colour `#f1ce8d`. It runs on the shared prize-room code (`startSecretPrizes`), with Dev field `room.coinreturn.bonus` (12 s, range 1-300).

### 3.16 HUD, objective, markers

- **Objective line** (circuit HUD, `drawCircuitHUD` 7244-7249: `TILT / {objective}`; there is no route-number prefix because TILT is not in `CIRCUIT_ROUTE`):
  - banks stage (wrapper 7582-7587): `ASSAULT {wave}/3 / {left + live non-Engine} LEFT / TARGETS {k}/9`, or `TARGETS {k}/9` once the assaults are done;
  - multiball: `MULTIBALL {ceil(multiT)}s`;
  - boss: `TILT ENGINE`;
  - clear: `''` (the shared `CLEAR / {door label}` takes over).
- **Action button** (`#exitVehicle`, 7184-7189): label `LAUNCH` if the local player holds a ball, else `COOL {ceil(lockT)}s` during a lock, else `MAGNET`. aria-labels: `Launch the held steel ball`, `Magnet cooling. N seconds.`, `Catch a nearby steel ball`. A tap calls `arcadeAction` -> `tMagnet` (7171, 7372).
- **Boss bar** (`drawArenaHUD` 7262-7266): pink hp bar up to 300 px wide with ticks at 1/3 and 2/3, `PHASE {tPhase}/3` right-aligned above it. `arcadeBoss()` (7221-7226) returns the name `TILT ENGINE`, but nothing draws `chief.name`; the name only appears through the objective line (`TILT ENGINE`).
- **Boss hint** (7233): `CATCH A BALL / WAIT FOR OPEN CORE` while spawning, paused or closed; `CORE OPEN / LAUNCH A STEEL BALL` while open.
- **Off-screen markers** (7286): free balls `BALL` (priority 1); in the banks stage unbroken targets `TARGET` (priority 2); the Engine `!` (priority 3, pink, `ARCADE_MARKER_TYPES`).
- **Context prompt** (1568), combat only: `T / Y: CATCH BALL → AIM → T / Y: LAUNCH` (`ROOM ACTION: ...` with touch).
- **Rule card** (1511): action `CATCH. AIM. LAUNCH.`, steps `T: catch a nearby steel ball.` / `Aim, then T again to launch.` / `Balls break targets and the open core.`
- `tHUD()` (7163) only toggles `body.tilt-room`. The heat gauge, combo, notice text and hold timer are not shown.

### 3.17 Co-op in the legacy code

The rewrite keeps themed rooms solo (see CODEBASE-MAP 2.4), but the legacy code does support co-op here, and the rewrite's network fields should allow it:
- The host simulates. `state.tilt` travels in the snapshot's `world` object. The enemy fields `tAge tPhase tOpen tPause tCarry tTell tAttack tOwner` are in `COOP_FIELDS.enemies` (3979, 3986).
- A guest's T press sends action `tiltMagnet`; the host runs `tMagnet()` as that player (3872).
- `tBurst` emits the co-op event `tBurst {x,y,color,power}`. The guest validates it, replays it locally, and lights a bumper when the burst is within 2 units of a bumper centre (4140). Guests run `tFXStep` once per render frame (4183).
- Per-player: `tMagnetCD`, `aim`, one held ball each. Enemy targeting and contact use the nearest player (the `p` switch). Engine floor marks target every living player.
- Enemy bullets' `tBounces` is not in `COOP_FIELDS.enemyBullets`, and guests extrapolate bullets without walls, so bank shots visibly pass the wall on a guest until the next snapshot.
- `tNotice` writes the a11y status only when solo or when `p` is the host's own player, so guests get no notices.

## 4. Data tables

### 4.1 Enemy specs (`T_SPECS` 5165, `T_NAMES` 5166)

| Type | Name | HP | Speed | Radius | Score | Colour (body ring) |
|---|---|---|---|---|---|---|
| `tMite` | Coil mite | 2 | 59 | 11 | 180 | `#e3bf78` |
| `tSentry` | Bank-shot sentry | 4 | 24 | 14 | 360 | `#e69686` |
| `tThief` | Ball thief | 5 | 72 | 13 | 500 | `#c294e3` |
| `tEngine` | The Tilt Engine | 300 | 0 | 37 | 12000 | see 9 |

### 4.2 Bumpers (`T_BUMPERS` 5167) and colours (`T_COLORS` 5169)

| i | x | y | r | Colour | Label | Base payout |
|---|---|---|---|---|---|---|
| 0 | 340 | 226 | 28 | `#f3b857` | 100 | 100 |
| 1 | 620 | 226 | 28 | `#78ead3` | 200 | 200 |
| 2 | 480 | 315 | 28 | `#ec8b94` | 300 | 300 |

### 4.3 Targets (`T_TARGETS` 5168)

| i | x | y | Bank | Letter |
|---|---|---|---|---|
| 0 | 150 | 146 | 0 POWER (`#f3b857`) | P |
| 1 | 150 | 211 | 0 | W |
| 2 | 150 | 276 | 0 | R |
| 3 | 423 | 103 | 1 CASH (`#78ead3`) | C |
| 4 | 480 | 103 | 1 | A |
| 5 | 537 | 103 | 1 | $ |
| 6 | 810 | 146 | 2 AIM (`#ec8b94`) | A |
| 7 | 810 | 211 | 2 | I |
| 8 | 810 | 276 | 2 | M |

`ADAPTIVE_BUMPERS` and `ADAPTIVE_TARGETS` (7005) are copies that `adaptiveReset` (7012) restores. Keep one immutable table instead.

### 4.4 Assault mix (`n=(totalSpawned+i)%20`, 7506-7507)

| Pool | n 0-7 | 8-10 | 11 | 12-13 | 14-15 | 16 | 17 | 18-19 |
|---|---|---|---|---|---|---|---|---|
| Pinball (wave 1, boss adds, or `waveMix='pinball'`) | mite | mite | mite | mite | sentry | sentry | sentry | thief |
| Wave 2 mixed, "HOUSE RAID" | grunt | grunt | runner | runner | runner | runner | gunner | gunner |
| Wave 3 mixed, "JACKPOT RIOT" | mite | runner | runner | sentry | sentry | gunner | gunner | thief |

Exact rules: pinball `n<14 mite, n<18 sentry, else thief`; wave 2 `n<11 grunt, n<17 runner, else gunner`; wave 3 `n<8 mite, n<12 runner, n<16 sentry, n<18 gunner, else thief`.

`T_ASSAULT_NAMES=['COIL RUSH','HOUSE RAID','JACKPOT RIOT']` (7492).

### 4.5 Tilt Engine attack numbers

| Phase | HP band (solo) | Fire gap | Shot speed | Fan shots | Fan bounces | Ring (even attacks) | Floor mark r | Sway amplitude | Pull |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 300-200 | 1.65 s | 173 | 7 (every attack) | yes | none | none | none | no |
| 2 | 200-100 | 1.4224 s | 191 | 9 on odd attacks | no | 14 of 18 slots, speed 162.35, bouncing | 34 | 80 | no |
| 3 | 100-0 | 1.25 s | 209 | 11 on odd attacks | no | 18 of 22 slots, speed 177.65, bouncing | 42 | 145 | 155 u/s² while closed |

Fan spacing is 0.16 rad. The ring rotates by `tAttack*.31` rad. `tAttack` is not reset between phases.

### 4.6 Catalogue row (`ROOMS.tilt`, 2428)

`name:'TILT / THE MILLION-DOLLAR MACHINE'`, `short:'TILT'`, `tier:3`, `theme:'tilt'`, `kind:'tilt'`, `count:9`, `ports:[[0,'last']]`, `secret:'coinreturn'`, `clue:SECRET_RULES.tilt.clue`, `challenge` and `spawn` (text in 5), `color:'#edc48b'`, `gun:'rapid'`, `pos:[350,334]` (map), `pattern:[1,3]`. The theme guide's accent colour is `#e2a78b` and its icon is `tilt` (8245, 8268). The icon's verbatim SVG markup is in Verifier additions V6.

## 5. Player-facing text

On-screen text is drawn in the world or HUD. **A11y only** means the text goes only to the `#a11yStatus` live region through `tNotice`; `state.tilt.notice` is never drawn (12). Banner subtitles (`sub`) are discarded by the `announce` wrapper at 7131-7133, which also caps durations at 2.2 s.

| Where | Text | Lines |
|---|---|---|
| Initial notice (not even sent to a11y) | `SHOOT STEEL BALLS / T: CATCH + LAUNCH` | 5176 |
| A11y only | `TILT! / MAGNET COOLING / KEEP SHOOTING`; `AUTO LAUNCH / MAGNET READY`; `BALL LAUNCHED / BANK A SHOT`; `MAGNET COOLING / {n}s`; `MOVE CLOSER TO A STEEL BALL`; `BALL HELD / AIM / T TO LAUNCH`; `POWER BANK / BALL DAMAGE UP`; `CASH BANK / BUMPER PAYOUT DOUBLED`; `AIM BANK / MAGNET RANGE UP`; `MULTIBALL / DOUBLE BUMPER PAYOUTS`; `JACKPOT! / TAKE ONE GIFT / USE A DOOR`; `BALL STOLEN / A NEW BALL IS ON ITS WAY`; `BALL LOST / FREE REPLACEMENT INCOMING`; `BUMPER CIRCUIT {n}/3 ON THIS BALL / KEEP IT ALIVE`; `BALL THIEF / SHOOT IT TO RELEASE THE BALL`; `ASSAULTS CLEAR / FINISH THE TARGET BANKS`; `BANKS CLEAR / FINISH THE ASSAULTS` | 5215-5235, 5239, 5247, 5270, 5311, 5314, 5320, 7525, 7537 |
| Floating text | `TARGET DOWN`; `SHUTTERS CLOSED`; `USE A STEEL BALL`; `STEEL BALLS BREAK TARGETS` | 5232, 5251, 5289 |
| Banners (title, caption, dropped sub) | `TILT / COIL RUSH` + `Clear three assaults. Break the target banks.`; `TILT` + `Break the target banks.`; `MULTIBALL!` + `Three target banks are down. Keep the balls alive. The machine is waking up.` (sub `SHOOT / CATCH / BANK / CASH`); `THE TILT ENGINE` + `Launch steel balls into the core when its shutters open. Normal gunfire cannot break its armor.` (sub `WATCH THE CORE / CHARGE BALLS ON BUMPERS`); `ENGINE / PHASE 2` + `Watch the red shot fans. Keep a ball ready for the open core.` (sub `OVERDRIVE`); `ENGINE / PHASE 3` + `The core pulls steel balls inward. Use its pull to set up a shot.` (sub `MAGNETIC MELTDOWN`); `TILT / 2 OF 3` + `HOUSE RAID`; `TILT / 3 OF 3` + `JACKPOT RIOT` | 7541, 5239, 5245, 5255, 7527 |
| Table art | floor watermark `TILT`; header `T I L T !` and `BMBP / TABLE 01` (landscape only); target letters `P W R C A $ A I M`, `✓` when down; `POWER`, `AIM`; bumper labels `100 200 300`; `BALL RETURN / PLAYERS ARE SAFE`; held ball `LAUNCH`; Engine label `PHASE BREAK` / `CORE OPEN / HIT WITH BALL` / `ARMORED / WAIT FOR GREEN` | 5345, 5378-5381, 5383, 5393, 5364 |
| HUD | objective strings, button labels, aria-labels, boss bar, boss hint, markers, context prompt (3.16) | 7184-7189, 7214, 7225, 7233, 7286, 7584, 1568 |
| Rule card | `CATCH. AIM. LAUNCH.` / `T: catch a nearby steel ball.` / `Aim, then T again to launch.` / `Balls break targets and the open core.` | 1511 |
| Room row (original) | challenge `Use steel balls to break three target banks. T catches a nearby ball; T again launches it. All nine targets start multiball. Defeat the Tilt Engine with steel balls when its core is green. Rapid launches overheat the magnet.`; spawn `Coil mites, bank-shot sentries, ball thieves, and the Tilt Engine` | 2428 |
| Room row (override, what players see) | challenge `Clear three 192-enemy assaults and break all nine targets. Then defeat all three Tilt Engine phases. Steel balls damage the open core.`; spawn `576 attackers in three assaults / 20 per group / 120 active maximum` | 7701-7702 |
| Secret | clue and progress (3.15); Coin Return row (3.15) | 2415, 2450 |
| Theme guide | name `TILT / Pinball`, title `TILT`, kind `Steel balls + target banks`, intro, three rules (`MOVE THE BALLS`, `BREAK THE TARGETS`, `STOP THE ENGINE`) and controls text; verbatim text in Verifier additions V6 | 8245-8248 |
| Buttons | `TRY TILT / THE PINBALL ROOM` (title menu), `TILT / ROOM RULES` (pause) | 5420-5421 |
| Dev Mode | `START TABLE`, `START TILT ENGINE`, `SERVE A BALL`, `CATCH / LAUNCH`, `CLEAR TARGET BANKS`, `JUMP TO ENGINE`, `COOL MAGNET`, `TRIGGER TILT`, `CLEAR STEEL BALLS`, `COMPLETE ROOM`, quick shortcuts `TILT TABLE`, `TILT ENGINE`; statuses `Start a local test first.`, `Enter the TILT room first.`, `TILT test action applied.`, `Pinball enemies require the TILT room.`; readouts `Steel balls` (count), `Table stage` (stage or `None`), `Magnet heat` (`{round(heat)}%` or `None`) | 5403-5405, 5422-5423, 6727, 6870 |
| Dev labels | every label and group note in 10 | 5406-5408, 6551-6555 |

## 6. State

**Room state** (`state.tilt`, built by `tInit` 5176 plus the wrapper 7495; everything is plain data):

| Field | Type | Start (first visit / returning) | Notes |
|---|---|---|---|
| `time` | s | 0 | counts only in combat; drives the marquee blink |
| `stage` | `'banks'\|'multiball'\|'boss'\|'clear'` | banks / clear | |
| `targets` | bool[9] | false / true | |
| `banks` | bool[3] | false / true | |
| `balls` | Ball[] (see 3.3) | [] | cap 5 at serve; multiball can reach 5 |
| `serial` | int | 0 | ball id counter |
| `spawnT` | s | 3 | **unused** |
| `serveT` | s | 0.8 | |
| `supplyT` | s | 13 | |
| `multiT` | s | 0 | |
| `heat` | 0..100 | 0 | |
| `lockT` | s | 0 | tilt lock |
| `flipper` | s | 0 | raised-flipper timer |
| `drains` | int | 0 | copied to `tSummary` |
| `overheats` | int | absent (treated as 0) | copied to `tSummary` |
| `combo`, `comboT` | int, s | 0, 0 | |
| `notice`, `noticeT` | string, s | see 5, 7 | never drawn |
| `assault` | `{wave,waveSize,left,totalSpawned,pulse,gap,breakT,done}` | done=false / true | |
| `bossAssault` | `{phase,left,gap}` | absent | created per Engine phase |
| `spawnStopped` | bool | absent | Dev "end arrivals" |

**Per player:** `tMagnetCD` (s; reset to 0 in `tInit`), plus the shared `aim`, `pid`, `x`, `y`, `r`, `deadT`, `lives` and `connected`. The held ball is found by `ball.held===pid`, not stored on the player.

**Per enemy** (TILT types): `tAge`, `tPhase` (1-3), `tOpen`, `tPause`, `tCarry`, `tTell`, `tAttack`, `tOwner` (pid of the stolen ball), `shootT` and `aim`, plus the common fields (`hp`, `maxHp`, `speed`, `r`, `value`, `spawn`, `hit`, `dead`, `credited`, ...).

**Per run / between rooms** (`circuit.records.tilt`, via `roomRecord()`): `tCircuits` (best circuits on one ball), `tCircuit` (first-circuit bonus paid), `tSummary {drains, overheats, engineDown}`, plus the shared `cleared`, `gift`, `secretUnlocked`, `secretVisited`, `kills`, `score`, `time`, `damageHits`, `deaths`, `wipes`, `continues` and `chain`. `state.tilt` is rebuilt on every entry. It is left stale in `state` after leaving, and `tState()` returns null outside the room.

**Presentation only** (`tLocal` 5170; must stay out of the World):
- `fx`: particles `{x,y,vx,vy,t,max:.7,a,spin,size,color}`, at most 400;
- `trails`: `Map<ballId, [x,y][]>` with up to 12 points each;
- `pad`: gamepad Y edge;
- `canvas`: the floor cache;
- `bumperFlash[3]`: seconds;
- `hitHint`: sim time of the next allowed hint float;
- `coreClock`, `core`: the Engine cache.

`resetRun` (1031) clears `fx` and `trails`, and `adaptiveReset` (7013) drops `canvas`.

## 7. Controls and input

- **T key** (5425, capture listener on `window`): when `isTilt()`, `state.mode==='play'`, not a repeat, and the target is not an input, select or textarea, it calls `preventDefault` and `stopImmediatePropagation`, then `tMagnet()`. The rule card's listener (1672) is registered earlier and dismisses the card with T first.
- **Gamepad** 0, button 3 (Y) (8930): rising edge (`tLocal.pad`) -> `tMagnet()` in play mode.
- **Touch or click** on the room action button `#exitVehicle` -> `arcadeAction()` -> `tMagnet()` (7171, 7372).
- **Aim:** the player's normal `aim` (mouse, right stick, touch fire stick) positions the held ball and sets the launch direction. Move and fire are unchanged. Starting perks are off in themed rooms (`startingPerksEnabled`).
- **Esc** while `state.mode==='tiltGuide'` closes the guide (5425). Every other key is ignored by this listener in that mode.
- **Dev Mode clicks:** `[data-tilt-start]` in `#devOverlay` sets `tilt.startStage` and calls `devStart('tilt')`; `data-action="tilt-*"` calls `tDev(*)` (6691).

## 8. Sounds and voice

Recipes are in `audio.play` (139). The co-op host also mirrors every `play` as a `sound` event, throttled to 65 ms per name (4618).

| Moment | Sound | Recipe |
|---|---|---|
| Room start | `go` | tone 1320->660 Hz square, 0.3 s, gain .15 |
| Launch (manual or auto) | `laser` | tone 1300->430 saw, .07 s, gain .065; shares the 70 ms `lastShot` throttle with player guns |
| Tilt (overheat), Engine awakens | `warning` | tone 330->500 saw, .22 s, gain .1 |
| Magnet catch | `power` | 392, 494, 587, 784 Hz square arpeggio, .14 s each, 65 ms apart |
| Bumper hit, target down, enemy multiplier up | `cash` | 1174 Hz .07 s + 1568 Hz .14 s at +55 ms, square; not throttled |
| Bank complete, jackpot (twice: `tFinish` and `clearWave`) | `clear` | 523/659/784/1047 Hz square .24 s, 120 ms apart, plus crowd |
| Multiball | `nuke` | noise .9 s + saw 190->23 Hz .7 s + crowd |
| Engine damaged; floor mark explodes | `boom` | noise .36 s + saw 95->28 + sine 52->22 |
| Small TILT enemy damaged | `hit` | 180->55 square .04 s + noise; 55 ms throttle |
| Sentry shot, Engine volley | `enemyShot` | **no case in the switch: silent** (bug) |

Voice: TILT's own `announce` calls pass `voice=''`, so the room triggers no announcer clip. The shared code still plays the host line from `clearWave` (`pickHost('gifts')`), streak lines every 11 kills (`creditEnemy`), the death voice (`hitPlayer`) and `powerup` on pickups.

## 9. Drawing

All drawing is in world space inside the camera transform (render 3483-3498), except the HUD. `upright(x,y,fn)` counter-rotates text and sprites when the camera turns the arena 90 degrees (portrait whole-arena view, 7391). Primitives are `rect`, `line`, `ellipse(x,y,rx,ry,c)` and `ring` (a 12-sided outline). `tText` uses the canvas font `bold {size}px "Courier New",monospace`, not the pixel font.

**Layer order in `tDrawWorld`** (5375-5399):
1. `tFloor()`: the cached `W x H` canvas, rebuilt only when W or H change (5337-5351):
   - vertical gradient `#142b31` (0), `#153b39` (.55), `#0c242e` (1);
   - cabinet fill `#311e23` inset 3, gold frame `#bc9360` (w2) inset 8;
   - playfield: the gradient re-filled over bounds ±9, rail `#aebfb2` w4 at ±7, inner edge `#07141e` w5;
   - clipped inside bounds -4: 26 light rays from (480,181) to (-192+i*53.3, 600) (odd i `#bdd9bb08` w1, even `#ddb2740c` w13); watermark `TILT` in `900 116px Impact,sans-serif`, `#8bc7b60c`, at (480,389); 1600 speckles 2x1 at `x=l+(sin(i*123.45)+1)*(r-l)/2`, `y=t+(sin(i*85.54)+1)*(b-t)/2` (odd `#c3d8c405`, even `#030d1309`); two mirrored side rails (two cubic Béziers through x=480±318/290/204/214/230/83/85, y 392/323/343/189/83/123/219), stroked `#111923` w12 then `#b9c4b1` w3;
   - chevron lane marks at x 213 and 747, y 332/356/380, `#b1d4bd33` w2.

   The rails and chevrons are decoration only; there is no collision.
2. `drawExtendedFloor()` (shared, 7471-7490): with the TILT palette `['#153b39','#73baad']` it repaints everything **outside** (72,82)-(888,477) flat, with a 40-unit grid at alpha .18, a frame at (3,13,954,534) w3, and the four door rails (the rail lights `#7cf4c5` when open). This covers most of the cabinet border `tFloor` just drew.
3. `tBossWarning()`.
4. Marquee: bulbs (r 3.2) every 21 units from x 24 to W-20 along y 14 and y H-14. A bulb is lit (`#f2d39b`) if `!fx || (floor(time*5)+i)%5<3`, else `#684333`.
5. Landscape only: `T I L T !` at (W*.23, 31), size 18, `#e6c28d`; `BMBP / TABLE 01` at (W*.78, 31), size 11, `#d6b885`.
6. Targets: shadow ellipse (x, y+5, 22x18, `#03131e66`); base 34x34 (`#9a926e`, or `#13292c` when down); face 28x29 (bank colour, or `#1e433e`); upright letter at size 18 (`#1b3237`), or `✓` (`#6aab94`) when down; a down target also gets a ring r20 in its bank colour.
7. `POWER` at (151,315) and `AIM` at (810,315), size 9, in the bank colours.
8. `tDrawBumper` (5353-5355):
   - shadow (x+3, y+8, 36x31, `#020c15aa`);
   - glow `shadowBlur = fx&&lit ? 26 : 0`;
   - discs: r+5 `#a9b6a5`, r+2 `#253e44`, r-1 (`#fff4c7` when lit, `#53544d` when locked, else its colour), r-7 `#19353b`, ring r-10 in its colour;
   - upright label at size 11 (white when lit);
   - when lit, an expanding ring `r+8+(1-flash/.2)*20` at alpha `flash*4`.
9. Flippers (5382): at pivot (480±163, 496) rotated `side*(flipper>0?.5:-.1)`:
   - outer polygon `[0,-12],[-s*102,-7],[-s*119,0],[-s*102,7],[0,12]` in `#142229`;
   - inner `[0,-9],[-s*99,-5],[-s*111,0],[-s*99,5],[0,9]` in `#d4d4b4` (`#73675d` when locked);
   - stripe `#f2bf7a` w2;
   - a metal pivot of r 7.

   The drawn length is 119; the collision length is 108.
10. Drain grate: (429,534) 102x17 `#050d16`, 9 bars `#435359`; text `BALL RETURN / PLAYERS ARE SAFE` at (480,531), size 7, `#adbea9`.
11. While not clear: the serve ring at (480,412), r 17, `#9ad9ca`, alpha .35.
12. `drawPerkEffects()`; floor marks: fill `#fa8b90` at alpha .18, ring `#f79d91` w2 at alpha .8, and a shrinking countdown ring `#fff0c2` w1 of radius `max(2, r*t/max)`.
13. Pickups (upright).
14. Enemies (upright): `tDrawEnemy` for TILT types, `drawUnit` for studio types.
15. Players (upright).
16. Player shots: a 2-px line from `px,py` (or `x-vx*.014`) to `x,y`, gold `#f7d67f` once bounced, else the weapon colour or `#b6f6da`. Rockets are drawn as lines here.
17. Enemy shots: `#703841` disc r+2 under a `#ff969e` disc r. `tilt` and `tiltBank` look the same.
18. Balls:
    - trail when `fx && tilt.trails` and not held: segment i at alpha `i/n*.33`, width `r*i/n*1.2`, `#fbe1a7` if `charge>=1` else `#8be7d6`;
    - shadow ellipse (x+3, y+7, 12x8, `#03101a88`);
    - charged: ring r15 `#f5d88b` at alpha .25;
    - `tMetal(x,y,10)`: a radial gradient from (x-.35r, y-.4r) with stops `#ffffff` 0, `#edf8ed` .18, `#899a9b` .38, `#233c46` .66, `#91b3b7` .83, `#18292d` 1; outline `#b6c7bf`; highlight ellipse `#ffffff`;
    - held: a dashed [5,6] aim preview 105 long along `tAim` (alpha .6, `#a1f7d9`, w1.5) and an upright `LAUNCH` (size 7, `#baf5db`) 19 above.
19. `tLocal.fx` particles: rotated `size*3 x 2` rects, alpha `t/max`.
20. `drawExpansionEffects()` (flames, shot lines), `drawEffects()` (explosions, sparks, floaters), sponsor gifts (upright), open doors, `drawCircuitWorld()` (portals, rides).
21. Mouse crosshair (when mouse aiming, not touch): ring r7 plus ±11 cross in `#a8f4dc`.

Decals and door warnings are not drawn in TILT. The surround outside the arena is `#0b181e` (3473).

**`tDrawEnemy`** (5356-5373), called inside `upright(e.x,e.y)`. While spawning, alpha is `clamp(1-spawn/1.1,.25,1)`.
- **Engine:**
  - shadow ellipse (x, y+15, 66x44, `#020c15aa`);
  - body rotated `sin(state.t*8)*.025` in phase 3 when `fx` (a shudder);
  - 12 teeth at radius 39: 14x14 `#97835f` with a highlight `#d2bc8a`;
  - discs: r47 `#5e6155`, r40 `#091e26`, ring r43 `#d0ba84` w2;
  - **open:** glow (`#91ead9`, blur 22 when `fx`) on disc r25 `#81f0d1`, disc r15 `#f8f1c6`, and 4 blocks `#163f42` orbiting at `tAge` rad/s;
  - **closed:** five shutter slats 62x9 `#6f7665` with highlights `#b6b499`, and two red eyes 18x6 `#ed7874`;
  - upright label 66 below: `PHASE BREAK` / `CORE OPEN / HIT WITH BALL` / `ARMORED / WAIT FOR GREEN`, size 8, `#88f2d5` when open, else `#efa593`.

  There is no hit flash for the Engine.
- **Small enemies:**
  - shadow (x, y+8, 16x9, `#03111999`);
  - the whole sprite spins at `tAge*1.9` (mite) or `*.6` rad;
  - 6 spokes 8x4 `#b1b6a0` at radius 9, disc r `#3e4e4e`, a ring r-2 and a 14x8 face in the type colour (`#ffffff` while `hit>0`), and eyes 3x3 `#10222a`;
  - a carrying thief draws a small metal ball (r 7) 20 above;
  - a sentry telegraph while `tTell>0`: a dashed [5,7] line 200 long along `aim`, `#f39392` w1, alpha .5.

**fx=false** (the Settings effects toggle, `saved.fx`; it defaults to the inverse of prefers-reduced-motion):
- 6 instead of 20 particles per unit of burst power;
- no bumper glow and no open-core glow;
- no phase-3 shudder;
- the marquee stays fully lit;
- no ball trails;
- no screen shake (shared).

Everything else is unchanged.

**Guide overlay:** `tSetup` creates `#tiltGuide.overlay.hidden` (dialog, modal). `menuBuildThemes` (8513-8528) fills it from `MENU_THEMES` (8245-8248): header `FEATURED THEME MAP / TILT / PINBALL`, title `TILT`, icon, intro, three numbered rules, a "Controls + room rules" details block, a status line, and `START PRACTICE →`. Injected CSS (5410-5416): `.tilt-launch` button skin; `.tilt-room #compactProtection{top:var(--tilt-hud-bottom,145px)}` (the variable is never set); two media rules that move `.exit-vehicle` and `#compactProtection`. Line 7112 adds `.adaptive-room.tilt-room .exit-vehicle` placement.

## 10. Tuning

`dv(key,default)` (6561) returns the Dev value only in an active local solo Dev session.

**Group `tiltStart`**, tab `tilt` ("TILT / Pinball"), title "The Million-Dollar Machine", note "Local room tests. Steel balls break targets and the exposed boss core. Player shots steer balls." (5406, 6551-6555):

| Key | Default | Range / step | Unit | Label | Applies |
|---|---|---|---|---|---|
| `tilt.startStage` | `banks` | choice: `banks` "Target banks", `multiball` "Multiball", `boss` "The Tilt Engine" | | Start stage | Next room |
| `tilt.enemyCap` | 120 | 0-140 / 1 (the code also clamps to 140) | enemies | Maximum active table enemies | Next arrival |
| `tilt.spawnGap` | 3.4 | 0.5-30 / 0.1 | s | Time between assault groups | Next arrival |
| `tilt.supplyGap` | 18 | 2-60 / 1 | s | Time between protection drops | Next drop |
| `tilt.groupSize` | 20 | 1-30 / 1 | enemies | Enemies per assault group (help: "Original rate: 1 every 3.4 seconds. Default: 20 every 3.4 seconds. Active cap limits simultaneous enemies.") | Next group |
| `tilt.waveSize` | 192 | 20-600 / 1 | enemies | Enemies in each assault | Next room |
| `tilt.waveMix` | `mixed` | choice: `mixed` "Pinball / studio / mixed", `pinball` "Pinball enemies only" | | Assault enemy mix | Next group |
| `tilt.waveBreak` | 3 | 0-10 / 0.5 | s | Pause between assaults | Next assault |
| `tilt.bossAdds` | 29 | 0-100 / 1 | enemies | Boss reinforcements per phase | Next phase |

**Group `tiltPhysics`** (advanced), "Steel balls and magnet", note "Physics uses fixed steps and speed limits. The ball return cannot take a player life." (5407):

| Key | Default | Range / step | Unit | Label | Applies |
|---|---|---|---|---|---|
| `tilt.gravity` | 78 | 0-300 / 5 | units/s² | Ball pull toward return | Live |
| `tilt.launchSpeed` | 530 | 150-1000 / 10 | units/s | Launch speed (label is just this; the value also drives serves and flippers) | Next launch |
| `tilt.maxSpeed` | 690 | 200-1400 / 10 | units/s | Maximum ball speed | Live |
| `tilt.shotImpulse` | 140 | 20-500 / 10 | units/s | Push from player shots (label is just this; the minigun uses x0.55) | Next shot |
| `tilt.bumperKick` | 105 | 0-400 / 5 | units/s | Push from bumpers | Next bounce |
| `tilt.ballDamage` | 7 | 1-100 / 1 | HP | Base steel ball damage | Next hit |
| `tilt.ballCap` | 5 | 1-8 / 1 | balls | Maximum steel balls | Next serve |
| `tilt.serveGap` | 2 | 0.2-10 / 0.1 | s | Ball replacement interval | Next serve |
| `tilt.magnetRange` | 185 | 50-1000 / 5 | units | Magnet catch range | Next catch |
| `tilt.holdSeconds` | 4 | 1-20 / 0.5 | s | Time before automatic launch | Next catch |
| `tilt.aimAssist` | true | check | | Small target aim correction | Live |
| `tilt.shotBounces` | 2 | 0-8 / 1 | bounces | Player shot bounces | Next bounce |

**Group `tiltRisk`** (advanced), "Heat, payouts and the Engine", note "Heat disables the magnet and return paddles. It does not remove player control." (5408):

| Key | Default | Range / step | Unit | Label | Applies |
|---|---|---|---|---|---|
| `tilt.heatPerLaunch` | 28 | 0-100 / 1 | % | Heat per magnet launch | Next launch |
| `tilt.heatCool` | 9 | 1-50 / 1 | %/s | Heat removed per second | Live |
| `tilt.lockSeconds` | 3.5 | 0.5-15 / 0.5 | s | Tilt lock duration | Next tilt |
| `tilt.multiballSeconds` | 12 | 1-90 / 1 | s | Multiball length | Next multiball |
| `tilt.bossCycle` | 6.4 | 2-20 / 0.1 | s | Boss shutter cycle | Live |
| `tilt.bossOpen` | 3.4 | 1-20 / 0.1 | s | Boss open time in each cycle | Live |
| `tilt.bossFireGap` | 1.65 | 0.5-12 / 0.1 | s | Boss shot interval | Next attack |
| `tilt.sentryGap` | 3.2 | 0.5-12 / 0.1 | s | Sentry shot interval | Next attack |
| `tilt.enemyShotSpeed` | 125 | 40-500 / 5 | units/s | Enemy shot speed (sentries only) | Next shot |
| `tilt.holdBoss` | false | check | | Do not defeat the final boss phase | Live |
| `tilt.bankValue` | 1500 | 0-50000 / 100 | cash | Cash per completed target bank | Next bank |
| `tilt.jackpot` | 15000 | 0-100000 / 500 | cash | Room jackpot | Room clear |
| `tilt.particles` | 1 | 0-3 / 0.1 | x | Table particle count | Next burst |
| `tilt.trails` | true | check | | Steel ball trails | Live |

**Shared keys this room reads:**

| Key | Default | Schema |
|---|---|---|
| `room.tilt.gun` | `rapid` | group `room-tilt` (tab rooms), "First weapon supply", every weapon, "Restart room" (6442) |
| `spawn.stop` | false | quick/helpers "Pause enemy arrivals and wave timer" (6334) |
| `sim.freezeAI` | false | quick/helpers "Freeze enemy and boss behavior" (6333); TILT enemies stop moving, and the assault step stops |
| `spawn.rate` | 1 | rooms/spawnAll 0.1-8 "Arrival frequency multiplier" (6423) |
| `spawn.freezeClock` | false | rooms/spawnAll "Wave timer does not advance" (6424); freezes the multiball timer |
| `spawn.supplies` | true | rooms/spawnAll "Enable automatic weapon supplies" (6427) |
| `spawn.hazards` | true | rooms/spawnAll "Enable room floor attacks" (6428); Engine floor marks |
| `enemy.fire` | true | quick/helpers "Enemies can fire" (6335) |
| `enemy.frequency`, `enemy.bulletSpeed` | 1 | enemies/enemyAll (6399-6400) |
| `enemy.tSentry.frequency`, `.bulletSpeed`; `enemy.tEngine.frequency`, `.bulletSpeed` | 1 | per-type groups, 0.1-8 and 0.1-4 (6407-6409) |
| `enemy.{tMite,tSentry,tThief,tEngine}.{hp,speed,radius,value}` | `T_SPECS` | per-type groups (6402-6406), applied through `devEnemyTune` |
| `enemy.hp`, `enemy.speed` | 1 | enemies/enemyAll |
| `test.healthScale` | 1 | quick "Simulated team health" 1-4 (6328) |

## 11. Interactions

**TILT calls into shared code:**
- `spawnEnemy`, `damageEnemy`, `creditEnemy`, `hitPlayer`, `spawnPickup`, `addScore`, `floatText`, `floatDamage`, `announce`, `clearWave`, `roomRecord`, `coopLiving`, `coopEvent`, `coopAction`, `nearby`, `buildGrid`, `spark`, `audio.play`, `upright`, `drawUnit`, `coopDrawPlayer`, `drawPickup`, `drawSponsorGift`, `drawDoor`, `hasOpenDoor`, `drawCircuitWorld`, `drawPerkEffects`, `drawExpansionEffects`, `drawEffects`, `drawExtendedFloor`, `menuThemeGuide`;
- Dev helpers `devBuiltIn`, `devStart`, `devSessionAllowed`, `devStatus`, `devReadouts`, `devGroup`, `devField`, `devChoice`, `devButton`, `arcadeInputBlocked`.

**Shared code calls into TILT** (all guarded by `isTilt()` or `isTEnemy`):

| Caller | Line | TILT function / effect |
|---|---|---|
| `makeFloor` | 323 | no floor paint; `room='tilt'` |
| `resetRun` | 1031 | clears `tLocal.fx`, `trails` |
| `spawnEnemy` | 1067 | `tInitEnemy` |
| `damageEnemy` | 1252 | `tDamageFilter` (after the `spawn>.34` guard) |
| `damageEnemy` death | 1271 | `tEnemyDeath` (small TILT enemies) |
| Minigun | 1372, 1376 | balls in the ray test, impulse |
| Flamethrower | 1400 | ball push |
| `chooseRoomEnemy` | 2543 | Dev override types restricted to TILT |
| `enterCircuitRoom` | 2608, 2614 | `tInit(true)` returning / `tStart()` |
| `updateCircuit` | 2688 | `tStep` |
| `paintRoomFloor` | 2734 | skipped |
| `updatePlayer` | 2882 | `tPushFromBumpers(p)` |
| `updateEnemies` | 2910 | `tEnemyUpdate` |
| `splash` | 2957 | ball push |
| `updateBullets` | 2961-2963 | `tShotWall`, `tBulletContact`, hostile `tShotWall` for `tiltBank` |
| `updateEffects` | 3076 | `tFXStep` |
| `update` combat case | 3120 | generic wave logic skipped |
| `drawSurround`, `render` | 3473, 3488 | `#0b181e`; `tDrawWorld` |
| HUD | 3511, 7163 | `tHUD` |
| Co-op | 3872, 3993, 4140, 4183 | `tMagnet`; enemy fields; `tBurst` replay; guest `tFXStep` |
| Dev actions | 6691, 6706, 6707, 6712, 6727 | `tDev`; clear enemies keeps the Engine; `spawnStopped=true`; finish -> `tFinish`; spawn guard |
| Dev readouts | 6870 | ball count, heat |
| `adaptiveTheme`, `adaptiveReset` | 7006, 7012 | adaptive layout on; restore tables; drop the floor cache |
| `arcadeAction`, `updateHUD` | 7171, 7184-7189 | `tMagnet`, button label |
| `arcadeObjective` (base) | 7214 | multiball/boss objective |
| `arcadeBoss`, `arcadeBossHint` | 7220-7233 | boss bar, hint |
| `adaptiveMarkers` | 7286 | ball and target markers |
| `menuStartPractice` | 8328 | `tPractice()` |
| Gamepad poll | 8930 | `tMagnet` |
| Boot | 8847 | `tSetup()`; `tDevSchema()` at 6548 (load time) |

**Globals TILT writes:**
- `state.tilt`, `state.phase`, `state.phaseT`, `state.encounter`, `state.giftChosen`;
- `enemies`, `enemyBullets`, `hazards` (reassigned or cleared);
- players' `x`, `y`, `invuln`, `tMagnetCD`;
- `roomRecord().tCircuits`, `.tCircuit`, `.tSummary`;
- `#a11yStatus` text; `dev.values['tilt.startStage']` and the practice test values.

**Globals TILT reads:** `p`, `coop`, `state`, `BOUNDS`, `W`, `H`, `fx`, `view.portrait`, `view.rotation` (through `upright`), `clock`, `mouse`, `touch`, `pickups`, `bullets`, `sponsorGifts`, `doors`.

**Runtime wrappers that change TILT behaviour:**

| Wrapper | Line | Effect |
|---|---|---|
| `tInit=function` (`refineTInit`) | 7494-7495 | adds `state.tilt.assault` |
| `tMultiball=function` (`refineTMultiball`) | 7536-7537 | blocks multiball until the assaults are done |
| `tSkipBoss=function` (`refineTSkip`) | 7538-7539 | marks the assaults done first |
| `tStart=function` (`refineTStart`) | 7540-7541 | Dev multiball start; opening banner |
| `tEnemyUpdate=function` (`refineTEnemy`) | 7543-7575 | the entire Tilt Engine AI |
| `arcadeObjective=function` (`refineArcadeObjective`) | 7581-7587 | assault objective |
| `announce=function` (`arcadeBaseAnnounce`) | 7131-7133 | caps banner duration at 2.2 s and drops every `sub` |
| `audio.play=function` | 4616-4618 | co-op host mirrors sounds |
| `hitPlayer=function`, `addScore=function` | 4579, 4582 | co-op bookkeeping |
| `updateHUD` chain | 7176, 7672, 9352 | button label, boss hint |
| `devStart` chain | 7325, 7646, 8814 | used by practice and Dev starts |
| `updateEnemies=function` (co-op) | 4564 | restores `p` after the per-enemy nearest-player switches |
| `refineSetup` | 7701-7702 | rewrites `ROOMS.tilt.challenge` and `.spawn` after the Dev schema captured the old challenge as the `room-tilt` group note |

## 12. Bugs, oddities and improvements

**Provable bugs:**
1. **`enemyShot` is silent.** Sentries (5269) and the Engine (7565) call `audio.play('enemyShot')`, and the switch in `audio.play` (139) has no such case. Every enemy volley in the room makes no sound, and the co-op host still broadcasts the empty sound event. Add a recipe (for example a short square blip, pitched down for the Engine) with a throttle.
2. **Room notices are invisible.** `tNotice` stores `notice` and `noticeT`, but nothing ever draws them; they only reach the screen-reader live region. Players never see "TILT!", "BALL THIEF", "BALL LOST", "BUMPER CIRCUIT n/3" or the bank rewards, and co-op guests do not even get the a11y text. The initial notice is not sent to a11y either.
3. **Banner subtitles and long captions are lost.** The shared `announce` wrapper (7131) drops `sub` and caps the duration at 2.2 s, so `SHOOT / CATCH / BANK / CASH`, `WATCH THE CORE / CHARGE BALLS ON BUMPERS`, `OVERDRIVE` and `MAGNETIC MELTDOWN` never show.
4. **Opening banner is wrong or hidden.** The `tStart` wrapper announces `TILT` / "Break the target banks." even when starting at multiball or boss (the banks are already broken), overwriting the `MULTIBALL!` or `THE TILT ENGINE` banner. On a normal first visit, the rule card (`arcadeShowRules` sets `state.banner=null`) erases `TILT / COIL RUSH` before anyone sees it.
5. **Heat is invisible.** No gauge exists, so a player cannot tell that one more launch (heat >= 72) will tilt the machine. Auto-launches also add heat, so holding a ball for 4 s can cause an overheat by itself, and an overheat fails the secret.
6. **Re-tilt during a lock.** Launching an already-held ball is allowed during `lockT` (the held check comes before the lock check), and an auto-launch fires during a lock too. Heat near 100 then triggers a second overheat, resets `lockT` to the full 3.5 s and increments `overheats` again. `TRIGGER TILT` in Dev Mode sets the lock without counting an overheat.
7. **Wrong rotation in the portrait view.** `tDrawEnemy` runs inside `upright()`, so the sentry telegraph line points 90 degrees away from the real shot when the camera turns the arena. The Engine's label is `upright` inside `upright`, which rotates it -90 degrees on screen.
8. **Engine cache keyed to wall time.** `tPushFromBumpers` caches the Engine by the render `clock`, so in frames with several simulation steps the cached value is stale (for example, the core push starts a frame late after the spawn ends). This breaks determinism; use the step instead.
9. **Side walls flip `vx` instead of setting its sign** (5309). This is only wrong when a ball is already past the 8-unit inset while moving inward (for example after an enemy reflection near the wall); it then costs one substep of jitter and cannot stick (verifier: the bumpers are far from the walls, so a bumper kick cannot cause it). Use `vx=±|vx|`, as the top and bottom walls do. Oddity rather than a visible bug.
10. **Collision shapes differ from the art.** The flipper segment is 108 long but the ball centre collides within 18 of it (a capsule reaching 126), so against the 119-long drawn paddle the ball overlaps the very tip by 3 units at most (verifier: the original "balls pass visibly through the tips" claim is overstated). Targets are drawn as 34-unit squares but collide as radius-17 circles, so a ball can overlap a square's corner by about 7 units.
11. **Shared `hitCD`**: for 0.09-0.12 s after any bumper or enemy hit, a ball passes through every enemy without bouncing. Use separate cooldowns (bumper scoring, per-enemy damage).
12. **Stale telegraph across a phase break.** `tTell` is not cleared when the phase changes. The dashed aim line stays on screen for the 1.6 s break, and the first shot afterwards uses that stale aim.
13. **Engine kill credit.** `tDamageFilter` never sets `e.creditPid`, so in co-op the 12,000 kill counts for whichever player `p` happens to be, not the ball's owner.
14. **Jackpot plays `clear` twice** in the same step (`tFinish` and `clearWave`).
15. **The sentry tell freezes with `enemy.fire=false`** (Dev): `shootT` keeps falling below 0 and `tTell` keeps its last small value, so the telegraph line is drawn forever.
16. **`tilt.enemyShotSpeed`** is labelled "Enemy shot speed" but only affects sentries; the Engine's speed is hard-coded (155+18 x phase).
17. **Dev "CLEAR TARGET BANKS"** silently does not start multiball while assaults remain (the wrapper refuses) but still reports "TILT test action applied."
18. **Thieves cannot escape through the bottom edge.** A thief fleeing straight down from a player above it is pinned against the bottom edge (clamped to `BOUNDS.b`) until the geometry changes.
19. **Assault door flashes are dead work.** `spawnEnemy(type,(group+i)%4)` sets that door's `timer=.8`/`warn=.35`, but TILT never draws door warnings and only lights doors that are open exits, so nothing shows (the values still travel in co-op snapshots). Door index and spawn side (doors 0-3 are N, E, S, W; sides 0-3 are top, right, bottom, left) agree on the first placement attempt and differ only after a retry. Separately, the type index uses `i`, not the count actually made, so skipped positions shift the mix.
20. **Non-seeded randomness in the simulation:** the serve angle, supply type and side, drop chances, and `spawnEnemy` speed jitter all use `Math.random`. Also, `tBurst` particle counts depend on `fx` inside simulation functions.
21. **Dead data:** `state.tilt.spawnT`, the `--tilt-hud-bottom` variable, `ROOMS.tilt.ports`/`pattern`/`count` for this room, and the `room-tilt` Dev group note (it shows the pre-override challenge). Most of `tFloor`'s cabinet border is painted over by `drawExtendedFloor`.
22. **Magic numbers baked into text:** the room challenge and spawn strings hard-code 192, 576, 20 and 120, and go wrong as soon as those values are tuned.
23. **Solo start position is off-centre** (x 448), and the first held ball is served at 474.
24. **The minigun ignores bumpers and targets** and never bounces, unlike every other gun in the room.
25. **Aim assist also snaps to a closed Engine**, which wastes launches (and heat) on armour.
26. **Co-op:** bank shots have no `tBounces` field and are extrapolated through walls on guests; guests get no notices.

**Improvements for the rebuild** (keep every feature and the game-show pinball spirit):
- **A dot-matrix scoreboard** (a pinball DMD) in the existing header strip (`T I L T !` / `BMBP / TABLE 01`). It would show room notices as events, the heat gauge (flashing `DANGER` at >= 72), the combo multiplier, the multiball countdown and the jackpot value. This fixes bugs 2, 3 and 5 in one place and suits the show.
- **Held-ball countdown ring**, plus a rule that auto-launches add no heat (or a visible warning at 1 s left).
- **Sound pass:** an `enemyShot` recipe; bumpers pitched per value (100/200/300 ascending); a target "ding"; a drain "womp"; a TILT buzzer distinct from the Engine's `warning`; a shutter-open clack 0.5 s before the core opens; and a throttle on `cash` so multiball is not a wall of noise. Optional voice: existing announcer clips such as `bingo` or `woo` for multiball and `big-money` for the jackpot.
- **Show the doubled payouts:** relabel the bumpers 200/400/600 with the CASH bank, and add an "x2" badge in multiball. Add the missing `CASH` label for the top bank.
- **Engine readability:** a hit flash, a 0.5 s "opening" pre-glow, and an open-core aim-assist target only while open or about to open.
- **Consistent collision shapes:** targets collide as squares, flippers use their drawn length, and the minigun ray bounces off bumpers the way bullets do.
- **Determinism:** the room's own seeded stream for serve angles, supplies and drops; exact-math sine, cosine, atan2 and hypot; particles emitted as presentation events carrying their seed; no wall-clock caches.
- **Generate the challenge and spawn text from tuning** (`waveSize x 3`, `groupSize`, `enemyCap`).
- **Tests to add** (there are none today): the ball never passes a target at maximum speed; drain only in the centre gap; four fast launches tilt; the Engine ignores non-ball damage and damage while closed; phase bounds hold; assaults then targets, and targets then assaults, both lead to multiball; secret met and missed cases; returning shows a cleared table.

## Verifier additions

Independent check against `legacy/js/game.js` (5163-5427, 7470-7705 and the hooks). More than 30 numbers and claims were spot-checked: `T_SPECS`, bumper and target tables, launch 530, cap 690, gravity 78, drain window 428-532, flipper pivots and tips, magnet 185 x1.4, hold 4 s, heat 28 / 9 / 3.5 s, multiball 12 s, bank 1,500, jackpot 15,000, assault 192 / 20 / 3.4 s / cap 120 (hard max 140), boss adds 29 / 6 / 4.8 s / 72, shutter table, shot speeds 173/191/209, ring counts 14/18 and speeds 162.35/177.65, floor mark radii 34/42, pull 155, supply 13/18/20 s, every Dev field and range, every sound recipe, `clearWave` 7,500 and its pickups. Fixed in place above: the phase-3 fire gap (1.25 s, not 1.2317), the boss-bar name (never drawn), practice cannot start at the boss, the heat threshold (28/9 s), the rocket splash rule, the Engine push radius, the missing `Table stage` readout, and the overstated bugs 9, 10, 18 and 19. The `enemyShot` bug is confirmed: the `audio.play` switch (139) has cases `minigun flame board shot laser rocket hit boom cash power death count go clear warning shield click nuke` and nothing else, and the co-op wrapper (4618) only forwards the name.

### V1. Practice and Dev actions (5401-5405, 5422-5424)

- `tPractice(stage='banks')`: returns unless `devSessionAllowed()`; `devBuiltIn('default')`; sets `test.room='tilt'`, `test.weapon='blaster'`, `test.lives=5`, `tilt.startStage=stage`; `devStart('tilt')`. Its only caller passes nothing, so practice is always a `banks` start with the blaster and 5 lives (the room's own start pickups still include the `rapid` gun supply).
- `tDev(action)`: status `Start a local test first.` unless `dev.active && devSessionAllowed()`; `Enter the TILT room first.` unless `isTilt()`. Otherwise it forces `state.mode='play'` for the call, then:
  - `ball` (`SERVE A BALL`): `tServe(p.x, p.y-30, p.aim, p.pid??0)`, a normal 530 u/s serve along the aim (cap and `clear` still refuse it);
  - `magnet` (`CATCH / LAUNCH`): `tMagnet()` (still subject to the rule-card lock and combat phase);
  - `banks` (`CLEAR TARGET BANKS`): all targets and banks true (no target or bank cash, no bank pickups), then `tMultiball()` (refused while assaults remain);
  - `boss` (`JUMP TO ENGINE`): `tSkipBoss()`;
  - `cool` (`COOL MAGNET`): `heat=0`, `lockT=0`;
  - `tilt` (`TRIGGER TILT`): `heat=100`, `lockT=tilt.lockSeconds`, no `overheats++`, no notice or sound;
  - `clearBalls` (`CLEAR STEEL BALLS`): `balls=[]`, `serveT=.5`;
  - `finish` (`COMPLETE ROOM`): `tFinish()`.
  Then always `buildGrid()`, and in `finally` the mode is restored, `devReadouts()`, `tHUD()`, and the status `TILT test action applied.` is shown even when the action did nothing or was refused.
- `START TABLE` / `START TILT ENGINE` (Dev TILT panel) and `TILT TABLE` / `TILT ENGINE` (prepended to the Quick tab's `.dev-shortcuts`) carry `data-tilt-start`; one delegated click listener on `#devOverlay` sets `tilt.startStage` and calls `devStart('tilt')`. There is no button for a multiball start (only the Start stage select). The action buttons come from `devButton('tilt-'+key, label)` and are prepended to `#dev-panel-tilt` in a `div.dev-custom.dev-actions`.
- Shared Dev actions (6704-6712, 6740): `clearEnemies` keeps the Engine; `endArrivals` sets `spawnStopped`; `finishRoom` calls `tFinish()`; `clearEffects` also empties `tLocal.fx` and trails. `devParticleCount` (6865) includes `tLocal.fx`.

### V2. Particles and trails (`tBurst` 5189-5194, `tFXStep` 5195-5201)

- `tBurst(x,y,color='#f3b857',power=1,send=true)`: `count=round((fx?20:6)*power*tilt.particles)`. Each particle: direction `rnd(0,TAU)`, speed `rnd(35,220)*sqrt(power)`, `t=rnd(.25,.7)`, `max=.7`, angle `rnd(0,TAU)`, `spin=rnd(-9,9)` rad/s, `size=rnd(1,3)`. Over 400, the oldest are dropped. When `send`, it emits the co-op event `tBurst {x,y,color,power}`; guests accept it only for finite x/y and a `#rrggbb` colour, clamp power to 0.1-4, and replay with `send=false`.
- `tFXStep(dt)` (every simulation step on the host; once per render frame on guests): `t-=dt`, move, `vy+=65*dt`, `vx*=.985` per call, `a+=spin*dt`; drop `t<=0`; each `bumperFlash` counts down. Trails: push each ball's `[x,y]` once per call (so trail length is step-based), keep the last 12, delete trails of balls that no longer exist. Particles draw with alpha `t/max`, so none starts fully opaque unless `t` rolled .7.
- Burst colours: serve `#b2ede3` .6; catch `#84eed6` .4; launch `#b4f6e5` .65; flipper `#b3e7dd` .3; bumper `T_COLORS[i]` .55; target `T_COLORS[bank]` 1.5; drain `#ed9b94` .7 at y 534; Engine hit `#f4c978` 1; jackpot `#f8d980` 3 at (480,168); small enemy death `#f5c47a` (thief `#d49eec`) 1.1.

### V3. Collision facts the spec implies but does not state

- Balls never collide with players or with each other. Players walk through balls; only bumpers and the live Engine push players.
- Enemy shots ignore bumpers and targets. Only the walls (for `tiltBank` shots, one bounce) and free balls (absorb) affect them. Player shots pass through held balls (`tBulletContact` tests only `held<0`).
- A ball that hits the **closed** (or paused) Engine still bounces, sets `hitCD=.12`, and loses 0.4 charge, even though the filter rejects the damage and only shows `SHUTTERS CLOSED`.
- A launched ball has charge exactly 1; one enemy hit drops it to 0.6, so it becomes stealable again. Theft ignores `hitCD` (only `spawn>.34`, `tCarry` and `charge<1` matter).
- In phase 3 the sway reaches x 335 / 625 at y 168, which puts the Engine 58 units from bumpers 0 and 1 against a combined radius of 65: it visibly overlaps them by about 7 units at the sway extremes (no gameplay effect; the Engine is never pushed).
- The Engine shows the label `PHASE BREAK` during its entry as well: `tPause=.3` is not counted down while `spawn>0`, so the label reads `PHASE BREAK` for the whole 1.6 s spawn plus 0.3 s.

### V4. Studio enemies in assaults (6297, 1270-1288)

| Type | HP | Speed | Radius | Score |
|---|---|---|---|---|
| `grunt` | 1 | 67 | 11 | 100 |
| `runner` | 1 | 114 | 9 | 150 |
| `gunner` | 3 | 53 | 12 | 300 |

They use the generic AI and generic death: a decal (never drawn in TILT), a spark (runner `#d66874`, gunner `#b092d4`, grunt `#a4b68b`), and the generic drop roll (unless `noDrop`): 3.5% random gun, 2.1% `shield`, 1.5% `nuke`, 3.4% prize (`pickPrize`), 4.5% `gold`, 16% `cash`, all 14 s. This is in addition to the shared 1.5% `invulnerability` roll. Add these to the 3.13 pickup table. Their shots are ordinary enemy bullets (no bounce) that free balls absorb. Assault groups also override their `shootT` to `1.5+(i%7)*.18` and `spawn` to 1.2.

### V5. Entry, return and clear details

- Returning to a cleared TILT room also shows the shared banner `BACK TO TILT` with caption `Use the north door to continue.` (2610; the sub `NORTH TO CONTINUE / Q FOR MAP` is dropped by the wrapper).
- `clearWave` (1088-1096) also empties `bullets`, `flames` and `shotLines`; its four pickups spawn near the player (x ±100 clamped to 140-820, y ±70 clamped to 125-425) with 45 s lifetimes.
- Same-step edge after the Engine dies: `tFinish` runs inside the ball loop. The outer loop keeps iterating the old ball array for the rest of that step, so later balls can still score bumper hits and circuits after the clear (enemies and bullets are already empty arrays). Harmless, but the rebuild should end the step at the kill.
- The rule card shows its steps with `T:` replaced by `T / Y:` (or `ROOM ACTION:` on touch), so step 1 reads `T / Y: catch a nearby steel ball.`; step 2 (`Aim, then T again to launch.`) is not rewritten. The a11y text becomes `TILT / THE MILLION-DOLLAR MACHINE. CATCH. AIM. LAUNCH.. T: catch a nearby steel ball. Aim, then T again to launch. Balls break targets and the open core.. Combat is paused. Enter or Let's go to start.` (built as `name+'. '+action+'. '+steps.join(' ')+'. Combat is paused...'`, so both doubled periods are in the legacy text and the steps are not rewritten; 1547). The banner is erased but `state.caption` (`Clear three assaults. Break the target banks.`) is not.

### V6. Theme guide text, verbatim (8245-8248, 8268, 8513-8528, 8339-8348)

- intro: `Turn the pinball room against the enemy. Use steel balls to break targets and damage the Tilt Engine.`
- rules:
  1. `MOVE THE BALLS`: `Shoot a steel ball to move it. Use the magnet to catch a ball, aim, then launch it.`
  2. `BREAK THE TARGETS`: `Clear three enemy assaults and destroy all nine targets. Keep moving between the target banks.`
  3. `STOP THE ENGINE`: `Defeat all three Tilt Engine phases. Steel balls can damage its open core.`
- controls (inside `<details>` with summary `Controls + room rules`): `T, gamepad Y, or MAGNET catches a ball. Aim, then use the same action to LAUNCH. Starting perks are disabled in themed rooms; earned sponsor stats stay active. Your normal move and fire controls stay the same.`
- icon `tilt` (48-unit viewBox shared by the menu icons): `<path d="M13 4h22l7 37H6L13 4zM13 33l8 4M35 33l-8 4"/><circle cx="26" cy="19" r="5"/><path d="M16 11l2 1M34 25l-3 1"/>`
- ids: overlay `tiltGuide`, heading `tiltGuideTitle` (the menu rebuild replaces `tSetup`'s `aria-labelledby="tiltHeading"` with it), back button `tiltGuideBack` (`← Back`), start button `tiltGuideStart` (`START PRACTICE →`), title-menu button `tiltTry` (class `secondary tilt-launch`, inserted after `#gntTry`; Robotron's button is later inserted after it), pause button (class `secondary`, no id, after `#pauseHowBtn`).
- `menuThemeGuide('tilt')` opens only from modes `title`, `featured`, `pause` or `help`, sets `state.mode='tiltGuide'`, and sets the status line to `Solo practice. Scores and records are not saved.` (from title/featured; the START button is shown only then), `Room guide. Return to your current run when ready.` (pause) or `Room guide. Open a practice run from the main menu.` (help). Closing restores the saved menu snapshot.
- `.tilt-launch` skin: `width:100%;margin-top:10px;color:#f6d197!important;background:linear-gradient(110deg,#392c2b,#182e31);border-color:#947d59!important;letter-spacing:1.2px`. Media rules: `max-width:720px` moves `.tilt-room .exit-vehicle` to `left:calc(12px + var(--safe-left));transform:none`; `max-height:650px and min-aspect-ratio:1/1` moves `.tilt-room #compactProtection` to `left:calc(10px + var(--safe-left))`, `max-width:154px`.

### V7. Additional bugs and oddities

27. **Dev arrival stops stall the banks stage.** `tAssaultStep` returns at its first line when `spawn.stop`, `sim.freezeAI` or `t.spawnStopped` (Dev `endArrivals`) is set, which also skips the wave-3 completion check. `assault.done` never becomes true, the `tMultiball` wrapper refuses forever, and the objective keeps showing `ASSAULT n/3 / k LEFT`. `spawnStopped` is permanent for the visit; only `JUMP TO ENGINE` or `COMPLETE ROOM` gets past it. The rebuild should stop spawning but still let a finished wave complete.
28. **Solo `coopLiving()` returns `[p]` even when the player is dead** (3572), so in solo the Engine's floor marks, the `tAwaken` invulnerability and the assault placement distance use a dead player's position.
29. **The TILT crosshair is drawn whenever the mouse is active**, including while the player is dead and outside the arena, unlike the default crosshair, which checks both (3496 vs 5398).
30. The co-op prediction wrapper `coopPredictionWorld` (3661) sets `tLocal.coreClock=-1` so the core cache is rebuilt against predicted positions; the rebuild's no-cache design makes this unnecessary.
