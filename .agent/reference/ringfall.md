# Ringfall / Halo (`ringfall`)

Source: `legacy/js/game.js` lines 5766-6295 (the room), plus the dev schema that lives inside that range (6248-6260) and the call sites listed in section 11. All line numbers refer to that file. Time is in seconds of simulation time; one step is `STEP = 1/60` s (line 15). World units: the arena is `W×H = 960×560` (line 14), the walkable box is `BOUNDS = {l:12, r:948, t:22, b:538}` (line 15). `AX(x)=x`, `AY(y)=y` (7007-7008): every `AX/AY` coordinate below is a plain world coordinate. `rnd(a,b)=a+Math.random()*(b-a)`, `dist`, `norm` (unit vector, `{0,0}` for zero) and `clamp` are at line 22.

## 1. Purpose

A top-down squad-combat room inspired by Halo, and the only themed room with its own armor, two-gun loadout, reloads and grenades. The player captures three relays, rallies three Marines, beats the bonded Hunter pair and the cloaked Zealot boss "Silent Judgment", then holds a landing pad for 12 s to extract.
It is tier 3, reached from Star Drift. It exits north to Last Stand and east to Last Human (Robotron), and hides the secret lounge "The Reclaimer Cache".

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| Header comment | 5766-5767 | |
| `H_SPECS` enemy stats `[hp, speed, radius, score]` | 5768 | |
| `H_NAMES` (dev labels), `H_COLORS` (body colours) | 5769-5770 | |
| `H_GUNS`, the 10 weapons | 5771-5782 | one line per gun, 5772-5781 |
| `hLocal` (local, non-sim cache: particles, rings, path cache, pad edges) | 5783 | |
| `ROOMS.halo` catalogue entry | 5784 | challenge text, ports, secret, map pos |
| `SECRETS.reclaimer` secret room | 5785 | lounge |
| Small helpers: `isHalo`, `isHEnemy`, `hState`, `hLiving`, `hSetNotice`, `hStat` | 5786-5791 | |
| Gun helpers: `hGunLevel`, `hMagazine`, `hFireInterval`, `hInfiniteAmmo`, `hChargeTime`, `hNewGun`, `hSyncFire` | 5792-5798 | |
| `hPlayerInit` (loadout, armor), `hLeave` | 5799-5804 | |
| `hCover()`: the six cover blocks | 5805 | |
| `H_MARINE_HEALTH`, `hHitMarine` | 5806-5816 | |
| `hInit(returning)`: room state, relays, marines, racks | 5817-5823 | positions all on 5819 |
| `hStart()`: starting squads or dev start stage | 5824-5828 | |
| Geometry: `hInside`, `H_SHIELD_TYPES`, `hRecentThreat`, `hLivingCached`, `hRectRay`, `hBlock`, `hSafe`, `hMove` | 5829-5836 | |
| `hRoute` (cover-corner path finder) | 5837-5844 | |
| `hInitEnemy`, `hSpawn`, `hSquad`, `hDrop` | 5845-5848 | squad make-up on 5847 |
| Stage changes: `hHunterPair`, `hHunters`, `hBoss`, `hExtract`, `hFinish` | 5849-5853 | |
| `hDamage` (the whole damage model, boss phases) | 5854-5878 | |
| `hDeath` (panic, enrage, boss death, loot) | 5879-5885 | |
| `hAbsorbHit` (player armor, death) | 5886-5895 | |
| `hEmit` (enemy shots), `hAttackStart`, `hTurn`, `hRetreat` | 5896-5899 | |
| `hEnemyUpdate` (all enemy AI) | 5900-5953 | burst 5908, dash 5909-5913, timed attacks 5914-5923, recover 5924, per-type branches 5925-5942, grenades 5943, dodge 5944-5948, evade 5949, movement 5950, turn 5951, contact 5952 |
| `hGun`, `hWeaponValue` (tuning + level upgrades) | 5954-5961 | |
| `hShot` (player projectile) | 5962-5967 | |
| `hSound` (synth recipes per gun) | 5968-5979 | |
| `hFire`, `hFireSingle` (per-gun fire rules) | 5980-5999 | |
| `hReload` | 6000-6005 | |
| `hPlayerTick` (shield regen, reload timers, bursts, plasma release, auto pickup) | 6006-6021 | |
| `hNearestRack`, `hAction` (swap, reload, type, take, melee, grenade) | 6022-6056 | |
| `hStrike` (melee and energy sword) | 6057-6062 | |
| `hThrowEnemyGrenade`, `hBlast` | 6063-6069 | |
| `hGrenadeStep` | 6070-6075 | |
| `hTrack` (homing), `hTravel` (bullet vs cover), `hSegmentHit` | 6076-6083 | |
| `hUpdateShots` (player, marine and enemy projectiles) | 6084-6121 | |
| `hCollect` (medkit) | 6122-6124 | |
| `hStep` (room tick: drops, marines, relays, stages, extraction, supplies) | 6125-6151 | drops 6127-6128, marines 6129-6135, relays 6136-6145, healing field 6146, stages 6147-6149, supplies 6150 |
| `hRing`, `hBurst`, `hFX` (local effects) | 6152-6154 | |
| Draw helpers `hText`, `hPoly`, `hCircle` | 6155-6157 | |
| `hIsCloaked` | 6158 | |
| `hDrawGun` (10 gun sprites) | 6159-6165 | sword 6160, needler 6161, plasma 6162, rocket 6163, rifles 6164 |
| `hDrawActor` (player, marine, 7 enemy types) | 6166-6189 | Grunt 6172, armored body 6175-6178, Hunter 6179, Jackal 6180, shield/nails/bars 6185-6187, player rings 6188 |
| `hSurround` (space backdrop and the ring) | 6190-6194 | |
| `hDrawWorld` (all world layers) | 6195-6233 | layer list in section 9 |
| `hThrowSwap` (perk B, dead code) | 6234 | |
| `hPollPad` (gamepad buttons) | 6235 | |
| `hPractice`, `hGuide` | 6236-6237 | |
| `hDev` (dev actions) | 6238-6247 | |
| `hDevSchema` (Dev Mode tab "Halo / Ringfall") | 6248-6260 | |
| `hSetup` (CSS, guide overlay, menu buttons, dev tools, keyboard) | 6261-6294 | CSS 6262-6282, DOM 6283-6290, keys 6291-6293 |

Outside the range but part of this area:

| What | Lines |
|---|---|
| `ARCADE_RULES.halo` rule card | 1513 |
| `arcadeContextPrompt` halo line | 1568 |
| `SECRET_RULES.halo` secret challenge | 2416 |
| `spawnPickup` weapon-to-rack mapping | 1219 |
| `damageEnemy` / kill hooks into `hDamage` / `hDeath` | 1251, 1271 |
| `hitPlayer` hit counting and `hAbsorbHit` hook | 1324-1331 |
| `enterCircuitRoom` leave / return / start hooks | 2603, 2608, 2612 |
| `updateCircuit` → `hStep` | 2688 |
| `updatePlayer` respawn `hSafe`, `hPlayerTick`; `stepPlayerMovement` → `hMove` | 2860, 2862, 2882 |
| `updateEnemies` → `hEnemyUpdate`; `updateBullets` → `hUpdateShots`; `updateEffects` → `hFX` | 2910, 2961, 3076 |
| `drawSurround` → `hSurround`; `render` → `hDrawWorld` | 3472, 3488 |
| `hHUD`, `arcadeAction`, `updateHUD` wrapper (weapon label, grenade button) | 7161, 7165-7174, 7176-7200 |
| Objective line, boss bar and hint, health bars, off-screen markers, gift layout | 7202-7212, 7220-7238, 7244-7261, 7278-7302, 7303-7306 |
| `hStart` wrapper (banner) | 7308 |
| Touch gestures on the room action and weapon label | 7372-7374 |
| `MENU_THEMES` halo guide entry | 8237-8240 |
| `menuStartPractice`, `menuThemeGuide` loadout toggle, `menuBuildThemes` loadout picker | 8326, 8346, 8522-8529 |
| Touch aim assist exclusion | 8887 |
| Gamepad: LB/RB not a wipe in Ringfall, `hPollPad` call | 8911, 8928, 8937 |
| Dev: `devEnemyTune` boss HP, `devLoadout`, action routing, readouts | 6594, 6614, 6691, 6704-6710, 6726, 6812, 6830, 6836, 6866 |
| Co-op: action relay, enemy fields, inventory validation, sound and burst events | 3872, 3979-3995, 4085, 4135, 4138 |

## 3. Mechanics

### 3.1 Step order (what runs when)

Per fixed step, from `update` (3089-3130): `updatePlayer` (timers, then `hPlayerTick`, then movement through `hMove`, then `firePlayer` → `hFire`) → `updateEnemies` (decays `e.hit`, `e.spawn`; then `hEnemyUpdate`) → `updateBoss` → `updateBullets` (`hUpdateShots`) → `updateItems` (pickups, `hCollect`) → `updateEffects` (`hFX`) → `updateExpansion` → `updateCircuit` (room timer `rec.time`, then `hStep`, then `checkSecret`, doors). The whole step is skipped while the rule card is up (`state.roomBriefing`), during the entrance sequence (`state.entrance.active`) or during `state.freeze`.

**Fixed-step cadence (important for feel):** `p.fireT` is decayed with `max(0, fireT − dt)` at the start of `updatePlayer` and a shot happens only on a step where it is ≤ 0, with no carry-over. So every fire interval rounds **up** to whole 1/60 s steps (with float error): assault .092 → 6 steps (.100 s), plasma rifle/needler .11 → 7 (.117), magnum .34 → 21 (.350), battle cycle .42 → 26 (.433), shotgun .82 → 50 (.833), sword .68 → 41 (.683), sniper .95 → 57, rocket .9 → 54; plasma-pistol charge tick .05 → **4** steps (.0667, float error), tap cooldown .15 → 10, overcharge cooldown .55 → 34; battle burst spacing .065 → 4 steps (shots on steps 0, 4, 8). A rebuild that carries the remainder over would make every gun faster; keep the rounding to match legacy numbers.

`hStep(dt)` (6125) order:
1. Return if no room state or phase `transition`.
2. `h.time += dt`; `noticeT`, `ready` decay to 0; corpses `t -= dt` and drop at 0; dropped racks `t -= dt` and drop at 0.
3. Return unless `state.phase === 'combat'`.
4. `hGrenadeStep(dt)`.
5. Return if no living player or `h.ready > 0`.
6. Drops (unless `sim.freezeAI`): `t -= dt × spawn.rate`; when `t ≤ 0` and `alive enemies + 5 ≤ enemyCap (32)`, spawn the squad (unless `spawn.stop` or `h.spawnStopped`), `h.waves++`, burst `#a7b8fe` ×1, mark done. A drop blocked by the cap keeps waiting (t goes negative).
7. Marines (3.11).
8. Relays, only in stage `relays` (3.12).
9. Shield relay healing field (3.12).
10. Stage checks (3.2).
11. Supplies (3.14).

### 3.2 Room lifecycle and stages

Stages (`h.stage`): `relays` → `hunters` → `zealot` → `extract` → `clear`.

**Enter, first visit** (`enterCircuitRoom` 2600-2622): leaving any other room first; then `themePerkTransition` (starting perks are off in themed rooms, the normal inventory is saved to `themeOriginal` and reset to blaster); then `hStart()` (via the wrapper at 7308); then `arcadeShowRules('halo')` shows the rule card for 4.5 s. Dismissing the card (or its 4.5 s timeout) sets `h.ready = 0` (1554).

**`hInit(returning)`** (5817):
- `state.halo` = `{stage: returning?'clear':'relays', time:0, ready: returning?0:2.2, notice:'BREAK THEIR SHIELDS. BREAK THEIR FORMATION.', noticeT:5, cover:hCover(), relays[3], marines[3], racks[6], grenades:[], drops:[], corpses:[], extraction:0, waves:0, group:0, supplyT:14, spawnStopped:false, bossPhase:0, bossDead:returning, stats:{kills:0, shieldBreaks:0, flanks:0, supercombines:0, marines:0, grenades:0, ...saved stats if returning}}`.
- Clears `hLocal.fx`, `hLocal.rings`, path cache.
- Each player: leaves any vehicle, `hPlayerInit(q, !returning)`, moved out of cover with `hSafe`.
- Returning: marines copied from `roomRecord().hSummary.marines`; notice `MISSION COMPLETE / CHOOSE A DOOR` (99 s). Relays captured, rocket rack unlocked.

**`hStart()`** (5824): `hInit()`; `state.phase='combat'`, `phaseT=0`, `spawned=0`, `encounter=null`, `giftChosen=false`, `banner=null`. Start stage `dv('halo.startStage','relays')`:
- `relays`: spawn squads `patrol` at (155,140), `shield` at (480,120), `sniper` at (805,140); notice `RINGFALL / CAPTURE THE THREE RELAYS IN ANY ORDER` (5 s).
- otherwise: all relays captured, rocket rack unlocked, then `hHunters()`, `hBoss()` or `hExtract()`.
- Always `audio.play('power')`. The wrapper then calls `announce('RINGFALL','Capture three relays.','',2)`, but the rule card nulls the banner straight away (only the caption survives).

**Transitions** (checked every step in `hStep`: 6144 inside the relay block, 6147-6149 after the healing field):
- `relays` → `hunters`: all three relays captured AND every enemy dead AND no pending drops → `hHunters()`.
- `hunters` → `zealot`: every enemy dead and no drops → `hBoss()`.
- `zealot` → `extract`: `h.bossDead` and every enemy dead and no drops → `hExtract()`.
- `extract` → `clear`: `h.extraction ≥ evacSeconds (12)` → `hFinish()`.

**`hHunters()`**: stage `hunters`, `ready=2`, drops cleared, all enemy bullets cleared, `hHunterPair()`, notice `BONDED HUNTERS / BAIT THE CHARGE. HIT THE ORANGE BACK.` (6 s).

**`hBoss()`**: stage `zealot`, `ready=2`, drops and enemy bullets cleared, spawn `hZealot` at (480,126) with warmup 2, `bossPhase=1`, notice `SILENT JUDGMENT / PLASMA BREAKS HIS SHIELD. MOVE OFF THE DASH LINE.` (6 s), `audio.play('warning')`.

**`hExtract()`**: stage `extract`, `ready=1.4`, `extraction=0`, drops cleared, `bossDead=true`, enemy bullets cleared; new drops `sword` at (170,140) and `sniper` at (790,140); notice `PELICAN INBOUND / HOLD THE CENTRAL LANDING PAD` (6 s); every living player's shield set to full (not HP); `checkSecret()` (a no-op here, see 12).

**`hFinish()`** (no-op if already `clear`): stage `clear`, `ready=0`, drops and grenades cleared, `enemies=[]` (no kill credit), `enemyBullets=[]`, `hazards=[]`, `bossDead=true`. Writes `roomRecord().hMarines = stats.marines`, `hBoss = true`, `hSummary = {stats:{...}, time:h.time, marines: copies}`. Then `checkSecret()` (no-op), `clearWave()` (phase `intermission`, +7,500 clear bonus = tier 3 × 2,500, `finishRoom` marks the room cleared and runs the real secret check, 4 prize pickups, sponsor gifts). Gifts are pushed out of cover (`hSafe`, r 23), `state.banner = null` (erases the ROOM CLEAR banner), notice `EXTRACTION COMPLETE / TAKE ONE GIFT, THEN CHOOSE A DOOR` (99 s), burst `#b1ebaa` ×3 at (480,280).

**Ready pauses** (`h.ready > 0`): enemies don't act (`hEnemyUpdate` returns), damage to enemies is ignored (`hDamage` returns), the player can't fire (`hFireSingle` returns), melee and grenades are refused, marines are not updated and can't be hurt, and player hits are absorbed with no damage and not counted for the secret. Movement, swap, reload, weapon take and the room timer continue.

**Leave** (`hLeave`, called when the next room isn't `halo`, 2603): for each player, restore `hOriginal` (the saved normal inventory) and delete it; `hGuns = null`; clear the path cache. `state.halo` stays but `isHalo()` is false.

**Return to a cleared Ringfall** (2608): `hInit(true)`, phase `exit`, fresh loadout (guns were nulled on leave, so `hPlayerInit` rebuilds them), full HP and shield. `hStep` does nothing outside `combat`, so marines stand where they were at extraction. Weapons can be taken (E), not fired.

### 3.3 Geometry, cover and movement

- **Cover** (`hCover`, 5805), centre and size `{x,y,w,h}`: (270,207) 82×28; (690,207) 82×28; (270,350) 66×26; (690,350) 66×26; (438,270) 30×72; (522,270) 30×72. Cover blocks movement, bullets, line of sight, blasts and weapon-rack takes (`hNearestRack` needs line of sight). It does **not** block shared pickups (cash, medkits, prizes): `updateItems` has no Ringfall visibility check (unlike Gauntlet and the experiments), so the pickup magnet pulls them straight through cover.
- `hInside(x,y,box,r)`: `|x-bx| < w/2+r && |y-by| < h/2+r`.
- `hRectRay(x,y,dx,dy,box,expand)`: slab test against the box grown by `expand`; returns the entry parameter `t` (0 if starting inside) or null.
- `hBlock(a,b,r)`: true if any cover box grown by `r` is hit with `t < .999` on the segment a→b.
- `hSafe(x,y,r=12)`: clamp to `BOUNDS` inset by r; then up to 5 passes: for each box overlapping (r+1), move to the nearest of the four side positions (box edge + r + 2).
- `hMove(q,dx,dy,clamped=true)`: splits the move into `ceil(len/7)` sub-steps; each sub-step moves x then y separately, skipping an axis whose new position overlaps any box grown by `q.r` (slides along cover). Then clamps to `BOUNDS` inset by `q.r`, except the player (`clamped=false`, then `clampPlayerToRoom` clamps the centre to `BOUNDS` with no radius).
- **Path finding** `hRoute(e,target)` (5837):
  1. If `hBlock(e,target,e.r+3)` is false, go straight to the target.
  2. Cached path for `e.id` is reused while `until > h.time` and the target moved < 35: drop waypoints within 12; return the first.
  3. Nodes: start, `hSafe(target, e.r+4)`, and for each box its four corners pushed out by `(w/2+e.r+5, h/2+e.r+5)`, kept if inside x∈(75,885), y∈(85,475) and not inside any box grown by e.r+1.
  4. Dijkstra from node 0 to node 1; an edge exists when `!hBlock(u,v,e.r+2)`; cost is distance.
  5. Cache `{target, path, until: h.time + .65}`; return `path[0]` or the target if no path.
  Marines use ids `-100 - m.id` in the same cache.
- `hRetreat(e,q)` (5899): for each box, candidate = `hSafe(box + dir(q→box) × (w/2+e.r+21, h/2+e.r+21))` (the far side from the threat); cost = distance from e + 300 if the threat can still see it; pick the lowest. Fallback `hSafe(e + (e-q)×.5)`.
- `hTurn(e,angle,rate,dt)`: turn `e.aim` toward angle by at most `rate×dt`.

### 3.4 Player armor, damage intake and death

Per player (from `hPlayerInit`): `hHP = halo.health (100)`, `hShield = halo.shield (75)`, grenades `[frags 2, plasma 2]`.

**Shield regen** (`hPlayerTick`): if `hHitT ≤ 0` and alive, `hShield += shieldRate (24) × (1.35 if SHIELD relay captured) × dt`, up to 75. `hHitT` is set to `shieldDelay (4)` on each hit.

**`hAbsorbHit(amount=25)`** (5886), called first thing by `hitPlayer` (1331):
1. Not in Ringfall, or `p.hDying` → return false (normal `hitPlayer`).
2. If no guns → `hPlayerInit(p)`.
3. Return true (absorbed, no damage) if god mode, `state.mode ≠ 'play'`, `p.invuln > 0`, timed protection (invulnerability pickup), dead, phase ≠ `combat`, or `h.ready > 0`.
4. Return false if in a vehicle or wearing the sponsor shield `p.shield > 0` (normal `hitPlayer` breaks that shield: invuln 1.2, 3 damage to enemies within 65 as a blast).
5. `amount × halo.incomingDamage (1)`; `hHitT = 4`; `p.invuln = .3`; `hFlash = .22`.
6. Shield soaks first: `soak = min(hShield, amount)`. If soak > 0: ring `#8bdcff` r30 .22 s, burst `#a0e6ff` .35. If the shield reaches 0: notice `SHIELD DOWN / BREAK LINE OF SIGHT TO RECHARGE` (3 s), `audio.play('shield')`, burst `#a8e5ff` ×1.
7. `hHP -= remainder` (min 0); `audio.play('hit')`; shake ≥ 2.5 when fx is on.
8. If `hHP ≤ 0`: `invuln = 0`, `hDying = true`, `hitPlayer(amount)` (normal death: a life lost, `deadT .85`, respawn invuln `player.respawnInvuln 3.8`, a 20-damage blast to enemies within 90, enemy shots within 155 removed), `hDying = false`; then HP and shield refilled, `hHitT = 0`, every gun reset (level 1, full magazine, reload/heat/lock/burst/charge/fireT = 0), each grenade count raised to at least 1.
9. Return true.

The `.3` s invulnerability after each hit caps any damage source at about 3.3 hits per second. `hitPlayer` counts `roomRecord().damageHits` before calling `hAbsorbHit`, so a hit fully absorbed by the energy shield still counts for the secret; hits during `ready` or a non-combat phase do not (1327-1330).

**Respawn**: `updatePlayer` (2860) picks, from (480,380), (220,290), (740,290), (480,170), (480,435), the spot farthest from any enemy (capped at 400), then `hSafe`.

**Healing**: SHIELD relay field (+12 HP/s within 65 of that relay while `hHitT ≤ 0`); rallying a Marine (+25 HP to the rallying player); medkit (+40 HP); death refill.

### 3.5 Weapons

Every player carries two guns, `hGuns[0..1]` (defaults `halo.primary='assault'`, `halo.secondary='plasmaPistol'`), and fires the one at `hSlot`. A gun is `{id, level:1, fireT, ammo, reload, heat, lock, charge, burst, burstT}`, created full by `hNewGun`.

- `hMagazine(gun,q,seconds=bonusValue('ammo',q))` = `max(1, round(mag × (perk E ? .5 : 1) × (1 + seconds/7)))`. The Ammo gift bonus (in weapon-seconds) grows magazines; granting it mid-room adds the capacity difference to current ammo (466).
- `hFireInterval(s,q)` = `s / (1 + bonusValue('rate',q)) / player.fireRate`.
- `hWeaponValue(g,key)` = `dv('halo.weapon.<id>.<key>', H_GUNS[id][key])`, then level upgrades (perk F only, dead in practice, see 12): damage ×(1+.25(L-1)) for magnum/sniper/rocket/sword; assault rate ÷(1+.15(L-1)) and spread ÷(1+.5(L-1)).
- Shot damage = weapon damage × `(1 + bonusValue('damage'))` × `player.damage`.

**`hShot(q,gun,a,kind,damage)`** (5962): bullet at `q + 15·dir(a)`, `px,py = q` centre, speed `weapon speed × halo.shotSpeed`, lifetime `H_GUNS.life` (not tunable), radius rocket 5 / overcharge 7 / needle 3 / else 2, `type:'hShot'`, `hKind` = kind, `hWeapon` = gun id, `owner = q.pid ?? 0`, `hitIds` set. Overcharge override: damage `4 × (1+.25(L-1)) × damage bonus`, speed 350, life 2. Adds `state.shots++`, `recordBump('shots')`, `q.hFlash = .055`, caps `bullets` at 600 (oldest dropped).

**`hFireSingle(a)`** (5984), called when fire is held and `p.fireT ≤ 0`:
1. Refuse if no room state, `ready > 0`, stage `clear`, phase ≠ combat, or dead.
2. Refuse if `gun.burst > 0`, `reload > 0`, `lock > 0` or `hSwapCD > 0`.
3. If `ammo ≤ 0` and not infinite: start `hReload` and stop.
4. `p.aim = a`.
5. **Plasma pistol**: `charge += .05`, `p.fireT = interval(.05)`; if `charge < chargeTime` stop. `chargeTime = halo.overchargeTime (.8) / (1 + .25(L-1))`. At full charge: overcharge shot, `charge = 0`, `ammo -= 14` (min 0), `heat += .34`, `p.fireT = interval(.55)`, sound `overcharge`.
6. `p.fireT = interval(rate)`.
7. **Battle rifle**: `burst = 2 + level` (3), `burstT = 0`, stop (the shots come from `hPlayerTick`).
8. **Energy sword**: `hStrike(true)`, `ammo -= 7` (min 0), stop.
9. Pellets: shotgun `6 + 2×level` (8), needler `level` (1), else 1. Shotgun spread is a fixed fan `(i-(n-1)/2) × .065` rad; others `rnd(-spread, +spread)`.
10. `ammo -= 1` per trigger pull (shotgun too).
11. **Plasma rifle** heat: `heat = min(1.2, heat + .092/(1+.5(L-1)))`; at `heat ≥ 1`: `lock = halo.overheatTime (2)`, notice `PLASMA RIFLE OVERHEATED / SWAP WEAPONS OR LET IT COOL` (2 s).
12. `hSound(gun.id)`.

**`hPlayerTick(dt,v)`** (6006), before movement and firing:
1. Decay `hHitT, hGrenadeCD, hMeleeCD, hSwapCD, hSwing, hFlash, hThrowCD`.
2. Shield regen (3.4).
3. For every gun (active or not): `fireT`, `reload`, `lock` decay; `heat -= .23/s`. When a reload finishes: `ammo = magazine`, `heat = 0`, `audio.play('power')`. Reloads therefore finish in the background after a swap.
4. For the active gun: battle burst (`burstT -= dt`; at ≤ 0 fire one shot at `p.aim ± .009` if ammo or infinite, `ammo -= 1`, sound `battle`; `burst--`; `burstT = interval(.065)`). Plasma pistol release: if fire was held last step and not now, and `charge > 0`: if ammo, no reload, no lock, `ready ≤ 0` and combat → a normal plasma shot (`ammo -= 1`, `gun.fireT = p.fireT = interval(.15)`, sound `plasmaPistol`); then `charge = 0`. Auto-reload: `ammo ≤ 0`, not reloading, not infinite → `hReload`.
5. `hFireHeld = v.firing`.
6. Auto pickup (3.6).

So the plasma pistol fires a normal shot on release of a short press, and an overcharge automatically once `charge ≥ chargeTime`. It does not wait for release. Charge grows by .05 per trigger call, not per second: calls come every `hFireInterval(.05)`, which is 4 steps at 60 Hz (see 3.1), so the default .8 charge needs 16 calls and the overcharge actually fires **1.0 s** after the press (verified by simulation), not .8 s. Fire-rate bonuses shorten this, because calls come faster while the per-call increment stays .05.

**`hReload(q,gun)`** (6000): refused if reloading, `hSwapCD > 0`, infinite ammo with no heat, or full magazine with no heat. Clears `charge` and `burst`; `reload = weapon reload × halo.reloadScale`; plasma weapons and the sword also set `lock = max(lock, reload)`; sound `reload`. A plasma pistol with heat but a full magazine can be "reloaded" to vent heat.

**Projectile update, player side** (`hUpdateShots` 6084-6106), per bullet:
1. Needles home at `halo.needleTurn (2.6)` rad/s, overcharge bolts at 1.5 (`hTrack`: targets not dead, not spawning, within 400, within 1.15 rad of heading, in line of sight; score `d + |off|×70`).
2. `hTravel`: move by `v·dt`, stopped at the first cover box (grown by `b.r`) or the arena edge; returns "hit wall".
3. Collect hits on the segment `(px,py)→(x,y)` against enemies (not dead, not spawning, not already hit) and, for non-marine bullets, living Marines; sort by distance.
4. For each hit in order: count `state.hits++` for enemies. Rocket: move to the contact point and `hBlast(r = 96 × (1 + .3(L-1)), rocket damage, 'rocket', owner, self damage on)`, die. Marine: `hHitMarine`, die. Enemy: add to `hitIds`, `hDamage(e, damage, kind, owner, {x:px,y:py})`; die unless it is a sniper round that has hit fewer than `2 + level` enemies (the sniper pierces 3).
5. Still alive and hit a wall or timed out: rockets explode; wall hits make a small burst (needle `#e6a9f8`, plasma `#80e4ff`, else `#dccaa0`).

### 3.6 Player actions (`hAction`, 6023)

Refused while input is blocked (rule card, entrance, input lock) or rolling; outside `play`; with no lives; while dead; in phase `transition`. Co-op guests send `halo-<action>` to the host instead (3872). Order of handling:

- `perk` → `usePerkAction()` (always false in Ringfall: perks are off).
- `swap` / `slot-0..2`: next slot = `(hSlot+1) % n` or the given one; refused if out of range, the same slot, or `hSwapCD > 0`. Clears the old gun's `charge` and `burst`; `hSwapCD = .2`; `p.fireT = max(p.fireT, .2)`; sound `power`.
- `reload`: `hReload` on the active gun.
- `type`: toggles `hGrenadeKind` (0 frag, 1 plasma); sound `power`.
- `take`: nearest rack (`hNearestRack`: not locked, `t ≥ 0`, within `halo.pickupRange (48) × (1 + magnet bonus)`, in line of sight). If it holds the same gun as the active one: refill it fully (rack stays). Otherwise: the active slot gets a new full gun and the rack gets the player's old gun id. `hSwapCD = .3`, `p.fireT = .3`, notice `EQUIPPED / <GUN NAME>` (2.3 s), sound `power`. Works in any phase, including `ready`.
- The rest need `ready ≤ 0` and phase `combat`:
- `melee`: refused if `hMeleeCD > 0`; `hStrike(false)`.
- `grenade`: if the selected type is empty and the other isn't, switch type. Refused if `hGrenadeCD > 0` or none left (unless `player.infiniteAbility`). Count −1, `hGrenadeCD = .65`, stat `grenades`, grenade at `p + 20·dir(aim)`, speed 310, fuse `halo.grenadeFuse (1.6)`, radius `halo.grenadeRadius (86)`, kind frag or sticky, sound `rocket`.

**Auto pickup** (`hPlayerTick`, 6016-6020, `ready ≤ 0` and combat): forget `hPickupSpot` once the player is > 62 away from it; if no spot is remembered and the nearest rack is within `23 × (1 + magnet)`, run `take` and remember the rack's position. Walking onto a rack therefore swaps the active gun once.

**`hStrike(sword)`** (6057): `hMeleeCD = .6` (sword) or `halo.meleeCooldown (.8)`; `hSwing = .22`, `hSwingAim = aim`. Reach: sword `halo.swordReach (82) × (1 + .2(L-1))`, melee `halo.meleeReach (54)`. Power: sword weapon damage (26), melee `halo.meleeDamage (12)`, × damage bonus × `player.damage`. Targets: every enemy (not dead, not spawning) within `reach + e.r`, within .7 rad (sword) or .95 rad (melee) of aim, in line of sight (grown 3). The sword first lunges toward the nearest target by `min(32, dist - e.r - p.r - 5)` via `hMove`. Every target takes `hDamage(power, 'sword'|'melee', source p)`. Burst at 35 ahead (`#bbf1ff` sword, `#e4eecf` melee), sound `sword`/`melee`.

### 3.7 Grenades and blasts

`hGrenadeStep(dt)` (6070), for each grenade `{x,y,vx,vy,t,age,kind,hostile,owner,attach,r}`:
1. `age += dt`, `t -= dt`.
2. Attached: follow the host (enemy id, or player `pid+1` for hostile grenades); if the host is gone, detach.
3. Free: move with `hMove` (r 5, clamped); if an axis moved < 40% of intended, that velocity × −.55 (bounce); drag `× exp(−1.25 dt)`. Sticky and `age > .04`: segment test (r 6) against targets (enemies not dead and not spawning; or living players for hostile ones); on contact attach, snap to target, `t = min(t, 1.05)`, stop, notice (2 s): a player's plasma grenade sticking to an enemy gives `PLASMA STUCK / KEEP CLEAR OF THE BLAST`; an enemy grenade sticking to a player gives `STUCK / SHIELD PROTECTION CAN BLOCK THE BLAST`. The segment test radius is target r + 6 (16 for a player, r 10).
4. `t ≤ 0` → `hBlast(x, y, r, damage, kind, owner, selfDamage=true, hostile)` with damage 36 (hostile), `halo.stickyDamage (40)` or `halo.fragDamage (28)`.
Then expired grenades are removed.

Enemy grenade (`hThrowEnemyGrenade`, 6063): always sticky and hostile; start 20 toward the target; velocity `dir × min(300, distance) × .85`; fuse 2; radius 68; `e.hReveal = 1`; notice `INCOMING PLASMA GRENADE / LEAVE THE MARKED AREA` (2 s). With the per-step drag over the 2 s fuse it travels about `.63 × min(300, D)` from its start point (20 out), so it lands at `20 + .63·min(300,D)`: 83 at D 100, 134 at D 180, 187 at D 265, and at most about 209 for any D ≥ 300 (simulated). It sticks to a still player only when D is under about 95. Its 68 blast still catches a still player (r 10) out to about D 265.

**`hBlast(x,y,r,damage,kind,owner,selfDamage,hostile)`** (6064):
1. Colour: supercombine `#f8a1e4`, sticky `#8ccfff`, fuel `#b7f886`, else `#ffd49b`; burst ×2, ring r .45 s; shake ≥ 4 (fx on); sound `boom`.
2. Not hostile: every enemy within `r + e.r` and not behind cover (grown 1) takes `hDamage(damage × (1 − .35 × min(1, d/r)), kind, owner, source = centre)`.
3. Every living Marine within `r + m.r`, not behind cover → `hHitMarine` (1 HP).
4. Players within `r + q.r`, not behind cover: hostile → `hitPlayer(damage)`; player blasts hurt only the owner, and only when `selfDamage`, for a flat `min(40, damage)` (no falloff).

### 3.8 The damage model (`hDamage`, 5854)

`damageEnemy` (1251) routes every hit on a Ringfall enemy here unless `kind === 'hRaw'`. In order:
1. Ignore if no room state, not a Ringfall enemy, dead, spawning, `h.ready > 0`, boss phase change running (`hPhaseT > 0`), or damage not finite or ≤ 0.
2. `source` = given point, else the owning player, else `p`. `front = dot(unit(source − e), dir(e.aim))` (1 = hit from straight ahead). `blast` = kind in `blast, rocket, frag, sticky, supercombine, wipe`, or `noDrop` (the death and shield-break blasts).
3. `shielded = hShield > 0 && (not a Jackal || (front > .15 && hStun ≤ 0)) && !blast`.
4. Always: `hReveal = 2.2`, `hRegenT = halo.enemyRegenDelay (4.2)`.
5. **Overcharge** on an enemy with `hShield > 0` (a Jackal from any side): shield to 0, `hStun = .8`, stat `shieldBreaks`, burst `#99fa78` ×1.5, ring `#b6f6ff` r42, float `SHIELD DOWN`. Stop (no HP damage).
6. **Shielded**: `hShield -= damage × (plasma ? halo.plasmaShield 2.8 : halo.kineticShield .7)` (min 0); `e.hit = .12`; burst near the impact side (`#78e9ff` Jackal, `#a2bbff` else). If this broke it: `hStun = .55`, stat, burst `#b1e4ff` ×1.3, ring `#a3ebff` r40, float `SHIELD BREAK`, sound `shield`; else sound `hit`. Stop: no spill-over to HP.
7. **Hunter**: if `front < −.2` or `hRecover > 0`: `× halo.hunterWeakness (3.4)`, stat `flanks`, orange burst at its back. Else `× (blast ? .6 : halo.hunterArmor .12)`.
   **Jackal** with `front ≤ .15`: `× 1.7`, stat `flanks`.
8. **Precision** (battle, magnum, sniper) on an unshielded Elite, Grunt, Stalker or Sniper: `× halo.precisionBonus (2)`.
9. **Melee** with `front < −.25`: `× 3`, stat `flanks`, float `BACK STRIKE`.
10. **Blast against a shield**: `eaten = min(hShield, damage × 1.4)`; shield −= eaten; `damage = max(damage × .3, damage − eaten/1.4)`; if the shield broke: stat and ring `#9ddfff` r48.
11. **Needle**: `hNailT = halo.needleWindow (2.2)`, `hNails++`; at `halo.needleCount (7)`: reset, stat `supercombines`, float `SUPERCOMBINE`, `hBlast(e, 72, halo.needleBlast 30, 'supercombine', owner, selfDamage false)`; stop (the seventh needle's own damage is not applied). Needles that hit a shield never reach this step.
12. **Zealot clamp**: in phase 1 or 2, `edge = maxHp × (3 − phase)/3`; `damage = min(damage, max(0, hp − edge − (holdBoss && phase 3 ? .01 : 0)))`.
13. `damageEnemy(e, damage, noDrop, 'hRaw', owner)`: floating number (dev only), `hp −= damage`, `hit = .08`, sound `hit`, spark. At `hp ≤ 0`: dead, `creditEnemy` (score `value × chain multiplier`, kill records), 1.5% invulnerability pickup unless `noDrop`, then `hDeath`.
14. **Zealot phase change** if alive, phase < 3 and `hp ≤ edge + .0001`: `hPhase++`, `hPhaseT = 1.7` (frozen and untouchable), `hAction='phase'`, timers and burst cleared, shield refilled, `hReveal = 2.5`, `shootT = 1.8`, all enemy bullets and hostile grenades removed, `h.bossPhase` updated, burst `#e6d68a` ×2, notice `PHASE 2 / COMMS JAMMED. WATCH THE MOTION TRACKER.` or `PHASE 3 / SWORD RUSH. BAIT THE DASH INTO COVER.` (4.5 s). Unless spawns are stopped: a drop, `sniper` squad at (170,130) for phase 2, `sword` squad at (790,130) for phase 3.

Useful derived numbers (defaults, no bonuses, 60 Hz steps with the rounding from 3.1): Elite shield 20 falls to 6 plasma-rifle bolts or 17 assault rounds. The assault rifle does 17 DPS (11.9 into shields). The plasma rifle does 12 DPS (33.6 into shields) until it overheats. Heat cools .23/s while firing, so the first overheat comes on the **15th** bolt at about 1.63 s, not after 11 bolts. After the 2 s lock, heat is still about .54, so later cycles are 7 bolts every 2.7 s, about 4 DPS sustained. The battle rifle does 18 DPS (36 as precision on unshielded targets). The magnum does 17.1 DPS, the needler 8.6, and the shotgun 24 if all 8 pellets hit. The sniper does 36 per shot to unshielded Elites, Grunts, Stalkers and Snipers (one shot every .95 s).

### 3.9 Enemies: spawning, squads and drops

`hInitEnemy(e)` (5845, from `spawnEnemy` 1067): shield max = Elite `halo.eliteShield (20)`, Stalker 12, Jackal `halo.jackalShield (28)`, Zealot `halo.bossShield (38)`, else 0, all × `e.hpScale` (number of co-op players, or `test.healthScale`). Starts full. All timers 0, `hAction='patrol'`, `hPhase=1`, `hDodgeCD=1`, `hGrenadeT = rnd(5,8)`, `shootT = rnd(1.5,3)`. `hEvade` is not initialised (undefined). From `spawnEnemy`: `hp = maxHp = H_SPECS hp × hpScale`, `speed = spec speed + rnd(−6,6)`, `seed = rnd(0, 2π)`, `walk = rnd(0,10)`.

`hSpawn(type,x,y,group,warmup=1.4)` (5846): refused if room state is missing, the type is unknown, or alive enemies ≥ `halo.enemyCap (32)`. Position `hSafe(x,y,e.r)`, `e.spawn = warmup` (spawning enemies are drawn as a "DROP" ring, can't act or be hurt), aim toward `p`. The `group` argument is ignored.

`hSquad(x,y,kind)` (5847): members placed at the centre for i=0, else at angle `i×2.4` with offset `(cos×42, sin×28)`, warmup 1.5. Every member gets `hLeader` = id of the squad's first Elite (0 if none).

| Kind | Members |
|---|---|
| `patrol` | Elite, Grunt, Grunt, Grunt |
| `shield` | Elite, Jackal, Jackal, Grunt, Grunt |
| `sniper` | Elite, Sniper, Jackal, Grunt, Grunt |
| `sword` | Stalker, Jackal, Grunt, Grunt |

`hDrop(x,y,kind)` (5848): skipped if spawns are stopped. Adds `{id, x, y, kind, t: halo.dropWarning (2.4), max}` and plays `warning`. A Phantom dropship is drawn until it lands (3.1 step 6).

Drop schedule: each relay capture (comms → `sword`, armory → `shield`, shield → `sniper`, at the relay's x, y 125); Zealot phase 2 and 3 (above); extraction start (`sword` at 170,140 and `sniper` at 790,140); dev `squad` (patrol at 480,140).

### 3.10 Enemy AI (`hEnemyUpdate`, 5900)

Runs for each live Ringfall enemy, not during `sim.freezeAI`. Order:
1. Return if stage `clear`, spawning, `h.ready > 0`, or no living player. Target `q` = nearest living player (list cached once per render frame, see 12).
2. Decay `hStun, hFear, hReveal, hRegenT, hNailT, hDodgeCD, hRecover, hPhaseT`; `hAge += dt`; needles reset when `hNailT` reaches 0.
3. Return while `hPhaseT > 0`.
4. Shield regen for Elite, Stalker and Zealot when `hRegenT ≤ 0` and `halo.enemyRegen`: `+ halo.enemyShieldRate (6)/s`. Jackal shields never regenerate.
5. Return while stunned.
6. `angle`, `distance` to q; `visible = !hBlock(e,q,2)`; `fireFactor = enemy.frequency × enemy.<type>.frequency × halo.fireRate × (enraged ? 1.45 : 1)`; `shootT` and `hGrenadeT` fall by `dt × fireFactor`.
7. **Burst in progress** (`hBurst > 0`): every .15 s (`hBurstT −= dt`, not scaled by fire factor) fire one shot at `hAim ± .045` (if visible; a blocked shot still uses up a burst count). `hAim` was frozen at the windup start by `hAttackStart`, so volleys don't track a moving player (only the snipe windup re-aims). Grunt with `seed > 3` (about 52% of Grunts) needle, else plasma; speed Grunt 200, else 260; damage Zealot 19, else 15. Continues while the enemy moves.
8. **Dash** (`hAction === 'dash'`): move `halo.swordDash (470) × (Hunter .7)` along `hAim` with `hMove`; `hTimer −= dt`. End when time runs out or the move was blocked (moved < 35% of intended): `hAction='recover'`, `hRecover` Hunter 1.5 / others 1.05, `shootT` Zealot phase 3 1.3 / else 2.7, burst. Every living player within `e.r + q.r + 6` → `hitPlayer(Hunter 40 / else 34)`. This check runs on every dash step, so only the .3 s post-hit invulnerability limits it: a .46 s Stalker or Zealot dash or a .55 s Hunter dash can hit the same player twice (68 or 80). Return.
9. **Timed attack** (`hTimer > 0` and action snipe/fuel/lunge/volley): a snipe keeps tracking at 2.5 rad/s until the last .3 s. `hTimer −= dt`; on expiry `hAction='advance'` and:
   - snipe: if visible, beam (speed `halo.sniperSpeed 900`, damage 38); `shootT = halo.sniperGap (4.3)`; `hRecover = .4`.
   - fuel: fuel rod (speed 185, damage 30, fires even without sight); `shootT = halo.hunterGap (4.8)`; `hRecover = 1.3`.
   - lunge: `hAction='dash'`, `hTimer` Hunter .55 / else .46.
   - volley: `hBurst` Zealot 5 / Grunt 2 / else 3; `hBurstT = 0`; `shootT` Grunt 3.8 / Jackal 3.2 / else 2.8.
   Return.
10. While `hRecover > 0`: `hAction='recover'`, return (stands still; Hunters take back damage from any side).
11. Choose a destination (`dest = q`, `speed = e.speed`, `action = 'advance'`), in priority order:
   - **Panic** (`hFear > 0`, Grunts): flee to `hSafe(e + away × 130)`, speed × 1.6, `action='panic'`, burst cancelled, no attacks.
   - **Retreat** (Elite or Stalker, shield < 22% of max, `hRegenT > 0`, `halo.eliteRetreat`): `hRetreat`, speed × 1.14, `action='retreat'`.
   - **Hunter**: turn at .85 rad/s (1.45 enraged). If `shootT ≤ 0` and visible: `lunge` if distance < 185 else `fuel`, warning `halo.hunterWarning (1.2)`; return. If distance < 200: circle to `hSafe(e + dir(angle + 1.1) × 50)` at speed × .55.
   - **Sniper**: if distance < 260, back off 120; else if visible, hold position (speed 0). If `shootT ≤ 0` and visible: `snipe`, warning `halo.sniperWarning (1.25)`; return.
   - **Stalker, or Zealot in phase 3, or Zealot in an even 5-second window (`floor(hAge/5) % 2 === 0`) within 300**: if `shootT ≤ 0`, distance < 320 and visible: `lunge`, warning Zealot .85 / Stalker 1; return. If distance < 90, sidestep to `hSafe(e + dir(angle+1.1) × 110)`.
   - **Others** (Grunt, Elite, Jackal, Zealot in rifle mode): preferred range Grunt 170, Jackal 235, else 215. If visible and distance < preferred + 70: strafe to `hSafe(e + dir(angle ± (distance < preferred ? 2.2 : 1.45)) × 100)` (side from `sign(sin(seed))`), speed × .5 (Jackal) or × .85, `action` Elite `flank` else `skirmish`. If `shootT ≤ 0`, visible and distance < 620: `volley`, windup Grunt .55 / else .38; return.
12. **Grenade**: not panicking or retreating, `hGrenadeT ≤ 0`, Elite or Zealot, distance < 390, visible, `halo.enemyGrenades` → `hThrowEnemyGrenade`; `hGrenadeT = 7 + rand×3`.
13. **Dodge** (Elite, Stalker, Zealot; `hDodgeCD ≤ 0`; `halo.eliteDodge`): threat = a player grenade within 100 with `t < 1.25`, else `hRecentThreat` (among the last 55 player bullets, not marine, 15 < d < 130, moving toward e, passing within `e.r + 6`). Dodge sideways (perpendicular to the threat, side from `sign(sin(seed))`): `hDodgeCD = halo.dodgeGap (2.4)`, `hEvade = .25`, `hReveal = .5`.
14. While `hEvade > 0`: move at 260 u/s sideways, `hAction='evade'`, return.
15. Move: `hAction = action`; `goal = hRoute(e, dest)`; if > 5 away, move toward it at `speed` plus separation (each nearby enemy closer than `e.r + o.r + 5` pushes by 24 u/s along the gap) via `hMove`.
16. Non-Hunters turn toward q at 5 rad/s (Jackal 1.8).
17. Contact: each living player within `e.r + q.r − 2` → `hitPlayer(Hunter 28 / else 14)`.

`hAttackStart(e,action,seconds,angle)`: sets `hAction`, `hTimer`, snaps `hAim = aim = angle`, `hReveal = max(hReveal, seconds + .5)`; plays `warning` for snipe, fuel and lunge (not volley).

**Enemy projectiles** (`hEmit`, 5896): refused if `enemy.fire` is off or 175 enemy shots exist. Speed × `halo.enemyShotSpeed × enemy.bulletSpeed × enemy.<type>.bulletSpeed`. Spawned at `e + dir × (e.r + 3)` with `px,py = e`; `t = 4`; radius fuel 7, beam 3, else 4; `type:'hEnemy'`, `owner −1`; muzzle burst (needle `#f89be9`, fuel `#a7fd7c`, else `#6cdfff`, .18, not sent to co-op).

Enemy projectile update (`hUpdateShots` 6107-6120): needles home on living players at .95 rad/s; `hTravel`; the nearest hit among living players (radius `q.r − 1`) and living Marines. Fuel rod: blast at the contact point, r 62, damage `b.damage || 30`, hostile. Marine: `hHitMarine`. Player: `hitPlayer(b.damage || 17)`. A wall stops the shot; a fuel rod that hits a wall also blasts (not on timeout).

**Deaths** (`hDeath`, 5879): stat `kills`; burst in the body colour (×2 for Hunters); corpse `{x,y,type,aim,t:18}` (max 30, oldest dropped); only this enemy's path-cache entry is deleted (`hLocal.paths.delete(e.id)`), not the whole cache.
- Elite or Zealot: every Grunt led by it or within 210 panics for `halo.gruntPanic (4.5)` s (`hAction='panic'`, burst cancelled, `hReveal=1`, float `PANIC`); notice `SQUAD LEADER DOWN / GRUNTS ARE BREAKING FORMATION` (3 s).
- Hunter: its living partner becomes enraged (`hEnraged`, `hReveal=3`, `hRecover=.7`, `shootT=1`), ring `#ffc47b` r60; notice `BOND BROKEN / THE SURVIVING HUNTER ATTACKS FASTER` (4 s).
- Zealot: `bossDead`, `roomRecord().hBoss = true`, notice `SILENT JUDGMENT DEFEATED / CLEAR THE REMAINING GUARDS` (5 s).
- Loot unless `noDrop`: Elite, Jackal, Grunt, Stalker 45% chance of a weapon rack (Stalker sword, Jackal plasma pistol, Grunt needler, Elite plasma rifle; only if racks < 24; lasts 35 s); 35% cash pickup; 9% medkit (`hMed`, 25 s). Snipers, Hunters and the Zealot drop no gun.

### 3.11 Hunters and the Zealot boss

**Bonded pair** (`hHunterPair`, 5849): Hunters at (310,145) and (650,145), warmup 2, linked through `hPartner`, first attacks staggered (`shootT` 1.5 and 3.2). Hunter: 90 HP, speed 46, r 24, drawn ×1.7, no shield, turns slowly (.85 rad/s). Front hits deal 12% (blasts 60%). Back hits (`front < −.2`) or any hit while recovering deal ×3.4. Fuel rod: 1.2 s warning, slow green bolt (185 u/s), 62-radius blast for 30, then 1.3 s recovery. Charge (under 185 range): 1.2 s warning, .55 s dash at 329 u/s for 40 on contact, then 1.5 s recovery. Contact otherwise 28. When one dies, the other is enraged: fire factor ×1.45, turn 1.45 rad/s.

**Silent Judgment** (`hZealot`): 210 HP (dev `halo.bossHP`), shield 38 that regenerates, speed 90, r 20, drawn ×1.35, score 15,000. Three phases at 2/3 and 1/3 HP. No single hit can cross a threshold. Each threshold gives 1.7 s of invulnerability, a full shield, cleared shots and a reinforcement drop.
- Phase 1: alternates 5-second windows (by `hAge`). In even windows within 300 it uses the sword (lunge .85 s windup at 470 u/s, 34 on contact). Otherwise it fires 5-shot volleys (19 each). In either mode it throws plasma grenades and dodges shots and grenades.
- Phase 2: cloaked (even with COMMS captured). The 2.8 s motion-tracker window (.45 s, or .9 s with COMMS) and hits reveal it. Drawn with the sword. The attack pattern is unchanged from phase 1: sword in even 5-second windows within 300, rifle volleys otherwise.
- Phase 3: always sword mode, `shootT` after a dash is 1.3 instead of 2.7.
- `halo.holdBoss` stops damage at .01 HP in phase 3.
- Boss HUD: shared boss bar with 1/3 and 2/3 ticks, `PHASE n/3`, name `SILENT JUDGMENT`. Hint: `BREAK THE SHIELD WITH PLASMA`, `SHIELD DOWN / FIRE NOW`, or `PHASE CHANGE / WAIT TO ATTACK` while spawning, changing phase or during `ready`. In the hunters stage (no boss) the hint is `FLANK HUNTERS / SHOOT THEIR BACKS`.

### 3.12 Marines, relays and the healing field

**Marines** (3 per room, `{id, x, y, saved, fireT, r:9, hp:100, hitT, dead, aim}`), starting at M1 (134,304) fireT 1, M2 (480,324) fireT 1.4, M3 (826,304) fireT 1.8. Per step (`hStep` 6129-6135), for each living Marine: `hitT` decays; nearest living player found.
- **Rally**: an unsaved Marine within 30 of a player becomes saved. Stat `marines`, `roomRecord().hMarines` updated, that player +25 HP, burst `#cadf99`, notice `MARINE RALLIED / n OF 3 / SQUAD SUPPORT ACTIVE` (3 s).
- **Follow** (saved, not `sim.freezeAI`): goal `hSafe(player.x + (id−1)×30, player.y + 37, 9)`; if > 38 away, path with `hRoute` and move 145 u/s.
- **Fire** (`halo.marineFire`; only **saved** Marines, and not under `sim.freezeAI`, because the same `continue` that skips following also skips firing; unsaved Marines never shoot): `fireT −= dt`; at ≤ 0, target the nearest visible enemy (not spawning) within 430; bullet speed 800, life .7, r 2, damage `halo.marineDamage (1.4)`, `hKind:'marine'` (treated as kinetic), owner = the nearest player (who gets the kill credit); `fireT = .65` (also reset when no target).
- **Harm** (`hHitMarine`, 5807): only during combat with `ready ≤ 0`. −1 HP per hit from any player bullet (all player shots stop at a Marine, snipers too), any enemy bullet, or any blast. `hitT = .2`, burst. At 0 HP: dead, stat `marineDeaths`, notice `MARINE n DOWN / k SURVIVORS` (4 s), float `MARINE DOWN`. Marines never heal. Enemies never target them or melee them.

**Relays** `{x, y, id, name, progress, captured, contested}`: COMMS (157,145), ARMORY (480,135), SHIELD (803,145). Only in stage `relays` (6136-6145), for each uncaptured relay:
- `contested` = any live, non-spawning enemy within `halo.contestRadius (75)`.
- If any living player is within `halo.captureRadius (43)` and it isn't contested: `progress += dt / halo.captureSeconds (4)`. Progress never decays, and extra players don't speed it up.
- At 1: captured, stat `relays`, +2,000 score, ring `#c0f5a7` r100, burst ×1.5; every living player's shield set to full and each grenade count +1 (max 4). ARMORY also unlocks every rack (the rocket) and refills every living player's guns (`ammo` full, `reload = 0`). Notice: COMMS `COMMS SECURED / CAMOUFLAGED ELITES ARE NOW VISIBLE`, ARMORY `ARMORY SECURED / ROCKET RACK UNLOCKED. WEAPONS REFILLED.`, SHIELD `SHIELD RELAY SECURED / FASTER RECHARGE. RETURN HERE FOR HEALTH.` (5 s). A drop at `(relay.x, 125)`: comms `sword`, armory `shield`, shield `sniper`.

Relay effects for the rest of the room: COMMS makes Stalkers visible (3.13); SHIELD speeds shield recharge ×1.35 and heals +12 HP/s within 65 of the SHIELD relay while not recently hit (6146, any stage).

### 3.13 Camouflage and the radar

`hIsCloaked(e)` (6158) is true when all of these hold:
- the enemy is a Stalker, or the Zealot in phase ≥ 2;
- `hReveal ≤ 0`;
- COMMS is not captured, or it is the Zealot;
- `h.time % 2.8 > (COMMS captured ? .9 : .45)`;
- it isn't dashing.

Reveal sources: taking any hit (2.2 s), starting an attack (warning + .5 s), dodging (.5), throwing a grenade (1), phase change (2.5). Cloaked enemies are drawn at alpha `.18 + .07 sin(clock×19 + id)`, with no shield bubble and no health bar, and touch aim assist ignores them (8887). They can still be hit. The radar sweep is a ring expanding from the local player at 1000 u/s for .5 s of every 2.8 s (`halo.radar` only hides the ring; the reveal timing is unchanged).

### 3.14 Extraction, supplies and scoring

- **Extraction**: while any living player is within `halo.evacRadius (85)` of (480,300), `h.extraction += dt`. It never decays and enemies don't contest it. At 12 s → `hFinish`. The objective shows `HOLD / ns`.
- **Supplies** (`spawn.supplies`): `supplyT` starts at 14 and falls during combat; at 0 a medkit (`hMed`, ttl 30) spawns at `hSafe(first living player + (35,20), 10)`; then `supplyT = halo.supplyGap (20)`.
- **Medkit** (`hCollect`, 6122, through the shared pickup code): +40 HP (max health), each grenade +1 (max 4), float `MEDKIT + GRENADES`, sound `power`.
- **Weapon pickups turned into racks** (1219): any shared weapon pickup spawned in Ringfall becomes a dropped rack (blaster→assault, spread→shotgun, rapid→plasmaRifle, minigun→assault, laser→sniper, rocket→rocket, flame→needler), clamped to x 100-861, y 103-454, lasting the pickup's ttl (default 14 s). Ringfall's own code never spawns weapon pickups (the room-clear prizes are tv/cash/gold), so in practice only dev or other shared spawners reach this path.
- **Score**: kills `value × chain multiplier` (shared chain), relays 2,000 each, room clear 7,500, plus shared cash/prize pickups and gifts.
- **Stats** (`h.stats`): kills, shieldBreaks, flanks, supercombines, marines, grenades, relays, marineDeaths. Only `marines` is used (secret progress); the rest are stored in `hSummary` and not shown anywhere.

### 3.15 Secret challenge and the Reclaimer Cache

`SECRET_RULES.halo` (2416): `maxHits 3`, `seconds 180`. The rule is met when the room is cleared and the Zealot was beaten (`hBoss`). All three summary Marines must be saved, alive and at ≥ 80 HP (`H_MARINE_HEALTH × .8`). Shared conditions (`conditionMet` 2548): no deaths, wipes or continues in the room; `damageHits ≤ 3` (shield-absorbed hits count); room time ≤ 180 s (combat time including `ready` pauses, excluding the rule card). Progress text: `n/3 RALLIED / KEEP EACH AT 80/100 HP` + ` / h/3 HITS / t/180s`, or `MISSED THIS RUN`. It is checked once, by `finishRoom` inside `clearWave` (the calls in `hExtract`, `hDeath` and rally are no-ops because the room isn't cleared yet). On success: caption `Secret found: THE RECLAIMER CACHE. Use the purple door.`

`SECRETS.reclaimer` (5785) is `kind:'lounge'`, theme `vault`: no enemies. `startSecretPrizes` (2637-2643) spawns 18 gift pickups on a 6-column grid (x 170-790, y 153 + 77·row, ttl 9999), sets phase `secretExit`, clears the room at once, and announces the name with sub `YOUR PRIZES / LEAVE WHEN READY`. Rule card: `TAKE YOUR PRIZES` / `This room is safe. Take the prizes.` / `There is no timer. Collect the supplies.` / `Leave through the marked return door.` (1544). Entering it runs `hLeave` (normal inventory back).

## 4. Data tables

### 4.1 `H_SPECS` `[hp, speed, radius, score]`, `H_NAMES`, `H_COLORS` (5768-5770)

| Type | HP | Speed | r | Score | Dev name | Colour | Shield | Draw scale |
|---|---|---|---|---|---|---|---|---|
| hGrunt | 6 | 62 | 10 | 180 | Grunt / morale | #d89757 | 0 | 1 (own sprite) |
| hElite | 18 | 90 | 13 | 700 | Elite / shield tactics | #658df2 | 20 (regen) | 1 |
| hJackal | 9 | 65 | 12 | 450 | Jackal / directional shield | #a4c99e | 28 (front only, no regen) | 1 |
| hSniper | 8 | 63 | 11 | 650 | Jackal / beam rifle | #de97f7 | 0 | 1 |
| hHunter | 90 | 46 | 24 | 2500 | Hunter / bonded pair | #4e85d9 | 0 (armor) | 1.7 |
| hStalker | 16 | 110 | 12 | 850 | Elite / active camouflage | #a8bdce | 12 (regen, not tunable) | 1 |
| hZealot | 210 | 90 | 20 | 15000 | Zealot / Silent Judgment | #e7bc69 | 38 (regen) | 1.35 |

HP and shields are multiplied by `hpScale`. `H_SPECS` is merged into `ENEMY_SPECS` (6297) and `H_NAMES` into `DEV_NAMES` (6298) for the per-type enemy editor.

### 4.2 Enemy behaviour numbers

| Type | Preferred range | Attack | Windup | Shots × dmg @ speed | Next `shootT` | Contact | Turn rad/s |
|---|---|---|---|---|---|---|---|
| Grunt | 170 | volley | .55 | 2 × 15 @ 200 (needle if seed>3) | 3.8 | 14 | 5 |
| Elite | 215 | volley + grenade + dodge + retreat | .38 | 3 × 15 @ 260 | 2.8 | 14 | 5 |
| Jackal | 235 | volley | .38 | 3 × 15 @ 260 | 3.2 | 14 | 1.8 |
| Sniper | keeps ≥ 260, stands | beam | 1.25 (tracks until .3 left) | 1 × 38 @ 900, r3 | 4.3, recover .4 | 14 | 5 |
| Hunter | circles < 200 | fuel rod / charge < 185 | 1.2 | fuel 30 blast r62 @ 185; dash 40 | 4.8 (+1.3 recover) / 2.7 (+1.5) | 28 | .85 (1.45) |
| Stalker | sidestep < 90 | lunge < 320 | 1.0 | dash .46 s @ 470 → 34 | 2.7 (+1.05) | 14 | 5 |
| Zealot | 215 (rifle) | volley / lunge / grenade | .38 / .85 | 5 × 19 @ 260; dash 34 | 2.8; after dash 2.7 (1.3 in p3) | 14 | 5 |

Enemy plasma grenade: 36 damage, r 68, fuse 2, sticky, every 7-10 s (scaled by fire factor), Elite and Zealot only, range < 390.

### 4.3 `H_GUNS` (5772-5781)

| id | name | short | colour | rate s | dmg | speed | mag | reload | spread | life | kind | Special |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| assault | MA5 ASSAULT RIFLE | MA5 / ASSAULT | #c3d7b8 | .092 | 1.7 | 930 | 32 | 1.65 | .065 | .9 | kinetic | |
| battle | BR55 BATTLE RIFLE | BR55 / BURST | #e4d8b3 | .42 | 2.6 | 1150 | 36 | 2 | .012 (unused) | .9 | precision | 3-round burst, .065 apart, ±.009 |
| magnum | M6D MAGNUM | M6D / MAGNUM | #e8e1cd | .34 | 6 | 1080 | 12 | 1.35 | .012 | .85 | precision | |
| plasmaPistol | PLASMA PISTOL | PLASMA PISTOL | #93fb6b | .15 (unused) | 1.8 | 510 | 100 | 2.3 | .01 (unused) | 1.5 | plasma | tap on release; hold to charge .8 (fires after 1.0 s real time, see 3.5) = overcharge (4 dmg, 350 u/s, homing 1.5, strips any shield, 14 ammo, heat +.34) |
| plasmaRifle | PLASMA RIFLE | PLASMA RIFLE | #77dfff | .11 | 1.4 | 620 | 100 | 2.2 | .028 | 1.3 | plasma | heat +.092/shot, lock 2 s at 1 |
| needler | NEEDLER | NEEDLER | #f89feb | .11 | 1 | 420 | 20 | 1.8 | .065 | 1.7 | needle | homing 2.6 rad/s; 7 = supercombine (30, r72) |
| shotgun | M90 SHOTGUN | M90 / SHOTGUN | #ebc193 | .82 | 2.5 | 920 | 6 | 2.1 | .24 (unused) | .23 | kinetic | 8 pellets, fixed fan step .065 |
| sniper | SRS99 SNIPER RIFLE | SRS99 / SNIPER | #ccf1ed | .95 | 18 | 2400 | 4 | 2.5 | 0 | .6 | precision | pierces 3 enemies |
| rocket | M41 SPNKR | M41 / ROCKETS | #ffc58b | .9 | 34 | 460 | 2 | 2.7 | 0 | 2 | rocket | blast r96, falloff to 65%, self dmg ≤ 40 |
| sword | ENERGY SWORD | ENERGY SWORD | #a1eaff | .68 | 26 | 0 | 100 | 2.4 | 0 | 0 | sword | melee cone .7 rad, reach 82, 7 ammo/strike, lunge ≤ 32 |

HUD short labels (7193): assault ASSAULT, battle BURST, magnum MAGNUM, plasmaPistol PLASMA P, plasmaRifle PLASMA R, needler NEEDLER, shotgun SHOTGUN, sniper SNIPER, rocket ROCKETS, sword SWORD (used only by the perk E multi-gun label).

### 4.4 Positions (5805, 5819, 5824, 5849-5852)

| Thing | Position |
|---|---|
| Relays | COMMS (157,145), ARMORY (480,135), SHIELD (803,145) |
| Marines | M1 (134,304), M2 (480,324), M3 (826,304) |
| Racks | shotgun (174,413), battle (334,496), sniper (626,496), needler (786,413), assault (480,393), rocket (480,187, locked until ARMORY) |
| Starting squads | patrol (155,140), shield (480,120), sniper (805,140) |
| Hunters | (310,145), (650,145) |
| Zealot | (480,126) |
| Landing pad / extraction | (480,300); drawn r 61, active r 85 |
| Extraction drops | sword (170,140), sniper (790,140) |
| Boss phase drops | p2 sniper (170,130), p3 sword (790,130) |
| Gifts (layout 7303) | x 329/480/631, y 365, pushed out of cover |

### 4.5 Sound recipes (`hSound`, 5968-5979)

`tone(freq, dur, wave, gain, slideTo, at)`, `hiss(dur, gain, lowpassHz, at)` (137-138):

| id | Recipe |
|---|---|
| assault, battle | hiss(.045,.1,2200); tone(105,.065,saw,.09,→48) |
| magnum | hiss(.06,.13,3300); tone(190,.12,tri,.13,→45) |
| needler | tone(1500,.09,tri,.09,→520); tone(2650,.04,sine,.04,→1300) |
| plasmaPistol, plasmaRifle | tone(560,.14,saw,.07,→190); tone(980,.10,sine,.08,→390) |
| overcharge | tone(320,.35,saw,.10,→55); tone(1500,.22,sine,.09,→180); hiss(.18,.09,1800) |
| shotgun | hiss(.2,.20,2200); tone(90,.23,saw,.14,→26) |
| sniper | hiss(.1,.13,4900); tone(240,.18,tri,.12,→40) |
| rocket | audio.play('rocket') |
| sword / melee | hiss(.15,.09,3300); tone(950 / 150,.18,tri,.12,→220 / →60) |
| reload | hiss(.035,.08,2800); tone(220,.05,square,.04,→120); hiss(.05,.07,1300, at +.13) |

Shared sounds used (139): `power` = four square notes 392/494/587/784 Hz 65 ms apart; `warning` = saw 330→500 .22 s; `shield` = sine 1400→300 .22 s; `hit` (throttled 55 ms); `rocket`; `boom`.

### 4.6 Verbatim art data

Gun sprites 6160-6164, actor sprites 6170-6182 (Grunt 6172; armored body 6175-6178; Hunter armor 6179; Jackal shield 6180), cover 6208, relay console 6209, rack 6210, corpse 6211, medkit 6212, Phantom 6224, platform 6198-6206, backdrop ring 6191-6193. Copy these lines as data.

## 5. Player-facing text

**Catalogue** (5784): name `HALO / RINGFALL`, short `RINGFALL`. Challenge: `Capture three relays in any order. Break shields with plasma. Flank Jackals and Hunters. Defeat the bonded pair and the cloaked Zealot, then hold the extraction pad. R reloads, X swaps weapons, T throws a grenade, G changes grenade type, F strikes, and E takes a field weapon.` Spawn line: `Grunt squads, shielded Elites, Jackals, snipers, Hunters, camouflaged sword Elites, and the Zealot`. Clue = `SECRET_RULES.halo.clue`: `Extract in 180s with all 3 Marines rallied and each at 80/100 health or better; at most 3 player hits, no lives lost or wipes.`

**Secret room** (5785): `THE RECLAIMER CACHE` / `RECLAIMER`, challenge `A safe cache for the squad. Take the supplies, then return to the cleared ring.`, spawn `No enemies / supplies and prizes`.

**Rule card** (1513): `CAPTURE THE RELAYS` / `Stand at 3 relays to capture them.` / `T: grenade. X: swap. R: reload.` / `Break shields, then fire. Use cover.` **Context prompt** (1568): `T / Y: GRENADE · CAPTURE THE 3 RELAYS` (`ROOM ACTION: …` on touch).

**Guide** (`MENU_THEMES`, 8237-8240): tile `Halo / Ringfall` / `Shield + cover combat`, colour `#b6cf8a`, icon `halo` (8266). Title `RINGFALL`. Intro, three rule cards (`USE COVER`, `CAPTURE THE RELAYS`, `COMPLETE THE MISSION`) and the controls paragraph: copy 8238-8240 verbatim. Loadout picker: `Starting weapons`, `WEAPON ONE`, `WEAPON TWO`, options = `H_GUNS` names (8524). Buttons: `TRY HALO / RINGFALL` (title, 6286; the menu reuses it as the Featured Maps tile), `RINGFALL / FIELD GUIDE` (pause menu, 6287).

**Banner and caption**: `RINGFALL` / `Capture three relays.` (7308).

**Notices** (`hSetNotice`: written to the screen-reader live region `#a11yStatus` only; never drawn, see 12): `BREAK THEIR SHIELDS. BREAK THEIR FORMATION.`; `RINGFALL / CAPTURE THE THREE RELAYS IN ANY ORDER`; `MISSION COMPLETE / CHOOSE A DOOR`; `MARINE n DOWN / k SURVIVORS`; `MARINE RALLIED / n OF 3 / SQUAD SUPPORT ACTIVE`; `COMMS SECURED / CAMOUFLAGED ELITES ARE NOW VISIBLE`; `ARMORY SECURED / ROCKET RACK UNLOCKED. WEAPONS REFILLED.`; `SHIELD RELAY SECURED / FASTER RECHARGE. RETURN HERE FOR HEALTH.`; `BONDED HUNTERS / BAIT THE CHARGE. HIT THE ORANGE BACK.`; `SILENT JUDGMENT / PLASMA BREAKS HIS SHIELD. MOVE OFF THE DASH LINE.`; `PHASE 2 / COMMS JAMMED. WATCH THE MOTION TRACKER.`; `PHASE 3 / SWORD RUSH. BAIT THE DASH INTO COVER.`; `SILENT JUDGMENT DEFEATED / CLEAR THE REMAINING GUARDS`; `SQUAD LEADER DOWN / GRUNTS ARE BREAKING FORMATION`; `BOND BROKEN / THE SURVIVING HUNTER ATTACKS FASTER`; `PELICAN INBOUND / HOLD THE CENTRAL LANDING PAD`; `EXTRACTION COMPLETE / TAKE ONE GIFT, THEN CHOOSE A DOOR`; `SHIELD DOWN / BREAK LINE OF SIGHT TO RECHARGE`; `PLASMA RIFLE OVERHEATED / SWAP WEAPONS OR LET IT COOL`; `EQUIPPED / <GUN NAME>` (+ ` / LV n` or ` / n GUNS FIRING` under perks F/E); `INCOMING PLASMA GRENADE / LEAVE THE MARKED AREA`; `PLASMA STUCK / KEEP CLEAR OF THE BLAST`; `STUCK / SHIELD PROTECTION CAN BLOCK THE BLAST`.

**Floating text** (drawn): `SHIELD DOWN` (#baf5ff), `SHIELD BREAK` (#b1f5ff), `BACK STRIKE` (#d8f2a7), `SUPERCOMBINE` (#ffb9f7), `PANIC` (#ffe6a1), `MARINE DOWN` (#ffa8a0), `MEDKIT + GRENADES` (#b9e7a9).

**World labels** (`hText`): relay `COMMS` / `ARMORY` / `SHIELD` (+ ` / ONLINE`), `STAND HERE` / `CLEAR GUARDS`; rack short name or `LOCKED`; `EXTRACTION`; `PHANTOM / DROP ZONE`; `DROP` (spawning enemy); `BEAM LOCK` / `FUEL ROD` / `DASH`; `GRENADE` / `STUCK` (hostile grenades); `M1 / 100/100` or `RALLY / 100/100`, `M1 / DOWN`; co-op `P1 / YOU`; door labels from `portalList`.

**HUD** (7176-7212, 7227-7238): weapon label `<short> / <ammo | RELOAD | COOLING | CHARGING | ∞>` in the gun colour; room action `FRAG n` / `PLASMA n`; objective `RELAYS n/3`, `HUNTERS n`, `SILENT JUDGMENT`, `HOLD / ns`; boss hints (3.11); markers `COMMS/ARMORY/SHIELD`, `EVAC`, `!`. Aria: weapon label `<NAME>. <status>. Tap to swap. Hold to change grenade type.`; action `Tap to throw a grenade. Hold to strike.`; lives `n lives. h health. s shield.`

**Dev** (6238-6247, 6283-6290): `Start a local test first.`, `Enter RINGFALL first.`, `RINGFALL / <ACTION> applied.`; buttons `FULL MISSION`, `HUNTER PAIR`, `SILENT JUDGMENT`, `EXTRACTION`, `EQUIP ACTIVE SLOT`, `EQUIP WEAPON`, `RESTORE + REFILL`, `BREAK PLAYER SHIELD`, `STRIP ENEMY SHIELDS`, `CAPTURE ALL RELAYS`, `RALLY ALL MARINES`, `CALL A SQUAD`, `BOSS PHASE 2`, `BOSS PHASE 3`, `COMPLETE MISSION`; quick tab `RINGFALL`, `HUNTERS`, `HALO / ZEALOT`; `Halo enemies require RINGFALL.` (6726).

## 6. State

**Room** (`state.halo`, sim, synced whole to co-op guests inside `state`):

| Field | Type | Notes |
|---|---|---|
| stage | 'relays'\|'hunters'\|'zealot'\|'extract'\|'clear' | |
| time | number | room time, drives cloak/radar |
| ready | number | stage pause |
| notice, noticeT | string, number | never drawn |
| cover | Box[6] | constant |
| relays | {x,y,id,name,progress 0-1,captured,contested}[3] | |
| marines | {id,x,y,saved,fireT,r,hp,hitT,dead,aim?}[3] | |
| racks | {id,x,y,gun,t,locked?,dropped?}[] | ≤ 24 via loot |
| grenades | {id,x,y,vx,vy,t,age,kind:'frag'\|'sticky',hostile,owner,attach,r}[] | attach = enemy id or pid+1 |
| drops | {id,x,y,kind,t,max,done?}[] | |
| corpses | {x,y,type,aim,t}[] | ≤ 30, presentation-like |
| extraction | number | seconds held |
| waves, group, bossPhase | number | written, never read |
| supplyT | number | |
| spawnStopped, bossDead | boolean | |
| stats | {kills, shieldBreaks, flanks, supercombines, marines, grenades, relays?, marineDeaths?} | |

**Local** (`hLocal`, not sim): `fx[]` particles `{x,y,vx,vy,t,max,color,size,a,spin}` (cap `min(900, halo.particleCap 450)`), `rings[]` `{x,y,color,r,t,max}` (cap 28), `paths` Map id → `{target,path,until}` (AI cache; must move into the sim or be recomputed deterministically), `pad` button edges, `livingClock/living` cache.

**Per player**: `hOriginal` (saved normal inventory), `hGuns: Gun[2]` (1-3 with perk E), `hSlot`, `hHP`, `hShield`, `hGrenades: [frag, plasma]` (0-4), `hGrenadeKind 0|1`, `hHitT`, `hGrenadeCD`, `hMeleeCD`, `hSwapCD`, `hSwing`, `hSwingAim`, `hFireHeld`, `hFlash`, `hThrowCD`, `hPickupSpot {x,y}|null`, `hDying`. Shared used: `x,y,r,aim,fireT,invuln,deadT,pid,shield,vehicle,rollT`. Gun: `{id, level, fireT, ammo, reload, heat, lock, charge, burst, burstT}`. Co-op validates guns (4085): 1-3 guns, known ids, finite non-negative ammo, level 1-3, valid slot.

**Per enemy**: `hShield, hShieldMax, hRegenT, hStun, hAge, hFear, hReveal, hNails, hNailT, hAction ('patrol'|'advance'|'flank'|'skirmish'|'panic'|'retreat'|'evade'|'recover'|'snipe'|'fuel'|'lunge'|'volley'|'dash'|'phase'), hTimer, hRecover, hAim, hDashX, hDashY, hPhase, hPhaseT, hEnraged, hPartner, hDodgeCD, hLeader, hBurst, hBurstT, hGrenadeT, hEvade` (co-op field list 3979), plus shared `id,type,x,y,hp,maxHp,hpScale,speed,r,value,aim,shootT,spawn,seed,hit,walk,dead`.

**Bullets**: player/marine `{x,y,px,py,vx,vy,angle,t,r,damage,type:'hShot',hKind,hWeapon,weaponLevel?,owner,dead,hitIds:Set,hSpeed,hThrown?}` (use an id list, not a Set, in the rebuild); enemy `{…,type:'hEnemy',hKind:'plasma'|'needle'|'beam'|'fuel',damage,t,r,hSpeed,owner:-1}`.

**Between rooms** (`roomRecord('halo')`): `hMarines` (rally count), `hBoss`, `hSummary {stats, time, marines[]}` (used to rebuild the room on return and for the secret), plus the shared `cleared, time, damageHits, deaths, wipes, continues, secretUnlocked, secretChecked`. The player's normal inventory is restored on leave. Nothing Ringfall-specific survives the run.

## 7. Controls and input

| Input | Action |
|---|---|
| Move / aim / fire | shared `inputVector` (keys, mouse, stick, touch); fire held calls `hFire` whenever `p.fireT ≤ 0` |
| R | reload |
| X | swap weapon |
| T | throw grenade |
| G | change grenade type |
| F | melee (overrides the global F = fullscreen) |
| E | take the nearest field weapon (overrides the global E = leave vehicle) |
| Walk onto a rack (within 23) | automatic take, once per visit |
| Space | shared perk action (does nothing in Ringfall) |
| Gamepad Y (3) / X (2) / LB (4) / RB (5) / D-pad up (12) / D-pad down (13) | swap / reload / grenade / melee / grenade type / take (`hPollPad`, rising edge) |
| Gamepad RT (7) or right stick | fire; LB/RB are not wipe here (8911) |
| Touch room-action button | tap = grenade, hold = melee (7372) |
| Touch weapon label | tap = swap, hold = grenade type; Enter/Space when focused = swap (7373-7374) |
| Guide overlay | only while `state.mode === 'haloGuide'`: Escape closes (`hGuide(false)`); Tab/Shift+Tab wrap between its visible buttons and selects (6291) |
| Gamepad LT (6) | still the shared wipe in Ringfall (only LB/RB are taken over) |

The keyboard handler (6291-6293) is a window capture listener; it acts only in `play` mode when focus isn't in an input, calls `preventDefault` and `stopImmediatePropagation`, and ignores key repeat.

## 8. Sounds and voice

| When | Sound |
|---|---|
| Room start, swap, grenade type, weapon take, reload complete, medkit | `power` |
| Drop called, boss spawn, snipe / fuel / lunge windup | `warning` |
| Enemy shield broken by damage; player shield emptied | `shield` |
| Shield hit without break; player hit; every HP hit on an enemy | `hit` |
| Grenade thrown (player) | `rocket` |
| Every blast (grenades, rockets, fuel rods, supercombine) | `boom` |
| Each gun shot, overcharge, sword, melee, reload start | `hSound` recipe (4.5); sent to co-op guests as `hSound` events (4135) |

No voice lines are triggered by Ringfall itself. Shared lines come from `clearWave` (gift host line), `hitPlayer` (death) and chain multipliers. Big bursts (power ≥ .7) are sent to guests as `hBurst` events (4138).

## 9. Drawing

**Backdrop** (`hSurround`): diagonal gradient `#071c20 → #071319 (.55) → #12231e`; 110 seeded stars (LCG seed 913, `#cee9d9`, alpha .15-.45, every 13th 2 px wide); the ring: an ellipse at (w×.58, h×.3), rotated −.52, y-scale .3, radius `max(w,h)×.65`, stroke `#84938916` width 58, inner line `#b2d1b92c` at r−25, 65 radial ticks `#456c6c55`.

**World** (`hDrawWorld`), in this order:
1. Platform octagon (14-36 px chamfers) `#182d29` / `#435b4d`; gradient floor `#263831 → #30433a → #182f32`; seeded specks (seed 3221, count `min(450, W·H/2400)` = 224, `#62715825`); grid lines every 52 (vertical, `#94a99710`) and 42 (horizontal, `#bed2b50d`).
2. `drawExtendedFloor()` (halo palette `#273c35` / `#728e7b`). It paints over everything outside x 72-888, y 82-477, so most of layer 1 is hidden (see 12).
3. Central walkway polygon `#41534c44` / `#7b928240`; two side rails.
4. Landing pad at (480,300): three hexagons r, r+7, r+14 (inner filled `#1b3031aa`), stroke `#607b6e`, or `#a9de99` with a `#b8f09d` disc (alpha .16) and a progress arc (`#d4fac5`, width 5, from the top) during extraction. Label `EXTRACTION`, else a faint cross.
5. Doors: dark bar, inner strip `#bad6a0` (exit) / `#c2a3ed` (secret) / `#506b68` (closed), plus the port label.
6. Cover: drop shadow `#081d2480`, chamfered block `#435856` / `#95a9a0`, top highlight, bottom shade, cyan X `#84dfdc`.
7. Relays: colour captured `#b1e28c`, contested `#e6bc84`, else `#80d4ea`; disc r43, rings r43 and r34, progress arc, console, name and hint labels.
8. Racks: shadow, dashed ring r22 (`#506b65` locked / `#a3b9a8`), gun at ×.72 rotated −.2; label for fixed racks always, dropped racks only within 100 of the local player.
9. Corpses: alpha `min(.32, t/8)`.
10. `drawPerkEffects()`; pickups (medkit custom: cream box with a brown cross; others `drawPickup`).
11. Enemy telegraphs for snipe/fuel/lunge: line clipped at cover, length 850/440/250, solid pink `#ff9acc` (snipe) or dashed [9,6] `#c6ff91` / `#fac291` (width `e.r×1.1` for lunge); alpha `.32 + .22 sin²(clock×14)`; label.
12. Marines: dead at alpha .35 + `M# / DOWN`; alive (alpha .45 while `hitT`), unsaved ring r18 `#dddea0`; label and HP bar coloured `#cbe4a3` (≥ 80), `#edc980` (< 80), `#ff9b94` (≤ 30).
13. Enemies, then living players (`hDrawActor`).
14. Phantom drops: dashed ring r54 `#b6b5fc`, ship lifted `50 + t×19`, label.
15. All shots, additive: trail `colour+'55'` over length `len` (width 4, fuel 9) and core (width `r`) over `.65 × len`, where `len` is 18 (needle 16, sniper 80, beam 65); glow balls (`r+2` in `colour+'66'`, `.6r` core `#efffc7`) for overcharge and fuel. Colours: player shots use the gun colour (`H_GUNS[hWeapon].color`, Marines therefore the assault colour); enemy shots needle `#f68fde`, fuel `#b8f06e`, beam `#ff9dce`, plasma `#6de4ff`. An enemy shot stopped by a wall makes a `#84d8ed` burst (.18).
16. Grenades: radius disc and dashed circle (hostile `#ff9d8b`, sticky `#9ad6ff`, frag `#e7d7a6`), shadow, body lifted in an 18 px arc over the first .8 s; hostile label.
17. Sponsor gifts.
18. `hLocal.fx` particles (additive streaks), rings (expanding to r, alpha ×.65), then `drawEffects()` (shared explosions, sparks, floating text).
19. Radar sweep (if `halo.radar`).
20. Mouse crosshair in the active gun's colour (mouse, not touch, in play).

**Actors** (`hDrawActor`): drop shadow ellipse; spawning = ring + `DROP`; player blinks at alpha .55 while invulnerable; rotated to `aim`; scale player 1, Marine .78, Hunter 1.7, Zealot 1.35. Grunt has its own sprite with a small plasma pistol. Every other type is the armored body (feet stride `sin(walk)×2`, body in type colour, shoulder plates, helmet, visor: player `#ecc773`, Zealot `#f8dfba`, else `#abe4f0`) plus: Hunter spines and armour, Jackal pistol and front shield arc (r23, ±.46π, bright while hit), sword for Stalker and Zealot phase ≥ 2, else a gun (player's active gun, Marine assault, Sniper sniper, else plasma rifle). Then, for enemies: shield bubble r+6 (not Jackal, not cloaked, bright when hit), stuck needles as short pink spokes, and health/shield bars when hit, retreating, panicking or `halo.enemyBars`. For players: co-op ring and tag, timed protection, energy-shield ring r21 (bright while `hFlash > .1`), melee swing arc r46.

**Labels** use `hText`: kept upright under view rotation, bold Courier New at `max(size, 8/scale)`, dark drop shadow (1,2).

**Screen HUD**: HP bar (cyan) and shield bar (`#a0dfff`) under each player (7250-7259); objective line; boss bar; off-screen markers; the weapon label and grenade button.

**Effects off (`fx=false`)**: bursts spawn 5 particles per unit power instead of 19; no screen shake from hits or blasts; no glow on the sword. Everything else draws the same.

## 10. Tuning

Dev Mode tab `halo` = "Halo / Ringfall" (6299). `when` defaults to `Live`. Groups: `haloMission` (basic), others advanced.

| Key | Default | Range / step | Unit, when | Label (group) |
|---|---|---|---|---|
| halo.startStage | 'relays' | relays `Three relays` / hunters `Bonded Hunters` / zealot `Silent Judgment` / extract `Extraction` | Next room | Starting stage (haloMission) |
| halo.primary | 'assault' | any gun | Next loadout | Primary weapon |
| halo.secondary | 'plasmaPistol' | any gun | Next loadout | Secondary weapon |
| halo.enemyCap | 32 | 8-80 / 1 | enemies, Next spawn | Maximum active enemies |
| halo.captureSeconds | 4 | .2-30 / .1 | s | Relay capture time |
| halo.evacSeconds | 12 | 1-90 / 1 | s | Extraction hold time |
| halo.fireRate | 1 | 0-4 / .1 | × | Enemy attack frequency |
| halo.incomingDamage | 1 | 0-5 / .1 | × | Incoming damage |
| halo.health | 100 | 10-500 / 5 | HP, Next loadout | Player health (haloArmor) |
| halo.shield | 75 | 10-300 / 5 | HP | Player energy shield |
| halo.shieldDelay | 4 | .1-20 / .1 | s, Next hit | Shield recharge delay |
| halo.shieldRate | 24 | 0-150 / 1 | HP/s | Shield recharge per second |
| halo.reloadScale | 1 | .1-4 / .1 | ×, Next reload | Reload time scale |
| halo.frags | 2 | 0-4 / 1 | grenades, Next loadout | Starting frag grenades |
| halo.stickies | 2 | 0-4 / 1 | grenades, Next loadout | Starting plasma grenades |
| halo.grenadeFuse | 1.6 | .6-5 / .1 | s, Next throw | Player grenade fuse |
| halo.grenadeRadius | 86 | 30-180 / 2 | units, Next throw | Player grenade radius |
| halo.fragDamage | 28 | 1-100 / 1 | HP | Frag blast damage |
| halo.stickyDamage | 40 | 1-150 / 1 | HP | Plasma grenade damage |
| halo.meleeDamage | 12 | 1-100 / 1 | HP | Melee damage |
| halo.meleeReach | 54 | 20-160 / 2 | units | Melee reach |
| halo.meleeCooldown | .8 | .2-4 / .05 | s | Melee cooldown |
| halo.swordReach | 82 | 30-220 / 2 | units | Sword reach |
| halo.pickupRange | 48 | 20-200 / 2 | units | Weapon pickup range |
| halo.eliteShield | 20 | 0-100 / 1 | HP, New spawn | Elite shield health (haloSquads) |
| halo.jackalShield | 28 | 0-150 / 1 | HP, New spawn | Jackal shield health |
| halo.eliteRetreat | true | bool | | Elites retreat when shields break |
| halo.eliteDodge | true | bool | | Elites evade shots and grenades |
| halo.dodgeGap | 2.4 | .5-10 / .1 | s, Next dodge | Time between evasive moves |
| halo.gruntPanic | 4.5 | 0-20 / .5 | s, Leader death | Panic after leader death |
| halo.enemyRegen | true | bool | | Elite shield recharge (also Stalker, Zealot) |
| halo.enemyRegenDelay | 4.2 | .5-20 / .1 | s, Next hit | Enemy shield recharge delay |
| halo.enemyShieldRate | 6 | 0-80 / 1 | HP/s | Enemy shield recharge speed |
| halo.plasmaShield | 2.8 | .1-10 / .1 | × | Plasma damage against shields |
| halo.kineticShield | .7 | .05-3 / .05 | × | Ballistic damage against shields |
| halo.precisionBonus | 2 | 1-5 / .1 | × | Precision damage without shields |
| halo.hunterArmor | .12 | .01-1 / .01 | × | Hunter front damage scale |
| halo.hunterWeakness | 3.4 | 1-8 / .1 | × | Hunter back / recovery damage |
| halo.hunterWarning | 1.2 | .4-4 / .1 | s | Hunter attack warning |
| halo.hunterGap | 4.8 | 1-15 / .1 | s | Hunter fuel-rod interval |
| halo.sniperWarning | 1.25 | .4-4 / .05 | s | Sniper warning time |
| halo.sniperGap | 4.3 | 1-15 / .1 | s | Sniper shot interval |
| halo.sniperSpeed | 900 | 250-1600 / 25 | units/s | Enemy beam speed |
| halo.enemyGrenades | true | bool | | Elite grenade attacks |
| halo.enemyShotSpeed | 1 | .25-3 / .05 | × | Enemy shot speed scale |
| halo.swordDash | 470 | 150-750 / 10 | units/s | Enemy sword charge speed (Hunters use ×.7) |
| halo.bossHP | 210 | 30-2000 / 10 | HP, New spawn | Zealot body health (haloBoss); applied only by `devEnemyTune` (6594) as a ratio to 210 |
| halo.bossShield | 38 | 0-300 / 2 | HP, New spawn | Zealot shield health |
| halo.holdBoss | false | bool | | Do not defeat the final boss phase |
| halo.captureRadius | 43 | 20-120 / 1 | units | Capture radius |
| halo.contestRadius | 75 | 20-160 / 1 | units | Enemy contest radius |
| halo.evacRadius | 85 | 35-180 / 5 | units | Extraction pad radius |
| halo.dropWarning | 2.4 | 1-8 / .1 | s, Next drop | Dropship warning |
| halo.supplyGap | 20 | 3-90 / 1 | s, Next supply | Medkit and grenade supply interval |
| halo.marineFire | true | bool | | Marine supporting fire |
| halo.marineDamage | 1.4 | 0-10 / .1 | HP, Next shot | Marine bullet damage |
| halo.overchargeTime | .8 | .2-2 / .05 | s | Plasma pistol charge time (haloWeaponRules) |
| halo.overheatTime | 2 | .4-6 / .1 | s | Plasma rifle cooldown |
| halo.needleCount | 7 | 2-15 / 1 | needles | Needles for a supercombine |
| halo.needleWindow | 2.2 | .5-8 / .1 | s | Needle attachment window |
| halo.needleBlast | 30 | 5-150 / 1 | HP | Supercombine damage |
| halo.needleTurn | 2.6 | 0-8 / .1 | rad/s | Needler tracking rate |
| halo.shotSpeed | 1 | .25-3 / .1 | × | Player shot speed scale |
| halo.weapon.<id>.damage | H_GUNS | .1-200 / .1 | HP, Next shot | Shot damage (haloGun-<id>, "Armory / <NAME>") |
| halo.weapon.<id>.rate | H_GUNS | .04-4 / .01 | s, Next shot | Fire interval |
| halo.weapon.<id>.reload | H_GUNS | .1-10 / .05 | s, Next reload | Reload time |
| halo.weapon.<id>.speed | H_GUNS | 100-3000 / 25 | units/s, Next shot | Projectile speed (not for sword) |
| halo.particles | 1 | 0-3 / .1 | × | Particle amount (haloVisual) |
| halo.particleCap | 450 | 50-900 / 25 | particles | Local particle limit |
| halo.enemyBars | false | bool | | Always show enemy health bars |
| halo.radar | true | bool | | Visible motion-tracker sweep |

Group titles (`devGroup` 3rd argument): haloMission `RINGFALL / mission test` (the only basic group); haloArmor `Spartan armor and equipment`; haloSquads `Squads, shields and weak points`; haloBoss `Silent Judgment and mission rules`; haloWeaponRules `Plasma and Needler rules`; haloGun-<id> `Armory / <GUN NAME>` (one per gun, in `H_GUNS` order; the speed field is skipped for the sword because its speed is 0); haloVisual `Combat display and effects`. The bool fields are `devField(..., true|false, 0, 1)` toggles with no unit.

Group notes: haloMission `Select a stage and a two-weapon loadout. These weapons replace the normal room guns.`; haloArmor `A hit delays shield recharge. All existing invulnerability effects still block damage.`; haloSquads `Health, speed, radius and score are also in the per-type enemy editor.`; haloBoss `Boss phase thresholds prevent one hit from skipping a complete phase.`; haloWeaponRules `Hold fire to overcharge the plasma pistol. Release a short press for a normal shot.`; guns `Changes apply to the next shot or reload.`; haloVisual `All art is drawn in code. No external images or weapon files are loaded.`

Shared keys read here (schema elsewhere): `player.damage` 1, `player.fireRate` 1, `player.god` false, `player.infiniteWeapon` false (infinite ammo), `player.infiniteAbility` false (infinite grenades), `enemy.fire` true, `enemy.frequency` 1, `enemy.bulletSpeed` 1, `enemy.<type>.frequency` 1 and `enemy.<type>.bulletSpeed` 1 (read, but no schema fields exist for Ringfall types), `enemy.<type>.hp/speed/radius/value` via `devEnemyTune`, `spawn.stop` false, `spawn.rate` 1, `spawn.supplies` true, `sim.freezeAI` false, `fx.particles` 1, `ability.throwDamage` 9 (dead code), `test.healthScale` 1.

## 11. Interactions

**Ringfall calls out to**: `spawnEnemy`, `damageEnemy` ('hRaw'), `creditEnemy` (via damageEnemy), `hitPlayer`, `coopWith`, `coopEvent`, `coopAction`, `floatText`, `floatDamage`, `addScore`, `spawnPickup`, `checkSecret`, `clearWave`, `roomRecord`, `leaveVehicle`, `bonusValue`, `currentPerk`, `usePerkAction`, `canUsePerkAction`, `timedProtection`, `recordBump`, `arcadeInputBlocked`, `nearby`/`buildGrid`, `rayCircle`, `audio.play/tone/hiss`, draw helpers (`rect`, `line`, `ellipse`, `upright`, `drawExtendedFloor`, `drawPerkEffects`, `drawPickup`, `drawSponsorGift`, `drawEffects`, `drawTacticalRoll`, `drawTimedProtection`, `portalList`, `adaptiveExitPoint`), menu/dev (`menuThemeGuide`, `devBuiltIn`, `devStart`, `devSessionAllowed`, `devStatus`, `devReadouts`, `devButton`, `devGroup/devField/devChoice`), `$`.

**Called by**: `enterCircuitRoom` (`hLeave`, `hInit(true)`, `hStart`), `updateCircuit` (`hStep`), `updatePlayer` (`hPlayerTick`, `hSafe`), `stepPlayerMovement` (`hMove`), `updateEnemies` (`hEnemyUpdate`), `updateBullets` (`hUpdateShots`), `updateEffects` and the guest loop (`hFX`, 3076, 4183), `render`/`drawSurround` (`hDrawWorld`, `hSurround`), `fireSinglePlayer` (`hFire`), `hitPlayer` (`hAbsorbHit`), `damageEnemy` (`hDamage`, `hDeath`), `spawnEnemy` (`hInitEnemy`), `collect` (1221, `hCollect` at 1226), `usePerkAction` (`hThrowSwap`), `arcadeAction` and gestures (`hAction`), co-op host (`hAction` for `halo-*`), `pollPadMenu` (`hPollPad`), `menuStartPractice` (`hPractice`), dev (`hDev`, `hDevSchema`, `devLoadout` → `hPlayerInit`), `continueGame` (1333) and co-op revive (4601) (`hPlayerInit(p,true)` + `hSafe`), `detonateWipe` (clears `h.grenades`, 1139), `arcadeDismissRules` (`ready = 0`), `extendWeaponGift` (`hMagazine`, 466), `resetRun` (clears `hLocal`), `layoutSponsorGifts` (`hSafe`), `selectTouchTarget` (`hIsCloaked`, `hBlock`), init (`hSetup`, 8847).

**Globals read**: `room`, `state` (mode, phase, lives, shake), `p`, `coop`, `enemies`, `bullets`, `enemyBullets`, `pickups`, `sponsorGifts`, `doors`, `mouse`, `touch`, `view`, `clock`, `fx`, `muted`, `uid`, `BOUNDS`, `W`, `H`, `dev`.
**Globals written**: `state.halo`; `state.phase/phaseT/spawned/encounter/giftChosen/banner` (hStart); `state.shake`, `state.shots`, `state.hits`; `enemies = []`, `enemyBullets = []`, `hazards = []`, `bullets` (push, filter, cap); room record fields; player `h*` fields and `weapon/weaponT/weaponLevel/weaponSlots/storedWeapon*` (hPlayerInit); `p.fireT`, `p.aim`, `p.invuln`, `p.hDying`; `dev.values` (hPractice, stage buttons); `#a11yStatus`; DOM (style tag, overlay, buttons, dev tools).

**Runtime wrappers and overrides that change behaviour**:
- `hStart = function(){arcadeHStart(); announce('RINGFALL','Capture three relays.','',2);}` (7308): every start adds the banner and caption.
- `updateHUD` wrapper (7176-7200, wrapped again at 7672 and 9352): Ringfall weapon label, grenade button label and aria text.
- `devStart` wrapper (7325): enters immersive mode after `hPractice` starts a test.
- `hitPlayer` is replaced in co-op (4579); `hAbsorbHit`'s fatal call goes through that wrapper.
- `devEnemyTune` (6590-6596): after `hInitEnemy`, it overwrites hp, speed, radius, score and `hpScale`, and applies `halo.bossHP`. The shield was already computed from the earlier `hpScale`.
- Shared CSS `body.arcade-ui #compactWeapon{display:block!important}` and the touch-mode `#exitVehicle` rule (7334, 7341) override Ringfall's own hide rules (6268).
- `themePerkTransition` (402) turns perks off and swaps inventory on entry and exit.

## 12. Bugs, oddities and improvements

### Provable bugs and oddities

1. **Notices are invisible.** `hSetNotice` writes only `h.notice` (never read by any drawing code) and the screen-reader region. Sighted players never see relay effects, phase hints, `SHIELD DOWN`, `OVERHEATED`, `EQUIPPED`, rally counts or grenade warnings. The tilt and robotron notices have the same gap. Unlike those, `hSetNotice` also lacks the "local player only" guard.
2. **Every perk branch is dead.** `currentPerk()` is null in themed rooms (376-378), so the perk-dependent code never runs: triple guns (E), gun levels (F), infinite ammo (D), `hThrowSwap` (B), `hSyncFire`, level scaling in `hWeaponValue`/`hChargeTime`/sword reach/rocket radius/sniper pierce, and the `EQUIPPED / LV` text. Co-op validation still allows 3 guns and levels.
3. **Wrong gamepad hint.** The context prompt says `T / Y: GRENADE` (1568), but in Ringfall gamepad Y swaps and LB throws (6235). The prompt also keeps saying `CAPTURE THE 3 RELAYS` through the Hunters, Zealot and extraction stages.
4. **Start banner and clear banner are erased.** `arcadeShowRules` nulls the `RINGFALL` banner, and `hFinish` nulls the `ROOM CLEAR / $7,500` banner right after `clearWave`.
5. **The start `ready = 2.2` never matters.** Dismissing the rule card sets `ready = 0` (1554), and the card always follows `hStart` on a first visit.
6. **Redundant secret checks.** `checkSecret()` in `hExtract`, the Zealot death, rally and `hFinish` all run before `cleared` is set, so they do nothing. Only `finishRoom` counts.
7. **`hLivingCached` uses the render `clock`, not the step.** With several fixed steps per frame, later steps use a stale living-player list, so AI can target or hit a player who died earlier in the same frame. Not deterministic.
8. **Much state is unused.** `h.waves`, `h.group`, `h.bossPhase`, most `h.stats`, and `hSpawn`'s `group` argument are never read. `hFlash = .055` on firing is below the `> .1` draw threshold, so it has no effect of its own. Because it is a plain assignment and not a `max`, firing within .22 s of a hit also cuts short the hit's shield-ring flash (`hFlash = .22`).
9. **Untunable or ignored values.** `halo.weapon.plasmaPistol.rate` is ignored (hard-coded .05/.15/.55). Overcharge damage 4, magazines, spreads, projectile life, Stalker shield 12 and marine health are not tunable. `enemy.<type>.frequency/bulletSpeed` are read for Ringfall types but have no Dev fields (6407 excludes them).
10. **Platform layers are overpainted.** `drawExtendedFloor()` covers everything outside 72-888 × 82-477 after the octagon, gradient, specks and grid are drawn there. Wasted work, and the intended platform edge never shows.
11. **Dead CSS.** `.halo-room #compactWeapon{display:none}` and `.halo-room #exitVehicle{display:none!important}` lose to higher-specificity shared rules (7334, 7341). That is fine, because the guide relies on both controls, but the rules mislead.
12. **Rack take is exploitable.** Retaking the same gun refills it and the rack stays. Swapping at a rack returns a factory-new gun. So ammo is unlimited at the six base racks. Pressing E refills instantly and can be repeated after the .3 s swap cooldown. Only the automatic walk-over take needs you to step 62 away and come back.
13. **Auto pickup swaps unintentionally.** Walking within 23 of any rack swaps the active gun. The central assault rack at (480,393) is only 8 units outside the 85-radius extraction pad, so players holding the pad's south edge swap guns, and fixed racks line the south wall.
14. **Supplies always go to the first player.** `hLiving()[0]` is P1 in co-op.
15. **Enemy grenades undershoot.** With drag they land at `20 + .63·min(300, D)` (at most about 209 out). They stick to a still target only within about 95, and the 68 blast reaches a still target only within about 265 (see 3.7). The drawn danger circle is at the grenade, so it reads correctly, but the aim formula ignores drag.
16. **Zealot sprite mismatch.** In phase 1 the Zealot lunges with the sword in even 5-second windows while drawn holding a plasma rifle (the sword is only drawn from phase 2).
17. **Radar toggle half-works.** `halo.radar = false` hides the sweep, but the cloak still flickers on the same 2.8 s rhythm.
18. **Iteration hazard.** A Zealot phase change during `hGrenadeStep` (a grenade blast) replaces `h.grenades` while the old array is still being looped. Removed hostile grenades can still explode in that step.
19. **Flank stats double-count.** A melee back strike on a Hunter counts `flanks` twice. The Hunter ×3.4 and Jackal ×1.7 multipliers also stack with the melee ×3: a Hunter back strike does 12 × 3.4 × 3 ≈ 122, more than the Hunter's 90 HP. Precision can't stack with melee, because it needs `kind === 'precision'`.
20. **Self-damage has no falloff.** Your own rocket at the blast edge costs the same `min(40, damage)` as a direct hit, and applies to every own blast except the supercombine.
21. **Double inventory stash.** `hOriginal` duplicates the generic `themeOriginal`; both hold a blaster by the time Ringfall saves. `hitPlayer` nulls `hOriginal` on death (1331).
22. **Uninitialised fields.** `e.hEvade` and marine `aim` are never initialised (relies on `undefined > 0` being false and `aim || 0`).
23. **Non-deterministic randomness.** `Math.random` drives AI (spread, grenade timers, loot), and `hLocal.paths` is a Map outside the World. Both break replays.
24. **The Sniper has no gun to drop.** Named `Jackal / beam rifle`, it is drawn with the Elite body and a sniper rifle, and no player beam rifle exists.

### Improvements for the rebuild (keep every feature and the show spirit)

- **Show the notices.** Route them through the shared "banner and notice" event with a short on-screen ticker, so relay perks, boss phases and warnings reach every player. Make the Marine and rally feedback voice-able by the announcer.
- **Split the room into sub-modules** as the rewrite map suggests: `ringfall-armory` (guns, reload, heat, grenades), `ringfall-ai` (squads, per-type behaviour table, pathing), `ringfall-mission` (stages, relays, Marines, extraction), `ringfall-boss` (Hunters, Zealot), `ringfall-view`. Drive per-type behaviour from a data table (4.2) instead of branches.
- **Delete the dead perk code**, or deliberately design Ringfall perk variants. Keep co-op validation in step with the real limits (2 guns, level 1).
- **Determinism.** Named seeded streams for AI and loot; cache the living list and paths per step inside the World (a path cache as plain arrays keyed by id); exact-math trig.
- **Fix the prompts.** Correct the gamepad hint, and make it follow the stage (`BREAK SHIELDS · FLANK THE HUNTERS`, `HOLD THE PAD`).
- **Weapons.** Make all gun fields tunable (magazine, spread, life, overcharge damage). Make racks finite, or give them a per-visit cooldown. Use "hold E to swap" for different guns and auto-take only for ammo refills. Show a reload bar near the player.
- **Extraction and relays.** Optional contest by enemies on the pad (mirroring relays) with a visible `CONTESTED` state. Say which relay perk you got as a big banner. Keep progress non-decaying, which is friendly.
- **Enemy grenades.** Compensate for drag so they land on the target point, and show the landing marker before the throw.
- **Self-damage.** Apply falloff and an owner multiplier.
- **Marines.** Consider letting player bullets pass friendly Marines (keep blasts hurting them). This protects the 80 HP secret from accidental chip damage. Or keep friendly fire and show a clear ricochet warning.
- **Mission debrief.** Show `h.stats` (shield breaks, flanks, supercombines, Marines saved) on the clear banner as a game-show "tale of the tape".
- **Zealot.** Draw the sword whenever it is in sword mode. Add a short audio cue when it cloaks. Tie the radar toggle to the cloak rule too, or remove the toggle.
- **Enemy HP shown to players.** Offer shield bars on shielded enemies in the always-on HUD, a common accessibility ask.
- **Simplify styles.** Remove Ringfall's dead CSS, and place HUD pieces through the shared HUD layout.

## 13. Verifier additions

An independent check against `legacy/js/game.js` added the following. Corrections to earlier sections were made in place (fire-cadence rounding in 3.1, plasma-pistol charge time, derived DPS, enemy grenade reach, Marine fire gating, path-cache delete, cover vs pickups, bug 12/15/19 wording).

### 13.1 Enemy creation details (`spawnEnemy` 1061-1075, used by `hSpawn`)

- `hSpawn` calls `spawnEnemy(type, 0)`: the enemy is first built at door 0. `hpScale = coopHealthScale()` (connected co-op players, min 1, else `test.healthScale`), `hp = maxHp = spec hp × hpScale`, `speed = spec + rnd(−6,6)`, `seed = rnd(0,2π)`, `walk = rnd(0,10)`. The generic `shootT` and `spawn .55` are overwritten by `hInitEnemy` and `hSpawn`. It also sets door 0's `timer .8` / `warn .35`, which Ringfall's door drawing ignores (no visible effect). Then `devEnemyTune(e)` (only when `dev.active`) and `roomEditorTrace`.
- `devEnemyTune` keeps the current hp fraction and rewrites `baseHp` (× `halo.bossHP/210` for the Zealot), `hpScale = test.healthScale`, `maxHp`, `speed` (× `enemy.speed`), `r` and `value`. The shield (`hShieldMax`) is not rescaled.
- The Dev "spawn enemy" button (6723-6731) in Ringfall calls `spawnEnemy` at a door directly, not `hSpawn`. So there is no `hSafe`, warmup is the generic .55, `halo.enemyCap` is ignored (limit 200), and the enemy gets no `hLeader`. Outside Ringfall, Halo types are refused with `Halo enemies require RINGFALL.`

### 13.2 Dev actions (`hDev`, 6238-6247)

Guarded by `dev.active && devSessionAllowed()` (`Start a local test first.`) and `isHalo()` (`Enter RINGFALL first.`). Temporarily forces `state.mode = 'play'`, then after the action runs `buildGrid()`, `devStatus('RINGFALL / <ACTION> applied.')`, and finally restores the mode, `hHUD()` and `devReadouts()`. Buttons are `devButton('halo-<id>')`, routed at 6691.

| id (button) | Effect |
|---|---|
| `equip` (EQUIP WEAPON, with the `#haloDevWeapon` select labelled `EQUIP ACTIVE SLOT`, options = `H_GUNS` names) | active slot = `hNewGun(select value)`, `p.fireT = 0` |
| `refill` (RESTORE + REFILL) | HP and shield full, `hHitT = 0`, grenades `[4,4]`, every gun: full magazine, reload/heat/lock/charge/fireT = 0 (burst not cleared) |
| `armor` (BREAK PLAYER SHIELD) | `hShield = 0`, HP full, `hHitT = 4` (so no regen for 4 s), `invuln = 0` |
| `shields` (STRIP ENEMY SHIELDS) | every enemy `hShield = 0`, `hRegenT = 4` |
| `relays` (CAPTURE ALL RELAYS) | all relays `captured`, `progress 1`, every rack unlocked. No score, shield refill, grenades, gun refill, notices or drops |
| `rally` (RALLY ALL MARINES) | every living Marine `saved`; `stats.marines` = saved count; `hMarines` updated; `checkSecret()`. No +25 HP |
| `hunters` / `zealot` / `extract` | `enemies = []`, `enemyBullets = []`, drops and grenades cleared, then `hHunters()` / `hBoss()` / `hExtract()`. Unlike a `startStage` start, relays are **not** captured and the rocket stays locked (no COMMS reveal or SHIELD field) |
| `squad` (CALL A SQUAD) | `hDrop(480,140,'patrol')` |
| `phase2` / `phase3` (BOSS PHASE 2/3) | living Zealot: `hPhase` 2/3, `hp = maxHp × (4 − phase)/3`, shield full, `hPhaseT 0`, `hAction 'advance'`, timer/recover/burst 0, `shootT 1`, `h.bossPhase` set, enemy bullets cleared. No reveal, notice or reinforcement drop |
| `finish` (COMPLETE MISSION) | `hFinish()` |

Stage shortcut buttons (`data-h-stage`): the Halo tab has `FULL MISSION` (relays), `HUNTER PAIR`, `SILENT JUDGMENT`, `EXTRACTION`; the Quick Test tab gets `RINGFALL`, `HUNTERS`, `HALO / ZEALOT` prepended. A click sets `dev.values['halo.startStage']` and calls `devStart('halo')` directly. It keeps every other dev value (unlike `hPractice`, which resets them).

Generic dev actions with Ringfall branches (6700-6712): `refill` also runs `hDev('refill')`; `clearAttacks` also clears `h.grenades`; `endArrivals` sets `h.spawnStopped = true` and clears `h.drops` (the **only** place `spawnStopped` becomes true); `finishRoom` calls `hFinish()`. `devLoadout` (6614) calls `hPlayerInit(p, true)` (full reset) and, under perk F only, sets gun levels from `test.weaponLevel`.

Dev readouts: weapon list (6812) per gun `{id, name, family:'Ringfall', active, level, ammo, magazine, reload, heat, lock, charge, cooldown (p.fireT), interval (null for plasma pistol), baseDamage, damage, damageMultiplier, damageBasis ('Per pellet' shotgun / 'Per strike' sword / 'Normal shot; overcharge uses separate damage' plasma pistol / 'Per projectile'), speed × shotSpeed, cadence ('Tap release / charge X.XX s' / 'Burst cycle' / 'Fire interval')}`; player rows `Health h / 100`, `Energy shield s / 75` (6830), `Grenades f / p`, `Melee cooldown` (6836).

### 13.3 Practice and the guide loadout picker

- `hGuide(open)` → `menuThemeGuide('halo', open)`. It opens only from the `title`, `featured`, `pause` or `help` modes and sets `state.mode = 'haloGuide'`. The `#haloGuide` overlay that `hSetup` creates empty is later filled by `menuBuildThemes` (8515-8528): header `FEATURED THEME MAP / HALO / RINGFALL`, title `RINGFALL`, intro and three rule cards, a `Controls + room rules` details block, the `Starting weapons` details block (`#menuHaloLoadout`, selects `#haloPrimary` / `#haloSecondary`, defaults `assault` / `plasmaPistol`), and the footer button `START PRACTICE →`.
- Status line and visibility: from title/featured, `Solo practice. Scores and records are not saved.` with Start and the loadout picker shown. From pause: `Room guide. Return to your current run when ready.` From help: `Room guide. Open a practice run from the main menu.` Start and the loadout picker are hidden in both of those.
- `menuStartPractice('halo')` → `hPractice('relays', #haloPrimary, #haloSecondary)`: `devBuiltIn('default')` (reset all dev values), then `test.room = 'halo'`, `test.lives = 5`, `test.weapon = 'blaster'`, `halo.startStage`, `halo.primary`, `halo.secondary`, then `devStart('halo')`, whose wrapper (7325) enters immersive mode. `menuRestart` repeats the same practice. Practice runs need `devSessionAllowed()` (not in online co-op).

### 13.4 Small behaviours not stated above

- Off-screen markers (7278-7302): Hunters and the Zealot are in `ARCADE_MARKER_TYPES`, so they always get a pink `!` marker when off-screen, even while cloaked. Any enemy gets one when 3 or fewer remain. This leaks a cloaked Zealot's position. With the fixed 960×560 arena this is rare, because the whole arena is normally on screen.
- Enemy health bars (`hDrawActor`): 32×3 HP bar `#b1bf80` (`#e9c279` while panicking) at `r+14` above, shield bar 32×2 `#91d4f5` above that when `hShieldMax > 0`.
- The initial notice `BREAK THEIR SHIELDS. BREAK THEIR FORMATION.` and the returning `MISSION COMPLETE / CHOOSE A DOOR` are assigned directly in `hInit`, so unlike `hSetNotice` they never reach `#a11yStatus`.
- `hStep`'s early return on `h.ready > 0` also pauses the extraction timer, relay capture, the healing field, Marine rally/follow/fire, drops and supplies during every stage-change pause (2 s Hunters/Zealot, 1.4 s extraction).
- Every enemy-grenade blast and fuel-rod blast is `hostile`: it damages all living players inside `r + q.r` for the flat damage (no falloff) and every Marine for 1 HP, but never enemies.
- A rocket that meets a Marine first still explodes (the rocket branch is checked before the Marine branch), so the Marine takes the blast's 1 HP and nearby enemies take rocket damage.
- `clearWave` (from `hFinish`) also empties `bullets`, so player shots in flight vanish at extraction.

### 13.5 Spot checks performed (all matched the code unless corrected above)

`H_SPECS` rows; all 10 `H_GUNS` rows; cover boxes; relay, Marine, rack, Hunter, Zealot and drop positions; capture 43 / contest 75 / 4 s; evac 85 / 12 s; shield 75, regen 24 ×1.35, delay 4; plasma ×2.8 / kinetic ×.7; Hunter ×3.4 / ×.12 / blast ×.6; Jackal ×1.7 at `front ≤ .15`; precision ×2; melee back ×3 at `front < −.25`; blast-vs-shield `×1.4` / `max(.3d, d − eaten/1.4)`; needle 7 / 2.2 s / 30 r72; Zealot clamp and phase change (1.7 s, `shootT 1.8`, drops at 170/790,130); dash 470 (×.7 Hunter), recover 1.5/1.05, `shootT` 1.3/2.7; snipe 900/38/4.3/.4; fuel 185/30/4.8/1.3, blast r62; volley 5/2/3 and gaps 3.8/3.2/2.8; enemy grenade 36/r68/fuse 2, `7 + rand×3`; player grenade 310 / .65 / 1.6 / 86, frag 28 / sticky 40; self blast `min(40, dmg)`; panic 210 / 4.5 s; loot 45% / 35% / 9%, rack cap 24, 35 s; supplies 14 / 20, medkit +40 and ttl 30; rally +25 within 30; healing 12 HP/s within 65; secret 3 hits / 180 s / Marines ≥ 80 HP; all 56 literal `halo.*` dev fields (default, range, step, label).
