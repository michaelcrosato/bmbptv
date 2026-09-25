# Foundation + combat core (legacy reference: `foundation-combat`)

Source: `legacy/js/game.js` lines 12-33 and 265-479 (plus the call sites cited below). All line numbers are
`legacy/js/game.js` unless a file is named. "units" are world pixels of the 960 x 560 world; times are seconds of
game time (fixed step 1/60) unless marked wall-clock.

## 1. Purpose

The shared ground floor of the game: world constants, math/format helpers, the device settings save, the 5x7 pixel
font and shape primitives, code-drawn sprites, palettes, prizes and icons, and the standard arena floor painter.
On top of it sits the combat core: the seven weapons, weapon inventory and timers, the eight starting perks, sponsor
gift stats (boosts), House boss phase data, the themed-room perk switch, and aiming.

## 2. Line index

| Sub-feature | Lines | Notes for copying |
|---|---|---|
| Canvas, `W`/`H`, `TAU`, `STEP`, `BOUNDS` | 13-15 | `BOUNDS` object is mutated by adaptive code (7011, 7025) |
| Protection / extra-life constants | 16-17 | |
| `ARENA_FRAME` | 18-19 | used only by camera fit, 7392 |
| Colour set `C` | 21 | `C.cyan` is temporarily overwritten in `coopDrawPlayer` (4198) |
| `clamp rnd irnd dist norm` | 22 | |
| `money`, `timeString` | 23 | |
| Settings save `bmbp-tv-v1`: `readSave`, fields, `save()`, DOM init | 24-33 | `geoGlow` is read at 488 |
| Settings UI listeners | 3524-3525 (`syncSettings`, `toggleSound`), 8849 (crt, volumes, effects, geoGlow), 9359-9361 (touchAuto, showHud, autoFullscreen), labels 8536-8537 | |
| Pixel font `FONT` (verbatim glyph rows) | 266; apostrophe glyph added at 969 | |
| `textWidth`, `pxText` | 267-268 | |
| `rect line ellipse ring makeSprite` | 269-273 | |
| Actor body rows `BODY` (16 x 18) | 274-275 | copy verbatim |
| Palettes `PAL gruntPal runnerPal gunnerPal` | 276-279 | copy verbatim |
| `spriteCache`, `registerSprite` (walk frame 2 leg rows, white hit flash) | 280-282 | |
| `PRIZES` (names, values, weights) | 283-290 | |
| `pickPrize` | 291 | |
| `ICONS` cash, gold, tv, gift, toaster, heart (rows + palettes) | 292-299 | copy verbatim |
| `prizePalette` | 301 | |
| `prizePixels` dvd, phone, dishwasher, fridge, hotTub, mower, couch, knives, car | 302-312 | copy verbatim |
| Prize icon build + 16x16 centring | 313-317 | |
| Zombie palettes + registration | 318-321 | copy verbatim |
| `room`, `floorCanvas`, `makeFloor` (standard arena look) | 322-336 | |
| World state globals, doors, input globals | 337-341 | |
| `WEAPONS` table | 342 | |
| Pull / roll constants | 345-346 | |
| `STARTING_PERKS` (names + hints) | 347-356 | copy text verbatim |
| `cleanStartingPerk`, perk timer vars | 357-358 | |
| Idle, weapon time, enemy fire constants | 359-363 | |
| `HOUSE_PHASES`, `HOUSE_PHASE_BREAK`, `houseTempo`, `houseTell` | 364-373 | |
| `THEMED_ROOMS`, `startingPerksEnabled`, `selectedPerk`, `currentPerk` | 375-378 | |
| Boost math: `boostStacks` (dead), `bonusValue`, `specializationScale`, `extraSpreadPellets`, `pickupRange`, `prizePayout`, `weaponDurationValue`, `grantGiftStat` | 379-401 | |
| `themePerkTransition` | 402-415 | |
| `weaponTime`, `specialistLevel`, `syncTripleLoadout`, `resetWeaponInventory` | 416-426 | |
| `pickupSpecialWeapon` | 427-440 | |
| `tickSpecialWeapons` | 441-455 | |
| `extendWeaponGift` | 456-467 | |
| `bonusText`, `giftDetail`, `specialWeaponLabel` | 468-477 | |
| `playerMuzzle`, `aimFromPlayer` | 478-479 | |
| Outside the range, needed to rebuild this area: | | |
| `BOOSTS`, `BONUS_TIERS`, `bonusTierOdds`, `rollBonusTier`, `personalGifts`, `SPONSORS` | 940-957 | |
| `VEHICLE_STATS` (vehicle guns), `GUN_DROPS`, `randomGun` | 932-939 | |
| Run reset (`state`, `p` initial fields) | 1031 | |
| Perk choice screen: `finishPerkSelection`, `updatePerkCountdown`, `beginPerkSelection` | 1034-1036; markup `legacy/index.html` 80-97 | |
| `addScore` (extra life) | 1038 | |
| `wipeCapacity`, `detonateWipe`, `useNuke`, `throwEquippedWeapon`, `activateLongPull`, `canUsePerkAction`, `usePerkAction`, `activateTacticalRoll`, `drawTacticalRoll` | 1136-1168 | |
| `collect` (weapon/prize pickup) | 1221-1248 | |
| Enemy death drop table | 1269-1288 | |
| `enterHousePhase`, `damageBoss` | 1290-1319 | |
| `firePlayer`, `weaponBaseDamage`, `weaponLevelDamageScale`, `fireSinglePlayer` | 1334-1414 | |
| `offerSponsorGifts`, `chooseSponsorGift`, `bonusRows`, `refreshBonusHUD`, `refreshBoostPanel` | 2819-2848 | |
| `updateExpansion` (gift collision, flame and minigun-line decay) | 2849-2856 | |
| `updatePlayer`, `stepPlayerMovement` (roll motion) | 2859-2888 | |
| Burn tick on enemies | 2905-2909 | |
| `splash`, `rocketBlast`, `updateBullets` | 2957-2963 | |
| House attacks that use `houseTempo`/`houseTell` | 2964-3064 | |
| `updateItems` (magnet), `updatePerkTimers` | 3067-3088 | |
| Actor/gun drawing | 3164-3200 | |
| `drawSponsorGift`, `drawExpansionEffects` | 3284-3308 | |
| `drawPickup`, `drawShots`, `drawPerkEffects`, `drawEffects` | 3410-3472 | |
| `render` layer order, shake, flash | 3484-3502 | |
| `updateHUD` perk/weapon HUD | 3509-3522 | |
| Frame loop (fixed step) | 8954 | |
| Input: keys 8850-8851, pointer 8852-8881, `selectTouchTarget` 8884-8895, `inputVector` 8896-8918 | | |
| Dev schema for this area | 6320-6400 (player, perks, weapons), 6447-6474 (House), 6475-6487 (effects) | |
| Gift auto-pick timer (arcade wrapper) | 7134-7149 | |

## 3. Mechanics

### 3.1 Time, world and helpers

- Fixed step `STEP=1/60`. Frame loop (8954): `dt=min(.085, wall elapsed)`; `accumulator=min(.3, accumulator+dt*simSpeed)`
  where `simSpeed=dv('sim.speed',1)` only in play mode; run `update(STEP)` while `accumulator>=STEP`; then render;
  HUD refresh every 0.08 s wall-clock. So the game slows down below 11.8 fps (frame time > 85 ms). At speed 1 a frame
  runs at most 6 steps (.085 + leftover < 1/60); at `sim.speed` 3 at most 16. The `.3` accumulator cap is never reached.
  `clock` (used by all blink/twinkle/spin drawing) advances by the capped wall `dt`, not by steps.
- World 960 x 560 (`W`,`H`, reset by adaptive code to the same values). `BOUNDS={l:12,r:948,t:22,b:538}`: player clamp
  (`clampPlayerToRoom`, 2586), bullet removal (outside bounds by more than 5), minigun ray length (`rayWallDistance`),
  mouse crosshair drawing.
- `ARENA_FRAME={x:0,y:10,w:960,h:540}`: the rectangle the "ALL" camera fits to screen (7392).
- `clamp(n,a,b)`, `rnd(a,b)=a+random*(b-a)`, `irnd(a,b)` = integer in [a,b] inclusive, `dist` = hypot,
  `norm(x,y)` = unit vector or {0,0} for zero length.
- `money(n)` = `'$'+floor(n)` with en-US thousands commas. `timeString(t)` = `MM:SS` (floor, 2-digit pad; minutes can exceed 99).
- `uid` is the shared id counter for enemies and pickups (`++uid`).
- `EXTRA_LIFE_SCORE=250000`: `addScore` (1038) adds `round(n)` to `state.score` (and the room record); `while(score>=state.extraAt){extraAt+=250000; lives++; float 'EXTRA LIFE' pink size 2; sound 'power'; caption 'A new life. The show must go on.' 4 s}`. `state.extraAt` starts at 250000. No score in title mode.
- `INVULNERABILITY_SECONDS=6` (gold-star pickup, respawn), `VEHICLE_ENTRY_PROTECTION_SECONDS=1.5` (defaults of
  `pickup.invulnerabilitySeconds` and `vehicle.entryProtection`; the mechanics are in the protection/vehicle areas, 1170-1212).
- `ENEMY_FIRE_SCALE=.75`: every ordinary enemy and the House multiply their shot-timer countdown by 0.75 (so 25% fewer shots); the shot "tell" windows scale with it so the real warning time is unchanged (2918-2929, 2996).
- `CLEAR_IDLE_SECONDS=8`, `CLEAR_IDLE_REPEAT_SECONDS=12`: after a room is cleared, 8 s without movement (>0.5 units) or a pickup makes the host say `idleGo`; repeat every 12 s (retry after 1 s if the announcer was busy). Implemented at 2655-2675 (circuit area).

### 3.2 Saved settings (`localStorage['bmbp-tv-v1']`)

`readSave()` parses the JSON; anything not a plain object becomes `{}`; an exception sets `storageOK=false` and returns `{}`.
Each field is validated separately:

| Field | Type | Load rule | Default | Changed by | Effect |
|---|---|---|---|---|---|
| `best` | number | finite then `max(0,floor)` | 0 | `endRun` when `score>best` and not practice/dev/dev-test (1332) | Title "Best" readout (`titleBest`), local leaderboard fallback text |
| `muted` | bool | `===true` | false | M key / sound button (`toggleSound`) | all audio off; idle prompt falls back to caption |
| `crt` | bool | `!==false` | true | scan-lines button | body class `no-crt` hides CSS scan lines |
| `fx` | bool | if saved is boolean use it, else `!prefers-reduced-motion` | depends on OS | "Screen shake + flash" checkbox `#effects` | see section 9 |
| `volume` | 0..1 | finite then clamp | .65 | master slider (0-100 → /100, not clamped on input) | master gain |
| `musicVolume` | 0..1 | finite then clamp | .55 | music slider | music gain |
| `announcerVolume` | 0..1 | finite then clamp | .85 | announcer slider | voice gain; 0 makes idle prompt use caption |
| `touchAuto` | bool | `!==false` | true | "Touch auto-fire + aim assist" | touch aim assist (3.10) and hint text |
| `showHud` | bool | `!==false` | true | "Show score + lives" | body class `hide-hud` |
| `autoFullscreen` | bool | `!==false` | true | "Full screen on start" | enter fullscreen on start; turning on enters at once |
| `geoGlow` | bool | `!==false` (488) | true | "Neon room glow" | Wars of Geometry bloom (911) |

`save()` writes all 11 fields every time (no version field), returns true/false and sets `storageOK`. It is called on
every slider `input` event and every toggle. `storageOK` drives "Saved on this device" vs "Saved for this session only".
Line 33 pushes loaded values into `#effects`, `#volume`, `#musicVolume`, `#announcerVolume`; `syncSettings` (3524) pushes the rest.
Other keys owned by other areas: `bmbp5-name`, `bmbp-records-v1`, `bmbp-dev-tools-v1`, `bmbp-camera-v1`, `bmbp-room-editor-v1`.

### 3.3 Pixel font and shape primitives

- `FONT`: 5 x 7 bitmap glyphs, rows of `'0'/'1'`. Glyphs: `A-Z 0-9 ! ? . : , / - + $ % > < = * # ( )` and `'` (969).
- `textWidth(s,z)=max(0,len*6-1)*z`. `pxText(s,x,y,z=2,color=C.white,align='left',shadow=true,canvas=ctx)`: uppercases,
  shifts x by the width for center/right, rounds x,y, draws each lit cell as a z x z square at `x+n*6z+i*z`, `y+j*z`;
  unknown characters (including space) draw nothing but still advance 6z. Shadow: whole string first at (+z,+z) in `#050c13`.
- `rect` rounds x, y, w, h. `line` rounds endpoints and strokes (anti-aliased). `ellipse` fills an unrounded ellipse.
  `ring(x,y,r,c,width=2)` strokes a 12-segment polygon with rounded vertices, always on the main context (no canvas argument).
- `makeSprite(rows,pal)`: canvas `maxRowLength x rows`; each character with a palette entry is one pixel; others transparent.

### 3.4 Sprites and palettes

- `BODY` (275): 16 x 18 humanoid. Keys: `o` outline, `h` hair, `s` skin, `e` eyes, `a` shoulder, `A` jacket dark, `C` jacket light, `c` jacket mid, `L` chest light, `D` legs dark, `P` legs, `B` boots.
- `registerSprite(name,pal)` builds `spriteCache[name]=[frame0, frame1]` and `spriteCache[name+'White']`:
  frame0 = `BODY`; frame1 = `BODY` rows 0-13 plus `'....oDPoPDo.....','....oBBoPDo.....','....ooooPBBo....','........oooo....'`
  (stride pose); White = `BODY` with every palette key mapped to `#fbffdf` (hit flash silhouette, no stride frame).
- Registered: `player` (PAL), `grunt`, `runner`, `gunner` (282); `zombie`, `zrunner` (sprinterPal), `zbrute` (brutePal) (321).
- Drawn by `drawUnit` (3165) at 2x: 32 x 36 at `(x-16, y-22-bob)`; `frame = moving ? floor(walk)%2 : 0`; bob 1 px when `sin(walk*1.9)>.2`; White when `u.hit>0`.

### 3.5 Prizes and icons

`PRIZES` (283-290). `weight` is a percentage; weights sum to 100. `pickPrize(random=Math.random)`: `roll=random()*100`, walk the table in the order below subtracting weights, return the first type where roll < 0 (fallback `'toaster'` is unreachable).

| id | Name | Value | Weight (= % of prize drops) | Flags |
|---|---|---|---|---|
| toaster | Toaster | $1,000 | 22 | |
| tv | Color TV | $2,500 | 12 | |
| dvd | DVD player | $1,250 | 12 | |
| phone | Smart phone | $1,800 | 8 | |
| dishwasher | Dishwasher | $2,200 | 7 | |
| fridge | Fridge | $3,000 | 6 | |
| hotTub | Hot tub | $7,500 | 3 | |
| mower | Lawn mower | $2,000 | 7 | |
| couch | Couch | $2,800 | 9 | |
| knives | Steak knives | $750 | 13 | |
| car | Car | $20,000 | 1 | `rare` |
| gift | Mystery prize | $5,000 | 0 | never rolled; placed by the Vault prize rush (5 per rush, 1108-1133), the House jackpot (every 3rd of its 15 pickups = 5, ttl 9999, 3153) and `lounge` bonus rooms (all `gift`, 2640) |

Expected value of one `pickPrize()` = $2,062.50 (before the PRIZES gift bonus).

- Where prizes come from: ordinary enemy death (1281-1287): one `Math.random()` roll `c`: `c<.035` random gun from `GUN_DROPS=['spread','rapid','rocket','laser','minigun','flame']`; `<.056` shield; `<.071` wipe (`nuke`); `<.105` `pickPrize()`; `<.15` gold; `<.31` cash. Plus an independent 1.5% gold-star invulnerability roll (`pickup.invulnerabilityDrop`). Vehicle kills drop 45% `rocket` (tank) or `minigun` (jeep/helicopter), else gold. The Vault replaces its `tv` slots with `pickPrize(seeded LCG)` (1130).
- Collecting (`collect`, 1221): prize → `value=prizePayout(prize.value)`, float `NAME  $X,XXX` (two spaces), `addScore`, sound `cash`, adds to `state.bonusValue` in bonus phases; `car` (rare) → float colour pink and host line `bigPrizes` (forced); others → host line from pool `prizes` else voice `prize`. Also `cash` = 500, `gold` = 1500, `geom` = 65, all through `prizePayout`. Records count each prize type (`p.record.prizes`) and the records page (4384) shows every PRIZES entry with its icon, "RARE · 1% OF PRIZE DROPS" on the car.
- `ICONS` (292-299): `cash` 14x8, `gold` 14x8, `tv` 14x12, `gift` 14x12, `toaster` 15x9, `heart` 13x11, each with its own palette. `prizePixels` (302-312) use `prizePalette` (301) and are 16 wide. Then (314-317) every PRIZES id is re-drawn centred into a 16 x 16 canvas (`floor((16-w)/2)` offset). Arena draw is 2x (32 x 32) centred on the item (`drawPickup`, 3410); prizes and gold get a twinkle cross when `sin(clock*4+bob)>.7`. Items blink (hidden on alternate 1/9 s) in their last 3 s.

### 3.6 Standard arena floor (`makeFloor`, 322-336)

`room` holds the current look id (initial `'pit'`). `floorCanvas` is a 960 x 560 offscreen canvas.

`makeFloor(which)`:
1. Toggle body class `<id>-room` for each of `X_IDS=['powder','haunted','paint','drift','train']`; `adaptivePrepare(which)`.
2. If `which` is an X room, `halo`, `robotron` or `tilt`: `resetGeometry(false)`, `room=which`, stop (those rooms draw their own world).
3. If `gauntlet`: turn geometry off if on, `room=which`, `gPaintFloor()`, stop.
4. Otherwise: if `(which==='geometry')!==geo.active` call `resetGeometry(which==='geometry')`; `room=which`; paint the standard floor (also for `geometry`, whose renderer ignores it).

Callers pass the room theme: `pit` (run reset 1031, circuit init 2540), `vault` (1106), `boss` (1135), `cfg.theme` on room entry (2608) and every wave start (1080), `room` when a co-op guest applies a snapshot (4122). Themes seen: `pit, motor, rotor, cross, furnace, last, fan, cold, zombie, vault, boss, geometry, gauntlet, tilt, robotron, halo, powder, haunted, paint, drift, train`. Only `vault`, `boss` and `zombie` change the look; every other plain theme gets the pit look (then `paintRoomFloor`, 2733, overlays per-theme paint).

Painting (deterministic; LCG `seed=58291; seed=(seed*1664525+1013904223)>>>0; r=seed/2^32`):

| Step | Geometry | Colours (vault / boss / zombie / other) |
|---|---|---|
| Backdrop | `rect(0,0,W,H)`; `rect(28,22,904,516)`; edge `rect(52,58,856,439)`; base `rect(56,62,848,431)` | `#0a131e`; `#182832`; edge `#6f6542/#584254/#69714a/#37585d`; base `#343a32/#28303d/#303f35/#2c3e43` |
| Tiles | `y=63..<493 step 32`, `x=57..<904 step 32` (14 x 27); `tone=r()`: `<.25` light, `>.8` dark, else base; `fillRect(x,y,31,31)`; top edge line `(x,y)-(x+31,y)`; left edge `(x,y)-(x,y+31)` `#202f36`; then `r()<.09` crack: lines `(x+12,y+6)-(x+8,y+13)-(x+12,y+18)` `#182c32` | light `#394032/#2b3340/#304248/#304248`; dark `#30382e/#252c38/#283b40/#283b40`; top line `#454a39/#343a46/#3a4b4f/#3a4b4f` |
| Scratches | 190 x: `x=60+r()*840`, `y=64+r()*426`, `rect(x,y,r()*5+1,1)` | `#72807822` |
| Service lanes | lineWidth 2 `strokeRect(83,88,794,377)`; dashed `[12,10]` `strokeRect(104,107,752,339)` | `#7b704533/#82677633/#85b6ae24/#85b6ae24` |
| Emblem (alpha .12) | circles at (480,277): r107 width 6, r98 width 2; top word at (480,245) scale 5 for `pit`/`zombie`, scale 8 for every other theme; bottom word at (480,310) scale 2; centre, no shadow, `#deedcf` | ring `#f5cf6b/#f9a2b9/#b5d6c4/#b5d6c4`; words `$$ + TAKE IT ALL` / `08 + THE HOUSE` / `DEAD + AIR` / `BMBP + TELEVISION` |
| Corner vents | x in {59,853}, y in {69,448}: `rect(x,y,48,26)`, 7 slats `rect(x+3+n*6,y+3,3,20)` | `#192e34`, `#0d2029` |
| North/south walls | y in {24,498}: `rect(32,y,896,37)#101d29`, `rect(34,y+2,892,5)#5d737a`, `rect(34,y+7,892,20)#2b414d`, `rect(34,y+28,892,7)#192732`, line `(36,y+36)-(924,y+36)#6c8983`; rivets `x=48..<926 step 32`: `rect(x,y+10,2,2)#93a49b`, `rect(x,y+22,2,2)#0b151f` | |
| East/west walls | x in {24,907}: `rect(x,52,29,455)#162630`, `rect(x+2,54,5,451)#4d646c`, `rect(x+8,54,17,451)#293e49`; lamps `y=72..<489 step 31`: `rect(x+10,y,10,13)#172a35`, `rect(x+11,y+2,8,2)#405864`, `rect(x+3,y,2,2)#a9b6a2` | |
| Stripe paint | horizontal y in {62,491}, `x=66..<899 step 28`, skip `420<x<532`: `rect(x,y,16,2)`; vertical x in {54,904}, `y=78..<477 step 26`, skip `222<y<333`: `rect(x,y,2,13)` | horizontal `#ac914b/#b95d78/#64b8a9/#64b8a9`; vertical boss `#ba627c`, all others `#64b8a9` (vault too) |
| Signs | `sign(x,y,w,label,col)`: `rect(x,y,w,25)#101a24`, `rect(x,y,w,2)#587077`, `rect(x+4,y+4,w-8,17)#111c26`, `pxText(label,x+w/2,y+9,1,col,center,shadow)` at (101,28,216) cyan, (643,28,216) gold, (103,501,212) gold, (645,501,212) pink | text in section 5 |
| Corner pillars | x in {25,900}, y in {24,495}: `rect(x,y,34,40)#13222c`, `rect(x+3,y+3,28,32)#4a5d65`, `rect(x+6,y+6,22,26)#142532`, 6 bars `rect(x+8,y+8+v*4,18,2)#35434c`, `rect(x+4,y+4,2,2)#c0c4a5` | |

### 3.7 Weapons

`WEAPONS` (342). `rate` = seconds between trigger pulls. `damage` = per bullet, pellet, ray hit or flame tick.
The DPS column is nominal. Real cadence is rounded up to whole 1/60 s steps (see "Verifier additions", V1), so
for example the minigun fires every 3 steps (20/s, 22.4 DPS), not every .042 s.

| id | HUD name | Colour | rate s | damage | Shot | Base single-target DPS |
|---|---|---|---|---|---|---|
| minigun | MINIGUN | `#f5eca0` | .042 | 1.12 | hitscan ray | 26.7 |
| flame | FLAME THROWER | `#ff9956` | .075 | .62 (House: `bossDamage` .95) | cone, sets burn `burnDamage` 2.4 HP/s | 8.3 + 2.4 burn (House 12.7) |
| blaster | BLASTER | `C.cyan #6ef1d2` | .105 | 1 | 1 bullet | 9.5 |
| spread | SPREAD SHOT | `C.gold #ffd766` | .18 | 1 | 5 pellets | 27.8 if all hit |
| rocket | ROCKETS | `#ff9d62` | .24 | 5.5 | 1 rocket, splash | 22.9 + area |
| laser | LASER | `#90e7fa` | .073 | 1.6 | 1 piercing bolt | 21.9 per enemy in line |
| rapid | RAPID FIRE | `C.pink #ff678d` | .052 | 1 | 1 bullet | 19.2 |

Blaster is the unlimited default. Specials drop from `GUN_DROPS` (all six), from vehicles, and as room supply guns.
Vehicle guns use the same table: jeep `rapid`, helicopter (HUEY) `minigun`, tank `rocket` (932-936).

**Firing order** (`updatePlayer` 2862-2864 → `firePlayer` 1334):
1. `v=inputVector()`; `p.aim=v.angle`; while rolling `v.firing=false`.
2. Move (`stepPlayerMovement`), then if `v.firing` and phase in `combat, boss, intro, bossIntro`: `firePlayer(v.angle)`.
3. `firePlayer`: blocked while rolling or input-blocked (not in demo). Paint room → ink weapons. If perk E is effective, not Halo, not in a vehicle and slots exist: for each slot with `fireT<=0`: `p.weapon=slot.type; p.fireT=0; fireSinglePlayer; slot.fireT=p.fireT`; then `syncTripleLoadout`. Else `fireSinglePlayer`.
4. `fireSinglePlayer(a)`: return if `p.fireT>0` or dead. Halo → `hFire` (any gun). Robotron: no shot at all (any gun, vehicles too) unless `rState().stage==='wave'` and `rState().ready<=0`; then the on-foot blaster → `rFire`. Gauntlet on-foot blaster → `gFire`. Then (X rooms also call `xWeaponFire(type,a)` before the per-type code):
   - `type = vehicle ? VEHICLE_STATS[type].gun : p.weapon`; `level=specialistLevel(p,type)`.
   - `power=(1+bonusValue('damage'))*dv('player.damage',1)*dv('weapon.<type>.damage',1)`.
   - `damage=dv('weapon.<type>.baseDamage',WEAPONS[type].damage)*weaponLevelDamageScale(type,level)*power` where the level scale is `1+.25*(level-1)` for rocket only.
   - `p.fireT=dv('weapon.<type>.interval',rate)/(1+bonusValue('rate'))/specializationScale(type)/dv('player.fireRate',1)`; `p.aim=a`.
   - Muzzle = player centre (`playerMuzzle`). Direction `(cos a, sin a)`.
5. Per type:
   - **Minigun** (hitscan): repeat `level` times (pierce count): `nearest=rayWallDistance` (capped by `weapon.minigun.range` when >0); test each enemy not dead/claimable/spawning (`spawn>.34`) and not already pierced with `rayCircle(r=e.r+2)`; Geometry snake tail segments (index>=3, r5) block; House body (`boss.r`, only in phase `boss`); Gauntlet food (r10); Robotron enemy shots (r+2, cleared); Tilt balls (r+2, pushed by `dv('tilt.shotImpulse',140)*.55` along ray, owner set, charge +.08 max 3). Hit → damage (House via `damageBoss`), `state.hits++`, spark `#fff2b0` x4; miss → spark `#e6cc80` x2 at ray end. Flash line from `origin+dir*min(19,nearest)` to end, life .055, colour `#f6e3a0`, max 12 lines. Stop piercing if no target or target is not an enemy. `state.shots++` once per trigger.
   - **Flame**: `reach=dv('weapon.flame.range',172)*(1+.25(level-1))*(1+spec)`; `half=dv('weapon.flame.angle',.34)*(1+.15(level-1))`. Enemy is hit if `d<reach+e.r` and `|angle off aim| < half+asin(min(1,e.r/max(d,1)))` (Gauntlet/X rooms also need line of sight): set `e.burnT=dv('weapon.flame.burn',1.65)*(1+.25(level-1))`; `burn=dv('weapon.flame.burnDamage',2.4)*power*dv('weapon.flame.burnPower',1)`; if `burn>=e.burnDmg` the shooter becomes `burnOwner`; `e.burnDmg=max(e.burnDmg,burn)`; direct `damageEnemy(e,damage,false,'fire')`; `hits++`. House (phase boss, same cone test with `boss.r`): `damageBoss(dv('weapon.flame.bossDamage',.95)*power)`, no burn, no level scale. Also breaks Gauntlet food, clears Robotron shots (`half+.1`), pushes Tilt balls (+70 along aim, charge +.18). Spawns 7 flame particles: `off=rnd(-half,half)`, speed `rnd(300,410)*reach/172`, life `rnd(.28,.43)`, size `rnd(5,10)`, start at muzzle+dir*22; cap 160. `shots++` once.
   - **Burn tick** (2905-2909): while `burnT>0`: `burnT-=dt`, `burnTick-=dt`; at `burnTick<=0`: `burnTick=.2`, `damageEnemy(e, burnDmg*.2, false, 'fire', burnOwner)`; ember spark `#ffad55` with probability `dt*12`. Enemies spawn with `burnTick=0`, so the first ignition ticks on the same step; later ticks come every 13 steps (.2 minus twelve 1/60 subtractions stays just above 0 in floating point), so a full 1.65 s burn deals 8 ticks = `1.6*burnDmg` (3.84 at 2.4, not 3.96) and sustained burn is about 2.22 HP/s, not 2.4. `burnTick` is not reset when a burn ends, so a re-ignition can wait up to 13 steps for its first tick.
   - **Bullets** (blaster, spread, rapid, rocket, laser): `shot(angle, side)` pushes `{owner:pid, x:muzzle+dir*19 + perp*side, px,py:muzzle, vx,vy:dir*speed, angle, type, t:life, r, damage, blastScale, weaponLevel(if>1), dead:false, hitIds:Set}` with `speed=dv('weapon.<type>.speed', rocket 410 / laser 880 / else 680)`, `life=dv('weapon.<type>.life',1.7)`, `r` = rocket 5, laser `3*(1+spec)`, else 3; `blastScale=sqrt(1+spec)` for rockets. `shots++` per bullet.
     - Spread: `n=dv('weapon.spread.pellets',5)+2*(level-1)+extraSpreadPellets()`, `half=dv('weapon.spread.angle',.26)`; pellet i angle `a+(i/(n-1)*2-1)*half` (single pellet = `a`).
     - Rapid: `level` bullets, each angle `a+rnd(-.025,.025)`; side = level 1: `state.shots%2 ? 4 : -4` (alternating barrels); level>1: `(i-(level-1)/2)*8`.
     - Laser: `level` parallel bolts, side `(i-(level-1)/2)*10`.
     - Blaster, rocket: one bullet.
6. After: vehicle `aim=a`, `flash=.06`. Sound (not in demo): `minigun`/`flame`/`rocket`/`laser`/else `shot`. Muzzle spark at muzzle+dir*26, weapon colour, count flame 1 else 2, speed 60.

**Bullet flight and hits** (`updateBullets` 2961-2962, per step): move by velocity; `t-=dt`; rockets drop a smoke particle 60% of steps (`#84978a`, size 4, .3 s). Expire when `t<=0` or more than 5 outside `BOUNDS`: rockets then `splash` at the position clamped to x 65..895, y 75..482 with radius `rocketBlast*48/61` and `damage*.8`; others spark gold. Contact: first enemy with `hypot<e.r+b.r` (grid neighbours; the laser scans all enemies), skipping dead, claimable, spawning and already-hit ids; House contact `boss.r+b.r` in phase boss, once per bullet. On contact `hits++`; rocket → dies and `splash(x,y,rocketBlast(b),damage)`; else damage the enemy (and House), record the id; bullet dies unless it is a laser and `dv('weapon.laser.pierce',true)`.
`rocketBlast(b)=dv('weapon.rocket.blast',61)*(1+.3*(level-1))*blastScale`. `splash(x,y,r,dmg)`: explosion effect radius r; damages every enemy with `hypot<r+e.r` (Gauntlet needs line of sight) and the House if `hypot<r+boss.r`; clears Robotron shots and knocks Tilt balls (+240 outward, charge +1).

**Weapon duration** (`weaponDurationValue`, 393):
`(dv('weapon.<type>.seconds',7)*dv('weapon.durationScale',1) + bonusValue('ammo')) * (Triple Threat ? .5 : 1) * (minigun ? 1+bonusValue('specialization') : 1)`.
`weaponTime(type,q)` → `devWeaponTime` → the same value. `BASE_WEAPON_SECONDS=7`; `WEAPON_TIME_BOOST=.125` (only the dev per-stack value, 0.875 s).

**Weapon pickup** (`pickupSpecialWeapon(type)`, 427; called from `collect` for any `WEAPONS` id; `collect` then sets float text to the returned label in the weapon colour, sound `power`, voice `powerup`, `captionT=4`):
1. `max=weaponTime(type)`; `name` = `WEAPONS[type].name` (Paint: ink name).
2. Perk E: find a slot of the same type → refresh `t=max=max` (fireT kept); else if 3 slots, drop the oldest (`shift`), push `{type,t:max,max,fireT:0}`; `syncTripleLoadout`; caption `NAME / n of 3 specials. Each lasts X.X seconds.`; return `NAME REFRESHED|ADDED`.
3. Perk B and the equipped gun is a special and the reserve is empty: store it (`storedWeapon=type`, `storedWeaponT=storedWeaponMax=max`); caption `NAME stored. Press Space to throw your equipped special and swap.`; return `NAME STORED`. (Reserve full, or blaster equipped → falls through and replaces the equipped gun.)
4. `level` = perk F and same type equipped with time left ? `min(3, level+1)` : 1.
5. Equip: `weapon=type, weaponLevel=level, weaponMax=max, weaponT=(blaster?0:max), fireT=0`. Picking up the gun you hold resets its timer to full, it never adds (E: the matching slot is refreshed instead; B with an empty reserve: step 3 stores a second copy of the held gun as the reserve and the equipped timer is not refreshed).
6. Label `NAME` (+ `' / LV n'` with F). Caption: D → `LABEL / No time limit.`; F → `LABEL / X.X seconds. Maximum upgrade.` (level 3) or `... Collect it again to upgrade.`; else `LABEL / X.X seconds.`

**Timers** (`tickSpecialWeapons(dt)`, 441; called every step from `updatePlayer` before the dead check):
- `active = no vehicle && phase in {combat, boss, demo}`; `infinite = perk D || dv('player.infiniteWeapon')`. So timers freeze in intros, intermissions, exits, bonus rooms, vehicles and pause, and a special carries over into the next room with its remaining time.
- Perk E: every slot's `fireT` counts down always; `t` counts down when active and not infinite; remove slots at 0; `syncTripleLoadout`; if the last slot just expired: `p.fireT=0`, float `BLASTER` (Paint `SPLATTERSHOT`) cyan size 1. Return.
- Otherwise skip if `weaponT<=0`, inactive or infinite; `weaponT-=dt`; at 0:
  - Perk B with a reserve: `resetWeaponInventory(reserve)`, then `weaponT=reserve time`, `weaponMax=reserve max`; float reserve name in its colour size 1.2; caption `NAME moved from inventory.` 2.5 s.
  - Else `resetWeaponInventory()` (blaster); float `BLASTER` (Paint `SPLATTERSHOT`; Gauntlet the hero's weapon name in hero colour) size 1.

**Inventory reset** (`resetWeaponInventory(type='blaster',q)`, 422): `weapon=type, weaponLevel=1, weaponMax=weaponTime(type,q), weaponT=(blaster?0:max), fireT=0, storedWeapon=null, storedWeaponT=0, storedWeaponMax=0, weaponSlots=[], hOriginal=null`; with perk E and a special, push it as the only slot. Called on: death (blaster), House start (`spread`, all players), continue (`spread`), co-op revive at room entry (blaster), Paint entry (blaster, inventory saved), themed-room entry (blaster, inventory saved), Dev equip.

`syncTripleLoadout(q)` (418): `weapon=slot0.type||'blaster'`, `weaponT=slot0.t||0`, `weaponMax=slot0.max||7`; if slots and no vehicle `fireT=min(slot.fireT)`.

**Gift top-up** (`extendWeaponGift(q, inventory=q, suspended, delta, bonus)`, 456): called when a GUN TIME (`ammo`) or SPECIALIST (`specialization`) gift is taken. First recurses into `q.themeOriginal`, `q.inkOriginal`, `q.hOriginal` (suspended inventories, which use the selected perk rather than the effective one). `extra(type) = duration now - duration with the bonus reduced by delta`. Triple slots: each `t+=extra`, `max=new max`, mirror slot 0; else if `weaponT>0`: `weaponT+=extra`, `weaponMax=new max`; reserve: `storedWeaponT+=extra`. Halo guns (ammo gift only): magazine grows and `ammo+=capacity-previousCapacity` (capped).

### 3.8 Starting perks

Chosen once per run on the perk screen (`beginPerkSelection` 1036): `resetRun(false)`, mode `perk`, 10 s wall-clock deadline, `setInterval` every 100 ms updates `AUTO SELECT A IN X.Xs`; at 0 picks A. Buttons `#perkA..#perkH` call `finishPerkSelection(code)` (1034): `cleanStartingPerk` (unknown → `'A'`), `state.perk=code`, pull state zeroed, `state.nukes = code==='A' ? 1 : 0`, mode play, touch hint for 6 s, banner `PERK X LOCKED` with the hint as caption, voice `intro`, 3.2 s; then the entrance (or Wars of Geometry practice). Co-op: each player picks from `#coopPerk`; `q.perk=cleanStartingPerk(...)`, `q.nukes = A ? dv('ability.wipeCapacity',1) : 0` (3962).

`selectedPerk(q)` = `state.perk` for the local/current player, else `q.perk`. `currentPerk(q)` = `startingPerksEnabled() ? selectedPerk(q) : null`. `startingPerksEnabled(id=circuit.current)` is false in `THEMED_ROOMS = geometry, gauntlet, tilt, robotron, halo, powder, haunted, paint, drift, train` and in any secret room whose parent is themed.

Space (keyboard, not repeat, play mode), gamepad LB/RB/LT (buttons 4, 5, 6; Halo only 6; edge-triggered), touch `#touchPulse` all call `usePerkAction()` (1150): co-op player with no lives → `coopClaimLife`; else require `canUsePerkAction()`; co-op guest sends action `perk`; then H roll, (Halo+B throw-swap, unreachable), A wipe, B throw, C pull.

`canUsePerkAction()` (1144): perks enabled, play mode, lives > 0, alive, input not blocked (room briefing, entrance, arcade lock), and:
- H: no vehicle, not mid X-room leap, `rollCD<=0 && rollT<=0`, phase in `combat, boss, bossIntro, bonus, bonusEnd, secretBonus, exit, intermission, secretExit, victoryExit`.
- A: phase not `transition`, `nukes>0`, `nukeCD<=0`.
- B: no vehicle and a reserve exists.
- C: `pullCD<=0`, phase not `transition`.
- D, E, F, G: always false (passive).

| Perk | Name | Exact behaviour |
|---|---|---|
| A | Wipe Pocket | Starts with 1 stored wipe; capacity `wipeCapacity()=dv('ability.wipeCapacity',1)` (0 for other perks or when perks are off). Space: `useNuke(false)` (not while rolling; needs `nukeCD<=0`), `nukes--`, `detonateWipe()`. A wipe pickup (`useNuke(true)`): if capacity > 0 and `nukes<capacity`: `nukes++`, sound `power`, float `WIPE STORED` cyan 1.4, caption `Wipe stored. Press Space to use it.` 3 s; otherwise it detonates at once (always for non-A players). Stored wipes survive rooms and death; the House start keeps `min(nukes,capacity)`; a continue keeps them. |
| (wipe) | `detonateWipe` | Needs play mode, lives, alive, not `transition`. Halo grenades cleared; room record `wipes++` (in combat/boss/bossIntro) and stat `wipes`; `nukeCD=dv('ability.wipeCooldown',.8)`; all enemy bullets and hazards removed; shock ring radius 1000, .8 s, cyan; every enemy: `spawn=0` and `damageEnemy(e, dmg, noDrop=true, 'nuke')` (wipe kills drop nothing, not even the 1.5% star) with dmg = Gauntlet warden 95, co-op `max(30,e.hp+1)` (kills), solo `dv('ability.wipeDamage',30)`; dead removed; House (phase boss) takes `dv('ability.wipeBossDamage',95)`; `p.invuln=max(invuln, dv('ability.wipeProtection',1.1))`; flash .2, shake 10; sound `nuke`, voice `nuke` (forced); caption `Bingo! Screen cleared.` 3 s; float `SCREEN WIPE!` cyan size 2. |
| B | Two-Gun Act | Reserve slot: see pickup step 3 and expiry. Space `throwEquippedWeapon()` (needs reserve, no vehicle, alive, play): throws the equipped gun as a `tossed` bullet from the muzzle along `p.aim` (default straight up): speed `dv('ability.throwSpeed',520)`, life `dv('ability.throwLife',.95)`, r 10, damage `dv('ability.throwDamage',9)*(1+damage bonus)`, `weaponKind`=thrown gun; it hits the first enemy (and/or the House in phase `boss`) and disappears; at expiry or out of bounds it sparks gold. No phase check: a throw works in intermission/exit too. Then equip the reserve with its remaining time and max, clear the reserve, `fireT=.12`, sound `power`, float `THROW + SWAP` in the new colour 1.2. The reserve's timer does not run while stored. Death, House start and continue clear the reserve. |
| C | Pull | Space `activateLongPull()`: `pullT=dv('ability.pullFlash',.16)` (flash only), `pullCD=dv('ability.pullCooldown',10)`, `pullReadyT=0`; every live pickup (not collected, `t>0`) with `dist<=dv('ability.pullRange',71.25)`: cyan spark x4, moved onto the player, `collect()`d instantly (weapons, shields, wipes, hearts, prizes). Sound `power`; float `PULL! ×N` or `PULL!` cyan 1.05; caption `N item(s) pulled in.` / `Nothing in pull range.` 1.8 s. When the cooldown reaches 0: `pullReadyT=2.2`, float `PULL READY` cyan 1.15, and for the local player caption `Pull is ready.` 2.5 s + sound `power`. Sponsor gifts are not pickups and are not pulled. |
| D | Forever Armed | Weapon timers never count down (`infinite`); HUD shows `∞` and a full meter; pickups replace the equipped gun. |
| E | Triple Threat | Up to 3 distinct specials in `weaponSlots`, each lasting half (`linked` x .5); duplicates refresh; a 4th drops the oldest (insertion order). All ready slots fire on each trigger with their own cadence; HUD label lists `MINIGUN 4s + FLAME 2s ...` (short names MINIGUN, FLAME, SPREAD, ROCKETS, LASER, RAPID). The HUD meter, drawn gun and colour follow slot 0. |
| F | Specialist | Collecting the equipped special again while it has time: level +1 (max 3) and timer refreshed. Level applies only on foot and never to the blaster (`specialistLevel`). Level effects: minigun ray pierces `level` enemies; flame reach x(1+.25(L-1)), cone x(1+.15(L-1)), burn time x(1+.25(L-1)); spread +2 pellets per level (5/7/9); rapid `L` bullets per trigger; laser `L` parallel bolts; rocket damage x(1+.25(L-1)) and blast x(1+.3(L-1)). Any other gun, death, reset → level 1. |
| G | Double Deal | Each sponsor gift taken while G is effective grants 2x its tier value (`grantGiftStat`). Gift cards and the boost panel (`· NEXT GIFT ×2`) show the doubled value. Gifts taken in themed rooms are not doubled, and earned values never change later. |
| H | Tactical Roll | `activateTacticalRoll()`: direction = movement input angle if its length > .1, else `p.aim`; `rollT=.38`, `rollCD=3`, X-room momentum zeroed, sound `click`. While `rollT>0`: movement is replaced by 560 units/s along the roll direction (nominal 212.8 units; in steps: `updatePerkTimers` decrements `rollT` before movement, so a roll started by Space/touch between frames moves 22 steps = 205.3 units, and one started by gamepad LB/RB/LT, which fires inside `inputVector` during `updatePlayer`, moves 23 steps = 214.7 units; clamped by room walls), firing and wipes are blocked, and `hitPlayer` returns immediately (total damage immunity; the hit is not counted for challenges). When `rollCD` reaches 0 (perk H effective, alive): float `ROLL READY` gold 1, a11y text `Tactical roll ready.` |

`updatePerkTimers(dt)` (3077, only when perks are enabled, so all perk cooldowns freeze in themed rooms): `rollCD`, `rollT`, `nukeCD`, `pullCD`, `pullT`, `pullReadyT` count down to 0, with the "ready" events above.

**Themed-room switch** (`themePerkTransition(from,id)`, 402; called from `enterCircuitRoom` right after `circuit.current=id`): for every player:
- entering a perk-off room from a perk-on room: snapshot `weapon, weaponT, weaponMax, weaponLevel, weaponSlots (deep copy), storedWeapon, storedWeaponT, storedWeaponMax, fireT` into `q.themeOriginal` (once); then `resetWeaponInventory('blaster')`, `rollT=0`, `pullT=0`, `pullReadyT=0` (and the state copies for the local player). Perk-off to perk-off also resets to blaster (the themed room's weapons do not travel into its secret room).
- returning to a perk-on room: restore `themeOriginal` if present, else blaster; clear it. Death clears `themeOriginal` (1331), so dying in a themed room forfeits the saved inventory.
Sponsor stats stay active everywhere.

### 3.9 Sponsor gifts and boosts

`BOOSTS` (940-948). A gift is `{type, tier}`; value = `tiers[tier-1]` (x2 with Double Deal).

| id | Card name | Icon | Stat label | Tier 1 | T2 | T3 | T4 | T5 | Effect |
|---|---|---|---|---|---|---|---|---|---|
| damage | DAMAGE | `+` | Damage | .10 | .15 | .25 | .40 | .60 | all player weapon, throw, room-gun damage x(1+v) |
| rate | FIRE RATE | `>` | Fire rate | .10 | .15 | .25 | .40 | .60 | fire interval / (1+v) |
| ammo | GUN TIME | `T` | Weapon duration | 1 | 1.5 | 2.5 | 4 | 6 | + seconds per special pickup (then halved by E) |
| speed | MOVE SPEED | `>>` | Movement speed | .10 | .15 | .25 | .40 | .60 | walk speed x(1+v) |
| prize | PRIZES | `$` | Prize value | .20 | .30 | .50 | .80 | 1.20 | prize, cash, gold, geom payouts x(1+v) (rounded) |
| specialization | SPECIALIST | `W` | Weapon specialization | .10 | .15 | .25 | .40 | .60 | minigun rate and duration x(1+v); flame reach x(1+v); laser bolt radius x(1+v); rocket blast x sqrt(1+v); spread +2 pellets per whole point plus 2 more with probability = fraction; blaster and rapid unaffected |
| luck | LUCK | `?` | Luck | 5 | 10 | 15 | 25 | 40 | better tiers on later gifts; capped at 100 |
| magnet | PULL RANGE | `O` | Item pull range | .20 | .30 | .50 | .75 | 1 | item magnet radius x(1+v) |

Tier colours (`BONUS_TIERS`): 1 `#ffffff`, 2 `#66e58a`, 3 `#69a9ff`, 4 `#ffad55`, 5 `#ff6666`.
Tier odds by luck (`bonusTierOdds`, cumulative against `Math.random()*100`):

| Luck | T1 | T2 | T3 | T4 | T5 |
|---|---|---|---|---|---|
| 0 | 65 | 20 | 10 | 4 | 1 |
| 1-10 | 55 | 30 | 10 | 4 | 1 |
| 11-25 | 40 | 40 | 15 | 4 | 1 |
| 26-45 | 25 | 50 | 20 | 4 | 1 |
| 46-70 | 20 | 45 | 25 | 8 | 2 |
| 71-98 | 15 | 40 | 30 | 12 | 3 |
| 99+ | 5 | 20 | 50 | 20 | 5 |

- `bonusValue(id,q)` = `max(0,q.bonuses[id])` + dev stacks x per-stack value (`damage .2, rate .06, speed .05, ammo .875, magnet .3182, others tier 1`) x (`state.boosts[id]` + `q.giftBonus[id]`); luck capped at 100. In normal play `state.boosts` and `giftBonus` are 0, so only collected gifts count.
- `grantGiftStat(id,tier,q)`: `amount=tier value x (G?2:1)`; luck `min(100, before+amount)`; others rounded to 4 decimals; `bonusCount++`; returns the actual increase.
- Offer (`offerSponsorGifts`, 2819; called by `clearWave` when a combat room is cleared (1096) and after the House jackpot (3159)): per player, 3 distinct random `BOOSTS` ids; tier from `rollBonusTier(that player's luck)`; `owner=pid`, `index 0..2`, `sponsor=SPONSORS[round%4]` (`THE FAN CLUB, TITAN MOTORS, OCTANE TV, MIDNIGHT CLUB`). `layoutSponsorGifts` (7303) places them at x 329/480/631, y 280 (Gauntlet 360, Halo 365), `lock=.75` s. Arcade wrapper sets `giftChoiceLeft=10`.
- Take: in `updateExpansion` a gift whose lock has ended is taken by its owner within 25 units (alive). `chooseSponsorGift` (2830): only in `intermission`, not yet chosen, owner only; `grantGiftStat`; `state.prizes++`; stat `gifts`; ammo/specialization gifts call `extendWeaponGift`; remove the owner's other gifts; spark x28 in tier colour; local banner `TIER n / +X NAME` with caption `Your bonus lasts for this run.` 2.6 s (co-op others get a notice `NAME / TIER n / ...`); voice `powerup`, sound `power`, crowd. When no gifts remain: `giftChosen`, room record `gift=true`, phase `exit` (or `secretExit`), `circuit.doorLock=.6`.
- Timeout: after 10 s of intermission each player who has not chosen gets their first gift (index 0), dead or disconnected included (7141-7148).
- Bonuses last the whole run (through lives and continues) and reset with a new run.
- Other uses: `pickupRange(q)=(jackpot 210 | bonus/secretBonus 69 | else 55)*(1+magnet)*dv('player.magnet',1)`; items inside it move toward the player at 285 units/s (jackpot 420) and are collected within 22 (28 in a vehicle) (`updateItems`, 3067). `prizePayout(v)=round(v*(1+prize))`. Walk speed `(bonus rooms 280 | dv('player.speed',205))*(1+speed)*(Gauntlet hero speed)`.

### 3.10 Aiming and input

- `playerMuzzle()` = player centre; `aimFromPlayer(x,y)=atan2(y-p.y, x-p.x)`.
- `inputVector()` (8896) each step, in this priority:
  1. Keys: move W/A/S/D; aim/fire Arrow keys or I/J/K/L (8 directions): `firing` if any aim key; `angle=atan2(ay,ax)-view.rotation` (screen-relative when the portrait camera turns), else keep `p.aim`.
  2. Touch move stick replaces key movement (`dx,dy` strength ramps from 4 px to 70% of the stick radius; radius `clamp(min(view.w,view.h)*.13,38,56)`; the base follows long drags).
  3. Touch aim stick: angle from the stick, `firing=true`; with `touchAuto`, `selectTouchTarget(angle)` picks the lowest `d+|angle diff|*800` among enemies and the living House within 760 units and 0.23 rad (skips dead, claimable, spawning, cloaked/blocked Halo foes, Robotron Hulks, invisible Gauntlet foes and Death while potions are held); aim moves 100% toward it for the minigun, 65% otherwise. With `touchAuto` and only the move stick: aim at `selectTouchTarget()` (any angle) and fire if one exists.
  4. Mouse (only if nothing above is firing): aim at the mouse world point, `firing=mouse.down` (left button).
  5. First connected gamepad: left stick (deadzone .2) replaces movement; right stick (deadzone .26) sets angle and fires; else RT (button 7) fires at the current angle; perk buttons 4/5/6 edge-triggered.
  6. Movement longer than 1 is normalised, then rotated into world space (`worldVector`).
- Demo (title screen): the player follows `x=480+sin(t*.65)*250, y=287+sin(t*.97)*118`, fires at the nearest enemy, `invuln=999`.

### 3.11 The House: phase data

- `HOUSE_PHASES` (365): phase 1 `ARMORED / HOUSE SECURITY / DODGE THE TWIN CANNONS / #f4cf61`; phase 2 `BREACHED / ARMOR BREACH / MOVE BETWEEN THE SPIRAL SHOTS / AVOID THE MARKS / #f29c79`; phase 3 `MELTDOWN / CORE MELTDOWN / DODGE THE RAM / USE THE GAPS IN THE PULSE / #ff7188`. `title` and `hint` feed the phase 2/3 banners; `color` is used by `drawBoss` (3404-3407) during a phase break: ring radius `84+sin(b.t*20)*3`, alpha .55, width 2, plus `PHASE n` (scale 1) at `y+68`, both in the phase colour; only `name` is unused. Phase 1's banner is hard-coded at 3144: `PHASE 1 / HOUSE SECURITY`, caption `Dodge the twin cannons. Take the weapon drops. Break through all three phases.`, 2 s, sub-line `SECRET: 90s / NO HITS OR WIPES / ALL PLAYERS 3+ LIVES` (after `bossIntro` lasts 3.8 s).
- Health: base 850 x `coopHealthScale()` (co-op: connected players, min 1; solo: `dv('test.healthScale',1)`); House at (480,71), `r 56` (`startBoss`, 1135). Boundaries at 2/3 and 1/3 of max. `damageBoss` ignores hits outside phase `boss`, during a phase break, or non-positive; clamps HP at the boundary (one hit cannot skip a phase); reaching it calls `enterHousePhase(next)`.
- `enterHousePhase` (1290): `transitionT=dv('boss.phaseBreak',1.8)` (House frozen and immune); tells, charge, recovery, aim locks cleared; timers `shotT = 1 (phase 2) / .9 (phase 3)`, `ringT 1.5`, `mortarT 2.8`, `chargeT 3.8`; spiral starts perpendicular to the player; all enemy bullets and hazards removed; every living player `invuln>=phaseBreak+.35`; two explosions; shake 7; banner `PHASE n / TITLE` with caption (phase 2 `Armor is off. Watch the rotating shots and marked strikes.`, voice `phase2`; phase 3 `The core is exposed. Step out of the ram path. Use the gaps in the pulse.`, voice `warranty`), sub-line = hint, duration = phase break; sound `warning`.
- `houseTempo(b) = 2^(clamp(b?.phase||1,1,3)-1)` → 1, 2, 4 (no boss = phase 1). `houseTell(key,s)=dv(key,s)/tempo`. Shot timers run at `ENEMY_FIRE_SCALE*enemy.frequency*boss.frequency*tempo`.
- `damageBoss` also: `floatDamage(b, hp lost)`, `b.hit=.075`, sound `hit`; with `boss.hold` HP stops at `boundary+.01` (no phase change, no defeat). At 0 HP: `phase='bossDeath'`, room record `livesAtDefeat` (co-op: minimum over connected players), all enemies, enemy bullets and hazards cleared, living players `invuln>=30`, banner `THE HOUSE IS DOWN!` / `You broke the bank! The lawyers are on their way.` voice `win` 3.5 s, crowd, shake 12.
- `enterHousePhase` explosions: `(b.x-36,b.y-24)` r38 colour `#f2b071` (phase 2) / `#ff8268` (phase 3), and `(b.x+34,b.y+17)` r29 `#f4cf61`, both quiet (no `boom`). It also resets `phaseT` and `damageFxT`.

The "timer" column is the countdown after the previous attack fired, in seconds of game time. The countdown restarts only when the attack actually fires (after its tell), so the gap between two volleys is timer + tell.

| Attack | Phase | Base timer | Base tell | Timer / tell at tempo | Attack-to-attack |
|---|---|---|---|---|---|
| Twin cannon volley (3 big shots each side, 145 u/s, spread ±.14) | 1 | `boss.volley` 1.55 | `boss.volleyTell` .52 | 2.07 s / .52 s | 2.59 s |
| Twin spiral (2 opposite shots 138 u/s, turn .86 rad/s) | 2 | `boss.spiral` .24 | none | .16 s (10 steps = .167 s) | same |
| Marked strikes (3 marks r36; the tell is the mark's lifetime) | 2 | `boss.mortar` 4.1 | `boss.mortarTell` 1.5 | 2.73 s / .75 s | 2.73 s (marks overlap the countdown) |
| Core pulse (18 slots, gap of 3 aimed at the player plus the opposite gap = 12 shots, 155 u/s; then `recovery>=.7`) | 3 | `boss.pulse` 3.6 | `boss.pulseTell` 1.05 | 1.2 s / .26 s | ~1.46 s (a ram can delay it) |
| Ram (510 u/s for .62 s, travel capped at 316.2 and box x 137..823, y 135..397; rest `boss.ramRest` 1.2) | 3 | `boss.ramGap` 5.8 (game time, not scaled) | `boss.ramTell` 1.15 | 5.8 s / .29 s | 5.8 s between tell starts (pulse has priority) |

(The attacks themselves belong to the House area; listed here because the tempo rule lives in this range.)

## 4. Data tables

- Sprite rows: `BODY` 275; walk frame legs 281; palettes 276-279, 318-320 (verbatim).
- `FONT` glyph rows 266 (+969).
- `ICONS` rows and palettes 293-298; `prizePalette` 301; `prizePixels` 303-311.
- `PRIZES` 284-289 (section 3.5); `WEAPONS` 342 (3.7); `STARTING_PERKS` 348-355 (5); `BOOSTS` 941-948 (3.9); `BONUS_TIERS` 950; `bonusTierOdds` 952; `SPONSORS` 956; `HOUSE_PHASES` 366-368; `THEMED_ROOMS` 375; `GUN_DROPS` 938; `VEHICLE_STATS` 933-935.
- Doors (339): index 0 north `{x:480,y:16,a:0,sx:480,sy:34}`, 1 east `{x:954,y:280,a:π/2,sx:936,sy:280}`, 2 south `{x:480,y:544,a:π,sx:480,sy:526}`, 3 west `{x:6,y:280,a:-π/2,sx:24,sy:280}`; each also `open:0,timer:0,warn:0` (`sx,sy` = where enemies/players appear; `open` eases toward 1 while `timer>0` or the exit is open, rate `min(1,dt*9)`).
- Constants: `PERK_PULL_COOLDOWN=10`, `PERK_PULL_FLASH=.16`, `PERK_PULL_RANGE=71.25`, `TACTICAL_ROLL_SECONDS=.38`, `TACTICAL_ROLL_COOLDOWN=3`, `TACTICAL_ROLL_SPEED=560`, `BASE_WEAPON_SECONDS=7`, `WEAPON_TIME_BOOST=.125`, `ENEMY_FIRE_SCALE=.75`, `HOUSE_PHASE_BREAK=1.8`, `CLEAR_IDLE_SECONDS=8`, `CLEAR_IDLE_REPEAT_SECONDS=12`, `INVULNERABILITY_SECONDS=6`, `VEHICLE_ENTRY_PROTECTION_SECONDS=1.5`, `EXTRA_LIFE_SCORE=250000`.
- Player start (1031): `x 480, y 350, r 10, speed 205, aim -π/2, weapon blaster, weaponT 0, weaponMax 7, weaponLevel 1, weaponSlots [], storedWeapon null, fireT 0, invuln 3.5 (demo 999), invulnerabilityT 0, invulnerabilityMax 6, shield 0, rollCD 0, rollT 0, rollAim 0, giftBonus {}, bonuses {}, bonusCount 0`. Run state: `lives 3, continues 2, nukes 0, nukeCD 0, perk null, pullCD/pullT/pullReadyT 0, extraAt 250000, boosts {damage,rate,speed,ammo,magnet: 0}`.

## 5. Player-facing text

- Perk names/hints (348-355, verbatim): A `Wipe Pocket` / `Start with a stored wipe. Space uses it.`; B `Two-Gun Act` / `Carry a spare weapon. Space throws and swaps.`; C `Pull` / `Space collects nearby items. Recharges in 10 seconds.`; D `Forever Armed` / `Special weapons never expire. Starting perks are disabled in themed rooms.`; E `Triple Threat` / `Fire up to three distinct specials together, each with half duration. Duplicates refresh; a fourth replaces the oldest. Starting perks are disabled in themed rooms.`; F `Specialist` / `Collect your equipped special again to upgrade and refresh it. Three levels per weapon. Changing weapons starts at level 1.`; G `Double Deal` / `Every sponsor gift you collect gives you twice its usual stat benefit.`; H `Tactical Roll` / `Space / left trigger rolls in your movement direction, or toward your aim. Invulnerable while rolling. Recharges in 3 seconds.`
- Perk screen (`legacy/index.html` 80-97): eyebrow `CONTESTANT LOADOUT / STARTING PERK`, heading `CHOOSE YOUR EDGE.`, intro paragraph, countdown `AUTO SELECT A IN 10.0s`, eight cards with a bold line (`START WITH + HOLD 1 WIPE`, `HOLD 2 SPECIAL WEAPONS`, `INSTANT ITEM PULL`, `NO WEAPON TIME LIMIT`, `3 GUNS / HALF DURATION`, `UPGRADE TO LEVEL 3`, `DOUBLE EVERY GIFT`, `ROLL THROUGH DANGER`) and a description. Co-op select options `A / WIPE POCKET` ... (index.html 64). How-to entries `SPACE / PERK`, `PASSIVE PERKS`, `SCREEN WIPE`, `FAN GIFTS` (index.html 108). Canvas aria-label (index.html 33).
- Banner on choice: `PERK X LOCKED` + hint.
- Weapon captions/labels: section 3.7 (`NAME / n of 3 specials. Each lasts X.X seconds.`, `NAME REFRESHED`, `NAME ADDED`, `NAME stored. Press Space to throw your equipped special and swap.`, `NAME STORED`, `NAME / LV n`, `/ No time limit.`, `/ X.X seconds.`, `Maximum upgrade.`, `Collect it again to upgrade.`, `NAME moved from inventory.`, floats `BLASTER`, `SPLATTERSHOT`).
- HUD weapon label (`specialWeaponLabel`): `BLASTER` (Robotron `PULSE RIFLE`, Gauntlet hero weapon), else `NAME` + ` LV n` (F) + ` ∞` (D) or ` Ns`; E lists `SHORT Ns + ...`. Compact HUD appends ` / STORED NAME` (B). Vehicle: `LABEL / Ns`.
- HUD perk status (`#bombsLabel`): `STARTING PERKS OFF`, `WIPE n/cap`, `STORED: NAME` / `STORED: EMPTY`, `PULL: X.Xs` / `PULL: READY`, `NO TIME LIMIT`, `SPECIALS n/3`, `SPECIALIST / LV n`, `GIFTS ×2`, `ROLL / INVULNERABLE` / `ROLL: X.Xs` / `ROLL: READY`, `CHOOSE A PERK`. Touch button text: `PERKS OFF`, `USE WIPE`, `THROW + SWAP`, `Ns` / `PULL`, `INFINITE`, `TRIPLE`, `SPECIALIST`, `GIFTS ×2`, `X.Xs` / `ROLL`, `PERK`; aria: `Starting perks are disabled in themed rooms`, `Use stored screen wipe`, `Throw equipped weapon and equip stored weapon`, `Instantly pull in items inside the flash range`, else the perk hint. `#ammo` shows `Ns` or `∞`.
- Perk actions: `WIPE STORED`, `Wipe stored. Press Space to use it.`, `SCREEN WIPE!`, `Bingo! Screen cleared.`, `THROW + SWAP`, `PULL! ×N`, `PULL!`, `N item pulled in.` / `N items pulled in.`, `Nothing in pull range.`, `PULL READY`, `Pull is ready.`, `ROLL READY`, a11y `Tactical roll ready.`
- Gifts: card `TIER n`, stat name, value (`+10%`, `+1.0S`, `+5`); banner `TIER n / +X NAME`, caption `Your bonus lasts for this run.`; HUD `BONUSES · n`; pause panel (`refreshBoostPanel`, 2846): perk name or `STARTING PERKS DISABLED`, `Themed room: use its room action. Earned sponsor stats stay active.`, weapon label, `YOUR BONUSES · n` (+ ` · NEXT GIFT ×2`), stat rows, `Bonuses stay through lives and continues. A new run resets them.`; intermission timer `PICK YOUR BONUS / Ns` or `WAITING FOR TEAM / Ns` (7203).
- `bonusText`: ammo `+X.Xs`, luck `+N`, others `+P%` (P = round(v*10000)/100).
- Prize pickup float `TOASTER  $1,000` etc.; `EXTRA LIFE`; `A new life. The show must go on.`
- House: `PHASE 2 / ARMOR BREACH`, `PHASE 3 / CORE MELTDOWN` + captions (3.11).
- Floor signs: `BMBP // LIVE FROM STUDIO 08` (vault: `CASH IS KING`), `BIG MONEY. BIG PRIZES.` (boss: `THE HOUSE ALWAYS WINS`), `YOUR LIFE. THEIR ENTERTAINMENT.`, `NO REFUNDS. NO REGRETS.`; emblem words (3.6).
- Settings labels (8537): `Master volume`, `Music volume`, `Announcer volume`, `Screen shake + flash`, `Neon room glow`, `Show score + lives`, `Full screen on start`, `Touch auto-fire + aim assist`; note `Press M at any time to mute or unmute. These levels are saved on this device.`; controls table `PERK: Space · ordinary rooms only`. Touch hint (985): `LEFT: MOVE + AUTO-FIRE   ·   RIGHT: MANUAL AIM` or `LEFT: MOVE   ·   RIGHT: AIM + FIRE`.

## 6. State

| Scope | Fields |
|---|---|
| Device (saved) | `best, muted, crt, fx, volume, musicVolume, announcerVolume, touchAuto, showHud, autoFullscreen, geoGlow` |
| Per run (`state`) | `perk` (solo), `nukes, nukeCD, pullCD, pullT, pullReadyT` (per player in co-op via `coopPersonal`, 3567: `lives, nukes, nukeCD, perk, pullCD, pullT, pullReadyT` are swapped between `state` and the player object), `boosts{}` (dev stacks), `score, extraAt, lives, shots, hits, prizes, giftChosen, giftChoiceLeft, caption/captionT, flash, shake` |
| Per player (`p` / co-op player) | position `x,y,r(10),speed(205),aim,moving,walk`; `weapon, weaponT, weaponMax, weaponLevel, weaponSlots[{type,t,max,fireT}], storedWeapon, storedWeaponT, storedWeaponMax, fireT`; `rollT, rollCD, rollAim`; `bonuses{id:number}, bonusCount, giftBonus{}`; `themeOriginal, inkOriginal, hOriginal` (suspended inventories); `invuln, invulnerabilityT, invulnerabilityMax, shield, deadT`; co-op `pid, perk` |
| Per enemy (this area writes) | `burnT, burnTick, burnDmg, burnOwner, spawn` (wipe sets 0) |
| Per bullet | `owner, x, y, px, py, vx, vy, angle, type, t, r, damage, blastScale, weaponLevel, weaponKind (tossed), dead, hitIds` |
| Per room | `room` (look id), `floorCanvas` (presentation), `doors[].open/timer/warn` |
| House | `phase, transitionT, hp, maxHp` and attack timers (House area) |
| Presentation only | `clock, accumulator, lastFrame, hudClock`, `flames[]`, `shotLines[]`, `particles`, `floaters`, `explosions`, `decals`, `spriteCache`, `ICONS`, `keys, mouse, touch, padPrevious, howReturn, focusedBeforeModal`, `perkTimer, perkDeadline` (wall clock) |

Survives between rooms: the whole weapon inventory (timers frozen outside combat), level, reserve and slots; bonuses; nukes and all perk cooldowns; lives and score. Lost: at the House start (inventory becomes `spread`; wipes kept up to capacity), on death (blaster, reserve and saved themed inventory cleared), on continue (`spread`, wipes kept for A), when entering a themed room (saved, restored on return).

## 7. Controls and input read

W/A/S/D move; Arrows or I/J/K/L aim+fire; mouse aim + hold left button; Space perk action (default prevented in play mode); E leave vehicle; Esc/P pause; Q map; M mute; F fullscreen. Gamepad: left stick move (.2), right stick aim+fire (.26), RT (7) fire, LB/RB (4/5, not in Halo) and LT (6) perk action, B (1) leave vehicle, Start (9) pause, Select (8) map. Touch: left half move stick (auto-fire with `touchAuto`), right half aim stick (fire), `#touchPulse` perk button. Blur/visibility change clears inputs (hidden tab pauses).

## 8. Sounds and voice lines

| Trigger | Sound (`audio.play`) | Voice (`audio.say` / host line) |
|---|---|---|
| Fire minigun / flame / rocket / laser / other | `minigun` / `flame` / `rocket` / `laser` / `shot` | |
| Collect a weapon, shield, heart, star | `power` | `powerup` (forced) |
| Collect a prize | `cash` | car: host `bigPrizes` (forced); else host pool `prizes` (`dollar, bigMoney, bigPrizes, loveIt, killerDeal, expense`) or `prize` |
| Wipe detonates | `nuke` | `nuke` (forced) |
| Wipe stored / throw / pull / pull ready (local) | `power` | |
| Roll | `click` | |
| Gift taken | `power`, crowd | `powerup` (forced) |
| Perk chosen | | `intro` (forced) |
| Extra life | `power` | |
| House phase 2 / 3 | `warning` | `phase2` / `warranty` (forced) |
| Rocket splash, explosions | `boom` (unless quiet) | |

## 9. Drawing

Render order for standard rooms (3486-3497): floor canvas, extended floor, doors, decals, circuit world, **perk effects**, warnings, pickups (upright), sponsor gifts, actors sorted by camera depth (enemies, House, players), **shots**, **flames / minigun lines / burn flames**, explosions, particles, floating text, mouse crosshair; then damage numbers and HUD.

- Pull effects (C only): flash while `pullT>0`, `f=pullT/.16`: filled circle radius = pull range `#69e3d1` alpha .18f; ring `#dfffe6` width 4 alpha .95f; inner ring (range-5, min 8) cyan width 2 alpha .65f. Ready pulse while `pullReadyT>0`, `f=pullReadyT/2.2`: ring radius `24+(1-f)*34+sin(clock*10)*3` cyan width 3 plus `+9` `#dfffe6` width 1, alpha .35+.35f.
- Roll (replaces the player sprite): colour `#ffcf32` (co-op player colour; Paint `#29dac9`); rotated to the roll direction; 3 trailing ellipses 13x10 at x -10/-20/-30 with alpha .36/.24/.12 (nearest is strongest; drawn far to near); body spins 1.5 turns over the roll (`(1-rollT/.38)*1.5` turns): ellipse 14x11 filled + `#11172b` 3 px outline, head circle r6 `#ffe2a8` at (5,-5) with the same outline, arc r19 from .2 to 4.8 rad `#fff8cf` 2 px.
- Bullets (`drawShots` 3454): default (blaster/spread/rapid) 12-long line `#1c2a31` 6 px, then 4 px `#ff9caf` (rapid) or `#f8d17b`, 4x4 head `#ffffd4`; laser 29-long lines `#61ccef55` 8r/3, `#74ebf1` 4r/3, `#eaffec` 2r/3; rocket body rects `(-12,-3,17,6)#0e1a24`, `(-10,-2,12,4)#e3dab2`, `(1,-2,4,4)#e0834f`, `(-17,-2,7,4)gold`, `(-20,-1,4,2)#ffefb3`; tossed gun spins (`angle+clock*12`): `(-11,-4,22,8)` weapon colour, `(-6,4,7,5)#b7c9bc`.
- Minigun lines: 1 px, alpha `min(.45, t/max*.45)`. Flames (3300-3304): square of `size*(.7+2.2f)` (f = age fraction), outer `#ff773c` (`#a94327` when f>.7), middle `#ffc163` (`#ed7b36` when f>.65), core `#fff0b2` while f<.55, alpha `min(.78,t/.08)`. Burning enemies: two flickering flame rects `#f0803b` / `#ffd27b`.
- Player gun: `drawActorGun` (3172) draws a heavy gun for minigun/flame, else `drawGun`, in the weapon colour; muzzle flash for the first .03 s after a shot; drawn behind the body when aiming up.
- Weapon pickups: 34x34 dark box with a 2 px frame in the weapon colour, a tilted gun glyph per type, label `SPREAD`, `RAPID`, `ROCKET`, `LASER`, `MINIGUN`, `FLAME`, `BLASTER` below (3410).
- Sponsor gift (3284): only the owner sees it; beam, box in tier colour, icon glyph, label box with `TIER n`, name and value scaled against camera zoom.
- Mouse crosshair: 4 cyan 1 px ticks (3..8 from centre) and a 2x2 `#e8ffe6` dot, alpha .75, only inside `BOUNDS`, not on touch.
- `fx=false` (Effects off): no screen shake (render translate, scaled by `fx.shake`), no white flash overlay (`min(.28,flash*1.4)*fx.flash`, `#dfffe6`); the invulnerability stars stop orbiting; outside this range, fewer Geometry/Halo particles, weaker Geometry glow, no Gauntlet torch flicker, no Tilt ball trails, no Halo glow shadows. Game logic is unchanged.

## 10. Tuning (`dv(key, default)`; Dev Mode only in local solo, 6561)

| Key | Default | Dev schema (label, range, step, unit, tab) |
|---|---|---|
| `sim.speed` | 1 | Game speed, .1-3, .1, x, Quick Test |
| `player.god` | false | Invulnerable player, Quick Test |
| `player.infiniteWeapon` | false | Weapon timers do not decrease, Quick Test (the dev wrapper at 6989 also keeps `weaponT>=dt+.01`) |
| `player.infiniteAbility` | false | Unlimited wipes and no pull cooldown, Quick Test (6988: refills wipes, zeroes nukeCD and pullCD; not the roll) |
| `player.speed` | 205 (`p.speed`) | Movement speed, 20-650, 5, units/s, Player + perks |
| `player.damage` | 1 | Weapon damage multiplier, 0-20, .1, x |
| `player.fireRate` | 1 | Weapon fire frequency, .1-8, .1, x |
| `player.magnet` | 1 | Prize attraction range multiplier, 0-10, .1, x |
| `player.shieldSeconds` | 12 | Shield pickup duration, 0-600 |
| `player.respawnInvuln` | 3.8 | Invulnerability after a life is lost, 0-30 |
| `pickup.invulnerabilitySeconds` | 6 | Invulnerability pickup duration, 0-120 |
| `pickup.invulnerabilityDrop` | .015 | Invulnerability drop chance, 0-1, .005 |
| `ability.wipeCapacity` | 1 | Wipe capacity, 1-10 (group A · Wipe Pocket, advanced) |
| `ability.wipeCooldown` | .8 | Time between wipes, 0-30, .1, s |
| `ability.wipeDamage` | 30 | Wipe damage to enemies, 0-10000 |
| `ability.wipeBossDamage` | 95 | Wipe damage to the House, 0-10000 |
| `ability.wipeProtection` | 1.1 | Protection after a wipe, 0-30 |
| `ability.throwDamage` | 9 | Thrown weapon damage, 0-1000, .5 (B · Two-Gun Act) |
| `ability.throwSpeed` | 520 | Thrown weapon speed, 20-1600, 10 |
| `ability.throwLife` | .95 | Thrown weapon flight time, .1-5, .05 |
| `ability.pullCooldown` | 10 | Pull cooldown, 0-120, .5 (C · Pull) |
| `ability.pullRange` | 71.25 | Pull range, 5-1200, 5 |
| `ability.pullFlash` | .16 | Pull flash time, .05-1, .01 |
| `boost.<id>` (8 keys) | 0 | `<stat label>`, 0-30 stacks (Sponsor boosts, advanced); written into `state.boosts` |
| `weapon.durationScale` | 1 | Special weapon duration, .1-20, x (Weapons) |
| `weapon.<id>.interval` | table `rate` | Time between shots, .02-3, .001, s (per weapon group) |
| `weapon.<id>.baseDamage` | table `damage` | Base damage, 0-200, .01, HP |
| `weapon.<id>.damage` | 1 | Damage multiplier, 0-20, .1 |
| `weapon.<id>.seconds` (not blaster) | 7 | Time per pickup, .1-600, .5 |
| `weapon.<id>.speed` (not flame/minigun) | rocket 410, laser 880, else 680 | Shot speed, 40-1800, 10 |
| `weapon.<id>.life` (not flame/minigun) | 1.7 | Shot flight time, .1-8, .1 |
| `weapon.spread.pellets` / `.angle` | 5 / .26 | Shots per burst 1-15 / Half spread angle 0-1.5 rad |
| `weapon.rocket.blast` | 61 | Explosion damage radius, 5-240 |
| `weapon.laser.pierce` | true | Shots pass through enemies |
| `weapon.minigun.range` | 0 (full arena) | Ray length, 0-3000 |
| `weapon.flame.bossDamage` / `burnDamage` / `range` / `angle` / `burn` / `burnPower` | .95 / 2.4 / 172 / .34 / 1.65 / 1 | House damage 0-200; Base burn 0-200 HP/s; Flame range 20-500; Half cone .05-1.4; Burn duration 0-15; Burn multiplier 0-10 |
| `boss.phaseBreak` | 1.8 | Pause between phases, 0-10 (The House, advanced) |
| `boss.volleyTell`, `boss.mortarTell`, `boss.pulseTell`, `boss.ramTell` | .52, 1.5, 1.05, 1.15 | warning times (6459-6469) |
| `boss.hold` | false | Hold current phase and prevent defeat |
| `enemy.frequency`, `boss.frequency` | 1, 1 | Shot frequency multipliers, .1-8 |
| `fx.shake`, `fx.flash`, `fx.particles` | 1 | Screen shake 0-2, flash 0-1, spark count 0-3 (Effects) |
| `room.house.gun` | `rocket` | First weapon supply of the House (Rooms + spawns) |
| `test.perk`, `test.weapon`, `test.stored`, `test.third`, `test.weaponLevel` | A, spread, none, none, 1 | Quick Test loadout (6315-6324); `devLoadout` 6608 |
| `test.healthScale` | 1 | Simulated team health, 1-4 (6328); solo House/enemy health scale |
| `boss.hp`, `boss.startPhase` | 850, 1 | House base health 3-50000 (applied by dev at 6597), starting phase |
| `boss.volley`, `boss.spiral`, `boss.spiralTurn`, `boss.mortar`, `boss.mortarRadius`, `boss.pulse`, `boss.ram`, `boss.ramSpeed`, `boss.ramGap`, `boss.ramRest`, `boss.attacks` | 1.55, .24, .86, 4.1, 36, 3.6, true, 510, 5.8, 1.2, true | House attack timers (6451-6471; House area) |

Dev actions: `refill` (6704) refills triple slots, weapon, reserve, wipes, pull; `devEquip` → `resetWeaponInventory(type)`; `devSetBossPhase`.

## 11. Interactions

- Calls out: `dv`, `audio.play/say/crowd`, `floatText`, `spark`, `explode`, `splash`, `damageEnemy`, `damageBoss`, `collect`, `spawnPickup`, `announce`, `updateHUD`, `hostLine/pickHost`, `recordBump`, `roomRecord`, room predicates (`isPaint`, `isHalo`, `isGauntlet`, `isRobotron`, `isTilt`, `isX`, `isGeoRoom`) and their hooks (`inkFire`, `inkWeaponName`, `hFire`, `hMagazine`, `hThrowSwap`, `rFire`, `gFire`, `gHero`, `gVisible`, `xVisible`, `xWeaponFire`, `xRayImpact`, `rClearShot`, `gBreakFood`), `adaptivePrepare`, `resetGeometry`, `gPaintFloor`, `coopAction`, `coopClaimLife`, `coopInputFor`.
- Called by: `collect` → `pickupSpecialWeapon`; `updatePlayer` → `tickSpecialWeapons`, `firePlayer`; `enterCircuitRoom` → `themePerkTransition`, `makeFloor`; `chooseSponsorGift` → `grantGiftStat`, `extendWeaponGift`, `giftDetail`; HUD/pause → `specialWeaponLabel`, `bonusText`; enemy death → `pickPrize`; input → `aimFromPlayer`; House code → `houseTempo/houseTell`, `HOUSE_PHASES`; many rooms → `bonusValue`, `currentPerk`, `specialistLevel`.
- Globals read/written: `p` (the current player; swapped by `coopSwitch/coopWith`), `state`, `boss`, `circuit.current`, `room`, `bullets`, `pickups`, `enemies`, `enemyBullets`, `hazards`, `flames`, `shotLines`, `sponsorGifts`, `C.cyan` (co-op drawing), `BOUNDS` (adaptive).
- Runtime wrappers that change behaviour here:
  - Co-op (3536-4607, `coopBase`): `update`, `updatePlayer` (per-player passes), `updateItems` (nearest living player within `max(pickupRange(q),collect radius)` takes the item), `hitPlayer`, `useNuke` (guest sends `bomb`), `leaveVehicle`, `addScore` (team extra lives), `placeAtEntry` (revive → blaster), `startBoss` (all players → spread, wipes capped), `continueGame` (all players → spread), `chooseSponsorGift`, `render` (guest predicted position). `coopPersonal` swaps perk/wipe/pull fields. `coopPredict` (4187) predicts guest `fireT` with `WEAPONS[gun].rate/(1+rate)/specializationScale` (no dev keys, no triple slots). `coopDrawPlayer` swaps `p` and `C.cyan` while drawing.
  - Arcade: `offerSponsorGifts` sets `giftChoiceLeft=10` (7135); `update` runs the gift auto-pick (7137-7149).
  - Dev: `update` (6986) applies `player.infiniteAbility` / `player.infiniteWeapon`.
  - Room editor (9349-9354): `setOverlay`, `updateHUD`, `endRun` wrappers (HUD only).

## 12. Bugs, oddities and improvements

Provable from the code:
1. Perk code in themed rooms is unreachable: Halo (`hMagazine` E halving, `hThrowSwap`, level F guns, 5802, 6046, HUD 7194-7196), Paint (`inkFire` E loop, `specialWeaponLabel` paint E/F/D/B branches), and the Halo branch of `usePerkAction` all test `currentPerk()`, which is always null there; the Gauntlet drain's `rollT` check (4917) is also dead because entering a themed room zeroes `rollT` and perk timers stop. Drop or keep deliberately.
2. `boostStacks` (381) is never called; `BONUS_TIERS[].chance` duplicates the luck-0 row of `bonusTierOdds`; `BOOSTS[].color` is unused (tier colour wins); `HOUSE_PHASES[].name` is unused (`.color` IS used by `drawBoss` for the phase-break ring and label, 3406-3407); phase 1 banner text is hard-coded at 3144 instead of read from `HOUSE_PHASES[0]`.
3. Dev boost stacks use different per-stack values from gift tier 1 (damage .2 vs .10, rate .06 vs .10, speed .05 vs .10, ammo .875 vs 1, magnet .318 vs .20). `state.boosts` starts without `prize/specialization/luck` keys.
4. Font has no `×`, `∞`, `·`: `PULL! ×3` renders as `PULL!  3` in the arena (pxText). HUD DOM text is fine.
5. Wipe damage differs by mode: solo 30 flat, co-op kills everything (`max(30,hp+1)`). Consider `30 × team health scale` everywhere.
6. `throwEquippedWeapon` falls back to `weaponTime()` of the thrown gun, not the reserve, when `storedWeaponMax` is 0 (dev loadouts only). Thrown damage ignores `dv('player.damage')`.
7. `finishPerkSelection` gives 1 wipe while co-op start gives `wipeCapacity` (differs only with dev capacity).
8. Flame `burnDmg` never resets when a burn ends, so an enemy keeps the highest burn it ever received; `burnOwner` sticks with it.
9. Rapid-fire barrel alternation uses the global `state.shots` (shared by the team in co-op, and counts every pellet), so it is not a per-player toggle.
10. Accuracy stats count spread per pellet but minigun and flame per trigger, while `hits` counts every enemy a ray pierces or a flame cone touches, so hits can exceed shots (flame into a crowd, level-3 minigun). A bullet that touches an enemy and the House in the same step counts one hit.
11. Entering the House replaces every special (reserve, triple slots, specialist level, Forever Armed gun) with a fresh spread gun. Probably intended as a boss supply, but it silently deletes perk B/E/F progress; the rebuild should give the spread as a pickup or as an extra slot.
12. Pull range 71.25 is barely above the normal 55 magnet (and below Vault 69 x magnet) and does not scale with PULL RANGE gifts; the perk feels weak. Scale it with magnet.
13. House phase 3 tells are a quarter of their base (pulse .26 s, ram .29 s) because tempo doubles twice; this matches the comment but is close to unreactable. Reconsider (cap tempo at 2 for tells).
14. `makeFloor` look quirks: vault vertical stripes stay teal while horizontal ones are gold; zombie tiles reuse pit tones; the `BMBP` emblem is scale 5 in the pit but scale 8 in every other plain theme; floors are repainted on every wave start (harmless, deterministic).
15. Gun muzzle flash and co-op prediction use `WEAPONS[].rate` and ignore dev interval/fire-rate settings.
16. `line()` strokes anti-aliased lines on pixel art; `ring()` cannot draw to offscreen canvases.
17. The perk countdown is wall-clock `setInterval`, outside the simulation.
18. `save()` stores no version, runs on every slider tick, and `volume` from the slider is not clamped (range input makes it safe).

For the rebuild (see docs/CODEBASE-MAP-REWRITE.md 2.3-2.5, in git history at 5734d94):
- Put `WEAPONS`, `PRIZES`, `BOOSTS`, tier odds, `STARTING_PERKS`, `HOUSE_PHASES`, sprites and palettes in `content/` as data; per-weapon behaviours (ray, cone, bullets) as small functions keyed by weapon id; perks as a table of hooks (`onPickup`, `onExpire`, `durationScale`, `action`, `canAct`, `hudStatus`) instead of `currentPerk()==='X'` checks spread over the code.
- Replace every `Math.random` in combat (spread extra pellets, rapid jitter, flame particles, prize pick, drops, gift offers and tiers) with named seeded streams; sparks, flame particles and minigun lines move to presentation, driven by events.
- Replace `atan2/cos/sin/hypot/asin/**` in the simulation with `core/exact-math`. Aim angles from input frames are already whole numbers there.
- Keep one inventory record per player (`{weapon, t, max, level, reserve, slots}`), with "suspended" snapshots as a stack owned by the room contract, so themed rooms and Paint share one mechanism.
- Timers in steps, not seconds, so replays match; perk-choice countdown as a sim phase driven by a command.
- Settings: versioned device save with a schema and migration; add the missing font glyphs (`×`, `∞`, `·`, `&`) so arena text can use them.
- Keep every feature: 7 weapons with identical stats, 8 perks, 8 gift stats with 5 tiers and luck odds, prize table and values, House phases, themed-room perk switch, and all show text.

## Verifier additions

Checked against `legacy/js/game.js` and `legacy/index.html`. Everything below is proven from the cited lines.

### V1. Fire cadence is rounded up to whole steps

`updatePlayer` does `p.fireT=max(0,p.fireT-dt)` at the start of the step and fires later in the same step only when
`fireT<=0` (triple slots do the same in `tickSpecialWeapons`). So a gun with interval `i` fires every `ceil(i*60)` steps.
Steps between shots (60 steps = 1 s), by FIRE RATE bonus (`i = rate/(1+bonus)`; minigun also divides by `1+specialization`):

| Weapon | +0% | +10% | +15% | +25% | +40% | +60% | +100% | Real shots/s at +0% | Real DPS at +0% |
|---|---|---|---|---|---|---|---|---|---|
| minigun | 3 | 3 | 3 | 3 | 2 | 2 | 2 | 20 | 22.4 |
| flame | 5 | 5 | 4 | 4 | 4 | 3 | 3 | 12 | 7.4 direct (+ burn) |
| blaster | 7 | 6 | 6 | 6 | 5 | 4 | 4 | 8.57 | 8.6 |
| spread | 11 | 10 | 10 | 9 | 8 | 7 | 6 | 5.45 | 27.3 (5 pellets) |
| rocket | 15 | 14 | 13 | 12 | 11 | 10 | 8 | 4 | 22 |
| laser | 5 | 4 | 4 | 4 | 4 | 3 | 3 | 12 | 19.2 |
| rapid | 4 | 3 | 3 | 3 | 3 | 2 | 2 | 15 | 15 |

Consequences: small fire-rate gifts often change nothing (a minigun needs +26% before it gains a step), and a rebuild
that counts cooldowns in whole steps must use `ceil(interval*60)` to match. The House timers run the same way
(for example the phase 2 spiral: .24 s at 1.5 per second of countdown = 10 steps).

### V2. Order of one simulation step (`update`, 3089-3113, before the arcade and dev wrappers)

1. Return unless mode is `play` or `title`. Entrance and room briefing run alone and return.
2. `arcadeInputLock` counts down; while `state.freeze>0` (0.12 s after a death) nothing else runs.
3. `state.t`, `state.phaseT` advance; `updatePerkTimers` (per connected player in co-op).
4. Chain timer; death wait (ends the run when lives are 0 and it expires).
5. Title demo: `updatePlayer(demo)`, spawn trickle, enemies, bullets, items, effects; return.
6. `updatePlayer` (not in `transition`): protection, `fireT`/`invuln`/`shield` countdowns, `tickSpecialWeapons`, respawn, input, movement, firing.
7. In `combat, boss, intro, bossIntro, intermission, exit, secretExit, victoryExit`: `updateEnemies` (burn ticks), `updateBoss`, `updateBullets`. In `jackpot`: bullets only. Bullets freeze in other phases (for example the Vault `bonus`).
8. `updateItems` except in `transition, intro, bonusEnd`.
9. `updateEffects` (particles, floaters, explosions, hazards, shake `-20/s`, flash `-1/s`, banner, caption, doors), `updateExpansion` (gift pickup, flames, minigun lines, vehicle timer), `updateCircuit`, then the phase switch.

Wrappers: dev (6986) runs its infinite-ability/weapon refills before this; arcade (7137) runs the gift auto-pick after it.

### V3. Colour set `C` (line 21)

`cyan #6ef1d2`, `gold #ffd766`, `pink #ff678d`, `white #edf5dc` (default `pxText` colour), `dark #07121d`, `red #f86a63`.
Also: `canvas` is `#game` with a 2D context `{alpha:false}` and `imageSmoothingEnabled=false`; `$` = `getElementById`.

### V4. Pickups: spawn defaults and what `collect` does

`spawnPickup(type,x,y,ttl=14)` (1219): position clamped to x 100..861, y 103..454; `{id:++uid, type, x, y, t:ttl, max:ttl, bob:rnd(0,TAU), collected:false}`.
In Halo a weapon drop becomes a gun rack instead (`blaster/minigun→assault, spread→shotgun, rapid→plasmaRifle, laser→sniper, rocket→rocket, flame→needler`).
Items lose `t` every step and vanish at 0.

`collect(item)` (1221) returns early when the arcade input lock is on, Gauntlet or Halo take the item, it is already collected,
or (outside title mode) the game is not in `play`, the player is dead, out of lives or in `transition`. Then: `recordBump('pickups')`;
prizes also bump `p.record.prizes[type]` and `prizeValue`; `state.prizes++` for EVERY item (so the end-screen PRIZES count
includes guns, cash and wipes, plus gifts); room record `prizes++`.

| Type | Effect | Float (colour, size) | Sound / voice |
|---|---|---|---|
| any `WEAPONS` id | `pickupSpecialWeapon`, `captionT=4` | returned label (weapon colour, 1) | `power`; voice `powerup` (forced) |
| `PRIZES` id | `addScore(prizePayout(value))`, adds to `bonusValue` in `bonus/secretBonus` | `NAME  $X` (gold, car pink; 1) | `cash`; car host `bigPrizes`, else pool `prizes` or voice `prize` |
| `invulnerability` | `grantInvulnerability()` (6 s timed protection) | `INVULNERABLE / X.Xs` or `INVULNERABILITY OFF` (gold, 1); caption `Invulnerable for X.X seconds. Keep moving.` 3 s | `power`, `powerup` |
| `shield` | `p.shield=min(max(20,S), max(p.shield,S))`, `S=dv('player.shieldSeconds',12)` | `SHIELD UP` (cyan, 1) | `power`, `powerup` |
| `nuke` | `useNuke(true)` (store or detonate) | `BINGO!` (cyan, 1), plus `WIPE STORED` when stored | from `useNuke` |
| `heart` | `lives++` | `EXTRA LIFE` (pink, 1) | `power`, `powerup` |
| `geom` | 65 | no float; 3 geometry particles `#a5ff75` | `cash` |
| `cash` / `gold` | 500 / 1500 | `$N` (gold, size 2) | `cash` |

Every item except `geom` ends with a spark of 8 at speed 90 in its float colour. In title mode `state.prizes` is reset to 0 afterwards.

### V5. Enemy drops, fine print (1269-1288)

- The 1.5% star roll needs `!noDrop`, `state.mode==='play'` and an enemy that is not `rElectrode`. It runs before the themed death
  handlers, so themed-room enemies can drop stars too; the ordinary table below it does not run for them.
- Mines use the ordinary drop table. Nothing drops in title mode. Vehicles: explosion r43 (helicopter) / r39, then the 45% gun roll.
- Fire damage (`kind 'fire'`: flame hits and burn ticks) to zombies (`type` starting with `z`) is multiplied by 1.5 in `damageEnemy` (1253).
- `damageEnemy` itself ignores dead, claimable and still-spawning (`spawn>.34`) enemies, so splash and wipes cannot hurt them either
  (the wipe sets `spawn=0` first on purpose). Each hit: damage number, `e.hit=.08`, sound `hit`, 3 sparks.

### V6. Projectile and effect details not listed above

- Every bullet of one trigger starts at `muzzle + (cos a, sin a)*19 + perp(a)*side` using the trigger angle `a`, not the
  pellet's own angle; `px,py` = muzzle. Minigun/flame have no bullets.
- Flame particles: `seed=Math.random()`; each step they move, lose 1% speed (`v*=.99`), die when their line of sight breaks
  in Gauntlet/X rooms, and are removed outside the floor rectangle x 56..904, y 63..493.
- Minigun flash lines live .055 s (decremented in `updateExpansion`), max 12.
- `spark(x,y,colour,count=7,speed=90)` (1058): `count=round(count*fx.particles)`, random angle, speed `rnd(.3,1)*speed`, extra
  upward kick `rnd(0,15)`, life `rnd(.16,.45)`, size 2-4, gravity 100; cap 650 particles. `floatText` (1039): rises 28 u/s for 1.05 s; cap 35 (drops the oldest damage number first).
- `explode(x,y,r=40,colour='#ffb157',quiet)` (1059): effect .48 s, sparks `ceil(r*.45)` + `ceil(r*.14)` `#f7e5a2`, shake up to `min(8,r/14)`, sound `boom` unless quiet.
- Player gun (`drawUnit` 3166-3169): drawn at `(x+cos(aim)*8, y-2+sin(aim)*8)`, behind the body when `sin(aim)<0`; enemy gunners use `#bd87de`.
  During `p.invuln` (without timed protection) the player sprite blinks off when `floor(clock*18)` is even. Solo players get a `P1` label for the first 8 s and in the demo.

### V7. `announce` and caption timing

`announce(title, caption, voice='', duration=2.5, sub='')` (1033): banner for `duration`, caption for `max(duration+2, 5)` s,
a11y status = caption, forced voice if given, host lines quiet until `t+duration+1`. So "PERK X LOCKED" (3.2) shows its hint
caption for 5.2 s, and gift and House phase banners (2.6 s / 1.8 s) keep their captions for 5 s.

### V8. Perk screen text (verbatim, `legacy/index.html` 80-97)

Intro: `Choose one perk for ordinary rooms. Themed rooms disable starting perks and keep earned sponsor stats. If you do not choose, Wipe Pocket is selected automatically.`
Card titles are `A · WIPE POCKET` ... `H · TACTICAL ROLL`. Descriptions:
- A: `Start the run with one wipe already stored. If your wipe slot is full, the next wipe detonates on pickup. Press Space to use the stored wipe.`
- B: `Carry an equipped special and a reserve. Later pickups replace the equipped gun. The reserve keeps its time until equipped. Press Space to throw and swap; expiration also equips the reserve.`
- C: `Press Space to instantly collect items inside the range flash. Recharges in 10 seconds.`
- D: `Special weapons never expire. Pickups replace your equipped gun. Starting perks are disabled in themed rooms.`
- E: `Fire 3 different specials together for half as long. Duplicates refresh; a fourth replaces the oldest. Starting perks are disabled in themed rooms.`
- F: `Collect your equipped special again to upgrade and refresh it. Three levels per weapon. New weapons start at level 1.`
- G: `Double your benefit from every sponsor gift you collect.`
- H: `Space rolls in your movement direction, or toward your aim while standing still. You are invulnerable throughout the roll. Recharges in 3 seconds.`
`beginPerkSelection` focuses `#perkA`; `finishPerkSelection` also sets `#pauseNote` to `The doors can wait.`

### V9. House start supplies (`startBoss`, 1135)

Player placed at the entry door, `invuln=5`, `shield>=5`, inventory → `spread` (so with E it becomes a spread slot, with D it never
expires). Pickups with ttl 30: `dv('room.house.gun','rocket')` at (225,326), `laser` at (735,326), `shield` at (480,446).
Banner `MEET THE HOUSE` / `The grand prize has a very large security system.` voice `boss` 3.6 s, sub-line `THREE PHASES / GRAND PRIZE $50,000`; sound `warning`; north door timer 4.
`bossIntro` slides the House from y 71 to y 164 over 3 s; phase 1 starts after 3.8 s.

### V10. Input and loop fine print

- `keydown` ignores `Tab`, and ignores everything except `Escape` while an `<input>` has focus. In play mode it prevents the
  default for WASD, IJKL, arrows, E and Space. Repeats only update the held-key set.
- Mouse: only the left button (`button 0`) sets `mouse.down`; moving the mouse re-activates mouse aim unless a touch stick is held.
  Touch/pen: the left half of the canvas is the move stick, the right half the aim stick; a new aim stick starts at the current `p.aim`;
  its angle only changes once strength > .02.
- Co-op host: remote players' `inputVector` is `coopInputFor(p)`; `activateTacticalRoll` reads it for remote players.
- Frame loop: any exception pauses the game (`mode 'pause'`, pause overlay, heading `BROADCAST INTERRUPTED`, caption `Restart the show to try again.`) and the loop keeps running.
- Demo firing passes `demo=true`: no roll/lock check, no sound, no shot/hit counts (so the rapid-fire barrel stays at side -4).

### V11. More oddities (provable)

1. Fire-rate gifts below a step threshold have no effect (V1).
2. Burn deals about 8% less than its nominal rate, because ticks come every 13 steps (see the burn tick in 3.7).
3. `specialistLevel(q,type)` returns the equipped weapon's level whatever `type` is passed (safe today because only the equipped gun or a vehicle gun is passed).
4. The House pulse's gap is aimed at the player, so standing still at pulse time is safe.
5. A wipe pickup collected while perks are off (themed rooms) always detonates, because capacity is 0 there.
