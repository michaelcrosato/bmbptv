# input-frame-boot: reference spec (legacy lines 8847-8964, 9358-9367)

## 1. Purpose

Everything that turns devices into play and keeps the page ticking: setup order, DOM button wiring, every keyboard/mouse/touch/gamepad binding (including those in other slices, listed here once), the per-step input read (`inputVector`) with touch aim assist, the touch-stick drawing, the gamepad menu/system poller, the fixed-step frame loop with its crash screen, the co-op guest presentation-pose render wrapper, the map/HUD listeners and the boot sequence.
All references are to `legacy/js/game.js` unless another file is named. Line numbers are exact for the current tree.

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| Setup calls (11 slice setups, in order) | 8847 | order matters for capture-listener order (section 11.3) |
| Button / slider wiring | 8849 | perk buttons, start/resume/restart/again/continue, help, pause, sound, CRT, 3 volume sliders, effects, neon glow, geometry practice, touch perk button |
| Main keyboard handler (bubble phase) | 8850 | play keys, Esc/P, Q, M, Space, E, F |
| keyup | 8851 | |
| `pointerPoint`, `touchPoint`, `stickRadius` | 8852-8854 | |
| `updateStick` (touch stick maths) | 8855-8862 | |
| canvas `contextmenu` suppression | 8863 | |
| canvas `pointerdown` (touch sticks / mouse) | 8864-8872 | |
| canvas `pointermove` | 8873-8876 | |
| `pointerUp` + pointerup/pointercancel/lostpointercapture | 8877-8880 | |
| window `blur`, `visibilitychange` | 8881-8883 | |
| `selectTouchTarget` (aim assist target) | 8884-8895 | |
| `inputVector` (read one step of input) | 8896-8916 | |
| `drawTouch` | 8917-8923 | colours at 8920-8921 |
| `pagehide` | 8925 | |
| `gamepadconnected` / `gamepaddisconnected` | 8926-8927 | hint strings |
| `pollPadMenu` (base gamepad poller) | 8928-8944 | wrapped by menuSetup at 8817-8843 |
| co-op guest render wrapper | 8945-8953 | |
| `frame` (loop, crash screen) | 8954-8958 | |
| `#hudBonuses` keydown shield | 8960 | |
| map open/close buttons | 8961 | |
| circuit map node click / Enter / Space | 8962-8963 | |
| settings listeners: touch auto-fire, show HUD, auto fullscreen | 9358-9361 | |
| boot sequence | 9362-9365 | |
| `/*TEST_HOOK*/` splice point, IIFE close | 9366-9367 | tests inject a test API here (`legacy/tests/fixes.spec.mjs:3-15`) |

Related code outside the range that an implementer must read with this area:

| What | Lines |
|---|---|
| `STEP=1/60`, `BOUNDS`, colours `C` (`C.cyan #6ef1d2`, `C.gold #ffd766`) | 15, 21 |
| Settings globals + `save()` (`bmbp-tv-v1`): `fx`, `volume`, `musicVolume`, `announcerVolume`, `touchAuto`, `showHud`, `autoFullscreen`, `crt`, `muted` | 26-33 |
| `ring()` 12-segment polygon helper | 272 |
| Frame globals `clock, accumulator, lastFrame, hudClock` | 337 |
| Input globals `keys`, `mouse={x:660,y:280,down:false,active:false}`, `touch={move:null,aim:null,used:false}`, `padPrevious={}` | 340-341 |
| `STARTING_PERKS` A-H (perk hotkeys) | 347-356 |
| `playerMuzzle`, `aimFromPlayer` (aim is from the player centre) | 478-479 |
| `view`, `touchHintUntil`, `coarseQuery`, `worldVector`, `screenVector`, `worldToScreen`, `screenToWorld`, `upright` | 972-982 |
| `setInputMode` | 983-986 |
| `syncViewport`, `enterImmersive`, `fullscreen`, resize/orientation/fullscreen/coarse-pointer listeners | 987-1028 |
| `clearInputs` | 1030 |
| `setOverlay` (base) | 1032 |
| `usePerkAction`, `canUsePerkAction`, `activateTacticalRoll` (calls `inputVector(false)`) | 1143-1158 |
| `arcadeInputBlocked`, entrance end (`touchHintUntil=clock+6`, `arcadeInputLock=.15`) | 1518, 1537 |
| `arcadeDismissRules` (`arcadeInputLock=.18`) | 1549-1556 |
| Rule-card keyboard capture listener | 1672 |
| `xPollPad`, `xSetup` (T / pad Y room action) | 2244-2245 |
| `openMap`, `closeMap`, `selectMapRoom`, map node markup (`<g tabindex="0" role="button" data-room>`) | 2690-2700, 2718, 2732 |
| `updatePlayer` (calls `inputVector()` once per step) | 2860-2864 |
| `update` base (runs only in `play` and `title`) | 3089-3110 |
| `render` base (mouse crosshair at 3496, `drawTouch()` at 3498) | 3483-3501 |
| `updateHUD`, `syncSettings`, `toggleSound`, `pauseGame`, `resumeGame`, `togglePause`, `openHow`, `closeHow` | 3509-3530 |
| `coopBlankInput`, `coopLocal`, `coopInputFor` (350 ms staleness), `coopCleanInput` | 3568, 3576, 3580, 3590-3594 |
| `coopRenderPosition`, `coopCaptureMotion` | 3633-3650 |
| `coopFrame` (guest reads `inputVector()` once per frame) | 4169-4185 |
| Records keydown capture (in `recordSetup`) | 4533-4537 |
| Co-op wrappers of `update`, `leaveVehicle`, `continueGame`, `startGame`, `openMap`, `closeMap`, `pauseGame`, `resumeGame`, `openHow`, `closeHow`, `updateHUD` | 4547-4615 |
| Gauntlet guide/potion keydown capture | 5157-5160 |
| Tilt guide/magnet keydown capture | 5425 |
| Robotron guide/EMP keydown capture | 5763 |
| `hPollPad` (Ringfall pad map) | 6235 |
| Ringfall guide + action keydown capture | 6291-6293 |
| Dev schema: `sim.speed` 6336, `inspect.key` 6485; `DEV_DIAGNOSTIC_KEYS` 6309; `dv()` 6561 | |
| `devAdvance` (frame stepping calls `update(STEP)` directly) | 6682-6686 |
| Dev keydown capture (F8, F9, inspect key, Period, Esc, Tab, tab arrows) | 6962-6980 |
| Dev wrappers of `update` / `render` | 6985-6994 |
| `arcadeAction`, `arcadeBindGesture` (tap / 450 ms hold) | 7165-7174, 7310-7322 |
| `arcadeSetup` (touch button CSS 7338-7344, `#touchHint` hidden 7355, gesture bindings 7372-7375, help note 7376) | 7326-7377 |
| Camera turn (`view.rotation` blend) | 7410 |
| `toggleArenaView` (re-projects the mouse) | 7437-7445 |
| `viewRouteSetup` (arena-view button, Z key capture, `openMap` wrapper) | 7454-7467 |
| Gauntlet class choice: `gChoiceBegin` pad latch 7599, `gChoicePad` 7630-7642, keydown capture 7692-7699 | |
| `menuTabs` tab keydown | 8358-8363 |
| `menuActiveOverlay` 8724, `menuFocusStep` 8726-8746, `menuBack` 8747-8753, `menuDefaultAction` 8754-8766, `menuKeydown` 8767-8800, its registration 8802 | 8724-8802 |
| `menuSetup` (wraps `devStart`, `setOverlay`, `pollPadMenu`) | 8809-8845 |
| `roomEditorKeydown` | 9063-9075 |
| `roomEditorSetup` (tab keys 9340, keyup 9324, `setOverlay`/`updateHUD` wrappers 9349-9352) | 9296-9357 |
| `legacy/index.html`: canvas aria-label 33, touch buttons 41-45, pause settings 99-101, help grid 108, toolbar 130, footer `#inputHint` 132 | |
| CSS: `responsive-layout.css:6` hides `.toolbar`, `.footer`, `.broadcast-bar`; touch buttons `responsive-layout.css:27-33`, `circuit.css:6` | |

## 3. Mechanics

### 3.1 Boot order (script evaluation, top to bottom)

1. Everything above line 8847 evaluates first. That includes all top-level runtime wrappers, installed in file order: co-op (4547-4615), dev (6985-6996), arcade (7136-7176), refine (7646-7672). It also includes `window.addEventListener('keydown',menuKeydown,true)` at 8802 and the WebKit click-focus capture at 8805.
2. 8847: `arcadeSetupPresentation(); devSetup(); gSetup(); tSetup(); rSetup(); hSetup(); xSetup(); adaptiveSetupStyles(); arcadeSetup(); viewRouteSetup(); refineSetup();`. Each one injects CSS/DOM and may register capture-phase keydown listeners and wrappers (`viewRouteSetup` wraps `openMap`).
3. 8849-8963: DOM wiring and device listeners (sections 3.2-3.10), `pollPadMenu`, the render wrapper and `frame` are defined.
4. 9359-9361: three settings listeners.
5. 9362: `setInputMode(coarseQuery.matches)`. Touch mode starts on when the primary pointer is coarse (`(pointer: coarse)`).
6. 9363: `recordSetup(); coopSetupUI(); resetRun(true); syncViewport(); syncSettings(); updateHUD(true); requestAnimationFrame(frame);`. `state` does not exist before `resetRun(true)`, which creates it in `title` mode with the attract demo (24 enemies; 8 cash/gold pickups plus one `spread` and one `tv` pickup, so 10 in all; 1031). `resetRun` also calls `clearInputs()` and sets `p.aim=-π/2` (facing up), which is the aim `inputVector` returns when nothing aims. The first frame is only scheduled here; it runs after the script finishes.
7. 9364: `menuSetup()` rebuilds every dialog and wraps `devStart`, `setOverlay` and `pollPadMenu`. It sets `menuUI.ready=true`, then calls `setOverlay('titleOverlay')` and focuses `#showEnter`.
8. 9365: `roomEditorSetup()` wraps `setOverlay`, `menuOverlayFor`, `menuBack`, `updateHUD`, `endRun` and `menuRestart`.
9. 9366: `/*TEST_HOOK*/` (tests splice a test API here). 9367 closes the IIFE.

The first `frame` therefore always sees the fully wrapped `update`, `render`, `pollPadMenu`, `setOverlay` and `updateHUD`.

### 3.2 Button and slider wiring (8849, 8960-8963, 9359-9361)

| Element | Event | Effect |
|---|---|---|
| `#perkA`..`#perkH` (one per `STARTING_PERKS` key) | click | `finishPerkSelection(button.dataset.perk)` |
| `#startBtn` | click | `menuUI.practice=null; startRoute()` (solo only: `startRoute` returns if `coop.role!=='solo'` or co-op is running) |
| `#resumeBtn` | click | `resumeGame` (co-op-wrapped reference captured at registration) |
| `#restartBtn` | click | `startGame`. Dead in practice: menuBuildPause's capture listener (8567) intercepts every click with a "RESTART THIS RUN?" confirm |
| `#againBtn` | click | `startGame`. Intercepted by capture listeners for practice/dev (8672) and room-editor tests (9355) |
| `#continueBtn` | click | `continueGame` |
| `#howBtn`, `#pauseHowBtn` | click | `openHow` |
| `#closeHowBtn`, `#howX` | click | `closeHow` |
| `#pauseBtn` (hidden toolbar), `#touchPause` | click | `togglePause` |
| `#soundBtn` | click | `toggleSound` (`audio.init()`, flip `muted`, `syncSettings()`, stop voice if muted) |
| `#crtBtn` | click | `crt=!crt; syncSettings()` (scanlines are a CSS overlay, `body.no-crt`) |
| `#volume` | input | `volume=value/100` (not clamped); `audio.setVolume(); save()` |
| `#musicVolume` | input | `musicVolume=clamp(value/100,0,1); audio.setMusicVolume(); save()` |
| `#announcerVolume` | input | `announcerVolume=clamp(value/100,0,1); audio.setAnnouncerVolume(); save()` |
| `#effects` | change | `fx=checked; save()` |
| `#geoGlow` | change | `geoGlow=checked; save()` |
| `#geoPracticeBtn` / `#geoExitPractice` | click | `beginGeometryPractice` / `leaveGeometryPractice` |
| `#touchPulse` (touch perk button) | pointerdown | `preventDefault(); stopPropagation(); usePerkAction()`. `arcadeSetup` adds a keyboard `click` (detail 0) path at 7375 |
| `#touchAuto` | change | `touchAuto=checked; setInputMode(touch.used)` (refreshes the hint text); `save()` |
| `#showHud` | change | `showHud=checked; syncSettings()` (toggles `body.hide-hud`, saves) |
| `#autoFullscreen` | change | `autoFullscreen=checked; save()`; if now on, `enterImmersive(true)` (uses this change as the user gesture) |
| `#hudBonuses` (`<details>`) | keydown | Space/Enter (`e.key`) `stopPropagation()`, so toggling the bonus list never reaches the window handler (no perk fire) |
| `#pauseMap`, `#openMap` (HUD MAP), `#titleMap` | click | `openMap` (viewRoute → co-op → base chain) |
| `#mapClose` | click | `closeMap` |
| `#circuitSvg` | click | nearest `[data-room]` ancestor → `selectMapRoom(id)` |
| `#circuitSvg` | keydown | Enter or Space (`e.key`) on a `[data-room]` node: `preventDefault`, `selectMapRoom(id)`, then re-focus the rebuilt node `#circuitSvg [data-room="id"]` |

### 3.3 Main keyboard handler (8850), bubble phase on `window`

It runs only if no capture listener stopped the event (section 11.3). In order:
1. `Tab` → return, with no `keys.add`.
2. If `e.target` is an `HTMLInputElement` and the code is not `Escape` → return. Selects and textareas are not covered; menus shield them.
3. If `state.mode==='play'` and the code is one of `KeyW KeyA KeyS KeyD KeyI KeyJ KeyK KeyL ArrowUp ArrowDown ArrowLeft ArrowRight KeyE Space` → `preventDefault()` (stops the page scrolling).
4. `keys.add(e.code)` for any key, in any mode that reaches here. This happens before the repeat check, so OS auto-repeat re-adds a key that `clearInputs()` removed while it is still held.
5. `if(e.repeat)return`.
6. Dispatch:
   - `Escape` or `KeyP` → `preventDefault(); togglePause()`. play→pause, pause→resume, map→closeMap.
   - `KeyQ` → `openMap()`. It toggles: `openMap` closes the map when already in `map`, and refuses modes other than play/pause/title/map.
   - `KeyM` → `toggleSound()`.
   - `Space` and mode `play` → `usePerkAction()` (in co-op, when out of lives, this claims a teammate's life).
   - `KeyE` and mode `play` → `leaveVehicle(false)`.
   - `KeyF` → `fullscreen()` toggle (any mode that reaches here; undocumented).

keyup (8851): `keys.delete(e.code)`. There is no capture keyup, so releases are never swallowed.

### 3.4 Mouse (8852, 8863-8880)

- `pointerPoint(e)` converts client coords to world coords: `screenToWorld(clientX-rect.left, clientY-rect.top)`, which undoes the camera centre, scale and rotation.
- The canvas `contextmenu` is always prevented.
- `pointerdown` on the canvas is ignored unless `state.mode==='play'`. Otherwise it calls `preventDefault()`, focuses the canvas (`preventScroll`) and tries `setPointerCapture(pointerId)`. For a non-touch, non-pen pointer with `button===0`: `setInputMode(false)` (leave touch mode), set `mouse.x/y` (world) and `mouse.sx/sy` (client), `mouse.active=true`, `mouse.down=true`. Other buttons do nothing.
- `pointermove` from a mouse always updates `mouse.x/y/sx/sy`. `mouse.active=true` only in play with no touch stick held.
- `pointerUp` (window pointerup and pointercancel, canvas lostpointercapture) sets `mouse.down=false` for a mouse pointer of any button.
- `mouse.active` is only cleared by a touch pointerdown. It never resets on keyboard or gamepad use.
- Each call of `inputVector`, and each `toggleArenaView` (7443), re-projects `(sx,sy)` through the current camera. The aim point therefore stays under a still cursor while the camera follows or turns.

### 3.5 Touch sticks (8853-8880)

- `touchPoint(e)` gives canvas-relative CSS pixels, unrotated screen space.
- `stickRadius() = clamp(min(view.w,view.h)*0.13, 38, 56)` CSS px (for example 50.7 on a 390-wide phone, 56 on tablets).
- On `pointerdown` in play with `pointerType` `touch` or `pen`:
  - `setInputMode(true)` (sets `touch.used`, adds `body.touch-mode` and rewrites the hint text); `mouse.active=false`.
  - Side: `which = pt.x < view.w/2 ? 'move' : 'aim'`. These are screen halves even when the arena is rotated.
  - If that side has no stick, create `{id:pointerId, x,y (base = touch point), px,py (finger), dx:0, dy:0, screenAngle:p.aim+view.rotation, angle:p.aim}`. A second finger on an occupied half is ignored.
  - `touchHintUntil=min(touchHintUntil, clock+1.4)`: after the first touch the hint lasts at most 1.4 s more.
- `pointermove` updates only the stick whose `id` matches (`updateStick`). A finger that crosses the midline stays the same stick.
- `updateStick(t,e)`:
  1. `d = finger - base`, `len=|d|`.
  2. If `len > radius`, the base is dragged along: `base += d/len*(len-radius)`, then recompute so `len=radius`. A reversal never has to cross a large dead zone.
  3. `t.px,t.py = finger`.
  4. `strength = clamp((len-4)/(radius*0.7-4), 0, 1)`: a 4 px dead zone, with full strength at 70 % of the radius.
  5. `t.dx,t.dy = len ? d/len*strength : 0`. This is a screen-space analog vector of length 0-1.
  6. If `strength>0.02`: `t.screenAngle=atan2(t.dy,t.dx)` and `t.angle=t.screenAngle-view.rotation`.
- `pointerUp` with a matching id nulls that stick.
- `clearInputs()` nulls both sticks. The finger is still down but is never re-adopted, so the player must lift and touch again. This happens on every pause, map, help, room transition (2608), resize (1001), orientation change, blur, hidden tab and so on.

### 3.6 Aim-assist target (`selectTouchTarget(angle=null)`, 8884-8895)

Candidates are `enemies`, plus `boss` when it exists and is not dead. A candidate is skipped when any of these hold:
- `dead`, `claimable` (a vehicle marked for boarding), or `spawn>0.34` (still spawning in; `spawn` starts at 0.55 and counts down, and such enemies are immune, see 1252);
- Ringfall: `hIsCloaked(target)` or cover blocks the ray (`hBlock(p,target,2)`);
- Robotron: `type==='rHulk'` (invulnerable);
- Gauntlet: not in line of sight (`!gVisible(p,target,1)`), or `type==='gDeath'` while `p.gPotions>0`;
- `dist(p,target) > 760`.

With an angle: `a=aimFromPlayer(target)`, `diff=wrap(a-angle)` into (-π, π]. Skip if `|diff|>0.23` rad (±13.2°). `score = d + |diff|*800`.
Without an angle: `score = d` (the nearest wins).
It returns the lowest-score target or `null`. The only line-of-sight checks are Ringfall's and Gauntlet's; in classic rooms walls do not block assist.

### 3.7 Reading one step of input (`inputVector(allowPerk=true)`, 8896-8916)

It returns `{mx, my, angle, firing}`. `mx,my` is a world-space movement vector with length ≤ 1; `angle` is a world aim angle in radians.
1. Co-op host reading a remote player (`coop.running && role==='host' && p.pid!==0`): return `coopInputFor(p)`. That is the replayed motion input if present, otherwise the last network input; if the player is out, disconnected or silent for more than 350 ms, it is blank with `angle=q.aim`.
2. If `mouse.active` and `sx,sy` are finite: re-project the mouse to world (`mouse.x/y` are overwritten).
3. Keyboard movement: `mx = D - A`, `my = S - W` (each 0/1).
4. Keyboard aim: `ax = (ArrowRight||KeyL) - (ArrowLeft||KeyJ)`, `ay = (ArrowDown||KeyK) - (ArrowUp||KeyI)`. `firing = ax||ay != 0`. `angle = firing ? atan2(ay,ax) - view.rotation : p.aim`. Keyboard aim has 8 directions.
5. Touch move stick present: `mx,my = touch.move.dx,dy`. It replaces the keyboard even at zero strength.
6. Touch aim stick present: `angle = touch.aim.screenAngle - view.rotation`, stored back to `touch.aim.angle`; `firing=true`, even inside the stick dead zone. A tap on the right half fires at the last aim. If `touchAuto` is on and `selectTouchTarget(angle)` finds a target: `angle += wrap(wanted-angle) * k`, where `k=1` when the current gun is the minigun (the vehicle gun if boarded, else `p.weapon`) and `k=0.65` otherwise. The pull is recomputed from the raw stick angle every step and does not accumulate.
7. Otherwise, if `touchAuto` and a move stick is held (no aim stick): `selectTouchTarget()` finds the nearest valid target within 760. If one exists, `angle=aim at it` (full snap) and `firing=true`; if none, firing stays as the keyboard left it.
8. Mouse: if `mouse.active && !firing`: `angle = aim at mouse (world)` and `firing = mouse.down`. Keyboard, touch aim and auto-fire all take precedence. While the mouse is active, the player always faces the cursor when idle.
9. Gamepad: the first pad in `navigator.getGamepads()` that is non-null and `connected`, and only that one (the loop breaks):
   - Left stick `axes[0],[1]`: if the radial magnitude is > 0.2, `mx,my = raw axes`. This replaces the keyboard or touch move. There is no rescaling, so just past the dead zone the speed is 20 %.
   - Right stick `axes[2],[3]`: if the magnitude is > 0.26, `angle = atan2(ry,rx) - view.rotation` and `firing=true`. Otherwise, if RT (`buttons[7]`) is pressed and nothing is firing yet, `firing=true` at the current angle.
   - Perk trigger: `wipe = (isHalo() ? false : LB[4]||RB[5]) || LT[6]`. On a rising edge against `padPrevious.wipe`, and only if `allowPerk`, call `usePerkAction()` (from inside the simulation step). Then set `padPrevious.wipe=!!wipe`.
10. Normalize: if `|m| > 1`, `m /= |m|` (diagonal keys give 0.707 each; analog values below 1 keep their magnitude).
11. `movement = worldVector(mx,my)`, which rotates by `-view.rotation` so that screen-up stays up in a turned camera. Return `{mx:movement.x, my:movement.y, angle, firing}`.

Priority summary (verifier-corrected). Movement: gamepad left stick > touch move stick > WASD. Aim, highest first: gamepad right stick (> 0.26) > touch aim stick (assisted) > move-stick auto-target (runs only when there is no aim stick; overrides arrows) > arrows/IJKL > mouse cursor (only when nothing above is firing) > previous `p.aim`. The touch aim stick and move-stick auto-target never both apply (`else if`, 8904). Fire is an OR: arrows, touch aim stick, auto-target hit, right stick or RT; the mouse button counts only when none of the others fire.

Callers:
- `updatePlayer` calls it once per simulation step, for the solo player or the host's own player (inside `coopWith`). The result sets `p.aim`, is forced to `firing=false` during a tactical roll, feeds `stepPlayerMovement` and fires `firePlayer(angle)` when firing in `combat`, `boss`, `intro` or `bossIntro`.
- `activateTacticalRoll` calls `inputVector(false)` for the roll direction (`|m|>0.1`, else `p.aim`).
- A co-op guest's `coopFrame` calls it once per frame (a blank input while the page is hidden; the test hook `coop.testInput` overrides). `coopCaptureMotion` slices that per-frame sample into 1/60 s commands.

### 3.8 Gamepad system and menu polling (`pollPadMenu`, 8928-8944, wrapped at 8817-8843)

It runs once per frame, before the simulation steps. The effective function is the menuSetup wrapper.

Wrapper (8818-8842). `overlay=menuActiveOverlay()`, `pad` = the first connected pad, and `pressed(i)` reads a button.
- A. **Rule card up** (`play` and `state.roomBriefing`):
  - Start rising edge (against `menuUI.pad.start`) → `pauseGame()`.
  - Otherwise, a rising edge of A (against `menuUI.pad.confirm`) or of Y (against `xLocal.pad`) → `arcadeDismissRules()`.
  - Then sync every held-state latch to the live buttons: `xLocal.pad`, `rLocal.pad`, `tLocal.pad` and `gRuntime.potionPad` from Y; `padPrevious.wipe` from LT only; `padPrevious.confirm` and `padPrevious.start`; `menuUI.pad={direction:null,confirm,back,start}`. Return. The base poller does not run, so Select and B do nothing during the rule card. `padPrevious.map`, `padPrevious.back` and `hLocal.pad` are **not** synced (see 13.5).
- B. **No active overlay, or mode `dev`/`devStep`/`classChoice`**: run the base poller, then `menuUI.pad={direction:null,confirm:A,back:B,start:Start}`. **This object has no `map` field (bug B6, section 12).**
- C. **Menu overlay active**, with a pad present:
  - Direction: up = dpad 12 or `axes[1] < -0.6`; down = 13 or `axes[1] > 0.6`; left = 14 or `axes[0] < -0.6`; right = 15 or `axes[0] > 0.6`. The first match in that order wins.
  - If there is a direction and it changed, or 210 ms have passed since `menuUI.padAt`: `menuFocusStep(direction)` (spatial focus move; left/right on tabs switches tab, on a range input steps it by 1, on a select moves one option) and `padAt=now`.
  - A rising edge: if focus is inside the overlay and matches `button, summary, a, input[type=checkbox], input[type=radio]` and is enabled, `focus.click()`. If focus is outside the overlay, `menuDefaultAction()`. Any other focused element does nothing, which includes the map's `<g role="button">` room nodes (section 12).
  - B rising edge → `menuBack()`.
  - Start rising edge → `menuDefaultAction()` (title: enter show / start; pause: resume; end: continue if available, else play again; otherwise the first visible `.primary`, else back).
  - Select rising edge while in `map` → `closeMap()`.
  - Store `menuUI.pad={direction,confirm,back,start,map}` and `padPrevious.confirm/back/start/map`.

Base poller (8928-8944):
1. If `gChoicePad()` returns true (Gauntlet class choice), stop here (section 7.4).
2. `hPollPad()` (Ringfall buttons, section 7.4) and `xPollPad()` (experimental rooms: Y rising edge → `xAction()`; first connected pad).
3. Robotron / Tilt / Gauntlet in `play`: **`navigator.getGamepads()[0]` only**. A Y (`buttons[3]`) rising edge calls `rEMP()` / `tMagnet()` / `gPotion()`, with latches `rLocal.pad` / `tLocal.pad` / `gRuntime.potionPad`. Outside those rooms or modes the latch resets to false.
4. The first **non-null** pad (the `connected` flag is not checked). `map=b8`, `start=b9`, `confirm=b0`, `back=b1`.
   - Co-op, `play`, local player out of lives: rising edge of `LT || (!Halo && (LB||RB))` against `padPrevious.wipe` → `coopClaimLife()`; store `padPrevious.wipe`. Out players skip `updatePlayer`, so `inputVector` never polls their trigger.
   - `dev` or `devStep`: B rising edge → `devClose()` in `dev`, `devOpen()` in `devStep`. `padPrevious={map,start,confirm,back}` replaces the whole object and drops `wipe`. Break.
   - Select rising edge → `openMap()`; `padPrevious.map=map`.
   - Start rising edge → `togglePause()`.
   - B rising edge, `play`, in a vehicle → `leaveVehicle(false)`.
   - Store `padPrevious.start/confirm/back`. Break.

`gamepadconnected` sets `#inputHint` to `GAMEPAD READY · LEFT STICK: MOVE · RIGHT STICK: FIRE`. `gamepaddisconnected` sets `KEYBOARD · MOUSE · GAMEPAD · TOUCH` and resets `padPrevious={}`. `#inputHint` sits in the hidden `.footer`, so neither message is visible.

### 3.9 Page lifecycle (8881-8883, 8925)

- `window.blur` → `clearInputs()` (the comment says a rotation can cause a focus change, so blur does not pause).
- `visibilitychange` to hidden → `clearInputs()`; if `state?.mode==='play'`, `pauseGame()` (in co-op the host's `pauseGame` pauses the whole team; a guest opens a local pause menu while play continues).
- `pagehide` → `audio.stopVoice(); audio.music(false)`.
- Elsewhere: resize/visualViewport/orientation → `scheduleViewport` (orientation also clears inputs; 1021-1027); coarse-pointer media change → `clearInputs(); setInputMode(matches)` (1028); `syncViewport` clears inputs when the viewport size changes (1001).

### 3.10 Frame loop (`frame(timestamp)`, 8954-8958)

```
try {
  elapsed = (timestamp - (lastFrame || timestamp)) / 1000     // first frame: 0
  dt = min(0.085, elapsed); lastFrame = timestamp; clock += dt
  adaptiveLayout()                    // camera/layout (render calls it again)
  coopFrame(dt, elapsed)              // guest: stall check (3.5 s → netwait), interpolation (raw elapsed), local input + prediction, visual-only motion
  pollPadMenu()                       // gamepad system/menu actions (3.8)
  simSpeed = state.mode==='play' ? dv('sim.speed',1) : 1
  accumulator = min(0.3, accumulator + dt*simSpeed)
  while (accumulator >= STEP) {       // STEP = 1/60
    coop._poseAt = timestamp - (accumulator-STEP)*1000/simSpeed   // wall-clock time of this step boundary, stamped on host snapshots (4006)
    update(STEP); accumulator -= STEP
  }
  render(); audio.pumpVoice(); audio.music(state.mode==='play')
  hudClock += dt; if (hudClock > 0.08) { updateHUD(); hudClock = 0 }
} catch (error) {
  console.error('Game loop error:', error)
  state.mode='pause'; setOverlay('pauseOverlay')
  #pauseHeading = 'BROADCAST INTERRUPTED'; #caption = 'Restart the show to try again.'
}
requestAnimationFrame(frame)
```
- `update(STEP)` runs every step in every mode. The outermost wrapper chain is refine (7648) → arcade (7137) → dev (6986) → co-op (4547) → base (3089). The base only simulates `play` and `title` (the attract demo), but the wrappers still run: the Gauntlet class-choice countdown and `devTourStep` tick in other modes. The co-op wrapper returns at once on a guest.
- With `dt ≤ 0.085` and simSpeed 1 there are at most **6** steps per frame (verifier-corrected): the remainder carried from the last frame is up to 1/60 s, so 0.085 plus a remainder of 0.015 s or more reaches 0.1 s, which is 6 steps. On sustained 85 ms frames this happens about every 9th frame. At simSpeed 3 the maximum is 16 (0.255 + < 0.0167 < 0.2717). The 0.3 s backlog cap (18 steps) binds only above about 3.33× speed, so it never binds inside the Dev range (0.1-3×).
- The HUD refreshes after more than 80 ms and then drops the remainder (about every 5 frames at 60 Hz).
- `update(STEP)` is also called outside `frame` by `devAdvance(n)` (6684) and `roomEditorStep(n)` (9198-9200), which briefly force mode `play`.

### 3.11 Co-op guest presentation-pose render wrapper (8945-8953)

The final `render` chain is this wrapper → dev render wrapper (6994: `devDrawDebug`, fps counter) → base `render` (3483).
- On a running guest: `q=coopLocal()`. `shown=coopRenderPosition(q)`: the previous predicted position blended toward the current one by `prediction.accumulator/STEP`, plus `coop.visualError`. The wrapper saves `{x,y,vehicle}`, writes the shown position into `q.x/y`, and replaces `q.vehicle` with a shallow copy at the shown position. It sets `coop.rendering=true`, renders, then restores everything in `finally`. The near camera and every room renderer therefore draw the smoothed pose, while the simulation fields are untouched.
- Otherwise it calls through unchanged.

### 3.12 Input mode switching

`setInputMode(isTouch)` (983-986) sets `touch.used`, toggles `body.touch-mode` (which shows the touch buttons, hides desktop help, lowers scanlines to 0.12 and shows the touch-only settings row) and rewrites `#touchHint`. Triggers:
- boot (coarse pointer);
- a touch or pen pointerdown (touch mode on);
- a left mouse pointerdown (off);
- a coarse-pointer media change;
- the auto-fire setting (rewrites the text only).

`touch.used` also changes:
- whether the mouse crosshair is drawn (hidden in touch mode);
- the touch-stick drawing;
- the rule-card and prompt key names: `ROOM ACTION` vs `T / Y` (1559, 1577);
- the Wars of Geometry particle caps: a 1100 cap and 60 per burst on touch (503, 515).

## 4. Data tables

### 4.1 Constants

| Constant | Value | Where |
|---|---|---|
| Simulation step | 1/60 s | 15 |
| Frame dt cap | 0.085 s | 8954 |
| Step backlog cap | 0.3 s | 8954 |
| HUD refresh | > 0.08 s | 8958 |
| Stick radius | clamp(min(view.w,view.h)×0.13, 38, 56) CSS px | 8854 |
| Stick dead zone / full strength | 4 px / radius×0.7 | 8860 |
| Stick angle update threshold | strength > 0.02 | 8861 |
| Stick knob offset / knob ring radius | radius×0.6 / 13 px | 8921 |
| Touch hint after first touch | ≤ clock+1.4 s | 8870 |
| Touch hint on run start / entrance end / Dev test start | clock+6 / clock+6 / clock+4 | 1034, 1537, 6642 |
| Aim-assist range | 760 world units | 8888 |
| Aim-assist cone | ±0.23 rad | 8890 |
| Aim-assist angle weight | 800 per radian | 8891 |
| Aim-assist pull | 0.65 (minigun 1.0) | 8903 |
| Aim-assist spawn-in skip | spawn > 0.34 | 8887 |
| Pad left-stick dead zone | 0.2 radial, no rescale | 8909 |
| Pad right-stick fire threshold | 0.26 radial | 8910 |
| Menu stick threshold / repeat | 0.6 per axis / 210 ms | 8835-8836 |
| Class-choice stick threshold / repeat | 0.65 per axis / 220 ms | 7636-7638 |
| Touch-button hold / move cancel | 450 ms / 22 px | 7317, 7319 |
| Rule-dismiss input lock / entrance-end lock | 0.18 s / 0.15 s | 1552, 1537 |
| Co-op remote input staleness | 350 ms | 3580 |
| Co-op guest host-silence wait | 3.5 s | 4172 |

### 4.2 Gamepad buttons (standard mapping)

| Index | Button | Play (classic rooms) | Ringfall (Halo) | Other contexts |
|---|---|---|---|---|
| axes 0/1 | Left stick | move (dz 0.2) | move | menus: focus step (> 0.6); class choice: grid step (> 0.65) |
| axes 2/3 | Right stick | aim + fire (dz 0.26) | aim + fire | – |
| 0 | A | – | – | rule card: dismiss; menus: activate focused / default; class choice: pick |
| 1 | B | leave vehicle | – (leave vehicle if in one) | menus: back; Dev: toggle panel ↔ step view |
| 2 | X | – | reload | – |
| 3 | Y | experimental rooms: room action (`xAction`); Robotron: EMP; Tilt: magnet/launch; Gauntlet: potion (pad 0 only for these three) | swap weapon | rule card: dismiss |
| 4 | LB | perk | grenade | co-op out: claim life (not in Halo) |
| 5 | RB | perk | melee | co-op out: claim life (not in Halo) |
| 6 | LT | perk | perk (perks are off in themed rooms) | co-op out: claim life |
| 7 | RT | fire at current aim | fire | – |
| 8 | Select/Back/View | open map (B6: closes next frame) | same | map: close |
| 9 | Start/Menu | pause / resume | same | rule card: pause; menus: default action |
| 12/13/14/15 | D-pad U/D/L/R | – | 12: grenade type; 13: take field weapon | menus / class choice: focus step |
| 10, 11, 16 | L3, R3, Home | unused | unused | unused |

### 4.3 Every keyboard binding in the game

Legend: "cap#" is the capture-listener position (section 11.3). "main" is the bubble handler at 8850.

| Key | Context | Action | Handler |
|---|---|---|---|
| W A S D | play | move (held; screen directions) | `inputVector` 8899 |
| Arrows, I J K L | play | aim + fire (held; 8 directions) | 8900 |
| Space | play | starting perk (A wipe, B throw+swap, C pull, H roll; D-G passive); co-op out: claim life | main |
| Space | rule card up | dismiss rule card | cap2 1672 |
| Space / Enter | focused `#hudBonuses`, `#coopClaimLife` | native toggle/click only (propagation stopped) | 8960, 7366 |
| E | play | leave vehicle | main |
| E | Ringfall play | take field weapon | cap7 6292 |
| Esc | play | pause | main |
| Esc | pause / map / help / records / settings / confirm / featured / themed guide / lobby / perk (solo) / end | back (resume, close, cancel, home…) | cap1 `menuBack` 8787 |
| Esc | Dev panel / Dev step view | Dev panel ↔ step view | cap3 6970 |
| Esc | Ringfall/Robotron/Tilt/Gauntlet guide | close guide (shadowed by cap1 while its overlay is active) | 6291, 5763, 5425, 5158 |
| P | play | pause | main |
| P | pause | resume | cap1 8793 |
| Q | play | open map | main |
| Q | map | close map | cap1 8794 |
| M | play, and any menu | mute toggle | main / cap1 8792 |
| F | play (not Ringfall) | fullscreen toggle (undocumented) | main |
| F | Ringfall play | melee | cap7 |
| T | experimental rooms (Powder Keg, Haunted Hotel, Paint the Town, Star Drift, High Noon) | room action (bomb / tether / squid roll / brake / vault) | cap8 2245 |
| T | Tilt / Robotron / Gauntlet | magnet-launch / EMP / potion | cap5 5425 / cap6 5763 / cap4 5159 |
| T | Ringfall | throw grenade | cap7 |
| T, Enter | rule card up | dismiss | cap2 |
| Tab | rule card up | focus the LET'S GO button | cap2 |
| R, X, G | Ringfall play | reload, swap weapon, change grenade type | cap7 |
| Z | play | toggle arena view ALL ↔ NEAR (per screen orientation, saved) | cap9 7462 |
| A-H | perk choice overlay | choose that starting perk | cap1 8788 |
| 1-4 | Gauntlet class choice | choose the Nth hero in `G_HEROES` order (Warrior first) | cap10 7696 |
| Enter, Space | title (splash) | enter the show | cap1 8783 |
| Enter | title / pause / end, not on a button, link or summary | default action (start / resume / continue-or-again) | cap1 8795-8796 |
| Enter/Space (held repeat) | menus | swallowed so a held key cannot activate the next focused control | cap1 8780 |
| Arrows | menus (not on tabs, inputs or map nodes) | spatial focus move | cap1 8791 → `menuFocusStep` |
| Arrows (all four), M, P, Q, Enter | menus, focus on an `input`/`select`/`textarea` (sliders, checkboxes, selects) | native behaviour only; propagation stopped (8789). On a slider, Up/Down also change its value, and on a checkbox arrows do nothing, so keyboard focus can only leave with Tab. The "left/right steps a slider or select" path in `menuFocusStep` is reached only from the gamepad. M does not mute while a slider or checkbox has focus | cap1 8789 |
| Left/Right/Home/End | menu tabs, room-editor tabs, Dev tabs (Dev also Up/Down) | switch tab | 8360, 9340, 6977 |
| Tab / Shift+Tab | any overlay, Dev, class choice, guides | focus trap (wraps) | cap1 8772-8775, cap3 6973, cap10 7694, guides |
| Enter / Space | map room node | select that room's details | 8963 |
| F8 | not typing; `devOpen` accepts only title / play / pause / end / devStep (dev → closes Dev; other modes ignore it, 6671) | open Dev Mode | cap3 6966 |
| F9 | Dev test active | step view ↔ resume | cap3 6967 |
| . (Period) | Dev step view | advance one frame | cap3 6972 |
| Enter | Dev number field | commit (blur) | cap3 6971 |
| Backquote (default), F6, F7 or F10 (`inspect.key`) | not typing, no Ctrl/Alt/Meta/Shift, `devDiagnosticsVisible()`: Dev active, local solo, mode play or devStep, and no rule card, entrance or class choice (6843) | toggle on-screen diagnostics | cap3 6964 |
| Space, Enter, ArrowUp/Down, PageUp/Down, Home, End | focus inside `#devInspectBar` or `#devDiagnostics` | native scroll/activation only (propagation stopped, so no perk) | cap3 6965 |
| Esc | room editor | close the room editor (`menuBack` wrapper, 9351) | cap1 8787 |
| Ctrl/Cmd+S | room editor | save room | 9066 |
| Ctrl/Cmd+Z; Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z | room editor (not typing) | undo; redo | 9067 |
| Ctrl/Cmd+D, Delete/Backspace | room-editor layout | duplicate / remove placed enemy | 9070-9071 |
| Arrows (Shift) | room-editor layout with a placed enemy | nudge 5 (20 with snap; 1 with Shift) | 9072 |
| Enter/Space | focused ALL/NEAR button; Ringfall `#compactWeapon` | toggle view; swap weapon | 7460, 7374 |
| Escape | records | close records (shadowed by cap1) | cap11 4535 |

### 4.4 Touch targets

| Target | Position (arcade CSS, `+safe` insets) | Visible when | Action |
|---|---|---|---|
| Left half of canvas | – | play | move stick (auto-fire when `touchAuto`) |
| Right half of canvas | – | play | aim stick (fires; aim assist when `touchAuto`) |
| `#touchPause` | 44×44 circle, top 8, right 9 | `data-mode=play` | pause |
| `#openMap` "MAP" | 44×44, top 8, right 61 | play, and the room has exits (`hidden = portalList().length===0`, 7199) | open map |
| `#arenaView` "ALL" | 44×44, top 58, right 9 | play | toggle arena view (pointerdown) |
| `#touchPulse` (perk) | 58×48, bottom 26, left 50%−64 | touch mode, play, starting perks on | `usePerkAction()` on pointerdown; disabled (opacity 0.28) when `!canUsePerkAction()` |
| `#exitVehicle` (EXIT / room action) | 58×48, bottom 26, left 50%+6 (centred at 50%−29 when perks off) | touch mode, play, not hidden | tap: `arcadeAction(false)` (leave vehicle, else room action); hold 450 ms: Ringfall melee, else the same as tap |
| `#compactWeapon` | HUD, Ringfall | always | tap: swap; hold 450 ms: grenade type |
| `#coopClaimLife` | revive panel | co-op, out, claim allowed | claim a life |
| `#hudBonuses` summary | under money/lives | HUD shown | expand bonus totals |

## 5. Player-facing text

| Text | Where |
|---|---|
| `LEFT: MOVE + AUTO-FIRE   ·   RIGHT: MANUAL AIM` / `LEFT: MOVE   ·   RIGHT: AIM + FIRE` (three spaces each side of the dot) | `#touchHint`, 985 (HTML default at index.html 41 has single spaces). Never visible: hidden by 7355 |
| `GAMEPAD READY · LEFT STICK: MOVE · RIGHT STICK: FIRE` / `KEYBOARD · MOUSE · GAMEPAD · TOUCH` | `#inputHint`, 8926-8927 (index.html 132). Never visible: `.footer` hidden |
| `BROADCAST INTERRUPTED` | `#pauseHeading` on a frame error, 8958 |
| `Restart the show to try again.` | `#caption` on a frame error, 8958 (the broadcast bar is hidden, so it is invisible) |
| Canvas aria-label: "Twin-stick arena game. Move with W A S D. Shoot with the arrow keys, or aim and hold the mouse button. Space uses your starting perk in ordinary rooms. Themed rooms disable starting perks and retain earned sponsor stats. Escape pauses. On a touch screen, drag left to move and auto-fire. Drag right for manual aim. The room adapts to the screen." | index.html 33 |
| Settings → Controls table: MOVE `W A S D · Left stick`; AIM + FIRE `Arrow keys · I J K L · Right stick<br>Or hold the left mouse button.`; PERK `Space · ordinary rooms only`; CAMERA `Z changes between the full arena and close view.`; note `On touch screens, drag on the left to move. Drag on the right to aim and fire.` | 8548 |
| Settings labels: `Touch auto-fire + aim assist`, `Full screen on start`, `Show score + lives`, `Screen shake + flash`, `Neon room glow`, volumes; note `Press M at any time to mute or unmute. These levels are saved on this device.`; `Toggle full screen` button | 8537, 8546-8547 |
| `SOUND ON` / `SOUND OFF` | `#soundText`, 3524 |
| Help controls: MOVE, AIM + FIRE, TOUCH (`Drag on the left to move and fire automatically.<br>Drag on the right to aim and fire.<br>Change automatic fire in Settings → Controls.`), PAUSE (`Escape / P · Gamepad Start`), LEAVE (`E · Gamepad B · Touch EXIT button…`), MAP (`Q · Gamepad Select · Pause menu…`, rewritten at 8582) | index.html 108; `menuBuildHelp` 8569-8591 |
| `The same controls apply in every room. On touch screens, your perk and room action stay at the bottom. Room controls are available below.` | 7376 |
| `View: ALL shows the full arena. In portrait, the arena turns to fit the tall screen. NEAR returns to the close view. Up stays up during the one-second turn. Z also changes the view. Each screen direction keeps its choice.` | 7464 |
| Camera a11y: `Full portrait arena. Controls follow the screen.` / `Full arena view.` / `Close view follows your player.` | 7444 |
| Rule card: `LET'S GO!`, `COMBAT PAUSED · ENTER / A TO START · AUTO STARTS` | 1669 |
| Prompt key names `ROOM ACTION` (touch) / `T / Y` | 1559, 1577 |
| Map instructions (solo / title / guest / host) | 8717, 4606 |
| Themed-room control lines (`T, gamepad Y, or …`) | 2389-2393, 5153, 8240-8252 |
| Starting perk hints (perk H: `Space / left trigger rolls…`) | 348-355 |

## 6. State

Nothing in this area belongs in the simulation World except what `inputVector` writes to the player.

| Scope | Field | Type | Notes |
|---|---|---|---|
| Device (global) | `keys` | Set of `KeyboardEvent.code` | held keys |
| Device | `mouse` | `{x,y}` world, `{sx,sy}` client px, `down`, `active` | initial `{x:660,y:280,down:false,active:false}`; `sx,sy` undefined until the first move |
| Device | `touch` | `{move:Stick\|null, aim:Stick\|null, used:boolean}` | Stick = `{id, x,y (base), px,py (finger), dx,dy (-1..1, screen), screenAngle, angle}` (CSS px, canvas-relative) |
| Device | `padPrevious` | `{wipe, map, start, confirm, back}` booleans | rising-edge latches for the base poller and `inputVector` |
| Device | `menuUI.pad`, `menuUI.padAt` | `{direction, confirm, back, start, map?}`, ms | menu wrapper latches (8235) |
| Device | `gClassPad` | `{axis, confirm, index, next, cols}` | class-choice latches (7629) |
| Device | `xLocal.pad`, `rLocal.pad`, `tLocal.pad`, `gRuntime.potionPad`, `hLocal.pad[index]` | booleans | per-room Y / Ringfall button latches |
| Device | `touchHintUntil` | seconds on `clock` | |
| Frame | `clock`, `lastFrame`, `accumulator`, `hudClock` | numbers | `clock` is render time and advances only in `frame` |
| Frame | `coop._poseAt`, `coop.rendering`, `coop.lastLocalInput` | ms, boolean, input | co-op presentation |
| Settings (saved in `bmbp-tv-v1`) | `touchAuto` (default true), `showHud` (true), `autoFullscreen` (true), `fx` (default: not reduced motion), `crt` (true), `muted` (false), `volume` 0.65, `musicVolume` 0.55, `announcerVolume` 0.85, `geoGlow` | | 26-33 |
| Per player (World) | `p.aim` | radians | written every step from `inputVector().angle` |
| Per player, co-op host | `q.input`, `q.inputAt`, `q._motionInput` | | remote input buffer (net area) |

Between rooms: all device state is global. The room transition calls `clearInputs()` (2608), which drops held keys (auto-repeat restores them), the mouse button and both touch sticks (fingers must be lifted). Gamepad state survives because it is polled.

## 7. Controls and input it reads

### 7.1 Keyboard
The main handler reads `code`, `repeat` and `target`. The menu and room handlers also read `key`, `shiftKey`, `ctrlKey`, `metaKey` and `altKey`. The full binding list is section 4.3.

### 7.2 Mouse and pen
`pointerType`, `pointerId`, `button`, `clientX/Y`, via `canvas.getBoundingClientRect()`. Only button 0 matters; the context menu is suppressed.

### 7.3 Touch
Pointer events with `pointerType` `touch` or `pen` on the canvas. Two independent sticks keyed by `pointerId`. `setPointerCapture` keeps a drag alive outside the canvas.

### 7.4 Gamepad (outside this range, for completeness)
- `hPollPad` (6235), Ringfall in play, first connected pad, rising edges: 3 → swap, 2 → reload, 4 → grenade, 5 → melee, 12 → grenade type, 13 → take. When not in Ringfall play, the latches reset (`{}`).
- `gChoicePad` (7630-7642), Gauntlet class choice, first truthy pad:
  - D-pad or left stick (> 0.65) moves through the class grid: ±1 horizontally, ±(number of grid columns, read from computed CSS) vertically, wrapping, with a 220 ms repeat.
  - A rising edge picks the focused class.
  - `padPrevious` is replaced with `{confirm,start,back,map}`.
  - `gChoiceBegin` latches A as already held at the start (7599), so a held A cannot pick at once.
- `xPollPad` (2244): experimental rooms, Y rising edge → `xAction()`.

### 7.5 Media and page
`matchMedia('(pointer: coarse)')`, `document.hidden`, `window.visualViewport`, `navigator.userActivation` (fullscreen), `blur` and `pagehide`.

## 8. Sounds and voice lines it triggers

| When | Call |
|---|---|
| Every frame | `audio.pumpVoice()` (drains the voice queue), then `audio.music(state.mode==='play')` (music plays only in play and only while the page is visible) |
| M key, sound button | `toggleSound()` → `audio.init()` (unlocks Web Audio on the gesture), and `audio.stopVoice()` when muting |
| F key / fullscreen button | `audio.init()` |
| Volume sliders | `audio.setVolume()`, `setMusicVolume()`, `setAnnouncerVolume()` |
| `pagehide` | `audio.stopVoice(); audio.music(false)` |
| Pause, map, help (via the called functions) | `audio.stopVoice()`; resume and close-map-to-play call `audio.init()` |
| Perk via Space/LT/touch | whatever the perk plays (the tactical roll plays `click`, 1157) |

It triggers no voice lines of its own. Gamepad presses are not a browser user gesture, so a pad-only player never reaches `audio.init()` from a gesture (section 12).

## 9. Drawing

- **`drawTouch()`** (8917-8923) is called from base `render` after world drawing, in screen space: `ctx.setTransform(dpr,…)` is active after `ctx.restore()` at 3498, so the units are CSS px. It draws only when `touch.used && state.mode==='play'`. For each present stick:
  - Base ring at `(t.x,t.y)`, radius `stickRadius()`, colour `#b6d9d2`, line width 1.5, `globalAlpha 0.34`.
  - Knob ring at `(t.x+t.dx*radius*0.6, t.y+t.dy*radius*0.6)`, radius 13, line width 2, `globalAlpha 0.62`; `C.cyan #6ef1d2` for the move stick, `C.gold #ffd766` for the aim stick. Alpha is reset to 1.
  - `ring()` strokes a 13-vertex (closed 12-gon) polyline with vertices rounded to whole pixels.
- **Mouse crosshair**, classic rooms (in base `render`, 3496). It draws when `mouse.active && play && !touch.used && p.deadT<=0` and the cursor is inside `BOUNDS` (x 12-948, y 22-538): `globalAlpha 0.75`; four `C.cyan` 1-px ticks from ±3 to ±8 px on each axis; a 2×2 `#e8ffe6` centre. Each themed room draws its own crosshair with a looser guard (verifier-corrected): only `mouse.active && play && !touch.used`. There is no `p.deadT` check and no BOUNDS check, so those crosshairs still draw while the player is dead and outside the arena. Geometry 920 (`#a6eeff` ticks from ±3 to ±7, width 0.9), Paint 1872 (9 px circle, a 4 px `#111b36` stroke under a 2 px `#ebfff0` one), experimental rooms 2372 (7 px ring in `X_COLORS[id]` with ±11 cross lines), Gauntlet 5122 (6 px ring in the hero colour with ±10 cross lines), Tilt 5398 (7 px `#a8f4dc` ring with ±11 cross lines), Robotron 5726 (12 px `#d4fff5` square with a ±10 horizontal bar), Ringfall 6231 (9 px circle in the current gun's colour, else `#dfedbe`, with ticks from 6 to 14 px to the left, right and top only; there is no bottom tick).
- **Layer order in a frame:** surround → world (clipped, camera transform) → damage numbers → restore → markers → arena HUD → expansion HUD → circuit HUD → **touch sticks** → arcade HUD → room-test tag → flash.
- **Effects off (`fx=false`):** `drawTouch` and the crosshairs do not change. The frame's `render` skips shake and flash (`fx.shake`, `fx.flash`, render area). `touch.used` separately lowers Geometry particle caps.
- The co-op guest wrapper (section 3.11) moves only the local player's drawn position.

## 10. Tuning

| `dv` key | Default at call site | Dev schema (6296-6559) |
|---|---|---|
| `sim.speed` | 1 (8954; only in `play`) | 6336: `devField(g,'sim.speed','Game speed',1,.1,3,.1,'×')`, group `helpers` "Test controls", tab `quick` (Quick Test), applies Live |

Dev-only binding read directly from `dev.values` rather than `dv`: `inspect.key`. It is at 6485: `devChoice(g,'inspect.key','Toggle key','Backquote',DEV_DIAGNOSTIC_KEYS,'Live','Ignored while typing, holding modifiers, or outside a local test.')`. The options (`DEV_DIAGNOSTIC_KEYS`, 6309) are Backquote (label: Backtick followed by the backtick character in brackets), F6, F7 and F10. It sits in group `diagnosticDisplay` "On-screen diagnostics", tab `diagnostics`.

`dv()` returns the fallback unless Dev Mode is active in a local solo run (6561). None of the input constants in section 4.1 are tunable.

## 11. Interactions

### 11.1 What this area calls
- **Run and menus:** `finishPerkSelection`, `startRoute`/`startGame`, `resumeGame`, `pauseGame`, `togglePause`, `continueGame`, `openHow`/`closeHow`, `openMap`/`closeMap`/`selectMapRoom`, `menuFocusStep`, `menuBack`, `menuDefaultAction`, `menuActiveOverlay`, `setOverlay`, `updateHUD`, `syncSettings`, `save`.
- **Player:** `usePerkAction`, `leaveVehicle`, `coopClaimLife`, `aimFromPlayer`, `worldVector`, `screenToWorld`, `selectTouchTarget` → `hIsCloaked`, `hBlock`, `gVisible`.
- **Rooms:** `hPollPad`, `xPollPad`, `rEMP`, `tMagnet`, `gPotion`, `gChoicePad`, `arcadeDismissRules`.
- **Dev:** `devOpen`, `devClose`, `dv`.
- **Co-op:** `coopFrame`, `coopInputFor`, `coopLocal`, `coopRenderPosition`.
- **Frame:** `adaptiveLayout`, `update`, `render`, `audio.*`, `fullscreen`/`enterImmersive`, `beginGeometryPractice`/`leaveGeometryPractice`, `clearInputs`, `setInputMode`.

### 11.2 What calls into it
- `updatePlayer` (2862) and `activateTacticalRoll` (1154) call `inputVector`.
- `coopFrame` (4176) calls `inputVector` for guests.
- Base `render` (3498) calls `drawTouch`.
- `frame` calls `pollPadMenu` and itself through `requestAnimationFrame`.
- `touchHintUntil` is written by `finishPerkSelection` (1034), the entrance end (1537) and `devStart` (6642).

### 11.3 Keydown capture order on `window`
Registration order is dispatch order. Any listener that calls `stopImmediatePropagation` hides the key from the later ones and from the main bubble handler.
1. `menuKeydown` (8802). It is active only when `menuUI.ready` and a menu overlay is active. It swallows almost every key in menus, but lets F8/F9, Dev and class-choice keys and `[data-room]` targets through.
2. Rule card (1672).
3. Dev (6962).
4. Gauntlet (5157).
5. Tilt (5425).
6. Robotron (5763).
7. Ringfall (6291).
8. Experimental rooms (2245).
9. Arena view Z (7462).
10. Gauntlet class choice (7692).
11. Records (4533, registered at boot in `recordSetup`).
12. The main bubble handler (8850).

Element-level handlers (`#hudBonuses`, `#circuitSvg`, `#coopClaimLife`, `#compactWeapon`, `#arenaView`, menu tabs, room editor) run at target or bubble phase. That is after every window capture listener above (so `menuKeydown` and the rule card see the key first) and before the window bubble listener.

Verified registration timing: `menuKeydown` (8802) is registered at top-level evaluation. The rule card listener (1672) sits inside `arcadeSetupPresentation`, and the rest sit inside the setup calls at 8847 in call order (dev, Gauntlet, Tilt, Robotron, Ringfall, experimental, view route, refine), then `recordSetup` at 9363. Every one passes `true` (capture).

### 11.4 Runtime wrappers that change this area's behaviour
- `pollPadMenu` is wrapped by `menuSetup` (8817-8843). The wrapper decides whether the base runs; see 3.8.
- `render` is wrapped by dev (6993-6994), then by the co-op guest wrapper (8947-8953, this area).
- `update` chain as called by `frame`: refine 7647-7658 (Gauntlet class-choice freeze) → arcade 7136-7174 → dev 6985-6992 → co-op 4546-4555 (a guest returns; a host switches players) → base 3089.
- `setOverlay`: roomEditor 9349 → menu 8815 → base 1032.
- `updateHUD`: roomEditor 9352 → refine 7672 → arcade 7176 → co-op 4615 → base 3509.
- `openMap`: viewRoute 7465 → co-op 4606 (guest: a local map, with play continuing) → base 2690.
- `closeMap` / `pauseGame` / `resumeGame` / `openHow` / `closeHow` / `leaveVehicle` / `continueGame` / `startGame`: co-op 4581-4614.
- Listeners registered at 8849 and 8961 by value (`resumeGame`, `startGame`, `continueGame`, `openHow`, `closeHow`, `togglePause`, `openMap`, `closeMap`) capture whatever wrapper existed at that point. All of today's wrappers of those functions are installed earlier, so nothing is bypassed today. `restartBtn`/`againBtn` are intercepted by later capture listeners (8567, 8672, 9355).

### 11.5 Globals
- **Reads:** `state`, `p`, `enemies`, `boss`, `view`, `coop`, `dev`, `menuUI`, `touchAuto`, `clock`, `room` (through `isHalo` and the other room checks).
- **Writes:** `keys`, `mouse`, `touch`, `padPrevious`, `touchHintUntil`, `clock`, `lastFrame`, `accumulator`, `hudClock`, `coop._poseAt`, `coop.rendering`, `crt`, `fx`, `volume`, `musicVolume`, `announcerVolume`, `geoGlow`, `touchAuto`, `showHud`, `autoFullscreen`, `state.mode` (crash path), `menuUI.practice`, and the per-room pad latches.

## 12. Bugs, oddities and improvements

### 12.1 Provable bugs
1. **B6: Select opens the map for one frame.**
   - In play the wrapper takes branch B. The base poller opens the map at 8939, but the wrapper then stores `menuUI.pad` without `map` (8830).
   - On the next frame the map overlay is active (branch C), and `pressed(8)&&!menuUI.pad.map&&state.mode==='map'` (8840) is true while Select is still held, so it calls `closeMap()`. The branch-A object at 8824 also lacks `map`.
   - This hits every role: solo, the co-op host (whose map pauses the team) and the co-op guest (whose `openMap` wrapper also switches to mode `map`). Confirmed by reading: `menuSync(null)` in play leaves no active overlay (branch B), and `openMap` → `setOverlay('mapOverlay')` makes the map the active overlay for the next frame (branch C). A human press lasts far longer than one frame, so the map always closes about 16 ms later. The only way to keep it open from the pad is to release Select within one frame.
   - Fix: give every pad button one edge latch, owned by one router that records the button once per frame, whatever screen handled it.
2. **A gamepad cannot choose a room on the circuit map.** Menu navigation focuses `<g tabindex="0" role="button" data-room>` nodes (they pass `menuFocusables`). On A, `focus.matches('button,summary,a,input[type=checkbox],input[type=radio]')` is false for an SVG `g`, so nothing happens (8837).
3. **Arrow keys do nothing on a map room node.** `menuKeydown` returns at `if(target?.closest('[data-room]'))return;` (8790), before its arrow handling. The keys fall through to the main handler, which only adds them to `keys`. On a node, P also reaches `togglePause` and closes the map, while P elsewhere on the map does nothing.
4. **Pad index inconsistency.**
   - Robotron EMP, Tilt magnet and Gauntlet potion read `getGamepads()[0]` only (8929-8931).
   - Movement, Ringfall and the experimental rooms use the first *connected* pad; the base system poller uses the first *non-null* pad (no `connected` check); class choice uses the first truthy pad.
   - A controller in slot 1 (common after a reconnect) moves and fires but cannot use Y in those three rooms.
5. **Dev-mode pad branch drops the perk latch.** `padPrevious={map,start,confirm,back}` (8938) and `gChoicePad` (7641) remove `wipe`. A trigger held while leaving Dev Mode fires the perk on the first play step.
6. **Mouse fire ignores chorded buttons (verifier-corrected).** The earlier claim, that releasing the right button while holding the left stops firing, is wrong. Under Pointer Events, `pointerdown` fires only when the first button goes down and `pointerup` only when the last button comes up. Presses and releases in between arrive as `pointermove`, which this code ignores for button state (8875). The real faults are these:
   - Holding right or middle first and then pressing left never starts firing. The left press is a `pointermove`, and the first `pointerdown` had `button!==0` (8871).
   - With left held, pressing another button and then releasing left keeps firing (`mouse.down` stays true) until the last button is released (8877).
   The fix is to derive fire from `e.buttons & 1` on pointerdown, pointermove and pointerup.
7. **The mouse keeps steering aim after you switch device.** `mouse.active` is only cleared by touch. A gamepad player with a cursor over the canvas snaps to face the cursor whenever the right stick is released (8905 runs before the pad), and the crosshair stays drawn.
8. **Touch sticks die on every `clearInputs()`.** This includes every room transition and resize. The finger is still down but is never re-adopted (8874 matches only existing ids), so touch players must lift both thumbs after each door.
   - One door clears inputs up to six times: `transition` (1103), `enterCircuitRoom` (2608), entrance start (1523), entrance end (1537), rule card shown (1546) and rule card dismissed (1555). A co-op guest adds one more on each room change it receives (4122).
   - The first canvas press in play also calls `enterImmersive()` (arcadeSetup 7330, registered before the stick handler) when auto fullscreen is on. If the browser grants fullscreen and the viewport size changes, `syncViewport` clears inputs (1001), which kills the stick that press just created.
9. **The frame crash path is fragile (8958).**
   - It forces `state.mode='pause'` from any mode (title, map, Dev).
   - It does not stop voice or restore the co-op player context (`p`, `C.cyan`).
   - It leaves `BROADCAST INTERRUPTED` in `#pauseHeading` for every later solo pause (only the co-op teardown at 3956 resets it).
   - It writes its caption into the hidden broadcast bar.
   - After an exception inside `update` the backlog is not drained; RESUME re-enters the same failing code; a persistent render error loops every frame (overlay churn, console spam).
   - `requestAnimationFrame(frame)` sits after the `try/catch`, and the catch body has no guard. If the handler throws (for example `setOverlay` → `menuSync` / `roomEditorHUD` hitting the same broken state), the loop is never rescheduled and the game freezes for good with no message.
   - `coopDrawPlayer` swaps `p` and `C.cyan` (4198) and restores them at 4202 with no `finally`. A throw between the two leaves the wrong player and colour in place, and the crash handler does not repair them.
10. **Dead feedback.**
    - `#touchHint` (hidden by 7355), so `touchHintUntil`, `show-touch-hint` and the `setInputMode` text do nothing.
    - `#inputHint` (the footer is hidden), so the gamepad connect message is never seen.
    - `#pauseBtn` (the toolbar is hidden).
    - The `touchPulse.show` class in `setOverlay` (overridden by CSS).
    - `#restartBtn`'s `startGame` listener (always intercepted).
11. **`adaptiveLayout()` runs twice per frame** (8954 and 3483).
12. **Undocumented bindings.** F (fullscreen), RT (fire), LB/RB/LT (perk; only perk H's hint mentions the left trigger), E (take a field weapon in Ringfall; its guide says "Walk over a field weapon to take it") and the whole Ringfall pad map are in no help text. The help line "Q · Gamepad Select · Pause menu" (8582) lists three separate routes: the key, the pad button and the pause menu's Map button. It does not claim that Q works from pause. Even so, a plain Q does nothing while paused (`menuKeydown` swallows it outside `map`, 8794/8799), and Select does nothing while paused (branch C only closes the map), which players may not expect.

### 12.2 Oddities to keep or change on purpose
- Simulation actions fire from DOM events or the per-frame poll, outside the fixed step. That covers Space, E, T, Z, the pad perk (inside `inputVector`, mid-step), the pad Y actions and the touch buttons. The host applies them at once. `inputVector` polls devices once per step (up to 6×, 16× at 3× speed; see 3.10), including the pad perk edge and an O(enemies) aim-assist search each step.
- `keys.add` comes before the repeat check (8850), so OS auto-repeat restores held keys after a clear. The rewrite should restore held keys deliberately rather than by accident.
- Touch aim fires whenever the aim finger is down, even in its dead zone.
- Move-only auto-fire snaps 100 % to the nearest target at any angle; the aim stick pulls 65 % inside ±13°. Classic rooms have no line-of-sight check, so assist targets enemies behind walls.
- In Gauntlet, aim assist skips Death while you have potions.
- The left stick replaces touch and keyboard movement outright past 0.2, with no rescaling (a 0.21 push moves at 21 %). The right stick has no hysteresis at 0.26.
- A guest's aim is computed from the simulated/predicted position, while the player is drawn at the blended pose plus visual error (8950 vs 479), so it can be off by a few pixels while corrections decay.
- A hidden tab pauses the game; for a co-op host that pauses the whole team.
- During the Gauntlet class choice, Escape and Start cannot pause (the keydown capture swallows keys; `gChoicePad` returns before the base poller).

### 12.3 Improvements for the rebuild (keep every feature)
1. One input router (`input/`) with bindings as data. Device sampling happens once per frame into a quantized input frame; UI actions (pause, map, sound, back, view, fullscreen) are separated from game input; each button has one edge latch. This fixes B6 and bugs 4-5 by construction.
2. Perk, leave vehicle, room action, Ringfall actions and view toggle become press counts or commands in the input frame, so exactly one step consumes each press, deterministically for replays and co-op.
3. Aim assist moves into the simulation (`sim/players/`), fed by an auto-fire flag. Each room supplies a targeting hook (cloak, cover, LOS, hulks, Death-with-potions). Add LOS in classic rooms if walls exist; keep the 760 / ±0.23 / 800 / 0.65 numbers as tunables.
4. Gamepad:
   - use the most recently active connected pad everywhere;
   - rescale dead zones (`(len-dz)/(1-dz)`) and add hysteresis;
   - A activates `[role=button]` map nodes;
   - bind the view toggle (for example R3) and mute (for example L3);
   - show a visible "Controller connected" toast;
   - add a "press any key or tap to enable sound" prompt for pad-only players, since browsers do not treat gamepad buttons as a gesture.
5. Keep touch sticks alive across room transitions and resizes (clear only on pause, blur or hidden); let a finger that is still down re-adopt its stick.
6. The most recent aim device wins: a keyboard/pad aim clears mouse aim until the mouse moves again. Mouse fire follows `buttons & 1` on every pointer event, so chorded presses behave.
7. Crash screen per the rewrite map (2.6): save the session, show BROADCAST INTERRUPTED with Restart (not Resume), reset the heading on the next normal pause, stop audio, never loop.
8. Arrow-key navigation on map nodes. Q opens the map from pause. Document F, the triggers and the Ringfall pad map in help and Settings → Controls.
9. Delete the dead hint elements, or make the touch hint actually show for its 6 s / 1.4 s windows.

## 13. Verifier additions

An independent check against `legacy/js/game.js`. The corrections are applied in place above, marked "verifier-corrected". The following are gaps the first pass missed. Every item was read in the code.

### 13.1 When `inputVector` actually runs
- **Host or solo:** base `update` calls `updatePlayer` only in `play` (not `title`), and not during the entrance (3091), the rule card (3092), `state.freeze>0` (3094) or `phase==='transition'` (3108). `updatePlayer` returns early when `state.lives<=0` or `p.deadT>0` (2860). During those windows nothing polls the pad perk edge, so `padPrevious.wipe` goes stale. A trigger pressed and released inside the window is lost. One held across it produces an edge on the first live step. After the entrance or the rule card, `canUsePerkAction` rejects that edge because `arcadeInputLock` (0.15 s or 0.18 s) is still running, and the latch then absorbs it. After a respawn, a freeze or a transition there is no lock. A trigger pressed during that window and still held therefore fires the perk at once, for example a tactical roll the moment the player respawns. A trigger already held before the window keeps its latch, so it does not fire.
- **Co-op guest:** `coopFrame` calls `inputVector()` once per frame whenever mode is `play`, including while dead, out of lives or on the rule card (4176). The only gates are `document.hidden` (blank input) and the `coop.testInput` override. Its pad perk edge therefore calls `usePerkAction` → `coopAction('perk')`, or `coopClaimLife()` when out. `coopFrame` runs before `pollPadMenu` (8954), so for an out guest the left-trigger edge claims through `inputVector` first. The base poller's claim (8937) then sees `padPrevious.wipe` already set, so there is no double claim.
- **Frame stepping:** `devAdvance` (6684) calls `clearInputs()` and forces `play`. `roomEditorStep` (9200) does not clear. Both call `update(STEP)` directly, so `inputVector` reads the **live** gamepad (sticks, triggers, the perk edge) and the still-active mouse aim during stepping.
- **Defensive default:** `touch.aim.screenAngle??=touch.aim.angle+view.rotation` (8903) runs before the aim-stick read. Sticks are always created with `screenAngle`, so it only guards a malformed stick.

### 13.2 Modifier keys bypass the menu handler
`menuKeydown` returns at 8771 for any Ctrl/Meta/Alt combination (after the room-editor shortcuts at 8770). The key then travels on to the later capture listeners and the main bubble handler, which never checks modifiers.
- In menus: Ctrl/Alt+Esc or Ctrl/Alt+P while paused → `togglePause` → resume. Ctrl+Q while paused → `openMap` (a plain Q is swallowed). Ctrl+M mutes and Ctrl+F toggles fullscreen.
- In play: Ctrl/Cmd+F toggles fullscreen instead of the browser's Find. Ctrl/Cmd+P pauses, and `preventDefault` suppresses the print dialog. Ctrl/Cmd+S adds `KeyS` (moves down) and its `preventDefault` suppresses Save.
- Browser-reserved shortcuts (Ctrl+W, Ctrl+T and so on) never reach the page.

### 13.3 Physical key codes
Every game binding uses `KeyboardEvent.code` (physical position), so WASD/IJKL keep their shape on AZERTY and similar layouts. The printed letters then differ from the help labels: the physical Q, M, Z, P, F, E and T keys carry other letters on AZERTY. Only `#hudBonuses` (8960), `#circuitSvg` (8963), menu tabs (8361), room-editor tabs (9340) and `#compactWeapon` (7374) read `e.key`. `NumpadEnter` has code `NumpadEnter`, so it never triggers the menu default action, rule-card dismissal or Dev number commit (only native button activation).

### 13.4 Canvas and pointer extras
- `menuSync` sets `canvas.inert = !!overlayName` (8706). While any menu overlay is up, the canvas gets no pointer events or focus. The entrance, rule card and `netwait` are not overlays, so sticks and mouse aim can be created then. The rule-card dismissal and the entrance end clear them.
- `arcadeSetup` registers a passive canvas `pointerdown` (7330, before the stick handler at 8864). In `play` it calls `enterImmersive()`, which requests fullscreen once per page (`immersiveTried`), only when `autoFullscreen` is on and `navigator.userActivation.isActive`. Other callers: `devStart` wrapper (7325), `beginGeometryPractice` (925), `#coopReady` click (7329), `fullscreen()` (1016, forced) and the auto-fullscreen setting (9361, forced).
- `arcadeBindGesture` (7310-7322), used by `#exitVehicle` and `#compactWeapon`:
  - pointerdown needs `play`, an enabled element and (for a mouse) button 0. It calls `preventDefault` and `stopPropagation` and captures the pointer.
  - The hold timer (450 ms) fires only if the same press is still current, the mode is `play` and the room is unchanged.
  - pointerup fires the tap only if no hold fired, the mode is `play` and the room is unchanged.
  - Moving more than 22 px cancels both tap and hold.
  - Each bound element also adds its own window `blur` and document `visibilitychange` listener to cancel a pending press.
  - A `click` with `detail===0` (keyboard or assistive tech) fires the tap.
- `#exitVehicle` label and state (arcade `updateHUD`, 7179-7189):
  - Labels: `EXIT` in a vehicle. Experimental rooms show `xActionLabel()`: BOMB / TETHER (RELEASE while tethering) / SQUID ROLL / BRAKE / VAULT, or `READY n.ns` while it recharges. Ringfall shows FRAG or PLASMA plus the grenade count. Robotron shows `EMP n`. Tilt shows MAGNET / LAUNCH / `COOL ns`. Gauntlet shows `POTION n`.
  - It is hidden in classic rooms on foot, and disabled when not in `play`, while dead or when out of lives.

### 13.5 Gamepad poller details the spec omitted
- **Branch A latch holes (rule card, 8824):** `padPrevious.map`, `padPrevious.back` and Ringfall's `hLocal.pad[]` are not synced, and `hPollPad` / `xPollPad` do not run.
  - A Select held through the dismissal opens the map on the next frame, and B6 then closes it.
  - A B held through it calls `leaveVehicle` if the player is in a vehicle.
  - A Y held after dismissing the Ringfall card makes `hPollPad` see a fresh edge and call `hAction('swap')`. That call is refused by `arcadeInputBlocked()` (the 0.18 s lock), and the latch is then set, so nothing happens.
  - Room actions (`xAction`, `hAction`, `rEMP`, `tMagnet`, `gPotion`) and perks are all guarded by `arcadeInputBlocked()`. `openMap` and `leaveVehicle` are not.
- **Class choice (`gChoicePad`, 7630-7642):**
  - With no pad, or when `getGamepads` throws, it returns `true`, so the base poller is skipped entirely: no Start, Select or B.
  - When every hero button is disabled (already chosen), it only latches A and returns without replacing `padPrevious`.
  - Horizontal input wins over vertical, and the D-pad and stick values add together before the sign is taken.
  - The column count is read from CSS once per choice and cached in `gClassPad.cols`.
- **Dev panel:** in mode `dev` the wrapper takes branch B (base poller only), so the pad cannot move focus in the Dev panel. B closes it (`devClose` returns to `dev.returnMode`, which may be `play`), and nothing else works.
- **`netwait` (co-op guest waiting for the host):** no overlay is active and the mode is not `play`, so M, F and held-key tracking are all that work. Esc/P/Start (`togglePause` ignores `netwait`) and Q/Select (the guest's `openMap` refuses) do nothing, and canvas presses are ignored.
- **Unguarded `getGamepads`:** the Robotron / Tilt / Gauntlet Y polls (8929-8931) call `navigator.getGamepads?.()` with no `try`, unlike every other poll. If the call throws (browsers may raise a SecurityError when a permissions policy blocks gamepads, for example in an iframe without `allow="gamepad"`), the exception reaches `frame`'s catch. In those three rooms every frame then shows the crash screen. This is plausible, not observed.
- `pad.axes[i]||0` turns a missing or NaN axis into 0. Stick magnitude uses `Math.hypot` (radial) in `inputVector`, but the menu and class-choice code test each axis separately (square gates).

### 13.6 Frame and render extras
- `coopRenderPosition` (3633) returns the raw position when `coop.rendering` is true. Code inside the guest render wrapper that calls it again therefore does not apply the blend and visual error twice.
- The base `render` returns right after `arcadeDrawEntrance()` while the entrance is active (3485), so no touch sticks, crosshair or flash draw during the entrance.
- `setOverlay` (base 1032) also sets `body[data-mode]` and calls `audio.music(mode==='play')`. `body[data-mode=play]` is what shows `#touchPause`, `#openMap` (when the room has exits) and `#arenaView` to **all** players, not only in touch mode.

### 13.7 More player-facing text
| Text | Where |
|---|---|
| `Keyboard, mouse, gamepad, and touch.` (help footer) | 8591 |
| `Press Z to change between the full arena and close view. Change sound and display options in Settings.` (help small print) | 8585 |
| `Scan lines` button (aria-label `Toggle screen scan lines`); `Toggle full screen` button | 8547 |
| aria-labels: `#touchPause` "Pause and settings", `#openMap` "Open the circuit map", `#exitVehicle` "Leave the vehicle" (then rewritten per room, 7189), `#touchPulse` per perk (3519, for example "Starting perks are disabled in themed rooms") | index.html 43-45, 3519, 7189 |
| Ringfall controls: `X swaps weapons. G changes grenade type. T throws a grenade. F uses melee. R reloads. Walk over a field weapon to take it. On touch screens, tap the weapon name to swap; hold it to change grenade type. Tap the room action to throw; hold it for melee. …` (does not mention E or any pad button) | 8240 |
| Co-op guest `netwait` text: `WAITING FOR THE HOST` / `No recent game update. Controls will return when the connection recovers.` | 4172 |

### 13.8 More device state
| Field | Notes |
|---|---|
| `menuUI.ready`, `menuUI.activeOverlay`, `menuUI.splash` | gate `menuKeydown` and pick the pad branch (8235, 8702) |
| `immersiveTried` | auto fullscreen is attempted once per page (974, 1011) |
| `viewportFrame` | rAF id of a pending `syncViewport` (974, 1004) |
| `mapReturn`, `howReturn`, `focusedBeforeModal` | where Q/Select/Esc return to (2693, 3529) |
| `coop.localMenu` | a guest's local pause/map/help while its world keeps running (4606-4614) |

### 13.9 Spot-check log (claims confirmed against the code)
- `STEP=1/60`, `BOUNDS` 12/948/22/538 (15)
- `C.cyan #6ef1d2`, `C.gold #ffd766` (21)
- mouse initial `{x:660,y:280}` (340)
- stick radius 0.13 clamped to 38-56 (8854)
- dead zone 4 px and full strength at 0.7 radius (8860)
- angle threshold 0.02 (8861)
- knob offset 0.6 and ring 13 px, alphas 0.34 / 0.62, base colour `#b6d9d2` (8920-8921)
- hint window 1.4 s (8870); 6 / 6 / 4 s (1034, 1537, 6642)
- assist range 760, cone 0.23, weight 800, pull 0.65 or minigun 1 (8888-8903)
- spawn skip above 0.34 with spawn starting at 0.55 (1065)
- pad dead zones 0.2 / 0.26 (8909-8910)
- menu 0.6 / 210 ms (8835-8836); class choice 0.65 / 220 ms (7636-7638)
- gesture 450 ms / 22 px (7317-7319)
- locks 0.18 / 0.15 s (1552, 1537)
- co-op staleness 350 ms (3580) and silence 3.5 s (4172)
- dt cap 0.085, backlog 0.3, HUD 0.08 (8954-8958)
- `sim.speed` field 1 / 0.1-3 (6336); `inspect.key` choices (6309, 6485)
- capture-listener order (8802, then 1672 via `arcadeSetupPresentation`, …, 4533 via `recordSetup`)
- restart intercepted (8567); again intercepted (8672, 9355)
- B6 (8830 vs 8840-8841)
- map nodes are not activatable from the pad (8837)
- default settings 0.65 / 0.55 / 0.85 (28-30)
- `#touchHint` hidden (7355); `.footer` and `.broadcast-bar` hidden (responsive-layout.css:6)
- `BROADCAST PAUSED` is restored only by the co-op teardown (3956)
