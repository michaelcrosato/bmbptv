# Presentation: full-screen rooms, shared arcade HUD, local camera, route, extended floor

Legacy source: `legacy/js/game.js` (read-only) lines 6999-7469, plus the non-Tilt, non-Gauntlet-class parts of 7470-7708
(`drawExtendedFloor` 7470-7490, the objective wrapper 7580-7587 as it touches the shared line, the HUD wrapper 7671-7672,
and the `.boss-hint` CSS 7707-7708). All line numbers are `game.js` unless a file is named.
`renderer-hud.md` summarises several of these functions from the renderer's side. This spec owns them; where the two
differ, this one is the fuller read.

## 1. Purpose

The layer between the simulation and the player's eyes: the one-line objective, boss bar and hint, banner, "NEXT ON BMBP" card, off-screen arrows, the one-button room action and the Halo gun button.
It also owns the device-local camera (near/full view, the portrait turn, smooth zoom, Z key, saved choice), the 9-level route constants, and the extended arena floor rail.
It also changes some shared rules through runtime wrappers: announcements are capped at 2.2 s, gift choices time out after 10 s, and Ringfall and Robotron get short start banners. The "full-screen room geometry" block now moves nothing, but some of its outputs are still load-bearing (section 3.1).

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| Header comment "RESPONSIVE ROOM GEOMETRY" | 6999-7001 | claims anchors move; they no longer do |
| `adaptive` object `{kind,frame,key,busy}` | 7002 | |
| `AP(q)` (shallow copy), `AX(x)`, `AY(y)` (identity) | 7003, 7007, 7008 | about 212 call sites on 53 lines (AX 109, AY 103, AP once as `.map(AP)` at 2860), mostly Tilt/Robotron/Halo 5182-6206; all no-ops |
| `ADAPTIVE_DOORS`, `ADAPTIVE_BUMPERS`, `ADAPTIVE_TARGETS` (startup copies) | 7004-7005 | |
| `adaptiveTheme(theme=room)` → halo/robotron/tilt | 7006 | |
| `adaptiveReset()` | 7009-7015 | called first in `resetRun` (1031) |
| `adaptiveExitPoint(side)` | 7016 | door minus 40 inward |
| `adaptiveFrame()` | 7017 | always the whole viewport |
| `adaptivePrepare(theme)`, `adaptiveLayout()` | 7018-7037 | the per-frame camera driver |
| `adaptiveSetupStyles()` CSS (`#adaptiveRoomStyles`) | 7038-7127 | rules at 7101, 7102, 7104, 7105, 7112, 7124; rest blank |
| Header "SHARED ARCADE PRESENTATION / v11" | 7128-7129 | |
| `announce` wrapper (2.2 s cap, drops `sub`) | 7130-7133 | |
| `offerSponsorGifts` wrapper (`giftChoiceLeft=10`) | 7134-7135 | |
| `update` wrapper: gift timeout, Gauntlet hero fallback timer | 7136-7155 | |
| `arcadeHideRoomHUD`, `hHUD`, `rHUD`, `tHUD`, `gHUD` | 7156-7164 | the only definitions of these four |
| `arcadeAction(hold)` | 7165-7174 | one-button room action |
| `updateHUD` wrapper: action button label, count and aria; Halo gun label; MAP button | 7175-7200 | |
| `arcadeObjective()` | 7201-7219 | |
| `ARCADE_BOSS_TYPES`, `ARCADE_MARKER_TYPES`, `ARCADE_PASSIVE_TYPES` | 7220 | |
| `arcadeBoss()` | 7221-7226 | |
| `arcadeBossHint()` | 7227-7238 | |
| `syncBossHint()` | 7239-7243 | |
| `drawCircuitHUD()`: objective line and Halo/Gauntlet health bars | 7244-7260 | |
| `drawExpansionHUD(){}` (empty) | 7261 | |
| `drawArenaHUD()`: boss bar, banner, transition card | 7262-7276 | |
| `adaptiveMarkers()`: off-screen arrows | 7277-7301 | |
| `layoutSponsorGifts()` | 7302-7306 | |
| `hStart` / `rStart` wrappers (short start banners) | 7307-7309 | |
| `arcadeBindGesture(el,tap,hold)` | 7310-7323 | |
| `devStart` wrapper (fullscreen) | 7324-7325 | |
| `arcadeSetup()`: body class, fullscreen hooks, CSS `#sharedArcadeUI` (7333-7361), perk text, gesture binding, pause note | 7326-7378 | |
| Header "LOCAL VIEW / LINEAR ROUTE" | 7380 | |
| `CAMERA_KEY`, `cameraChoices`, load from storage | 7381-7382 | |
| `cameraAxis`, `cameraMode` | 7383-7384 | |
| `cameraMotion`, `cameraReducedMotion` | 7385-7386 | |
| `cameraDepth(q)` | 7387 | draw-order key |
| `cameraTarget()` | 7388-7396 | |
| `cameraLayout(now)` | 7398-7426 | |
| `cameraButtonSync()` | 7428-7435 | |
| `toggleArenaView()` | 7437-7445 | |
| `CIRCUIT_MODE`, `CIRCUIT_ROUTE` | 7447-7448 | |
| `circuitMain`, `circuitNext` | 7449-7450 | |
| `startRoute`, `routeLobbySync` | 7451-7452 | |
| `viewRouteSetup()`: `#arenaView` CSS and button, Z key, `#menuCoopRoute`, view help, `openMap` wrapper | 7454-7468 | |
| `drawExtendedFloor()` | 7470-7490 | |
| Tilt `arcadeObjective` wrapper (Tilt-owned, noted here) | 7580-7587 | |
| `updateHUD` wrapper that calls `gChoiceUI()` and `syncBossHint()` | 7671-7672 | |
| `.boss-hint` CSS (inside `MENU_REFRESH_CSS`) | 7707-7708 | |
| `#bossHint` element created | 8810 | menu setup |
| Setup order: `...adaptiveSetupStyles();arcadeSetup();viewRouteSetup();refineSetup();` | 8847 | |
| Related, outside the range: `placeAtEntry` 2594-2598, `drawCircuitWorld` exit rings 2751-2761, Halo door labels 6207, `view` and transforms 973-981, `render` 3483-3501, input rotation 8898-8915, `frame` 8954 | | |

## 3. Mechanics

### 3.1 Full-screen rooms (responsive geometry): what is actually load-bearing

Since it was written, every "anchor" has become a constant. Every value this block writes equals a value that was already there:
- `W=960`, `H=560`;
- `BOUNDS={l:12,r:948,t:22,b:538}` (the same as the declaration at line 15);
- the doors restored from `ADAPTIVE_DOORS`;
- Tilt bumpers and targets restored from copies (nothing else mutates them);
- `AX`, `AY` and `AP` are identities or copies.

`state.arenaSize={kind:'shared',w:960,h:560}` is written (7034) and never read. `adaptive.frame` is always `{x:0,y:0,w:view.w,h:view.h}`, so the clip in `render` (3486) and the Dev render (6878) is a no-op.

**Load-bearing outputs (keep):**

1. **`adaptive.kind`**: 'halo', 'robotron' or 'tilt' when the current floor theme is one of those, else null. It selects:
   - **Entry points** (`placeAtEntry`, 2596): the adaptive rooms use `BOUNDS`±35, the others use fixed points. See table 4.1.
   - **Exit rings** (`drawCircuitWorld`, 2756): the adaptive rooms use `adaptiveExitPoint(side)`, 40 units inward from the door centre (door minus 40 × the outward normal): `{x:d.x-[0,1,0,-1][side]*40, y:d.y-[-1,0,1,0][side]*40}`. The other rooms use fixed ring points. Tilt (5397) and Robotron (5724) draw these rings through `drawCircuitWorld`. Ringfall does not call `drawCircuitWorld`: it draws its own door slabs and puts the portal label text at `adaptiveExitPoint(i)` (6207).
   - In co-op the wrapper at 4585-4588 spreads the entry over the **connected** seats only (`n=group.length`, disconnected seats are not placed): `offset=(i-(n-1)/2)*32` along the door's wall axis. It moves x for side 0/2 and y for side 1/3. It also revives out players with 1 life (`deadT=0`, weapons reset, vehicle cleared, `r=10`, `grantInvulnerability()`), then the base sets `invuln=max(invuln,2.5)` and `circuit.doorLock=1`.
2. **`adaptivePrepare(theme)`** is the camera driver. It runs from `makeFloor(which)` (323), from `adaptiveLayout()` at the start of every `frame` (8954) and of every `render` (3483), from `syncViewport` (1002) and `toggleArenaView`, and on a co-op client after each applied snapshot (`adaptivePrepare(room)` at 4113, right after `room=msg.room`). Order:
   1. It returns if `adaptive.busy` (re-entrancy guard), then sets busy.
   2. `key=theme+':'+view.w+':'+view.h`. If the key changed:
      - reset W, H, BOUNDS and the doors (no-ops);
      - set `adaptive.kind`, and `adaptive.frame=adaptiveFrame()`;
      - `view.portrait=h>w`;
      - toggle the body classes `portrait-room` (no CSS reads it) and `adaptive-room`;
      - set `body.dataset.arenaLayout='portrait'|'wide'` and delete `dataset.arenaTight`.
   3. Always: `cameraLayout()`, `cameraButtonSync()`, and on the host or solo the `arenaSize` write.
   4. It clears busy in a `finally`.
3. **`adaptiveReset()`** (the first line of `resetRun`):
   - `adaptive.kind=null`, `key=''`, `frame=null`;
   - the constant resets;
   - `tLocal.canvas=null`, which forces Tilt's cached floor to repaint. **Not load-bearing any more:** `tFloor` (5337-5350) paints only from the constants W, H and BOUNDS, so the repaint produces an identical image;
   - remove the `adaptive-room` class, `data-arena-layout` and `data-arena-tight`;
   - `view.portrait=h>w`.
4. **`devSnapshot`** (6866) reports `viewport.frame=adaptive.frame` and `viewport.adaptive=adaptive.kind`.

**The `#adaptiveRoomStyles` CSS is almost entirely overridden.** `arcadeSetup` appends `#sharedArcadeUI` later, with rules of equal or higher specificity and `!important`:
- `#compactProtection` (7101, 7124): overridden by 7337.
- `#touchHint{display:none}`: duplicated by 7355.
- `#coopTeam` (7105): overridden by 7352.
- `.exit-vehicle` for tilt/robotron (7112): overridden by 7338-7340. Its `:not([data-arena-layout=side])` is always true, because 'side' is never set.
- `#devBadge` (7104): overridden except for `padding:2px 4px`.

The per-room `#compactProtection` placements are overridden in the same way: `.tilt-room` 5414, `.robotron-room` 5752-5754, `.halo-room` 6268-6278 and `body.gauntlet-room` 5146 all lose to 7337.

### 3.2 Announcement wrapper (7130-7133)

`announce(title,caption,voice='',duration=2.5,sub='')` becomes `base(title,caption,voice,min(2.2,duration),'')`. The base (1033):
- `state.hostQuiet=state.t+d+1`;
- `state.banner={text:title,sub:'',time:d,max:d}`;
- `state.caption=caption`, `state.captionT=max(d+2,5)`;
- `#a11yStatus.textContent=caption`;
- if a voice is given, `audio.say(voice,true)`.

Consequences:
- Every banner lasts at most 2.2 s, including callers that ask for 3, 3.2 or 3.5 s.
- No sub-caption is ever shown. `banner.sub` is never drawn anywhere (grep), so every `sub` string in the game is dead: 'PICK ONE / WALK TO AN EXIT', 'YOUR RUN ENDS ONLY AT THE CASH-OUT DOOR', 'NORTH TO CONTINUE / Q FOR MAP' and the rest.
- The caption lingers for 5 s.
- The banner timer ticks in `updateEffects` (3076): `time-=dt`, and at ≤0 the banner is set to null.

### 3.3 Gift offers and the 10-second choice (7134-7155, 7302-7306)

1. `offerSponsorGifts` (base 2819-2829) makes 3 gifts per seat, from distinct `BOOSTS` keys:
   - `{type,tier,owner:pid,index:0..2,x:480,y:280,bob,lock:.9,sponsor}`;
   - it then calls `layoutSponsorGifts()`;
   - the wrapper then sets `state.giftChoiceLeft=10`.
2. `layoutSponsorGifts()`, in world coordinates only:
   - `x=329+index*151`, which gives 329, 480 and 631;
   - `y` = 365 in Halo, 360 in the Gauntlet, 280 elsewhere;
   - `lock=.75`, which overrides the base .9;
   - in the Gauntlet, `Object.assign(gift,gSafe(x,y,22))`; in Halo, `hSafe(x,y,23)`.

   Every seat's three gifts share the same three spots. `drawSponsorGift` (3285) draws only the local owner's gifts, and only the owner can collect.
3. Collection (base `updateExpansion`, 2851): once `lock≤0`, a living owner within 25 units collects the gift.
4. The timer (the `update` wrapper) is host or solo only. It runs after the base step only when:
   - the mode was 'play' before the step and still is;
   - the phase was 'intermission' before the step and still is;
   - `!state.giftChosen` and `sponsorGifts.length>0`.

   Each step: `giftChoiceLeft=max(0,(giftChoiceLeft??10)-dt)`. At `≤1e-7`, for every seat (`coop.players`, including dead or disconnected ones, or `[p]` in solo):
   - take `personalGifts(seat)[0]` (the leftmost remaining, index 0 first);
   - set `lock=0`;
   - call `chooseSponsorGift(gift)` inside `coopWith(seat)` in co-op.

   When the last gift goes, the base sets `giftChosen=true` and the phase to 'exit' or 'secretExit'. The timer uses game time, so it stops while paused (the mode is not 'play'). It keeps running while the player is dead.
5. The objective line shows the countdown (3.8), and the markers point at your own gifts (3.11).

### 3.4 Gauntlet hero fallback timer (7150-7153; owned by the Gauntlet spec)

After the gift logic, in the Gauntlet, for each seat with `!q.gChosen`: `q.gChoiceLeft=max(0,(q.gChoiceLeft??10)-dt)`. At ≤1e-7 it calls `gSetHero(q,q.gHero||'warrior',false)`.

The class-choice overlay (7648-7658) returns before this wrapper runs, so the fallback timer is frozen while the overlay is open and only affects seats the overlay skipped: seats outside `gChoicePeople()` (disconnected, or with no lives) when the choice began or finished. `gInit` (4714) sets `gChosen=dev.active` and `gChoiceLeft=10` on a fresh entry, and `gSetHero` itself sets `gChosen=true` (4699), so Dev runs (including `gnt.skipClassChoice`) and return visits (`gInit(true)` returns before touching seats) never reach the fallback. `gChoiceFinish` sets `gChoiceLeft=0` for the seats it resolves.

### 3.5 Room HUD body classes (7156-7164)

`arcadeHideRoomHUD(theme)` toggles `gauntlet-room`, `halo-room`, `robotron-room` or `tilt-room` on `<body>`, set when `room===theme`. `hHUD`, `rHUD`, `tHUD` and `gHUD` are its four callers. The base `updateHUD` (3511) calls them every refresh, and Dev actions call them too (5142, 5404, 6247). No room-specific dashboard exists any more; the classes only select CSS.

### 3.6 One-button room action (7165-7174) and its label (7176-7189)

`arcadeAction(hold=false)` returns false when `state.mode!=='play'`, `p.deadT>0` or `state.lives<=0`. Otherwise it takes the first matching branch:
1. A vehicle: `leaveVehicle(false)`.
2. X room: `xAction()`.
3. Halo: `hAction(hold?'melee':'grenade')`.
4. Robotron: `rEMP()`.
5. Tilt: `tMagnet()`.
6. Gauntlet: `gPotion()`.
7. Otherwise: false.

The button is `#exitVehicle`, bound in `arcadeSetup` (7372):
- tap: `arcadeAction(false)`;
- hold (450 ms): `arcadeAction(true)` in Halo, else `arcadeAction(false)`, so a hold anywhere else acts like a tap.

Keyboard players use the rooms' own T listeners and E for the vehicle. The gamepad uses button 3 (Y), polled per room. This button is touch-only (CSS, 3.19).

The `updateHUD` wrapper runs after the base:
- `label='EXIT'`, `usable=!!p.vehicle`. Without a vehicle:

  | Room | Label | usable |
  |---|---|---|
  | X room | `xActionLabel()`: 'BOMB', 'TETHER' ('RELEASE' while tethering in haunted), 'SQUID ROLL', 'BRAKE', 'VAULT', or 'READY n.ns' during cooldown (2243) | yes |
  | Halo | `p.hGrenadeKind?'PLASMA':'FRAG'` | yes |
  | Robotron | 'EMP' | yes |
  | Tilt | 'LAUNCH' if one of the balls has `held===p.pid??0`; else 'COOL '+ceil(lockT)+'s' if `lockT>0`; else 'MAGNET' | yes |
  | Gauntlet | 'POTION' | yes |
  | ordinary room or Geometry | 'EXIT' | no, hidden |

- `action.hidden=!usable`; `action.disabled` = mode≠play, or `deadT>0`, or `lives<=0`.
- Count: Halo `p.hGrenades[p.hGrenadeKind??0]`, Robotron `rState().emp`, Gauntlet `p.gPotions`, otherwise none. The text is `label+' '+count` when not in a vehicle and the count is finite, else `label`.
- `aria-label`, first match wins:

  | Condition | aria-label |
  |---|---|
  | vehicle | 'Leave vehicle' |
  | X room | `xControls()` (1921) |
  | Halo | 'Tap to throw a grenade. Hold to strike.' |
  | EMP | 'Use rescue EMP' |
  | label starts with 'COOL ' | 'Magnet cooling. N seconds.' |
  | MAGNET | 'Catch a nearby steel ball' |
  | LAUNCH | 'Launch the held steel ball' |
  | POTION | 'Use a magic potion' |
  | otherwise | 'Leave vehicle' |

- `#openMap.hidden = portalList().length===0`: the MAP button shows only when a door is open.

### 3.7 Halo gun label (7190-7198)

When `isHalo()&&p.hGuns`:
- `gun=hGun()`, `w=H_GUNS[gun.id]`.
- Status: 'RELOAD' if `reload>0`; else 'COOLING' if `lock>0`; else 'CHARGING' if `charge>0`; else '∞' if `hInfiniteAmmo()`; else `String(ammo)`.
- Text: `w.short+' / '+status`, for example 'MA5 / ASSAULT / 32'. The colour is `w.color`.
  - Perk E would show every gun as `short[id]+' '+status`, joined with ' + '. Perk F would add ' LV n'. Both are dead, because `currentPerk()` is null in themed rooms (378, 376).
- `role=button`, `tabIndex=0`.
- aria: `w.name+'. '+status+'. Tap to swap. Hold to change grenade type.'`.
- `#compactLives` aria: `lives+' lives. '+ceil(hHP)+' health. '+ceil(hShield)+' shield.'`.

Otherwise it removes role, tabindex and aria-label.

Gestures on `#compactWeapon` (7373-7374):
- tap: `hAction('swap')`;
- hold: `hAction('type')`;
- Enter or Space while focused: swap. `stopPropagation` keeps it from reaching the global Space perk handler. No repeats.

The wrapper does not check `p.vehicle`. A Dev-boarded vehicle in Halo therefore gets its vehicle label overwritten.

### 3.8 Objective line (7201-7219, 7244-7250, Tilt wrapper 7581-7587)

`arcadeObjective()`, first match wins:

1. Tilt wrapper (runs first): Tilt `stage==='banks'` with `t.assault`:
   - when `a.done`: 'TARGETS n/9';
   - else: 'ASSAULT w/3 / '+(a.left + live non-engine enemies)+' LEFT / TARGETS n/9'.
2. Intermission with gifts: ('PICK YOUR BONUS' if you have gifts, else 'WAITING FOR TEAM') +' / '+ceil(giftChoiceLeft??10)+'s'.
3. Open doors: 'CLEAR / '+portalList()[0].label, for example 'CLEAR / NEXT: MOTOR POOL', 'CLEAR / CASH OUT' or 'CLEAR / RETURN: MONEY PIT'. Other labels from `portalList` (2572-2580): 'END ROOM TEST' (any off-route room such as a themed room, whose `circuitNext` is null so the door leads to 'finish'), 'FINISH ROOM TEST' (room editor test), 'NEXT TEST: '+short and 'FINISH MAP TOUR' (Dev map tour). Only entry [0] (the north route door, or the south return door in a secret room) is shown; the secret door's label never appears in the objective line, only as its 'SECRET' marker and the world ring.
4. X room: `xObjective()` (2241).
5. Halo, when `hState()` exists (else ''), by stage:

   | Stage | Text |
   |---|---|
   | relays | 'RELAYS c/3' |
   | hunters | 'HUNTERS n' (live hHunter) |
   | zealot | 'SILENT JUDGMENT' |
   | extract | 'HOLD / '+ceil(max(0,dv('halo.evacSeconds',12)-extraction))+'s' |
   | clear | falls through |

6. Robotron: 'WAVE w/5 / SAVED n', plus ' / RESCUE ns' during the 'rescue' stage (`ceil(breakT)`). It always returns when `rState()` exists.
7. Tilt:

   | Stage | Text |
   |---|---|
   | banks | 'TARGETS n/9' |
   | multiball | 'MULTIBALL ns' (`ceil(multiT)`) |
   | boss | 'TILT ENGINE' |
   | other | '' |

8. Gauntlet: 'THE HOLLOW KING' during the boss stage, else 'SEALS d/4 / KEYS k'.
9. Combat phase: 'INCOMING ns' while the encounter is open (`incomingSeconds()`), else `hostileCount()+' LEFT'`.
10. Phase 'bonus' or 'secretBonus': `ceil(bonusT)+'s'`.
11. Otherwise ''.

`drawCircuitHUD()` runs in play only:
- Position `x=safe.l+12`, `y=safe.t+65` (+16 while `timedProtection(p)>0`), `max=view.w-safe.l-safe.r-78`.
- `stage=roomEditor.test?-1:CIRCUIT_ROUTE.indexOf(circuit.current)`.
- `title=(stage>=0?(stage+1)+'/9 ':'')+roomDef().short+' / '+objective`, for example '1/9 MONEY PIT / INCOMING 42s'.
- Drawn only if `showHud && objective`: `fittedText(title,x,y,max,min(1,max/textWidth(title,1)),C.cyan,'left')`. That is pixel font scale ≤1 (7 px tall), with a shadow.

Because the text is empty in 'intro', 'bossIntro', 'boss', 'jackpot' and 'transition' in ordinary rooms and the House, the whole line, route position included, vanishes during the final boss fight.

### 3.9 Boss detection, hint and bar (7220-7243, 7264-7266)

- `arcadeBoss()`, first match:
  1. X room: `xBoss()` → `{q,name:X_NAMES[type]}`.
  2. `boss` alive: `{q:boss,name:'THE HOUSE'}`.
  3. The first live enemy of type `hZealot`, `tEngine` or `gWarden`, with name 'SILENT JUDGMENT', 'TILT ENGINE' or 'THE HOLLOW KING'.
  4. Otherwise null.

  `name` is never displayed (dead field).
- `arcadeBossHint()`:
  - '' unless `THEMED_ROOMS.has(circuit.current)`. The House is not themed, so it never gets a hint.
  - No boss: 'FLANK HUNTERS / SHOOT THEIR BACKS' in Halo's hunters stage, else ''.
  - X enemy: `xBossHint(q)` (2133-2137).
  - `tEngine`: 'CATCH A BALL / WAIT FOR OPEN CORE' if `spawn>0||tPause>0||!tOpen`, else 'CORE OPEN / LAUNCH A STEEL BALL'.
  - 'PHASE CHANGE / WAIT TO ATTACK' if `spawn>0||gPause>0||hPhaseT>0||transitionT>0||phase==='bossIntro'`, or in Halo with `hState().ready>0`.
  - `hZealot`: `hShield>0` → 'BREAK THE SHIELD WITH PLASMA', else 'SHIELD DOWN / FIRE NOW'.
  - `gWarden`: 'SHOOT THE KING / DODGE THE SPELLS'.
  - Otherwise ''.
- `syncBossHint()` runs in the last-but-one `updateHUD` wrapper (7672), about 12 Hz (see 13.1) plus forced refreshes:
  - `#bossHint` text = the hint in modes play and devStep, else '';
  - hidden when empty;
  - the `protected` class while `timedProtection(p)>0`.

  CSS 7707-7708:
  - `position:absolute`, `z-index:5`, `top:calc(101px + safe-top)` (117 px with `.protected`);
  - centred with `left:50%` and `translateX(-50%)`, `width:max-content`, `max-width:calc(100% - 32px)`, `margin:0`, `padding:5px 9px`, `text-align:center`;
  - `[hidden]{display:none}`;
  - the element is a `<p class=boss-hint id=bossHint role=status hidden>` appended to `#screenWrap` by `menuSetup` (8810), which runs last (9364), so screen readers announce each new hint. `syncBossHint` guards against it being missing.
  - `border:1px solid #bba35f66`, `radius 3px`, `bg #081821e6`, `color #f8e39a`;
  - `font:700 11px/1.4 var(--mono)`, `pointer-events:none`.
- Boss bar, in `drawArenaHUD`, modes play and devStep:
  - `top=safe.t+89` (+16 when protected), `cx=view.w/2`, `max=view.w-safe.l-safe.r-24`.
  - Drawn if there is a boss and `showHud`: `width=min(300,max)`, `x=cx-width/2`.
    - Track: `rect(x,top,width,4,'#26363c')`.
    - Fill: `rect(x,top,width*clamp(hp/maxHp,0,1),4,C.pink)` with `C.pink='#ff678d'`.
    - Dividers: `rect(x+width*f,top,2,4,'#07121d')` for f = 1/3 and 2/3.
    - Label: `fittedText('PHASE '+(xPhase||tPhase||gPhase||hPhase||phase||1)+'/3', x+width, top-12, 90, .7, C.pink, 'right')`.

### 3.10 Banner and transition card (7267-7275)

- Banner, when `state.banner.time>0`:
  - `y` = `top+52` if a boss hint is showing, `top+17` if there is a boss, else `top`.
  - `available=min(440,max)`, `size=min(2,available/textWidth(text,1))`.
  - `globalAlpha=clamp(time/.25,0,1)`: it fades out in the last 0.25 s, with no fade-in.
  - `fittedText(text,cx,y,available,size,C.gold)` centred, with `C.gold='#ffd766'`.
  - It ignores `showHud`.
- Transition card, while `state.phase==='transition'` (1.25 s; `transition()` 1098-1104 and 3130-3133):
  - full-screen `rect(0,0,w,h,'#07101bed')`;
  - 'NEXT ON BMBP' at `(cx,h/2-22)`, size 1, cyan;
  - then 'CASH OUT' if `transitionTo==='finish'`, else `roomDef(transitionTo).short`, at `(cx,h/2)`, size 3, gold. 'finish' is also the target of 'END ROOM TEST', 'FINISH ROOM TEST' and 'FINISH MAP TOUR' doors, so those tests also show 'CASH OUT'.
  - Both lines use `max` (screen width minus insets minus 24) as the fit width.

  `drawCircuitHUD` and `drawTouch` run after it, so the objective line and the health bars draw on top of the card (3.21).

### 3.11 Off-screen markers (7277-7301)

Play mode only. It builds targets `{x,y,label,priority,color?}`:

| Source | Label | Colour | Priority |
|---|---|---|---|
| each co-op living teammate other than you | 'P'+(pid+1) | `COOP_COLORS[pid]` (`['#6ef1d2','#ff91ba','#9fbdff','#ffd766']`) | 0 |
| each open portal, at `doors[side]` (the wall centre, not the ring) | 'SECRET' / 'EXIT' (return doors say EXIT) | pink / cyan | 1 |
| intermission: your gifts | 'GIFT' | cyan | 1 |
| Halo: uncaptured relays | relay name: 'COMMS', 'ARMORY', 'SHIELD' | cyan | 2 |
| Halo extract stage: (480,300) | 'EVAC' | cyan | 1 |
| Robotron: humans with status 'alive' | 'HUMAN' | cyan | 2 |
| Tilt: free balls (`held<0`) | 'BALL' | cyan | 1 |
| Tilt banks stage: untouched targets | 'TARGET' | cyan | 2 |
| Gauntlet: live `gGenerator` | 'SEAL' | cyan | 2 |
| enemies not dead, not claimable, not `rHulk` or `rElectrode`: each one that is `hZealot`, `hHunter`, `tEngine` or `gWarden`, or all of them when ≤3 remain | '!' | `C.pink` | 3 |

Drawing:
- Sort by priority, then by `dist(target,p)`.
- The clamp box is `l=safe.l+27`, `r=w-safe.r-27`, `t=safe.t+122`, `b=h-safe.b-90`.
- Font `bold 8px "Courier New",monospace`, centred.
- For each target:
  1. `v=worldToScreen(x,y)`. Skip it if on screen, meaning inside `[safe.l+10, w-safe.r-10] x [safe.t+10, h-safe.b-10]`.
  2. `x=clamp(v.x,l,r)`, `y=clamp(v.y,t,b)`. Skip it if within 37 px (hypot) of an already used spot.
  3. Push it. If the count now exceeds 6, stop, so at most 6 are drawn.
  4. Angle `atan2(v.y-y,v.x-x)`. Chevron polyline (-4,-4)→(2,0)→(-4,4), rotated to the angle, `lineWidth 1.5`, colour `q.color||C.cyan`.
  5. `fillText(label,x,y+14)`.
- Markers ignore `showHud`.

### 3.12 Short room starts (7307-7309)

- After `hStart()`: `announce('RINGFALL','Capture three relays.','',2)`.
- After `rStart()`: `announce('LAST HUMAN','Save the humans.','',2)`.

Both starts run only inside `enterCircuitRoom` (2612-2613). That then calls `arcadeShowRules(id)` (2620), which sets `state.banner=null` and rewrites `#a11yStatus` for both themed rooms. So the banners never show; only the caption and `hostQuiet` survive (bug, section 12).

### 3.13 Touch gestures (`arcadeBindGesture`, 7310-7323)

Per element, `press={id,held,x,y,room,timer}` or null.
- **pointerdown:** ignored if `el.disabled`, the mode is not 'play', or it is a mouse press other than the left button.
  - `preventDefault`, `stopPropagation`, cancel any earlier press.
  - Record the pointer id, position and `room=circuit.current`; `setPointerCapture` (errors swallowed).
  - With a hold callback, start a 450 ms timer. If the press is unchanged, the mode is play and the room is the same, it sets `held=true`, calls `hold()` and `updateHUD(true)`.
- **pointermove:** moving more than 22 px (hypot, client px) from the start cancels the press and the timer.
- **pointerup:** same pointer id only; `preventDefault`, `stopPropagation`, then cancel. If it was not held, the mode is play and the room is the same, it calls `tap()`. Always `updateHUD(true)`.
- **Cancel:** on pointercancel, lostpointercapture, window blur, and `document.hidden` on visibilitychange.
- **Keyboard click** (`e.detail===0`) in play, when not disabled: `preventDefault` and `tap()`.

### 3.14 Fullscreen triggers

- `arcadeSetup` adds `enterImmersive()` to `#coopReady` clicks and to canvas `pointerdown` in play (passive).
- The `devStart` wrapper (7325) calls `enterImmersive()` when a Dev start lands in play.

`enterImmersive(force=false)` (1006-1013) only acts:
- when `autoFullscreen` is on (saved setting, default true), unless `force`;
- when not already fullscreen;
- once per page (`immersiveTried`), unless `force`. The flag is set only after a `requestFullscreen`/`webkitRequestFullscreen` function is found, so browsers without the API keep retrying harmlessly;
- when there is a live user gesture: it returns only if `navigator.userActivation` exists **and** is inactive, so browsers without that API always try.

It requests `{navigationUI:'hide'}` and swallows errors and rejections. Forced calls come from the F key (`fullscreen()` 1014-1017, a toggle that exits when already fullscreen; bound in the global keydown handler at 8850) and from switching the `#autoFullscreen` checkbox on (9361).

### 3.15 Local camera (7381-7426)

- **Choice:**
  - `cameraAxis()`='portrait' if `view.h>view.w`, else 'landscape'.
  - `cameraMode()`=`cameraChoices[axis]`, defaulting to 'near' in portrait and 'all' in landscape.
  - It loads from localStorage `bmbp-camera-v1`, JSON `{portrait,landscape}`. Only 'all' or 'near' are accepted; parse errors are ignored.
- **`cameraTarget()`:**
  - `all=mode==='all'`; `safe` = zeros when all, else `view.safe`.
  - `aw=max(1,w-safe.l-safe.r)`, `ah=max(1,h-safe.t-safe.b)`.
  - `turn=all&&portrait` → `rotation=π/2`, else 0.
  - `fit=min(aw/960,ah/560)`.
  - `scale`:
    - all: `min(aw/(turn?540:960), ah/(turn?960:540))`, using `ARENA_FRAME={x:0,y:10,w:960,h:540}` (line 19);
    - near: `max(aw/960, ah/560, fit*1.65)`, which covers the screen with no bars and is at least 1.65× the fit.
  - `hx=aw/scale/2`, `hy=ah/scale/2`.
  - Focus is `coopRenderPosition(local)` (co-op: `coopLocal()`, else `p`) in modes play, pause, map, dev, devStep, netwait, help and classChoice. Otherwise it is (480,280).
  - `cameraX = (all||hx>=480) ? 480 : clamp(focus.x,hx,960-hx)`, and `cameraY` likewise with 280 and 560.
  - It returns `{rotation,scale,cameraX,cameraY,focus,aw,ah,left:safe.l,top:safe.t}`.
- **`cameraLayout(now=performance.now())`:**
  1. `to=cameraTarget()`, `key=axis+':'+mode`.
  2. If the key changed:
     - `from` = the current `view` pose (`{rotation,scale,cameraX??480,cameraY??280}`) if `cameraMotion.ready`, else `to`;
     - `start=now`;
     - `duration=1000` if ready, not in title and not reduced motion, else 0;
     - store the key; `ready=true`.
  3. `duration` = 0 whenever `prefers-reduced-motion: reduce` matches now (read live).
  4. `t=duration?clamp((now-start)/duration,0,1):1`; `blend=t³(t(6t−15)+10)` (smootherstep).
  5. Rotation and camera x/y are linear from→to by the blend. Scale is geometric: `exp(lerp(ln from, ln to))`. `view.turnProgress=t`.
  6. `delta=screenVector(480-cameraX, 280-cameraY)`, using the new `view.rotation`.
  7. `view.cx=to.left+to.aw/2+delta.x*scale`, `view.cy=to.top+to.ah/2+delta.y*scale`.
  8. If 0<t<1, keep the local player on screen:
     - `at=worldToScreen(focus)`, `margin=min(24,aw*.06,ah*.06)`;
     - `dx=clamp(at.x,safe.l+margin,w-safe.r-margin)-at.x`, and `dy` the same with t/b;
     - `cx+=dx`, `cy+=dy`;
     - `shift=worldVector(dx/scale,dy/scale)`, then `cameraX-=shift.x`, `cameraY-=shift.y`.

  `to` is recomputed every frame, so a turn tracks a moving player. A second toggle mid-turn starts from the displayed pose, so it reverses smoothly. Outside a turn, near mode is a rigid follow with no smoothing. The clock is wall time: turns keep animating while paused.
- **`cameraDepth(q)=q.x*sin(rotation)+q.y*cos(rotation)`** is the draw-order key for actors (3493, 5118), so screen-lower actors draw on top after a turn.
- **Input follows the screen** (8898-8915):
  - keys, touch and pad move vectors are rotated by `worldVector`;
  - aim angles have `view.rotation` subtracted;
  - the touch aim keeps its `screenAngle`;
  - mouse positions go through `screenToWorld`.

  So "up stays up" during and after the turn.

### 3.16 View toggle (`toggleArenaView`, 7437-7445; button and Z key, 7454-7462)

`toggleArenaView()` works in play only:
1. Flip `cameraChoices[axis]` between 'all' and 'near'.
2. Save to localStorage (errors ignored).
3. `adaptiveLayout()`, then `cameraButtonSync()`.
4. If the mouse is active with finite `sx/sy`, re-project `mouse.x/y` through the new camera.
5. Set `#a11yStatus`: 'Full portrait arena. Controls follow the screen.' (all, portrait), 'Full arena view.' (all, landscape) or 'Close view follows your player.'

The `#arenaView` button:
- `<button id=arenaView type=button>` holding `<svg viewBox="0 0 24 24" aria-hidden><path/></svg><span>ALL</span>`, appended to `#screenWrap`.
- pointerdown (mouse left button or any touch or pen): `preventDefault`, `stopPropagation`, toggle.
- A click with `detail===0` and no `pointerType`: toggle.
- keydown Enter or Space: `preventDefault`, `stopPropagation`, toggle (no repeat).
- A second pointerdown listener stops propagation (redundant).

`cameraButtonSync()` returns early if `dataset.view===mode`. Otherwise it sets:
- `data-view`, and `aria-pressed=String(all)`;
- aria-label: 'Full arena view. Switch to close view.' when all, 'Close view. Show the full arena.' when near;
- title: 'Close view (Z)' / 'Full arena (Z)';
- span text: 'NEAR' when all, 'ALL' when near. It names the target.
- icon path:
  - all: `M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5` (corners pointing in);
  - near: `M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5` (corners pointing out).

Z key: a window keydown listener in the capture phase:
- `KeyZ`, not a repeat, mode 'play';
- target not inside `input, select, textarea, [contenteditable=true]`;
- then `preventDefault`, `stopImmediatePropagation`, toggle.

The room editor uses Ctrl/Cmd+Z separately (9067), outside play.

### 3.17 Playtest route (7446-7452)

- `CIRCUIT_MODE='circuit'`, stored as `circuit.mode` by `initCircuit` (2537).
- `CIRCUIT_ROUTE=Object.freeze(['money','motor','dead','rotor','cross','furnace','last','vault','house'])` (table 4.4).
- `circuitMain(id)`: the id if it is on the route; the parent if `SECRETS[id].parent` is on the route; else null (themed rooms and their secrets).
- `circuitNext(id=circuit.current)`: `SECRETS[id]?.parent`, which sends a secret room back to its parent. Otherwise the next route id, 'finish' after 'house', or null for ids off the route.
- `startRoute()` (the title START button, 8849) does nothing if `coop.role!=='solo'` or `coop.running`; otherwise `startGame()`.

Readers of the route:
- `portalList` 2578: next door and labels;
- the map 2705-2732;
- records 4381 and 8401-8449;
- the menu level picker 8606-8608;
- the objective line 7248.

### 3.18 Route notes and UI (7452-7468)

- `routeLobbySync()` sets `#coopRouteNote` to '9 normal levels, one route. Secret rooms open only when your team meets their requirements.' It is called from the co-op lobby refresh (3920).
- `viewRouteSetup` builds `<div id=menuCoopRoute><span class=coop-label>PLAYTEST CIRCUIT</span><p id=coopRouteNote></p></div>` before `#coopConnect`. The menu refresh later moves it (8630, 8640).
- The view help paragraph goes after `#pauseHowBtn`, and the arcade note (7376) before it. `menuBuildPause` (8552-8566) rebuilds the pause card and keeps neither.
- The `openMap` wrapper, after the base and co-op wrappers, only if the map opened:
  - `.map-head p` = 'One route through every normal level. Earn optional secret rooms.' This is hidden by the menu CSS at 8227.
  - `.map-key` = `<span>ARROWS: LEVEL ORDER</span><span>GREEN: YOUR PROGRESS</span><span>DIAMOND: OPTIONAL SECRET</span>`.
- `#arenaView` CSS (7456-7457):
  - `display:none`, and `display:flex` under `body[data-mode=play]`;
  - absolute, `right:calc(9px + safe-right)`, `top:calc(58px + safe-top)`, `z-index 5`, 44×44, `padding 4px`;
  - `border 1px solid #9bc4be50`, `radius 9px`, `bg #0d1c25bf`, `color #d3e8dc`;
  - column flex, `gap 1px`, `touch-action:manipulation`, `font:700 8px var(--mono)`;
  - svg 20×20; hover border cyan; pressed: colour cyan, border `#69e3d180`.

  `#coopRouteNote`: `font 13px/1.6 var(--menu-font)`, colour `#a7c0c6`, `margin 6px 0 13px`. Overridden later at 7892.

### 3.19 Shared arcade UI CSS and setup (`arcadeSetup`, 7326-7378)

Setup order:
1. Add `arcade-ui` to `<body>`.
2. Add the fullscreen hooks (3.14).
3. Append `<style id=sharedArcadeUI>`; the verbatim rules are at 7333-7361.
4. Remove the inline `display` from `#touchPulse`.
5. `#coopClaimLife`: pointerdown and Enter/Space keydown stop propagation; click → `if(coopClaimLife())canvas.focus()`.
6. Rewrite the perk card body text for A, B and C (section 5).
7. Bind the gestures (3.6, 3.7).
8. `#touchPulse`: a click with `detail===0` in play, when not disabled, calls `usePerkAction()`.
9. Insert the pause note.

Layout the rules produce:

| Element | Placement and style |
|---|---|
| `.compact-hud` | top-left at (12+safe-left, 12+safe-top), `gap 12`, `max-width 100%-78-insets` |
| score | 17 px |
| lives | 13 px |
| `#compactWeapon` | absolute at left 0, top 24 (under the score); 10 px; single line with ellipsis; `min-height 30`; clickable |
| `#compactProtection` | (12+safe-left, 57+safe-top), 8 px, `max-width 100%-80` |
| `#touchPulse` and `#exitVehicle` | `bottom 26+safe-bottom`, 58×48 (min 48×48), `padding 4`, `border 1px #69e3d155`, `radius 10`, `bg #11252bab`, cyan, `700 9px/1.3 mono`, `z 5`, `touch-action none` |
| `#touchPulse` position | left 50%−64 |
| `#exitVehicle` position | left 50%+6; left 50%−29 (centred) when `theme-perks-off` |
| visibility | shown only with `.touch-mode`, `[data-mode=play]` and not `[hidden]` (touchPulse also needs no `.theme-perks-off`); otherwise `display:none!important` |
| `.coop-revive` panel | bottom 116+safe, width `min(420, 100%-28)`, `bg #071923f5`, `border #90bfb5`, `radius 10`, 13 px mono, `z 6`; strong 16 px `#f4cf61`; buttons full width, 44 min height, `bg #183b3e`; under 500 px of height it moves to bottom 32 |
| `#coopTeam` | bottom centre (5+safe), spans 8 px |
| `#coopNotice` | bottom 80+safe, 8 px |
| `#touchHint` | hidden |
| `#devBadge` | bottom-right, 6 px |
| `#openMap` | 44 wide at right 61+safe-right |
| perk card | compact sizes; 1 column under 700 px wide; 3 columns in landscape under 540 px high |

### 3.20 Arena refinement floor (`drawExtendedFloor`, 7470-7490)

Called in world space by:
- ordinary rooms: `render` 3489, after `floorCanvas`;
- Geometry: 904, after `drawGeoGrid`;
- Gauntlet: 5096, after `floorCanvas`;
- Tilt: 5376, after `tFloor()`;
- Robotron: 5713, after its border art;
- Halo: 6202, after its floor gradient.

X rooms do not call it.

1. Choose the palette `[fill,line]` (table 4.3).
2. `save`. Path `rect(-960,-560,2880,1680)` plus `rect(72,82,816,395)`, `clip('evenodd')`. This covers everything outside the inner floor (72..888 × 82..477), out to 1.5 screens beyond the world on every side.
3. `fillRect` the whole outer rect with `fill`.
4. Unless Robotron, draw a grid:
   - `globalAlpha` .5 in Geometry, else .18; stroke `line`, `lineWidth .6`;
   - cell 32 in the Gauntlet, else 40;
   - vertical lines at x=0..960 step cell, from y 10 to 550;
   - horizontal lines at y=10..550 step cell, from x 0 to 960;
   - one stroke, then alpha back to 1.
5. `restore`, then `save`.
6. Rim: `strokeRect(3,13,954,534)`, `lineWidth 3`, `line`.
7. For each door i=0..3, in the door's frame (`translate(d.x,d.y)`, `rotate(d.a)`), with `open=hasOpenDoor(i)`:
   - `fillRect(-32,-7,64,15)` in `fill`;
   - `fillRect(-28,-2,56,4)` in `'#7cf4c5'` if open, else `line`;
   - if open, at alpha .2: `fillRect(-30,2,60,14)`, the inward glow in `#7cf4c5`.
8. `restore`.

The door gates sit on the collision door centres. Rooms draw their real door art afterwards: `drawDoor` for ordinary rooms, and for open doors in Tilt and Robotron.

### 3.21 Draw order (screen space, `render` 3483-3501)

1. `adaptiveLayout()`.
2. Surround.
3. World transform `translate(cx,cy)`, `rotate(rotation)`, `scale(scale)`, `translate(-480,-280)`, plus shake when `fx`.
4. The room world, including `drawExtendedFloor` and the exit rings.
5. Damage numbers.
6. Restore the transform.
7. `adaptiveMarkers()`.
8. `drawArenaHUD()`: boss bar, banner, transition card.
9. `drawExpansionHUD()` (empty).
10. `drawCircuitHUD()`: objective line and health bars.
11. `drawTouch()`, then `arcadeHUD()` (DOM rule card and prompt).
12. Geometry practice note.
13. Flash when `fx`.

Health bars (in `drawCircuitHUD`), Halo and Gauntlet only:
- For each living player (co-op: `coopLiving()`; solo: `p` if alive with lives): `v=worldToScreen(q)`. Skip if `v.x<20`, `v.x>w-20`, `v.y<90` or `v.y>h-18`.
- `w=28`, `x=v.x-14`, `y=v.y+23*scale`.
- Health: `rect(x-1,y-1,30,5,'#07121dc9')`, then `rect(x,y,28*clamp(hp/max),3,C.cyan)`.
  - Halo: `hp=hHP`, `max=dv('halo.health',100)`.
  - Gauntlet: `hp=gHP`, `max=gHPMax`.
- Halo shield when `hShield>0`: `rect(x-1,y+5,30,4,'#07121dc9')`, then `rect(x,y+6,28*clamp(hShield/dv('halo.shield',75)),2,'#a0dfff')`.
- They ignore `showHud`.

## 4. Data tables

### 4.1 Doors, entries and exit rings (world units, 960×560)

| Side | Door `{x,y,a,sx,sy}` (339) | Door reached (2583) | Entry, standard rooms | Entry, adaptive rooms (halo/robotron/tilt) | Exit ring, standard | Exit ring, adaptive (`adaptiveExitPoint`) |
|---|---|---|---|---|---|---|
| 0 N | 480,16,0,480,34 | `y≤26 && abs(x-480)<36` | 480,113 | 480,57 | 480,92 | 480,56 |
| 1 E | 954,280,π/2,936,280 | `x≥944 && abs(y-280)<36` | 851,280 | 913,280 | 859,280 | 914,280 |
| 2 S | 480,544,π,480,526 | `y≥534 && abs(x-480)<36` | 480,445 | 480,503 | 480,463 | 480,504 |
| 3 W | 6,280,−π/2,24,280 | `x≤16 && abs(y-280)<36` | 109,280 | 47,280 | 99,280 | 46,280 |

Exit ring look (2757-2760):
- `globalAlpha=.13+.05*sin(clock*4)`, then `ring(q,22,col,9)`;
- a chevron of two 3-px lines toward the wall: with `d=[0,1,0,-1][s],[-1,0,1,0][s]` and `(x,y)=q-d*8`, the lines run from `(x-dx*8∓dy*6, y-dy*8±dx*6)` to `(x+dx*3, y+dy*3)`;
- `col` = `#d2a2ef` for a secret door, else `C.cyan='#6ef1d2'`.

Halo door label: `hText(label,pos,10, secret?'#d7bef3':'#c2e5a6')`.

### 4.2 Gift layout

| Room | Row y | x by index 0/1/2 | lock | Safe snap |
|---|---|---|---|---|
| Halo | 365 | 329/480/631 | .75 | `hSafe(x,y,23)` |
| Gauntlet | 360 | same | .75 | `gSafe(x,y,22)` |
| other | 280 | same | .75 | none |

Choice window 10 s; auto-pick `personalGifts(seat)[0]`; collect radius 25 (base).

### 4.3 Extended floor palettes

| Test (in order) | fill | line | grid alpha | cell |
|---|---|---|---|---|
| `isTilt()` | #153b39 | #73baad | .18 | 40 |
| `isRobotron()` | #000208 | #ff524c | no grid | n/a |
| `isHalo()` | #273c35 | #728e7b | .18 | 40 |
| `isGauntlet()` | #272b29 | #8c8970 | .18 | 32 |
| `isGeoRoom()` | #020815 | #17657c | .5 | 40 |
| `room==='vault'` (the Vault and every `theme:'vault'` secret prize room or lounge) | #343a32 | #aa9958 | .18 | 40 |
| else (pit, motor, zombie, rotor, cross, furnace, last, boss, fan, cold) | #2c3e43 | #557b7b | .18 | 40 |

Open door bar and glow: `#7cf4c5`.

### 4.4 Route (`CIRCUIT_ROUTE`)

| # | id | `ROOMS` short (2429-2439) | tier | secret |
|---|---|---|---|---|
| 1 | money | MONEY PIT | 1 | fanclub |
| 2 | motor | MOTOR POOL | 2 | garage |
| 3 | dead | DEAD AIR | 2 | coldstore |
| 4 | rotor | ROTOR DOME | 3 | hangar |
| 5 | cross | CROSSFIRE | 3 | offcamera |
| 6 | furnace | FURNACE | 3 | coldfeed |
| 7 | last | LAST STAND | 4 | sponsors |
| 8 | vault | THE VAULT | 5 | goldroom |
| 9 | house | THE HOUSE | 6 | winners |

### 4.5 Boss and marker type sets (7220)

| Set | Types | Used by |
|---|---|---|
| `ARCADE_BOSS_TYPES` | hZealot, tEngine, gWarden | boss bar and hint |
| `ARCADE_MARKER_TYPES` | hZealot, hHunter, tEngine, gWarden | always get a '!' marker |
| `ARCADE_PASSIVE_TYPES` | rHulk, rElectrode | never counted, never marked |

### 4.6 Halo gun short names

The perk-E map in 7193, which is dead: assault ASSAULT, battle BURST, magnum MAGNUM, plasmaPistol 'PLASMA P', plasmaRifle 'PLASMA R', needler NEEDLER, shotgun SHOTGUN, sniper SNIPER, rocket ROCKETS, sword SWORD.

The live label uses `H_GUNS[id].short` (5771): 'MA5 / ASSAULT', 'BR55 / BURST', 'M6D / MAGNUM', 'PLASMA PISTOL', 'PLASMA RIFLE', 'NEEDLER', 'M90 / SHOTGUN', 'SRS99 / SNIPER', 'M41 / ROCKETS', 'ENERGY SWORD'. The colour is `H_GUNS[id].color`.

### 4.7 Colours used by this area

`C.cyan #6ef1d2`, `C.gold #ffd766`, `C.pink #ff678d`, `C.dark #07121d`. The rest:

| Use | Colour |
|---|---|
| boss track | #26363c |
| boss dividers | #07121d |
| bar backing | #07121dc9 |
| shield | #a0dfff |
| transition dim | #07101bed |
| secret ring | #d2a2ef |
| open door | #7cf4c5 |

## 5. Player-facing text

- **Banners:** 'RINGFALL' / caption 'Capture three relays.'; 'LAST HUMAN' / 'Save the humans.' (both cleared at once, 3.12).
- **Objective line:** 'n/9 ' + room short + ' / ' + one of:
  - 'PICK YOUR BONUS / ns' or 'WAITING FOR TEAM / ns';
  - 'CLEAR / ' + portal label;
  - 'RELAYS c/3', 'HUNTERS n', 'SILENT JUDGMENT', 'HOLD / ns';
  - 'WAVE w/5 / SAVED n[ / RESCUE ns]';
  - 'TARGETS n/9', 'MULTIBALL ns', 'TILT ENGINE', 'ASSAULT w/3 / n LEFT / TARGETS n/9';
  - 'THE HOLLOW KING', 'SEALS d/4 / KEYS k';
  - 'INCOMING ns', 'n LEFT', 'ns';
  - `xObjective()` strings (2241).
- **Boss hints:**
  - 'FLANK HUNTERS / SHOOT THEIR BACKS'
  - 'CATCH A BALL / WAIT FOR OPEN CORE'
  - 'CORE OPEN / LAUNCH A STEEL BALL'
  - 'PHASE CHANGE / WAIT TO ATTACK'
  - 'BREAK THE SHIELD WITH PLASMA'
  - 'SHIELD DOWN / FIRE NOW'
  - 'SHOOT THE KING / DODGE THE SPELLS'
  - the `xBossHint` strings (2133-2137)
- **Boss bar:** 'PHASE n/3'.
- **Transition:** 'NEXT ON BMBP', then 'CASH OUT' or the room short name.
- **Markers:** 'P1'-'P4', 'EXIT', 'SECRET', 'GIFT', 'COMMS', 'ARMORY', 'SHIELD', 'EVAC', 'HUMAN', 'BALL', 'TARGET', 'SEAL', '!'.
- **Action button:** labels and aria-labels verbatim in 3.6. Gun label and aria in 3.7.
- **Perk card body text** (7368-7370):
  - A: 'Store one screen wipe. Use your perk to clear threats.'
  - B: 'Carry two special guns. Use your perk to throw and swap.'
  - C: 'Use your perk to pull nearby items. Recharges in 10 seconds.'
- **Pause notes** (built but discarded by `menuBuildPause`):
  - 'The same controls apply in every room. On touch screens, your perk and room action stay at the bottom. Room controls are available below.'
  - 'View: ALL shows the full arena. In portrait, the arena turns to fit the tall screen. NEAR returns to the close view. Up stays up during the one-second turn. Z also changes the view. Each screen direction keeps its choice.'

  The menu help re-adds a Z line at 8585: 'Press Z to change between the full arena and close view. Change sound and display options in Settings.'
- **Camera:**
  - button 'ALL' / 'NEAR';
  - titles 'Full arena (Z)' / 'Close view (Z)';
  - aria-labels 'Full arena view. Switch to close view.' / 'Close view. Show the full arena.';
  - status 'Full portrait arena. Controls follow the screen.' / 'Full arena view.' / 'Close view follows your player.'
- **Route:**
  - label 'PLAYTEST CIRCUIT';
  - note '9 normal levels, one route. Secret rooms open only when your team meets their requirements.';
  - map header 'One route through every normal level. Earn optional secret rooms.' (hidden by CSS);
  - map key 'ARROWS: LEVEL ORDER' / 'GREEN: YOUR PROGRESS' / 'DIAMOND: OPTIONAL SECRET'.

## 6. State

| Scope | Field | Type | Notes |
|---|---|---|---|
| Run (World, host-owned, in snapshots) | `state.giftChoiceLeft` | number, seconds | set to 10 on each offer; counts down in intermission |
| Run | `state.banner` | `{text,sub,time,max}` or null | written by `announce`, drawn here; `sub` is always '' |
| Run | `state.caption`, `captionT`, `hostQuiet` | string, number | side effects of `announce` |
| Run | `state.arenaSize` | `{kind:'shared',w:960,h:560}` | dead; drop it |
| Run | `state.transitionTo` | room id or 'finish' | read for the card |
| Per player | `q.gChoiceLeft` | number | Gauntlet fallback timer (3.4) |
| Per gift | `x`, `y`, `lock` | numbers | written by `layoutSponsorGifts` |
| Local, never networked | `adaptive` | `{kind:'halo'\|'robotron'\|'tilt'\|null, frame, key, busy}` | only `kind` matters |
| Local | `view.rotation`, `scale`, `cx`, `cy`, `cameraX`, `cameraY`, `turnProgress`, `portrait` | numbers, bool | the camera pose |
| Local | `cameraChoices` | `{portrait:'all'\|'near'\|null, landscape:…}` | saved in localStorage `bmbp-camera-v1`; survives rooms, runs and reloads |
| Local | `cameraMotion` | `{key,ready,from,start,duration}` | survives rooms and runs (turns are not reset by `resetRun`) |
| Local | gesture press per bound element | `{id,held,x,y,room,timer}` | |
| DOM | `#arenaView` `data-view` | string | |

Between rooms, the camera choice and pose survive. `adaptive.key` changes with the floor theme. The gift timer is re-armed on each offer. `adaptiveReset` clears `adaptive` at every run start (title demo included).

## 7. Controls and input

| Input | Effect |
|---|---|
| Z (capture listener, play, not typing) | toggle ALL/NEAR for the current screen axis |
| `#arenaView` pointerdown, Enter/Space, keyboard click | toggle the view |
| `#exitVehicle` tap / 450 ms hold / keyboard click | room action / Halo melee (elsewhere the same as a tap) |
| `#compactWeapon` tap / hold / Enter/Space | Halo: swap gun / change grenade type |
| `#touchPulse` keyboard click | `usePerkAction()` (its pointerdown handler is at 8849) |
| canvas pointerdown in play, `#coopReady` click | attempt fullscreen |
| `#coopClaimLife` click; its pointerdown and Enter/Space do not propagate | claim a spare life, refocus the canvas |
| All play input | screen-relative, rotated by `view.rotation` (3.15) |

## 8. Sounds and voice lines

This area plays no sound of its own.
- The `announce` wrapper passes `voice` through unchanged. It clamps the duration, which also shortens `hostQuiet`, the host-line silence window, to `t+3.2` at most.
- The gift auto-pick calls `chooseSponsorGift`, which runs `audio.say('powerup',true)`, `audio.play('power')` and `audio.crowd()`, plus a banner 'TIER n / …' for the local seat or a co-op notice for others.
- `arcadeAction` triggers the rooms' own action sounds.

## 9. Drawing

- Layers and positions are in 3.8-3.11, 3.20 and 3.21.
- Canvas HUD text uses the 5×7 pixel font (`pxText` and `fittedText`, with a shadow), except the markers, which use native `bold 8px "Courier New"`.
- `fx=false` changes nothing in this area: there is no shake or flash here. The camera turn obeys only the OS `prefers-reduced-motion`; then the turn and zoom snap. It does not obey the in-game effects toggle.
- `showHud=false` hides the objective line and the boss bar only. The banner, markers, health bars, transition card, boss hint (DOM) and action buttons stay.
- The DOM overlays `#bossHint`, `#arenaView` and the action buttons sit at `z-index 5`; `.coop-revive` at 6.

## 10. Tuning

| Key | Default | Where read | Dev schema |
|---|---|---|---|
| `halo.evacSeconds` | 12 | objective 'HOLD' countdown | 6251: 'Extraction hold time', 1-90 step 1 s, applies 'Live', tab halo, group 'RINGFALL / mission test' |
| `halo.health` | 100 | health bar max | 6253: 'Player health', 10-500 step 5 HP, applies 'Next loadout', group 'Spartan armor and equipment' (advanced) |
| `halo.shield` | 75 | shield bar max | 6253: 'Player energy shield', 10-300 step 5 HP, applies 'Live' (the `devField` default), same group |

All three are declared in `hDevSchema()` (6248-6259), which the Dev schema setup calls at 6548 (`tDevSchema();rDevSchema();hDevSchema();`); they are not in `hSetup` (6261). No other `dv()` is read in this area outside the Tilt and Gauntlet parts.

Hard-coded values that could become tuning:
- the 10 s gift window;
- the 2.2 s banner cap;
- the 1000 ms turn;
- the 1.65 near zoom;
- the 450 ms hold and 22 px move cancel;
- 6 markers, 37 px spacing, ≤3 enemies for '!'.

## 11. Interactions

- **Calls out:**
  - portals: `portalList`, `hasOpenDoor`, `roomDef`, `circuit`, `roomEditor.test`;
  - gifts: `personalGifts`, `chooseSponsorGift`, `coopWith`, `coopLiving`, `coopLocal`, `coopRenderPosition`;
  - rooms: `xAction`, `xActionLabel`, `xControls`, `xObjective`, `xBoss`, `xBossHint`, `isXEnemy`, `hAction`, `hState`, `hGun`, `H_GUNS`, `hInfiniteAmmo`, `hGunLevel`, `hSafe`, `rEMP`, `rState`, `tMagnet`, `tState`, `T_TARGETS`, `gPotion`, `gState`, `gSafe`, `gSetHero`;
  - run: `leaveVehicle`, `usePerkAction`, `coopClaimLife`, `enterImmersive`, `startGame`, `timedProtection`, `incomingSeconds`, `hostileCount`, `currentPerk`, `startingPerksEnabled`;
  - HUD and drawing: `hudText`, `hudHidden`, `fittedText`, `textWidth`, `rect`, `worldToScreen`, `screenToWorld`, `screenVector`, `worldVector`, `clamp`, `dist`.
- **Called by:**
  - `render` and `frame`: `adaptiveLayout`, the draw functions, `cameraDepth`;
  - `syncViewport`: `adaptiveLayout`;
  - `makeFloor`, and the co-op client snapshot apply (4113): `adaptivePrepare`;
  - `resetRun`: `adaptiveReset`;
  - `placeAtEntry` and `drawCircuitWorld`: `adaptive.kind`, `adaptiveExitPoint`;
  - Halo draw: `adaptiveExitPoint`;
  - `devSnapshot`: `cameraMode`, `adaptive`;
  - `offerSponsorGifts`: `layoutSponsorGifts`;
  - the base `updateHUD`: `hHUD`, `rHUD`, `tHUD`, `gHUD`;
  - the co-op lobby: `routeLobbySync`;
  - the START button: `startRoute`;
  - the map, records and menu: `CIRCUIT_ROUTE`, `circuitMain`, `circuitNext`.
- **Globals written:**
  - camera and layout: `W`, `H`, `BOUNDS`, `doors`, `T_BUMPERS`, `T_TARGETS` (no-ops), `view.*`, `tLocal.canvas`;
  - body classes and data: `arcade-ui`, `adaptive-room`, `portrait-room`, the four room classes, `data-arena-layout`;
  - state: `state.arenaSize`, `state.giftChoiceLeft`;
  - DOM and the mouse: `mouse.x/y`, `#a11yStatus`, the perk texts, the ROOM hint elements.
- **Runtime wrapper chains** (the last one listed runs first):
  - `render`: base 3483 ← Dev 6994 (debug overlay) ← co-op client pose swap 8948 (13.1).
  - `announce`: base 1033 ← 7131.
  - `offerSponsorGifts`: 2819 ← 7135.
  - `update`: base ← co-op 4547 ← Dev 6986 ← arcade 7137 ← Gauntlet class choice 7648 (which skips the arcade wrapper while the class choice is open).
  - `updateHUD`: base 3509 ← co-op 4615 ← arcade 7176 ← 7672 (`gChoiceUI` plus `syncBossHint`) ← room editor 9352. `coopBase.updateHUD` holds the base.
  - `arcadeObjective`: 7202 ← Tilt 7582.
  - `hStart` ← 7308. `rStart` ← 7309. `tStart` ← 7541 (Tilt spec).
  - `devStart`: base 6632 ← 7325 (fullscreen) ← 7646 (class choice) ← 8814 (menu practice reset).
  - `openMap`: 2690 ← co-op 4606 ← 7465.
  - `tInit`, `tMultiball`, `tSkipBoss`, `tEnemyUpdate`: Tilt spec.

## 12. Bugs, oddities and rebuild opportunities

**Provable bugs and dead code:**

1. **Start banners never show.** The `hStart`/`rStart` wrappers announce 'RINGFALL' and 'LAST HUMAN', then `enterCircuitRoom` calls `arcadeShowRules`, which nulls `state.banner` the same step (2620, 1546). Tilt's 7541 wrapper has the same fate. Rebuild: show the title card after the rule card is dismissed, or drop it.
2. **Every sub-caption is dead.** `sub` is stripped by 7132 and never drawn, which removes useful lines such as 'PICK ONE / WALK TO AN EXIT'. Every banner is also capped at 2.2 s, including the 3.5 s 'GRAND PRIZE: $50,000'. Rebuild: either draw `sub` as a small lower-third line under the banner (on-brand for a TV show) or remove the parameter. Decide the cap per call site.
3. **Both pause-screen notes are discarded.** `menuBuildPause` removes the arcade note and the view help. The map header text is hidden by CSS (8227). Keep one copy of each string, in the help screen.
4. **The Halo gun label's perk-E and perk-F branches are dead.** `currentPerk()` is null in themed rooms. The label also overwrites a Dev-boarded vehicle's label in Halo.
5. **The adaptive geometry is dead code.** All of the following can be deleted:
   - `AX`, `AY`, `AP`;
   - the `ADAPTIVE_*` restores;
   - `adaptive.frame` and its clip;
   - `state.arenaSize`;
   - the `portrait-room` class;
   - `data-arena-layout` and `data-arena-tight`;
   - the `#adaptiveRoomStyles` CSS;
   - the per-room `#compactProtection` and `.exit-vehicle` CSS.

   Keep, as room contract data: entry points (`BOUNDS`±35) and exit-ring points (40 inward from the door) for Halo, Robotron and Tilt (table 4.1). Tilt's floor-cache reset on a new run can go too: the cached image depends only on constants (3.1).
6. **The objective line draws over the transition card.** `drawCircuitHUD` runs after the card. During 'transition' `portalList()` is empty, and Robotron (whenever `rState()` exists), the Gauntlet (whenever `gState()` exists) and X rooms (`xObjective()` returns its stats text in every stage except 'boss') still return text, so e.g. 'WAVE 5/5 / SAVED n' sits on the 'NEXT ON BMBP' card. Health bars (Halo, Gauntlet) also draw over it. Draw the card last.
7. **The objective line disappears in the House fight** and in intro phases, because the objective is empty and the whole line, route position included, is skipped. Show e.g. '9/9 THE HOUSE / BEAT THE HOUSE'.
8. **Double layout per frame.** `adaptiveLayout` (and so `cameraLayout` and `cameraButtonSync`) runs twice per frame: in `frame`, then in `render`. It is harmless but wasteful.
9. **Room border art is painted and then hidden.** `drawExtendedFloor` paints over everything outside 72..888 × 82..477 after each room has drawn its floor. Robotron's border lights and frames (5708-5712), Halo's octagon and gradient edge (6198-6201) and the outer Geometry grid are drawn, then covered. Rebuild: the rail is a shared floor layer drawn first; room views draw their border on top only if they want one.
10. **Unused boss fields.** `arcadeBoss().name` is unused, and 'PHASE n/3' is hard-coded. Rebuild: the boss hook returns `{hp,maxHp,phase,phases,name}`. Showing the name over the bar ('SILENT JUDGMENT') suits the show.
11. **Mixed marker font.** Markers use a system font ("Courier New"), unlike the pixel-font HUD. They also count the 7th accepted target before breaking, a harmless quirk. Use `pxText`.
12. **Silent START button (code-level; not reproduced in the UI).** `startRoute` returns silently while `coop.role!=='solo'` or `coop.running`; the co-op `startGame` wrapper (4604) has the same guard. Whether the title START button is reachable in that state was not verified. The rebuild should disable the button or say why.
13. **Doubled listeners.** `arcadeBindGesture` adds window blur and visibility listeners once per bound element, and `#arenaView` has a redundant second pointerdown stopper.
14. **The gift timeout picks the leftmost gift, and only the objective line shows the countdown.** Rebuild: show the countdown over the gifts (ring or number) and say 'AUTO: LEFT GIFT'. Keep the seat-by-seat resolution, including disconnected seats, and host-owned timing.
15. **The Gauntlet fallback timer (7150-7153) duplicates the class-choice overlay's timeout.** Fold it into the Gauntlet contract (for seats that missed the choice).

**Improvements that keep the feel:**
- Camera:
  - In 'all' mode, fit inside the safe-area insets so the arena never sits under a notch.
  - Respect the in-game effects toggle as well as the OS reduced-motion setting.
  - Consider a small aim lead or soft follow in near mode; today it is a rigid clamp.
  - Allow Z and the button while paused.
- Keep the camera in `render/camera/` fully outside the World. Its choice lives in `persistence/` under the same key and schema (`{portrait,landscape}` of `'all'|'near'|null`). Input rotation happens before quantization in `input/`, as today.
- The HUD objective, boss hint, action label, count, aria text and markers should come from room hooks (`objective()`, `bossHint()`, `bossBar()`, `markers()`, `action()`), not from `isHalo()`/`isTilt()` chains in shared code.

## 13. Verifier additions

Checked against `legacy/js/game.js` by an independent pass. Corrections were made in place above (call-site count for `AX/AY/AP`, the `tLocal.canvas` claim, the Halo tuning declaration site, `enterImmersive` conditions, the Gauntlet fallback reach, the co-op entry spread, an extra `adaptivePrepare` caller, and the objective-over-card bug). The items below were missing.

### 13.1 Render paths that skip or alter this layer

- **Contestant entrance:** `render` (3485) returns early while `state.entrance?.active`, after `drawSurround`: it calls only `arcadeDrawEntrance()` and `arcadeHUD()`. So there is no world transform, marker, boss bar, banner, objective line, health bar or `drawTouch` during the opening walk-on. `adaptiveLayout()` still runs first, so the camera keeps updating.
- **Dev render wrapper (6994):** after the full render it draws `devDrawDebug()` on top and updates `dev.fps` every 500 ms.
- **Co-op client render wrapper (8948, the outermost `render`):** on a running client, for the whole render it moves the local seat (and a copy of its vehicle) to `coopRenderPosition(q)`, sets `coop.rendering=true`, and restores both in a `finally`. The camera (`adaptiveLayout` at the top of `render`), the marker distance sort, the health bars and the actor sprites all see that smoothed pose. The simulation position is never changed.
- `updateHUD` (and so the action label, gun label, MAP button and boss hint) refreshes from `frame` once `hudClock>.08` (8958). That is about every 5th frame at 60 fps (about 12 Hz), plus every `updateHUD(true)` call.

### 13.2 Pixel-font glyph gaps (provable bug)

`FONT` (266) has only `0-9 A-Z ! ? . : , / - + $ % > < = * # ( )`. `pxText` upper-cases, then **skips** any other character but still advances by its width (`textWidth` counts every character). Canvas HUD text that hits this:
- the Haunted Hotel objective 'SPIRITS n/9 / WEAKEN → TETHER → TRAP' (2241): each '→' becomes a blank gap;
- the secret room short name 'LOST & FOUND' (2444, the Haunted Hotel's secret): the objective title and the transition card draw 'LOST  FOUND'.

The DOM text (aria labels, action button, `#bossHint`) and the marker labels (system font) are unaffected. Rebuild: add the glyphs, or restrict HUD strings to the font's character set and test it.

### 13.3 The turned (portrait ALL) view in world terms

With `rotation=π/2`, `screenVector(x,y)=(-y,x)`: world east is screen down, world north is screen **right**, world west is screen up and world south is screen left. So the north route door sits on the right edge of a portrait screen, and the west secret door at the top. Actors, pickups, gifts and world labels are drawn through `upright(x,y,paint)` (979), which counter-rotates by `-view.rotation`, so sprites stay upright while the floor turns. `cameraDepth` reduces to `q.x` in this view: units further east (lower on screen) draw later.

### 13.4 Camera transitions not triggered by the toggle

`cameraLayout` animates whenever the key `axis+':'+mode` changes, not only when the player toggles. Turning the device from landscape to portrait (or resizing across square) changes the axis and runs the same 1 s smootherstep from the displayed pose, for example landscape 'all' to portrait 'near' (the default). This does not happen on the title screen or with reduced motion. Each axis keeps its own saved choice.

### 13.5 Mouse aim during camera motion

Besides the one-off re-projection in `toggleArenaView`, the input reader re-projects the stored client position `mouse.sx/sy` through the current camera on every input read (8898). A still mouse therefore keeps pointing at the same screen spot while the near camera follows or the view turns, and the aimed world point moves under it.

### 13.6 Load-bearing CSS wins inside the arcade sheet

The arcade `!important` rules beat several room rules that would otherwise hide the shared controls. The rebuild must keep the resulting visibility:
- `.halo-room #compactWeapon{display:none}` (6268) loses to 7335 `display:block!important`, so the Halo gun label (3.7) is visible and tappable.
- `.halo-room #touchPulse,.halo-room #exitVehicle{display:none!important}` (6268) loses to 7342 (higher specificity), so the Halo room action button (FRAG/PLASMA) shows on touch screens.
- `#touchPulse` stays hidden in every themed room through `.theme-perks-off #touchPulse{display:none!important}` (1661, in `arcadeSetupPresentation`); 7342 also excludes `.theme-perks-off`. `theme-perks-off` is toggled by the base `updateHUD` (3511) from `!startingPerksEnabled()`.
- Stylesheet order at startup (8847, then `menuSetup` at 9364): `#adaptiveRoomStyles` → `#sharedArcadeUI` → `#viewRouteStyle` → refine (Gauntlet class overlay) → `#menuRefreshStyles`. The later menu sheet (7706-7983 and `SHOW_CSS` 8052-8233) touches only `.boss-hint` and `#coopRouteNote` (7892) among this area's elements.
- `#arenaView` is not touch-only: it shows for every input type in play mode, top right (58 px down, 9 px in). `#openMap` sits to its left at `right:61px`.

### 13.7 Start banners and return visits (detail for 3.12 and bug 1)

`hStart`/`rStart` (and so their banners) run only on a first entry. On a return visit (`record.cleared`), `enterCircuitRoom` sets the exit phase and calls `announce('BACK TO '+short,'Use the north door to continue.','',2,'NORTH TO CONTINUE / Q FOR MAP')`, and no rule card follows, so that banner does show (for 2 s, without its sub line). `hStart` itself also nulls the banner first (5824). Dev starts go through `devEnterRoom` → `enterCircuitRoom`, so the rule card and the banner loss apply in Dev too. Dev `test.skipIntro` also nulls the banner (6629).

### 13.8 Smaller facts

- Gift auto-pick: a seat's gifts are removed all at once when one is chosen (2835), so `personalGifts(seat)[0]` is always that seat's `index:0` gift (the left spot, x 329 before any safe-snap). When the last seat resolves, `chooseSponsorGift` also sets `circuit.doorLock=.6`. The local seat's auto-pick shows the 'TIER n / …' banner (asked for 2.6 s, capped to 2.2 s).
- Collection needs `dist<25` strictly and resolves at most one gift per step (the loop `break`s after a pickup), in both solo and co-op (2851).
- Marker colour mismatch: a secret door's marker uses `C.pink` (`#ff678d`), while its world ring uses `#d2a2ef` and the Halo label `#d7bef3`. It is the same door drawn in two colours.
- `view.portrait` is still read by Tilt's draw (5378: the 'T I L T !' header draws only in landscape), and is written both by `syncViewport` (993, 1000) and by `adaptivePrepare`/`adaptiveReset`. The `portrait-room` class is toggled in both places and no CSS reads it.
- The `#arenaView` button's initial span text is 'ALL', but `cameraButtonSync()` runs immediately at creation (7460) and rewrites it for the current mode ('NEAR' in the default landscape 'all').
- `arcadeBindGesture` cancels a press on `lostpointercapture`. Because `setPointerCapture` is taken on pointerdown, a normal release fires `pointerup` first and then `lostpointercapture`, which runs `stop()` on an already cleared press. This is harmless.
