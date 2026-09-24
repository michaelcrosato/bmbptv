# Renderer and HUD (legacy lines 3163-3530)

## 1. Purpose

Draws the shared studio arena and everything in it on one Canvas 2D (doors, units, vehicles, zombies, mines, the House, pickups, gifts, warnings, shots, effects), under a local camera with shake and flash.
Refreshes the DOM HUD (score, lives, weapon, protection, perk button, bonuses) and syncs the settings widgets (sound, CRT, HUD, touch, fullscreen).
Owns pause, resume and the help screen (mode switches, focus, voice stop). Its draw helpers are also a kit that the themed rooms call.

## 2. Line index

All line numbers are `legacy/js/game.js` unless marked `html:` (legacy/index.html) or `css:` (legacy/css/...).

| Sub-feature | Lines | Notes |
|---|---|---|
| Palette `C`, `TAU`, `BOUNDS`, `ARENA_FRAME`, `W/H` | 13-21 | `C={cyan:'#6ef1d2',gold:'#ffd766',pink:'#ff678d',white:'#edf5dc',dark:'#07121d',red:'#f86a63'}` |
| Saved settings (`fx`, `muted`, `crt`, volumes, `showHud`, `touchAuto`, `autoFullscreen`), `save()` | 24-33 | key `bmbp-tv-v1` |
| Pixel font `FONT` (5x7 glyphs, verbatim), apostrophe added | 266, 969 | glyphs: `0-9 A-Z ! ? . : , / - + $ % > < = * # ( ) '` (no space, `×`, `∞`, `·`) |
| `textWidth`, `pxText`, `rect`, `line`, `ellipse`, `ring`, `makeSprite` | 267-273 | primitives |
| Human sprite `BODY` rows, palettes `PAL/gruntPal/runnerPal/gunnerPal`, `registerSprite` | 274-282 | 16x18, two walk frames + white hit frame |
| `PRIZES`, `ICONS` (cash, gold, tv, gift, toaster, heart) | 283-299 | verbatim sprite rows |
| `prizePalette`, `prizePixels` (dvd, phone, dishwasher, fridge, hotTub, mower, couch, knives, car), 16x16 re-centering | 300-317 | verbatim |
| Zombie palettes + registration | 318-321 | `zombie`, `zrunner`, `zbrute` |
| Floor canvas `makeFloor` (studio floor, walls, signs, emblem) | 322-336 | mostly overdrawn, see 12 |
| `WEAPONS` colors/rates | 342 | |
| `HOUSE_PHASES` colors | 364-368 | |
| `VEHICLE_TYPES`, `VEHICLE_STATS` labels | 932-937 | |
| `BOOSTS`, `BONUS_TIERS` | 940-950 | gift colours, icons, names |
| `view` object, `worldVector`, `screenVector`, `worldToScreen`, `screenToWorld`, `upright` | 973-981 | camera maths |
| `syncViewport` (canvas size, dpr cap, safe insets) | 987-1006 | |
| `setOverlay`, `announce` | 1032-1033 | called by pause and help |
| `floatText`, `floatDamage`, `drawDamageNumbers` | 1039-1057 | |
| `spark`, `explode`, `decal` (effect producers) | 1058-1060 | lifetimes used by `drawEffects` |
| `drawTacticalRoll` | 1159-1170 | perk H roll sprite |
| `timedProtection`, `drawProtectionStar`, `drawTimedProtection`, `drawInvulnerabilityPickup` | 1172-1217 | |
| `drawCircuitWorld` (abandoned rides, exit arrows) | 2751-2762 | circuit area, called here |
| `refreshBonusHUD`, `refreshBoostPanel` | 2845-2847 | bonus panel text |
| `updateEffects` (particle, floater, explosion, shake, flash, door decay) | 3076 | simulation side of this area's visuals |
| `drawDoor` | 3163 | |
| `drawGun` | 3164 | |
| `drawUnit` (player, grunt, runner, gunner, dispatch) | 3165-3170 | |
| `drawTank` | 3171 | |
| `drawActorGun`, `drawHeavyGun` (minigun, flame) | 3172-3193 | |
| `drawVehicle` (board prompt, bars, friendly marks) | 3194-3209 | |
| `drawJeep` | 3210-3233 | |
| `drawHelicopter` | 3234-3261 | |
| `drawPlayerVehicle` | 3262-3267 | |
| `drawZombie` | 3268-3283 | |
| `drawSponsorGift` | 3284-3297 | |
| `drawExpansionEffects` (hitscan lines, flames, burning enemies) | 3298-3307 | |
| `drawMine` | 3309 | |
| `drawBoss` (The House, three phases) | 3310-3409 | |
| `drawPickup` | 3410 | |
| `drawWarnings` (hazards, enemy tells, House tells) | 3411-3453 | |
| `drawShots` (player and enemy bullets) | 3454-3455 | |
| `drawPerkEffects` (perk C pull rings) | 3456-3469 | |
| `drawEffects` (explosions, particles, floaters) | 3470-3471 | |
| `drawSurround` (screen background) | 3472-3479 | |
| `fittedText` | 3480-3482 | |
| `render` | 3483-3501 | draw order |
| `previousLives`, `hudMarkupCache`, `hudText`, `hudHTML`, `hudHidden` | 3503-3508 | |
| `updateHUD` | 3509-3523 | |
| `syncSettings`, `toggleSound` | 3524-3525 | |
| `pauseGame`, `resumeGame`, `togglePause`, `openHow`, `closeHow` | 3526-3530 | |
| `coopRenderPosition` | 3633-3639 | client-side smoothing used by camera |
| `coopDrawPlayer` | 4197-4203 | |
| Co-op wrappers: `pauseGame`, `resumeGame`, `openHow`, `closeHow`, `updateHUD` | 4608-4615 | |
| `devDrawDebug` | 6876-6886 | |
| Dev wrapper of `render` | 6993-6994 | |
| `adaptive` layout, `adaptivePrepare`, `adaptiveLayout` | 7002-7037 | camera entry point |
| Arcade `updateHUD` wrapper (room action button, Halo gun label, map button) | 7175-7201 | |
| `arcadeObjective`, `arcadeBoss`, `arcadeBossHint`, `syncBossHint` | 7202-7243 | |
| `drawCircuitHUD`, `drawExpansionHUD` (empty), `drawArenaHUD`, `adaptiveMarkers` | 7244-7301 | canvas HUD |
| Arcade HUD CSS (compact HUD positions, touch buttons) | 7336-7369 | injected style |
| Camera: `CAMERA_KEY`, `cameraMode`, `cameraDepth`, `cameraTarget`, `cameraLayout`, `cameraButtonSync`, `toggleArenaView` | 7381-7445 | |
| `viewRouteSetup` (arena view button, Z key) | 7453-7466 | |
| `drawExtendedFloor` | 7470-7490 | |
| Refine `updateHUD` wrapper | 7671-7672 | |
| Menu settings, pause and help rebuild | 8532-8595 | menus area |
| `menuKeydown` (Escape, P, Q, M in menus) | 8767-8800 | |
| Button and key wiring | 8849-8850 | |
| `drawTouch` | 8917-8923 | |
| Co-op wrapper of `render` | 8945-8952 | |
| `frame` loop (render, HUD every 80 ms, crash screen) | 8954 | |
| Editor `updateHUD` wrapper; `touchAuto`, `showHud`, `autoFullscreen` listeners; boot | 9352, 9359-9362 | |
| DOM HUD markup | html:27-45, 99-108, 128-130 | |
| HUD CSS | css:responsive-layout.css 6-33, css:timed-protection.css, css:main.css 2 (`.life`, `.scanlines`, `.vignette`) | |

## 3. Mechanics

### 3.1 Frame, draw and HUD cadence

- `frame` (8954): `dt=min(.085, elapsed)`; `clock+=dt` always (also while paused); `adaptiveLayout()`; co-op frame; gamepad menu poll; fixed 1/60 steps with `accumulator=min(.3, accumulator+dt*simSpeed)` (`simSpeed=dv('sim.speed',1)` only in play); then `render()`; `audio.pumpVoice()`; `audio.music(state.mode==='play')`; `hudClock+=dt`, and when `hudClock>.08`, `updateHUD()` then reset. So the DOM HUD refreshes about 12 times a second, plus 46 direct `updateHUD(true)` calls after events.
- Crash: any exception sets `state.mode='pause'`, shows `pauseOverlay`, sets `#pauseHeading`='BROADCAST INTERRUPTED' and `#caption`='Restart the show to try again.', and keeps the loop running.
- `clock` is presentation time. Every blink, bob, pulse and rotor below uses `clock`, never `state.t`, except the House, which animates on `b.t`.

### 3.2 `render()` order (3483-3501), after wrappers

The final `render` is `coopWrap(devWrap(original))` (see 11).

1. `adaptiveLayout()`: recomputes the camera (a second time this frame).
2. `ctx.setTransform(dpr,0,0,dpr,0,0)`, `globalAlpha=1`, `drawSurround()` in screen space.
3. If `state.entrance?.active`: `arcadeDrawEntrance(); arcadeHUD(); return;`. There is no world, flash, markers or touch drawing, and dev debug is skipped.
4. `ctx.save()`. If `adaptive.kind && adaptive.frame`, clip to the frame; the frame is always the whole screen (`{0,0,view.w,view.h}`).
5. Camera transform: `translate(view.cx,view.cy)`, `rotate(view.rotation)`, `scale(view.scale)`, `translate(-W/2,-H/2)`. The world is 960x560.
6. Shake: if `fx && state.shake>0`, `translate(round(rnd(-s,s)*dv('fx.shake',1)), round(rnd(-s,s)*dv('fx.shake',1)))`, in world units after scaling (uses `Math.random`).
7. World, by room: `isX()`→`xDrawWorld`; `isHalo()`→`hDrawWorld`; `isRobotron()`→`rDrawWorld`; `isTilt()`→`tDrawWorld`; `isGauntlet()`→`gDrawWorld`; `isGeoRoom()`→`drawGeometryWorld`; else the default studio branch:
   1. `ctx.drawImage(floorCanvas,0,0)`.
   2. `drawExtendedFloor()`.
   3. `drawDoor(doors[i],i)` for i=0..3.
   4. Decals: for each `d` in `decals`: translate (d.x,d.y), rotate d.rot, `ellipse(0,0,d.size,d.size*.55, d.type?'#14232bbc':'#1c302e90')`, `rect(-6,-1,4,3,'#374d46')`, `rect(4,3,3,3,'#697665')`, `rect(1,-7,2,3,'#738779')`.
   5. `drawCircuitWorld()`: abandoned rides at 55% alpha with a `NS` timer, plus pulsing exit arrows.
   6. `drawPerkEffects()`.
   7. `drawWarnings()`.
   8. For each pickup: `upright(item.x,item.y,()=>drawPickup(item))`.
   9. For each sponsor gift: `upright(gift.x,gift.y,()=>drawSponsorGift(gift))`.
   10. Depth-sorted actors: enemies with `!e.dead` as `{kind:e.type}`, plus `boss` if non-null (even dead), plus players. In co-op, each connected player with `lives>0` and `deadT<=0`. In solo, `p` if `p.deadT<=0 || state.mode==='title'`. Sorted ascending by `cameraDepth(u)=u.x*sin(rot)+u.y*cos(rot)`. Boss: `drawBoss(b)` with no upright. Everything else: `upright(x,y, …)` with `coopDrawPlayer(q)` for co-op players, otherwise `drawUnit(u,kind)`.
   11. `drawShots()`, `drawExpansionEffects()`, `drawEffects()`.
   12. Mouse crosshair: when `mouse.active && mode==='play' && !touch.used && p.deadT<=0` and the mouse (world coordinates) is strictly inside `BOUNDS` (l12 r948 t22 b538). At alpha .75: cyan 1-px ticks from ±3 to ±8 on both axes, and a centre `rect(x-1,y-1,2,2,'#e8ffe6')`.
8. `drawDamageNumbers()` (still in world space); `ctx.restore()`.
9. Screen space: `adaptiveMarkers()`, `drawArenaHUD()`, `drawExpansionHUD()` (empty), `drawCircuitHUD()`, `drawTouch()`, `arcadeHUD()` (DOM rule card and context prompt).
10. Solo Wars of Geometry practice in play: text `ROOM TEST / SCORES NOT SAVED`, `bold 9px "Courier New"`, `#83a6c0`, centred at `(view.cx, view.h-view.safe.b-14)`.
11. Flash: if `fx && state.flash>0`, a full-screen `rect(0,0,view.w,view.h,'#dfffe6')` at alpha `min(.28, flash*1.4)*dv('fx.flash',1)`.

### 3.3 Camera and view (973-1006, 7381-7445)

- `view={w,h,dpr,scale,rotation,portrait,cx,cy,safe:{t,r,b,l}}`, plus `cameraX`, `cameraY`, `turnProgress`.
- `syncViewport`: `w,h` = visualViewport size (rounded, ≥1). `dpr=min(devicePixelRatio||1, 2, sqrt(2e6/(w*h)))`, which caps the backing store at about 2 megapixels. The canvas buffer is `round(w*dpr) x round(h*dpr)`, with `imageSmoothingEnabled=false`. Safe insets come from the `#safeProbe` padding (`env(safe-area-inset-*)`). A size change clears held inputs. Triggers: resize, visualViewport resize and scroll, orientationchange (plus a 150 ms retry), and fullscreen change.
- Camera choice per screen axis: `cameraAxis()` is 'portrait' if `h>w`. `cameraMode()` is the saved choice, else 'near' in portrait and 'all' in landscape. It is saved in localStorage `bmbp-camera-v1` as `{portrait:'all'|'near'|null, landscape:…}`, device-local and never networked.
- `cameraTarget()`:
  - In 'all' mode the safe insets are ignored. `aw=w-l-r`, `ah=h-t-b`.
  - `turn = all && portrait`, and then rotation is `π/2`, otherwise 0.
  - Scale in 'all' mode: `min(aw/(turn?540:960), ah/(turn?960:540))`, using `ARENA_FRAME` 960x540 at y=10.
  - Scale in 'near' mode: `max(aw/960, ah/560, fit*1.65)` with `fit=min(aw/960,ah/560)`.
  - Focus is the local player (`coopRenderPosition(local)`) in modes play, pause, map, dev, devStep, netwait, help and classChoice; otherwise the arena centre (480,280).
  - Centre: `cameraX = all||hx>=480 ? 480 : clamp(focus.x, hx, 960-hx)`, with `hx=aw/scale/2`; Y is the same with `H=560`. Near mode is a hard follow with no smoothing, clamped at the arena edges.
- `cameraLayout(now)`:
  - When `axis:mode` changes, the pose tweens from the current pose (or snaps on the first layout) for 1000 ms. The tween is 0 ms in title mode, and whenever `prefers-reduced-motion: reduce` is set (checked live).
  - Blend is smootherstep `t³(t(6t−15)+10)`. Rotation and centre lerp linearly; scale lerps in log space.
  - Then `view.cx = left+aw/2 + screenVector(480-cameraX, 280-cameraY).x*scale`, and the same for `cy`.
  - While the turn is under way (0<t<1), the focus is kept on screen: its screen position is clamped into the safe rectangle inset by `min(24, aw*.06, ah*.06)`, and cx, cy, cameraX and cameraY are shifted to match.
- `upright(x,y,paint)`: rotates by `-view.rotation` around (x,y) so sprites and text stay screen-upright. Angles drawn inside upright add `+view.rotation`: gun aims, jeep and helicopter headings, and zombie arms.
- `toggleArenaView()` works only in play. It flips the current axis's choice, saves it, re-lays out, syncs the `#arenaView` button, reprojects the mouse through the new camera, and announces through `#a11yStatus`: 'Full portrait arena. Controls follow the screen.' / 'Full arena view.' / 'Close view follows your player.'. It is triggered by the Z key (capture listener, play only, ignored in inputs) and by the `#arenaView` button, which reads 'NEAR' when showing all and 'ALL' when near, with title 'Close view (Z)' / 'Full arena (Z)'.

### 3.4 Shake and flash

- State: `state.shake` (world units) and `state.flash` (seconds), both 0 at run start.
- Decay only in `updateEffects` (3076), which runs only in play and title: `shake=max(0,shake-dt*20)`, `flash=max(0,flash-dt)`.
- Writers (all take max with the current value unless marked set):

| Source | Shake | Flash | Line |
|---|---|---|---|
| `explode(r)` | `min(8, r/14)` | | 1059 |
| Screen wipe | set 10 | set .2 | 1139 |
| Player death | set 8 | set .13 (+`state.freeze=.12`) | 1331 |
| Vehicle hit | 4 | | 1331 |
| House phase break | 7 | | 1300 |
| House ram impact | 5 | | 3042 |
| House destroyed | set 12 | | 1320 |
| House final explosion | (explode r135 → 8) | set .2 | 3152 |
| Geometry burst (only if fx) | 3.5 large / .65 | | 533 |
| Gauntlet clear / hit | set `fx?9:0` / `fx?3:0` | | 4775, 4813 |
| Robotron EMP | 3 | | 5520 |
| Ringfall hit / blast (only if fx) | 2.5 / 4 | | 5893, 6065 |

- Draw: shake per 3.2 step 6; flash per step 11. The flash peaks at alpha .28 (wipe) or .182 (death) and fades by 1.4 per second.

### 3.5 Primitives (266-273, 3480-3482)

- `rect(x,y,w,h,c)` rounds all four values. `line(x1,y1,x2,y2,c,width=1)` rounds its end points. `ellipse(x,y,rx,ry,c)` is a true filled ellipse.
- `ring(x,y,r,c,width=2)` is a 12-segment polygon with rounded vertices. Every "circle ring" drawn with it (explosions, hazards, mine, gift, boss) is a dodecagon, which is part of the pixel look.
- `pxText(s,x,y,z=2,color=C.white,align='left',shadow=true)`:
  - Uppercases the text. Width is `(len*6-1)*z`. Centre or right alignment subtracts the width (or half of it), then rounds x and y.
  - The shadow is drawn first at (+z,+z) in `#050c13`. Each glyph is 5x7 cells of size z with an advance of 6z. Missing glyphs, including space, leave a blank advance.
  - z may be fractional (1.05, 1.5/scale, …).
- `fittedText(label,x,y,maxWidth,size=2,color=white,align='center')`: `z=min(size, maxWidth/max(1,textWidth(label,1)))`.
- `makeSprite(rows,pal)`: one canvas pixel per character, and characters missing from the palette stay transparent.
- `registerSprite(name,pal)`: `[frame0=BODY, frame1=BODY rows 0-13 + the four alternate leg rows at 281]`, plus `name+'White'` (BODY with every palette key set to `#fbffdf`). Registered names: player, grunt, runner, gunner, zombie, zrunner, zbrute.
- Prize icons are re-centred into 16x16 cells (315-317). Cash, gold and heart keep their own sizes.

### 3.6 Surroundings and floor

- `drawSurround()` (screen space, whole canvas):
  - Halo → `hSurround()`; Robotron `#070b15`; Tilt `#0b181e`; Gauntlet `#111a16`; Geometry `#02040d`.
  - Otherwise (data rooms and X rooms) a `#10212c` fill, then a checker of `tile=max(24, round(32*view.scale))` px squares (size tile−1), alternating `#162832`/`#142630` by `(col+row)%2`, each with a 2x2 `#304750` dot at (+3,+3).
- `floorCanvas` (960x560), painted by `makeFloor(theme)` (323-336) and `paintRoomFloor()` (2733-2750) on room entry. It contains a seeded tile field (LCG seed 58291), scratches, service lanes, the central emblem (BMBP/TELEVISION, `$$`/TAKE IT ALL, 08/THE HOUSE, DEAD/AIR), walls, signs and corner cabinets. The texts are verbatim at 327 and 333.
- `drawExtendedFloor()` (7471):
  - Palette `[fill, line]` by room: tilt `['#153b39','#73baad']`, robotron `['#000208','#ff524c']`, halo `['#273c35','#728e7b']`, gauntlet `['#272b29','#8c8970']`, geometry `['#020815','#17657c']`, `room==='vault'` `['#343a32','#aa9958']`, else `['#2c3e43','#557b7b']`.
  - Clip with the even-odd rule: (−960,−560,2880,1680) minus the inner (72,82,816,395). Fill the clip with `fill`.
  - Unless Robotron: a grid (cell 32 in the Gauntlet, else 40) over x 0..960 and y 10..550, `lineWidth .6`, alpha .5 in Geometry and .18 otherwise, colour `line`.
  - Border `strokeRect(3,13,954,534)` width 3 in `line`.
  - Per door, in its local frame: `fillRect(-32,-7,64,15,fill)`; a bar `(-28,-2,56,4)` in `#7cf4c5` if the door is an open exit, else `line`; when open, a spill `(-30,2,60,14)` at alpha .2.
  - It is also used by the Gauntlet (5096) and Robotron (5713) worlds.

### 3.7 Doors (3163, updated in 3076)

- `doors` (339): side 0 top `(480,16,a=0)`, 1 right `(954,280,π/2)`, 2 bottom `(480,544,π)`, 3 left `(6,280,−π/2)`. Local +y points into the arena. Each door holds `open` (0..1), `timer` and `warn`.
- Update: `timer` and `warn` count down. `target = timer>0 || hasOpenDoor(i) ? 1 : 0`; `open += (target-open)*min(1,dt*9)`.
- An enemy arriving through a door (a spawn without a `placement`) sets `timer=.8` and `warn=.35` (1069). `warn` only colours the lights; only `timer` (or an open exit) opens the panels.
- Light colour `col`:

| Door state | Colour |
|---|---|
| Open exit, route or return | `C.cyan` |
| Open exit to a secret room | `#d2a2ef` |
| Enemy arriving (`timer>0` or `warn>0`) | `C.pink` |
| Idle | `#d3b355` |

- Art (local frame):
  - Frame `(-51,-25,102,51,'#0a1720')`, `(-49,-23,98,47,'#50646a')`, `(-44,-20,88,39,'#071017')`.
  - Clip to the opening. Two panels slide: the left one at `x=-43-42*open`, the right one at `x=42*open`. Each panel is 43x37 `#3b4c58` with a top highlight and four slats at y −11, −4, 3 and 10, plus a 3-px `col` strip on its inner edge.
  - Twelve hazard stripes along the bottom (y 20, h5) and top (y −25, h4), alternating `#b7a45a` with dark.
  - Side lamps `(-49,-15,3,28)` and `(46,-15,3,28)` in `col`.
  - If `open>.3`, a floor spill `(-43,24,86,17)` at alpha .15: cyan for an exit, pink otherwise.
  - Four corner bolts.

### 3.8 Units: player, grunt, runner, gunner (`drawUnit`, 3165-3170)

Order inside `drawUnit(u,kind)`:
1. Player whose roll is active (`rollT>0`, alive) → `drawTacticalRoll` and return.
   - Colour `#29dac9` in Paint, the co-op colour in co-op, else `#ffcf32`.
   - Three trailing ellipses (13x10) behind the body along `rollAim`: at −30 alpha .12, −20 alpha .24, −10 alpha .36 (the nearest is the brightest; loop `i=3..1`, alpha `.12*(4-i)`, x `-i*10`).
   - The frame is rotated by `rollAim` only, with no `+view.rotation`, although it is drawn inside `upright` (see Verifier additions, bug V2).
   - Body ellipse 14x11 spinning `(1-rollT/.38)*1.5` turns, outline `#11172b` width 3.
   - Head circle r6 `#ffe2a8` at (5,−5); a swoosh arc r19 from .2 to 4.8 rad in `#fff8cf` width 2.
2. Player with `p.vehicle` → `drawPlayerVehicle()` and return.
3. Shadow `ellipse(x, y+12, player?17:16, 6, '#08151d78')`, drawn for every kind, including vehicles, zombies and mines.
4. Player only:
   - `drawTimedProtection(ctx,p)`.
   - Foot ring: ellipse stroke (x, y+11, 19, 8) width 2, cyan if `shield>0`, else `#62d4c177`.
   - If `p.deadT>0`, return.
   - Shield bubble when `shield>0`: alpha .16 ellipse (x, y−3, 25, 29) cyan; `ring(x,y-3,27,'#82ffe677',2)`; three 4x4 `#b9fff0` dots orbiting at radius 27 at angle `clock*2.7+i*2π/3`.
   - Hit-grace blink: if `p.invuln>0 && timedProtection(p)<=0 && floor(clock*18)%2===0`, return. The body is hidden every other 1/18 s, a 9 Hz blink.
5. Dispatch: kind in `VEHICLE_TYPES` → `drawVehicle(u)`; kind starts with 'z' → `drawZombie`; `'mine'` → `drawMine`.
6. Humanoid:
   - `aiming = (player ? p.aim : u.aim||0) + view.rotation`.
   - `moving = player ? p.moving : true`; `bob = moving && sin(u.walk*1.9)>.2 ? 1 : 0`; `frame = moving ? floor(u.walk)%2 : 0`.
   - `walk` grows by `dt*13` for the moving player, `dt*speed*.16` for enemies and `dt*10` for the demo player.
   - Gun behind the body if `sin(aiming)<0`, in front otherwise. Only the player and the gunner have one, via `drawActorGun`, at `(x+cos(aiming)*8, y-2+sin(aiming)*8)`. Colour is `WEAPONS[p.weapon].color` for the player and `#bd87de` for the gunner.
   - Player muzzle flash: `p.fireT > WEAPONS[w].rate/(1+bonusValue('rate'))/specializationScale(w) - .03`, which is true for the first 0.03 s after a shot.
   - Sprite: `u.hit>0 ? spriteCache[kind+'White'] : spriteCache[kind][frame]`, drawn at `(x-16, y-22-bob, 32, 36)`. Hit flash lasts .08 s on enemies (1254).
   - Grunt: a club at (x+15, y−1) rotated `-.32+sin(walk)*.26`, with rects `(-2,-17,6,22,'#09191e')`, `(-1,-16,4,18,'#846d48')`, `(-2,-17,6,7,'#aaa085')` and `(-1,-18,4,2,'#e0c39a')`.
   - Runner: fists `(x-17,y-4,4,6,'#9e3d4c')` and `(x+13,y-4,4,6,'#c06959')`.
   - Player marker: a cyan pip `(x-2,y-33,4,3)` + `(x-1,y-30,2,2)`. In solo, when `state.t<8` or in the demo, `P1` is drawn at size 1, cyan, at y−44.
   - Enemy health bar when `maxHp>1 && hp<maxHp`: `(x-13,y-30,26,3,'#111b26')`, filled with pink `26*hp/maxHp`.

### 3.9 Guns (3164, 3172-3193)

- `drawGun(x,y,a,color,muzzle,long)`, rotated to `a`:
  - Outline `(-5,-5, long?34:28, 10, '#08131c')`; barrel `(0,-4, long?24:20, 7, '#798e8d')`; highlight `(2,-4, long?22:16, 2, '#ced8be')`; `(1,1,10,3,'#405760')`; colour stripe `(3,-3,6,4,color)`; muzzle block `(long?23:19, -3, 5, 6, '#1a2a35')`; grip `(-1,3,5,6,'#182a35')`.
  - Flash: `(long?28:24, -4, 6, 8, gold)` + `(long?34:30, -2, 5, 4, '#fff6ca')`.
- `drawActorGun`: a player holding `minigun` or `flame` uses `drawHeavyGun`, anyone else `drawGun`.
- `drawHeavyGun`:
  - Minigun: three barrels, with the lit barrel `floor(clock*35)%3` in `#e6dcab` and the others `#82968c`. Flash rects `#ffc76c`, `#fff1bd`, `#ffffff`.
  - Flame thrower: tank, nozzle and hose (two 4-wide lines). Flash `#ff8c41` + `#ffe7a1`.
  - Verbatim geometry at 3179-3191.

### 3.10 Vehicles (3171, 3194-3267)

- Tank (`drawTank`):
  - Upright body, not rotated by heading.
  - Two treads at x±20−6, 16x44 outer and 12x42 inner, each with seven track links scrolling by `s=floor(walk)%2*3`.
  - Hull `#664936`/`#a67544`, or `#ffffd4` when hit; turret deck and hatch.
  - Long gun `drawGun(x,y-1,u.aim+rot,gold,u.shootT<.08,true)`, the same test for enemy and friendly tanks, so the player's tank never flashes (V1). Pink tail lights at x−14 and x+12.
  - Health bar when `hp<maxHp`: `(x-23,y-29,46,4,'#0c1720')`, filled gold.
- Jeep (`drawJeep`):
  - Shadow ellipse (x, y+14, 28, 9, `#050f188c`). Body rotated `heading+rot+π/2`, so the art points up.
  - Base colour `#fff6c2` when hit, else `#549277` if friendly, else `#77754c`. Light colour `#a6d5a3` friendly or `#b6b176` enemy.
  - Four wheels, cabin, roll bar, driver, spare tyre, headlights and grille. Tail lights cyan if friendly, pink if enemy.
  - The turret aims independently: `drawGun(x,y-2,aim+rot,pink, friendly?u.flash>0:u.shootT<.08, true)`.
- Helicopter (`drawHelicopter`):
  - Body rotated `heading+rot` (art points right) and bobbing by `sin(clock*5+seed)*2`, drawn at y−7. Shadow ellipse (x, y+17, 31, 10, `#050e1766`).
  - Tail boom, cockpit and two skids. The main rotor spins at `clock*39` rad/s: a 60x6 blur at alpha .25, then the blade at .85.
  - Muzzle flash at `(x+cos a*25, y+sin a*25−5)` when `friendly?flash>0:shootT<.08`.
- `drawVehicle(u,friendly)`:
  - Draws the body, then overlays one of three ways:
    - Board prompt, for an enemy with `claimable` set:
      - A cyan ellipse at alpha .16 (x, y+13, 33, 16).
      - `ring(x,y,29+sin(clock*5)*2,cyan,2)`.
      - A plate `(x-24,y-47,48,13,'#07211fed')` with `BOARD` in cyan at y−44.
      - Seconds left `ceil(claimT)+'S'` in `#b6ffdb` at y+38.
    - Health bar, for an enemy that is not a tank, not claimable, and has `hp<maxHp`: `(x-22,y-42,44,3,'#0b1822')`, filled gold.
    - Friendly marks:
      - `ring(x,y+8,28,'#72ebca99',2)`.
      - `P1` in solo at y−44.
      - An armour pip `(x-5,y+33,10,5,'#18382f')`, with an inner cyan `(x-4,y+34,8,3)` if `hp>0`.
- `drawPlayerVehicle()`:
  - Returns if the player has no vehicle or `deadT>0`.
  - Writes `v.x=p.x; v.y=p.y; v.aim=p.aim; v.walk=p.walk`. That is a state write from inside render.
  - Calls `drawTimedProtection`.
  - Hit grace: if `invuln>0` with no timed protection and `floor(clock*15)%2===0`, draws at alpha .7. The vehicle dims at 7.5 Hz rather than vanishing.
  - `drawVehicle(v,true)`.
- Timed protection (`drawTimedProtection`, 1193):
  - Centre `(q.x, q.y + (vehicle ? -5 : -3))`. Radius 44 in a helicopter, 37 in another vehicle, 29 on foot (25 in the neon Geometry style, with additive blending).
  - Each arc: a disc at alpha .07, an outline at alpha .28 width 1, then the remaining-time arc at alpha .95 width 2.5, running clockwise from 12 o'clock.
  - Vehicle-entry arc: cyan, radius +5 when the pickup arc also shows, max `entryInvulnMax||1.5` s.
  - Pickup arc: gold, max `invulnerabilityMax||6`, with four `#ffe9a8` stars (r3.4) on the ring rotating at `clock*.9` if `fx`, else still.

### 3.11 Zombies (3268-3283)

- `size = 1.15` for `zbrute`, else 1.
- Shadow ellipse (x, y+12, big?19:16, 6, `#07151b8c`). This is in addition to `drawUnit`'s shadow.
- Bob when `sin(walk*1.5)>0`. Sprite at `(x-16*size, y-22*size-bob, 32*size, 36*size)`.
- Arms: `a=(u.aim||atan2(p-u))+rot`. Two arms from `(x±13*size, y-9*size)`, each 10 long: a dark line `#25372b` width 6, then width 4 in `#acb27a` (brute) or `#929e6c`, then a 4x4 hand `#c1c78e` at 11 along.
- Face: eyes `#ffe09a` at (x−3, y−17·size) and (x+5, y−17·size); mouth `(x-1,y-12*size,6,2,'#45392f')`.
- Brute extras: shoulders `#85966b` and belt `#463f32`.
- Health bar when `hp<maxHp && maxHp>2`: `(x-14,y-32,28,3,'#101c21')`, filled `#b4d877`.

### 3.12 Mines (3309)

- `blink = floor(clock*(mineT>=0 ? 14 : 4))%2`. Idle is a 2 Hz blink, armed a 7 Hz blink. The mine arms at distance <85, with `mineT=.9`.
- Body: a cross `#252633`, plate `#9a5b82`, inner `#554457`, and a 6x6 core that is pink when lit, else `#f5cca3`. Four studs `#c4b6b6` at radius 13.
- Armed: `ring(x,y,60,'#f57a9c88',2)` and a size-2 pink `!` at y−25. The blast hurts within 62 (see 12).

### 3.13 The House (`drawBoss`, 3310-3409)

- Variables: `rage=phase>=2`, `wreck=phase===3`, `info=HOUSE_PHASES[phase-1]`.
- Colours:

| | Normal | Rage (phase 2) | Wreck (phase 3) | Hit |
|---|---|---|---|---|
| Body | `#af9862` | `#976954` | `#584b4a` | `#dcc597` |
| Edge | `#efcf88` | `#df9e75` | `#ac8270` | |

- Shadow ellipse (x, y+48, 81, 22, `#030c1499`). If `b.dead`, skip the rest when `floor(clock*16)%3===0` (a death flicker).
- Treads at `x±58−13`, 30x106. Thirteen links scroll by `floor(b.t*(wreck?31:24))%7`. When wrecked, links 6-9 on the right side are missing.
- Hull 110x102 with an edge trim. The screen is `#243435` / `#060f17` / `(rage? #402936,#623742 : #253d3a,#355047)`.
- Face (not wreck): eyes in `rage? pink : #baf2b1`, brows, a teeth bar, and scanlines `#071b232a` every 4 px.
- Nameplate: `upright` text `HOUSE`, `BREACH` or `CORE` in the edge colour at y+25.
- Cannons at `x±51, y+14`:
  - Phase 1: working long guns aimed at the local `p`, `atan2(p.y-b.y-14, p.x-b.x-side*51)`. Muzzle flash while `.01<volleyTell<.15`.
  - Phase ≥2: broken mounts. Phase 2 only: a spinner `ring(x±48,y+14,10,'#e89070',3)` with three `#ffd1a0` dots at radius 8, angle `sweepAngle+i*2π/3`.
- Rivets at `x+{-48,45}, y+{-42,35}`; the top-right one is missing when wrecked.
- Rage damage, which stays for the rest of the fight: cracks, a torn panel, and exposed wires (3368-3375).
- Wreck: the screen is replaced by a hot core at y−10:
  - `ring 21 '#963d45' w5`, `ring 15 '#f47961' w4`.
  - Pulse ellipse `10+pulse*2` in `#ffbe75`, where `pulse=(sin(b.t*9)+1)/2`, plus white-hot rects.
  - Broken plates.
  - Flames on top at x±40, height `9+round((sin(b.t*15+side)+1)*5)`, in `#cc5743`/`#ffb966`/`#fff0a7`.
- Smoke (rage): count `wreck?5:3`.
  - Loop position `f=(b.t*(wreck?.72:.4)+i*.23)%1`.
  - Centre `x+(wreck?37:-39)+sin(i*2+f*4)*8`, `y-45-f*38`.
  - Alpha `(1-f)*(wreck?.32:.2)`; ellipse `5+f*8` by `5+f*6`.
- Phase transition (`transitionT>0`): `ring(x,y,84+sin(b.t*20)*3, info.color, 2)` at alpha .55, and `PHASE n` in `info.color` at y+68.

### 3.14 Pickups (`drawPickup`, 3410)

- Bob `round(sin(clock*4+item.bob)*3)`. When `item.t<3`, hidden while `floor(clock*9)%2===0` (a 4.5 Hz blink before expiry).
- `invulnerability` → `drawInvulnerabilityPickup`, with no shadow: a gold glow r25 at alpha .13, a 34x34 `#17252e` box with a gold 2-px border, a gold star r11, and `INVULN` at y+23.
- Shadow ellipse (x, item.y+11, 15, 5, `#0c1c2499`).
- Colour: the weapon colour, else cyan for shield and nuke, pink for heart, gold for the rest.
- Weapons, shield and nuke (framed):
  - Glow ellipse r23 at alpha .14. A 34x34 `#0a1924` box, a 2-px colour frame, and an inner 26x26 `#1e3441`.
  - Weapon: a gun icon rotated −.42 with details for spread, rocket, laser, minigun and flame (verbatim at 3410).
  - Shield: a pentagon outline (width 3) with a `#c6fce1` bar.
  - Nuke: `ring r9` + `X`.
  - Label at y+22, size 1: `ROCKET`, `FLAME`, the weapon type in capitals (`SPREAD`, `LASER`, `MINIGUN`, `RAPID`, `BLASTER`), `SHIELD`, or `WIPE` for the nuke.
- Other pickups (`ICONS[type]||ICONS.cash`) are drawn at 2x, centred. Prizes and gold sparkle while `sin(clock*4+bob)>.7`: a plus sign at (x+15, y−14), arms ±4, `#fff4b5`.

### 3.15 Sponsor gifts (`drawSponsorGift`, 3284-3297)

- Drawn only for the local owner (`gift.owner === (coop? coopLocal() : p).pid ?? 0`).
- `spec = {...BOOSTS[type], color: BONUS_TIERS[tier-1].color}`. `y = gift.y + sin(clock*3+gift.bob)*5 - 10`.
- Parts:
  - Shadow (x, gift.y+21, 25, 7).
  - A light beam: a trapezoid from (x±25, y+21) to (x±13, y−63) at alpha .12.
  - `ring(x,gift.y+17,25,color+'66',1)`.
  - A 42x42 box with ribbon, bow and inner panel. The icon is drawn with `pxText` at size 2 (size 1 for the two-character `>>`).
  - Two sparkles at `x±29, y-6+sin(clock*3±1)*12`.
- Caption panel:
  - Sizing: `font=max(1,1.5/view.scale)`, `row=max(13,15/view.scale)`, `half=max(72,34*font)`.
  - Panel: `rect(x-half,y+29,2*half,2*row+7*font+8,'#0c1924e6')`.
  - Three lines: `TIER n`, the stat name, and `bonusText(type, tiers[tier-1]*(perk G?2:1))`.
  - The text stays readable when zoomed out.

### 3.16 Warnings (`drawWarnings`, 3411-3453)

- Hazards, with `f=1-h.t/h.max`:
  - A filled ellipse r in pink at alpha `.12+f*.15`.
  - `ring(r,'#ff819f',2)`, then a shrinking `ring(max(3,r*(1-f)),'#ffb4ba',1)`.
  - A pink crosshair (±10, width 2).
  - `h.bossMark` adds an upright gold `!` at y−5.
- Enemy aim tells (`e.tell>.02`): a dashed `[6,7]` line of length 260 along `e.aim`, pink, width 2, alpha .4.
- House, only if the boss is alive, the phase is 'boss' and `transitionT<=0`:
  - Phase 1 volley (`volleyTell>0`): dashed `[5,8]` lines of length 430 from each `aimLocks[i]` at `lock.angle`, in `#edba73`, width 2, alpha .48. The volley itself fires three shots per lock at offsets −.14, 0 and .14 rad (2972).
  - Phase 2: two sweep bars at `sweepAngle` and `+π`, from r68 to r105, in `#f69b8b`, width 3, alpha .42.
  - Ram (`tell>0`):
    - The target point is `b.chargeEnd||houseChargeEnd(b)`, clamped to the box x 137..823, y 135..397, max travel 316.2.
    - A 104-wide lane at alpha .18, a dashed `[12,9]` centre line at alpha .85, and `RAM` at the end point.
  - Core pulse (`coreTell>0`):
    - Radius `83+sin(clock*13)*3`, half-gap `TAU/18*1.5` = `π/6` (1.5 slot widths). Everything below is at alpha .8.
    - Two pink `#ff819f` arcs, width 3, from `a+π/6` to `a+π−π/6` for `a` = `gapAngle` and `gapAngle+π`.
    - Cyan gap markers, width 3, from r−6 to r+35 at those two angles.
    - Upright `PULSE` in pink, size 1, at y+76. The pulse (2979-2987) has 18 slots of 20° and skips three slots per gap (the gap slot and one either side: i = 0, 1, 17 and 8, 9, 10), so it fires 12 `core` bullets at speed 155.

### 3.17 Shots (`drawShots`, 3454-3455)

- Player bullets: `len` 29 for laser, 14 for rocket, else 12; `unit=norm(vx,vy)`.
  - `tossed` (perk B throw): spins `angle+clock*12`; a 22x8 bar in the thrown weapon's colour (else gold) and a 7x5 `#b7c9bc` grip.
  - `laser`: three stacked lines from tail to head, `#61ccef55` at width `8r/3`, `#74ebf1` at `4r/3`, `#eaffec` at `2r/3`, with `r=b.r||3`.
  - `rocket`: rotated body `#0e1a24`/`#e3dab2`, nose `#e0834f`, gold exhaust and a `#ffefb3` tip.
  - Otherwise: a dark `#1c2a31` line width 6, then width 4 in `#ff9caf` for rapid or `#f8d17b` for the rest, and a 4x4 `#ffffd4` head.
- Enemy bullets:
  - Colour `#ffbd70` for core, `#f29acc` for spiral, pink otherwise.
  - Backing ellipse `r+3` in `#0a1527`, a plus shape made of two rects, and a 4x4 `#fff0c0` centre.
  - `r` is 4, or 6 for big shots.

### 3.18 Hitscan lines, flames and burning (`drawExpansionEffects`, 3298-3307)

- `shotLines` (minigun rays, `t=max=.055`, cap 12): 1-px lines at alpha `min(.45, t/max*.45)`.
- `flames` (7 per flame shot, life .28-.43, size 5-10, cap 160):
  - `f=1-t/max`, `size=q.size*(.7+f*2.2)`, alpha `min(.78, t/.08)`.
  - Outer square `size*1.1` in `f>.7?'#a94327':'#ff773c'`; middle `size*.7` in `f>.65?'#ed7b36':'#ffc163'`; core `size*.36` in `#fff0b2` while `f<.55`.
- Burning enemies (`burnT>0`, not dead or claimable): two upright tongues at `x+{-7,+8}`, `y-8-sin(clock*17+id+i)*7`, `(−3,−4,6,10,'#f0803b')` + `(−1,−6,3,9,'#ffd27b')`.

### 3.19 Perk C pull (`drawPerkEffects`, 3456-3469)

- Only when mode is play, the perk is C, and the player is alive.
- `pullT>0` (set to `pullFlash` .16 on use):
  - `f=clamp(pullT/pullFlash)`.
  - A fill ellipse of radius `pullRange` (71.25) in `#69e3d1` at alpha `.18f`.
  - `ring(range,'#dfffe6',4)` at `.95f`, and `ring(max(8,range-5),cyan,2)` at `.65f`.
- `pullReadyT>0` (set to 2.2 when the cooldown ends, 3085):
  - `f=clamp(pullReadyT/2.2)`, `r=24+(1-f)*34+sin(clock*10)*3`.
  - `ring(r,cyan,3)` and `ring(r+9,'#dfffe6',1)` at alpha `.35+.35f`.

### 3.20 Effects (`drawEffects`, 3470-3471) and their producers

- Explosions, created by `explode(x,y,r=40,color='#ffb157')`: `{t:0, max:.48}`, with `t` counting up. The explode call also sparks `ceil(r*.45)` at speed `r*3` in its colour and `ceil(r*.14)` at speed `r*2` in `#f7e5a2`, and plays 'boom' unless quiet.
  - Normal draw: `f=t/max`, `rr=r*(.3+f*.9)`, then `ring(rr,'#f5ac62',max(2,9*(1-f)))` at alpha `1-f`. While `f<.6`, a filled ellipse `rr*.8` in `color` plus an ellipse `rr*.48` offset (−3,−3) in `#fff1b4`, at alpha `(1-f)*.9`.
  - Shock (wipe, `r=1000`, max .8, cyan): `ring(max(8,r*f), color, max(2,14*(1-f)))` at alpha `(1-f)*.7`.
- Particles (`spark`):
  - Count `round(count*dv('fx.particles',1))`. Speed is `v∈[.3,1]*speed` in a random direction, with `vy` reduced by `rnd(0,15)`.
  - Life `rnd(.16,.45)`, size 2-4, gravity 100, `vx*=.985` per step, cap 650 (oldest removed).
  - Drawn as `rect(x,y,size,size,c)` at alpha `min(1,t/.13)`.
- Floaters (`floatText(s,x,y,color=gold,size=1)`): `vy=-28`, `t=max=1.05`, cap 35, with damage numbers dropped first. Non-damage floaters are drawn upright with `pxText(text,x,y,size,color,'center')` at alpha `clamp(t/.25)`.
- Damage numbers (`floatDamage`): only when `dv('inspect.damageNumbers',false)` is on, in a solo session with dev allowed.
  - Stored as `{damage:true, t=max=.85, lane∈{0,−1,1}, stack, offset=max(12,r)+14}`, cap 20. Text is `<0.01` or the value to 2 decimals. Colour `#ffe6a1`, or `#83e7ff` for shield damage.
  - Drawn in world space: font `bold max(12,11/scale)px monospace`, stroke `#071321` width 3, alpha `clamp(t/.22)`.
  - Position `x+lane*size*4.5`, `y-offset-(max-t)*38-stack*size*1.35-|lane|*6`.
- Decals (`decal(x,y,type)`): `rot` random, `size` 5-11, cap 140 (FIFO). `type=1` is a scorch mark from hazards, mines, the player and ride explosions.

### 3.21 Touch sticks (`drawTouch`, 8917)

- Only when `touch.used` and in play.
- For each active stick (move, aim): `radius=clamp(min(w,h)*.13,38,56)`.
- `ring(t.x,t.y,radius,'#b6d9d2',1.5)` at alpha .34.
- The knob is `ring(t.x+dx*radius*.6, t.y+dy*radius*.6, 13, move?cyan:gold, 2)` at alpha .62.

### 3.22 Canvas HUD layers (arcade area, drawn by `render`)

- `drawCircuitHUD` (7244), play only:
  - Objective line at `(safe.l+12, safe.t+65+(protected?16:0))`, max width `w-l-r-78`.
  - Text: `"<stage>/9 "` (omitted in editor tests and off-route rooms) + `roomDef().short + ' / ' + arcadeObjective()`. Drawn with `fittedText` at size ≤1, cyan, left-aligned, only if `showHud` and the objective is not empty.
  - In Halo and Gauntlet, each living player on screen also gets a health bar 28 wide under them (Halo adds a shield bar).
- `drawArenaHUD` (7262), play or devStep:
  - Top anchor `top=safe.t+89(+16 if protected)`.
  - Boss bar (`showHud` and `arcadeBoss()` returns one: an X boss, the live House, or a themed boss; see V8):
    - Width `min(300,max)`, a 4-px track `#26363c` with a pink fill and dividers at 1/3 and 2/3.
    - `PHASE n/3` right-aligned, size ≤.7, pink.
  - Banner (`state.banner`):
    - Gold text of size `min(2, min(440,max)/textWidth)`, at alpha `clamp(time/.25)`.
    - Position `top` (+17 with a boss, +52 with a boss hint).
    - The arcade wrapper of `announce` caps the duration at 2.2 s and drops the subtitle (7131).
  - Transition card (`phase==='transition'`):
    - A full-screen `#07101bed` fill.
    - `NEXT ON BMBP` in cyan at size 1, then the next room's short name (or `CASH OUT`) in gold at size 3.
- `adaptiveMarkers` (7278), play only: arrows at the screen edge pointing to off-screen targets.
  - Targets: co-op teammates (P n, their colour), exits (`EXIT` cyan / `SECRET` pink), gifts during intermission (`GIFT`), room targets (relays, `EVAC`, `HUMAN`, `BALL`, `TARGET`, `SEAL`), and `!` for `hZealot`, `hHunter`, `tEngine`, `gWarden`, or for every remaining enemy when ≤3 remain (V8).
  - Sorted by priority, then distance.
  - Placement: clamped to `[safe.l+27, w-safe.r-27] x [safe.t+122, h-safe.b-90]`, skipped when within 37 px of an earlier marker, at most 6 markers.
  - Look: a chevron (1.5 px) plus a `bold 8px "Courier New"` label 14 px below.

### 3.23 DOM HUD (`updateHUD`, 3509-3523) and wrappers

Helpers: `hudText(el,text)` writes only when `textContent` differs, then drops that element's HTML cache. `hudHTML(id,html)` writes only when the cached HTML differs (WeakMap). `hudHidden(el,bool)` writes only on change.

Base `updateHUD(force)`:
1. `refreshBonusHUD()`: `#hudBonusSummary`='BONUSES · n' (the local player's `bonusCount`); `#hudBonusTotals` = one row per BOOSTS stat, with the stat name and `bonusText(k, bonusValue(k))`.
2. `arcadeHUD()` (the rule card and context prompt, 1571); then `hHUD/rHUD/tHUD/gHUD`, which toggle the `halo-room`, `robotron-room`, `tilt-room` and `gauntlet-room` body classes.
3. Body state: toggle the `theme-perks-off` class when starting perks are disabled in this room; set `data-mode=state.mode`; toggle the `show-touch-hint` class while `clock<touchHintUntil` (perk choice + 6 s) and in play.
4. Visible fields (compact HUD, top-left):

| Field | Rule |
|---|---|
| `#compactScore` | `money(score)` + (mult>1 ? ` ×mult` : '') |
| `#compactProtection` | Hidden if `lives<=0`, `deadT>0`, or both timers are 0. `data-kind` is `pickup` if pickup time is left, else `vehicle`. Text `INVULNERABLE / 4.3s` or `VEHICLE SAFE / 1.2s`, using `ceil(sec*10-1e-6)/10` to one decimal. The pickup wins when both are running. |
| `#compactLives` | `state.lives`; `aria-label` "n lives" (Halo adds health and shield) |
| `#compactWeapon` | Unless Halo guns are active on foot: in a vehicle `LABEL / ns` (JEEP, HUEY, TANK; ttl rounded up); otherwise `specialWeaponLabel()` (470) + perk B `' / STORED NAME'`. Colour cyan in a vehicle, else the weapon colour. Paint's `inkHUD` overrides it at the end. |
| `#exitVehicle` | Hidden unless in a vehicle; the arcade wrapper recomputes it |
| `#touchPulse` | `disabled=!canUsePerkAction()`. Label: `PERKS OFF`, A `USE WIPE`, B `THROW + SWAP`, C `ceil(pullCD)+'s'` or `PULL`, D `INFINITE`, E `TRIPLE`, F `SPECIALIST`, G `GIFTS ×2`, H `rollCD.toFixed(1)+'s'` or `ROLL`, else `PERK`. `aria-label` strings are listed verbatim in Verifier additions V6 |
| `#titleBest` | `money(best)` (visible on the title screen) |

5. Hidden legacy fields: `.hud`, `.broadcast-bar` and `.toolbar` are `display:none!important` (css:responsive-layout.css:6), so the following are written but never seen. Here `demo = mode==='title' || (mode==='help' && howReturn==='title')`, and in demo score is 0, lives 3 and the weapon is blaster.

| Field | Rule |
|---|---|
| `#lives` | Only when lives change or `force`: `max(3,min(5,lives))` life icons (spent ones marked `.spent`) + `+n` above 5 |
| `#lifeLabel` | `n LIFE` or `n LIVES` |
| `#score` | `'$'` + score padded to 6 digits, with commas |
| `#multiLabel` | `×n CASH` or '' |
| `#weapon` | Weapon name (not in Paint) |
| `#ammo` | `∞`, or `ceil(weaponT)+'s'` |
| `#weaponMeter` | width `max(0,weaponT)/(weaponMax||BASE_WEAPON_SECONDS)*100%` (`BASE_WEAPON_SECONDS=7`, 360); 100% for blaster, perk D or demo; background in the weapon colour |
| `#bombsLabel` | Perk status: `STARTING PERKS OFF`, `WIPE n/cap`, `STORED: NAME` or `STORED: EMPTY`, `PULL: x.xs` or `PULL: READY`, `NO TIME LIMIT`, `SPECIALS n/3`, `SPECIALIST / LV n`, `GIFTS ×2`, `ROLL / INVULNERABLE` or `ROLL: x.xs` or `ROLL: READY`, `CHOOSE A PERK` |
| `#roundLabel` / `#round` | `room==='vault'`: `BONUS` / `ceil(bonusT)+'s'`. `room==='boss'`: `GRAND PRIZE` / `FINAL`. Else `ROUND` / `'0'+escapeHTML(round+1)+'<span …> / MAP</span>'` (the escape is tested in legacy/tests/fixes.spec.mjs:47) |
| `#routePit`, `#routeVault`, `#routeBoss` | `route-segment` + active/done, by legacy room ids |
| `#timer` | `mm:ss` of `state.t` (0 in demo) |
| `#airLabel` | `PAUSED` in pause or help, `OFF AIR` at the end, else `ON AIR` |
| `#caption` | `state.caption` while `captionT>0`, else the default caption (see 5) |
| `#pauseBtn` | `disabled` unless in play or pause |

6. `if(isPaint()) inkHUD()`.

Wrappers, outermost first: editor (9352: `roomEditorHUD()`), refine (7672: `gChoiceUI()`, `syncBossHint()`), arcade (7176), co-op (4615: `coopUpdateTeam()`), base.
- Arcade wrapper (runs after the base):
  - `#exitVehicle` becomes the room action button:
    - Label `EXIT` in a vehicle, otherwise `xActionLabel()` (X rooms), `PLASMA`/`FRAG` (Halo), `EMP` (Robotron), `LAUNCH` / `COOL ns` / `MAGNET` (Tilt), `POTION` (Gauntlet). Halo, Robotron and Gauntlet append the item count.
    - Visible only when usable; disabled unless in play, alive and with lives left; aria labels at 7189 (verbatim in V6). Usable means: always in X, Halo, Robotron, Tilt and Gauntlet rooms; only in a vehicle elsewhere.
  - Halo guns: `#compactWeapon` shows `SHORT / ammo|RELOAD|COOLING|CHARGING|∞` (perk E lists all guns, perk F adds `LV n`) and becomes a tappable button.
  - `#openMap` hidden unless an exit portal is open.
- `syncBossHint` (7239): `#bossHint` text = `arcadeBossHint()` in play or devStep, hidden when empty, class `protected` while timed protection is active.

### 3.24 Settings and sound (3524-3525, 8849, 9359-9361)

- `syncSettings()`:
  - Checkboxes `#geoGlow`, `#showHud`, `#touchAuto`, `#autoFullscreen`.
  - Body class `hide-hud` when `!showHud` (hides the compact HUD via CSS, and the canvas objective line and boss bar via `showHud`).
  - Body class `no-crt` when `!crt` (hides the `.scanlines` overlay: a 3-px repeating gradient at opacity .2, .12 on touch).
  - `#crtBtn[aria-pressed]=crt`, `#soundBtn[aria-pressed]=!muted`, `#soundText`=`SOUND ON` or `SOUND OFF`.
  - `audio.setVolume()`, where the master gain is `muted?0:volume*.58`; then `save()`.
- `toggleSound()`: `audio.init()`; flip `muted`; `syncSettings()`; if now muted, `audio.stopVoice()`.
- Other listeners (8849, 9359-9361):
  - `#crtBtn` flips `crt` and syncs.
  - The volume sliders set `volume`, `musicVolume` and `announcerVolume` (0-100 → 0-1) and save.
  - `#effects` sets `fx` and saves; there is no sync.
  - `#geoGlow` saves.
  - `#touchAuto` sets the value, calls `setInputMode` (updates the `#touchHint` text) and saves.
  - `#showHud` sets the value and syncs.
  - `#autoFullscreen` sets the value, saves, and enters fullscreen immediately if turned on.
- Boot: `$('effects').checked=fx`; sliders from the saved values (33); `syncSettings(); updateHUD(true)` (9362).
- The menus area moves these controls into the Settings dialog (Audio, Display and Controls tabs, 8532-8550) and relabels them.

### 3.25 Pause, resume and help (3526-3530, wrappers 4608-4614)

- `pauseGame()`, only from play:
  - `refreshBoostPanel()` fills `#runBoosts`.
  - `#pauseNote` = `roomDef().name + ' · ' + (combat with an encounter ? (closed ? 'Clear the remaining enemies.' : incomingSeconds()+' seconds of arrivals left.') + ' · ' : '') + (clue ? 'Secret: '+clue : challenge)`.
  - `state.mode='pause'`; `clearInputs()`; `audio.stopVoice()`; `setOverlay('pauseOverlay')`; focus `#resumeBtn`; `updateHUD(true)`.
- `resumeGame()`, only from pause: `mode='play'`; `clearInputs()`; `audio.init()`; `setOverlay(null)`; focus the canvas; `updateHUD(true)`.
- `togglePause()`: play → pause, pause → resume, map → `closeMap()`.
- `openHow()`: `howReturn=state.mode`; remember the focused element; if in play, `clearInputs()`; `mode='help'`; `audio.stopVoice()`; `setOverlay('howOverlay')`; focus `#closeHowBtn`; `updateHUD(true)`.
- `closeHow()`: `mode=howReturn`; overlay `titleOverlay` if coming from title, `pauseOverlay` if from pause, else none; restore focus; `updateHUD(true)`.
- `setOverlay(name)`: sets `body[data-mode]`; `audio.music(mode==='play')`; shows only the named overlay; shows `#touchPulse` in touch play. It is wrapped by menus (menuSync, focus trap, inert canvas) and by the editor.
- While paused, `update()` returns early, so all simulation timers stop. `render()` and `clock` keep running, so blinks and rotors still animate.
- Co-op wrappers:
  - Pause, host: runs the base, then `#pauseHeading`='TEAM PAUSED' and `#pauseNote`='The whole team is paused. Keep this tab open.'.
  - Pause, client: only from play; sets `coop.localMenu='pause'`, runs the base, then `#pauseHeading`='SETTINGS' and `#pauseNote`='The game is still live. Your player can be hit while this menu is open.'. `#restartBtn` is hidden for the client. `#coopLeaveGame.hidden=false` is set for host and client, but the menus rebuild forces `style.display='none'` on it (8566), so it never shows; the menu's 'Main menu' button is the visible way out.
  - Resume, help open and help close keep `coop.localMenu` in step for clients.
  - Leaving co-op resets the heading to 'BROADCAST PAUSED' (3956).
- Tab hidden: `clearInputs()` and, if in play, `pauseGame()` (8883). Window blur: `clearInputs()` (8882).

## 4. Data tables

- Verbatim sprite and glyph data: `FONT` (266, 969), `BODY` + leg frame (274, 281), human palettes (275-278), `ICONS` (292-299), `prizePalette` + `prizePixels` (301-312), zombie palettes (318-320).
- Verbatim drawing geometry (copy as is): doors 3163, guns 3164 and 3176-3193, units 3165-3170, tank 3171, jeep 3212-3232, helicopter 3238-3260, zombie 3269-3282, gift 3285-3296, mine 3309, House 3311-3408, pickups 3410, rockets and tossed guns 3454, roll 1159-1170, protection 1189-1216.

| Table | Values |
|---|---|
| `WEAPONS` colour / rate (342) | minigun `#f5eca0` .042; flame `#ff9956` .075; blaster cyan .105; spread gold .18; rocket `#ff9d62` .24; laser `#90e7fa` .073; rapid pink .052 |
| `BOOSTS` icon / name (941-948) | damage `+` DAMAGE; rate `>` FIRE RATE; ammo `T` GUN TIME; speed `>>` MOVE SPEED; prize `$` PRIZES; specialization `W` SPECIALIST; luck `?` LUCK; magnet `O` PULL RANGE. All base colours are `#ffffff`; the tier colour replaces them. |
| `BOOSTS` stat labels (bonus panel) | Damage, Fire rate, Weapon duration, Movement speed, Prize value, Weapon specialization, Luck, Item pull range |
| `bonusText` | ammo `+x.xs`; luck `+n`; else `+p%` (up to 2 decimals) |
| `BONUS_TIERS` colours | 1 `#ffffff`, 2 `#66e58a`, 3 `#69a9ff`, 4 `#ffad55`, 5 `#ff6666` |
| `HOUSE_PHASES` colour | 1 `#f4cf61` ARMORED, 2 `#f29c79` BREACHED, 3 `#ff7188` MELTDOWN |
| `VEHICLE_STATS.label` | jeep `JEEP`, helicopter `HUEY`, tank `TANK` |
| Co-op player colours (5) | `#6ef1d2`, `#ff91ba`, `#9fbdff`, `#ffd766` |
| Tactical roll | `.38` s duration, `3` s cooldown |
| Protection | pickup 6 s, vehicle entry 1.5 s |
| Blink rates | on-foot hit grace 9 Hz hide; vehicle grace 7.5 Hz dim to .7; pickup expiry (<3 s) 4.5 Hz hide; mine 2 Hz idle / 7 Hz armed; dead House hides 1 frame in 3 at 16 Hz |
| Animation speeds (per second of `clock`) | shield dots 2.7 rad; rotor 39 rad; heli bob 5 rad (±2 px); pickup bob 4 rad (±3); gift bob 3 rad (±5); board ring 5 rad (±2); protection stars .9 rad (fx only); minigun barrel 35 cycles; burning tongues 17 rad; pull-ready ring 10 rad (±3); core-pulse ring 13 rad (±3); exit arrow pulse 4 rad |
| Camera | tween 1000 ms smootherstep, near zoom ≥1.65×fit, turn margin `min(24, 6%)`, dpr cap 2 and about 2 MP |
| Effect caps | particles 650, floaters 35 (damage 20), decals 140, flames 160, shotLines 12, markers 6 |

## 5. Player-facing text

- Canvas:

| Where | Text |
|---|---|
| Units and vehicles | `P1`, `BOARD`, `NS` |
| House | `HOUSE`, `BREACH`, `CORE`, `PHASE n`, `RAM`, `PULSE`, `!` |
| Mine | `!` |
| Pickups | `ROCKET`, `FLAME`, `SPREAD`, `LASER`, `MINIGUN`, `RAPID`, `BLASTER`, `SHIELD`, `WIPE`, `X`, `INVULN` |
| Gifts | `TIER n`, stat name, bonus value |
| Practice | `ROOM TEST / SCORES NOT SAVED` |
| Canvas HUD (arcade) | `NEXT ON BMBP`, `CASH OUT`, `PHASE n/3`, `EXIT`, `SECRET`, `GIFT`, `EVAC`, `HUMAN`, `BALL`, `TARGET`, `SEAL`, `Pn`, `Pn / YOU` (co-op label) |
| Floaters produced elsewhere | `EXTRA LIFE`, `SCREEN WIPE!`, `WIPE STORED`, `THROW + SWAP`, `PULL! ×n` (the `×` is not in the font), `PULL READY`, `ROLL READY`, `INVULNERABILITY ENDED`, weapon names |

- DOM HUD strings are in 3.23: compact fields, touch labels and aria labels (3519), perk status, route and round labels.
- `ON AIR`, `PAUSED` and `OFF AIR` go to hidden fields.
- Default captions (3523, hidden):
  - 'Grab the cash. Your time is running out.'
  - 'Watch the red marks. Grab the guns. Beat the House.'
  - 'The green door leads to the vault.'
  - 'Keep moving. Collect prizes. Do not get cornered.'
  - 'The cameras are rolling. Make it worth watching.'
  - 'All prizes are fictional. The glory is real.'
  - 'Stay tuned. The next prize could be yours.'
- Pause:
  - Headings: `BROADCAST PAUSED` (html:99), `TEAM PAUSED`, `SETTINGS`, `BROADCAST INTERRUPTED`.
  - Default note: 'The doors can wait.'.
  - Dynamic note, per 3.25.
  - Co-op notes, per 3.25.
- `#runBoosts` (2847):
  - Headings: perk name, `LOADOUT`, or `STARTING PERKS DISABLED`.
  - Themed-room note: 'Themed room: use its room action. Earned sponsor stats stay active.'.
  - `YOUR BONUSES · n` (plus ` · NEXT GIFT ×2` with perk G).
  - Footnote: 'Bonuses stay through lives and continues. A new run resets them.'.
  - Vehicle line: `JEEP · n armor hit left · n seconds. E or B to leave.`.
- Help: html:107-108 (the full guide), restructured by `menuBuildHelp` (8569-8595), which replaces the perk and map text and drops NEON ROOM.
- Settings labels (8537): 'Master volume', 'Music volume', 'Announcer volume', 'Screen shake + flash', 'Neon room glow', 'Show score + lives', 'Full screen on start', 'Touch auto-fire + aim assist'; 'Press M at any time to mute or unmute. These levels are saved on this device.'.
- Sound button: `SOUND ON` / `SOUND OFF`.
- Camera: `ALL` / `NEAR`, titles and announcements per 3.3; pause help text at 7464 (verbatim in V6).
- Touch hint: 'LEFT: MOVE + AUTO-FIRE   ·   RIGHT: MANUAL AIM' or 'LEFT: MOVE   ·   RIGHT: AIM + FIRE' (985).
- Canvas `aria-label`: html:33.

## 6. State

- Per run (World today): `state.shake`, `state.flash`, `state.freeze`, `state.banner{text,sub,time,max}`, `state.caption`, `state.captionT`, `state.pullT`, `state.pullReadyT`, `state.pullCD`, `state.mode`, `state.phase`, `state.t`, `state.round`, `state.score`, `state.mult`, `state.lives`, `state.nukes`, `state.bonusT`, `state.win`, `state.entrance`, `state.roomBriefing`, `state.transitionTo`, `state.perk`.
- Effect lists (World today, presentation in the rebuild; cleared on room entry at 2607 and on run reset at 1031), each with a cap:

| List | Fields |
|---|---|
| `particles` | `{x,y,vx,vy,t,max,c,size,gravity}` |
| `floaters` | `{text,x,y,vy,t,max,color,size,damage?,lane,stack,offset}` |
| `explosions` | `{x,y,r,t,max,color,shock?}` |
| `decals` | `{x,y,type,rot,size}` |
| `flames` | `{x,y,vx,vy,t,max,size,seed}` |
| `shotLines` | `{x,y,ex,ey,t,max,color}` |

- Per player, read: `x, y, aim, walk, moving, weapon, weaponT, weaponMax, weaponLevel, weaponSlots, storedWeapon, fireT, shield, invuln, invulnerabilityT, invulnerabilityMax, deadT, rollT, rollAim, rollCD, pid, bonuses, bonusCount, vehicle{type, hp, ttl, flash, hit, entryInvulnT, entryInvulnMax, heading, aim, seed}`.
- Per enemy, read: `id, type, x, y, hp, maxHp, walk, hit, aim, heading, tell, shootT, burnT, claimable, claimT, mineT, seed, dead`.
- The House, read: `x, y, phase, hit, dead, t, hp, maxHp, volleyTell, aimLocks[{x,y,angle}], sweepAngle, tell, chargeEnd, chargeDir, coreTell, gapAngle, transitionT`.
- Per room:
  - `floorCanvas`, repainted on entry.
  - `doors[i].{open,timer,warn}`; `open` eases toward its target.
  - Pickups `{type,x,y,t,max,bob}`; gifts `{type,tier,owner,x,y,bob}`; hazards `{x,y,r,t,max,bossMark}`; bullets and enemy bullets `{type,x,y,vx,vy,angle,r,weaponKind}`; `abandonedRides`.
- Local presentation only:
  - `view` and the camera pose, `cameraChoices` (localStorage `bmbp-camera-v1`), `cameraMotion`, `clock`, `hudClock`.
  - `previousLives`, `hudMarkupCache`, `howReturn`, `focusedBeforeModal`, `touchHintUntil`, `mouse`, `touch`.
  - Settings `{fx, muted, crt, showHud, touchAuto, autoFullscreen, geoGlow, volume, musicVolume, announcerVolume, best}` in localStorage `bmbp-tv-v1`.
- Survives between rooms: settings, camera choice, `best`, and the shake and flash values (not cleared on room entry). Everything visual in the arena is cleared on room entry.

## 7. Controls and input

- Keys (8850, main handler, bubble phase):
  - `Escape` / `KeyP` → `togglePause`.
  - `KeyM` → `toggleSound`.
  - `KeyQ` → `openMap`.
  - `KeyF` → `fullscreen`.
  - `Space` (play) → perk.
  - `KeyE` (play) → leave the vehicle.
  - `KeyZ` (play, capture) → camera toggle.
- Menu handler (8767, capture): when an overlay is active, `Escape` → `menuBack` (pause → resume, help → `closeHow`), `KeyP` in pause → resume, `KeyQ` in the map → close, `KeyM` → `toggleSound`, `Enter` in pause → resume.
- Gamepad: Start (9) → `togglePause` in play, and the menu default action in menus; B (1) → back; Select (8) → map.
- Buttons:
  - Pause: `#touchPause`, `#pauseBtn` (hidden).
  - Resume, help and close: `#resumeBtn`, `#howBtn`, `#pauseHowBtn`, `#closeHowBtn`, `#howX`.
  - Settings: `#soundBtn`, `#crtBtn`, `#effects`, `#geoGlow`, `#showHud`, `#touchAuto`, `#autoFullscreen`, the volume sliders.
  - Camera: `#arenaView`.
- Render reads `mouse.active/x/y` (world coordinates) for the crosshair, `touch.used/move/aim{x,y,dx,dy}` for the sticks, and `touch.used` to hide the crosshair.
- Page: tab hidden → pause; blur → clear held inputs.

## 8. Sounds and voice

- `toggleSound`: `audio.init()`; when muting, `audio.stopVoice()`. Mute sets the master gain to 0; tones, noise and voice also check `muted`.
- `pauseGame`: `audio.stopVoice()`. In co-op, the host's `audio.stopVoice` also sends a `stopVoice` event (4619).
- `resumeGame`: `audio.init()`.
- `openHow`: `audio.stopVoice()`.
- `setOverlay` and each frame: `audio.music(state.mode==='play')`, so music plays only in play.
- Rendering and HUD updates trigger no sounds. The producers of drawn effects play their own sounds (for example `explode` → 'boom' unless quiet).

## 9. Drawing: layers, colours, and fx off

- Layers, bottom to top:
  1. Screen surround.
  2. [world transform] floor canvas.
  3. Extended floor and rail.
  4. Doors.
  5. Decals.
  6. Circuit world (abandoned rides, exit arrows).
  7. Perk C rings.
  8. Warnings (hazards, tells).
  9. Pickups.
  10. Gifts.
  11. Depth-sorted actors (enemies, House, players).
  12. Shots.
  13. Hitscan lines, flames and burning.
  14. Explosions, particles, floaters.
  15. Crosshair.
  16. Damage numbers.
  17. [screen] off-screen markers.
  18. Arena HUD (boss bar, banner, transition card).
  19. Objective line.
  20. Touch sticks.
  21. Practice label.
  22. Flash.
  23. Dev debug, via the wrapper after `render`. It draws after the flash, in world space again: collision circles, ranges, ids and health.
  - The DOM (compact HUD, buttons, overlays) is above the canvas. The vignette (z 3) and scanlines (z 4) sit over the canvas.
- Colours: see 3.5-3.22 and 4.
- Effects off (`fx=false`, from Settings 'Screen shake + flash'; default `!prefers-reduced-motion`):
  - No screen shake. The `state.shake` value is still produced, except by the Geometry and Ringfall writers, which only write when `fx` is on.
  - No full-screen flash.
  - The protection stars stop rotating.
  - Themed rooms reduce their own effects (for example Geometry particle counts, Tilt trails, torch flicker, glow blur).
  - Unchanged: explosions, particles, all blinks, rotor and bobbing motion, and the 1-second camera turn (which only the OS reduced-motion preference disables).

## 10. Tuning

`dv(key,def)` returns the Dev Mode value only when Dev Mode is active in a solo session (6561).

| Key | Default | Use | Dev schema entry |
|---|---|---|---|
| `fx.shake` | 1 | shake offset multiplier (render) | 6481, tab effects, 'Screen shake strength', 0-2 step .1 × |
| `fx.flash` | 1 | flash alpha multiplier (render) | 6482, tab effects, 'Screen flash strength', 0-1 step .1 × |
| `ability.pullRange` | 71.25 (`PERK_PULL_RANGE`) | pull ring radius | 6359, tab player, group 'C · Pull', 'Pull range', 5-1200 step 5 units, 'Next use' |
| `ability.pullFlash` | .16 (`PERK_PULL_FLASH`) | pull ring fade time | 6360, same group, 'Pull flash time', .05-1 step .01 s |
| `inspect.damageNumbers` | false (code default); schema default true | damage numbers | 6496, tab diagnostics, 'Floating damage numbers' |
| `fx.particles` | 1 | spark count (producer) | 6476, tab effects, 'Explosion spark count multiplier', 0-3 step .1 × |
| `sim.speed` | 1 | frame loop step rate | 6336, tab quick, 'Game speed', .1-3 step .1 × |
| `inspect.stats`, `inspect.boxes`, `inspect.health`, `inspect.ids`, `inspect.ranges` | false | dev debug overlay | 6484-6494, tab diagnostics |
| `halo.health` / `halo.shield` / `halo.evacSeconds` | 100 / 75 / 12 | canvas HUD bars and objective (arcade) | Halo tab |

## 11. Interactions

- Calls out:
  - Rooms: `xDrawWorld`, `hDrawWorld`, `rDrawWorld`, `tDrawWorld`, `gDrawWorld`, `drawGeometryWorld`, `hSurround`, `isX`, `isHalo`, `isRobotron`, `isTilt`, `isGauntlet`, `isGeoRoom`, `isPaint`, `inkHUD`, `inkWeaponName`.
  - Arcade and entrance: `arcadeDrawEntrance`, `arcadeHUD`, `drawCircuitWorld`, `adaptiveMarkers`, `drawArenaHUD`, `drawCircuitHUD`.
  - Camera and touch: `adaptiveLayout`, `cameraDepth`, `drawTouch`.
  - Co-op: `coopDrawPlayer`, `coopLocal`.
  - Protection, perks and weapons: `drawTacticalRoll`, `drawTimedProtection`, `timedProtection`, `drawInvulnerabilityPickup`, `drawDamageNumbers`, `specialWeaponLabel`, `canUsePerkAction`, `startingPerksEnabled`, `currentPerk`, `wipeCapacity`, `specialistLevel`, `bonusText`, `bonusValue`, `specializationScale`.
  - House and portals: `houseChargeEnd`, `portalList`, `hasOpenDoor`.
  - Rooms and HUD panels: `roomDef`, `incomingSeconds`, `refreshBonusHUD`, `refreshBoostPanel`.
  - Page and audio: `setOverlay`, `clearInputs`, `closeMap`, `audio.*`, `save`, `money`, `timeString`, `escapeHTML`.
- Callers:
  - `frame` calls `render` and `updateHUD`; 46 direct `updateHUD(true)` sites.
  - Key and button handlers call pause, help and sound.
  - `menuBack` and `menuDefaultAction` call `resumeGame` and `closeHow`.
  - `visibilitychange` calls `pauseGame`.
  - `pollPadMenu` calls `togglePause`.
- The kit is reused by themed room views (call sites checked by grep; enclosing function in brackets):
  - `drawPickup`: 2367 (xDrawWorld), 5069 (gDrawPickup), 5386 (tDrawWorld), 5716 (rDrawWorld), 6212 (hDrawWorld).
  - `drawSponsorGift`: 917 (drawGeometryWorld), 1869 (inkDrawWorld), 2367 (xDrawWorld), 5120 (gDrawWorld), 5396 (tDrawWorld), 5723 (rDrawWorld), 6227 (hDrawWorld).
  - `drawShots`: only 2369 (xDrawWorld). Gauntlet, Tilt, Robotron and Halo draw their own bullets.
  - `drawExpansionEffects`: 2369, 5121, 5396, 5723. `drawEffects`: 2369, 5121, 5396, 5723, 6228.
  - `drawUnit`: 4199 (coopDrawPlayer), 5119, 5387, 5388, 5698 (rDrawPlayer), 5717. `drawTacticalRoll` is also called directly by rDrawPlayer (5697).
  - `drawPerkEffects`: 916, 1867, 2366, 5115, 5385, 5713, 6212. `drawWarnings`: 5713 only.
  - `drawExtendedFloor`: 904 (Geometry), 5096 (Gauntlet), 5376 (Tilt), 5713 (Robotron), 6202 (Halo).
  - `drawDoor`: 2370, 5397, 5724. `drawVehicle`: 2753 (abandoned rides). `fittedText`: 7249-7274 (canvas HUD).
  - The rebuild's `render/` must export these for room views.
- Globals read:
  - Canvas and camera: `ctx`, `canvas`, `view`, `adaptive`, `W`, `H`, `BOUNDS`, `C`, `clock`, `fx`.
  - World: `state`, `p`, `enemies`, `bullets`, `enemyBullets`, `pickups`, `particles`, `floaters`, `hazards`, `explosions`, `decals`, `boss`, `doors`, `flames`, `shotLines`, `sponsorGifts`, `abandonedRides`, `floorCanvas`.
  - Art and data: `spriteCache`, `ICONS`, `WEAPONS`, `BOOSTS`, `BONUS_TIERS`, `HOUSE_PHASES`, `VEHICLE_TYPES`, `VEHICLE_STATS`, `PRIZES`, `STARTING_PERKS`.
  - Session and input: `coop`, `mouse`, `touch`, `room`, `circuit`, `geoPractice`, `howReturn`.
  - Settings: `showHud`, `crt`, `muted`, `geoGlow`, `touchAuto`, `autoFullscreen`, `best`, `touchHintUntil`, `dev`.
- Globals written:
  - Mode and help: `state.mode`, `howReturn`, `focusedBeforeModal`.
  - Settings: `muted`, `crt`, `fx`, `showHud`, `touchAuto`, `autoFullscreen`, `geoGlow`, the volumes.
  - Camera: `view.*`.
  - Page: body classes (`theme-perks-off`, `show-touch-hint`, `hide-hud`, `no-crt`, `portrait-room`, `adaptive-room`, the room classes) and `body[data-mode]`.
  - Simulation state written from render: `p.vehicle.{x,y,aim,walk}` (3264). `coopDrawPlayer` temporarily reassigns the global `p` and the palette constant `C.cyan` (4198). The co-op client render wrapper temporarily moves the local player to its smoothed position (8950).
- Runtime wrappers that target this area:
  - `render`: dev (6993-6994) adds `devDrawDebug()` and an FPS count; co-op (8947-8952) swaps in the client's smoothed pose during drawing. Final = co-op(dev(base)). `coopBase.render` holds the unwrapped base but is unused.
  - `updateHUD`: co-op 4615 → arcade 7175 → refine 7671 → editor 9352 (outermost).
  - `pauseGame`, `resumeGame`, `openHow`, `closeHow`: co-op 4608-4614.
  - `setOverlay`: menus 8815 and editor 9349 (menu sync, focus, inert canvas).
  - `announce`: arcade 7130, which caps the banner at 2.2 s and drops the subtitle, so it changes what `drawArenaHUD` shows.
  - `pollPadMenu`: menus 8817, which routes Start to `pauseGame` during rule cards.

## 12. Bugs, oddities and improvements

Proven from the code:

1. **Shake and flash freeze on pause.** Decay happens only in `updateEffects`, which runs only in play and title (3090), and not during the entrance, a rule card (`roomBriefing`) or the .12 s death `freeze` (3091-3094, where `update` returns early). `render` applies `state.shake` with fresh random offsets every frame and the flash every frame. Pausing mid-shake leaves the arena jittering and tinted behind the pause, map, help and perk screens until play resumes. The same applies to any mode that stops `update`. Rebuild: presentation effects decay on presentation time and are skipped in modes that don't advance.
2. **Crash message is invisible.** The crash handler writes 'Restart the show to try again.' to `#caption`, but `.broadcast-bar` is `display:none!important`. The heading 'BROADCAST INTERRUPTED' also persists into later solo pauses; only a co-op leave resets it (3956). Resume after a crash re-enters the same broken state. Rebuild: a dedicated crash screen, per section 2.6 of the map.
3. **About 15 hidden HUD fields are rewritten about 12 times a second**: `#lives`, `#lifeLabel`, `#score`, `#multiLabel`, `#weapon`, `#ammo`, `#weaponMeter`, `#bombsLabel`, `#roundLabel`, `#round`, the route segments, `#timer`, `#airLabel`, `#caption`, `#pauseBtn`. Host captions (the game-show voice text) are therefore never shown; only captions passed through `announce` also reach `#a11yStatus`. Also:
   - `#round` prints `'0'+(round+1)`, so round 10 shows `010`.
   - The route logic uses stale room ids (pit, zombie, vault, boss).
   - Rebuild: drop the dead fields. Consider a visible host caption line or subtitle, since it fits the show and aids accessibility.
4. **Muzzle flash ignores tuning.** The player flash test (3166, 3169) recomputes `WEAPONS[w].rate/(1+rate)/specialization`. The real cooldown also divides by `dv('weapon.X.interval')` and `dv('player.fireRate')` (1348), and perk E uses the minimum slot cooldown. With Dev tuning or perk E the flash is mistimed or missing. Rebuild: the simulation emits a "fired" event, or keeps a `sinceShot` timer.
5. **Title demo contestant flickers.** The demo sets `p.invuln=999` every step (2861), and `drawUnit` hides a player with `invuln>0` every other 1/18 s, so the attract-mode contestant blinks at 9 Hz throughout.
6. **Mine warning understates the danger.** The armed ring has radius 60 (3309), but the blast hurts within 62 (2940, co-op 62), the explosion visual is r58, and the 85-unit trigger radius is never shown. Rebuild: draw the true blast radius, and optionally the trigger radius when a player is near.
7. **Practice label drifts.** `ROOM TEST / SCORES NOT SAVED` is centred on `view.cx`, the projected arena centre, not the screen centre, so it slides sideways in near view.
8. **Inconsistent shadows.** `drawUnit` draws its shadow before delegating to zombies (own shadow), enemy jeeps (own shadow), enemy helicopters (own shadow) and mines, so those get two. The player's own vehicle goes through `drawPlayerVehicle`, which returns before `drawUnit`'s shadow, so a friendly jeep or helicopter gets one and a friendly tank (no shadow of its own) gets none. Abandoned rides (`drawVehicle` direct) likewise have no `drawUnit` shadow.
9. **Zombie arms fallback.** `u.aim||atan2(...)` treats an aim of exactly 0 (east) as unset, so the arms point at the local player instead. Zombies write `e.aim` every step (2937), so this only shows at aim exactly 0 or before the first update. Trivial.
10. **House cannons aim at the wrong target.** In phase 1 the cannons aim at the local `p` (3346-3349), while the real volley uses `b.aimLocks`. In co-op the drawn cannons can point at a different player than the warning lines. Each lock also fires a three-shot fan (±.14 rad) but only the centre line is drawn. Rebuild: aim the cannons along the locks and draw the fan edges faintly.
11. **Render writes state.** `drawPlayerVehicle` writes the vehicle's `x`, `y`, `aim` and `walk` (3264). `coopDrawPlayer` swaps the global `p` and mutates the palette constant `C.cyan`. The co-op client wrapper rewrites positions during the draw. The rebuild's render must be a pure reader; pass the colour and player as arguments.
12. **Shake scales with zoom.** The offset is applied in world units after the camera scale (3487), so the on-screen shake grows in near view and shrinks in full view, and it is world-axis-aligned when turned. It is rounded to whole world units and uses `Math.random`. Rebuild: shake in screen pixels from the presentation random stream.
13. **`makeFloor` art is hidden.** `drawExtendedFloor` fills everything outside (72,82)-(888,477) at full opacity after the floor canvas is drawn. The walls, rivets, stripe lamps, corner cabinets and the four signs painted by `makeFloor` (331-336) are therefore never visible: 'BMBP // LIVE FROM STUDIO 08', 'BIG MONEY. BIG PRIZES.', 'YOUR LIFE. THEIR ENTERTAINMENT.', 'NO REFUNDS. NO REGRETS.', 'CASH IS KING', 'THE HOUSE ALWAYS WINS'. Rebuild: either drop that painting or bring the signs back deliberately; they carry the show's voice.
14. **No-ops and repeated work.**
    - The adaptive clip is the whole screen.
    - `adaptiveLayout()` runs twice per frame.
    - `drawExpansionHUD` is empty.
    - `portalList()` is rebuilt about 10 times per frame (each door twice, the rail, circuit world, markers).
    - `drawSurround` issues one `fillRect` per tile every frame.
15. **Vehicle armour pip carries no information.** The friendly vehicle shows one pip that is full whenever `hp>0` (3207). The player's vehicle has `hp=dv('vehicle.armor',1)` (2806), so by default it survives one hit and the pip is accurate; `hp` is always >0 while boarded (at 0 the player is ejected, 1331), so the pip never changes. Only with Dev 'Vehicle armor hits' (6365, 1-20) above 1 is remaining armour unreadable; it then appears only in the pause panel ("n armor hit left", singular for any count). `VEHICLE_STATS.hp` (7/8/9) is enemy vehicle health, not player armour. Rebuild: keep one pip by default; draw proportional pips only when armour >1.
16. **Missing glyph.** The pixel font lacks `×`, so the `PULL! ×3` floater renders as `PULL!  3`. Rebuild: add `×` (and `∞`, `·`) or use `X`, with the glyph-coverage check from section 2.5 of the map.
17. **Protection label hides the vehicle timer.** `#compactProtection` shows the pickup timer whenever it is active, even when the vehicle-entry timer is longer.
18. **Some motion ignores reduced-motion settings.** The effects toggle does not reduce blinks (9 Hz) or the camera turn; only the OS setting stops the turn. Rebuild: the camera turn follows either setting, and optionally soften the fast blinks under reduced motion.
19. **Stale help text.** The help (html:108, the `.how-goal` paragraph) mentions "Pathing Mode" and "Linear Mode", but only the linear circuit exists (7447-7450); `menuBuildHelp` keeps that paragraph (8586). The menus rebuild drops the NEON ROOM entry and rewrites SPACE / PERK to list only perks A, B and C, although perks D-H exist (347-355). Verify every help sentence against the rebuilt rules.

Improvement opportunities, keeping every feature:
- Drive sparks, explosions, floaters, decals, shake and flash from simulation events with seeds (section 2.3 of the map), and keep them out of the World and co-op snapshots. Today they are shipped in snapshots and cut when a packet is large (4013-4014).
- Build a sprite atlas at load from the verbatim rows. Pre-render static layers: the surround checker and the extended floor.
- Make the HUD fields a pure function of the World plus the local player id. Diff against the previous fields and write only the visible compact HUD, buttons and the boss hint.
- Keep the game-show dressing: the door lights, the House's face breaking up by phase, gift beams, and the board prompt.

## 13. Verifier additions

Independent check against `legacy/js/game.js`. Items V1-V3 are new bugs or oddities, proven from the code. The rest fill gaps in sections 3-10.

### V1. Bug: the player's tank never shows a muzzle flash
- `drawTank` always tests `u.shootT<.08` (3171), even for the friendly vehicle. Jeep and helicopter use `friendly ? u.flash>0 : u.shootT<.08` (3232, 3260).
- The player's vehicle is created with `shootT:1` (2806), and nothing ever writes `p.vehicle.shootT`. Firing sets `p.vehicle.flash=.06` (1418; co-op client prediction `.05`, 4193), which `drawTank` ignores.
- Result: a boarded tank never flashes when it fires. Rebuild: use the same `friendly ? flash : shootT` rule for all three bodies.

### V2. Bug: the tactical roll ignores the camera turn
- `drawUnit` runs inside `upright` (3494), which rotates by `-view.rotation`. Everything with a heading inside it adds `+view.rotation` (gun aim, jeep, helicopter, zombie arms, tank gun).
- `drawTacticalRoll` rotates by `q.rollAim` only (1162). With the full-arena portrait view (`rotation=π/2`), the trail, the spin and the swoosh point 90° away from the real roll direction. The same happens in Robotron (`rDrawPlayer`, 5697).
- Rebuild: rotate by `rollAim + view.rotation`, or draw the roll outside `upright`.

### V3. Oddity: the House turns with the arena
- `drawBoss` is the only actor drawn without `upright` (3494). In the turned portrait view its body, face, treads and smoke turn 90° with the world; only `HOUSE`/`BREACH`/`CORE` and `PHASE n` are upright.
- This keeps the cannons, sweep bars and ram lane lined up with world-space warnings, so it may be deliberate. The rebuild should choose on purpose.

### V4. Drawing details missing above
- Helicopter colours (3236): body `#fff6c2` when hit, `#5b9b78` friendly, `#737a4e` enemy. Light `#bad8a1` friendly, `#b8bc84` enemy. Tail light `(−14,8,3,2)` cyan when friendly, pink when enemy; a gold light at `(9,−12,3,2)`. The helicopter has no gun sprite, only the muzzle flash `(0,−3,9,6,gold)` + `(4,−1,10,2,'#fff1bb')` rotated to `aim+rot`.
- `drawVehicle` uses the unrounded `u.x, u.y` for the prompt, bars and friendly marks. The bodies round.
- House treads when wrecked: right-side links 6-9 are not missing but are replaced by a small `(tx+8,yy,8,4,'#141c25')` stub (3320).
- House smoke colour: `#8c8d86` in phase 2, `#8d7b77` in phase 3 (3401). Cannon pods `(x±39−4, y+20, 8, 14, '#57483c')` with a light in pink (rage) or gold (3345). `HOUSE_PHASES[phase-1]` falls back to phase 1 (3312).
- Zombie walk frame is `floor(walk)%2` with no "moving" test (3269).
- Enemy aim tells are drawn for every enemy with `tell>.02`, with no dead or claimable check (3418).
- Abandoned rides (`drawCircuitWorld`, 2753): `drawVehicle(wr,false)` inside `upright` at alpha .55; the `ceil(ttl)+'S'` timer is gold, size 1, at y−43, at full alpha. Not drawn on the title screen.
- Exit arrows (`drawCircuitWorld`, 2754-2761), one per open portal:
  - Anchor per side: top (480,92), right (859,280), bottom (480,463), left (99,280); in adaptive rooms `adaptiveExitPoint(side)` = door position moved 40 units inward.
  - `ring(q,22,col,9)` at alpha `.13+.05*sin(clock*4)`.
  - A chevron of two width-3 lines, 8 units back from the anchor, pointing out through the door.
  - Colour `#d2a2ef` for a secret exit, else cyan.
- Dev debug (`devDrawDebug`, 6876) re-applies the camera but not the shake, so its circles don't jitter with a shaking world. It needs Dev active, a local session, `inspect.stats` on, mode play/devStep/dev/pause, and no entrance or rule card. Pull and pickup ranges `#70edca`; collision circles `#6effbb` (player), `#ffba66` (bullets), `#ff678d` (others); ids and health in `9px monospace`.

### V5. Co-op player drawing (`coopDrawPlayer`, 4197-4203)
- Temporarily sets the global `p=q` and `C.cyan=COOP_COLORS[q.pid]`, then `drawUnit(q,'player')`. Everything drawn in `C.cyan` for that player (foot ring when shielded, shield bubble, marker pip, friendly vehicle ring pip, board prompt) takes the team colour.
- Then a team ring `ring(x,y+12,20,color,1.5)` and a size-1 label `P<n>` (or `P<n> / YOU` for the local player) at `y−43`, or `y−51` in a vehicle.
- `drawUnit`'s own `P1` label and the vehicle `P1` are suppressed in co-op (`!coop.running`).

### V6. DOM strings not given verbatim above
- `#touchPulse` aria-label (3519):
  - perks off: 'Starting perks are disabled in themed rooms'
  - A: 'Use stored screen wipe'
  - B: 'Throw equipped weapon and equip stored weapon'
  - C: 'Instantly pull in items inside the flash range'
  - otherwise: `STARTING_PERKS[state.perk].hint` (347-355), else 'Perk action'.
- Boot markup: `#touchPulse` starts as 'WIPE PICKUP' with an inline `display:none!important`, which the arcade setup removes (7364).
- `#compactLives` aria-label is `n+' lives'` for any n, so it reads '1 lives'. In Halo with guns it becomes `'n lives. h health. s shield.'` (ceil values, 7197).
- Room action button `#exitVehicle` aria-label (7189):
  - in a vehicle: 'Leave vehicle'
  - X rooms: `xControls()`
  - Halo: 'Tap to throw a grenade. Hold to strike.'
  - Robotron `EMP`: 'Use rescue EMP'
  - Tilt: `COOL n` → 'Magnet cooling. n seconds.'; `MAGNET` → 'Catch a nearby steel ball'; `LAUNCH` → 'Launch the held steel ball'
  - Gauntlet `POTION`: 'Use a magic potion'
  - else 'Leave vehicle'.
- Halo gun label (7190-7196): single gun `w.short (+' LV n' with perk F) + ' / ' + status`; perk E joins `SHORT status` for every gun with ' + ', using ASSAULT, BURST, MAGNUM, PLASMA P, PLASMA R, NEEDLER, SHOTGUN, SNIPER, ROCKETS, SWORD. Aria-label: the gun name (+ ' level n') + '. ' + status, or for perk E each 'NAME. status' + '. All guns fire together'; then '. Tap to swap. Hold to change grenade type.'. The label is coloured `w.color`, gets `role=button` and `tabIndex=0`; these are removed outside Halo.
- `#arenaView` (`cameraButtonSync` 7428-7436, style 7455-7457):
  - aria-pressed `true` when showing all.
  - aria-label 'Full arena view. Switch to close view.' or 'Close view. Show the full arena.'.
  - Icon paths: 'M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5' (all) or 'M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5' (near).
  - 44x44 at top-right, `right: 9px + safe`, `top: 58px + safe`; shown only when `body[data-mode=play]`.
- Pause help line (7464): 'View: ALL shows the full arena. In portrait, the arena turns to fit the tall screen. NEAR returns to the close view. Up stays up during the one-second turn. Z also changes the view. Each screen direction keeps its choice.'
- Default caption choice when `captionT<=0` (3523, first match wins):
  1. phase bonus → 'Grab the cash. Your time is running out.'
  2. phase boss → 'Watch the red marks. Grab the guns. Beat the House.'
  3. phase exit → 'The green door leads to the vault.'
  4. phase combat → 'Keep moving. Collect prizes. Do not get cornered.'
  5. mode title → 'The cameras are rolling. Make it worth watching.'
  6. `state.win` → 'All prizes are fictional. The glory is real.'
  7. else → 'Stay tuned. The next prize could be yours.'

### V7. Weapon label formats (`specialWeaponLabel`, 470-476), shown in `#compactWeapon`
- Perk E with slots: `NAME ns` per slot joined by ' + ', names MINIGUN, FLAME, SPREAD, ROCKETS, LASER, RAPID.
- Blaster: 'BLASTER', or the Gauntlet hero's weapon name, or 'PULSE RIFLE' in Robotron.
- Other specials: `WEAPONS[w].name` (MINIGUN, FLAME THROWER, SPREAD SHOT, ROCKETS, LASER, RAPID FIRE) + ' LV n' (perk F) + ' ∞' (perk D) or ' ns' (`ceil(weaponT)`, when >0).
- Paint uses `inkWeaponName` with the same pattern plus ' / NAME STORED' for perk B; `inkHUD` (1748) then rewrites the label (adds ' / n%' charge for the laser) and the colour.
- `#runBoosts` (2847) also has a weapon line under the heading: `specialWeaponLabel()`, or in Halo each gun as `NAME (LV n) ∞` or `NAME / n rounds`, joined by ' + '.

### V8. Canvas HUD strings and sources (arcade area, drawn by `render`)
- Objective (`arcadeObjective`, 7202-7219), first match wins:
  1. Intermission with gifts: 'PICK YOUR BONUS' or 'WAITING FOR TEAM', + ' / ns'.
  2. Open portals: 'CLEAR / ' + first portal label.
  3. X rooms: `xObjective()`.
  4. Halo: 'RELAYS n/3', 'HUNTERS n', 'SILENT JUDGMENT', 'HOLD / ns' (`halo.evacSeconds` 12 minus extraction).
  5. Robotron: 'WAVE n/5 / SAVED n' + ' / RESCUE ns' during rescue.
  6. Tilt: 'TARGETS n/9', 'MULTIBALL ns', 'TILT ENGINE'.
  7. Gauntlet: 'THE HOLLOW KING' or 'SEALS n/4 / KEYS n'.
  8. Combat: 'INCOMING ns' while arrivals remain, else 'n LEFT'.
  9. Bonus rooms: 'ns'.
- Boss bar source (`arcadeBoss`, 7221-7226): the X-room boss, else the live House ('THE HOUSE'), else the first live `hZealot`/`tEngine`/`gWarden`. Phase number `xPhase||tPhase||gPhase||hPhase||phase||1`.
- `#bossHint` text (`arcadeBossHint`, 7227-7237), only in themed rooms:
  - 'FLANK HUNTERS / SHOOT THEIR BACKS' (Halo hunters stage, no boss)
  - X bosses: `xBossHint`
  - Tilt engine: 'CATCH A BALL / WAIT FOR OPEN CORE' or 'CORE OPEN / LAUNCH A STEEL BALL'
  - 'PHASE CHANGE / WAIT TO ATTACK'
  - Zealot: 'BREAK THE SHIELD WITH PLASMA' or 'SHIELD DOWN / FIRE NOW'
  - Warden: 'SHOOT THE KING / DODGE THE SPELLS'.
- Off-screen markers (7278-7301):
  - Priorities: teammates 0; exits, gifts, EVAC (480,300) and free Tilt balls 1; Halo relays (label is the relay's `name`), Robotron humans, Tilt targets and Gauntlet seals 2; `!` 3.
  - `!` goes to `hZealot`, `hHunter`, `tEngine` and `gWarden`, or to every remaining enemy when ≤3 remain. Remaining excludes dead, claimable, `rHulk` and `rElectrode`.
  - A target is skipped while on screen (inside the safe rect inset 10 px). Distance sorting uses the global `p`.
- The Halo and Gauntlet health bars (7251-7259) are skipped when the player's screen point is within 20 px of the sides, above y 90, or within 18 px of the bottom. Bar: `(x−1,y−1,30,5,'#07121dc9')` backing and a cyan fill 3 px; Halo shield `'#a0dfff'` 2 px below.

### V9. Settings defaults and CSS
- Defaults when nothing is saved (24-31, 488):
  - `volume` .65, `musicVolume` .55, `announcerVolume` .85.
  - `muted` false, `crt` true, `fx` = not `prefers-reduced-motion`.
  - `touchAuto`, `showHud`, `autoFullscreen` and `geoGlow` all true; `best` 0.
- Only `musicVolume` and `announcerVolume` are clamped on slider input. The sliders call `audio.setVolume`, `setMusicVolume` and `setAnnouncerVolume` (8849).
- The scanlines are hidden in the Geometry room whatever the CRT setting (`.geometry-room .scanlines{display:none!important}`, css:geometry.css).
- `syncSettings()` calls `save()` every time, including at boot.

### V10. Tuning keys that change what this area shows (all Dev-only via `dv`)

| Key | Default | Effect here | Schema |
|---|---|---|---|
| `vehicle.armor` | 1 | player vehicle hits, so the armour pip and 'n armor hit left' | 6365, 1-20 |
| `vehicle.time` | 60 | vehicle `ttl` in `#compactWeapon` and the pause panel | 6364, 1-600 s |
| `vehicle.entryProtection` | 1.5 | vehicle-entry arc max and `VEHICLE SAFE` time | 6366, 0-30 s |
| `pickup.invulnerabilitySeconds` | 6 | pickup arc max and `INVULNERABLE` time | 6345, 0-120 s |
| `weapon.<type>.interval`, `player.fireRate` | rate, 1 | real fire cooldown, which the muzzle-flash test ignores (bug 4) | player/weapons tabs |
| `halo.evacSeconds` | 12 | 'HOLD / ns' objective | Halo tab |

### V11. Effect producers and sim-side effect updates
- `shotLines` also come from the Paint charger (1727): `t=max=.18`, colour `#2ee3d0`, and no cap is applied at that push. Minigun rays (1378) are `#f6e3a0`, `.055` s, capped at 12.
- Particles are created with `max:.5`, but the draw fades on `t/.13` only.
- `floatDamage` text is `String(Number(amount.toFixed(2)))` (trailing zeros dropped). The lane cycles 0 → −1 → 1 → 0 among hits within 40 units; hits in the same lane get `stack+1`; `vy` is 0. It is skipped on the title screen.
- `updateEffects` (3076) also, outside drawing: counts down `state.banner.time` (clearing it at 0) and `captionT`; runs the room FX steps (Geometry, Halo, Robotron, Tilt, Gauntlet); detonates expired hazards (`explode(h.r,'#fc99a1')`, scorch decal, damage the player unless in a helicopter, or `coopAreaHit` in co-op).
- The shake and flash values are not cleared on room entry (2607), but the transition phase keeps running `updateEffects`, so they have normally decayed by the next room.

### V12. Spot-check log (all confirmed unless noted)
- `BOUNDS` l12 r948 t22 b538 (15). Frame `dt=min(.085)`, `accumulator=min(.3)`, HUD every `>.08` s (8954). 46 `updateHUD(true)` sites.
- Shake writers 533, 1059, 1139, 1300, 1320, 1331 (×2), 3042, 4775, 4813, 5520, 5893, 6065; flash writers 1139 (.2), 1331 (.13), 3152 (.2).
- `explode` `max .48`, shake `min(8,r/14)`, sparks `ceil(r*.45)@r*3` + `ceil(r*.14)@r*2` (1059). Spark life .16-.45, size 2-4, gravity 100, cap 650 (1058). Floaters 1.05 s, vy −28, cap 35 (1039). Decals 5-11, cap 140 (1060).
- Mine: arms at <85 with `mineT=.9` (2939); blast 62, explosion r58 (2940); ring 60 (3309).
- House ram clamp box 137-823 × 135-397, max travel `510*.62=316.2` (2964-2970). Volley offsets ±.14 (2974).
- Doors (339), panel slats at y −11, −4, 3, 10 (3163), open ease `dt*9` (3076).
- `WEAPONS` (342), `BOOSTS`/`BONUS_TIERS` (941-949), `HOUSE_PHASES` (364-368), `COOP_COLORS` (5), `PERK_PULL_RANGE` 71.25 / `PERK_PULL_FLASH` .16 (345), roll .38 s / 3 s (346).
- `dpr` formula (997), camera scale and centre formulas (7392-7395), smootherstep tween (7409), turn margin (7420).
- `dv` gate `dev.active && !coop.running` (6561); schema lines 6336, 6359, 6360, 6476, 6481, 6482, 6496.
- Corrected in place: the roll-trail alpha order, door arrival line 1069, the pulse slot count (12 of 18), `#weaponMeter` formula, the `#coopLeaveGame` visibility, the kit call-site list, and bugs 1, 8, 9, 15 and 19.
