# Rule cards, contestant entrance, context prompts (`rulecards-entrance`)

Source: `legacy/js/game.js` lines 1500-1673 (read-only). All line numbers refer to that file.
Time units: seconds of simulation time. One step is `STEP = 1/60` s (line 15).

## 1. Purpose

- **Rule card:** the first time a player enters a themed room or one of its secret rooms, a paused card appears. It names the room, gives a title and three numbered steps, and starts the room by itself after 4.5 s. Combat, timers and cooldowns stay frozen while it is up.
- **Contestant Stage:** every normal run (solo and co-op) opens with a 4.6 s walk-on. Contestants walk from numbered booths, down an aisle and out a door, and then the Money Pit starts.
- **Context prompt and input lock:** during combat in themed rooms, a one-line prompt ("T / Y: …") is shown. After the card or the walk-on ends, a short input lock follows.

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| Design comment (secrets deterministic; presentation uses sim time; host owns timing) | 1500-1503 | |
| `ARCADE_RULES`: rule text for the 10 themed rooms | 1504-1515 | one line per room: powder 1505, haunted 1506, paint 1507, drift 1508, train 1509, gauntlet 1510, tilt 1511, robotron 1512, halo 1513, geometry 1514 |
| `arcadeLocal` (presentation cache: card element, last signature, prompt element, stage canvas) | 1516 | |
| `CONTESTANT_STAGE` constants | 1517 | |
| `arcadeInputBlocked()` | 1518 | |
| `arcadeBeginEntrance()` | 1519-1524 | caption and a11y strings at 1521-1522 |
| `arcadeStageSlot(q)` | 1525 | |
| `arcadePositionContestants(t)` (walk-on path) | 1526-1534 | |
| `arcadeEntranceStep(dt)` (end of walk-on, start of Money Pit) | 1535-1538 | |
| `arcadeShowRules(id)`, including the secret-room fallback cards | 1539-1548 | secretBonus text 1543, lounge text 1544, a11y 1547 |
| `arcadeDismissRules()` | 1549-1556 | |
| `arcadeContextPrompt()` | 1557-1570 | |
| `arcadeHUD()` (card DOM, progress bar, prompt, body class) | 1571-1585 | |
| `arcadeStageLayout()` (landscape and portrait stage sizes) | 1586-1589 | |
| `arcadeStageScreenPosition(q,layout)` | 1590-1593 | |
| `arcadeDrawEntrance()` (all stage art) | 1594-1646 | palette 1602; room shell 1603-1607; marquee 1608-1611; title 1612; booths 1614-1626; aisle, door and sign 1628-1633; contestants 1635-1640; front edge, headline and composite 1642-1645 |
| `arcadeSetupPresentation()` | 1647-1673 | co-op perk `<option>`s 1648; CSS 1649-1667; card DOM 1668-1670; prompt DOM 1671; key handler 1672 |
| Player sprite rows and palette used on stage | 273-282 | `BODY` (16x18), `PAL`, `registerSprite` (frame 1 = legs variant) |
| Pixel font / `pxText` / `textWidth` / `rect` | 266-269 | |
| Callers: `finishPerkSelection` | 1034 | starts the walk-on |
| Callers: `enterCircuitRoom` | 2600-2623 | 2602 resets; 2620 shows the card |
| Callers: base `update` | 3089-3093 | the step hold |
| Callers: base `render` | 3483-3485, 3498 | |
| Callers: `updateHUD` | 3511 | |
| Callers: co-op start | 3967 | |
| Callers: co-op host action handler | 3872 | |
| Callers: pad poller wrapper | 8818-8824 | |
| Callers: init | 8847 | |
| Room icons `menuIcon` | 8258-8273 | |
| Room names (`ROOMS`, `SECRETS`) | 2420-2461 | |
| Halo room and secret added at runtime | 5784-5785 | |

## 3. Mechanics

### 3.1 How the step is held (`update`, lines 3089-3093)

Base `update(dt)` runs in this order:
1. If `state.mode` is not `'play'` and not `'title'`, return.
2. If `mode==='play'` and `state.entrance?.active`: run `arcadeEntranceStep(dt)`, then `arcadeHUD()`, then **return**.
3. Else if `mode==='play'` and `state.roomBriefing`: `roomBriefing.t += dt`. If `t >= duration` (4.5), call `arcadeDismissRules()`. Then `arcadeHUD()`, then **return**.
4. `state.arcadeInputLock = max(0, lock - dt)`. The lock only counts down after both holds have ended.
5. `freeze` check, then `state.t += dt`, `phaseT += dt`, perk cooldowns, chain timer, players, enemies, banners (`banner.time`), `captionT`, doors, bonus timers, pickups, and so on.

So during the walk-on and the card, everything after step 3 is frozen: run clock, phase clock, personal cooldowns (roll, pull, wipe), weapon timers, invulnerability, the secret-bonus countdown, pickup lifetimes, banner and caption timers, and all enemies. `render` still draws the world every frame behind the card, so particles look frozen. Real-time things keep going: music, voice clips, `touchHintUntil` and the wall `clock`.

Wrapper chain around `update` (outermost first):
1. refine (7647-7657): Gauntlet class choice runs **before** everything and returns. The card cannot count down while the class choice is open.
2. arcade gift timer (7136-7140+).
3. dev (6985-6991).
4. co-op (4547-4555): a guest returns at once, so the host alone drives the walk-on and card timers.
5. base (3089).

The frame loop (8954) runs `update(STEP)` from an accumulator: frame dt is capped at 0.085 s, the backlog at 0.3 s, and it is scaled by `dv('sim.speed',1)` in play. The walk-on and card therefore run faster or slower with the Dev "Game speed".

### 3.2 Contestant Stage walk-on

**Start.** Only `finishPerkSelection(code)` (1034) starts it, after the starting perk locks. `announce('PERK x LOCKED', hint, 'intro', 3.2)` runs first. Then, unless `geoPractice`, `arcadeBeginEntrance()` runs. Dev tests, practice, room-editor tests and geometry practice never show the walk-on.

`arcadeBeginEntrance()` (1519-1524) does this:
- `state.entrance = {active:true, t:0}`; `state.phase = 'intro'`; `phaseT = 0`; `state.banner = null`. This erases the perk banner.
- `state.caption` = the stage caption (§5); `captionT = 8`.
- `#a11yStatus` = the stage a11y text (§5).
- `clearInputs()`, then `arcadePositionContestants(0)`.

**Co-op start** (3967):
- `coopStartMatch` calls `finishPerkSelection` while `coop.running` is still false, so only the solo `p` is placed.
- It then builds `coop.players` (`coopMakePlayers`, which copies `p`, including its x/y) and calls `arcadePositionContestants(0)` again for the whole team.
- It broadcasts the voice `intro` (force).

**Team:** `coop.running ? coop.players.filter(q=>q.connected) : [p]`.
**Slot:** `arcadeStageSlot(q) = Number.isInteger(q.pid) ? clamp(q.pid,0,3) : 0`. Solo `p` has no pid, so it uses slot 0 (booth P1).

**Path.** `arcadePositionContestants(t)` writes the real player fields every step. `CONTESTANT_STAGE` is `S`; `down = S.aisleY - S.spawnY = 154`.
```
elapsed  = max(0, t - S.hold - slot*S.stagger)        // hold .9, stagger .09
distance = elapsed * S.speed                          // 300 units/s
q.x = min(S.exitX, S.booths[slot] + max(0, distance - down))   // exitX 1016
q.y = S.spawnY + min(down, distance)                  // 256 -> 410
q.aim = distance < down ? PI/2 (down) : 0 (right)
q.moving = distance > 0 && q.x < S.exitX
q.walk = elapsed * 13                                 // animation phase
q.rollT = 0
```
The path is an L: straight down from the booth to the aisle, then right to x=1016. These are stage coordinates written into the arena player's `x`/`y`. They lie outside the 960-wide arena until the walk-on ends.

Timing per slot:

| Booth | Starts moving | Reaches aisle | Exits (x=1016) | Slack before 4.6 s |
|---|---|---|---|---|
| P1 (156) | 0.90 | 1.413 | 4.280 | 0.32 |
| P2 (372) | 0.99 | 1.503 | 3.650 | 0.95 |
| P3 (588) | 1.08 | 1.593 | 3.020 | 1.58 |
| P4 (804) | 1.17 | 1.683 | 2.390 | 2.21 |

**Each step** (`arcadeEntranceStep`, 1535-1538):
- `a.t += dt`; `state.phaseT = a.t`; reposition everyone.

**When `a.t >= 4.6`** (276 steps in exact arithmetic; the summed float `1/60` reaches 4.6 only on step **277**, measured in Node), in this order:
1. `a.active = false`; `clearInputs()`.
2. `placeAtEntry(3)`, the **west** door.
   - Solo: `circuit.entry = 3`, `circuit.doorLock = 1`, `p = (109,280)` (adaptive layout: `(BOUNDS.l+35, H/2)`), `p.invuln = max(invuln, 2.5)`. Solo invuln is still 3.5 from `resetRun`, because nothing ticked. Co-op players start with `invuln:4` (`coopMakePlayers`, 3962), so they keep 4.
   - Co-op wrapper (4583): revives anyone with 0 lives and places each connected player. Player *i* of *n* gets `y += (i-(n-1)/2)*32`.
3. `state.banner = null`.
4. `startWave(0)`: Money Pit combat. Phase `combat`, encounter, banner "THE MONEY PIT", voice `wave`, tone `go`, and the minigun supply pickup at `(clamp(p.x+65,140,820), clamp(p.y-45,125,430))` with a 45 s life.
5. `touchHintUntil = clock + 6` (wall clock).
6. `state.arcadeInputLock = .15`.

The walk-on **cannot be skipped**. Pause (Esc/P or pad Start) works: the mode becomes `pause`, the stage stays drawn under the pause overlay, and the bulbs freeze because `phaseT` stops.

`enterCircuitRoom` (2602) sets `state.entrance.active = false` if an entrance exists, so a dev jump cancels it.

### 3.3 Rule card

**Trigger.** `enterCircuitRoom(id)` calls `arcadeShowRules(id)` at line 2620, after the room's start function and only when `!returning` (`returning = roomRecord(id).cleared`). Clearing a room therefore disables its card on later visits. Nothing else is remembered: a new run or a new practice shows the card again.

`arcadeShowRules(id)` (1539-1548):
1. Return unless `THEMED_ROOMS.has(id)` or `THEMED_ROOMS.has(SECRETS[id]?.parent)`. `THEMED_ROOMS` (375) = geometry, gauntlet, tilt, robotron, halo, powder, haunted, paint, drift, train.
2. `rule = ARCADE_RULES[id]`. If there is none and `roomDef(id).kind === 'secretBonus'`, use the BONUS ROOM card. If `kind === 'lounge'`, use the TAKE YOUR PRIZES card. If there is still none, return. This never happens with today's data.
3. `state.roomBriefing = {id, t:0, duration:4.5, action, steps}`; `state.banner = null`. This removes the room-name banner that the start function just set. Then `clearInputs()`.
4. `#a11yStatus` = `name + '. ' + action + '. ' + steps.join(' ') + '. Combat is paused. Enter or Let\'s go to start.'`

**Rooms that get a card (19):**
- 10 themed rooms: powder, haunted, paint, drift, train, gauntlet, tilt, robotron, halo, geometry.
- 7 secretBonus secrets: fusebox, lostfound, backlot, observatory, mailcar, coinreturn, relicvault.
- 2 lounge secrets: sanctuary, reclaimer.

Ordinary rooms, the Vault, Gold Room, House and Winner's Lounge get no card.

**How themed rooms are reached today:**
- practice from the menu (`menuStartPractice`, 8323), which goes through `devStart` → `devEnterRoom` → `enterCircuitRoom`;
- Geometry practice (`beginGeometryPractice`, 925);
- the Dev tour;
- their secret doors after clearing them.

They are not on `CIRCUIT_ROUTE` (7448), so in practice cards are solo-only.

**Timer and auto-start.**
- `t` advances by `dt` per step in base `update`. At `t >= 4.5` the card dismisses itself: 270 steps in exact arithmetic, step **271** with summed floats.
- The progress bar shows `scaleX(clamp(1 - t/duration, 0, 1))`, draining left-anchored from full to empty.

**Dismiss** (`arcadeDismissRules`, 1549-1556):
1. If there is no briefing, return false.
2. On a co-op guest: `return coopAction('briefing-skip')`. This sends `{t:'action', seq, action:'briefing-skip'}` only while `state.mode === 'play'`. The host (3868-3872) accepts it when the mode is play, seq is increasing, and the sender is alive (`lives>0 && deadT<=0`), then runs `arcadeDismissRules()` as that player. **Any one player ends the card for the whole team.**
3. `state.roomBriefing = null`; `state.arcadeInputLock = .18`.
4. Experiment rooms (powder, haunted, paint, drift, train): `xData().ready = 0` (was 2.5 from `xInit`, 1885), and `stage 'intro' → 'objective'`. The room's own 2.5 s opening countdown is skipped.
5. Halo: `hState().ready = 0` (was 2.2 from `hInit`, 5819). Its opening countdown is also skipped.
6. Robotron's first-wave `r.ready` (`dv('rob.spawnWarning',1.2)+.35` = 1.55 s, 5478) is **not** cleared and still runs after the card.
7. `clearInputs()`; `canvas.focus({preventScroll:true})`; `arcadeHUD()`; return true.

**Interplay with room start functions.** These run *before* the card appears and keep their side effects:
- Voices triggered by `announce` in `startWave` (geometry: voice `wave` plus the `go` tone) and `startSecretPrizes` (voice `prize`) play while combat is paused.
- A lounge's `startSecretPrizes` calls `finishRoom()` before the card.
- Tilt serves a held ball with `holdT = 7`, which stays frozen during the card.
- Gauntlet `gStart` is wrapped (7643-7644) to open the class choice (`mode = 'classChoice'`, up to 10 s). The card stays hidden (it needs `mode === 'play'`) and appears after the choice. `gChoiceFinish` then announces "THE GAUNTLET" for 1.8 s (already under the wrapper's 2.2 s cap, so it stays 1.8), and that banner stays frozen behind the card.

**Pausing during the card.** The mode becomes `pause` or `map`, so `arcadeHUD` hides the card. On resume it reappears with its remaining time.

### 3.4 Input lock (`arcadeInputBlocked`, 1518)

`arcadeInputBlocked() = !!state.roomBriefing || state.entrance?.active === true || (state.arcadeInputLock||0) > 0`

Lock values:
- 0.15 after the walk-on. It reaches 0 on the 9th decrement in exact arithmetic, but on the **10th** with float subtraction (measured: `0.15 - 9/60` leaves a tiny positive remainder).
- 0.18 after a card: reaches 0 on the 11th decrement (exact and float).
- Actions are checked after the decrement, so they are blocked for 9 steps after the walk-on and 10 steps after a card, plus any input events that arrive between frames while the lock is above 0.

When blocked, these return early or do nothing:

| Line | Function | Effect |
|---|---|---|
| 1140 | `useNuke` (not from a pickup) | no wipe |
| 1145 | `canUsePerkAction` | no perk action |
| 1222 | `collect` | **pickups are not collected** |
| 1325 | `hitPlayer` | **player cannot be hurt** |
| 1335 | `firePlayer` (not demo) | no firing |
| 2039 | `xAction` | no experiment room action |
| 4796 | `gPotion` | no potion |
| 5218 | `tMagnet` | no magnet |
| 5514 | `rEMP` | no EMP |
| 6024 | `hAction` | no Halo action |
| 3654 | co-op guest prediction replay | skipped |
| 4177 | co-op guest motion capture | skipped |
| 4188 | `coopPredict` | returns 0 |
| 6658 | Dev tour auto-step | waits |

Solo movement (`updatePlayer`) is **not** blocked by the lock. Held keys were already cleared.

### 3.5 Context prompt (`arcadeContextPrompt`, 1557-1570)

Returns `''` unless all of these hold: `mode === 'play'`, no briefing, no active walk-on, `p.deadT <= 0` and `state.lives > 0`.

`key = touch.used ? 'ROOM ACTION' : 'T / Y'`.

1. Experiment rooms with `state.phase === 'combat'`:
   - if `xData().stage === 'boss'`, return `xBossHint()` (2133-2137);
   - otherwise, per room:
     - **haunted:**
       - if `p.xTether >= 0`: `key+': RELEASE · GUIDE THE SPIRIT ONTO A TRAP'`;
       - else if any enemy has `!dead && xWeak>0 && xHeld<0 && dist(e,p)<200`: `key+': TETHER THE GLOWING SPIRIT'` (same test as `xAction`, 2049);
       - else `'SHOOT TO WEAKEN → TETHER → DRAG TO A TRAP'`.
     - **train:** `key+': JUMP CARRIAGES · AIM AT THE NEXT ROOF'`.
     - **paint:** `pad = x.pads.find(!done && dist(p,pad)<56)`. If found: `'PAINT THIS PRESS · STAY '+max(0,4-pad.progress).toFixed(1)+'s'`. Else `key+': SQUID ROLL · INK AND HOLD ALL 3 PRESSES'`.
     - **drift:** `key+': BRAKE + PULL · '+(p.xCargo||0)+'/3 SALVAGE'`.
     - **powder:** `key+': BOMB · SHOOT THE FUSE · ESCAPE THE CROSS BLAST'`.
2. Otherwise, if `phase === 'combat'`, look up by `circuit.current`:
   - tilt: `key+': CATCH BALL → AIM → '+key+': LAUNCH'`
   - gauntlet: `key+': POTION · 4 GENERATORS → 2 KEYS → KING'`
   - robotron: `key+': EMP · TOUCH HUMANS TO RESCUE'`
   - halo: `key+': GRENADE · CAPTURE THE 3 RELAYS'`
   - geometry: `'HIT SNAKE HEADS · FLANK RED SHIELDS'`
   - anything else: `''`.
3. Otherwise `''`.

The prompt is re-evaluated on every `arcadeHUD()` call and is visible for as long as the room is in combat. Ordinary rooms never show it.

### 3.6 HUD refresh (`arcadeHUD`, 1571-1585)

It is called:
- every simulation step during the walk-on and the card;
- every frame from `render` (both the walk-on path and the normal path);
- from `updateHUD` (every 0.08 s and on forced refreshes).

What it does, in order:
1. If the card is not built yet, return.
2. `visible = !!roomBriefing && mode === 'play'`; `card.hidden = !visible`.
3. If visible: `signature = JSON.stringify([id, action, steps, touch.used])`. If it changed, rebuild the card text:
   - `#arcadeRuleRoom` = `roomDef(id).name`;
   - `#arcadeRuleTitle` = the action;
   - steps HTML: each step becomes `<div class="arcade-rule-step"><b>NN</b><span>escaped text</span></div>`. NN is 01/02/03, and every `'T:'` in the text is replaced by `'ROOM ACTION:'` (touch) or `'T / Y:'`;
   - `#arcadeRuleIcon` = `menuIcon(id)`;
   - `#arcadePerkRule` = `''` if `startingPerksEnabled(id)`, else `'STARTING PERKS OFF · EARNED STATS STAY'`.

   Either way, set the bar's `transform` to `scaleX(...)` (its width stays 100%).
4. Prompt: `hidden = !prompt`; `hudText(prompt, text)` (only writes when changed).
5. `body.classList.toggle('arcade-entrance', entrance.active && mode !== 'title')`.

## 4. Data tables

### 4.1 `CONTESTANT_STAGE` (1517, frozen)

| Key | Value | Meaning |
|---|---|---|
| booths | [156, 372, 588, 804] | booth x in stage units, P1..P4 |
| spawnY | 256 | booth standing y |
| aisleY | 410 | aisle y |
| exitX | 1016 | x at which a contestant has left (hidden, `moving=false`) |
| hold | 0.9 | still time before anyone moves; headline switch time |
| speed | 300 | units/s along the path |
| stagger | 0.09 | extra delay per slot |
| duration | 4.6 | walk-on length |
| walk anim | `elapsed*13` | frame = `floor(walk)%2` when moving |

### 4.2 Stage layout (`arcadeStageLayout`, 1586-1589)

`portrait = view.h > view.w*1.1` (CSS px).

| | Landscape | Portrait |
|---|---|---|
| w | 960 | 480 |
| h | 560 | `round(clamp(view.h/view.w*480, 620, 1120)/2)*2` |
| boothW | 136 | 84 |
| booths x | 156, 372, 588, 804 | 76, 184, 292, 400 |
| spawnY | 256 | `round(h*.39/2)*2` |
| aisleY | 410 | `round(h*.73/2)*2` |
| marquee signW | 550 | 392 |
| "CONTESTANT STAGE" y | 140 | 162 |
| headline size | 4 | 2 |

**Stage → screen mapping** (`arcadeStageScreenPosition`, 1590-1593):
- While `q.y < 410`: `x = layout.booths[slot]`, `y = layout.spawnY + (q.y-256)/154*(layout.aisleY-layout.spawnY)`.
- Otherwise: `y = layout.aisleY`, `x = x0 + (q.x - booths[slot])/(1016 - booths[slot]) * (layout.w + 32 - x0)`, where `x0 = layout.booths[slot]`.

A contestant reaches the canvas edge plus 32 exactly as they exit.

### 4.3 `ARCADE_RULES` (1504-1515) and fallback cards (1543-1544), verbatim

| Room id | Card room name (`roomDef(id).name`) | Title (`action`) | Step 01 | Step 02 | Step 03 |
|---|---|---|---|---|---|
| powder | POWDER KEG | PLANT A BOMB | T: plant. Shoot the fuse. | Chain blasts open 3 magazines. | Bomb the Foreman. Leave an escape route. |
| haunted | HAUNTED HOTEL | TETHER A SPIRIT | Shoot until a spirit glows. | T: tether. Aim to swing it. | Drag it onto a trap. Capture 9. |
| paint | PAINT THE TOWN | MAKE YOUR MARK | Ink weapons paint teal escape routes. | Hold each painted press for 4 seconds. | T: Squid Roll. Ink beneath the boss. |
| drift | STAR DRIFT | THRUST. COAST. BRAKE. | Shoot wreckage to release salvage. | Carry 3. Deliver 12 to the centre. | T: brake and pull salvage closer. |
| train | HIGH NOON | JUMP THE CARRIAGES | Aim at the next train roof. | T: vault onto that carriage. | Recover 3 mail bags. Stay on the roofs. |
| gauntlet | THE GAUNTLET | BREAK THE DUNGEON | Destroy 4 monster generators. | Take 2 keys to the gold gate. | T: potion. Save food for healing. |
| tilt | TILT / THE MILLION-DOLLAR MACHINE | CATCH. AIM. LAUNCH. | T: catch a nearby steel ball. | Aim, then T again to launch. | Balls break targets and the open core. |
| robotron | ROBOTRON / LAST HUMAN | SAVE THE HUMANS | Touch humans before robots reach them. | Rescues charge your T: EMP. | Clear 5 waves. Hulks cannot be killed. |
| halo | HALO / RINGFALL | CAPTURE THE RELAYS | Stand at 3 relays to capture them. | T: grenade. X: swap. R: reload. | Break shields, then fire. Use cover. |
| geometry | WARS OF GEOMETRY | READ THE SHAPES | Shoot snake heads. Flank red shields. | Black holes pull enemies into chains. | Survive 75 seconds, then clear the grid. |
| *secretBonus* (fusebox THE FUSE BOX, lostfound LOST AND FOUND, backlot THE BACKLOT, observatory THE OBSERVATORY, mailcar THE PRIVATE MAIL CAR, coinreturn THE COIN RETURN, relicvault THE RELIC VAULT) | as listed | BONUS ROOM! | Collect as many prizes as you can. | Watch the bonus timer. | When it ends, use the return door. |
| *lounge* (sanctuary THE HUMAN SANCTUARY, reclaimer THE RECLAIMER CACHE) | as listed | TAKE YOUR PRIZES | This room is safe. Take the prizes. | There is no timer. Collect the supplies. | Leave through the marked return door. |

Parents:
- fusebox→powder, lostfound→haunted, backlot→paint, observatory→drift, mailcar→train
- coinreturn→tilt, relicvault→gauntlet, sanctuary→robotron, reclaimer→halo

Geometry has no secret. The bonus timer in all secretBonus rooms is 12 s: `coinreturn` reads `room.coinreturn.bonus`, and all others read `room.goldroom.bonus` (2638).

### 4.4 Card icons (`menuIcon`, 8258-8273)

The SVG uses `viewBox 0 0 48 48`, and path data exists for the 10 themed ids only. **Secret rooms fall back to `arrow`** (`M8 24h30M28 14l10 10-10 10`). Styling: stroke `currentColor` `#e82796`, stroke-width 3, round caps and joins, no fill.

### 4.5 Stage colours (1602 and inline)

| Name | Hex | Name | Hex |
|---|---|---|---|
| ink | #07121b | page background / outer | #070f29 |
| blue | #163bc8 | floor base | #162967 |
| bright | #4168f0 | floor tile A / B | #192f77 / #1c3480 |
| pink | #ed2998 | tile highlight | #294695 |
| gold | #ffdb37 | pink column fold | #a91877 |
| cream | #fff0bd | unlit bulb | #b98c27 |
| booth shadow | #080f30 | booth inner | #263f91 |
| booth rail | #778eec | empty accent | #7088c9 |
| empty plate | #253c81 | empty plate text | #9caedc |
| empty lamp strip | #4760a0 | "OPEN" | #9babd7 |
| step-mark stem | #9a8144 | aisle carpet | #7d246a |
| door void | #020814 | door sill | #332341 |
| door studs | #a17c36 | contestant shadow | #090f3588 (alpha) |
| text shadow (pxText) | #050c13 | | |

Contestant colour:
- co-op: `COOP_COLORS[pid]` = `['#6ef1d2','#ff91ba','#9fbdff','#ffd766']` (line 5);
- solo: `C.cyan` = `#6ef1d2` (line 21).

Occupied-booth accent (left console lamp):
- co-op: `COOP_COLORS[i]`;
- solo: `C.cyan`.

### 4.6 Rule card CSS (1650-1666), key values

- **Screen** `.arcade-rule-screen`: absolute, inset 0, z 20, grid centred, padding 14px, background `#071229ad`, `pointer-events: auto`. It blocks the canvas and touch sticks.
- **Card:** `width: min(680px,100%)`, `max-height: 100%`, `overflow: auto`, background `#fff0c7`, text `#101529`, 5px solid `#101529` border, shadow `9px 9px 0 #e92c97`, padding 20/24/16, `rotate(-1deg)`, centred.
- **Room line** `p`: 700 12px system-ui, `#1c3ed0`, letter-spacing 1.2px.
- **Title** `h2`: `clamp(22px,4vw,36px)/1.05 Showtime, Impact`, `#11152b`, margin 6/0/16.
- **Icon:** float right, 46x46, `#e82796`.
- **Steps:** grid, gap 9. Each step is flex, gap 13, background `#173ddd`, text `#fff8df`, 3px `#11152b` border, padding 9/14, shadow `3px 3px 0 #11152b`. Number: `b` 29px Showtime, `#ffdd31`. Text: `span` 700 17px/1.25 system-ui.
- **Button:** margin 17 auto 10, background `#ef3097`, text `#fff6d6`, 3px border, shadow 3/3, min-height 44, padding 8/30, 23px Showtime, `cursor:pointer`. `:focus-visible` (not `:focus`): 3px `#123bd5` outline, offset 4.
- **Footer** `.arcade-rule-foot`: 700 11px, `#37394d`. `#arcadePerkRule:not(:empty)`: margin-top 12, weight 800, `#173ddd`.
- **Progress:** 5px, track `#bcb8a5`, margin-top 10. Fill `#e92c97`, transform-origin left.
- **Prompt** `.arcade-prompt`: absolute, centred, `bottom: 92px`, z 8, `max-width: calc(100% - 24px)`, padding 7/13, 2px `#11162c` border, background `#fff0c7`, text `#101529`, shadow `3px 3px 0 #e92c97`, `800 clamp(10px,1.4vw,13px)/1.3 system-ui`, no pointer events.
- **`@media (max-width:600px)`:**
  - card padding 14/12/12, shadow 5px
  - step padding 8/10, gap 9
  - step text 14px
  - icon 30px
  - prompt bottom 105px
- **`@media (max-height:500px)`:**
  - screen padding 7
  - card padding 10/14
  - title 22px, margin 4/0/8
  - steps become 3 columns, gap 6, stacked, centred, padding 6; number 22px; text 12px
  - button margin 9/auto/5, 19px
  - prompt bottom 57px
- **Also defined here but owned by other areas:**
  - `body.paint-room #game{image-rendering:auto}` and `body.paint-room .scanlines{display:none}` (Paint);
  - `.theme-perks-off #touchPulse{display:none!important}` (hides the touch wipe button when starting perks are off);
  - `body.arcade-entrance #game{image-rendering:pixelated}`;
  - `body.arcade-entrance` hides `.compact-hud`, `#arenaView`, `#touchPulse`, `#inputHint`, `#coopTeam` and `#touchHint`.

### 4.7 Card DOM (1668-1670), built once at init and appended to `#screenWrap`

- Outer: `div.arcade-rule-screen#arcadeRules[hidden][role=region][aria-label="Room instructions. Combat paused."]`
- It contains `div.arcade-rule-card`, with these children in order:
  1. `#arcadeRuleIcon`
  2. `p#arcadeRuleRoom`
  3. `h2#arcadeRuleTitle`
  4. `#arcadeRuleSteps`
  5. `#arcadePerkRule.arcade-rule-foot`
  6. `button#arcadeRuleGo` "LET'S GO!" (click → dismiss)
  7. `.arcade-rule-foot` "COMBAT PAUSED · ENTER / A TO START · AUTO STARTS"
  8. `.arcade-rule-progress > i#arcadeRuleBar`
- Separately: `div.arcade-prompt#arcadePrompt[hidden]`, also in `#screenWrap`.

## 5. Player-facing text

**Stage** (pixel font, all glyphs exist in `FONT`):
- `BIG MONEY` and `BIG PRIZES TV` (size 4, gold)
- `CONTESTANT STAGE` (size 2, cream)
- `P1`..`P4` on the booth plates
- `OPEN` on empty booths
- `ARENA >`
- `P1`..`P4` above each contestant (their colour)
- headline: `CONTESTANTS, GET READY!` while `phaseT < 0.9`, then `LET THE SHOW BEGIN!`
- `NEXT: THE MONEY PIT`

**Walk-on caption and screen-reader text:**
- Caption: `CONTESTANT STAGE / Four booths. Down the aisle, then through the right door to the Money Pit.`
- a11y: `Contestant stage. Four numbered booths. The contestants will run down from their booths and through the door on the right to begin.`

**Card:**
- the room name (§4.3), the title, the three steps (with `T:` → `T / Y:` or `ROOM ACTION:`)
- `STARTING PERKS OFF · EARNED STATS STAY`
- `LET'S GO!`
- `COMBAT PAUSED · ENTER / A TO START · AUTO STARTS`
- region label `Room instructions. Combat paused.`
- card a11y (§3.3)

**Prompts:** see §3.5. They also surface `xBossHint()` strings (2133-2137):
- `PHASE CHANGE / GET READY`
- `BOMBS BREAK HIS ARMOR / SHOOT THE FUSES`
- `TETHER THE PORTER / DRAG HIM TO A TRAP`
- `WEAKEN THE PORTER / WATCH THE PORTRAITS`
- `PAINT THE FLOOR UNDER THE DIRECTOR TO HURT IT`
- `BREAK THE THREE ORBITING SHIELDS`
- `CORE EXPOSED / BRAKE AGAINST THE PULL`
- `BOILER OPEN / FIRE NOW`
- `DODGE THE VOLLEY / WAIT FOR THE BOILER`

**Co-op lobby perk select** (1648): `<option value="A">A · {perk name}</option>` for each `STARTING_PERKS` entry. This replaces the static options in `index.html` ("A / WIPE POCKET" … "G / DOUBLE DEAL", 7 entries) with 8 title-case entries: A · Wipe Pocket, B · Two-Gun Act, C · Pull, D · Forever Armed, E · Triple Threat, F · Specialist, G · Double Deal, H · Tactical Roll. Perk H only reaches the co-op lobby through this rewrite. (It belongs to the lobby/perks area, but it lives here.)

## 6. State

| Where | Field | Type | Lifetime |
|---|---|---|---|
| run (`state`) | `entrance` | `{active:boolean, t:number}` or absent | created at run start, left `{active:false}` afterwards; a fresh `state` per run (`resetRun`) |
| run | `roomBriefing` | `{id:string, t:number, duration:4.5, action:string, steps:string[3]}` or null | per room entry; nulled by `enterCircuitRoom` (2602) and by dismiss |
| run | `arcadeInputLock` | number (s) | 0.15 / 0.18, counts down in `update` |
| run | `phase`, `phaseT` | during the walk-on: `'intro'`, `phaseT = entrance.t` | |
| run | `banner`, `caption`, `captionT` | cleared or overwritten at start of the walk-on and card | |
| per player | `x, y, aim, moving, walk, rollT` | overwritten every walk-on step for the connected team | until `placeAtEntry(3)` |
| room (experiment) | `state.experiment.ready`, `.stage` | zeroed / 'objective' on dismiss | |
| room (halo) | `state.halo.ready` | zeroed on dismiss | |
| circuit | `records[id].cleared` | read to decide `returning` (no card on return) | whole run |
| presentation (not sim) | `arcadeLocal.card`, `.prompt` | DOM elements, built once | page lifetime |
| presentation | `arcadeLocal.lastCard` | JSON signature cache | page lifetime |
| presentation | `arcadeLocal.stage` | offscreen canvas `w/2 x h/2` | page lifetime |
| page | `touchHintUntil` | wall clock + 6 at the end of the walk-on | |
| page | `#a11yStatus` text | | |

No enemy state. Nothing survives between rooms except the circuit's `cleared` flags. Nothing survives between runs except the presentation caches.

Co-op: `state` (including `entrance`, `roomBriefing` and `arcadeInputLock`) reaches guests in snapshots. `coopMotionKey` (3584) includes the three flags, so prediction resets whenever they change.

## 7. Controls and input

**Card (only while `mode === 'play'` and a briefing exists):**
- **Keyboard:** a capture-phase `window` keydown listener (1672), registered first among the room listeners (init order 8847), so it pre-empts the T handlers of the X, Gauntlet, Tilt, Robotron and Halo rooms. The only earlier capture listener, `menuKeydown` (8802), returns at once when no menu overlay is open, which is always the case during play.
  - `Tab` (with or without Shift): `preventDefault`, stop, focus `#arcadeRuleGo`. It never cycles.
  - `Enter`, `Space`, `KeyT`: `preventDefault`, stop, and if not `e.repeat`, dismiss.
  - The bubble-phase game handler (8850) still receives the other keys: Esc/P pause, Q map, M sound, F fullscreen, E leave vehicle. Movement keys are added to `keys` but cleared on dismiss.
- **Mouse/touch:** click or tap `LET'S GO!`. Taps elsewhere hit the blocking overlay and do nothing.
- **Gamepad** (`pollPadMenu` wrapper, 8818-8824; first connected pad):
  - Start (9) rising edge (against `menuUI.pad.start`) → `pauseGame()`;
  - otherwise A (0) rising edge (against `menuUI.pad.confirm`) or Y (3) rising edge (against `xLocal.pad`) → dismiss.
  - It then records `xLocal.pad = rLocal.pad = tLocal.pad = gRuntime.potionPad = Y`, `padPrevious.wipe = LT(6)`, `padPrevious.confirm = A`, `padPrevious.start = Start`, `menuUI.pad = {confirm:A, back:B, start:Start}` and returns, skipping the normal pad handling. As a result, a Y press that dismisses the card does not also fire the room action next frame. Halo's `hLocal.pad` is not updated; the 0.18 s lock swallows that edge.

**Walk-on:**
- no skip input;
- inputs cleared at start and end;
- pause works through the normal handlers.

**Prompt:** reads `touch.used` (touch mode) to pick `ROOM ACTION` or `T / Y`.

**Room actions after the lock:**
- keyboard T per room;
- pad Y (Halo: LB=grenade, Y=swap, X=reload, RB=melee, d-pad up=grenade type, d-pad down=take; 6235);
- the touch button `#exitVehicle`, relabelled per room (7176-7200).

## 8. Sounds and voice

- **Walk-on start:** nothing of its own. `finishPerkSelection`'s `announce(..., 'intro', 3.2)` queues the cue `intro` = clips Go! Go! Go! (priority 6, forced). In co-op the host also broadcasts `coopEvent('voice',{name:'intro',force:true})`. It plays over the stage. When the clip starts, `audio` sets `state.caption` and `#a11yStatus` to "Go! Go! Go!" (222-226).
- **Walk-on end:** `startWave(0)` plays voice cue `wave` (Good luck! / You'll need it), priority 3, and the tone `go`: square wave at 1320 Hz for 0.3 s, vol 0.15, slide 660 (line 139).
- **Card:** no sound on show or dismiss. The room's start function has already fired its own voice or sound when the card appears:
  - geometry: `wave` voice and `go` tone;
  - Tilt: `go` tone (`tStart`, 5186);
  - Halo: `power` sound (`hStart`, 5827);
  - secret prize rooms: `prize` voice;
  - Gauntlet: `audio.stopVoice()` at class choice.
  - Menu practice through `devStart` (all themed rooms except Geometry) calls `audio.stopVoice()` right after entering the room (6641), which cuts any start voice. Tones still play. Geometry practice (`beginGeometryPractice`) and the Dev tour's later rooms do not stop voices.
- **Prompt:** none.

## 9. Drawing

**Walk-on replaces the whole frame.**
1. `render` (3483-3485) runs `adaptiveLayout()`, `setTransform(dpr)`, `drawSurround()`, then `arcadeDrawEntrance()` and `arcadeHUD()`, and returns. No arena, HUD canvas or effects are drawn.
2. Art is drawn in layout units (960x560 or 480xh) into an offscreen canvas at half resolution (`setTransform(.5,…)`, smoothing off). Two layout units make one stage pixel, the same scale as the 16x18 player sprite drawn at 32x36.
3. The stage is composited centred into the view: `scale = min(view.w/w, view.h/h)`, which is not an integer. The view is first filled with `#070f29`, smoothing is off, and the canvas has CSS `image-rendering: pixelated`.

**Helpers:**
- `r(x,y,w,h,col)`: rounded `fillRect`.
- `text(label,x,y,size,col,align)`: computes left from `textWidth = (len*6-1)*size`, snaps x and y to even values, then calls `pxText` with a shadow offset of `size` in `#050c13`.

**Layers in draw order** (`L` = left edge; exact rectangles are at lines 1603-1644):
1. **Shell:**
   - outer `#070f29`
   - `ink` inset 12
   - `blue` inset 18
   - floor `#162967` at (30,124, w-60, h-158)
2. **Floor tiles:** 30x30 on a 32 grid from (36,132) while `y < h-36` and `x < w-36`.
   - colour: `((x+y)/32|0)%2 ? '#192f77' : '#1c3480'`
   - 2px top highlight `#294695`
3. **Side columns:** pink at x=18 and w-30 (12 wide, from y 24, height h-50), each with a `#a91877` fold 4px wide at +4.
4. **Rails:**
   - bottom: ink at (30,h-42, w-60, 12) with a 4px gold top
   - top: ink at (30,122, w-60, 10) with a 4px gold top
5. **Marquee** at `signX = (w-signW)/2`, stacked:
   - ink shadow (+8,28)
   - ink (signX,20, signW,96)
   - gold inset 4
   - pink inset 10
   - blue inset 16
6. **Chase bulbs:** 6x6 at y 24 and 106, for `x = signX+14; x < signX+signW-12; x += 24`. That gives 22 per row in landscape and 16 in portrait.
   - `lit = (floor(phaseT*6) + round(x/24)) % 4 !== 0`
   - colours: cream when lit, `#b98c27` when not
   - Every 4th bulb is dark, and the dark bulbs chase at 6 steps/s.
7. **Marquee text:** `BIG MONEY` at y 36 and `BIG PRIZES TV` at y 68 (size 4, gold); `CONTESTANT STAGE` (size 2, cream).
8. **Booths** × 4 (`left = x - boothW/2`, `top = spawnY - 62`). Two states:
   - occupied: some team member's slot is `i`;
   - empty: it stays drawn ("empty seats remain visible").

   Parts, back to front:
   - shadow (+6,+10, boothW, 108)
   - ink body (boothW, 102)
   - bright inset 6 (boothW-12, 94)
   - inner `#263f91` (+12,+24, boothW-24, 78)
   - pink top 10px, with a 4px gold top at +6
   - blue side posts, 8 wide (from top+10, 96 tall)
   - ink shelf (+8,+20, boothW-16, 12) with a `#778eec` line
   - **Name plate:**
     - ink (x-24, top-32, 48, 26)
     - fill (x-22, top-30, 44, 22): pink if occupied, `#253c81` if empty
     - `P{i+1}` at top-26: gold if occupied, `#9caedc` if empty
   - **Consoles:**
     - left: ink 12x24 at (+8,+46), accent lamp 8x6, gold 4x4
     - right: ink at (boothW-20), pink lamp, cream 4x4
   - **Doorstep:** `#263f91` (x-18, top+94, 36, 16), plus two lamp strips of width `(boothW-64)/2` at top+102 (gold if occupied, `#4760a0` if empty)
   - `OPEN` at `spawnY` if empty
   - **Footstep arrows** down the lane: for `y = spawnY+68; y < aisleY-28; y += 32`, a stem (x-2,y,4,10) in `#9a8144`, a bar (x-8,y+8,16,4) in gold and a tip (x-4,y+12,8,4) in gold. That is 2 per lane in landscape.
9. **Aisle:**
   - ink (44, aisleY-24, w-62, 50)
   - carpet `#7d246a` (…-20, 42)
   - pink top line and gold bottom line at +18
   - Gold right-arrows every 80 from x=64 while `x < w-90`, as a shaft (x, aisleY-2, 18, 4) with head bars (x+14, -8, 4, 16) and (x+18, -4, 4, 8).
10. **Door** (`doorX = w-42`):
    - ink frame (doorX-12, aisleY-54, 54, 108)
    - void `#020814` (doorX-4, -44, 46, 88)
    - sill `#332341` (+16, 8)
    - gold lintel and threshold (±48 and +46, 4 tall)
    - pink jamb (doorX-8, 4 wide)
    - studs `#a17c36` 6x8 every 16 from aisleY-40
    - Sign: ink (w-150, aisleY-88, 126, 24) with `ARENA >` at (w-88, aisleY-83), gold size 2.
11. **Contestants** in team order (no depth sort), skipping any with `q.x >= 1016`. Position rounded to even. For each:
    - shadow (x-14, y+10, 28, 6) `#090f3588`
    - `spriteCache.player[frame]` drawn 32x36 at (x-16, y-22). It is always the front-facing cyan player sprite, and `aim` is ignored.
    - 4x4 colour dot at (x-2, y-32)
    - label `P{slot+1}` at y-50 in the player colour
12. **Door front edge** over the feet: ink (doorX-12, aisleY+48, 54, 8) with a pink top 4.
13. **Headline** at (w/2, h-96) in gold; `NEXT: THE MONEY PIT` at (w/2, h-62) in cream, size 2.

**Card and prompt:** HTML overlays (§4.6). The canvas keeps drawing the arena behind the card. Experiment rooms also draw `xControls()` at y 475 while `x.ready > 0` (2371), which is visible only behind the card.

**fx=false (effects off / reduced motion):** nothing in this area changes. The bulbs still chase, and the card keeps its static −1° tilt and has no animation. The walk-on is never affected by shake or flash, because `render` returns before those are drawn.

## 10. Tuning

This area reads no `dv()` keys itself (lines 1500-1673 contain no `dv(`). These settings affect it indirectly:

| Key | Default | Effect here | Dev schema |
|---|---|---|---|
| `sim.speed` | 1 | scales walk-on, card and lock time (frame loop 8954) | 6336: 'Game speed', 0.1-3 step 0.1 '×', tab `quick`, group `helpers` |
| `test.skipIntro` | true | does **not** skip rule cards; `devEnterRoom` only nulls the banner (6629) | 6327: 'Skip room and boss introductions', 0-1, applies 'Next room', tab `quick`, group `loadoutAdvanced` (advanced) |
| `rob.spawnWarning` | 1.2 | Robotron wave-1 warning that still runs after the card (+0.35) | Robotron area |
| `room.coinreturn.bonus` / `room.goldroom.bonus` | 12 | the "bonus timer" the secretBonus card refers to (all themed secretBonus rooms except Coin Return use the goldroom key) | 6445: 'Prize room timer', 1-300 step 1 s, 'Restart room', tab `rooms` |

The constants a rebuild should declare as tuning:
- **Stage:** `hold` .9, `speed` 300, `stagger` .09, `duration` 4.6.
- **Card:** duration 4.5.
- **Input locks:** .15 after the walk-on and .18 after a card.

## 11. Interactions

**Calls out:**
- `clearInputs` (1030)
- `placeAtEntry` (2594; co-op wrapper 4583)
- `startWave` (1077)
- `roomDef` (2528)
- `THEMED_ROOMS` (375)
- `SECRETS` (2442)
- `startingPerksEnabled` (376)
- `coopAction` (4196)
- `isX` / `xData` (1875/1877)
- `xBossHint` (2133)
- `isHalo` / `hState` (5786/5788)
- `menuIcon` (8258)
- `escapeHTML` (2702)
- `hudText` (3506)
- `clamp`, `dist`
- `rect`, `pxText`, `textWidth` (266-269)
- `spriteCache.player` (282)
- `COOP_COLORS`, `C`
- `view`
- `$('a11yStatus')`
- `canvas.focus`
- `STARTING_PERKS` (setup)

**Called by:**
- `finishPerkSelection` (1034) → `arcadeBeginEntrance`
- `coopStartMatch` (3967) → `arcadePositionContestants(0)`
- base `update` (3091-3092) → `arcadeEntranceStep`, `arcadeHUD`, `arcadeDismissRules`
- base `render` (3485, 3498) → `arcadeDrawEntrance`, `arcadeHUD`
- `updateHUD` (3511) → `arcadeHUD`
- `enterCircuitRoom` (2620) → `arcadeShowRules`
- co-op host action (3872) → `arcadeDismissRules`
- pad wrapper (8823) → `arcadeDismissRules`, `pauseGame`
- init (8847) → `arcadeSetupPresentation` (first of the setup calls)
- `arcadeInputBlocked` callers: listed in §3.4

**Other readers of the flags:**
- `enterCircuitRoom` (2602) resets both.
- `coopMotionKey` (3584).
- `devDiagnosticsVisible` (6843) and the Dev stats overlay (6877) hide during the walk-on and card.
- The Dev tour (6658) waits.

**Globals written:**
- `state.entrance`, `state.roomBriefing`, `state.arcadeInputLock`, `state.phase/phaseT/banner/caption/captionT`
- player `x/y/aim/moving/walk/rollT`
- `state.experiment.ready/stage`, `state.halo.ready`
- `touchHintUntil`
- `#a11yStatus`
- `body.arcade-entrance`

**Runtime wrappers that change behaviour:**
- `announce` wrapper (7130-7133) caps every banner to 2.2 s and drops its sub-line. This affects the perk banner (erased anyway) and the Money Pit banner after the walk-on.
- `update` chain (§3.1): the co-op guest never runs holds; the Gauntlet class choice runs first.
- `gStart` wrapper (7643-7644) puts the class choice before the card.
- `render` wrappers: Dev (6993-6994) draws its debug overlay after the stage; the co-op guest wrapper (8947-8953) swaps the local player's predicted or smoothed position in while drawing, including on stage.
- `placeAtEntry` co-op wrapper (4583-4586): group offsets and revives.
- `updateHUD` wrappers (co-op 4615, arcade 7176-7200, refine 7672, room editor 9352) all end up calling the base `updateHUD` (3509), which calls `arcadeHUD` at 3511.
- `pollPadMenu` wrapper (8817-8824): the card's gamepad handling.
- `setOverlay` wrappers do not touch the card. The card is not an overlay and is shown only by `arcadeHUD`.

## 12. Bugs, oddities and improvements

### Provable bugs and oddities

1. **Wrong gamepad label in Ringfall.** The card turns "T: grenade" into "T / Y: grenade", and the prompt says "T / Y: GRENADE". On a gamepad, Halo's Y is **swap**; the grenade is on LB and reload on X (`hPollPad`, 6235). The card's "X: swap. R: reload." also reads as gamepad X, which actually reloads.
2. **Only `T:` is rewritten.** Tilt's "Aim, then T again to launch." keeps a bare "T" on touch and gamepad. Halo's "X: swap. R: reload." is shown to touch players, who swap by tapping the weapon label. On touch, "ROOM ACTION" also doesn't match the button's actual label (BOMB, TETHER, EMP, MAGNET, POTION, FRAG…).
3. **Double full stops in the screen-reader text** (1547): the steps are joined with a plain space (`steps.join(' ')`), but the code then appends `'. Combat is paused.'` after the last step, which already ends with ".". Every card therefore reads "…Leave an escape route.. Combat is paused." The title is followed by `'. '`, so titles ending in "." give "THRUST. COAST. BRAKE.. " and "CATCH. AIM. LAUNCH.. ". The a11y text also keeps the raw "T:".
4. **Card footer is incomplete.** "ENTER / A TO START" leaves out T, Space and gamepad Y, which also work. The a11y text mentions only Enter.
5. **Always-on perk line.** `STARTING PERKS OFF · EARNED STATS STAY` is shown on every card. Its condition `startingPerksEnabled(id)` is exactly the negation of the gate in `arcadeShowRules`, so the empty branch can never happen.
6. **Secret rooms get the generic arrow icon.** `menuIcon` has no secret-room ids.
7. **Portrait overlap.** `CONTESTANT STAGE` in portrait covers y 162-175 (glyphs) and 164-177 (shadow), x 146-337. The P2 and P3 name plates (ink box y `spawnY-94`…`spawnY-68`, x 160-208 and 268-316) are drawn after it. The glyphs are partly covered for layout h ≤ 688 (`view.h/view.w` from 1.1 up to about 1.435, spawnY 242-268), which includes 4:3 tablets (h 640, spawnY 250). For h 690-694 (ratio up to about 1.448) only the 2-unit shadow is touched. Brute-forced from the layout formulas.
8. **Invisible walk-on caption.** `.broadcast-bar` is `display:none!important` (`responsive-layout.css:6`), so `state.caption` is never visible. On top of that, the "Go! Go! Go!" voice overwrites the caption and a11y text when it starts.
9. **Perk hint erased.** `finishPerkSelection` announces "PERK x LOCKED" with the perk hint, and `arcadeBeginEntrance` clears that banner and overwrites the caption and a11y text in the same tick. Players never see or hear the hint text.
10. **Dev "Skip room and boss introductions" doesn't skip cards.** It is on by default, but every practice or test start in a themed room still waits for the card.
11. **Inconsistent opening countdowns after dismiss.** Experiment rooms (2.5 s) and Halo (2.2 s) have theirs cleared. Robotron's 1.55 s wave warning is not.
12. **Room start cues fire under a paused card.** Geometry plays its `go` tone and "Good luck" voice at the moment the card says COMBAT PAUSED. Nothing plays when combat actually starts.
13. **Gauntlet pauses twice.** The class choice (up to 10 s) is followed by a 4.5 s card, and the "THE GAUNTLET" banner sits frozen behind the card.
14. **Stale Ringfall prompt.** Ringfall stays in `phase 'combat'` through its relays, hunters, zealot and extract stages, so the prompt keeps saying "CAPTURE THE 3 RELAYS" after the relays are taken. The Gauntlet prompt is also static.
15. **Paint prompt vs. real rule.** "PAINT THIS PRESS · STAY n s" appears within 56 units. Progress only grows within 48 units *and* while the press is inked (2218), and otherwise decays at 0.15/s. The prompt doesn't say either condition.
16. **Hidden side effects of the input lock.** For 0.15 or 0.18 s the player also cannot be hit or collect pickups (`hitPlayer`, `collect`). Solo movement is not locked, but co-op guest motion is.
17. **Walk-on uses real player fields.** It writes stage coordinates (x up to 1016, beyond the 960 arena) into the player's `x`/`y`/`aim` for 4.6 s. Anything reading positions in that window sees stage values.
18. **Timers accumulate float `dt`.** The walk-on (`t >= 4.6`), card (`t >= 4.5`) and locks (.15/.18) are compared against summed floats, and 0.09·60 = 5.4 is not a whole step count, so exact step counts depend on rounding.
19. **Co-op: any one player skips the card for everyone.** This is dormant today, since themed rooms are solo-only.
20. **Walk-on can't be skipped**, and it lasts 4.6 s on every run.
21. **Solo and co-op look the same on stage.** Every contestant is the same cyan sprite, told apart only by a 4x4 dot and a label, and always faces front, even while walking right.
22. **Bulbs ignore reduced motion.** The marquee keeps chasing with effects off.
23. **Uneven pixels.** The stage is scaled by a non-integer factor, so pixel widths vary and shimmer as the bulbs chase.
24. **Hard-coded next room.** `NEXT: THE MONEY PIT` and the caption name the first room directly.
25. **Shared secret-room timer key.** Every themed secret prize room except Coin Return reads the Gold Room's timer key (2638). Tuning the Gold Room changes all of them.

### Improvements for the rebuild (keeping every feature and the show spirit)

- **Sim ownership:**
  - Put `entrance {step}`, `briefing {roomId, stepsLeft}` and `inputLockSteps` in the World as integer step counts: walk-on 276 steps, card 270, locks 9 and 11. (Legacy float behaviour is 277 / 271 / 10 / 11 decrements. The one-step difference is invisible, so using the exact values is fine.) The per-slot stagger comes from `t = step/60`.
  - Dismiss becomes a recorded command. In co-op the host decides; consider a team rule (all ready, or the host) with the timer as the fallback.
- **Keep the stage pose out of player `x`/`y`.** Compute it in presentation from `entrance.step` and the slot, and place players at the west door only when the walk-on ends.
- **Rule-card data in each room's contract.** Steps are text entries with placeholders such as `{action}`, `{swap}` and `{reload}`, resolved per device: keyboard key, the room's own gamepad button, or the touch button's live label. This fixes items 1-4. Build the a11y text from the same entries without doubled stops.
- **Icons:** give secret rooms their parent's icon, or a secret badge.
- **Countdowns and cues:**
  - Make dismiss behaviour uniform: either every room keeps its own opening countdown after the card, or none does.
  - Emit the room's "go" tone and wave voice when combat starts, not when the card appears.
- **Skipping:**
  - Allow skipping the walk-on after the 0.9 s hold, using the same confirm keys as the card.
  - Honour Dev `test.skipIntro` for cards.
- **Gauntlet:** merge the class choice and the rule card into one screen, or show the card first.
- **Prompts:** make them stage-aware (Ringfall per stage; Paint shows "INK IT FIRST"), and share one predicate with the action code so they can't drift apart.
- **Portrait:** fix the overlap by placing `CONTESTANT STAGE` relative to `spawnY`, or by drawing it after the booths.
- **Rendering:** use integer scaling, with letterboxing, for the stage; stop the bulb chase when effects are off.
- **Co-op stage:** draw each contestant in their co-op palette, facing their direction of travel.
- **Route text:** take `NEXT:` and the caption from `route[0]`, and show the walk-on caption on the canvas or in the live region, since the caption bar is hidden.
- **Input lock:** state its protection explicitly, as a named "entry grace" flag, or drop it and rely on invulnerability.

## 13. Verifier additions

Independent check against `legacy/js/game.js`. In-place corrections were made above (§3.2 and §3.3 step counts, §3.3 Gauntlet banner length, §3.4 lock counts, §3.6 progress bar, §4.6 button focus, §5 co-op perk options, §8 start sounds, §12 items 3 and 7, and the rebuild step counts). Additional facts:

### 13.1 Callers and writers the index missed
- `arcadeDismissRules` calls `arcadeHUD()` itself (1555), so the card hides in the same frame it is dismissed.
- `roomEditorRun` (9185) sets `state.arcadeInputLock = 0` after `enterCircuitRoom('money', …)`. Room tests have no walk-on and no card.
- Start functions write `#a11yStatus` before the card replaces it: `announce` (every banner) and `hSetNotice('RINGFALL / CAPTURE THE THREE RELAYS IN ANY ORDER')` in `hStart` (5827). The card overwrites the a11y text but **not** `state.caption`, which keeps the caption of the start announce, for example the room's `challenge` text or "Capture three relays." for Halo. The caption is hidden anyway (see §12 item 8).
- `hStart`/`rStart` wrappers (7308-7309) announce `RINGFALL` / `LAST HUMAN` (2 s, no voice). `xInit` announces the room name with `xControls()` as sub (1915). `startWave` announces with a voice. `arcadeShowRules` nulls every one of these banners.
- `finishPerkSelection` has a `geoPractice` branch that enters Geometry and then announces `WARS OF GEOMETRY` **after** `arcadeShowRules`, which would leave that banner frozen behind the card. It is unreachable today: `beginPerkSelection` is only called from `startGame`, which clears `geoPractice` first. `beginGeometryPractice` (923-925) goes straight to `enterCircuitRoom('geometry',2)` with no perk step and no walk-on.

### 13.2 `announce` details relevant here
- Base `announce` (1033):
  - `state.hostQuiet = state.t + duration + 1`;
  - `banner = {text, sub, time:duration, max:duration}`;
  - `caption`, with `captionT = max(duration+2, 5)`;
  - `#a11yStatus` = caption;
  - `audio.say(voice, true)`: every announced voice is **forced**.
- The v11 wrapper (7131) passes `min(2.2, duration)` and `sub = ''`.
- Voice cues (lines 43-48):
  - `intro` = `clipGo` three times, priority 6;
  - `wave` is either "Good luck!" + "You'll need it" or "Good luck!" alone, priority 3;
  - `prize` is one of four clips, priority 1.

### 13.3 Card input: extra edges
- Keys are matched on `e.code`, so `NumpadEnter` does not dismiss. The card never takes focus when shown (focus stays on the canvas). Only Tab moves focus to the button. The handler uses `stopImmediatePropagation`.
- Keys the card does not swallow keep working: `KeyZ` (camera ALL/NEAR, a capture listener registered later by `viewRouteSetup`, 7462), Q map, Esc/P pause, M sound, F fullscreen, E `leaveVehicle(false)`. `leaveVehicle` is not lock-gated, but no vehicle exists at a themed-room start. Halo's R/X/G/F/E keys reach `hAction` and are refused by `arcadeInputBlocked()`.
- **Touch cannot pause during the card.** The card screen (`z-index:20`, appended last to `#screenWrap`) covers `#touchPause`, `#exitVehicle` and `#touchPulse` (`z-index:5`). During the walk-on, `#touchPause` is not in the `body.arcade-entrance` hide list, so touch pause works there.
- **Co-op guest:** click, key and pad all call `arcadeDismissRules`, which returns `coopAction('briefing-skip')`. The guest does not clear inputs, move focus or refresh the HUD locally. The card stays up until a host snapshot clears `roomBriefing`. `coopAction` only sends while the guest's `mode === 'play'`.
- The pad wrapper (8822-8824):
  - runs even with no pad connected (every button reads false) and still returns early, so the base `pollPadMenu` (`gChoicePad`, `hPollPad`, `xPollPad`, 8928) is skipped for the whole card;
  - writes `menuUI.pad = {direction:null, confirm, back, start}`;
  - checks A/Y even while Start is held (the check is `pressed(9) && !menuUI.pad.start`, else A/Y).
- Halo pad map, confirmed (6235): Y(3)=swap, X(2)=reload, LB(4)=grenade, RB(5)=melee, 12=type, 13=take. Keyboard (6291): R reload, X swap, T grenade, G type, F melee, E take.

### 13.4 Prompt edges
- In an experiment room at `stage === 'boss'`, `xBossHint()` returns `''` when `xBoss()` finds no living boss. The prompt is then empty; it does not fall back to the room's normal prompt.
- `xBossHint` picks `PHASE CHANGE / GET READY` whenever `e.xPause>0 || e.spawn>0`. Otherwise it picks by boss type: xForeman, xPorter (checks `xWeak>0`), xDirector, xCollector (any living satellite), xEngine (checks `xOpen>0`).
- The prompt reads only the local `p` (tether range, `p.xCargo`, paint-press distance), even in co-op.
- Lounges run in `phase 'secretExit'` and secretBonus rooms in `'secretBonus'`, so secret rooms never show a prompt.

### 13.5 Tuning key not listed above
| Key | Default | Effect here | Dev schema |
|---|---|---|---|
| `gnt.skipClassChoice` | false | In Dev tests only (`dev.active`), skips the Gauntlet class choice, so the card appears at once | 6557, group `gntSources`, applies 'Next room' |

### 13.6 CSS details missing from §4.6
- `.arcade-rule-screen[hidden], .arcade-prompt[hidden] {display:none}`. This is required because the screen sets `display:grid`, which would otherwise override `hidden`.
- Card: `position:relative; text-align:center`.
- `h2`: `letter-spacing:.3px`. All Showtime fonts fall back to `Impact, sans-serif`.
- Icon `svg`:
  - 100% × 100%, `fill:none`, `stroke:currentColor`, `stroke-width:3`, round caps and joins;
  - markup `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">`;
  - Robotron's eye path overrides `stroke-width="4"`.
- `.arcade-rule-steps {text-align:left}`; `.arcade-rule-step {align-items:center}`.
- Progress track `overflow:hidden`; the fill `i` is `display:block; height:100%`.
- Prompt: `left:50%; transform:translateX(-50%); width:max-content; text-align:center`.
- `@media (max-height:500px)`: step `display:block; text-align:center`; number `display:block`.

### 13.7 Data notes
- `roomBriefing.steps` is the same array object as `ARCADE_RULES[id].steps` (or the fallback literal), not a copy. It is read-only in practice.
- Card room names come straight from `ROOMS`/`SECRETS`. `roomDef` only overrides names for ordinary rooms with blueprints (`ROOM_BLUEPRINTS` comes from `ORDINARY_SPAWN_MIXES`), so no themed or secret card is affected.
- Menu practice routes (`menuStartPractice`, 8323, requires `devSessionAllowed()`, i.e. solo):
  - halo → `hPractice`, gauntlet → `gPractice`, tilt → `tPractice`, robotron → `rPractice`: each sets Dev values, then calls `devStart`;
  - experiment ids → `devStart`;
  - geometry → `beginGeometryPractice` (no `devStart`).
- The Dev tour moves between rooms with `devEnterRoom` (6655), which deletes that room's record first. Every themed room and secret on the tour therefore shows its card.

### 13.8 Spot-checks performed (all matched unless noted)
- `CONTESTANT_STAGE` values (1517).
- The per-slot timing table: aisle times 1.413/1.503/1.593/1.683 s and exits 4.28/3.65/3.02/2.39 s.
- Bulbs per row: 22 (landscape), 16 (portrait).
- Two footstep arrows per lane and 11 aisle arrows (landscape); 5 door studs.
- All 10 `ARCADE_RULES` entries and both fallback cards, verbatim.
- Both a11y strings and the caption (1521-1522, 1547).
- The lock values .15/.18 and the card duration 4.5.
- Countdowns: `xInit` ready 2.5 (1885), `hInit` 2.2 (5819), Robotron 1.2+.35 (5478).
- `THEMED_ROOMS` (375) and `startingPerksEnabled` (376).
- The nine themed-secret parents, names and kinds (2443-2451, 5785).
- `menuIcon` falls back to `arrow` (8265, 8272).
- Frame caps .085/.3 and `sim.speed` (8954).
- Dev schema lines 6327, 6336 and 6445.
- The `placeAtEntry` west point (109,280) and the co-op ±32 offset on y for odd sides (4586).
- The Money Pit supply pickup position and its 45 s life (1083).
- Every `arcadeInputBlocked` call site in §3.4.
- The update wrapper order (7648 → 7137 → 6986 → 4547 → 3089).
- The CSS numbers in §4.6.
- The stage rectangles in §9, line by line.
- The pixel font covers every stage label.

Errors found and fixed:
- the a11y join description;
- the Gauntlet banner cap;
- float step counts (277/271, lock 10);
- the portrait-overlap range and x;
- `:focus` → `:focus-visible`;
- bar "width" → transform.
