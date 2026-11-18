# Records: rebuild reference

> **Obsolete parts (decision 0016, 2026-11-18):** the online account, Google sign-in, sync and the leaderboard are
> gone from the game. Records stay on the device; the rest of this spec still describes them.

Legacy source: `legacy/js/game.js` 4230-4545 (records core), 8368-8458 (contestant pass), 8614-8624 (records screen rebuild), plus the hooks listed in section 11. Markup: `legacy/index.html` 110-121. Styles: `legacy/css/records.css` (7 lines, linked from `<body>`, so it is last in the cascade) and the runtime menu CSS in game.js 7859-7881, 7963, 7968, 8173-8217.

## 1. Purpose

Lifetime player records that only ever grow: counters, a prize shelf, room and secret discoveries, and 12 achievements. They are kept per browser and optionally synced to an online account (Google sign-in) with a solo and a co-op team leaderboard.
It also drives the title screen's "Contestant pass" (a summary card plus one rotating line of host patter) and the "ACHIEVEMENT UNLOCKED" toast.
Only real runs count. Practice, Dev Mode, room-editor tests and the title demo record nothing.

## 2. Line index

| Sub-feature | Legacy lines |
|---|---|
| Header comment, `RECORD_SUM`, `RECORD_MAX` | 4230-4233 |
| `RECORD_KEY='bmbp-records-v1'` | 4234 |
| `recordUUID` (randomUUID with a getRandomValues fallback) | 4235 |
| `recordIdOK` (UUID v1-5 regex) | 4236 |
| `recordNumber` (floor and clamp to 0..9e12) | 4237 |
| `recordAwards`: the 12 achievements (verbatim data) | 4238-4251 |
| `recordEmpty`, `recordClean`, `recordMerge` | 4252-4259 |
| `records` singleton (in-memory state) | 4260 |
| Team runs: comment, `RECORD_TEAM_LIMIT=40`, `recordTeamClean`, `recordTeamMerge`, `recordTeamRun` | 4261-4289 |
| `recordRead`, `recordPersist` (localStorage) | 4290-4304 |
| `recordOwner`, `recordStream`, `recordTotals` | 4305-4321 |
| Run tracking: `recordRunProgress`, `recordBegin`, `recordPlayer`, `recordBump`, `recordTeamSet`, `recordAlive` | 4322-4336 |
| `recordCheckpoint` (per-run delta commit, award unlock, toast) | 4337-4358 |
| `recordObserveClient` (co-op guest) | 4359-4363 |
| `recordDuration`, `recordStatus`, `recordRenderAccount` | 4364-4374 |
| `recordRender` (stats, prize shelf, achievements, tabs) | 4375-4390 |
| `openRecords`, `closeRecords` | 4391-4403 |
| Cloud: `recordInit` (config, client, auth listener) | 4404-4418 |
| `recordAuth` (sign-in and sign-out transitions) | 4419-4429 |
| `recordFetchDevices`, `recordSync` | 4430-4469 |
| `recordLogin` (Google OAuth), `recordLogout` | 4470-4482 |
| `recordSaveProfile`, `recordJoinBoard` | 4483-4496 |
| `recordBoard` (leaderboard) | 4497-4518 |
| `recordSetup` (buttons, toast, handlers, timers, page events) | 4519-4545 |
| Records overlay markup | index.html 110-121 |
| Records styles | css/records.css 1-7; game.js 7859-7881 (menu skin), 7963 and 7968 (narrow screens) |
| Contestant pass: `GOOGLE_MARK` svg (verbatim) | 8370-8374 |
| `PASS_QUIPS` (verbatim) | 8375-8389 |
| `passRemaining`, `passFacts` | 8390-8408 |
| `passSpotlights` (weights and lines, verbatim) | 8409-8428 |
| `menuPassChoice`, `menuPassCard`, `menuPassSync` | 8429-8458 |
| Pass card placement on the title menu | 8477-8480 |
| Pass and Google-button styles | game.js 8173-8217 |
| Spotlight rotation counter (`menuUI.spot`) | 8235 (init 0), 8707 (increment) |
| Records screen rebuild into the menu skin (`menuBuildRecords`) | 8614-8624 |
| Launch buttons relabelled: title 8477, pause 8558-8561, end 8668-8669 | |
| Prize shelf icons (`ICONS`, `prizePalette`, `prizePixels`, 16x16 normalisation) | 292-316 |
| `PRIZES` table | 283-290 |
| Legacy best-score save (`bmbp-tv-v1`, `best`) | 25-26, 32 |

## 3. Mechanics

### 3.1 Data model

A **Progress** object has 5 sections. `recordClean` always outputs every allowed key, in this order, with a number:

| Section | Keys (order) | Cap per key | Meaning |
|---|---|---|---|
| `stats` | `RECORD_SUM`: runs, wins, aliveMs, deaths, kills, shots, pickups, wipes, vehicles, gifts, continues, prizeValue, winnings, distance; then `RECORD_MAX`: bestSolo, bestCoop, longestLifeMs, bestChain | 9e12 | counters (SUM) and bests (MAX) |
| `prizes` | `Object.keys(PRIZES)`: toaster, tv, dvd, phone, dishwasher, fridge, hotTub, mower, couch, knives, car, gift | 9e12 | count taken home per prize type |
| `rooms` | `Object.keys(ROOMS)` then `Object.keys(SECRETS)` at call time: 19 rooms (powder, haunted, paint, drift, train, robotron, tilt, money, motor, dead, rotor, cross, furnace, gauntlet, geometry, last, vault, house, then halo, added at 5784) and 18 secrets (fusebox, lostfound, backlot, observatory, mailcar, sanctuary, coinreturn, relicvault, fanclub, garage, coldstore, hangar, offcamera, coldfeed, sponsors, goldroom, winners, then reclaimer, added at 5785) | 1 | 1 = cleared (`finishRoom`) |
| `secrets` | `Object.keys(SECRETS)` (18) | 1 | 1 = secret room entered |
| `achievements` | the 12 award ids | 1 | 1 = unlocked |

- `recordNumber(n)` returns `Number.isFinite(n) ? floor(clamp(n,0,9e12)) : 0`. Strings, booleans and null become 0.
- `recordClean(v)` builds a fresh empty object and copies only allowed keys through `recordNumber`, capped at 1 for rooms, secrets and achievements. Unknown keys are dropped. A non-object gives an empty Progress.
- `recordMerge(a,b)` cleans both, then takes the max per key in every section (this is the retry-safe merge for one stream).
- `recordEmpty()` has every stats key at 0 and empty `prizes`, `rooms`, `secrets` and `achievements` objects.

**Streams (device rows).** `records.rows` is `{ [streamUUID]: { owner: 'guest' | userUUID, progress: Progress } }`. Each stream's counters only grow. Totals are **the max per stream, then the sum across streams**:
- `recordTotals(owner)` looks at rows with `row.owner===owner`. It sums the `RECORD_SUM` stats and the prizes, takes the max of the `RECORD_MAX` stats, and takes the max of rooms, secrets and achievements. The result goes through `recordClean`.
- `recordOwner()` is `records.user?.id || 'guest'`.
- `recordStream()` reuses `records.streams[owner]` if that row still exists and has the same owner. Otherwise it creates a new UUID with an empty Progress row. **`records.streams` is never saved**, so every page session that records anything gets a new stream. This is deliberate, because two tabs never write the same stream.

**Team runs.** `records.teams` is `{ [runUUID]: { score, seats, won } }`, holding at most 40 entries.
- `recordTeamClean` stops after 40 accepted entries and skips invalid ids and non-objects. It sets `score=recordNumber(score)`, `seats=floor(clamp(recordNumber(seats),2,4))` and `won=!!won`, and keeps an entry only if `score>0`.
- `recordTeamMerge(a,b)` works per id: the max score, the max seats and `won` ORed. It then deletes the oldest keys, by insertion order, beyond 40.

### 3.2 Local persistence

- `recordRead()` parses `localStorage['bmbp-records-v1']`, which defaults to `'{}'`. It returns silently unless `version===1` and `rows` is an object.
  - `records.teams = recordTeamMerge(records.teams, saved.teams)`.
  - For each saved row with a valid id, a valid owner (`'guest'` or a valid UUID) and an object value: `owner = (memory owner exists and is not 'guest') ? memory owner : saved owner`, and `progress = recordMerge(memory progress, saved progress)`.
  - Rows are never removed. On an exception it sets `records.storageOK=false`.
- `recordPersist()` calls `recordRead()` first, which merges other tabs, then writes `{version:1, rows, teams}`. It sets `storageOK=true`, or `false` if the write throws.
- A `storage` event for the key runs `recordRead()`, then `recordRender()` if the records screen is open.

### 3.3 Run tracking

**Start.** `resetRun(demo)` (1031) runs `recordCheckpoint()`, then `records.run=null`, rebuilds `state` and `p`, and finally, if `!demo`, runs `recordBegin()`:
1. If `geoPractice || dev.active || roomEditor.test`, it sets `records.run=null` and `p.record=null` and returns. Nothing is recorded: Geometry practice, all Dev Mode tests including theme-room practice (which starts through `devStart`, then `devActivate`), and room-editor tests.
2. It sets `p.record = recordRunProgress()`, an empty Progress with `stats.runs=1`, and `p.lifeMs=0`.
3. It sets `state.recordId = recordUUID()` and `state.recordMode = (coop.starting || coop.role==='host') ? 'coop' : 'solo'`, and `state.teamSeats=0`.
4. It sets `records.run = coop.role==='client' ? null : { id: state.recordId, device: recordStream(), last: recordEmpty() }`.
5. If `records.run` exists, it runs `recordCheckpoint()` straight away. That records `runs +1`, so abandoned runs still count as shows started.

Co-op host: `coopMakePlayers` (3960-3964) sets `state.recordMode='coop'`, gives every player a fresh `record: recordRunProgress()` with `lifeMs:0`, and sets `state.teamSeats = coop.players.length` (the connected players, 2-4). The host's first checkpoint already counted `runs:1`, and the fresh record also has `runs:1`, so the baseline stops a double count.

**Counting (only while `state.mode==='play'` and the target player has a `record`).** `recordBump(key,n=1,q=p)` adds `n` to `q.record.stats[key]`. In co-op the host runs each player's update inside `coopWith(q)`, so `p` is that player.

| Stat | Where | Amount and condition |
|---|---|---|
| shots | fire functions 1382, 1406, 1411, 1740, 4822, 5618, 5966 | +1 per shot fired. All but 5966 (Halo) sit behind `!demo`; the demo never counts anyway, because `recordBump` needs mode `'play'` |
| kills | `creditEnemy` 2782 | +1 to `recordPlayer(e.creditPid ?? p.pid ?? 0)`, unless `e.claimable` (a wreck you can board). `creditPid` is the damaging bullet's owner (1269, 2110) |
| bestChain | `creditEnemy` 2783 | every connected player: `max(bestChain, state.chain)` (shared) |
| vehicles | `boardVehicle` 2808 | +1 per vehicle boarded. Boarding also calls `creditEnemy`, but a claimable enemy gives no kill |
| deaths | `hitPlayer` 1331 | +1 on losing a life, and `p.lifeMs=0` |
| wipes | `detonateWipe` 1139 | +1 per screen wipe |
| pickups | `collect` 1227, `gCollect` 4788 | +1 per item collected (cash, gold, weapons, prizes and so on) |
| prizes[type], prizeValue | `collect` 1227 | if `PRIZES[type]`: `prizes[type]+1` and `prizeValue += prizePayout(value)`, which includes the player's prize-value bonus |
| gifts | sponsor gift choice 2832 | +1 |
| distance | `updatePlayer` 2863 | + the pixels actually moved this step (`hypot` of the position change after clamping; includes rolls and vehicles; `coopMoveHost` for remote players on the host) |
| aliveMs, longestLifeMs | `recordAlive(dt)` at 2862 | see below |
| rooms[id] | `finishRoom` 2626 via `recordTeamSet` | =1 for every connected player (shared) |
| secrets[id] | `enterCircuitRoom` 2605 via `recordTeamSet` | =1 for every connected player on entering a secret room |

- `recordTeamSet(section,key)` returns unless the mode is `'play'`. It sets `q.record[section][key]=1` for each connected co-op player, or for just `p` in solo.
- `recordAlive(dt)` skips unless the mode is `'play'`, `p.record` exists, `p.deadT<=0` and `state.lives>0`. It adds `dt*1000` ms to `p.lifeMs` and to `aliveMs`, then sets `longestLifeMs = max(longestLifeMs, p.lifeMs)`.
  - It runs only when `updatePlayer` runs (3089-3108), so time alive does **not** include the room entrance animation, the room briefing card, hit-freeze frames, `phase==='transition'`, the respawn wait or any menu.
  - `p.lifeMs` resets only on death (1331) and at `recordBegin`. It survives room changes and continues.
- Values set only at checkpoint time: `winnings = state.score`, `bestSolo` or `bestCoop` (by `state.recordMode`) `= state.score`, `continues = state.usedContinues`, and `wins = state.win ? 1 : 0`.

### 3.4 Checkpoint: `recordCheckpoint()`, in order

1. Return if `dev.active || state.devTest`.
2. Return if `!records.run`, `!state.recordId` or `state.recordId !== records.run.id`.
3. `q = coop.running ? coopLocal() : p`. Return if `!q.record`.
4. `recordRead()`. `row = records.rows[records.run.device]`, and return if it is missing.
5. `now = recordClean(q.record)` (this floors the float aliveMs and distance). Override `now.stats.winnings`, `now.stats[bestSolo|bestCoop]`, `continues` and `wins` as in 3.3. `before = records.run.last`.
6. For each SUM key: `row += max(0, now - before)`. For each MAX key: `row = max(row, now)`. For each prize: `row += max(0, now - before)`. For rooms and secrets: `row = max(row, now)`. The per-run baseline makes repeated checkpoints, continues and repeated endings idempotent.
7. `records.run.last = recordMerge(before, now)`.
8. If `state.mode==='end'`, run `recordTeamRun()`. That needs `recordMode==='coop'`, `teamSeats>=2`, a valid `recordId` and `score>0`, and then does `records.teams = recordTeamMerge(records.teams, {[recordId]: {score, seats: teamSeats, won: !!state.win}})`.
9. `total = recordTotals(row.owner)`. For each award in order, where `!total.achievements[id]` and `award.value(total) >= goal`: set `row.progress.achievements[id]=1` and add its name to `unlocked`.
10. `recordPersist()`.
11. If there is anything in `unlocked` and `state.mode==='play'`: set the toast `#recordToast` innerHTML to `'<b>ACHIEVEMENT UNLOCKED</b>' + escapeHTML(unlocked[0]) + (n>1 ? ' + '+(n-1)+' more' : '')`, show it, and hide it after **4500 ms**. `records.toastTimer` is reset each time.

When checkpoints happen:
- `recordBegin`, and `resetRun` (the end of every run and every restart).
- `endRun` (1332): `state.mode='end'` is set **before** the checkpoint, then `recordSync()` runs.
- Opening records, switching a records tab, `recordLogin`, `recordLogout`, `recordAuth`, `recordSync`.
- Entering Geometry practice (925), `coopDisconnect` (3948), `devActivate` (6580), room-editor test start (9183).
- Every **5000 ms** (a wall-clock `setInterval`, which also re-renders if the screen is open).
- On `pagehide` (followed by persist), and on `visibilitychange` to hidden (followed by sync).

### 3.5 Co-op guest (client)

- The guest's own `resetRun(false)` (from `coopBeginClient` 3974) runs `recordBegin`, which sets `records.run=null` because the role is client.
- The host sends each player's `record` in snapshots: every 10th play snapshot, in every full snapshot and in every non-play snapshot (4003-4004). Otherwise the field is left out, and the guest keeps its old copy (4115).
- `state` (including `recordId`, `recordMode`, `teamSeats`, `score`, `usedContinues` and `win`) is copied from the host's world.
- `recordObserveClient()` runs after each snapshot (4128). It returns unless `recordId` is valid and `coopLocal().record` exists.
  - It opens `records.run = {id: recordId, device: recordStream(), last: empty}` when the run changes.
  - When the mode is `'end'`, with key `recordId + ':' + usedContinues` and only once per key, it runs `recordCheckpoint()` and then `recordSync()`.
  - The 5 s interval also checkpoints a guest mid-run.
- So each guest saves their own kills, shots, pickups, deaths and life time, plus the shared winnings, rooms, secrets, chain and team run under the host's `recordId`. "Every contestant who played it sends their own membership."

### 3.6 Awards (all 12, in order; `value(r)` reads the owner totals)

| id | Name | Detail (verbatim) | Goal | value(r) |
|---|---|---|---|---|
| firstPrize | A fabulous prize! | Pick up your first merchandise prize. | 1 | sum of all `prizes` |
| toast | Breakfast club | Take home 10 toasters. | 10 | `prizes.toaster` |
| car | A brand new car! | Find the rare car prize. | 1 | `prizes.car` |
| home | House furnished | Collect a dishwasher, fridge, and couch. | 3 | how many of dishwasher, fridge and couch are >0 |
| collector | Everything must go | Find all 12 merchandise prizes. | 12 | how many prize types are >0 (needs `gift` "Mystery prize", weight 0, so `pickPrize` never rolls it. It comes only from the Vault bonus room (5 per visit, `startVault` 1110-1127), secret lounges (18 per lounge, `startSecretPrizes` 2638-2640) and the House's death drop (5 of 15 pickups, 3153)) |
| kills | Ratings through the roof | Kill 1,000 enemies. | 1000 | `stats.kills` |
| deaths | Still under warranty | Lose 25 lives. Keep coming back. | 25 | `stats.deaths` |
| airtime | Regular programming | Spend 30 minutes alive on air. | 1800000 | `stats.aliveMs` |
| survivor | Uninterrupted broadcast | Stay alive for 3 minutes in one life. | 180000 | `stats.longestLifeMs` |
| secret | Backstage pass | Discover 3 different secret rooms. | 3 | how many `secrets` are truthy (any of the 18) |
| driver | Company car | Board 10 enemy vehicles. | 10 | `stats.vehicles` |
| winner | You broke the bank | Cash out after beating the House. | 1 | `stats.wins` |

An award counts as done if `achievements[id]` is set **or** `value >= goal`. The records screen and the pass both use this rule, so a goal reached by merging cloud rows shows as unlocked before any checkpoint flags it.

### 3.7 Records screen

- **`openRecords()`** is allowed only from the modes title, pause, end and play.
  1. `recordCheckpoint()`, then set `returnMode = state.mode` and `focus = document.activeElement`.
  2. A co-op guest sets `coop.localMenu='records'`, and play goes on for the team.
  3. `state.mode='records'`, `clearInputs()`, `audio.stopVoice()`, `setOverlay('recordsOverlay')` (music stops, because it plays only in `'play'`), `recordRender()`, and focus goes to `#recordsClose`.
  4. `recordSync()`. If the tab is the leaderboard, also `recordBoard()`.
- **`closeRecords()`**
  - A co-op guest sets `coop.localMenu = returnMode==='pause' ? 'pause' : null` and `state.mode = coop.remoteMode==='end' ? 'end' : returnMode`. Otherwise `state.mode = returnMode`.
  - Then `clearInputs()` and `setOverlay` for title, pause or end (none for play). Focus goes back to the saved element if it is still connected, otherwise to the canvas. Then `updateHUD(true)`.
- **Tabs** are held in `records.tab`, which starts as `'stats'`, persists in memory, and is not reset on reopen: stats, prizes, achievements, leaderboard, account. The account tab is added by `menuBuildRecords`.
  - Clicking a tab runs `recordCheckpoint()`, sets the tab, runs `recordRender()`, and runs `recordBoard()` for the leaderboard. The body scrolls to the top.
  - Each tab button has `aria-pressed` set, and the matching panel is `hidden` when not selected.
- **`recordRender()`** runs `recordRead()` and `recordRenderAccount()`, then `data = recordTotals()`.
  - The stats, prizes and achievements HTML is rebuilt only when `JSON.stringify(data)` changes (`records.renderSignature`).
  - Tab visibility, the account-tab attention flag and the footnote update on every call.
  - Stats hero, 4 tiles: TIME ALIVE `recordDuration(aliveMs)`, TIMES KILLED `deaths`, ENEMIES KILLED `kills`, PRIZE TYPES `types>0 + ' / 12'`.
  - Groups, 4 sections of label and value; see section 5.
  - "Levels cleared" = the route rooms in `rooms`, over 9. "Secrets discovered" = the route rooms whose `ROOMS[id].secret` is in `secrets`, over 9.
  - `recordDuration(ms)`: `s=floor(ms/1000)`, `h=floor(s/3600)`. If `h` is non-zero, `h+'h '+floor(s%3600/60)+'m'`; otherwise `floor(s/60)+'m '+(s%60)+'s'`.
  - Numbers use `floor(v).toLocaleString('en-US')`, and money uses `money()`, which is `'$'+floor(n).toLocaleString('en-US')`.
- **Prize shelf**: one card per `PRIZES` entry, in table order.
  - Contents: the icon `ICONS[key].toDataURL()` (16x16 shown at 64x64), the name, `money(value)+' each'`, the tag `RARE · 1% OF PRIZE DROPS` if rare (car only), and `N COLLECTED` or `NOT FOUND YET`.
  - Card classes: `rare`, `uncollected`.
- **Achievements**: one card per award. Shows the name, the detail, `<progress max=goal value=min(goal,value)>`, and either `UNLOCKED` or `min(100, floor(value/goal*100)) + '% COMPLETE'`. Class `unlocked`.
- **Account panel** (`recordRenderAccount`):
  - Identity: `profile.arcade_name` or `SIGNED-IN CONTESTANT` when signed in, otherwise `LOCAL CONTESTANT`.
  - Sync line: `records.status`, or the storage-unavailable text.
  - The Google button is hidden when signed in, and disabled when there is no client or while busy.
  - Sign out is hidden when signed out, and disabled while busy.
  - Retry shows only when `records.error` is set. The profile form shows only when signed in.
  - The privacy line has 3 variants.
  - It also calls `menuPassSync()`.

### 3.8 Leaderboard: `recordBoard()`

1. `request = ++records.boardRequest`. Mode comes from `#recordBoardMode` (`'solo'|'coop'`). Clear the rows, set the column header to `TEAM` or `CONTESTANT`, and set the note text.
2. `#recordBoardJoin` shows only if signed in, a profile exists and `!profile.listed`.
3. With no client (offline copy or cloud disabled):
   - Status: "not connected" text.
   - If the local `bestCoop` or `bestSolo` for the owner is above 0, one row: `— | YOUR TEAM · THIS DEVICE` or `YOU · THIS DEVICE` `| money(best)`.
   - Return.
4. Otherwise set the status to "Tuning in…" and `rpc('bmbp_leaderboard', {board: mode})`.
   - Stale responses are dropped by `request` id.
   - Rows are shown as `rank` (`recordNumber`), `escapeHTML(arcade_name)` plus `' · YOU'` when `is_you`, and `money(recordNumber(score))`. A row with `is_you` gets the class `record-me`.
   - Status: "Top 50 …" or the empty-board text. On error, the unavailable text.
- It runs on opening records while that tab is showing, on a tab click, on Refresh, on a mode change, after a profile save (while that tab is showing) and after joining the board.

### 3.9 Cloud sync (optional)

**Init** (`recordInit`, runs once, memoised in `records.initPromise`, and reset on failure so it can be retried):
1. With `location.protocol==='file:'`, set the offline-copy status and stop.
2. `fetch('/cloud-config.json', {cache:'no-store', signal: AbortSignal.timeout(8000)})`. Not ok means an error. The JSON is `{enabled:boolean, url?:string, key?:string}`. With `!enabled`, set the "not connected" status and stop.
3. `const {createClient} = await import('/cloud-client.js')`. This is a Supabase JS client ESM that is **not in this repo** and is hosted with the live game.
4. `records.client = createClient(url, key, {auth: {flowType:'pkce', detectSessionInUrl:true, persistSession:true, autoRefreshToken:true}, global: {fetch: (u,o={}) => fetch(u, {...o, signal: o.signal || AbortSignal.timeout(12000)})}})`.
5. `onAuthStateChange((_e, session) => setTimeout(() => recordAuth(session), 0))`.
6. `getSession()`. An error throws. Then `await recordAuth(data.session)`.
7. If the URL has a `?code=` parameter, remove it with `history.replaceState` and keep the path, other query and hash.
8. `catch`: set the "Could not connect…" error status and `initPromise=null`.

**Auth transition** (`recordAuth(session)`):
- If the user id did not change, return. Signed out means `recordRenderAccount()` only.
- Otherwise: `recordCheckpoint()`, `records.epoch++`, `user=session.user`, `profile=null`, `acks={}`.
- **Signed in**:
  1. `recordRead()`, then **every row with owner `'guest'` is given to the user** (silently, including guest progress from anyone who used this browser). Then `recordPersist()`.
  2. Status "Signed in · syncing…", then `await recordSync()`.
  3. If `sessionStorage['bmbp-open-record']` is set, remove it, and open records if `state.mode==='title'`.
- **Signed out**: status "Signed out · new runs save as a local contestant." Rows keep the user as owner, so the local totals now show only guest rows.
- Re-render if the records screen is open.

**Sync** (`recordSync`) needs a client, a user and `!busy`. There is no queue: a call while busy is dropped.
1. `busy=true`, `recordRenderAccount()`. Capture `epoch` and `owner`.
2. `recordCheckpoint()`.
3. In parallel:
   - `recordFetchDevices(owner)`: pages of 500 from `bmbp_devices`, `select('device_id,progress').eq('player_id',owner).order('device_id').range(offset, offset+499)`, until a page has fewer than 500 rows.
   - `from('bmbp_players').select('arcade_name,listed').eq('id',owner)`.
4. On any error, throw. If the epoch changed, return.
5. For each remote row with a valid `device_id`:
   - `clean = recordClean(progress)`
   - `acks[id] = JSON.stringify(clean)`
   - `rows[id] = {owner, progress: recordMerge(local, clean)}`
6. `profile = profiles[0] || null`.
7. For each local row owned by `owner`, in order: `payload = recordClean(progress)`, and skip if `JSON.stringify(payload) === acks[id]`. Otherwise:
   - `rpc('bmbp_save_progress', {expected_player: owner, device: id, progress: payload})`, and throw on error.
   - `rows[id].progress = recordMerge(local, data)` and `acks[id] = JSON.stringify(recordClean(data))`.
   - Check the epoch between calls.
8. For each team entry: skip if `teamAcks[id] === JSON.stringify(entry)`. Otherwise `rpc('bmbp_save_team_run', {expected_player: owner, run: id, score, players: seats, won})`, throw on error, and set `teamAcks[id]=signature`. `teamAcks` is in memory only, so every team run is sent again once per page load.
9. With no profile row, set a **local** default `{arcade_name: 'CONTESTANT ' + owner.slice(0,4).toUpperCase(), listed: false}`. It is not saved to the server.
10. Fill `#recordName` and `#recordPublic` unless they have focus.
11. `recordPersist()`, then the status "Cloud record synced…".
- `catch`: if the epoch is the same, set the "Sync is waiting…" error status.
- `finally`: `busy=false`, `recordRenderAccount()`, re-render if open. If the epoch changed and a user is signed in, run `recordSync()` again.

**When sync runs**:
- Every **30000 ms**, on opening records, at `endRun`, at a guest's end, on `visibilitychange` to hidden, on sign-in, and on sign-out.
- On `online`: sync if a client exists, otherwise `recordInit()`. Retry does the same.

**Sign-in** (`recordLogin`):
1. `recordCheckpoint()` and `recordPersist()`.
2. `sessionStorage['bmbp-open-record']='1'`.
3. `signInWithOAuth({provider:'google', options: {redirectTo: location.origin + location.pathname, scopes: 'openid email profile'}})`.

The page then leaves for Google, so the current run ends. The privacy line says so. Errors set the "did not start" status.

**Sign-out** (`recordLogout`): `recordCheckpoint()`, `await recordSync()`, then `auth.signOut({scope:'local'})`. An error sets the status. Otherwise `recordAuth(null)`.

**Profile** (`recordSaveProfile`, form submit, `preventDefault`):
- Needs a user and a client.
- `name = trim(#recordName)` must match `/^[A-Za-z0-9 _.-]{2,20}$/`, otherwise an error status.
- `rpc('bmbp_set_profile', {expected_player: userId, arcade_name: name, listed: #recordPublic.checked})`, ignored if the epoch changed.
- On success, `profile = data` (one object with `arcade_name` and `listed`), a status, `recordRender()`, and the board if its tab is showing.

**Join board** (`recordJoinBoard`): `rpc('bmbp_set_profile', {expected_player, arcade_name: profile.arcade_name, listed: true})`. This may save the local default name "CONTESTANT XXXX". Then a status, a render and the board.

### 3.10 Contestant pass (title menu card, 8368-8458)

- **`passFacts()`**: `recordRead()`, then `data = recordTotals()`, and:
  - `best = max(bestSolo, bestCoop)`
  - `levels` = route rooms cleared
  - `secrets` = route secrets found
  - `prizeTypes` = types with a count above 0
  - `missing` = names of uncollected prizes
  - `awards` = how many are done
  - `next` = the open award (not flagged and value below goal) with the **highest value/goal ratio**. Values are capped at the goal.
- **`passSpotlights(f)`** builds every line that applies, sorted by weight from high to low (table in 4.3).
- **`menuPassChoice()`**: `top = the first min(3, n)`, and `spot = top[(menuUI.spot || 0) % top.length]`.
- **`menuUI.spot`** is incremented in `menuSync('titleOverlay')` (8707) each time the title overlay is shown. `setOverlay` is wrapped twice, at 8815 and 9349, and both wrappers call `menuSync`, so in practice it goes up by **2** per title visit and by 1 on the first show (the 9349 wrapper does not exist yet at that point).
- **`menuPassSync()`** runs on every title visit and on every `recordRenderAccount()`.
  - Name, as in the identity rule.
  - State label:
    - signed in: `SAVED TO YOUR ACCOUNT`, with the card class `pass-saved`, which colours it green
    - a client exists but signed out: `NOT SAVED / THIS DEVICE ONLY`
    - no client: `SAVED IN THIS BROWSER`
  - 4 stats: BEST SHOW `money(best)`, TAKEDOWNS `kills`, CIRCUIT `levels/9`, AWARDS `n/12`.
  - `#showSignIn` ("Continue with Google" with `GOOGLE_MARK`; calls `recordLogin`) shows only when there is a client and nobody is signed in. It is disabled while busy. **In that case the spotlight is hidden.**
  - Otherwise the spotlight shows the kicker and line. The meter shows only if `goal` is set, with width `max(3, min(100, round(now/goal*100)))%`.

## 4. Data tables

### 4.1 PRIZES (283-290); icons in 292-316

| key | name | value | weight | rare |
|---|---|---|---|---|
| toaster | Toaster | 1000 | 22 | |
| tv | Color TV | 2500 | 12 | |
| dvd | DVD player | 1250 | 12 | |
| phone | Smart phone | 1800 | 8 | |
| dishwasher | Dishwasher | 2200 | 7 | |
| fridge | Fridge | 3000 | 6 | |
| hotTub | Hot tub | 7500 | 3 | |
| mower | Lawn mower | 2000 | 7 | |
| couch | Couch | 2800 | 9 | |
| knives | Steak knives | 750 | 13 | |
| car | Car | 20000 | 1 | yes |
| gift | Mystery prize | 5000 | 0 | |

Weights sum to 100, so the car's "1% OF PRIZE DROPS" is exact for `pickPrize`.

The circuit route (7448): money, motor, dead, rotor, cross, furnace, last, vault, house. Their secrets are fanclub, garage, coldstore, hangar, offcamera, coldfeed, sponsors, goldroom and winners.

### 4.2 PASS_QUIPS (8376-8388, verbatim)

| award | quip |
|---|---|
| firstPrize | One prize. Any prize. That shelf is embarrassingly empty. |
| toast | The bread aisle has noticed you, and it is not comfortable. |
| car | One car exists out there. One. Accounting still weeps about it. |
| home | Furnish the place. Your guests are sitting on the floor. |
| collector | Twelve prizes, one shelf. The warehouse wants its floor back. |
| kills | The ratings adore this. Our insurer has stopped returning calls. |
| deaths | Wardrobe has given up learning your measurements. |
| airtime | Screen time sells sponsorships. Stay on the air. |
| survivor | Three untouched minutes. The medics get bored, and that is the dream. |
| secret | Some of these doors are only pretending to be walls. |
| driver | Board them, do not just wreck them. Motor pool keeps receipts. |
| winner | Beat the House once and the whole circuit was worth it. |

`passRemaining(award, value)`: `left = max(0, goal - value)`. For airtime and survivor it gives `recordDuration(left)`, otherwise `left.toLocaleString('en-US')`, followed by `' to go'`.

### 4.3 Spotlights (8410-8428): condition, weight, kicker, line, meter (now/goal)

| Condition | Weight | Kicker | Line | Meter |
|---|---|---|---|---|
| `!runs` | 100 | No shows on record | Zero shows, zero scars, zero excuses. The audience is warmed up and slightly feral. | none |
| `next && next.value>0` | 86 if ratio >= .5, else 52 | `'Almost: '+award.name` | `passRemaining(...)+'. '+PASS_QUIPS[id]` | value/goal |
| `prizeTypes===11` | 92 | One prize short | `'Everything but the '+missing[0]+'. It is in the warehouse. It is waiting. It knows.'` | 11/12 |
| `prizeTypes===12` | 64 | Prize shelf complete | All twelve prizes on one shelf. Management has questions and no answers. | 12/12 |
| signed in, profile exists, `!listed`, `best>0` | 74 | Your scores are private | The leaderboard does not know you exist. Add your name in Player records and take your place on it. | none |
| `bestCoop>0` | 30 | `'Team best: '+money(bestCoop)` | Your best team show. The board keeps one row per team and names everyone who was there. | none |
| `wins>0` | 72 | `'You broke the bank'+(wins>1?' x'+n(wins):'')` | `'The House paid out'+(wins>1?' '+n(wins)+' times':'')+'. Legal has asked you, politely, to stop.'` | none |
| else, if `runs>=3` | 58 | The House is undefeated | `n(runs)+' shows in and it has not paid out once. It sent a fruit basket.'` | levels/9 |
| `secrets>0 && secrets<9` | 40 | `'Backstage: '+secrets+' of 9 secrets'` | The rest of those doors are still pretending to be walls. | secrets/9 |
| `kills>=250` | 34 | `n(kills)+' takedowns'` | Our stunt budget wept. Our ratings did not. | none |
| `longestLifeMs>=120000` | 32 | `'Longest life: '+recordDuration(l)` | `'Not one scratch for '+recordDuration(l)+'. Beat that tonight.'` | none |
| `deaths>=20` | 28 | `n(deaths)+' lives donated'` | Every single one of them made excellent television. | none |
| `best>0` | 26 | `'Best show: '+money(best)` | Your personal record. Somebody has to beat it, and it should be you. | none |
| always | 1 | Rookie stripe | Nine levels, one route, and a House that is entirely unimpressed so far. | none |

The sort is stable (`Array.sort` on weight). Among equal weights the order is the order in this table.

### 4.4 Storage keys owned or read by records

| Key | Store | Shape | Notes |
|---|---|---|---|
| `bmbp-records-v1` | localStorage | `{version:1, rows:{[uuid]:{owner:'guest' \| uuid, progress:Progress}}, teams:{[uuid]:{score,seats,won}}}` | rows grow by one per page session that records anything |
| `bmbp-open-record` | sessionStorage | `'1'` | set before the OAuth redirect; reopens records at the title after sign-in |
| `bmbp-tv-v1`.`best` | localStorage | number | the old device high score. In `recordSetup`, if there are **no rows at all** and `best>0`, one stream is created with `bestSolo=best` (a one-time migration). `endRun` still writes it (1332), and the title footer's "Best" still shows it |
| Supabase auth session | localStorage | managed by the library | `persistSession:true`. Default key names are the library's (`sb-<ref>-auth-token`, plus a PKCE code verifier). Not in this repo |

### 4.5 Cloud contract (from the calls; the server side is not in this repo)

| Call | Request | Response used |
|---|---|---|
| table `bmbp_devices` | `select=device_id,progress`, `player_id=eq.<uid>`, `order=device_id`, range `offset..offset+499` | array `{device_id: uuid, progress: Progress-like JSON}` |
| table `bmbp_players` | `select=arcade_name,listed`, `id=eq.<uid>` | array, first row `{arcade_name: string, listed: boolean}` |
| rpc `bmbp_save_progress` | `{expected_player: uid, device: uuid, progress: Progress}` (fully cleaned, every key present) | the stored progress for that device after the server merge (merged with max locally, then acknowledged) |
| rpc `bmbp_save_team_run` | `{expected_player: uid, run: uuid, score: int>0, players: 2..4, won: bool}` | ignored (error only) |
| rpc `bmbp_set_profile` | `{expected_player: uid, arcade_name: string(2-20, [A-Za-z0-9 _.-]), listed: bool}` | one object with `arcade_name` and `listed` |
| rpc `bmbp_leaderboard` | `{board: 'solo' \| 'coop'}` | array (top 50 by the status text) of `{rank, arcade_name, score, is_you}`. For a team row, `arcade_name` names the listed members, and private members are "counted but never named" |

What the server probably does (inferred, check against the live service): `expected_player` must equal the caller's auth uid, to guard against a stale session. `save_progress` upserts `(player_id, device_id)` with a max per key and returns the stored row. The boards read `bestSolo` from device progress and the best team score per run, for listed players only.
- Auth: Google OAuth through the PKCE flow, with `redirectTo = origin + pathname` and scopes `openid email profile`.
- Sign-out is `scope:'local'`.

## 5. Player-facing text

Markup (index.html 112-121), later changed by `menuBuildRecords` (8614-8624):
- Records header:
  - Eyebrow `BMBP / CONTESTANT ARCHIVE`.
  - Heading `YOUR PLAYER RECORD`, changed to `PLAYER RECORDS`.
  - Identity `LOCAL CONTESTANT`.
  - Close button `BACK`, changed to `← Back`.
- Account card:
  - Initial status `Progress saves on this device.`
  - Initial privacy line `Sign in to carry your stats, collection, and achievements between devices.`
  - Buttons: `CONTINUE WITH GOOGLE` (starts disabled), `SIGN OUT`, `RETRY SYNC`. Policy links `PRIVACY` and `TERMS` (to `privacy.html` and `privacy.html#terms`, hosted elsewhere).
- Profile form:
  - Field `ARCADE NAME`, with `maxlength=20`, `pattern="[A-Za-z0-9 _.-]{2,20}"` and `autocomplete=nickname`.
  - Checkbox `Show my arcade name and scores on the leaderboard`.
  - Button `SAVE`.
- Tabs: `STATS`, `PRIZE SHELF`, `ACHIEVEMENTS`, `LEADERBOARD`, plus `ACCOUNT`, which is added and titled `Account and cloud saves`, or `Account: cloud sync needs attention` on error. The account panel's title is `SAVE ACROSS DEVICES`.
- Leaderboard tools:
  - Label `SHOW`, changed to `SCOREBOARD`.
  - Options `SOLO HIGH SCORES` and `CO-OP TEAM HIGH SCORES`.
  - Buttons `REFRESH` and `ADD MY NAME TO THE BOARD`.
  - Table columns `RANK`, `CONTESTANT` or `TEAM`, `BEST SHOW`.
- Footnote (markup): `Lifetime records survive new runs. Sponsor boosts last for their current run.`
- Launch buttons are created as `PLAYER RECORD + LEADERBOARD` and relabelled `Player records` on the title, pause and end menus.
- Toast: `ACHIEVEMENT UNLOCKED` + name (+ ` + N more`).

Stats screen (4376-4383):
- Hero tiles: `TIME ALIVE`, `TIMES KILLED`, `ENEMIES KILLED`, `PRIZE TYPES`.
- `SHOW HISTORY`: Shows started, House victories, Longest life, Continues used.
- `COMBAT`: Shots fired, Best kill chain, Screen wipes used, Vehicles boarded, Distance travelled (`N px`).
- `WINNINGS + PRIZES`: Best solo show, Best co-op team show, Lifetime winnings, Prize shelf value, Toasters taken home.
- `CIRCUIT PROGRESS`: Levels cleared (`x / 9`), Secrets discovered (`x / 9`), Pickups grabbed, Sponsor gifts chosen.
- Details summary `How stats are counted`, with this text: "Stats count active play, including co-op. Kills, lives, shots and pickups are yours; winnings, room discoveries and kill chains are shared in co-op. Menus, time waiting to respawn and the title demo do not add time alive. Boarding a vehicle counts separately from killing it."
- Prize cards: `$N each`, `RARE · 1% OF PRIZE DROPS`, `N COLLECTED` or `NOT FOUND YET`. Achievement cards: `UNLOCKED` or `N% COMPLETE`.
- Footnote: `Your team is still playing while this record is open.` (co-op guest) or `Lifetime stats, discoveries, and achievements survive new runs. Sponsor boosts last for their current run.`

Account and sync status lines (verbatim):
- `Offline copy · your record saves here. Google sign-in is available on the hosted game.`
- `Your record saves here. Google sign-in is not connected on this copy yet.`
- `Could not connect to player records. Your progress is kept here; retry when online.` (error)
- `Signed in · syncing your player record…`
- `Signed out · new runs save as a local contestant.`
- `Cloud record synced · offline play will sync when you return.`
- `Sync is waiting. Your progress is kept here; retry when online.` (error)
- `Google sign-in did not start. Retry when you are online.` (error)
- `Could not sign out. Try again.` (error)
- `Choose 2–20 letters, numbers, spaces, dots, dashes, or underscores.` (error)
- `Your arcade name could not be saved. Try again.` (error)
- `Profile could not be saved. Try again.` (error, from an unexpected throw)
- `Arcade name saved. ` + `Your best scores are on the leaderboard.` or `Your scores are private.`
- `Your name could not be added. Try again.` (error)
- `You are on the leaderboard. Team shows you played now name you.`
- Storage failure (replaces the status): `Browser storage is unavailable. Progress lasts only for this open page.`
- Privacy line:
  - signed in: `Only your chosen arcade name and best scores are public when you join the leaderboard. Google details stay private.`
  - opened from pause: `Sign-in returns to the title screen. This run’s stats are saved before you leave.`
  - otherwise: `Sign in to carry your stats, collection, and achievements between devices.`
- Identity: `LOCAL CONTESTANT`, `SIGNED-IN CONTESTANT` or the arcade name. The default name is `CONTESTANT ` + the first 4 characters of the uid in capitals.

Leaderboard (4497-4518):
- Notes:
  - team: `One row for each team’s best show, naming the contestants who played it. A teammate who keeps their scores private is counted but never named. Continues are allowed.`
  - solo: `One best score per contestant. Continues are allowed.`
- No client: `The global leaderboard is not connected on this copy yet. ` + `Your local best is below.` or `Play a show to set your first local score.` The row label is `YOU · THIS DEVICE` or `YOUR TEAM · THIS DEVICE`, and the rank is `—`.
- Loading: `Tuning in to the leaderboard…`
- Filled: `Top 50 team shows · all time` or `Top 50 contestants · all time`. A row that is yours adds ` · YOU`.
- Empty:
  - team: `No team shows on this board yet. Play a show with friends and set the first one.`
  - solo: `No scores on this board yet. Join the leaderboard and set the first one.`
- Error: `The leaderboard is unavailable right now. Try Refresh when you are online.`

Contestant pass:
- Kicker `CONTESTANT PASS`.
- The state labels and stat labels from 3.10 (`BEST SHOW`, `TAKEDOWNS`, `CIRCUIT`, `AWARDS`).
- Sign-in button `Continue with Google`. `aria-label="Contestant pass"`.
- Spotlight lines in 4.3, and quips in 4.2.

Related end-screen texts, owned by `endRun` and the dev wrapper:
- `Practice only. Scores and player records were not saved.` (Geometry practice or room-editor test)
- `No test scores or player records were saved. ` (Dev Mode, 6998)

## 6. State

**Persistent, per browser** (`bmbp-records-v1`): all rows (guest rows and any signed-in account's rows, including rows pulled from other devices) and up to 40 team runs.

**In memory** (`records`, 4260), with defaults:

| Field | Default | Meaning |
|---|---|---|
| `rows` | `{}` | streams, as saved |
| `streams` | `{}` | `{owner: streamId}` for this page session (not saved) |
| `acks` | `{}` | device id to the JSON of the last server-acknowledged progress; reset on auth change |
| `teams` | `{}` | team runs, as saved |
| `teamAcks` | `{}` | run id to the JSON of the acknowledged entry; never reset |
| `user` | `null` | Supabase user (`id` is used) |
| `profile` | `null` | `{arcade_name, listed}` |
| `client` | `null` | Supabase client |
| `initPromise` | `null` | memoised init |
| `busy` | `false` | sync in flight |
| `epoch` | `0` | incremented on each auth change; stale async work checks it and stops |
| `run` | `null` | `{id: recordId, device: streamId, last: Progress baseline}` |
| `tab` | `'stats'` | records tab |
| `returnMode` | `'title'` | mode to return to |
| `focus` | `null` | element to focus again on close |
| `storageOK` | `true` | localStorage health |
| `renderSignature` | `''` | render cache key |
| `observedEnd` | `''` | the guest's last handled end key |
| `status` | `'Progress saves on this device.'` | account status text |
| `error` | `false` | status is an error |
| `boardRequest` | `0` | leaderboard request counter |
| `toastTimer` | (added later) | timeout handle |

**Per run** (in `state`, and sent to guests in the world snapshot):
- `recordId` (UUID)
- `recordMode` (`'solo'|'coop'`)
- `teamSeats` (0 in solo, 2-4 in co-op)
- Read at checkpoint: `score`, `usedContinues`, `win`, `mode`, `devTest`, `lives`

**Per player**:
- `record`: a Progress with `stats.runs=1`, and achievements unused.
- `lifeMs`: the current life in ms.
- In co-op, every `coop.players[i]` has both. The host sends `record` to guests as described in 3.5.

**Per enemy**: read only. `creditPid` gets the kill credit, and `claimable` means no kill credit.

**Per room**: nothing. The circuit's own `roomRecord()` per-room stats belong to a different area.

**Must survive between rooms**: `p.record`, `p.lifeMs`, `state.recordId`, `recordMode`, `teamSeats` and `records.run` last for the whole run. Continuing a run keeps them. Only `resetRun`, `coopDisconnect` and Dev Mode activation end the run (`records.run=null`).

**Other globals**: `menuUI.spot` (the spotlight counter) and `best` (the legacy high score).

## 7. Controls and input

- The records overlay is a DOM dialog. Mouse, touch and keyboard work on its buttons, tabs, form, select and links. Activating a tab scrolls the panel body to the top.
- Keyboard: `menuKeydown` (8767-8801) is registered on window in the capture phase **before** `recordSetup`'s own handler, so it owns the keys while records are open:
  - Tab: focus trap.
  - Esc: `menuBack()`, which calls `closeRecords()`.
  - Arrow keys: spatial focus movement.
  - M: toggle sound.
  - Enter: the focused control's own action.
  - Every other key is swallowed.
- `recordSetup`'s capture handler (4533-4537) only acts on keys that `menuKeydown` lets through (Ctrl, Alt or Meta chords, F8, F9). It swallows every non-Tab key, and Esc closes records.
- Gamepad (menu poller, 8818-8842): the D-pad or left stick (threshold 0.6) moves focus spatially, repeating every 210 ms while held. A (0) clicks the focused button, link, summary or checkbox (so it switches tabs and toggles "Show my arcade name"). B (1) is back, which closes. Start (9) runs `menuDefaultAction`; the records screen has no `.primary` button, so this also calls `menuBack` and closes. There is no gamepad way to type an arcade name.
- Game input is cleared on open and close (`clearInputs`). A co-op guest's character gets no input while the screen is open.
- Title pass: `Continue with Google` calls `recordLogin`. The `Player records` button calls `openRecords`.

## 8. Sounds and voice lines

- Records play **no** sounds or voice lines, and neither does an award unlock or the toast.
- `openRecords` calls `audio.stopVoice()`, which cuts the current announcer line. In co-op, the host's patched `audio.stopVoice` (4619) also queues a `stopVoice` event, which cuts the guests' voice line too.
- Music stops while records are open, because `setOverlay` runs `audio.music(state.mode==='play')` (1032). It resumes on closing back to play.

## 9. Drawing

Everything here is DOM and CSS. There is no canvas drawing, and `fx=false` or reduced motion change nothing: records have no animation. Prize icons are code-drawn sprites (`makeSprite`, 16x16 cells built at 313-316). They are exported with `toDataURL()` and shown at 64x64 with `image-rendering: pixelated`.

Key colours:
- **records.css**:
  - Card `#10202b` with a border `#617a73`.
  - Hero tiles `#183136` with a border `#406056`; values in `var(--yellow)`.
  - Prize card `#122834`, border `#355057`.
  - Rare card `#2a2336`, border `#945775`, text `#ffa4c5`.
  - Uncollected icon: `opacity:.38` and `grayscale(1)`.
  - Achievement card `#132833`, border `#365258`. Unlocked `#1a342f`, border `#71ad87`. Its title is `var(--yellow)`, and the progress bar uses `accent-color: var(--cyan)`.
  - Your leaderboard row `#244539`.
  - Toast:
    - position: absolute, 20px (plus the safe area) above the bottom of `.screen-wrap`, centred, `z-index:7`, with pointer events off
    - background `#102e29ed`, border `#72d4ac`, text `#deefcf`, title in `var(--yellow)`
- **Menu skin** (7859-7881):
  - Dialog width 960px.
  - Tab bar `#132a34`. The selected tab is `#20363c`, text `#ffe39a`, with a yellow underline. An attention tab has `inset 0 2px #e7ac83`.
  - Group sections `#0c222c` with titles `#8bd9c8`.
  - Account card `#0b202a`, profile `#132c35`.
  - Board status box `#112d33` with a left border `#7ccdbb`.
- **Narrow screens**:
  - At 600px and below (records.css), there are 2 hero columns, 1 stats column, and 2 columns for the prize and achievement grids.
  - At 700px and below (game.js 7963), the tab bar gets tighter padding (8px 16px 0, gap 4px, buttons 10px padding, 11px font) and the group grid gap drops to 14px.
  - At 480px and below (game.js 7968), the tab bar becomes a 6-column grid: the first 3 tabs span 2 columns, the last 2 tabs span 3. The stat groups go to 1 column and the leaderboard tools stack vertically.
- **Pass card** (8173-8217):
  - Background `#072daa`, border `var(--show-black)`, an inset gold ring and a shadow `#03113f`.
  - Name in gold Showtime font.
  - Kicker `#ffa8dd`. State `#ffd0e8`, or green `#9df0b4` when saved.
  - Stat tiles `#0b1f79` with values `#fff9df` and labels `#a9c4ff`.
  - Spotlight: background `#ffec3218`, border `#ffec3277`, kicker in gold with a pink `★ ` in front, line in cream.
  - Meter track `#03113f`, with a pink-to-gold gradient fill.
  - Sign-in button: cream, black text, with the Google 4-colour mark.
  - Below 900px wide or 560px tall, the stats become 2 columns and the kicker is hidden. When the screen is also at least 600px wide and at most 560px tall (a short landscape screen), the stats go back to 4 columns with smaller type (`@media(min-width:600px) and (max-height:560px)`, 8208).

## 10. Tuning

Records read **no** `dv()` keys and have **no** Dev Mode schema entry in 6296-6559. Dev Mode matters in only one way: `dev.active` or `state.devTest` turns recording off entirely.

Hard-coded constants:

| Constant | Value |
|---|---|
| number cap | 9e12 |
| team run limit | 40 |
| team seats clamp | 2..4 |
| checkpoint interval | 5000 ms |
| sync interval | 30000 ms |
| toast time | 4500 ms |
| config fetch timeout | 8000 ms |
| request timeout | 12000 ms |
| device page size | 500 |
| arcade name | 2-20 characters of `[A-Za-z0-9 _.-]` |
| spotlight pool | top 3 |
| meter minimum | 3% |
| award goals | section 3.6 |
| spotlight thresholds | runs >= 3, kills >= 250, longest life >= 120000 ms, deaths >= 20, ratio >= .5 |

## 11. Interactions

**Reads from other areas**:
- Helpers: `clamp`, `money`, `escapeHTML`, `$`.
- Data: `PRIZES`, `ICONS`, `ROOMS`, `SECRETS`, `CIRCUIT_ROUTE`.
- `state`, `p`, and `coop` (`running`, `role`, `starting`, `players`, `myId`, `localMenu`, `remoteMode`), plus `coopLocal()`.
- Flags: `geoPractice`, `dev.active`, `roomEditor.test`, and `best`.
- UI: `setOverlay`, `clearInputs`, `audio.stopVoice`, `updateHUD`, `canvas`, `menuPassSync`, `menuUI.spot`.
- Browser: `crypto`, `localStorage`, `sessionStorage`, `fetch`, dynamic `import`, `history`, `location`.

**Called from other areas**:
- Run start and end: `resetRun` 1031 (checkpoint, `run=null`, `recordBegin`); `endRun` 1332 (checkpoint and sync after `mode='end'`); `beginGeometryPractice` 925; `coopDisconnect` 3948; `coopMakePlayers` 3960-3964; `devActivate` 6580 and `devDisable` 6584 (both set `run=null` and `p.record=null`); room-editor test start 9183.
- Bumps: listed in the table in 3.3.
- Also: `recordPlayer` at 661 (Geometry shield side check) and 2782; `recordUUID` in the room editor for new room ids (9145, 9151, 9163).
- Co-op snapshots: `coopSnapshot` 4003-4004 (sends `record`); the guest snapshot handler 4115 (keeps the old record), 4123 (when the host's show ends, it keeps the guest's records screen open only if the guest opened it from the end screen; otherwise it clears `localMenu` and 4125 switches the guest to the end screen through `coopEndUI`), and 4128 (`recordObserveClient`).
- Menus: `menuSync` 8707 (increments the spot and runs `menuPassSync`); `menuBuildTitle` 8462-8480 (moves `#titleRecords` and adds the pass card); `menuBuildPause` 8554-8561; `menuBuildRecords` 8614-8624; `menuBuildResults` 8668-8669; `menuBack` 8752 (closes records).
- Startup: `recordSetup()` runs at 9363, **before** `menuSetup()`. `menuBuildTitle` depends on `#titleRecords` already existing.

**Runtime wrappers that change behaviour**:
- `setOverlay` is wrapped at 8815 and again at 9349. Both call `menuSync`, so the spotlight counter moves by 2 per title visit (see the bugs in section 12).
- `audio.stopVoice` is patched at 4619 to broadcast `stopVoice` in co-op.
- `update` and `updatePlayer` are wrapped at 4547 and 4556 to run each co-op player in `coopWith(q)`. That is why `recordBump` and `recordAlive` credit the right player.
- `endRun` wrappers: co-op at 4605 (host broadcast after the base, which checkpoints); Dev at 6998 (end-screen note); room editor at 9353 (`roomEditorHUD` only).
- `continueGame` (1333) and its co-op wrapper (4597-4603) keep `recordId`, `p.record` and `records.run`, and add 1 to `usedContinues`. The next end checkpoint therefore adds `continues +1` and any new progress once.
- `startGame` at 4604: a co-op host returns to the lobby, and a guest does nothing.
- No wrapper replaces a `record*` function.

**Records globals written elsewhere**: `records.run` (set to null by `resetRun`, `coopDisconnect`, `devActivate` and `devDisable`), `p.record`, `p.lifeMs` (1331), `state.recordMode` and `state.teamSeats` (3961-3963), `coop.localMenu`.

## 12. Bugs, oddities and improvements

**Bugs proven from the code**
1. **The toast never shows for awards unlocked at the end of a show.** `endRun` sets `state.mode='end'` before `recordCheckpoint()` (1332), and the toast needs `mode==='play'` (4353). "You broke the bank" (`wins` is only set at the end) can therefore never show a toast, and neither can any award crossed in the last few seconds or by the final score.
   - Fix: return the unlocked award ids from the checkpoint as events, and show them on the results screen, or as a toast in any mode, with a sting.
2. **The contestant-pass spotlight does not rotate.** `menuSync` runs twice per `setOverlay` (wrappers 8815 and 9349), so `menuUI.spot` goes up by 2 per title visit. The first title show goes up by only 1, because the 9349 wrapper is installed later, which leaves the counter odd. With exactly 2 candidates (a new player: "No shows on record" at 100 and "Rookie stripe" at 1), `top[odd % 2]` is always index 1. The heaviest line is never shown.
   - Fix: increment once per title visit, starting at index 0.
3. **Team runs are not tied to an owner.** `records.teams` is shared by every account on the browser, and `recordSync` submits every entry under the current user (4456-4462). `teamAcks` is kept only in memory. So after a reload, a different account that signs in on the same browser submits another player's team shows as its own membership. That breaks the promise that "a board row can never name somebody who was not there". (Proven on the client side. The server is not in this repo, but the only proof of membership it gets is this call, so it cannot tell.)
   - Fix: store the owner on each team entry, move guest entries to the account at sign-in exactly as rows are, and save the acknowledgements.
4. **A co-op guest double-counts after reloading and rejoining.** The host keeps the same player object (and `record`) for a returning token (3847-3853). The reloaded guest has no `records.run`, so `recordObserveClient` opens a new stream with an empty baseline (4361). The next checkpoint adds the whole run's record again: kills, shots, aliveMs, runs and more.
   - Fix: save the baseline per `recordId` in the records file, or have the host send per-player deltas with a sequence number.
5. **Data that fails to read is overwritten.**
   - If `bmbp-records-v1` is corrupt, `recordRead` sets `storageOK=false`, and the next `recordPersist` writes the in-memory rows over it.
   - If `version!==1` (for example, a future v2), `recordRead` returns silently, and the next persist downgrades the file to v1 without the new data.
   - The rebuild rule "data that fails to read is kept" (map 2.5) needs a quarantine copy.
6. **The rows grow without limit.** `records.streams` is never saved, so every page session that records anything adds a UUID row to localStorage and, when signed in, a row to `bmbp_devices`.
   - The cost: every checkpoint (every 5 s) parses and walks all rows twice (read, then persist's read). `menuPassSync` parses them again on each status change. The first sync uploads each row with one sequential RPC. In the end the storage quota fails.
   - Fix: take a Web Lock on a saved per-browser stream, so there is one stream per browser but tabs never share one while writing, or fold closed session rows into one archive row per owner. Also cache the parsed file and re-read it only on `storage` events.
7. **A sync requested while another is running is dropped** (`records.busy` makes it return). The end-of-show sync can be skipped for up to 30 s. Queue one follow-up sync instead.

**Oddities (worth a deliberate decision)**
- Signing in silently moves **all** guest rows on the browser to that account, including other people's local play on a shared computer. Ask before merging (for example, "Add this device's local progress to NAME?").
- There are two "best" scores:
  - The title footer shows the legacy per-device `best` (`bmbp-tv-v1`, all modes, not per owner).
  - The pass shows `max(bestSolo, bestCoop)` for the current owner.
  - They can differ. Use the records one.
- On the hosted, cloud-enabled game, a signed-out player's pass shows the sign-in button **instead of** the spotlight, so guests never see the host quips there. `NOT SAVED / THIS DEVICE ONLY` is also misleading, because progress is saved on the device. Better: `SAVED ON THIS DEVICE ONLY`, and keep a spotlight line next to the button.
- `rooms` stores 37 keys, including theme rooms and secret combat rooms, but the screen shows only the 9 route rooms. Theme rooms can never be recorded today, because practice runs go through Dev Mode. "Backstage pass" counts any of the 18 secrets, while "Secrets discovered" counts only the 9 route secrets.
- The records panel's own keydown handler (4533) is mostly dead, because `menuKeydown` runs first. Keep one input router.
- Each client keeps a local default arcade name (`CONTESTANT XXXX`) that is only saved by "Join board". The profile form shows it as if it were saved.
- `openRecords` allows `play` mode, but no control opens records during play.
- The `?code=` URL cleanup runs only after sign-in and the first sync have finished (up to 12 s per request), and not at all if `getSession` fails.
- `/cloud-config.json` and `/cloud-client.js` are root-absolute, so hosting under a sub-path breaks them. `/cloud-client.js` is not in the repo, and the static test cannot see it.
- Everything here is trusted to the client. The host sends guests their records, so a modified host can inflate guest stats up to 9e12, and the leaderboard trusts client progress.
- `recordTeamMerge` keeps the 40 newest by insertion order, but `recordTeamClean` keeps the first 40 it reads. Entries not yet synced can be evicted. Store a timestamp, and never evict unsynced entries.

**Improvements for the rebuild (every feature kept)**
- Derive records from simulation events instead of `recordBump` calls spread through the game code: shot, kill (with the credited player), death, pickup, prize, wipe, board, gift, room cleared, secret entered, run end.
  - Count `aliveMs` as steps × (1000/60), so it is deterministic and equal on host and guest.
  - Keep the "count only in play, alive, not frozen, not in a transition or briefing" rules exactly.
- Keep the stream model: max per stream, sum across streams, and a per-run baseline. Unit-test that checkpoints are idempotent, that continues count once, that team eviction works, that a cross-tab merge works, that guest rows are claimed at sign-in, and that stale sync epochs are dropped.
- Award unlock: show a toast in any mode, play a short sting and an announcer clip (for example `woo.mp3` or `i-love-it.mp3`, which already ship), and list new awards on the results screen.
- Pass: a correct rotation, the heaviest line first, and a spotlight that still shows alongside the sign-in offer.
- Online adapter: a small `fetch` client (map decision 2) for the two tables and four RPCs in 4.5, with typed request and response checks. Queue syncs rather than dropping them, and give each device row an upload that does not run one RPC per row on first sign-in.
- Show all discovered rooms and secrets (theme rooms included, once they can be recorded) on a "circuit progress" panel.
- Make the text data with ids (map 2.5). Every string in section 5 moves into the text table.

## 13. Verifier additions

Checked against `legacy/js/game.js`, `legacy/index.html`, `legacy/css/records.css` and the repo root. Everything below was read in the code, and the one browser-behaviour claim (item 5) was also run in Node 22.

**1. `cloud-config.json` ships in this repo with `{"enabled": false}`** (repo root, not moved into `legacy/`).
- So a local copy served over http runs with the cloud **off**. The status reads `Your record saves here. Google sign-in is not connected on this copy yet.`, `records.client` stays null, the Google button stays disabled, the pass says `SAVED IN THIS BROWSER` and shows its spotlight, and the leaderboard shows the "not connected" text, plus the local "THIS DEVICE" row once a local best exists.
- If the file were missing (a 404), `!response.ok` throws. The player would see the red error `Could not connect to player records…`, the ACCOUNT tab would get its attention mark, and RETRY SYNC would appear. The rebuild has to keep serving the file or treat a 404 as "disabled".
- The live host may serve its own enabled copy plus `/cloud-client.js`. Neither is in this repo.

**2. `menuBuildRecords` (8614-8624) moves things around.** Section 3.7 lists the ACCOUNT tab but leaves out these moves:
- `.record-account` (privacy line, Google, Sign out, Retry), `#recordProfile`, `#recordFootnote` and the PRIVACY/TERMS links all move into the new `#recordAccount` panel. They are visible **only on the ACCOUNT tab**. So the co-op guest footnote `Your team is still playing while this record is open.` only shows there.
- `#recordSync` (the status line, which started inside `.record-account`) is moved out into a footer (`menu-footer menu-record-status`) below the tab body. It shows on **every** tab.
- The identity line (`#recordIdentity`) stays in the header.
- The ACCOUNT tab button has its own click handler: it sets the tab, then checkpoints, then renders, and it never calls `recordBoard`. `recordSetup`'s tab loop ran before this button existed. Every tab button, ACCOUNT included, also resets `body.scrollTop=0`.

**3. Vehicles that become boardable never count as kills.**
- `damageEnemy` ignores claimable enemies completely (1252, and the bullet loops at 1361 and 1386). A claimable wreck can't be shot to death.
- It leaves only in two ways. Boarding (`boardVehicle`) gives `vehicles +1`. Timing out after `claimT` 14 s (2900-2902) gives nothing. Both call `creditEnemy` with `claimable` still true, so `state.kills`, the chain and the score go up, but the record gets no kill.
- The claim roll is a `vehicle.chance` (0.10) roll made once, when the vehicle's hp first falls to the `vehicle.band` (2) or lower (1259-1264). Those tuning keys belong to the vehicle area.
- The House's death (3152) adds to `state.kills` directly, without `creditEnemy`, so it is never a record kill either.
- The result: the records' ENEMIES KILLED can be lower than the kills on the end screen. Boarding still feeds the kill chain (`state.chain++` in `creditEnemy`), so it counts toward `bestChain`.

**4. Who gets a kill with no owner.**
- `recordPlayer(e.creditPid ?? p.pid ?? 0)`. Bullet kills carry their owner (1269, 2110).
- Kills from damage that passes no `owner` fall back to `p.pid` in the current context. That covers explosions and hazards that run in the host's enemy or bullet update, where `p` is the host's local player (`coopSwitch(coopLocal())` in the update wrapper at 4550). Expired wrecks give no kill at all.
- In co-op, the host therefore gets these unowned kills.

**5. The arcade-name `pattern` attribute does nothing.**
- Browsers compile `pattern` with the `v` flag. In that mode, `[A-Za-z0-9 _.-]` is a syntax error (Node 22: `new RegExp('^(?:[A-Za-z0-9 _.-]{2,20})$','v')` fails with "Invalid character in character class").
- So the browser ignores the attribute, and only `required`, `maxlength=20` and the JS check in `recordSaveProfile` apply. The UI still works, because the JS regex (no `v` flag) is valid.
- Rebuild: write it as `[A-Za-z0-9 _.\-]`, or drop the attribute and keep the JS check.

**6. Co-op screens while records are open.**
- The host broadcasts a snapshot every 50 ms while `coop.running`, whatever its mode (`coopWireTick`). If the host opens records (from pause or from the end screen), `serverMode` is `'records'`. Every guest without a local menu goes to `netwait` and sees `HOST PAUSED`: "The host opened a menu or map. Your team is safe until the host returns." (4126).
- If the host opened records from the end screen, the guests' end screen is replaced by that wait card until the host closes records.
- If a guest has records open when the host's show ends, it is closed to the end screen unless it was opened from the end screen (see section 11).
- Each guest receives **every** player's `record` in snapshots, not only their own (`coop.players.map(q=>coopPackObject(q,records))`, 4006).

**7. Signing out mid-run keeps crediting the account.**
- Records can be opened from pause, and SIGN OUT works there. `recordAuth(null)` does not reset `records.run`, and `records.run.device` still points at the row the account owns.
- For the rest of that run, checkpoints add progress to the account's row, and awards are checked against the account's totals. The screen now shows the guest totals, so none of that progress shows, and it uploads the next time that account signs in in this browser.
- The rebuild should close the run's stream on an owner change and open a new one for the new owner. Alternatively, keep this rule on purpose and document it.

**8. Auth on page load and the reopen flag.**
- A stored session makes every page load a null-to-user change. `recordInit` → `getSession` → `recordAuth` runs the whole signed-in branch each time: it claims every guest row, syncs, and reopens records if the flag is set. Token refreshes for the same user return early.
- `bmbp-open-record` is removed only in the signed-in branch. If the player cancels at Google, the flag stays in `sessionStorage`. It then fires on the next sign-in in that tab.
- Opening records from the OAuth return, while the title shows the "Press Start" splash, collapses the splash through `menuSync` (8699-8701: "Direct entries such as an account callback or F8 return to the main menu"). Closing records then lands on the main title menu, not the splash.

**9. Smaller facts.**
- `prizePayout(value,q=p) = Math.round(value*(1+bonusValue('prize',q)))` (392). `prizeValue` records that figure, not the table value.
- `hCollect` (Halo) returns before `recordBump('pickups')` in `collect` (1226), so Halo pickups would not count. Halo is practice-only today (Dev Mode), so it never matters.
- The simulation step is fixed at `STEP=1/60` (15, `frame` 8954). `aliveMs` grows by 16.67 ms per step in `'play'`. `sim.speed` only changes under Dev Mode, which records nothing. `recordClean` floors at each checkpoint, but `q.record` keeps the float, so no time is lost across checkpoints.
- The score never goes down (no code path lowers `state.score`), and `records.run.last` keeps a per-key max. So `winnings` adds exactly the run's final score, however many checkpoints run.
- Ties in `passFacts().next` are broken in award order, because `Array.sort` is stable. For example, `firstPrize` beats `car` when both are at 0/1. That case can't reach a spotlight anyway, because it needs `value>0`.
- `menuPassSync` runs from `recordRenderAccount`, and so from every `recordStatus`, even while the title isn't showing (it returns early only when `#showPass` doesn't exist yet, before `menuSetup`).
- `recordSetup` runs before `menuSetup` (9363, then 9364). `recordInit` is async, so the first `recordAuth` or `recordStatus` normally lands after the menu exists. If it lands earlier, `menuPassSync` does nothing, and the title's first `menuSync` fills the pass.

**Spot checks that passed** (claims in sections 1-12, checked against the code):
- The `PRIZES` values, weights and `rare`, with weights summing to 100.
- All 12 award ids, names, details, goals and value functions.
- The `RECORD_SUM` and `RECORD_MAX` keys.
- The 9e12 cap, the team limit of 40 and the seats clamp of 2-4.
- The 5000, 30000, 4500, 8000 and 12000 ms times and the device page size of 500.
- ROOMS 18+halo=19 and SECRETS 17+reclaimer=18 (5784-5785), and the `CIRCUIT_ROUTE` order (7448).
- `endRun` setting `mode='end'` before the checkpoint (1332), and the toast needing `'play'` (4354).
- `menuSync` called by both wrappers (8815, 9349), with `menuUI.ready=true` plus the first title show at 8844, before `roomEditorSetup`.
- The snapshot `record` cadence (4004), and the token rejoin that keeps the same player object (3847-3853, token in `sessionStorage` 3937).
- `deaths` plus `lifeMs=0` in `hitPlayer` (1331), and `bestChain` for every connected player (2783).
- The `PASS_QUIPS` text and the spotlight weights, thresholds and order.
- The sign-in options (`pkce`, `redirectTo`, scopes), the name regex, and the sync epoch and retry rules.
- The records.css colours and the pass CSS colours.
