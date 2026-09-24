# Core run: reference spec (legacy lines 931-1134)

Source: `legacy/js/game.js` (read-only). All line numbers below refer to that file unless another file is named.
"Solo" means `coop.running===false`. `dv(key,fallback)` (6561) returns a Dev Mode value only when `dev.active && !coop.running` and the key is set, else the fallback.

## 1. Purpose

Shared run data (vehicle, gun-drop, sponsor-boost and bonus-tier tables, host lines), the screen/world viewport contract (portrait turn, fullscreen, touch mode), and the run lifecycle:
reset a run or the title demo, overlays, announcements, the starting-perk screen, score and extra lives, floating text, sparks/explosions/floor marks, spawning an enemy, starting and clearing a combat room, door travel, and the Vault prize layout.
Most other areas call into this code; it owns the `state` and `p` shapes created by `resetRun`.

## 2. Line index

| Lines | Sub-feature | Notes |
|---|---|---|
| 931-937 | `VEHICLE_TYPES`, `VEHICLE_STATS` | copy verbatim |
| 938-939 | `GUN_DROPS`, `randomGun()` | |
| 940-949 | `BOOSTS` (8 sponsor stats, 5 tiers each) | |
| 950 | `BONUS_TIERS` (5 tier colours) | |
| 951-956 | `bonusTierOdds(luck)`, `rollBonusTier(luck,random)` | |
| 957 | `personalGifts(q)` | |
| 958 | `SPONSORS` | never displayed (see 12) |
| 959-960 | `HOST_LINES` (22 lines) | copy text verbatim |
| 961-966 | `HOST_POOLS` | |
| 967 | globals `flames, shotLines, sponsorGifts, hostDeck` | |
| 969 | pixel-font apostrophe glyph `FONT["'"]` | 5x7 rows |
| 971-975 | `view` object, `viewportFrame, immersiveTried, touchHintUntil`, `coarseQuery` | |
| 976-982 | `worldVector, screenVector, worldToScreen, screenToWorld, upright, bodyPoint` | |
| 983-986 | `setInputMode(isTouch)` | |
| 987-1004 | `syncViewport()`, `scheduleViewport()` | |
| 1005-1017 | `isNativeFullscreen, enterImmersive, fullscreen` | |
| 1018-1028 | viewport/orientation/fullscreen/pointer-type listeners | |
| 1030 | `clearInputs()` | |
| 1031 | `resetRun(demo)` | one very long line; `state` and `p` literals |
| 1032 | `setOverlay(name)` | overlay id list |
| 1033 | `announce(title,caption,voice,duration,sub)` | wrapped at 7130-7133 |
| 1034-1037 | `finishPerkSelection, updatePerkCountdown, beginPerkSelection, startGame` | |
| 1038 | `addScore(n)` | wrapped at 4582 |
| 1039 | `floatText(...)` | |
| 1040-1057 | `floatDamage`, `drawDamageNumbers` | Dev Mode only |
| 1058-1060 | `spark`, `explode`, `decal` | |
| 1061-1076 | `spawnEnemy(type,door,demo,placement)` | |
| 1077-1087 | `startWave(n)` | |
| 1088-1097 | `clearWave()` | |
| 1098-1104 | `transition(to,side)` | |
| 1105-1134 | `startVault()` | deterministic 230-prize layout |

Closely related code outside the range (read with this spec):

| Lines | What |
|---|---|
| 14-23 | `W,H`=960x560, `STEP`=1/60, `BOUNDS`={l:12,r:948,t:22,b:538}, `INVULNERABILITY_SECONDS`=6, `EXTRA_LIFE_SCORE`=250000, colours `C`, `clamp/rnd/irnd/dist/money` |
| 278-291 | `PRIZES` (merchandise values and weights), `pickPrize(random)` |
| 336-340 | globals `state,p,enemies,...`, `doors` (4), `keys, mouse, touch` |
| 347-358 | `STARTING_PERKS` A-H, `cleanStartingPerk`, `perkTimer, perkDeadline`, `BASE_WEAPON_SECONDS`=7 |
| 383-397, 468-469 | `bonusValue`, `pickupRange`, `prizePayout`, `grantGiftStat`, `bonusText`, `giftDetail` (how BOOSTS apply) |
| 1219-1247 | `spawnPickup`, `supply`, `collect` |
| 1249-1290 | `damageEnemy` (vehicle claim roll, drops using `randomGun`) |
| 1332-1333 | `endRun`, `continueGame` |
| 1421-1490 | `ENCOUNTERS`, `startEncounter`, `hostileCount`, `encounterDoor`, `updateEncounter` (what calls `spawnEnemy` during combat) |
| 1519-1538 | contestant-stage entrance (`arcadeBeginEntrance`, `arcadeEntranceStep`) |
| 2420-2461 | `ROOMS`, `SECRETS` (name, tier, gun, pattern, vehicles, challenge, clue) |
| 2465-2526 | spawn mixes, `ROOM_BLUEPRINTS`, `roomSpawnPlan`, `roomMixEnemy`, `roomScheduleStep` |
| 2528-2645 | `roomDef`, `roomRecord`, `initCircuit`, `portalList`, `doorReached`, `checkDoors`, `placeAtEntry`, `enterCircuitRoom`, `finishRoom`, `finishPrizeRoom` |
| 2765-2779 | `pickHost`, `hostLine` |
| 2819-2857 | `offerSponsorGifts`, `chooseSponsorGift`, `updateExpansion` (gift pickup, flames, shotLines tick) |
| 3076 | `updateEffects` (particles, floaters, explosions, shake, flash, banner, caption, doors) |
| 3089-3161 | `update(dt)`: title demo, phase machine (intro, combat, transition, bonus...) |
| 3284-3297 | `drawSponsorGift` |
| 3470-3471 | `drawEffects` (explosions, particles, floating text) |
| 3484-3500 | `render` (layer order, shake, flash) |
| 6297 | `ENEMY_SPECS` (authoritative enemy hp/speed/radius/value) |
| 7002-7037 | `adaptive*` (world size reset, `adaptiveLayout`) |
| 7130-7152 | arcade wrappers of `announce`, `offerSponsorGifts`, `update` (10 s gift timer) |
| 7244-7277 | `drawCircuitHUD`, `drawArenaHUD` (banner, transition card) |
| 7303-7306 | `layoutSponsorGifts` |
| 7380-7431 | camera: `cameraTarget`, `cameraLayout`, `toggleArenaView` (sets `view.rotation/scale/cx/cy`) |
| 8850-8920 | keyboard/pointer/touch/gamepad input, `inputVector` |
| 8954 | `frame()` loop |
| 9359-9363 | boot: `setInputMode(coarseQuery.matches)`, `resetRun(true)`, `syncViewport()` |

## 3. Mechanics

### 3.1 Vehicles, gun drops (data use)

- `VEHICLE_TYPES=['jeep','helicopter','tank']` marks enemy types that are vehicles: they can become claimable ("KEYS INSIDE"), spawn a decal type 1, explode on death, count toward `rec.vehicles`, get the one-time intro host line (3.7).
- Only three `VEHICLE_STATS` fields are read anywhere: `label` (HUD/float text), `drive` (player drive speed when boarded, overridable by `dv('vehicle.<id>.drive')`), `gun` (weapon a boarded vehicle fires). `hp, speed, r, value` are never read; enemy stats come from `ENEMY_SPECS` (6297), whose values match.
- `randomGun()` = uniform pick of the 6 `GUN_DROPS` (1/6 each, never `blaster`). Callers: enemy death drop (1282, 3.5% of non-vehicle kills), geometry death (586, 3.4%), combat supplies after the first (3123), boss supplies (3147), Gauntlet (4780 2.5%, 4932), Robotron (5543 1.8%).

### 3.2 Sponsor boosts and tiers

- A sponsor gift gives `BOOSTS[type].tiers[tier-1]` (doubled by perk G "Double Deal", `currentPerk(q)==='G'`) added to `q.bonuses[type]` (`grantGiftStat`, 396-400): luck is capped at 100, other stats round to 4 decimals; `q.bonusCount++`.
- Effect of the summed value `b=bonusValue(id,q)` (383-392): damage `x(1+b)`; fire interval `/(1+b)`; move speed `x(1+b)` (on foot only, not vehicle drive); gun time `+b` seconds per special pickup; prize payout `round(value*(1+b))`; specialization: minigun rate and duration `x(1+b)`, spread +2 pellets per whole point plus a chance for the fraction, flame reach, laser width, rocket blast `sqrt(1+b)`; luck: bonus-tier odds; pull range: pickup magnet `x(1+b)`.
- `state.boosts` (Dev Mode stacks) adds `legacy*stacks` where legacy = {damage:.2, rate:.06, speed:.05, ammo:7*.125=.875, magnet:17.5/55} else `tiers[0]`.
- `rollBonusTier(luck, random=Math.random())`: walk `bonusTierOdds(luck)` cumulatively; return the first tier `i+1` with `random*100 < cutoff`; fallback 5. Luck brackets (tier 1..5 percent):

| luck | T1 | T2 | T3 | T4 | T5 |
|---|---|---|---|---|---|
| 0 | 65 | 20 | 10 | 4 | 1 |
| 1-10 | 55 | 30 | 10 | 4 | 1 |
| 11-25 | 40 | 40 | 15 | 4 | 1 |
| 26-45 | 25 | 50 | 20 | 4 | 1 |
| 46-70 | 20 | 45 | 25 | 8 | 2 |
| 71-98 | 15 | 40 | 30 | 12 | 3 |
| >=99 | 5 | 20 | 50 | 20 | 5 |

(Thresholds are `>=99, >=71, >=46, >=26, >=11, >0`; luck is not necessarily an integer.)
- `offerSponsorGifts()` (2819, wrapped at 7135 to also set `state.giftChoiceLeft=10`): per player (solo: `[p]`) draw 3 distinct boost types without replacement from the 8 keys, tier = `rollBonusTier(bonusValue('luck',q))`, gift `{type,tier,owner:q.pid??0,index:0..2,x:480,y:280,bob:rnd(0,TAU),lock:.9,sponsor:SPONSORS[state.round%4]}`; then `layoutSponsorGifts` puts them at x=329+151*index (329, 480, 631), y=280 (Halo 365, Gauntlet 360), lock=.75.
- `personalGifts(q=p)` = gifts whose `owner===(q.pid??0)`. Used by the auto-pick timer (7146), the objective text (7203) and off-screen markers (7283).
- Gift pickup (2851): after `lock` reaches 0, a living owner within 25 px collects it (at most one gift per step: the loop breaks after a pickup); `chooseSponsorGift` (refused unless phase `intermission`, `!giftChosen`, the gift is the current player's and `lock<=0`; co-op guests never run it) grants the stat, `state.prizes++`, `recordBump('gifts')`; for `ammo`/`specialization` it calls `extendWeaponGift` (446-467) so the held special, the stored weapon and Perk-E slots gain the extra seconds at once; removes all of that owner's gifts, sparks 28 at 150 in tier colour, announces `'TIER n / <giftDetail>'` with caption `'Your bonus lasts for this run.'` (asks 2.6 s, the 7131 wrapper caps it to 2.2 s; in co-op only the picking player's own screen announces, others get a `notice` event `'<name> / TIER n / ...'`), voice `powerup`, sounds `power` and crowd. When no gifts remain: `giftChosen=true`, room record `gift=true`, phase `exit` (or `secretExit` in a secret room), `phaseT=0`, `circuit.doorLock=.6`; then `refreshBoostPanel()`, HUD.
- Auto-pick (arcade `update` wrapper 7137-7148, host/solo only): while the phase stays `intermission`, `!giftChosen` and gifts exist, `giftChoiceLeft -= dt`; at <=1e-7 every seat takes its first remaining personal gift (lock forced to 0), including dead or disconnected players.

### 3.3 Host lines

- `pickHost(pool)`: pool from `HOST_POOLS` (or the key itself); when that pool's deck is empty, refill with a shuffled copy (`sort(()=>Math.random()-.5)`) and pop the last. `hostDeck` resets each run.
- `hostLine(key,force=false)` (2770): requires the key in `HOST_LINES` and `state.mode==='play'`. Unless forced, refused when `state.t-state.lastHost<7` or `state.t<state.hostQuiet`. Calls `audio.say(key,force)`. If refused while sound is actually available (`!muted && announcerVolume>0 && audio.ctx`) return false (nothing shown). Otherwise (accepted, or no sound) and only when refused: set `state.quip` and `state.caption` to the text for 4.4 s. Then `state.lastHost=state.t`, return true.
- Callers: vehicle first appearance (3.7, forced), room clear `pickHost('gifts')` (forced), prizes (1234: car forces `bigPrizes`, other merchandise tries `pickHost('prizes')` unforced, else falls back to cue `prize`), every 11th kill `pickHost(zombie?'zombies':'streak')` unforced (2788), `boardReady` (1264), `boarded` (2808), `vehicleLost` (2815).
- `audio.say` rules that decide if a line is spoken (152-190, audio area): priority = cue priority or `VOICE_PRIORITY` or 1, raised to 2 when forced; priority-1 lines are dropped if anything is playing/queued, within 1.25 s of the last end or 3.8 s of the last start, or the same clip ran in the last 10 s. When a voice starts, its text replaces `state.caption` for clip length + 1 s.

### 3.4 Viewport contract

- World is fixed 960x560 (`W,H`), bounds {l:12,r:948,t:22,b:538}. `view` holds the screen: `w,h` (CSS px), `dpr`, `scale`, `rotation` (0 or up to PI/2), `cx,cy` (screen point of world centre), `portrait`, `safe` insets, plus camera fields set elsewhere (`cameraX, cameraY, turnProgress`).
- `screenVector(x,y)` rotates by `+rotation`: `(c*x-s*y, s*x+c*y)`; `worldVector` is its inverse `(c*x+s*y, -s*x+c*y)`.
- `worldToScreen(x,y)` = `view.c + screenVector(x-W/2, y-H/2)*scale`; `screenToWorld(x,y)` = `(W/2,H/2) + worldVector((x-cx)/scale, (y-cy)/scale)`. Render uses the same transform: `setTransform(dpr)`, `translate(cx,cy)`, `rotate(rotation)`, `scale(scale)`, `translate(-W/2,-H/2)` (3486).
- `upright(x,y,paint)` counter-rotates by `-rotation` around (x,y) so sprites and text stay screen-upright. `bodyPoint(unit,x,y)` returns `unit+(x,y)` (no rotation).
- Input: movement vectors are screen-space and converted with `worldVector`; aim angles subtract `view.rotation`; mouse positions use `screenToWorld` (8853-8920). Input during a camera turn is projected through the current pose.
- `syncViewport()` (runs via `scheduleViewport`, one per animation frame): size from `visualViewport` (else `innerWidth/Height`), rounded, min 1; writes CSS vars `--app-w, --app-h, --app-x, --app-y`; `portrait=h>w`; safe insets read from `#safeProbe` computed padding (`env(safe-area-inset-*)`); `dpr=min(devicePixelRatio||1, 2, sqrt(2,000,000/(w*h)))` (backing store capped near 2 megapixels); canvas backing size `round(w*dpr) x round(h*dpr)`, image smoothing off on resize; body class `portrait-room`; if the size changed and a run exists, `clearInputs()` (never pauses or resets the game); then `adaptiveLayout()` (camera). Triggers: window resize, visualViewport resize and scroll, fullscreen changes, `orientationchange` (clearInputs + sync + again after 150 ms), `screen.orientation` change (clearInputs + sync).
- Camera (7389-7430, not in range): mode per screen axis, saved in localStorage `bmbp-camera-v1`; default portrait `near`, landscape `all`. `all`: no safe insets, scale `min(aw/960, ah/540)` (swapped 540/960 and rotation PI/2 when portrait), centred. `near`: scale `max(aw/W, ah/H, fit*1.65)` with `fit=min(aw/W,ah/H)`, centre follows the local player clamped to the arena. Pose changes blend over 1000 ms with smootherstep `t^3(t(6t-15)+10)`, scale in log space; 0 ms on first layout, on the title, or with reduced motion; mid-turn it nudges to keep the player at least `min(24, 6% of the area)` inside the screen. Z or the ALL/NEAR button toggles in play.
- Touch mode: `setInputMode(isTouch)` sets `touch.used`, body class `touch-mode`, and `#touchHint` text. Called at boot with `matchMedia('(pointer: coarse)')`, when that query changes (after `clearInputs`), on each canvas pointerdown while `state.mode==='play'` (touch/pen -> true, left mouse -> false; the handler returns at once in any other mode, so menus never switch the mode) and when the touch auto-fire setting changes (re-applies `touch.used`, only the hint text changes).
- `clearInputs()`: clear held keys, `mouse.down=false`, drop both touch sticks. Also called on window blur, tab hide, overlay changes, room entry and travel.
- Fullscreen: `enterImmersive(force=false)` requests `documentElement.requestFullscreen({navigationUI:'hide'})` (webkit fallback) only if (setting `autoFullscreen` or force), not already fullscreen, not tried before this page load (unless forced), and `navigator.userActivation.isActive` when that API exists; if neither request function exists it returns without marking a try; otherwise sets `immersiveTried=true` before the request; sync throws and promise rejections are swallowed. Callers: perk screen open, perk locked, geometry practice, co-op run start, Dev test start, co-op ready button, any canvas pointerdown in play, the setting being switched on (forced). `fullscreen()` (F key and fullscreen button): `audio.init()`, then exit if fullscreen else force-enter.

### 3.5 Run lifecycle

**`resetRun(demo=false)`** (1031), in order:
1. `adaptiveReset()` (world 960x560, bounds, door positions restored).
2. If `demo && dev.active`: `devDisable()`.
3. `recordCheckpoint()`; `records.run=null`.
4. `resetGeometry(false)`; clear room-local effect stores `hLocal.fx/rings/paths`, `rLocal.bits/rings`, `tLocal.fx/trails`, `gRuntime.fx/fields`.
5. Empty `flames, shotLines, sponsorGifts, enemies, bullets, enemyBullets, pickups, particles, floaters, hazards, explosions, decals`; `hostDeck={}`; `boss=null`.
6. New `state` (section 6.1) with `mode: demo?'title':'play'`, `phase: demo?'demo':'intro'`; then `state.boosts={damage:0,rate:0,speed:0,ammo:0,magnet:0}`, `giftChosen=false, quipT=0, quip='', lastHost=-20, hostQuiet=0, introduced={}`.
7. New `p` (6.2), `invuln: demo?999:3.5`.
8. Every door `open=0,timer=0,warn=0`; `makeFloor('pit')`; `clearInputs()`.
9. Demo: 24 enemies `spawnEnemy(i%7===0?'gunner':i%5===0?'runner':'grunt', i%4, true)` (i=0..23: 4 gunners, 4 runners, 16 grunts) placed randomly; 8 pickups `i%3?'cash':'gold'` (3 gold, 5 cash) at `rnd(160,790), rnd(160,430)` ttl 14; `spread` at (280,315); `tv` at (737,200).
   Not demo: `audio.resetMusic()`; `announce('WELCOME, CONTESTANT!','Your life is the grand prize. Try not to lose it.','intro',3.2)`.
10. `initCircuit(demo)`: `circuit={mode:'circuit',current:'money',records:{},path:demo?[]:['money'],edges:[],entry:2,travel:null,doorLock:.8,hazardT:4,roomsCleared:0}`, `abandonedRides=[]`, money record `visited=!demo`, map selection money; not demo: `makeFloor('pit')` + `paintRoomFloor()`.
11. Not demo: `recordBegin()` (starts a records run unless practice/Dev/editor test; counts `stats.runs=1`).

Callers: boot (title demo, 9363), `beginPerkSelection` (run), menu home (8316) / Dev exit (6669) / leave geometry practice (928) / co-op leave to title (3957) / room-editor test exit (9195) (all demo), geometry practice (925), Dev test start (6639), room-editor test start (9184), co-op client new epoch (3974, base version).

**Title demo** (`state.mode==='title'`, phase `demo`; `update` 3104-3107): `state.t` advances; `updatePlayer(dt,true)` moves the player on a Lissajous path `x=480+sin(t*.65)*250, y=287+sin(t*.97)*118`, `walk+=dt*10`, fires at the nearest enemy every step (`firePlayer(...,true)`, normal fire-rate limits), `invuln=999`. While `enemies.length<24` and `Math.random()<dt*5`, spawn `runner` (15%) or `grunt` at a random door `irnd(0,3)` (not demo placement). Then enemies (demo mode: no enemy fire or contact damage), bullets, items, effects. `addScore`, `audio.play`, voice, damage numbers and records all no-op in title mode; collected prizes reset `state.prizes=0`.

**Starting a run**: START -> `startRoute()` (7451, returns unless `coop.role==='solo' && !coop.running`) -> `startGame()`: `roomEditorEndSession()`, `devDisable()` if active, `geoPractice=false`, `beginPerkSelection()`. Co-op wrapper (4604): while a co-op match runs, the host's call returns the team to the lobby (`coopReturnLobby`) and a guest's does nothing; outside a match any role other than `solo` (host or guest waiting in a lobby) also does nothing. `#restartBtn` and `#againBtn` call `startGame` directly, but capture-phase listeners (8672, 9355) turn `#againBtn` into `menuRestart()` during a practice room, Dev Mode or a room-editor test.

`beginPerkSelection()`: again-button text `PLAY AGAIN`; practice-exit button hidden unless `geoPractice`; `audio.init()`, `audio.resetVoice()`; `resetRun(false)`; `audio.stopVoice()` (this cancels the WELCOME voice just queued); `state.banner=null`; `state.mode='perk'`; `perkDeadline=performance.now()+10000`; restart `perkTimer=setInterval(updatePerkCountdown,100)`; update once; show `perkOverlay`; focus `#perkA`; HUD; `enterImmersive()`.

`updatePerkCountdown()` (every 100 ms of wall time while mode is `perk`): `#perkCountdown` = `'AUTO SELECT A IN '+left.toFixed(1)+'s'`; at 0 `finishPerkSelection('A')`.

`finishPerkSelection(code='A')` (ignored unless mode `perk`): stop timer; `code=cleanStartingPerk(code)` (unknown -> A); `state.perk=code`; `pullCD=pullT=pullReadyT=0`; `nukes = code==='A'?1:0`; `mode='play'`; `touchHintUntil=clock+6`; `#pauseNote`=`'The doors can wait.'`; close overlays; blur START; focus canvas; HUD; `enterImmersive()`; `announce('PERK '+code+' LOCKED', STARTING_PERKS[code].hint, 'intro', 3.2)`; then (practice branch, unreachable, see 12) or `arcadeBeginEntrance()`.

Entrance (1519-1538, other area): phase `intro`, `state.banner=null` (hides the PERK banner), caption `'CONTESTANT STAGE / Four booths. Down the aisle, then through the right door to the Money Pit.'` (8 s); for 4.6 s `update` only moves contestants (`state.t`, timers and captions do not advance); then `placeAtEntry(3)` (west door), `startWave(0)`, `touchHintUntil=clock+6`, `arcadeInputLock=.15`.

Co-op start (3967): host calls the base `startGame` and immediately `finishPerkSelection(<perk chosen in the lobby>)`, so no perk screen in co-op.

Leaving: Escape or Back on the perk screen (solo) -> `menuHome()` -> `resetRun(true)` + title overlay.

**Phases used here**: `intro` (entrance), `combat`, `intermission` (room clear, gift choice), `exit` / `secretExit` / `victoryExit` / `bonusEnd` (doors open), `transition`, `bonus` / `secretBonus` (prize rooms), plus boss phases (other area). `update` switch (3114-3160): the `intro` case (count beeps at 3,2,1 and `startWave(0)` at `phaseT>=3.2`) is unreachable in current flows (see 12).

### 3.6 Overlays and announcements

- `setOverlay(name)`: `body.dataset.mode=state.mode`; `audio.music(state.mode==='play')`; hide every overlay in the list except `name` (null hides all): `powderGuide, hauntedGuide, paintGuide, driftGuide, trainGuide, titleOverlay, perkOverlay, pauseOverlay, howOverlay, endOverlay, mapOverlay, coopOverlay, recordsOverlay, devOverlay, gntGuide, tiltGuide, robGuide, haloGuide, gClassOverlay`; toggle class `show` on `#touchPulse` when `touch.used && mode==='play'`. Wrapped twice: 8815 adds `menuSettingsOverlay, menuConfirmOverlay, geoGuide, menuFeaturedOverlay` + `menuSync(name)`; 9349 adds `roomEditorOverlay` + `menuSync` + `roomEditorHUD()`.
- `announce(title, caption, voice='', duration=2.5, sub='')`, **effective behaviour after the arcade wrapper (7131)**: `duration=min(2.2,duration)`, `sub=''`. Then: `state.hostQuiet=state.t+duration+1`; `state.banner={text:title,sub:'',time:duration,max:duration}`; `state.caption=caption`; `state.captionT=max(duration+2,5)` (always 5 after the cap); screen-reader live region `#a11yStatus`=caption; if voice, `audio.say(voice,true)`.
- Banner ticks down in `updateEffects` and is drawn by `drawArenaHUD` (7267-7270): gold pixel text, centred, `y=safe.t+89` (+16 with timed protection; +17 with a boss bar, or +52 with a boss hint), width `min(440, screen width - safe insets - 24)`, size `min(2, width/textWidth)`, alpha `clamp(time/.25,0,1)`.
- Caption appears in the broadcast bar `HOST > <caption>` (`#caption`); when `captionT<=0` the HUD shows a phase default (3523).

### 3.7 Score, extra lives, floating text

- `addScore(n)`: no-op in title. `score+=round(n)`; in play with a circuit, `roomRecord().score+=round(n)`. While `score>=extraAt`: `extraAt+=250000`, `lives++`, `floatText('EXTRA LIFE', p.x, p.y-38, C.pink, 2)`, sound `power`, caption `'A new life. The show must go on.'` for 4 s. Co-op wrapper (4582, host): extra = lives earned by this call; `coopSave()`; each other connected player also gains `extra` lives; players waiting at `deadT>10` (out) respawn with `deadT=.85, invuln=4, outSince=null`; if the scoring player itself had 0 lives before, it respawns the same way.
- `floatText(s,x,y,color=C.gold,size=1)`: push `{text,x,y,vy:-28,t:1.05,max:1.05,color,size}`; if more than 35 floaters, remove the oldest damage number (else the oldest floater). Moves up 28 px/s; drawn with pixel font `size`, alpha `clamp(t/.25,0,1)`, upright. Geometry room draws size `min(size,1.15)` and alpha x0.85; X rooms use `xText` at `12*size` px.
- `floatDamage(target,amount,shield=false)` (Dev Mode inspection only): requires `dv('inspect.damageNumbers',false)`, a local solo session, a finite `amount>0`, not title. `hits`=damage floaters; `near`=hits within 40 px of the target; lane rotates 0 -> -1 -> 1 -> 0 from the last near one; each near floater in the new lane gets `stack++`. If `hits>=20` or floaters `>=35`: drop the oldest damage floater, or skip if there is none. Push `{damage:true,text:(amount<.01?'<0.01':String(Number(amount.toFixed(2)))),x,y,vy:0,t:.85,max:.85,color:shield?'#83e7ff':'#ffe6a1',offset:max(12,target.r||0)+14,lane,stack:0}`. Callers: `damageEnemy` (1254, health lost, clamped to remaining hp), House boss (1311), X rooms (rocks, satellites, enemies: 2006, 2007, 2104), Tilt boss (5253), Halo shields (5860-5872, `shield=true`).
- `drawDamageNumbers()`: font `bold max(12,11/view.scale)px monospace`, centred, bottom baseline, 3 px dark outline `#071321`; per number: alpha `clamp(t/.22,0,1)`, position `x+lane*size*4.5`, `y-offset-(max-t)*38-stack*size*1.35-|lane|*6`, drawn upright in world space for every room.

### 3.8 Sparks, explosions, floor marks

- `spark(x,y,color,count=7,speed=90)`: `count=round(count*dv('fx.particles',1))`; each particle: angle `rnd(0,TAU)`, speed `rnd(.3*speed,speed)`, `vy` minus `rnd(0,15)`, `t=rnd(.16,.45)`, `max=.5`, `size=irnd(2,4)`, `gravity=100`. Cap 650 (drop oldest). Per step: `x+=vx*dt`, `y+=vy*dt`, `vy+=gravity*dt`, `vx*=.985`; removed at `t<=0`. Drawn as `size x size` squares at (x,y), alpha `min(1,t/.13)`. Not reduced when effects are off.
- `explode(x,y,r=40,color='#ffb157',quiet=false)`: push explosion `{x,y,r,t:0,max:.48,color}`; `spark(color, ceil(.45r), 3r)`; `spark('#f7e5a2', ceil(.14r), 2r)`; `state.shake=max(shake, min(8, r/14))`; sound `boom` unless quiet. Explosions with `shock:true` (pushed directly by wipes and Gauntlet) draw as rings only.
- `decal(x,y,type=0)`: push `{x,y,type,rot:rnd(0,TAU),size:rnd(5,11)}`; cap 140 (drop oldest). Type 1 = vehicle/mine/hazard scorch, 0 = body mark.
- Shake decays 20/s; flash 1/s (3076).

### 3.9 Spawning an enemy

`spawnEnemy(type='grunt', door=0, demo=false, placement=null)`:
1. `d=doors[door]`, `offset=rnd(-25,25)`, `vertical=door%2===0` (north/south: offset on x; east/west: offset on y). Spawn points `(sx,sy)`: N (480,34), E (936,280), S (480,526), W (24,280).
2. `[baseHp,speed,r,value]=ENEMY_SPECS[type]||ENEMY_SPECS.grunt`; `hpScale = demo?1:coopHealthScale()` (co-op: connected player count, min 1; solo: `dv('test.healthScale',1)`); `hp=baseHp*hpScale`.
3. Enemy object (6.3) with `speed+rnd(-6,6)`, `walk=rnd(0,10)`, `shootT=rnd(1.2,2.1)`, `spawn=.55`, `seed=rnd(0,TAU)`, `mineT=-1`.
4. With placement: position from it, `spawn=0` (no fade-in, immediately damageable).
5. Room init: X enemies `xInitEnemy`; then `heading = placement ? facing*PI/180 : atan2(280-y, 480-x)` (toward the centre), `aim=heading`; then geometry `initGeoEnemy(e,door)`, Gauntlet, Tilt, Robotron, Halo inits.
6. Demo: `x=rnd(105,855)`, `y=rnd(100,450)`; if within 90 px of the player, `y=130`.
7. Push; if not placed, the door opens and warns: `d.timer=.8`, `d.warn=.35` (overwrites, not max).
8. First vehicle of each type in a real run (mode play): `state.introduced[type]=true`, forced host line `jeep` / `helicopter` / `tankline`.
9. `devEnemyTune(e)` (Dev Mode per-type overrides, keeps health fraction); `roomEditorTrace(e, placement?null:door)`; return e.

While `spawn>.34` (first 0.21 s) the enemy cannot be hit (1252, 1361, 1386). ENEMY_SPECS for core types: grunt [1,67,11,100], runner [1,114,9,150], gunner [3,53,12,300], tank [9,37,18,700], mine [2,37,10,200], jeep [7,92,18,700], helicopter [8,104,18,850], zombie [2,44,11,170], zrunner [2,96,10,240], zbrute [6,34,14,500].

### 3.10 Combat room start, arrivals, clear

`startWave(n)`:
1. `cfg=roomDef()`, `plan=roomSpawnPlan()`; `sponsorGifts=[]`, `giftChosen=false`.
2. `phase='combat'`, `phaseT=0`, `round=n`, `spawned=0`; `startEncounter(circuit.current)`; `supplyT=2.5`; `waveDrop=false`; `lastCount=4`; `chain=0`, `chainT=0`, `mult=1`.
3. Drop dead or claimable enemies; `makeFloor(cfg.theme)`; `paintRoomFloor()`.
4. Voice `deadAir` in `dead`, `coldstore`, `coldfeed`, else `wave`. `announce(cfg.name, cfg.challenge, voice, 3, sub)`, where sub (dropped by the wrapper) is `'SECRET ROOM / '+cfg.spawn` upper-cased in a secret room, `'SECRET: '+cfg.clue` upper-cased if the room has a secret, else `'NEON GRID / 75 SECONDS / Q FOR MAP'`.
5. If `cfg.gun`: `spawnPickup(cfg.gun, clamp(p.x+65,140,820), clamp(p.y-45,125,430), 45)`.
6. Sound `go`. Door warnings: for non-schedule plans each door in `cfg.pattern` gets `warn=1.5`, others 0.
7. `plan.initialEnemies`: spawn each with placement (door 0), `spawned++`; `encounter.initialCount=count`.
8. Layout plans: all door warnings 0.

Callers: entrance end (`startWave(0)`), `enterCircuitRoom` for rooms without a special kind (`startWave(state.round)`, round = tier-1, using the parent's tier for secret rooms), unreachable intro case.

Arrivals (`updateEncounter`, 1460-1490, per step in `combat`, rooms that are not X/Halo/Gauntlet/Tilt/Robotron):
- `startEncounter(id)`: `encounter={id,elapsed:0,duration:seconds,pending:[],warningT:0,closed:false,surge:false,target:target[0]}`; layout plans are closed at once (duration 0); schedule plans get `next`/`queue`; `spawnT=plan.startDelay??.12`.
- Each step: elapsed += dt (unless Dev freezes the clock). At `elapsed>=duration`: close, clear pending, caption `'No more arrivals. Clear the remaining enemies, then use a door.'` (4 s), float `'LAST ENEMIES'` at (480,210) gold.
- `surge = (elapsed%12>=8 || duration-elapsed<=10)` (Dev switch). `target = round(t0+(t1-t0)*elapsed/duration) + (surge?6:0)`. `live` = hostile count (not dead, not claimable).
- A pending group waits `warningT` (default .5 s), then spawns one enemy per entry (stops at the cap), type from `chooseRoomEnemy(id, spawned-initialCount)`.
- Otherwise `spawnT-=dt`; if `live<.55*target`, `spawnT=min(spawnT,.14/spawn.rate)`. At `spawnT<=0`: if `live>=cap`, retry in .20 s; else queue `min(cap-live, burst+(surge?2:0)+(low?2:0))` entries on doors from `encounterDoor`; each door gets `warn>=warning+.1`, `timer>=warning+.4`; `warningT=warning`; next `spawnT=interval*(live<target?.60: live>1.30*target?1.30:1)`.
- `encounterDoor(i)`: `pattern[floor(i/doorBatch)%len]` (money has doorBatch 5; `random` door mode picks randomly); if the player is within 92 px of that door, use `other[i%len]` from pattern doors at least 150 px away.
- Enemy type: slot `i%cycle`; an override row wins (`slot>=at` and `every ? (slot-at)%every===0 : slot===at`); else a weighted pick among mix rows with `slot>=from`. Vehicles come from each room's `vehicles` map (e.g. Motor Pool slots 9 jeep, 20 tank, 31, 42, 53, 64 alternating).
- Supplies (3119-3125): only while `dv('spawn.supplies', plan?.supplies ?? true)` is true (blueprint plans set `supplies:true`; room-editor plans can turn it off): `supplyT-=dt`; at 0, `supply(waveDrop?randomGun():cfg.gun||'rapid')` placed at a random angle 75-140 px from the player, clamped to x 150-815, y 135-421 (ttl 17), `waveDrop=true`, `supplyT=dv('room.<id>.supply', plan.supplyInterval??11.5)`.
- Clear: `encounter.closed && hostileCount()===0 && coopAnyAlive()` -> `clearWave()`.

`clearWave()`: return if the room is already cleared. Then `phase='intermission'`, `phaseT=0`; empty `enemyBullets, bullets, flames, shotLines, hazards`; `bonus=(cfg.tier||ROOMS[cfg.parent].tier)*2500`, `addScore(bonus)`; `finishRoom()` (mark cleared, `roomsCleared++`, team record, judge the secret); `giftChosen=false`; `announce('ROOM CLEAR / '+money(bonus), 'Choose one floating gift. Then leave through an open door.', '', 3, 'PICK ONE / WALK TO AN EXIT')`; forced host line `pickHost('gifts')`; sound `clear` (includes crowd); 4 pickups with ttl 45 at `clamp(p.x+rnd(-100,100),140,820), clamp(p.y+rnd(-70,70),125,425)`: `tv` (Color TV $2,500), `cash`, `gold`, `cash`; `offerSponsorGifts()` (+10 s timer). Remaining claimable vehicles stay; pickups already on the floor stay. Wars of Geometry is an ordinary encounter room and clears through the `combat` case (3126) like the other circuit rooms. Other callers: the five X rooms (`xFinish` 2130, which then moves the gifts for powder/paint/train), Gauntlet (4776), Tilt (5247), Robotron (5622), Halo (5853), Dev room actions (6713, 6716).

Clear bonus by tier: 1 = $2,500 (Money Pit, Fan Club), 2 = $5,000 (Motor Pool, Dead Air, Powder Keg, Spare Parts, Cold Storage), 3 = $7,500 (Rotor Dome, Crossfire, Furnace, Geometry, Gauntlet, Tilt, Robotron, Halo, Haunted, Paint, and secrets Hangar Nine, Off Camera, Cold Feed), 4 = $10,000 (Last Stand, Star Drift, High Noon, Sponsor Suite).

### 3.11 Door travel

- Portals exist only in phases `exit, bonusEnd, secretExit, victoryExit` (`portalList`, 2572): route rooms have the next room on side 0 (north; label `NEXT: <short>` or `CASH OUT`); an unlocked, unvisited secret adds side 3 (west); a secret room has only `RETURN: <parent>` on side 2 (south); editor test and Dev tour have their own single north portal.
- `doorReached(side)`: N `p.y<=26 && |p.x-480|<36`; E `p.x>=944 && |p.y-280|<36`; S `p.y>=534 && |p.x-480|<36`; W `p.x<=16 && |p.y-280|<36`.
- `checkDoors(dt)` (per step via `updateCircuit`): `doorLock-=dt`; once 0 and the player is alive, the first reached portal calls `transition`. Co-op (4589): host only; every connected player with lives left must stand in the same door zone, and nobody may be mid-death (`deadT>0` blocks travel); the base `transition` then runs as the first of them.
- Portal labels (drive the off-screen `EXIT`/`SECRET` markers and door art): route `NEXT: <short>`, `CASH OUT` when the next is `finish`, `END ROOM TEST` for a room that is not on `CIRCUIT_ROUTE`; secret door label = the secret room's short name; secret room `RETURN: <parent short>`; room-editor test `FINISH ROOM TEST`; Dev tour `NEXT TEST: <short>` / `FINISH MAP TOUR`.
- `transition(to,side)`: refuse unless that portal exists, the door is reached and mode is `play`. `circuit.travel={to, entry: SECRETS[current]&&to===parent ? 3 : (side+2)%4}` (north exit -> enter from south; secret door -> enter from east; return from a secret -> enter the parent from the west). Then `audio.stopVoice()`, empty `sponsorGifts, flames, shotLines, enemyBullets, bullets, enemies, hazards`, `phase='transition'`, `phaseT=0`, `transitionTo=to`, `clearInputs()`, sound `clear`; return true.
- During `transition` the player, items and enemies do not update; effects, `updateExpansion` and `updateCircuit` do. After `phaseT>1.25`: `enterCircuitRoom(to, entry)` (`finish` -> `endRun(true)`). The HUD draws a full-screen card `#07101bed`, `NEXT ON BMBP` (cyan, size 1, centre-22) and the room short name or `CASH OUT` (gold, size 3, centre).
- `enterCircuitRoom` (2600) empties all world lists, `placeAtEntry(side)` puts the player at N (480,113), E (851,280), S (480,445), W (109,280) (Halo/Robotron/Tilt: 35 px inside the bound), `doorLock=1`, `invuln>=2.5`, and a boarded vehicle moves along. Returning to a cleared room re-opens its exits (`BACK TO <short>`).

### 3.12 The Vault (`startVault`, prize room tier 5)

1. `makeFloor('vault')`, `paintRoomFloor()`; empty enemies, bullets, enemy bullets, pickups, particles, decals, hazards; `boss=null`.
2. `phase='bonus'`, `phaseT=0`, `bonusT=dv('room.vault.bonus',18)`, `bonusValue=0`, `lastCount=4`, `tenSecondCalled=false`, `p.invuln>=2`; doors `open=0,timer=0`.
3. Build 230 slots: 5 groups of (5 rows x 9 cols: `(col+row)%7===0` -> `tv`, else `%4===0` -> `gold`, else `cash`) + one `gift`. Per group: 6 tv, 11 gold, 28 cash, 1 gift.
4. Shuffle with a fixed LCG: `seed=271828`; for `i=229..1`: `seed=(imul(seed,1664525)+1013904223)>>>0`, `j=seed%(i+1)`, swap. (Its own stream, so combat randomness is untouched.)
5. Move gifts to slots `[25,43,103,185,205]`: every gift not on a gift slot swaps with the first gift slot not yet holding a gift.
6. Place slot i at row `floor(i/23)` (10 rows), col `i%23`: `x=110+(col+(row%2)*.5)*(740/22.5)`, `y=112+row*(338/9)` (x 110..850, y 112..450, odd rows shifted half a column); ttl 9999 (never blinks or expires). Each `tv` slot becomes `pickPrize(<same LCG continued>)`.
7. `announce('PRIZE RUSH / 230 PRIZES', 'Eighteen seconds. The prizes cover the room. Use a door when time ends.', 'bonus', 2.8, 'SECRET: ALL 230 PRIZES / FINISH WITH 3s LEFT')`; `audio.crowd()`.

Because the seed is fixed, every run has the same Vault. Result (verified by running the code): gift slots 25, 43, 103, 185, 205; 140 cash, 55 gold, 5 mystery gifts, and 30 merchandise: 7 DVD, 5 Color TV, 4 toaster, 4 mower, 3 phone, 3 steak knives, 2 fridge, 1 couch, 1 dishwasher (never the car). Base total $229,400 before the PRIZES boost. Row map (c cash, G gold, * gift, T toaster, V TV, D DVD, P phone, W dishwasher, F fridge, M mower, C couch, K knives):

```
0 c G G G c c c c c G c c c c c P G c G c c c c
1 c c * G c c c c c G c G c c c G c c G c * G G
2 G D c c K c c c c G G T c V D c c c c c c G G
3 G c c c G c c c G M c G c c c c D c c G c G K
4 G c G c c c G G c c G * G c c D G c c c G M G
5 c G c c c G c c c c c c c c c c F c c c c G c
6 F c c c c c D c c c G c G c M c G c G c G c c
7 G D c G V G c G c G T G c c c c T G C c c c c
8 c * G G c W P c c c G c c c V c c T c c c * c
9 V c c c c c c P G G c G c G D c c c K c c V M
```

Timer (`update` 3134-3142): the clock starts after `phaseT>1.8` (so about 19.8 s total); the voice `tenSeconds` fires once when it crosses 10; a `count` beep each whole second below 6. Ends when no pickups remain or the timer reaches 0 (`finishPrizeRoom`, 2628: all collected -> +$10,000 `CLEAN SWEEP!`, else `TIME IS MONEY`; phase `bonusEnd`; `doorLock=.6`). Pickup magnet range in prize rooms is 69 (vs 55) and walk speed 280. Secret (Gold Room) needs all 230 prizes with at least 3 s left, no hits.

## 4. Data tables

`VEHICLE_STATS` (934-936). Read fields: label, drive, gun.

| id | label | hp* | speed* | r* | value* | drive (px/s) | gun |
|---|---|---|---|---|---|---|---|
| jeep | JEEP | 7 | 92 | 18 | 700 | 230 | rapid |
| helicopter | HUEY | 8 | 104 | 18 | 850 | 285 | minigun |
| tank | TANK | 9 | 37 | 18 | 700 | 185 | rocket |

*unused duplicates of `ENEMY_SPECS`.

`GUN_DROPS` = spread, rapid, rocket, laser, minigun, flame.

`BOOSTS` (941-948); `color` is `#ffffff` for all and unused (the tier colour is drawn).

| key | name | icon | stat label | tiers 1-5 | shown as |
|---|---|---|---|---|---|
| damage | DAMAGE | `+` | Damage | .10 .15 .25 .40 .60 | +10% ... |
| rate | FIRE RATE | `>` | Fire rate | .10 .15 .25 .40 .60 | % |
| ammo | GUN TIME | `T` | Weapon duration | 1 1.5 2.5 4 6 | +1.0s |
| speed | MOVE SPEED | `>>` | Movement speed | .10 .15 .25 .40 .60 | % |
| prize | PRIZES | `$` | Prize value | .20 .30 .50 .80 1.20 | % |
| specialization | SPECIALIST | `W` | Weapon specialization | .10 .15 .25 .40 .60 | % |
| luck | LUCK | `?` | Luck | 5 10 15 25 40 | +N (cap 100) |
| magnet | PULL RANGE | `O` | Item pull range | .20 .30 .50 .75 1 | % |

`bonusText`: ammo `'+'+v.toFixed(1)+'s'`, luck `'+'+v`, else `'+'+round(v*10000)/100+'%'`.

`BONUS_TIERS` colours: T1 `#ffffff`, T2 `#66e58a`, T3 `#69a9ff`, T4 `#ffad55`, T5 `#ff6666` (its `chance` field 65/20/10/4/1 is unused; odds come from `bonusTierOdds`, table in 3.2).

`SPONSORS` = THE FAN CLUB, TITAN MOTORS, OCTANE TV, MIDNIGHT CLUB (index `state.round%4`).

`HOST_POOLS`: prizes = dollar, bigMoney, bigPrizes, loveIt, killerDeal, expense; streak = loveIt, warranty, cleanup, overtime, premium; zombies = zombieLine, graveyard, reunion; gifts = fanGift, sponsorGift.

`HOST_LINES` and their audio: see section 5 and 8.

Pixel glyph `FONT["'"]` (969): rows `00100, 00100, 00000, 00000, 00000, 00000, 00000`.

`PRIZES` (283-289, used by the Vault and clear drops): toaster $1,000 w22; tv Color TV $2,500 w12; dvd DVD player $1,250 w12; phone Smart phone $1,800 w8; dishwasher $2,200 w7; fridge $3,000 w6; hotTub Hot tub $7,500 w3; mower Lawn mower $2,000 w7; couch $2,800 w9; knives Steak knives $750 w13; car $20,000 w1 rare; gift Mystery prize $5,000 w0. Cash pickup $500, gold $1,500.

`STARTING_PERKS` (348-355): A Wipe Pocket, B Two-Gun Act, C Pull, D Forever Armed, E Triple Threat, F Specialist, G Double Deal, H Tactical Roll (hint texts verbatim there; perk card texts in `legacy/index.html` `#perkOverlay`).

`ENCOUNTERS` (1422-1438): seconds, target [low,high], cap, burst, interval.

| room | s | target | cap | burst | interval |
|---|---|---|---|---|---|
| geometry | 75 | 14-36 | 88 | 4 | .91 |
| money | 45 | 16-30 | 58 | 4 | .80 |
| motor | 60 | 22-38 | 68 | 4 | .82 |
| dead | 60 | 32-52 | 92 | 6 | .76 |
| rotor | 75 | 24-42 | 74 | 4 | .84 |
| cross | 75 | 24-42 | 74 | 4 | .85 |
| furnace | 80 | 32-54 | 94 | 6 | .78 |
| last | 90 | 34-58 | 100 | 6 | .76 |
| fanclub | 45 | 16-28 | 54 | 4 | .85 |
| garage | 50 | 18-32 | 60 | 4 | .85 |
| coldstore | 50 | 24-42 | 78 | 5 | .84 |
| hangar | 60 | 20-36 | 64 | 4 | .86 |
| offcamera | 60 | 18-34 | 60 | 4 | .90 |
| coldfeed | 65 | 26-44 | 80 | 5 | .78 |
| sponsors | 75 | 28-48 | 86 | 5 | .78 |

Spawn mixes, overrides and vehicle slots: 2465-2479 and `vehicles` maps in `ROOMS`/`SECRETS` (2430, 2432, 2437, 2453, 2455). Room names, tiers, guns, door patterns, challenge and clue texts: 2420-2461.

Door objects (337): N `{x:480,y:16,a:0,sx:480,sy:34}`, E `{954,280,a:PI/2,936,280}`, S `{480,544,a:PI,480,526}`, W `{6,280,a:-PI/2,24,280}`; each also `open, timer, warn`.

## 5. Player-facing text

| Where | Text |
|---|---|
| Vehicle labels | `JEEP`, `HUEY`, `TANK` |
| Boost names/stats/icons | table in 4 |
| Gift card (drawSponsorGift) | `TIER n`, boost name, `bonusText` value |
| Touch hint (never visible, see 12) | `LEFT: MOVE + AUTO-FIRE   ·   RIGHT: MANUAL AIM` / `LEFT: MOVE   ·   RIGHT: AIM + FIRE` |
| resetRun caption | `The cameras are rolling. Make it worth watching.` |
| resetRun announce | `WELCOME, CONTESTANT!` / `Your life is the grand prize. Try not to lose it.` |
| Perk screen | `AUTO SELECT A IN 10.0s` (counts down); again button `PLAY AGAIN`; pause note `The doors can wait.` |
| Perk locked | `PERK <code> LOCKED` + perk hint |
| Practice (dead branch) | `WARS OF GEOMETRY` / `Room test. Scores and records are not saved.` / `75 SECONDS / MOVE + SHOOT / STARTING PERKS OFF` |
| Extra life | float `EXTRA LIFE`; caption `A new life. The show must go on.` |
| Damage numbers | `<0.01` or the value to 2 decimals |
| Room start | room `name`, `challenge`; dropped subs `SECRET ROOM / <SPAWN>`, `SECRET: <CLUE>`, `NEON GRID / 75 SECONDS / Q FOR MAP` |
| Room clear | `ROOM CLEAR / $n` / `Choose one floating gift. Then leave through an open door.` / dropped sub `PICK ONE / WALK TO AN EXIT` |
| Vault | `PRIZE RUSH / 230 PRIZES` / `Eighteen seconds. The prizes cover the room. Use a door when time ends.` / dropped sub `SECRET: ALL 230 PRIZES / FINISH WITH 3s LEFT` |
| Transition card (7272-7274) | `NEXT ON BMBP`, room short name or `CASH OUT` |

`HOST_LINES` (959-960), shown as the caption while spoken, or for 4.4 s when sound is off:

| key | text | clip |
|---|---|---|
| dollar | I'd buy that for a dollar! | cue `dollar` (announcer) |
| warranty | That voids the warranty! | voices/warranty.mp3 |
| expense | Put it on the company card! | voices/expense.mp3 |
| premium | Your insurance premium just went up! | voices/premium.mp3 |
| helicopter | Here comes the traffic report! | voices/helicopter.mp3 |
| jeep | The company cars are here! | voices/jeep.mp3 |
| tankline | Heavy metal. Light on safety! | voices/tankline.mp3 |
| deadAir | Dead air! The audience wants your brains! | voices/dead-air.mp3 |
| zombieLine | They came back for the cash! | voices/zombie-line.mp3 |
| graveyard | Welcome to the graveyard shift! | voices/graveyard.mp3 |
| boardReady | The keys are in it! Take the ride! | voices/board-ready.mp3 |
| boarded | You are now the designated driver! | voices/boarded.mp3 |
| vehicleLost | Please return your rental in one piece! | voices/vehicle-lost.mp3 |
| fanGift | A gift from a fan! Pick one. Keep it! | voices/fan-gift.mp3 |
| sponsorGift | Our sponsor has a gift. Choose wisely! | voices/sponsor-gift.mp3 |
| killerDeal | Now that is a killer deal! | voices/killer-deal.mp3 |
| cleanup | Cleanup in every aisle! | voices/cleanup.mp3 |
| overtime | Our legal team is working overtime! | voices/overtime.mp3 |
| reunion | Look at that crowd! A family reunion! | voices/reunion.mp3 |
| bigMoney | Big money! | cue (announcer/big-money.mp3) |
| bigPrizes | Big prizes! | cue (announcer/big-prizes.mp3) |
| loveIt | I love it! | cue (announcer/i-love-it.mp3) |

Screen-reader text: every `announce` writes its caption to `#a11yStatus`.

## 6. State

### 6.1 `state` (per run, created by `resetRun`; the whole object is sent to co-op guests except `exitIdle`)

`mode` ('title'|'play'|'perk'|'pause'|'end'|...), `phase` (string), `phaseT` s, `t` run seconds, `round` int (tier-1), `score` int, `kills`, `prizes`, `shots`, `hits` ints, `chain` int, `chainT` s, `mult` 1-5, `continues`=2, `usedContinues`=0, `extraAt`=250000, `lives`=3, `nukes`, `nukeCD`, `perk` (A-H|null), `pullCD`, `pullT`, `pullReadyT`, `exitIdle` (obj|null), `encounter` (obj|null), `spawnT`, `spawned` int, `supplyT`=0, `bonusT`=18, `bonusValue`, `caption` string, `captionT`=8, `banner` ({text,sub,time,max}|null), `shake`, `flash`, `freeze`, `lastCount`=4, `win` bool, `deathTotal` int, `transitionTo` (room id|'finish'|null), `bonusPerfect` bool, `boosts` {damage,rate,speed,ammo,magnet: stacks}, `giftChosen` bool, `quipT`, `quip` (never drawn), `lastHost`=-20, `hostQuiet`=0, `introduced` {jeep?,helicopter?,tank?: true}.
Added later by this area: `waveDrop` bool, `tenSecondCalled` bool, `giftChoiceLeft` s (wrapper). Other areas add `deathWait, devTest, entrance, roomBriefing, arcadeInputLock, experiment, halo, arenaSize, recordId, recordMode, teamSeats`.

`encounter`: `{id, elapsed, duration, pending:[{side}], warningT, closed, surge, target, initialCount?, next?:number[]|null, queue?:[]}`.

### 6.2 `p` (per player; co-op players carry the same fields plus `pid, lives, perk, connected`...)

`vehicle` (null | `{type,hp,maxHp,ttl,entryInvulnT,entryInvulnMax,vx,vy,heading,aim,x,y,walk,flash,hit,shootT}`), `weaponMax`=7, `x`=480, `y`=350, `r`=10 (18 in a vehicle), `speed`=205, `aim`=-PI/2, `moving`, `walk`, `weapon`='blaster', `weaponT`, `weaponLevel`=1, `weaponSlots` [], `storedWeapon`, `storedWeaponT`, `storedWeaponMax`, `fireT`, `invuln` (3.5 run / 999 demo), `invulnerabilityT`, `invulnerabilityMax`=6, `shield`, `deadT`, `outSince`, `outSerial`, `rollCD`, `rollT`, `rollAim`, `inkOriginal`, `themeOriginal`, `giftBonus` {}, `bonuses` {boost: value}, `bonusCount`. Also `record`, `lifeMs` (records).

### 6.3 Enemy (created by `spawnEnemy`)

`baseHp, hpScale, id (++uid), type, x, y, hp, maxHp, speed, r, value, walk, hit, shootT, tell, aim, heading, dead, spawn, seed, mineT, burnT, burnTick, burnDmg, claimRolled, claimable, claimT, credited, ramT`, plus room fields from the room init functions and later `killedBy, creditPid, lock, devBase`.

### 6.4 Other per-run lists

- Sponsor gift: `{type, tier 1-5, owner pid, index 0-2, x, y, bob, lock s, sponsor}`.
- Floater: `{text,x,y,vy,t,max,color,size}`; damage floater adds `damage:true, offset, lane (-1|0|1), stack`.
- Particle: `{x,y,vx,vy,t,max,c,size,gravity}` (cap 650). Explosion: `{x,y,r,t,max,color,shock?}`. Decal: `{x,y,type,rot,size}` (cap 140). Flames (cap 160) and shotLines (cap 12) are declared here and filled by weapons.
- `hostDeck` {pool: remaining keys}; module `uid` counter (never reset).

### 6.5 Per room (`circuit.records[id]` via `roomRecord`)

`visited, cleared, gift, secretUnlocked, secretVisited, kills, vehicles, air, fire, chain, wipes, deaths, damageHits, continues, score, prizes, time` (+ `secretChecked, vaultPerfect, vaultSecondsLeft`, room extras). `circuit`: `mode, current, records, path, edges, entry, travel ({to,entry}|null), doorLock, hazardT, roomsCleared`.

### 6.6 Survives between rooms

Everything in `state` except what `enterCircuitRoom`/`startWave` reset (`encounter`, `phaseT`, `round`, `spawned`, chain and multiplier, gift flags, banner via announce); all of `p` including bonuses, weapon inventory and a boarded vehicle (moved to the entry door); `circuit` (records, path, edges); `hostDeck`; `state.introduced` (each vehicle intro line once per run); `abandonedRides` (filtered by room). Cleared on every room entry: enemies, bullets, enemy bullets, pickups, particles, floaters, hazards, explosions, decals, flames, shotLines, sponsor gifts, boss.

### 6.7 Viewport and UI (presentation only, never simulation)

`view` (see 3.4), `viewportFrame` (pending rAF id), `immersiveTried`, `touchHintUntil` (wall clock), `perkTimer` (interval id), `perkDeadline` (performance.now ms), `touch.used`, camera choices in localStorage.

## 7. Controls and input

- Perk screen: keys `A`-`H` choose (8788, ignores repeats); click on `#perkA..#perkH`; auto-select A after 10 s; Escape/Back (solo) -> main menu.
- START (`#startBtn`) -> `startRoute()`; `#restartBtn` and `#againBtn` -> `startGame()`.
- `F` -> `fullscreen()`; setting `autoFullscreen` (default on) and `touchAuto` (default on) checkboxes.
- Any canvas pointerdown in play: touch/pen switches to touch mode (left half of the screen = move stick, right half = aim stick), left mouse to mouse mode; it also tries `enterImmersive()` (separate listener, 7330). Outside play the canvas ignores pointerdown.
- Travel: walk into an open door zone (3.11). Gift choice: walk within 25 px of your gift.
- Viewport: resize, orientation, visual-viewport, fullscreen and pointer-type events (3.4) clear held inputs.

## 8. Sounds and voice lines

| Trigger | Sound (`audio.play`) | Voice (`audio.say`) |
|---|---|---|
| resetRun (run) | `audio.resetMusic()` | `intro` (Go! Go! Go!, priority 6), cancelled by `beginPerkSelection` |
| Perk locked | | `intro` (Go! Go! Go!) |
| Extra life | `power` (4 rising square notes) | |
| explode (not quiet) | `boom` (noise + low saw/sine) | |
| First jeep / Huey / tank of the run | | forced host line `jeep` / `helicopter` / `tankline` |
| startWave | `go` (1320 Hz square slide) | `wave` (Good luck! You'll need it! / Good luck!, alternating, priority 3) or `deadAir` in dead, coldstore, coldfeed |
| clearWave | `clear` (4 notes + crowd) | forced `fanGift` or `sponsorGift` |
| transition | `clear`; `audio.stopVoice()` first | |
| startVault | `audio.crowd()` | `bonus` (Big money! Big prizes!, priority 3) |
| Vault timer | `count` below 6 s | `tenSeconds` once |
| Overlay change | `audio.music(mode==='play')` | |
| Perk screen open | `audio.init()`, `audio.resetVoice()`, `audio.stopVoice()` | |

`audio.play` is silent in title mode; `audio.say` only runs in `play` or `end`.

## 9. Drawing

Normal-room layer order (3484-3500): surround pattern (screen) -> world transform (+ shake when `fx`) -> floor canvas -> extended floor -> doors -> decals -> circuit world marks -> perk effects -> hazard warnings -> pickups (upright) -> sponsor gifts (upright, local player's only) -> units sorted by `cameraDepth` -> shots -> shot lines and flames -> explosions, particles, floating text -> mouse crosshair -> damage numbers (all rooms) -> [screen space] off-screen markers -> banner and transition card -> circuit HUD -> touch sticks -> arcade HUD -> practice label -> flash overlay (when `fx`).

- Decal: ellipse `size x .55*size` in `#14232bbc` (type 1) or `#1c302e90` (type 0) plus three small rects `#374d46`, `#697665`, `#738779`, rotated by `rot`.
- Explosion (3470): `f=t/max`; normal: radius `r*(.3+.9f)`, ring `#f5ac62` width `max(2,9(1-f))` alpha `1-f`; while `f<.6` a filled circle of the explosion colour (radius x.8, alpha `(1-f)*.9`) and a `#fff1b4` core (radius x.48, offset -3,-3). Shock: ring radius `max(8,r*f)`, width `max(2,14(1-f))`, alpha `(1-f)*.7`.
- Sparks and text as in 3.7-3.8. Geometry draws particles as streaks and explosions as neon circles (897-899).
- Sponsor gift (3284-3296): drawn only for the local player's gifts (`owner===(local.pid??0)`); shadow ellipse at the unbobbed `gift.y+21`, tinted light cone (alpha .12), ring, 42 px box in the tier colour with ribbon and the boost icon (pixel size 2, or 1 for the two-character `>>`), two twinkling side pixels, drawn at `y = gift.y + sin(clock*3+bob)*5 - 10` (wall-clock `clock`, so it bobs even when paused), and a label panel with `TIER n`, name and value; the value text is `bonusText(type, tiers[tier-1] * (currentPerk()==='G'?2:1))`, so Double Deal shows the doubled amount (not in themed rooms). Label font `max(1,1.5/view.scale)`, row `max(13,15/view.scale)` so it stays readable when zoomed out.
- Effects off (`fx=false`, the reduced-motion default): no screen shake and no white flash; spark and explosion counts are unchanged (only `dv('fx.particles')` scales sparks). Geometry glow is dimmer.

## 10. Tuning

Read directly in the range:

| key | code default | Dev schema (6296-6559) |
|---|---|---|
| `inspect.damageNumbers` | false | tab diagnostics, group `damageFeedback` "Damage feedback"; label "Floating damage numbers"; checkbox, schema default **true**; applies Live; help "Numbers rise and fade after a hit. Saves with your Dev settings." (6496) |
| `fx.particles` | 1 | tab effects, group `effectsMain`; "Explosion spark count multiplier"; 0-3 step .1 x; "New effect"; help "Shape fragments and ship trails remain." (6476) |
| `room.vault.bonus` | 18 | tab rooms, group `room-vault`; "Prize room timer"; 1-300 step 1 s; "Restart room" (6445; goldroom and coinreturn default 12) |

Read by direct callees on these paths: `test.healthScale` 1 (quick, "Simulated team health", 1-4 players, "New spawn", 6328); `room.<id>.gun` and `room.<id>.doors` (roomDef; rooms tab, 6440-6442); `enemy.<type>.hp/speed/radius/value`, `enemy.hp`, `enemy.speed` (devEnemyTune); `room.<id>.supply` 11.5 (House 10), `spawn.supplies`, encounter keys `room.<id>.seconds/low/high/cap/burst/interval`, `spawn.rate/surge/warning/stop/freezeClock/override` (6422-6443); `fx.shake` 1 (0-2) and `fx.flash` 1 (0-1) applied in render to `state.shake/flash` set by `explode`.

Schema entries generated from this area's tables: `vehicle.<id>.drive` for each vehicle (tab player, group `vehicles`, label `<LABEL> drive speed`, default `drive`, 20-650 step 5 units/s, Live; 6368); `boost.<id>` for each of the 8 boosts (tab player, group `boosts`, label = `stat`, 0-30 step 1 "stacks", Live; applied to `state.boosts`, 6370, 6603, 6612).

Hard-coded numbers worth declaring as tuning in the rebuild: extra life 250,000; clear bonus 2,500 per tier; perk auto-select 10 s; gift choice 10 s; gift lock .9/.75 s; transition 1.25 s; vault layout and 1.8 s delay; first supply 2.5 s; float text 1.05 s at 28 px/s; spark caps 650 / decals 140 / floaters 35; spawn fade .55 s (hittable after .21 s).

## 11. Interactions

Calls out to: records (`recordCheckpoint`, `recordBegin`, `records.run`), adaptive/camera (`adaptiveReset`, `adaptiveLayout`), rooms (`resetGeometry`, `hLocal/rLocal/tLocal/gRuntime`, `xInitEnemy, initGeoEnemy, gInitEnemy, tInitEnemy, rInitEnemy, hInitEnemy`, `isXEnemy`...), circuit (`initCircuit, roomDef, roomSpawnPlan, roomRecord, startEncounter, finishRoom, portalList, doorReached, enterCircuitRoom`), floors (`makeFloor, paintRoomFloor`), items (`spawnPickup, pickPrize`), gifts (`offerSponsorGifts`), host (`hostLine, pickHost`), audio (`init, resetVoice, stopVoice, resetMusic, say, play, crowd, music`), Dev (`devDisable, devEnemyTune, devSessionAllowed, dv`), editor (`roomEditorEndSession, roomEditorTrace`), co-op (`coopHealthScale`), UI (`updateHUD`, `arcadeBeginEntrance`, DOM ids listed in 5 and 7).

Called by: nearly every area (call sites counted in legacy/js/game.js, definitions excluded: `spark` 34, `floatText` 51, `explode` 18, `addScore` 18, `announce` 34, `spawnEnemy` 15: encounter, schedule, demo, boss reinforcements, themed rooms, Dev; `floatDamage` 9; `decal` 6), `update` phase machine, `checkDoors`, `enterCircuitRoom`, boot.

Globals written: `state`, `p`, all world lists, `boss`, `hostDeck`, `sponsorGifts`, `flames`, `shotLines`, `doors[*].open/timer/warn`, `view.*`, canvas size, CSS vars, body classes/dataset (`touch-mode`, `portrait-room`, `data-mode`), `touchHintUntil`, `immersiveTried`, `perkTimer`, `perkDeadline`, `geoPractice`, `uid`, `#a11yStatus`, `#perkCountdown`, `#pauseNote`, `#againBtn`, `#touchHint`.

Runtime wrappers that change behaviour:

| Line | Target | Effect |
|---|---|---|
| 3536 | `coopBase` captures `startGame, resetRun, transition, addScore, enterCircuitRoom, placeAtEntry, checkDoors`, ... | co-op calls the base versions |
| 4582 | `addScore` | host shares extra lives with the team and revives waiting players |
| 4583 | `placeAtEntry` | co-op: revive out players with 1 life, spread entries 32 px apart |
| 4589 | `checkDoors` | co-op: host only; all living players in the same door; calls `coopBase.transition` |
| 4604 | `startGame` | co-op host -> lobby; guests blocked |
| 7131 | `announce` | caps duration at 2.2 s and drops `sub` |
| 7135 | `offerSponsorGifts` | adds `giftChoiceLeft=10` |
| 7137 | `update` | 10 s gift auto-pick; Gauntlet class timer |
| 7308-7309 | `hStart`, `rStart` | extra `announce` (RINGFALL, LAST HUMAN) |
| 7325 | `devStart` | `enterImmersive()` after a Dev test starts |
| 8815, 9349 | `setOverlay` | more overlays, `menuSync`, editor HUD |

## 12. Bugs, oddities and rebuild opportunities

Proven from the code:

1. **Every announcement subtitle is lost and every banner lasts at most 2.2 s.** The arcade wrapper (7131) passes `sub=''`, so room secret clues (`SECRET: ...`), `PICK ONE / WALK TO AN EXIT` and the Vault goal never show; `banner.sub` is never drawn anywhere either. `captionT` is always 5.
2. **The room's challenge caption is replaced almost at once.** `announce` sets the caption, then when its voice starts `audio` overwrites `state.caption` and `#a11yStatus` with the voice text (222-226), e.g. "Good luck! You'll need it!" replaces the room rules.
3. **`PERK X LOCKED` is never seen.** `finishPerkSelection` announces it, then `arcadeBeginEntrance` in the same call sets `state.banner=null` and overwrites caption and screen-reader text; render also skips the banner during the entrance. Only the voice remains.
4. **`WELCOME, CONTESTANT!` is never seen or heard.** `resetRun(false)` queues it, then `beginPerkSelection` immediately calls `audio.stopVoice()` and clears the banner; only its caption lingers under the perk screen.
5. **The `intro` countdown case in `update` (3115-3118) is unreachable**: every start path sets the phase through the entrance or `enterCircuitRoom`.
6. **The practice branch in `finishPerkSelection` is unreachable** (`startGame` sets `geoPractice=false` before the perk screen; practice skips the perk screen), so `#geoExitPractice` is always hidden from this path.
7. **A run is counted when the perk screen opens**: `beginPerkSelection` -> `resetRun(false)` -> `recordBegin()` sets `stats.runs=1` and checkpoints it. Backing out of the perk screen still records a run (plausible; depends on the records merge).
8. **The touch hint is never visible**: `body.arcade-ui #touchHint{display:none!important}` (7355) and `arcade-ui` is always added at boot (7327). `setInputMode`'s text and `touchHintUntil` have no visible effect.
9. **Dead data and state**: `VEHICLE_STATS.hp/speed/r/value` (duplicates `ENEMY_SPECS`), `BONUS_TIERS[].chance`, `BOOSTS[].color`, `SPONSORS` and `gift.sponsor` (stored, never drawn), `state.quip/quipT` (never drawn), body class `portrait-room` (no CSS uses it).
10. **The Vault is identical every run and never holds the car**: the fixed seed also drives `pickPrize`, despite the comment "vary merchandise".
11. **Vault text says "Eighteen seconds"** while the timer is `dv('room.vault.bonus',18)` and actually runs about 19.8 s (it starts after 1.8 s).
12. **The room gun arrives twice**: `startWave` drops `cfg.gun` at once, and the first supply 2.5 s later is `cfg.gun` again (`waveDrop` is false until then).
13. `spawnEnemy` sets `d.timer=.8, d.warn=.35` outright, which can shorten a longer warning set moments earlier by the encounter (which uses `max`).
14. Sparks ignore the effects setting; with reduced motion only shake and flash stop.
15. `pickHost` shuffles with a biased `sort(()=>Math.random()-.5)` and can repeat a line across a deck refill.
16. The perk countdown runs on wall-clock `setInterval` + `performance.now()`, keeps running in a hidden tab, and auto-picks A.
17. `enterImmersive` tries once per page load; after a player leaves fullscreen, later runs never re-enter automatically. Default "fullscreen on start" also applies on desktop.
18. `clearWave` reads `ROOMS[cfg.parent].tier` without a guard; a future room with neither `tier` nor `parent` would throw.
19. Small redundancies: `resetRun` paints the pit floor twice (via `initCircuit`); `startWave` repaints the floor `enterCircuitRoom` just painted and filters an already empty enemy list.
20. Title-demo refill enemies spawn at doors with a spawn fade while the initial 24 are scattered; the first 24 also flash doors although they appear mid-room.

For the rebuild (keep every feature and the show feel):

- Emit banner, caption, voice and screen-reader text as separate simulation events (as 2.3 plans). Show the subtitle line (secret clue, "PICK ONE"), keep the room challenge as a caption, and show the voice text as its own subtitle so neither erases the other.
- Show `PERK X LOCKED` on the contestant stage, and play the welcome line once when the run truly starts (or drop it deliberately).
- Put the sponsor on screen: "PRESENTED BY TITAN MOTORS" on the gift cards (data already exists).
- Seed the Vault from the run seed on its own named stream, keep the 230 positions and the five fixed gift spots, and let rare merchandise appear.
- Derive timer texts ("Eighteen seconds") from tuning; start the prize clock visibly (for example a 3-2-1).
- One enemy table (`ENEMY_SPECS` shape) with vehicle extras (label, drive, gun) in the same row; drop unused fields.
- Scale spark and explosion counts with the effects setting.
- Fisher-Yates shuffle on a named stream, and never repeat the last line across a refill.
- Run the perk countdown on app time that pauses when hidden; record a run only when play begins.
- Remove the unreachable intro case and practice branch, or give the intro countdown a real use.
- Decide whether the room gun should arrive twice; if not, make the first supply random.
- Keep all screen/world math (`worldVector`, `screenVector`, `upright`) in `render/` and `input/`; the simulation only sees world coordinates and whole-number aim angles.

## 13. Verifier additions

Checked independently against `legacy/js/game.js` 931-1134 and the callees named above. Spot-checked and confirmed (no change needed): every `VEHICLE_STATS`, `BOOSTS`, `BONUS_TIERS`, `bonusTierOdds` and `HOST_POOLS` value; `EXTRA_LIFE_SCORE` 250,000; float text 1.05 s / -28 px/s / cap 35; spark angle, speed, lifetime, size, gravity 100, drag .985, cap 650; explode .48 s, sparks `ceil(.45r)` at `3r` and `ceil(.14r)` at `2r`, shake `min(8,r/14)`; decal size 5-11, cap 140; spawn offset ±25, `shootT` 1.2-2.1, `spawn` .55, hittable at `spawn<=.34`; demo scatter 105-855 x 100-450, 90 px rule -> y=130, and the 4/4/16 gunner/runner/grunt split; `startWave` gun drop clamp and `supplyT` 2.5; clear bonus `tier*2500` and the four tv/cash/gold/cash drops; the `transition` entry formula and the 1.25 s card; `doorReached` 26/944/534/16 with 36 px half-width; `placeAtEntry` spots; `ENCOUNTERS` table; banner `y` offsets 89/+16/+17/+52; `dpr` formula; perk timer 10,000 ms / 100 ms; `ENEMY_SPECS` core rows; the Dev schema rows in section 10. The Vault result was re-run with the legacy algorithm: same 10x23 row map, gift slots, counts and $229,400 total.

### 13.1 Doors, pickups and coordinates

- Door animation (`updateEffects`, 3076): each step `timer` and `warn` fall by `dt` (floor 0); `open` eases toward 1 while `timer>0` or the door is a live portal (`hasOpenDoor(i)`), else toward 0, by `(target-open)*min(1,dt*9)`. So the `timer=.8` that `spawnEnemy` sets swings the door open for 0.8 s, and exits stay open while travel is allowed. `startVault` zeroes `open` and `timer` but not `warn` (`enterCircuitRoom` already zeroed all three).
- `spawnPickup(type,x,y,ttl=14)` (1219) clamps every pickup to x 100-861, y 103-454; in Halo a weapon type becomes a Halo weapon rack instead of a pickup. The Vault grid (x 110-850, y 112-450) and all drops in this range sit inside that clamp. `supply` (1220) clamps to x 150-815, y 135-421 first.
- `AX(x)`/`AY(y)` (7007-7008) are identity functions left from an older adaptive-arena scheme; `spawnEnemy` (centre heading) and `clearWave` (drop clamps) still wrap their numbers in them. The rebuild can use plain world numbers.
- `adaptiveReset()` (7009) also restores the Tilt bumpers and targets, sets `tLocal.canvas=null`, removes body class `adaptive-room` and the `data-arena-layout` / `data-arena-tight` attributes, and recomputes `view.portrait`.
- `adaptiveLayout()` -> `adaptivePrepare(room)` (7018) runs from `syncViewport`, from every `frame()` (8954) and again at the top of every `render()` (3483). It only re-applies `W,H`, `BOUNDS` and door positions when the key `theme:w:h` changes (toggling body classes `portrait-room` and `adaptive-room` for Halo/Robotron/Tilt, and `data-arena-layout` = `portrait|wide`), but it calls `cameraLayout()` and `cameraButtonSync()` every time, and (host or solo) keeps `state.arenaSize={kind:'shared',w:960,h:560}`. The camera therefore follows the player every frame, not only on resize.
- `clock` (wall time) advances every animation frame in every mode (`frame`, dt capped at .085 s); the simulation runs fixed `STEP` updates from an accumulator capped at .3 s (Dev `sim.speed` scales it in play). Gift bobbing and the touch-hint deadline read `clock`, so they keep moving while paused.

### 13.2 Gifts

- `layoutSponsorGifts` (7303) also nudges each gift to a free spot: Gauntlet `gSafe(x,y,22)`, Halo `hSafe(x,y,23)`. After an X room's `xFinish` (2131) the gifts move again: Powder Keg y 424 and Paint the Town y 440 (x `329+151*index`), High Noon x `220+260*index`, y 364.
- Double Deal uses `currentPerk(q)`, which is `null` in the themed rooms and their secrets (`THEMED_ROOMS`: geometry, gauntlet, tilt, robotron, halo, powder, haunted, paint, drift, train). A gift taken there is not doubled, and its card shows the plain value.
- `bonusValue` also adds `legacy * q.giftBonus[id]`. `giftBonus` is only ever created as `{}` (resetRun, co-op players) and validated in co-op packets; nothing writes it. Dead state, like `state.quip`.
- The 10 s auto-pick counter lives in the `update` wrapper, so it also ticks during the 0.12 s hit-stop (`state.freeze`, set when the player is hit) while the base update is skipped. Harmless.

### 13.3 Prize rooms and payouts

- Collect values (1226-1246): cash `prizePayout(500)`, gold `prizePayout(1500)`, merchandise and the Vault `gift` (Mystery prize $5,000) `prizePayout(PRIZES[type].value)` with float `'<NAME>  $n'` (two spaces). In `bonus`/`secretBonus` each value also adds to `state.bonusValue`. A merchandise pickup tries an unforced `hostLine(pickHost('prizes'))` and falls back to the `prize` cue; the rare car forces `bigPrizes`.
- `finishPrizeRoom` (2628): `audio.stopVoice()`; Vault record `vaultPerfect`, `vaultSecondsLeft=bonusT`; `state.bonusPerfect`; phase `bonusEnd` (Vault) or `secretExit`; `doorLock=.6`; clean sweep `addScore(10000)` and `bonusValue+=10000`; `pickups=[]` (uncollected prizes vanish); `finishRoom()`; `announce('CLEAN SWEEP!'|'TIME IS MONEY', money(bonusValue)+' collected. Leave through a door.', 'prize', 2.6, 'THE TIMER DOES NOT MOVE YOU / USE A DOOR')` (effective 2.2 s, sub dropped).
- Vault secret rule (2417): `prizes===230 && vaultPerfect && vaultSecondsLeft>=3`, plus the shared rule of no deaths, wipes or continues and `maxHits:0`. Clue text: `Collect all 230 prizes with at least 3 seconds left on the Vault timer.`
- Countdown beeps: `lastCount` starts at 4, and the check is `floor(bonusT)!==lastCount` while `bonusT<6`, so beeps fall at 5, 4, 3, 2, 1 and 0 (six beeps).

### 13.4 More oddities (proven from the code unless marked)

21. **`The doors can wait.` is almost never seen.** `finishPerkSelection` writes it to `#pauseNote`, but `pauseGame` (3526) overwrites the note every time the pause screen opens normally. It shows only if the game-loop crash handler (8958) opens the pause overlay in a run that was never paused.
22. `state.introduced[type]` is set before the forced intro line is attempted, so if `audio.say` refuses it (for example the same clip already queued, or three higher-priority lines queued) that vehicle's intro line is lost for the rest of the run. Plausible, rare.
23. When `hostLine` falls back to text because sound is off, it sets `state.caption` but not `#a11yStatus`, so screen-reader users miss host lines with sound off (the voice path writes `#a11yStatus` at 226).
24. `transition` clears enemies and shots but leaves pickups, particles, floaters, decals and explosions; they freeze under the 1.25 s card (items do not update in `transition`) and `enterCircuitRoom` removes them.
25. Solo Perk A always stores exactly 1 wipe (`state.nukes=code==='A'?1:0`), while co-op seats get `dv('ability.wipeCapacity',1)` (3962). Same outside Dev Mode.
26. `clearInputs` resets keys, `mouse.down` and both sticks but not `mouse.active` or the mouse position, so the crosshair stays where it was.

For the rebuild: make door open/close a presentation effect of simulation door timers; keep the gift nudging and per-room gift positions as data; drop `AX/AY`, `giftBonus` and `quip`; announce host lines to the screen-reader region in both sound paths.
