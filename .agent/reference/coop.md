# Area spec: online co-op ("coop")

> **Obsolete parts (decision 0016, 2026-11-18):** the game no longer opens its own connection (PeerJS, WebRTC,
> STUN, the relay, the lobby and room codes typed by players). Online play goes through 52in1's sessions; the protocol
> and simulation parts of this spec still apply.

Legacy source: `legacy/js/game.js` 3531-4229, 4546-4620, 8945-8958, plus the co-op hooks elsewhere that are cited below.
Markup: `legacy/index.html` 56-78 and 102. Styles: `legacy/css/coop-lobby.css` (whole file), and runtime CSS at `game.js` 7345-7354.
All line numbers are `legacy/js/game.js` unless another file is named.

## 1. Purpose

Two to four players on different devices play one run together over WebRTC (or a relay through the signaling server). The host's browser runs the only simulation; guests send quantized per-step input, predict their own movement, and draw the host's snapshots.
Each player has their own lives, weapons, perk and sponsor bonuses. Score, cash, continues, the room and the run are shared. Enemy HP scales with the number of connected players, out players can claim a teammate's spare life, and all survivors must use the same door.

## 2. Line index

| Sub-feature | Lines | Notes |
|---|---|---|
| Build id, player colours, `coop` state object | 1-10 | `COOP_BUILD` 4, `COOP_COLORS` 5, `coop={...}` 6-10 |
| Header comment (design intent) | 3531-3535 | |
| `coopBase` capture of 28 originals | 3536-3538 | |
| Spare-life claim: wait, donor, can-claim, claim | 3539-3556 | `COOP_LIFE_CLAIM_SECONDS=30` 3539 |
| Revive panel (`#coopRevive`) | 3557-3566 | all revive strings |
| Personal fields, context swap, team helpers | 3567-3580 | `coopPersonal` 3567, `coopSwitch` 3574, `coopWith` 3575, `coopNearest` 3577, `coopAreaHit` 3579, `coopInputFor` 3580 |
| Host side of motion commands | 3581-3629 | window 3583, motion key 3584, prepare 3585-3589, clean 3590-3594, accept 3595-3606, take 3607-3616, host move 3617-3629 |
| Guest prediction, reconciliation, render pose | 3630-3662 | reset 3630, render pose 3633-3639, capture 3640-3648, reconcile 3649-3658, prediction world 3659-3662 |
| Names, room codes, status line, notices | 3663-3667 | code alphabet 3664 |
| Send, broadcast, event queue | 3668-3674 | size limits 3670-3672, event queue 3674 |
| Connection options (signal URL, STUN, TURN, relay) | 3675-3684 | all option error strings |
| Signaling send, link close, retries, link timeout | 3685-3719 | backoff formulas 3693, 3713 |
| Signaling socket (PeerJS protocol) | 3720-3761 | query params 3724, OPEN/ID-TAKEN/ERROR/EXPIRE 3740-3752 |
| Relay link (fake channels over the socket) | 3762-3769 | |
| WebRTC link, data channels | 3770-3781 | channel options 3779 |
| Channel binding, rate limit, hello on open | 3782-3796 | 240 msgs/s 3786 |
| Guest offer to host | 3797-3803 | OFFER payload 3802 |
| Signaling message handling (RELAY/OFFER/ANSWER/CANDIDATE) | 3804-3830 | |
| Join handshake (host `hello`) | 3831-3858 | reject strings 3845-3850 |
| Roster, message dispatcher (host and guest) | 3859-3900 | actions 3868-3872 |
| Disconnect handling | 3901-3910 | |
| Enemy HP rescale | 3911 | |
| Lobby UI and perk choice | 3912-3928 | seat markup 3913 |
| Open lobby, start connection, farewell, disconnect | 3929-3959 | |
| Build players, start match, start on guest | 3960-3976 | |
| Snapshot packing: field lists, rows, snapshot | 3977-4016 | `COOP_FIELDS` 3978-3983, per-room enemy fields 3984-3997, size fallback 4012-4014 |
| Remote interpolation | 4017-4080 | |
| Snapshot validation helpers and limits | 4081-4098 | `COOP_LIMITS` 4098 |
| Guest: apply snapshot | 4099-4130 | |
| Guest: apply events | 4131-4146 | the 12 event kinds |
| Guest end screen | 4147-4156 | |
| Wait screen, wire tick (send timer), guest frame | 4157-4186 | |
| Guest predict step, guest action send | 4187-4196 | |
| Draw a player, team panel, door check, return to lobby | 4197-4217 | |
| Setup (defaults, buttons, 50 ms timer, pagehide) | 4218-4229 | `window.BMBP_NETWORK_DEFAULTS` 4219 |
| The 24 game-function wrappers + 3 audio patches | 4546-4619 | table in section 11 |
| Render wrapper (guest pose), frame loop | 8945-8958 | `_poseAt` 8956 |
| Gauntlet class choice and the `gclass` message | 7588-7669 | `coopMessage` wrapper 7658-7664, `coopReceiveState` wrapper 7665-7669 (themed room, unreachable in co-op today) |
| Claim button wiring, revive CSS, co-op HUD CSS | 7345-7367 | |
| Lobby menu restyle | 8625-8643 | `menuBuildCoop`, `menuLobbySync` |
| Perk select options built from `STARTING_PERKS` (A-H) | 1648 | the HTML lists only A-G; runtime adds H |
| Contestant stage booths per pid | 1517, 1525-1532, 1597-1640 | booth x 156/372/588/804 by pid |
| Gamepad claim while out | 8936-8937 | |
| Host reads remote input through `inputVector` | 8897 | |
| Lobby and HUD markup | `index.html` 56-78, 102 | |

## 3. Mechanics

### 3.1 Roles, session and players

- `coop.role` is `'solo' | 'host' | 'client'`. `coop.running` is true during a co-op run; `coop.starting` only during `coopStartMatch`.
- Player ids: host is always pid 0 (P1). Guests take the lowest free pid of 1, 2, 3 (3850). Maximum 4 players. Display name is `'P'+(pid+1)`.
- Player colours `COOP_COLORS` by pid: P1 `#6ef1d2`, P2 `#ff91ba`, P3 `#9fbdff`, P4 `#ffd766`.
- A player object carries every normal player field (see `resetRun` 1031 `p={...}`) plus: `pid, name, token, peer, connected, ready, perk, lives, nukes, nukeCD, pullCD, pullT, pullReadyT, record, lifeMs, input, inputAt, forfeited, outSince, outSerial, motionEpoch, motionAck` and host-only transients `_motionKey, _motionQueue, _motionCredit, _motionInput, _motionSteps`.
- **Context swap.** Legacy base code reads one global player `p` and keeps seven "personal" values in the shared `state`: `lives, nukes, nukeCD, perk, pullCD, pullT, pullReadyT` (`coopPersonal`, 3567).
  - `coopSave()` copies those seven from `state` into `p` (only while running).
  - `coopSwitch(q)`: if `q` is falsy or already `p`, do nothing; else save, set `p=q`, load `q`'s seven into `state` (missing → `'A'` for perk, `0` otherwise).
  - `coopWith(q,fn)` swaps to `q`, runs `fn`, and swaps back in `finally`.
  - `coopLife(q)` is `state.lives` when `q===p`, else `q.lives`.
  - The rebuild must drop this: every system takes an explicit player (see section 12).
- Team queries (3569-3580):
  - `coopHealthScale()` = number of connected players, minimum 1 (solo: `dv('test.healthScale',1)`).
  - `coopAnyAlive()` = any connected player with lives > 0 (a player waiting to respawn counts as alive).
  - `coopLiving()` = connected, lives > 0, `deadT<=0`.
  - `coopLocal()` = the player whose pid is `coop.myId`, else `p`.
  - `coopNearest(from,boarding)` = nearest of `coopLiving()` (with `boarding`, only players on foot); none → `coopLocal()`.
  - `coopAreaHit(from,r,groundOnly,addRadius)` hits every living player with `dist<r(+q.r if addRadius)`; `groundOnly` skips helicopters.

### 3.2 Enemy and boss health scaling

- Every spawned enemy stores `baseHp` and `hpScale`; `hp=maxHp=baseHp*coopHealthScale()` (1064). The House: `baseHp 850`, `hp=maxHp=850*scale` (1135).
- Other scaled numbers: the Geometry gravity chain does `20*scale` damage (582); Star Drift satellites have `12*scale` HP (2119).
- `coopRescale()` (3911) runs when a player joins mid-run or disconnects. For each enemy and the boss that is not dead and not claimable:
  - `base=e.baseHp || e.maxHp/(e.hpScale||coop.health||1)`;
  - `ratio=clamp(hp/maxHp,0,1)`;
  - `maxHp=base*scale`, `hp=maxHp*ratio`, `hpScale=scale`.
  - Then `coop.health=scale`.
- Other co-op-only balance rules outside this area:
  - A screen wipe deals `max(30, e.hp+1)` to every enemy, so it kills all of them (1139; solo deals 30). The Hollow King takes 95 either way.
  - The Gauntlet generator cap is `min(coop?70:120, dv('gnt.cap',65))` (4858). With the default 65 the cap is 65 in both modes, and in co-op `dv` always returns 65, so the co-op 70 never applies (only a solo Dev Mode `gnt.cap` above 65 shows the difference).
  - Enemy HP 1×-4× is advertised in the lobby table.

### 3.3 Starting a run

Host `coopStartMatch` (3965-3970). It requires ≥2 connected players and all connected players ready. Steps, in order:
1. `roster=coop.players.slice()`, `starting=true`, `running=false`.
2. Call base `startGame()`, which runs `beginPerkSelection` → `resetRun(false)` → `recordBegin` (record mode `'coop'` because `starting`).
3. If the mode is `'perk'`, `finishPerkSelection(host's lobby perk)` skips the perk screen and starts the contestant entrance.
4. `running=true`, `starting=false`, `runEpoch++`, `frameSeq=0`, `teamWipeT=0`, `events=[]`, `eventSerial=0`.
5. `coopMakePlayers(roster)` (3960-3964): each connected roster player gets `{...hostTemplate, vehicle:null}` with fresh `weaponSlots [], giftBonus {}, bonuses {}, bonusCount 0, themeOriginal null, record, lifeMs 0, ready true, perk (cleaned), lives 3, nukes (perk A ? dv('ability.wipeCapacity',1) : 0), nukeCD 0, pullCD 0, pullT 0, pullReadyT 0, invuln 4, deadT 0, outSince null, outSerial 0, input blank, inputAt 0`.
   - `p` becomes the local player, `state.teamSeats=count`, the personal fields are loaded, and `coop.health=scale`.
   - `state.recordMode='coop'`.
6. `arcadePositionContestants(0)` places everyone in their pid's booth; `coop.notice=''`.
7. Reset `link.seq=-1`, `link.action=-1` on every link.
8. Broadcast `start {epoch}`, then a full snapshot on the reliable channel.
9. Queue the event `voice {name:'intro',force:true}`, show `#coopLeaveGame`, `coopSave()`, `updateHUD(true)`.

Guest `coopBeginClient(epoch)` (3971-3976):
- Reset prediction and remote motion.
- If `seenEpoch!==epoch`, this is a new run:
  - `running=false`, base `resetRun(false)`, `state.perk='A'`, `audio.resetVoice()`, `audio.resetMusic()`;
  - `inputSeq=actionSeq=lastEvent=lastSnapshot=0`, `seenEpoch=epoch`.
- Rebuild `coop.players` from the last lobby roster as placeholders:
  - `x=480+(pid-1.5)*38`, `y=350`, `vehicle null`, cleaned perk, `lives=q.lives??3`, `nukes` = 1 for perk A else 0, all cooldowns 0.
- Load the local player, then set `running=true`, `runEpoch=epoch`, `localMenu=null`, `remoteMode='play'`, `lastPacket=now`, `mode 'play'`.
- Close overlays, hide the wait screen, show the leave button, `audio.init()`, `enterImmersive()`, focus the canvas.
- The first snapshot replaces all of this.

### 3.4 Host step (one authoritative simulation)

- The `update` wrapper (4547-4555):
  - A running guest returns immediately and never simulates.
  - Not running → base update.
  - Host: `coopSwitch(coopLocal())`, `coopPrepareMotion` for every player, base `update(dt)`, switch back to local, `coopSave()`, prepare motion again.
  - Then, if mode is `'play'`: when `!coopAnyAlive()`, `teamWipeT+=dt`, and at `≥1.1 s` call `endRun(false)`; otherwise `teamWipeT=0`. (Solo uses `state.deathWait=1.1` instead; the base skips that in co-op, 1331.)
- Inside base `update` (3089+):
  - perk timers tick per connected player (3096);
  - `updatePlayer` (wrapped) runs once per connected player with lives > 0;
  - enemies each switch `p` to their nearest living player before their AI runs (2897);
  - the boss uses its nearest player (wrapper);
  - pickups go to the nearest eligible living player (wrapper);
  - enemy bullets hit the first living player they touch within `q.r+b.r-2` (2963);
  - mines use `coopAreaHit(e,62,true)` (2940);
  - hazards use `coopAreaHit(h,h.r,true)`;
  - boss body contact uses `coopAreaHit(boss,boss.r-5,false,true)` (3059);
  - Geometry contact runs per living player (657);
  - the wave clears only while `coopAnyAlive()` (3126).
- Players cannot hurt each other (no friendly fire in core rooms).
- Any player's death sets the global `state.freeze=.12`, which pauses the whole step. It also resets the shared chain and multiplier (base `hitPlayer` 1331).

### 3.5 Losing lives, out state, team wipe

- `hitPlayer` wrapper (4579): ignore when the current player is disconnected or has lives ≤ 0. Remember `lives=state.lives`, run base `hitPlayer`, then `coopSave()`.
  - If lives dropped, queue event `notice {text:'P'+n+' DOWN / '+lives+' LIVES LEFT'}`.
  - If lives are now ≤ 0: `p.deadT=999`, `p.vehicle=null`. If `outSince` is not finite, set `outSince=state.t` and `outSerial=(outSerial||0)+1`.
- A player with lives > 0 and `deadT>0` respawns after base `deadT=.85` with 6 s pickup invulnerability. The base respawn picks the safest of five spots (2860).
- An out player (lives 0) is not updated, not drawn and not targeted. They come back in any of four ways:
  - **Next room**: the `placeAtEntry` wrapper revives them. See 3.9.
  - **Team extra life**: see 3.6.
  - **Claim a spare life**: see 3.7.
  - **Continue**: see 3.10.

### 3.6 Team extra lives (`addScore` wrapper, 4582)

- The base adds score to the shared `state.score`. While `score>=extraAt`, `extraAt+=250000` and the current `p` gets `lives++`.
- The wrapper (host, running): `extra=round((extraAt_after-extraAt_before)/250000)`. If `extra>0`:
  - `coopSave()`;
  - every other connected player gets `lives+=extra`, and if their `deadT>10` (out) they get `deadT=.85`, `invuln=4`, `outSince=null`;
  - if the current player had lives ≤ 0 before and has lives > 0 now, it gets the same revive values.
- Disconnected players get no extra life.

### 3.7 Claiming a spare life (3539-3556)

- `coopLifeWait(q)=max(0, 30 - (state.t - q.outSince))`. This counts simulation seconds of play, so it stops while the host is paused.
- `coopLifeDonor(q)`: among other players that are connected, alive (`deadT<=0`) and have lives > 1, pick the one with the most lives. Ties go to the lowest pid.
- `canClaimLife(q)` requires all of: running, mode `'play'`, phase not `'transition'`, `q.connected`, lives ≤ 0, `outSince` finite, `wait≤1e-7`, and a donor.
- `coopClaimLife(serial=p.outSerial)`: fails unless `canClaimLife()` holds and `serial===p.outSerial`, which blocks a stale claim from an earlier out. Then:
  - Guest: send `action {seq:++actionSeq, action:'claimLife', outSerial}`.
  - Host (for itself, or inside `coopWith(guest)` from the action), in order:
    1. the donor loses one life (`coopWith(donor, state.lives--)`);
    2. the claimer gets `lives=1`, `outSince=null`, `deadT=.85`, `invuln=4`, `vehicle=null`, `r=10`, and `coopSave()`;
    3. show the notice `'P'+a+' CLAIMED A SPARE LIFE FROM P'+b+' / '+donorLives+' LEFT'` for 5 s on the host, and queue the same text as a `notice` event;
    4. `audio.play('power')` (also sent as a sound event), then `updateHUD(true)`.
- Triggers: Space (`usePerkAction` → `coopClaimLife` when out, 1151), the `#coopClaimLife` button (7367), and gamepad LT (button 6), or LB/RB (4/5) outside Ringfall, on a rising edge while out (8937).

### 3.8 Movement input: commands, resend window, host replay

**Guest capture** (`coopFrame` 4169-4186 → `coopCaptureMotion` 3640-3648):
- Runs every rendered frame with the frame `dt`, which is capped at 0.085 s.
- The input is `document.hidden ? blank : (coop.testInput || inputVector())`.
- Capture happens only when all hold: mode `'play'`, lives > 0, `deadT≤0`, phase not `'transition'`, `freeze` not > 0, and `!arcadeInputBlocked()`.
- If the guest has a local menu open while the host is in `'play'` (`remoteMode==='play'`), the guest captures **blank** input instead, so its character stands still but the command stream keeps flowing (4184). That branch checks lives > 0, `deadT≤0` and `freeze` not > 0, but not the `transition` phase or `arcadeInputBlocked()` (a blocked `coopPredict` does not move, but the blank command is still pushed and sent).
- `prediction.accumulator=min(0.2, acc+dt)`. While `acc+1e-8≥STEP` (1/60):
  - `acc-=STEP`;
  - if 120 commands are already pending, set `acc=0` and stop;
  - else push `{seq:++prediction.seq, mx, my, angle, firing}` (cleaned);
  - set `previous={x,y}` of `p`, and run `coopPredict(STEP, command)`.
- Capture happens only while `prediction.epoch===p.motionEpoch`.

**Guest send** (wire tick, every 50 ms, 4166):
- Message: `{t:'input', seq:++inputSeq, motionEpoch:prediction.epoch, commands:[[seq,mx,my,angle,firing],...]}` on the fast channel.
- It carries **every unacknowledged command** (up to 120). That is the resend window: any lost or reordered packet is repaired by the next one.

**Host accept** (`coopAcceptMotion` 3595-3606), after message checks (`running`, integer `seq > link.seq`, `≤2147483647`):
- `coopPrepareMotion(q)` first.
- Reject the whole message if `motionEpoch!==q.motionEpoch`, `commands` is not an array, or it has more than 120 rows.
- Each row must be an array of exactly 5 values. `row[0]` must be an integer, strictly increasing within the message, and `≤ motionAck+120`.
- `coopCleanInput`: `mx,my,angle` finite and `firing` boolean. Clamp `mx,my` to [-1,1], normalize `angle` via `atan2(sin,cos)`, and scale `(mx,my)` to length 1 if longer. Any bad row rejects the message.
- Queue each command with `seq>motionAck` that is not already queued (`Map` by seq).
- `q.input` = last command (only when the list is non-empty); `q.inputAt=now` on every accepted message, even one with an empty `commands` list, so an idle guest never goes "stale". `link.seq=msg.seq` only on success.

**Motion epoch** (`coopMotionKey` 3584, `coopPrepareMotion` 3585-3589, host only, guests only, not pid 0):
- The key joins: `runEpoch, circuit.current, state.mode, phase==='transition', freeze>0, entrance.active, !!roomBriefing, arcadeInputLock>0, gClassChoice.active, q.connected, q.lives>0, q.deadT>0, vehicle type or 'foot'`.
- When the key changes (or on `force`): `motionEpoch++`, `motionAck=0`, new empty queue, `credit=0`, `_motionInput=null`, `_motionSteps=[]`.
- It is prepared before and after every host step, and in every snapshot.

**Host replay** (`coopTakeMotion` 3607-3616, `updatePlayer` wrapper 4556-4563, `coopMoveHost` 3617-3629):
- Per step, for each guest with lives: `credit=min(0.1, credit+dt)`.
- `count = queue.size>6 ? 3 : 1`. For up to `count` times, while `credit+1e-8≥STEP`: take the command `motionAck+steps+1`; stop at a gap; `credit-=STEP`. So the host catches up at most 3 inputs per step, and only spends time it previously waited.
- `_motionInput` = the last taken command, or blank with `angle=q.aim` (neutral, keeps aim).
- Base `updatePlayer` runs with `p=q`. `inputVector()` returns `coopInputFor(p)` for non-local players on the host (8897):
  - `_motionInput` if set;
  - else blank (with aim) when out, disconnected, or `now-inputAt>350 ms`;
  - else the latest received input.
- Aim and firing come from that one input. Firing is checked once per step.
- Movement for a guest goes through `coopMoveHost`:
  - each taken command runs `stepPlayerMovement(STEP, cmd)`;
  - for the 2nd and later commands it also subtracts `STEP` from `rollT` (the first step's roll time was already advanced by `updatePerkTimers`).
- With no command: if `rollT>0`, the accepted roll keeps moving with the neutral input and `credit-=dt` (floored at 0); otherwise `moving=false` and the distance is 0.
- After the step: `motionAck` = the last taken seq, and `_motionInput=null`.
- The host's own player (pid 0) uses its devices directly.

### 3.9 Guest prediction and correction

- `coop.prediction={epoch, seq, ack, pending[], accumulator, previous}`; `coop.visualError={x,y}`.
- `coopPredict(dt,v,replay)` (4187-4195): nothing while `arcadeInputBlocked()`.
  - If starting perks are enabled, `rollT-=dt`.
  - Then `stepPlayerMovement(dt,v,{worldEffects:false})` inside `coopPredictionWorld`, which temporarily moves enemies and the boss to their latest authoritative poses (not the smoothed ones) and sets `tLocal.coreClock=-1`.
  - When not replaying, it also predicts fire cooldown: `fireT-=dt`. If firing, not rolling, `fireT≤0` and the phase is combat/boss/intro/bossIntro, then `fireT=WEAPONS[gun].rate/(1+bonusValue('rate'))/specializationScale(gun)` and a vehicle gets `flash=.05`. No bullets are made locally.
- Reconcile on every accepted snapshot (`coopReconcileMotion` 3649-3658):
  - Reset prediction to `(q.motionEpoch, ack)` if any of: reset requested, epoch mismatch, ack not an integer, `ack<prediction.ack`, or `ack>prediction.seq`.
  - Otherwise:
    1. remember `shown` = the render pose of the old local object;
    2. drop pending commands with `seq≤ack`, and set `prediction.ack=ack`;
    3. if the player is alive and not blocked, replay each pending command from the host's position (`coopPredict(STEP,cmd,true)`, setting `previous` before each);
    4. if nothing is pending, shift `previous` by the host correction `(q-old)`, or null it;
    5. set `visualError = shown - newRenderPose` when its length is < 160 px, else 0.
- `visualError` decays each frame by `exp(-dt*14)` (4178).
- Guest render pose (`coopRenderPosition` 3633-3639, local player only, not while `coop.rendering`) = `previous + (current-previous)*clamp(acc/STEP,0,1) + visualError`. This sub-step blend gives smooth motion between 60 Hz steps.
- Reset triggers from the snapshot: room changed, phase left `transition`, `remoteMode!==serverMode`, or the local `motionEpoch` changed.
- The render wrapper (8947-8953) moves the local player (and a copy of its vehicle) to the render pose, sets `coop.rendering=true`, renders, and restores in `finally`. The camera also follows `coopRenderPosition(local)` (7394).

### 3.10 Snapshots (host → guests)

- Timer: `setInterval(coopWireTick,50)` (4227), so 20 Hz, independent of drawing and of steps.
- Each tick while running: pack a snapshot and broadcast it on the fast channel. Then, if any events are queued, send `events` with up to 128 of them on the reliable channel.
- `coopSnapshot(full)` (4000-4016):
  - Runs `coopSave()` and prepares motion for all players first.
  - `sentAt = coop._poseAt ?? now`. `_poseAt` is the wall-clock time of the last completed step's boundary: `timestamp-(accumulator-STEP)*1000/simSpeed`, set before each `update` (8956).
  - Players omit `token, peer, input, inputAt, forfeited`, and also omit `record` unless `full`, mode is not `'play'`, or `frameSeq%10===0` (tested before the increment, so `seq` 1, 11, 21 …).

| Field | Content | Rounding / cap |
|---|---|---|
| `t` | `'state'` | |
| `seq` | `++frameSeq` (reset to 0 at match start) | |
| `epoch` | `runEpoch` | |
| `sentAt` | pose clock, ms | raw |
| `serverMode` | host `state.mode` | |
| `world` | whole `state` minus `exitIdle` and `_*` keys, Sets, functions | top-level numbers to 0.001; nested objects raw |
| `players` | every player (connected or not) | top-level numbers to 0.001; nested raw |
| `circuit` | whole `circuit` object | raw |
| `room` | current theme id | raw |
| `doors` | `[open,timer,warn]` per door | raw |
| `enemies` | rows (3.11) | numbers to 0.01, trailing nulls trimmed |
| `boss` | whole boss object or null | raw |
| `bullets`, `enemyBullets`, `pickups` | rows | 0.01 |
| `gifts` | `sponsorGifts` | raw |
| `rides` | `abandonedRides` | raw |
| `flames` | last 80, rows | 0.01 |
| `lines` | `shotLines` | raw |
| `explosions` | last 35 | raw |
| `floaters` | last 22 | raw |
| `hazards` | all | raw |
| `particles` | last 85, rows | 0.01 |
| `decals` | last 65 | raw |
| `music` | `audio.track.currentTime` | raw |

- Size fallback, measured in UTF-8 bytes:
  - `>57000`: `particles=[]`, `flames` last 35, `decals=[]`, `floaters` last 12;
  - still `>62000`: `particles`, `flames`, `decals`, `floaters` all empty.
  - `coopSend` then drops anything over 65000 chars or bytes **silently**.
- Full snapshots (`coopSnapshot(true)`, reliable channel) go out at match start and on join or rejoin.
- Non-full snapshots also go out on the reliable channel after `continueGame`, `endRun` and every Gauntlet class-choice change.

### 3.11 Row field lists (`COOP_FIELDS` 3978-3983)

- Enemy rows: the common 30 fields, plus one room's block, chosen by the enemy type's spec table (`X_SPECS`, then `GEO_`, `G_`, `T_`, `R_`, `H_`). `type` is always index 1, and `coopUnpackRows` reads `row[1]` to choose the key list.
  - common (30): `id type x y hp maxHp speed r value walk hit shootT tell aim heading dead spawn seed mineT burnT burnTick burnDmg claimRolled claimable claimT credited ramT lock hpScale baseHp`
  - geometry +9: `gvx gvy geoAge geoDash geoTurn geoActive geoEat geoOwner geoTail`
  - gauntlet +11: `gAge gPhase gPause gKind gKey gSource gAction gWindup gVX gVY gSummon`
  - tilt +8: `tAge tPhase tOpen tPause tCarry tTell tAttack tOwner`
  - robotron +8: `rAge rStun rDX rDY rMade rSpawnT rTarget rHuman`
  - halo +25: `hShield hShieldMax hRegenT hStun hAge hFear hReveal hNails hNailT hAction hTimer hRecover hAim hDashX hDashY hPhase hPhaseT hEnraged hPartner hDodgeCD hLeader hBurst hBurstT hGrenadeT hEvade`
  - experiment +12: `xAge xPhase xPause xWeak xHeld xCapture xHitCD xCar xOpen xWindup xVX xVY`
- The other row lists:
  - bullets (16): `x y vx vy angle type t r gHero hKind hWeapon hThrown weaponKind weaponLevel tBounces inkKind`
  - enemyBullets (13): `x y vx vy type t r rAge rBounces rSpeed hKind hSpeed inkKind`
  - pickups (8): `id type x y t max bob collected`
  - flames (8): `x y vx vy t max size seed`
  - particles (9): `x y vx vy t max c size gravity`

### 3.12 Guest: applying a snapshot (`coopReceiveState` 4099-4130)

Validation, in order. Any failure drops the whole snapshot silently.
1. `epoch===runEpoch`, integer `seq>lastSnapshot`, `world` and `circuit` present, `players` 1-4.
2. `sentAt` finite and not older than the newest pose already seen.
3. `circuit.current` is a known room or secret; `world.round` is an integer ≥ 0; every player passes `coopInventoryValid`, `coopPidValid` (integer 0-3) and `coopVehicleValid` (null, or a known type with finite `hp` and `ttl`); and `xSnapshotValid` passes (2374, themed rooms).
4. Each capped array exists and is within `COOP_LIMITS`: enemies 240, bullets 800, enemyBullets 220, pickups 350, gifts 12, rides 12, flames 160, lines 24, explosions 60, floaters 40, hazards 40, particles 150, decals 140.
5. Gifts: known boost type, integer tier 1-5, owner is a listed pid, integer index 0-2, finite `x y bob lock`, unique `owner:index`.
6. Every row is an array with length between 4 and its field list's length. Rows are unpacked into objects (this mutates the message).
7. The local player exists, with finite `x,y` and a known weapon. For guests: an integer `motionEpoch≥1` and an integer `motionAck` in 0..2^31-1.

`coopInventoryValid` (4081-4092):
- `weapon` is known.
- `weaponSlots` has ≤ 3 distinct known non-blaster types, each with `t,max,fireT` finite and ≥ 0.
- `hGuns`: 1-3 known guns, each with finite `ammo` ≥ 0 and `level` an integer 1-3; `hSlot` is a valid index.
- `rollCD` is in [0,3] and `rollT` in [0,0.38]; all three roll fields are finite.
- `inkOriginal`, `hOriginal` and `themeOriginal` are non-nested and valid recursively.
- `giftBonus`: known boosts, integers 0..1000.
- `bonuses`: known boosts, finite, 0..100 for luck and 0..100000 for the others.
- `bonusCount` is an integer 0..100000.
- `weaponLevel` is an integer 1-3.

Apply, in order:
1. `changed` = the room differs, or the local phase was `transition` and the new one is not. `resetMotion = changed || remoteMode!==serverMode || local motionEpoch changed`.
2. `coopRememberMotion(msg, changed || remoteMode!==serverMode)`.
3. Set `lastSnapshot`, `lastPacket=now`, `stats.snapshots++`, `remoteMode=serverMode`.
4. `state={...world}`, `circuit`, `room`, `adaptivePrepare(room)`.
5. Players: names re-sanitized; a player keeps its previous `record` if this snapshot left it out.
6. `p=coopLocal()`, and the local player's seven personal fields go into `state`.
7. Replace enemies, boss, bullets, enemyBullets, pickups, gifts, rides, flames, lines, explosions, floaters, hazards, particles, decals.
8. Copy door `open/timer/warn` onto the existing door objects.
9. `coopReconcileMotion`, then `coopInterpolateMotion(0)`.
10. If `changed`: `makeFloor(room)`, `paintRoomFloor()`, `clearInputs()`, `lastLocalInput=blank`.
11. If the server mode is `'end'`, clear `localMenu` unless the guest is in records opened from the end screen.
12. Mode:
    - a local menu wins, so `state.mode=localMenu`;
    - else server `'play'` → `'play'` (close overlays and the wait screen if it was not already play);
    - server `'end'` → `'end'` (`coopEndUI()` on entry);
    - anything else → `'netwait'` with the wait screen "HOST PAUSED".
13. Hide the wait screen in a local menu, in play, or at the end.
14. `recordObserveClient()`.
15. Music: with no local menu, in play, if `|track.currentTime-music|>2 s`, seek to the host's time.
16. The Gauntlet wrapper (7665-7669) then forces `classChoice` mode and its overlay while a class choice is active.

### 3.13 Smoothing other entities (remote interpolation, 4017-4080)

- Tracked entities: other players (key `player:pid`, phase `connected/alive/dead/vehicle/rolling`), enemies (`enemy:id`, phase `type/dead/claimable`), pickups (`pickup:id`, phase `type`), and the boss (`boss:id|house`, phase `type/dead/phase`).
- On each accepted snapshot (`coopRememberMotion`):
  - reject if `sentAt<latest`;
  - if there is no motion clock yet, or more than 750 ms passed since the last arrival, start a new clock with `time = max(old time, sentAt-100)` (or `sentAt-100`);
  - then `latest=sentAt`, `arrived=now`, `elapsed=0`.
- Per entity:
  - Start a new track if the phase changed or the entity jumped more than `max(90 px, 0.8 px/ms × Δt)`.
  - Store `pose {x,y,at,key}` on the entity as `_coopMotionPose` (the authoritative position).
  - Replace a same-time sample.
  - Keep both ends of the visible segment: drop leading samples while `samples[1].at≤time`, and keep at most 8 (drop from index 2).
  - Delete tracks for entities that are gone.
- Every frame (`coopInterpolateMotion(elapsed)`; `elapsed` is the uncapped frame time, clamped to 0.25 s):
  - `motion.elapsed += ms`;
  - `target = latest + min(100, elapsed) - 100`;
  - `rate = clamp(1+(target-time-ms)/500, 0.9, 1.15)`;
  - `time = min(latest, time+ms*rate)`;
  - each entity is drawn at the linear blend of the two samples that bracket `time`.
- The result: remote things are shown about 100 ms behind the host, never extrapolated past the newest pose, and the playback rate drifts 0.9-1.15× to follow the buffer.
- A reset (room or mode change) puts every entity back on its authoritative pose and clears the clock.
- Guests also advance cosmetics locally each frame in play (4179-4182): bullets and enemy bullets by `v*dt`, flames (with `t` decreasing), explosions `t`, shot lines `t`, plus the room FX steps (Geometry visuals, Ringfall, Robotron, Tilt and Gauntlet FX). Particles, floaters and decals are **not** advanced.

### 3.14 Events (reliable, host → guests)

- `coopEvent(type,data)` (3674) queues `{id:++eventSerial, type, ...data}` only on a running host. At most 128 are queued; the oldest is dropped.
- The guest (4131-4146) skips an event with a non-integer or old id. It **consumes but ignores** events while a local menu is open or in `netwait`. It handles at most 128 events per message.

| # | type | fields | sent from | guest check → action |
|---|---|---|---|---|
| 1 | `geoBurst` | x,y,color,radius,shape,angle,seed | 534 | Geometry room; finite x,y,radius; known shape → `geoBurst(x,y,GEO_COLORS[shape],clamp(radius,10,100),shape,angle or 0,seed>>>0,false)` (the colour field is ignored) |
| 2 | `hSound` | sound | 5968 | Ringfall; sound ∈ gun ids + `overcharge`,`melee`,`reload` → `hSound(sound,false)` |
| 3 | `rEMP` | x,y | 5518 | Robotron; finite → `rRing(x,y,'#9efffb',1000,.75,false)` |
| 4 | `rRing` | x,y,color,radius,life | 5522 | Robotron; `#rrggbb` → `rRing(...,clamp(radius or 80,1,1000),clamp(life or .4,.05,3),false)` |
| 5 | `hBurst` | x,y,color,power | 6153 | Ringfall; hex → `hBurst(x,y,color,clamp(power or 1,.1,4),false)` |
| 6 | `rBurst` | x,y,color,power | 5527 | Robotron; same clamp |
| 7 | `tBurst` | x,y,color,power | 5193 | Tilt; same clamp; also flashes a bumper for 0.2 s when x,y are within 2 px of it |
| 8 | `gBurst` | x,y,color,power | 4746 | Gauntlet; same clamp |
| 9 | `voice` | name, force | `audio.say` patch | `audio.say(name,!!force)` |
| 10 | `sound` | name | `audio.play` patch | `audio.play(name)` |
| 11 | `stopVoice` | — | `audio.stopVoice` patch | `audio.stopVoice()` |
| 12 | `notice` | text | 3555, 4579, 2839 | `coopNotice(text.slice(0,150),4)` |

- The host itself never shows event-only notices (`P# DOWN`, a guest's gift pick).

### 3.15 Messages (16 types)

- Each message is a JSON object on a data channel.
- Receive guard (3784-3790): the message must be a string of at most 65000 chars and 65000 bytes, parse as a non-array object, and the link must be under 240 messages in the current 1-second window. Later messages in that window are dropped.
- Guard order: string and ≤ 65000 chars → rate count (a message counts even if a later check drops it) → ≤ 65000 bytes → JSON object. `link.lastHeard` (and `stats.received`) update only for a message that passes all of these; handler exceptions are caught and logged as "Invalid co-op packet:".

| t | direction | channel | fields | host / guest handling |
|---|---|---|---|---|
| `hello` | G→H | control | `build, name, token` | join handshake (3.16) |
| `welcome` | H→G | control | `build, pid, code, running` | guest: build must match, pid 1-3 → accepted, clear timers, `hostRetry=0`, `myId=pid`, show the room panel, status "You are P{n}…" |
| `reject` | H→G | control | `text` | guest: text ≤ 180 chars (default "Cannot join this room."), error status, close the link. In a run → wait screen "CONNECTION LOST" + text + retry note; in the lobby → show the connect panel. The host closes the link 150 ms after sending |
| `lobby` | H→all | control | `players[{pid,name,ready,perk,connected:true,lives}], running` | guest: ≤ 4 players, pids valid. If `!running`: leave the run, keep the roster, mode `lobby`, stop voice, show the lobby. Always refresh the lobby UI |
| `start` | H→G | control | `epoch` | `coopBeginClient(epoch)` |
| `state` | H→all | fast (periodic), control (full or event-driven) | snapshot | 3.12 |
| `events` | H→all | control | `events[≤128]` | 3.14 |
| `input` | G→H | fast | `seq, motionEpoch, commands[≤120][5]` | 3.8 |
| `action` | G→H | control | `seq, action, outSerial?` | table below |
| `perk` | G→H | control | `perk` | lobby only (`!running && !starting`), known perk id. If changed: set it, un-ready, broadcast the roster |
| `ready` | G→H | control | `ready` (boolean) | lobby only → set, broadcast the roster |
| `ping` | G→H | control | `at` (guest `performance.now()`) | reply `pong {at}` |
| `pong` | H→G | control | `at` | `coop.ping=clamp(now-at,0,3000)` (never shown) |
| `bye` | G→H | control | — | `forfeited=true`, close the link |
| `shutdown` | H→all | control | — | guest: `running=false`, `remoteMode='lost'`, close quietly, mode `netwait`, stop voice and music, wait screen "HOST LEFT THE SHOW" |
| `gclass` | G→H | control | `token, hero` | Gauntlet class choice (7659-7664) → `gChoiceAccept` |

- Host-side messages other than `hello` require an accepted link whose player exists and is connected (3864).
- Actions (3868-3872) require running, host mode `'play'`, and an integer `seq>link.action`. The seq is consumed even when the action is unknown or refused.
  - `claimLife` (needs integer `outSerial`): `coopWith(q, coopClaimLife(outSerial))`. It is allowed while out.
  - Every other action needs `q.lives>0 && q.deadT<=0` and then runs inside `coopWith(q, …)`:

| action | host call |
|---|---|
| `briefing-skip` | `arcadeDismissRules()` |
| `perk` | `usePerkAction()` (wipe, throw-swap, pull, roll) |
| `bomb` | `coopBase.useNuke(false)` |
| `exitVehicle` | `coopBase.leaveVehicle(false)` |
| `gauntletPotion` | `gPotion()` |
| `tiltMagnet` | `tMagnet()` |
| `robotronEMP` | `rEMP()` |
| `experiment-<id>` | `xAction(id)` |
| `halo-<action>` | `hAction(action)` |

- Guests send actions through `coopAction(action)` (4196), which only works while running, in mode `'play'`. The call sites are 1151 (perk), 4580 (bomb), 4581 (exit vehicle), 1551, 2041, 4798, 5220, 5516 and 6026.

### 3.16 Join handshake, version check, rejoin

1. **Host a show** (`coopStartConnection('host')` 3930-3945):
   1. `coopDisconnect(false)` resets any old session.
   2. Read the options. Without `RTCPeerConnection`, relay mode is required.
   3. Room code = `coopRandom(8)` from the alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (32 symbols, `byte%32`, via `crypto.getRandomValues`).
   4. `signalToken=coopRandom(24)`; peer id `'bmbp5-'+code`.
   5. Session token: read `sessionStorage['bmbp5-session-'+code]`, or make a new `coopRandom(24)` and store it. Save the name to `localStorage['bmbp5-name']`.
   6. Status "Connecting to the room service…", and disable both buttons.
   7. Open the socket.
   8. Host player `{pid:0,name,token,connected:true,ready:true,perk:'A',lives:3,nukes:0,nukeCD:0}`, status "Share this code with up to three friends."
2. **Join**:
   1. Code = `coopCode(input)`: uppercase, keep `[A-Z0-9]`, first 8. It must be exactly 8 characters, or the error is "Enter the eight-character room code from the host."
   2. Peer id `'bmbp5-guest-'+coopRandom(16)`.
   3. Open the socket; status "Finding the host…"; `coopConnectHost()`.
3. **Connect**:
   - WebRTC: the guest creates a link to `'bmbp5-'+code` with connection id `'dc_'+coopRandom(12)`, creates both channels, and sends `OFFER`.
   - Relay: the guest creates a relay link and immediately runs its `onopen`.
4. When the guest's control channel opens: `hostLink=link`, send `hello {build:COOP_BUILD, name, token}`, status "Connected. Waiting for the host to accept the player."
5. **Host `coopHello`** (3832-3858):
   - **Relay resume**: on an already-accepted relay link, if relay mode is on, the player with the same pid and peer exists, and the token and build match → resend `welcome`. If running, also reset their input, set `invuln=max(invuln,3)`, force a new motion epoch, and send `start` plus a full snapshot. Then broadcast the roster. Otherwise ignore.
   - Otherwise, check in order:
     1. build mismatch → reject "Different game version. All players need the same online HTML file.";
     2. token not `^[A-Z0-9]{24}$` → reject "Invalid session. Leave and rejoin the room.";
     3. find the player with this token and `!forfeited`; if already connected → reject "This player is already connected.";
     4. no such player and running → reject "The show has started. New players can join the next lobby.";
     5. new player: take the lowest free pid of 1-3, or reject "The room is full. Four players maximum."; remove any stale entry with that pid; create `{pid,name:safe,token,connected:true,ready:false,perk:'A',lives:3,nukes:0,nukeCD:0}`.
   - Then:
     1. `connected=true`, `ready=running||ready`, `peer=link.remote`, reset input, `forfeited=false`. If running, force a new motion epoch.
     2. Accept the link (`link.pid`, clear its timeout), and send `welcome`.
     3. If running: `invuln=max(invuln,3)`, `coopRescale()`, send `start`, send a full snapshot.
     4. Broadcast the roster; host notice "{name} joined the show." (4 s).
- **Version check.** `COOP_BUILD='bmbp-online-27-movement-replay'` is compared at three points: the host ignores an `OFFER` whose `metadata.game` differs (3815, silent); `hello` rejects a different build; the guest ignores a `welcome` with a different build.
- **Rejoin mid-run.** The same token, not forfeited, gets the same seat and keeps everything the player had (lives, weapons, bonuses, position, and the old name: the name sent in the new `hello` is ignored). The player gets 3 s invulnerability, and enemies are rescaled.
- A guest that left with `bye` (the Leave button or page close) is forfeited and can only rejoin in the next lobby.

### 3.17 Signaling (PeerJS protocol) and transport options

- Default server `wss://0.peerjs.com/peerjs` (the input's default value, and the fallback when the field is empty).
- A hosting page may preset `window.BMBP_NETWORK_DEFAULTS={signal, relay}` (4219).
- URL query: `key=peerjs`, `id=<peer id>`, `token=<signalToken>`, `version=1.5.5` (3724).
- Client → server, as `{type, dst, payload}`:
  - `OFFER {sdp, type:'data', connectionId, label:'bmbp-control', metadata:{game:COOP_BUILD}, reliable:true, serialization:'raw'}`;
  - `ANSWER {sdp, type:'data', connectionId}`;
  - `CANDIDATE {connectionId, type:'data', candidate: RTCIceCandidate.toJSON()}`;
  - `RELAY <game message object>`;
  - and `{type:'HEARTBEAT'}` every 4.5 s while the socket is open (4160).
- Server → client:
  - `OPEN` (only the first one per socket): ready, resolves the connect promise, resets the signal retry. For any running guest it cancels the pending host retry and calls `coopRetryHost(50)`; in relay mode it first closes all links quietly, so the retry reconnects. Over WebRTC the retry is a no-op while the host link is still accepted.
  - `ID-TAKEN` fails with "This room code is in use. Host a new show."
  - `ERROR` fails with "The signaling server rejected the connection."
  - `EXPIRE`: a guest in the lobby sees "Room not found. Check the code and keep the host lobby open."
  - `OFFER`, `ANSWER`, `CANDIDATE` and `RELAY` carry `src` and `payload`.
- Incoming signaling must be a string of ≤ 100000 chars and a JSON object. `src` must be ≤ 100 chars and `connectionId` ≤ 80. `OFFER` is accepted only by a host, only with a matching build, and only with < 8 links.
- ICE candidates: the candidate string must be ≤ 2500 chars.
  - Candidates for an unknown connection go to `pendingICE` (up to 9 connection ids × 32 candidates) and are applied after the offer.
  - Candidates arriving before the remote description are buffered, up to 32 per link.
- Socket timeout: 14 s, with "The signaling service did not respond. Check the connection settings or use a private server." `onerror` gives "Cannot reach the signaling service. Check the internet connection or use a private server."
- When a ready socket closes:
  - `signalReady=false`;
  - relay mode closes all links;
  - notice (6 s) "Private relay offline. Trying to reconnect." or "Connection service offline. Existing player links can continue.";
  - `coopRetrySignal`: retries after `min(14000, 3500·2^min(n,2))` ms (3.5, 7, 14, 14 … s), with status "Connection service offline. Retrying automatically…" on each failure.
- ICE servers: `[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]`, plus an optional `{urls:turn, username, credential}`. `iceTransportPolicy` is `'relay'` when "Use the TURN relay for all game traffic" is checked, else `'all'`.
- Data channels: `bmbp-control` `{ordered:true}` (reliable), and `bmbp-state` `{ordered:false, maxRetransmits:0}` (the fast channel). The guest creates both. A channel with any other label is closed.
- A link closes when its connection state is `failed` or `closed`, or when the control channel closes.
- **Private relay** (the "Use the private signaling server to relay game traffic" checkbox):
  - Game messages travel as `RELAY` through the socket, and both channel roles share it. A fake channel reports the socket's `bufferedAmount`.
  - The host creates a relay link when the first `hello` arrives from a new `src` (< 8 links).
  - It needs a custom server that forwards `RELAY`. That server is not in this repo, and `*.peerjs.com` is rejected.
- Option errors (3676-3682):
  - "Use a ws:// or wss:// signaling address." (wrong protocol, or a username or password in the URL)
  - "An HTTPS page needs a secure wss:// signaling server."
  - "Enter a valid turn: or turns: relay address." (the address must match `/^turns?:[^\s]+$/i`)
  - "Enter a TURN relay before you enable relay-only mode."
  - "Private relay mode needs your own server, not the public PeerJS service."
  - "This browser needs private relay mode for online play. Solo play is still available."

### 3.18 Liveness, timeouts, retries

| Rule | Value | Line |
|---|---|---|
| Wire tick (snapshot, input, heartbeat, ping) | every 50 ms | 4227 |
| Guest ping | every 1000 ms once accepted | 4165 |
| Signaling heartbeat | every 4500 ms | 4160 |
| Host drops an accepted link with no message for | 12000 ms | 4162 |
| Guest shows "WAITING FOR THE HOST" after no snapshot for | 3500 ms (only in play; clears inputs, mode `netwait`) | 4172 |
| WebRTC link not accepted within | 23000 ms → "No direct connection. Both players may need a TURN relay. See Connection settings." | 3778 |
| Relay link not accepted within | 18000 ms → "No relay response. Check that the private server and the host room are open." | 3767 |
| Socket open within | 14000 ms | 3735 |
| Guest reconnect to host (only while running) | `min(10000, 2000·2^min(n,3))` ms: 2, 4, 8, 10 s… | 3713 |
| Signaling reconnect | `min(14000, 3500·2^min(n,2))` ms | 3693 |
| Send back-pressure: drop if `bufferedAmount` > | fast 100000 B, control 350000 B | 3671 |
| Max message | 65000 chars and 65000 bytes | 3672, 3785 |
| Rate limit per link | 240 messages per 1 s window | 3786 |
| Sound-event throttle | 65 ms per sound name | 4618 |
| Remote input considered stale after | 350 ms | 3580 |

- A link timeout during a guest's run shows the wait screen "CONNECTION LOST" with text + " Retrying automatically, or leave to return to solo play."
- **Guest disconnect** (3905-3909): `lastPacket=0`, `remoteMode='lost'`, clear inputs, mode `netwait` (run) or `lobby`, stop voice and music.
  - In a run: wait screen "CONNECTION LOST" / "Trying to reconnect. Keep this page open, or leave to return to solo play."
  - In the lobby: error status "Connection lost. Check the room code and relay settings."
  - Then `coopRetryHost()`. It only retries in a run.
- **Host sees a guest disconnect** (3902-3904):
  - `connected=false`, input reset;
  - a vehicle is left behind as an abandoned ride at the player's position (it keeps its `hp`, `ttl` and `hit`), and the player goes on foot with `r=10`;
  - notice "{name} disconnected." (6 s);
  - running → `coopRescale()`; lobby → remove the player;
  - broadcast the roster.
- **Leaving** (`coopDisconnect` 3947-3958):
  1. `recordCheckpoint()`, `records.run=null`, reset prediction and remote motion.
  2. `closing=true`, `session++`, clear both timers and retry counts.
  3. Farewell: the host broadcasts `shutdown`; a guest sends `bye`.
  4. Close all links quietly, cancel and close the socket.
  5. Reset `role='solo'`, `running=false`, `myId=0`, `signalReady=false`, `players=[]`, `pendingICE`, `events=[]`, `hostLink=null`, `localMenu=null`, `seenEpoch=-1`, `notice=''`, `testInput=null`. It does **not** clear `code`, `token`, `peerId`, `signalToken`, `options`, `runEpoch`, `frameSeq`, `eventSerial`, `lastEvent`, `lastSnapshot`, `inputSeq`, `actionSeq` or `remoteMode`; the next host, join or run start overwrites them.
  6. Reset the UI: enable the buttons; hide `#coopWait`, `#coopTeam`, `#coopNotice`, `#coopLeaveGame`, `#coopEndLeave`; enable Continue and Again; show Restart; pause heading "BROADCAST PAUSED".
  7. Stop voice and music.
  8. If returning to the title: base `resetRun(true)`, title overlay, focus Start.
- `pagehide` sends the farewell (4228).

### 3.19 Lobby, perk choice, ready, returning to the lobby

- Opening the lobby (`coopOpen` 3929) is refused while running. It sets mode `lobby`, clears input, stops voice, shows `coopOverlay`, hides the wait screen, refreshes the UI and focuses the name field.
- `coopLobbyUI` (3912-3921):
  - Four seats. A connected seat shows the colour square, `P{n}`, name, `{perk} / {perk name}`, and `HOST`, `READY` or `NOT READY`. An empty seat shows `P{n}` and `OPEN SLOT`.
  - The connect panel is hidden once anyone is connected; the room panel shows the code.
  - Start shows only for the host, Ready only for guests. The perk select is disabled until the player has a seat, and during a run or its start.
  - The perk hint is the perk's hint + " Themed rooms disable starting perks; earned sponsor stats stay."
  - Ready label: "READY / CLICK TO CANCEL" when ready, else "READY".
  - Start: "START / {n} PLAYERS", disabled while fewer than 2 are connected or anyone is not ready.
  - Rule line: host "Choose your perk and wait for every friend to select Ready."; guest "Choose your perk, then Ready. Changing your perk cancels Ready."
  - Back is labelled "LEAVE" when connected, else "BACK". It also syncs the route note and the menu layout.
- The host is always ready. The host changing its own perk does not un-ready anyone. A guest changing perk un-readies that guest (host side).
- All 8 perks (A-H) are offered (1648). Perk A starts with 1 stored wipe.
- **Return to the lobby** (`coopReturnLobby` 4215-4217, host only): when running, both the host's Play Again ("RETURN TEAM TO LOBBY") and Restart go through the `startGame` wrapper to here.
  - `running=false`; keep connected players with `ready=(pid===0)`; mode `lobby`, clear inputs, stop voice and music, show the lobby, hide the wait screen.
  - Broadcast `lobby {running:false}`; status "The show is back in the lobby. Ready up for a new run."
  - Guests switch to the lobby when they receive it.

### 3.20 Doors and travel (`checkDoors` wrapper 4589-4595)

- Host only; guests never check doors.
- `doorLock=max(0,doorLock-dt)`; nothing happens while it is > 0.
- `all` = connected players with lives > 0. If there are none, or **any** of them is respawning (`deadT>0`), there is no travel.
- `side=coopAtDoor(all[0])` (the first portal whose `doorReached(side)` is true for that player). Every player in `all` must be at that same side.
- Then run `transition(port.to, side)` in the first player's context. The base transition rechecks the portal, and the room changes 1.25 s later.
- Out players (lives 0) are not waited for.
- **Entry** (`placeAtEntry` wrapper 4583-4587), for each connected player `i` of `n`:
  - an out player is revived: `lives=1`, `deadT=0`, `outSince=null`, reset to the blaster, `vehicle=null`, `r=10`, `grantInvulnerability()` (6 s);
  - base placement at the entry spot `[{480,113},{851,280},{480,445},{109,280}]` (or the adaptive equivalents), `doorLock=1`, `invuln≥2.5`;
  - spread along the door: `offset=(i-(n-1)/2)*32` px, on x for the north and south doors and on y for east and west.
  - Called on room entry, on the boss start, and at the end of the contestant entrance (`placeAtEntry(3)`).

### 3.21 Boss start and continue

- `startBoss` wrapper (4588): after base setup of the host, each other connected player gets `invuln=5`, `shield=max(shield,5)`, `deadT=0`, a spread gun, and `nukes = perk A ? min(nukes, wipeCapacity()) : 0`.
- `continueGame` wrapper (4597-4603):
  - Guests cannot continue.
  - Host requires: mode end, not a win, continues > 0.
  - Base continue (1333): stops voice, uses a continue (`continues--`, `usedContinues++`, room record `continues++`), mode `play`, host `lives=3`, `deathWait=0`, 6 s invulnerability, `invuln=4`, `shield=6`, spread gun, host at **(480,408)**; removes enemies within 160 px of the host (Gauntlet generators/wardens and experiment bosses are kept), clears all enemy bullets and hazards, and announces "BACK ON AIR!" / "Our next contestant looks strangely familiar." (voice `luckNeed`).
  - Then `teamWipeT=0`, and every other connected player gets `lives=3`, `nukes` kept only for perk A, `nukeCD=0`, `vehicle=null`, `r=10`, `deadT=0`, `outSince=null`, 6 s invulnerability, `invuln=4`, `shield=6`, spread gun, `x=480+(pid-1)*38`, `y=408` (Ringfall re-inits).
  - Then `coopSave()` and broadcast a snapshot.
  - Disconnected players are not revived.

### 3.22 Sponsor gifts, pickups, vehicles in co-op

- **Gifts**:
  - Each player (connected or not) gets 3 personal gifts (`owner=pid`, `index 0-2`, 2821).
  - Only the owner can take one, within 25 px, and only while living (`coopLiving`, so not while respawning) (2851). Taking one removes that owner's other gifts.
  - Each screen draws only its own local player's gifts (`drawSponsorGift` 3285); teammates' gifts are invisible.
  - On the host, a guest's pick queues the notice `{name} / TIER t / {detail}` instead of the banner (2838-2839).
  - After 10 s the arcade wrapper auto-picks the first gift for every seat that has not chosen (7141-7148).
  - The phase moves on when no gifts remain.
- **Pickups** (`updateItems` wrapper 4566-4574):
  - Each item's timer runs down; an expired item is removed.
  - The collector is the nearest living player within `max(pickupRange(q), vehicle?28:22)`, and visible in Gauntlet and experiment rooms.
  - In that player's context, the item is pulled toward them at `(jackpot?420:285)*dt` px while inside `pickupRange()`, and collected within 28 px (vehicle) or 22 px.
  - `pickupRange(q)` = (210 in `jackpot` / 69 in `bonus` or `secretBonus` / 55) × (1 + magnet bonus of `q`) × `dv('player.magnet',1)` (391).
- **Vehicles**:
  - A claimable vehicle is handled with the nearest player on foot (2897).
  - The `updateExpansion` wrapper (4575-4578) ticks other players' vehicle `ttl` (unless `vehicle.freezeTimer`) and `flash`, and ejects at `ttl≤0`. It does **not** tick `hit` (bug 2).
  - Vehicle entry protection ticks per player in `updatePlayer`.

### 3.23 Pauses and local menus

- **Host menus pause the team**: pause, map, help, records, settings, confirm and Dev Mode all change the host's `state.mode`, and guests then see "HOST PAUSED" (`netwait`).
  - Pause: heading "TEAM PAUSED", note "The whole team is paused. Keep this tab open."
  - Map note: "The whole team is paused. All survivors must use the same door to travel. Q or Escape closes the map."
  - A hidden tab pauses the host (8883), which pauses everyone.
  - The same `visibilitychange` handler on a guest calls the guest's `pauseGame` wrapper, so hiding a guest tab opens that guest's local settings menu; the game goes on and the guest's player stands still (blank commands) and can be hit.
- **Guest menus are local and the game goes on**: pause, map, help, records, settings, confirm and the theme guides set `coop.localMenu`, which overrides the server mode on every snapshot.
  - Pause: heading "SETTINGS", note "The game is still live. Your player can be hit while this menu is open."
  - Restart is hidden, and Leave game is shown.
  - Map note: "Combat continues while this map is open. Return to the arena to move. All survivors must use the same exit."
  - `closeMap` and `closeHow` go back to `'pause'` if they were opened from pause, else clear the local menu.
  - A guest opens the map only from play or pause; pressing Q again closes it.
- Guests cannot restart, continue or return to the lobby. The guest end screen is described in section 5.

### 3.24 Team panel, notices, revive panel (DOM HUD, every `updateHUD`)

- `coopUpdateTeam` (4204-4212):
  - Calls `coopReviveHUD()`.
  - `#coopTeam` is hidden when not running. Otherwise it holds one span per connected player: `<span style="--player-color:C"><b>P{n}</b> {lives}♥</span>`, or `OUT`.
  - `#coopNotice` text; later rules override earlier ones:
    1. host with only itself connected → "FRIENDS DISCONNECTED / 1× ENEMY HP";
    2. in play with the local player out → empty;
    3. in play with open portals and ≥ 1 living player at any door → "{ready}/{living} AT EXIT / ALL SURVIVORS USE THE SAME DOOR";
    4. an active `coop.notice` (until `noticeUntil`) wins.
  - The notice is hidden when the text is empty.
- `coopReviveHUD` (3557-3566) is visible while running, in play, connected, and (out or respawning). Strings are in section 5.
  - Button hidden while respawning, disabled unless `canClaimLife`.
  - Label "CLAIM P{n}'S SPARE LIFE · SPACE" when a donor exists and the wait is over, else "CLAIM A SPARE LIFE · SPACE".

## 4. Data tables

| Table | Value | Line |
|---|---|---|
| `COOP_BUILD` | `'bmbp-online-27-movement-replay'` | 4 |
| `COOP_COLORS` | `['#6ef1d2','#ff91ba','#9fbdff','#ffd766']` | 5 |
| `COOP_LIFE_CLAIM_SECONDS` | 30 | 3539 |
| `coopPersonal` | `lives nukes nukeCD perk pullCD pullT pullReadyT` | 3567 |
| blank input | `{mx:0,my:0,angle:0,firing:false}` | 3568 |
| `COOP_INPUT_WINDOW` | 120 | 3583 |
| catch-up | 3 per step when > 6 queued, else 1; credit cap 0.1 s | 3610-3611 |
| capture accumulator cap | 0.2 s | 3642 |
| reconcile snap threshold | 160 px; decay `exp(-14·dt)` | 3657, 4178 |
| interpolation | 100 ms buffer, 750 ms silence reset, rate 0.9-1.15 (÷500), jump `max(90, 0.8·Δms)` px, 8 samples | 4035-4080 |
| code alphabet | `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` | 3664 |
| lengths | room code 8, tokens 24, guest peer suffix 16, connection id `dc_`+12, name ≤ 16 | 3663-3665, 3934-3937, 3799 |
| `COOP_FIELDS` / per-room enemy fields | section 3.11 | 3978-3997 |
| `COOP_LIMITS` | enemies 240, bullets 800, enemyBullets 220, pickups 350, gifts 12, rides 12, flames 160, lines 24, explosions 60, floaters 40, hazards 40, particles 150, decals 140 | 4098 |
| snapshot caps | flames 80, explosions 35, floaters 22, particles 85, decals 65; fallback at 57000/62000 B | 4007-4014 |
| event queue | 128 | 3674 |
| team wipe delay | 1.1 s | 4554 |
| invulnerability values | start 4; rejoin ≥ 3; claim or extra life 4 (+ respawn grants 6 s pickup invulnerability); continue 4 + shield 6 + 6 s; boss start 5 + shield ≥ 5; room-entry revive 6 s + ≥ 2.5 | 3962, 3856, 3553, 4582, 4601, 4588, 4586 |
| positions | guest placeholder `x=480+(pid-1.5)*38, y=350`; continue `x=480+(pid-1)*38, y=408` (host at 480,408); entry fan 32 px | 3975, 4601, 4586 |
| stage booths | x 156/372/588/804 by pid, spawnY 256, aisleY 410, exitX 1016, hold 0.9 s, speed 300, stagger 0.09 s, 4.6 s | 1517 |
| lobby enemy-HP table | PLAYERS 1 2 3 4 / ENEMY HP 1× 2× 3× 4× | `index.html` 60 |
| STUN | `stun:stun.l.google.com:19302`, `stun:stun.cloudflare.com:3478` | 3679 |
| storage keys | `sessionStorage['bmbp5-session-'+code]` (token), `localStorage['bmbp5-name']` | 3937, 4220 |

## 5. Player-facing text

- **Lobby markup** (`index.html` 56-70): eyebrow "BMBP / FRIENDS ON AIR"; heading "FOUR PLAYERS.<br>ONE BIG PAYDAY."; "ONLINE CO-OP 01 — 04"; "Same crowd. Tougher enemies. Bring your friends to the show."; the enemy-HP table; two small-print rule paragraphs (line 60, verbatim); the field and button labels (CONTESTANT NAME, HOST A SHOW, OR JOIN A FRIEND, ROOM CODE, JOIN, COPY, YOUR STARTING PERK, READY, START THE SHOW, LEAVE ROOM, BACK); the default status "Host a show, or enter a friend's room code."; and the whole "CONNECTION SETTINGS" block (line 68, verbatim, including all hint texts and the placeholder `turns:relay.example.com:443`).
- **Lobby restyle** (8625-8643): "ONLINE CO-OP", "PLAY WITH FRIENDS / 2–4 PLAYERS", "This is the name your teammates will see.", "HOST A GAME", "Create a room and share its code with your friends.", "JOIN FRIENDS", "Enter the room code shared by your host.", "CREATE ROOM →", "JOIN ROOM", "How co-op works", "Advanced connection settings". Route note: "PLAYTEST CIRCUIT" / "9 normal levels, one route. Secret rooms open only when your team meets their requirements." (7452, 7463). Title button "ONLINE CO-OP / UP TO 4" (`index.html` 53; menu label "Online co-op" 8477).
- **Lobby dynamic text**: section 3.19. Seat words: HOST, READY, NOT READY, OPEN SLOT.
- **Statuses** (`#coopStatus`, red when an error):
  - "Connecting to the room service…"
  - "Share this code with up to three friends."
  - "Finding the host…"
  - "Connected. Waiting for the host to accept the player."
  - "You are P{n}. Choose your starting perk, then select Ready."
  - "Room code copied. Send it to your friends."
  - "Room code: {code}. Select and copy the code."
  - "The show is back in the lobby. Ready up for a new run."
  - "Connection lost. Check the room code and relay settings."
  - "Room not found. Check the code and keep the host lobby open."
  - "Connection service offline. Retrying automatically…"
  - "The signaling connection closed before the room was ready." (socket closed before `OPEN`, 3756)
  - the option, socket and link errors in 3.17 and 3.18
  - the reject texts in 3.16
- **Wait screen** (`#coopWait`, with a "LEAVE ONLINE GAME" button):

| Title | Text |
|---|---|
| HOST PAUSED | "The host opened a menu or map. Your team is safe until the host returns." (markup default: "The show will continue when the host returns.") |
| WAITING FOR THE HOST | "No recent game update. Controls will return when the connection recovers." |
| CONNECTION LOST | "Trying to reconnect. Keep this page open, or leave to return to solo play." |
| CONNECTION LOST | {reason} + " Retrying automatically, or leave to return to solo play." |
| HOST LEFT THE SHOW | "The session has ended. Leave this game to host or join a new show." |

- **Notices** (`#coopNotice`):
  - "{name} joined the show."
  - "{name} disconnected."
  - "Private relay offline. Trying to reconnect."
  - "Connection service offline. Existing player links can continue."
  - "P{a} CLAIMED A SPARE LIFE FROM P{b} / {k} LEFT"
  - "P{n} DOWN / {k} LIVES LEFT"
  - "{name} / TIER {t} / {detail}"
  - "FRIENDS DISCONNECTED / 1× ENEMY HP"
  - "{r}/{l} AT EXIT / ALL SURVIVORS USE THE SAME DOOR"
- **Team panel**: "P{n} {k}♥" or "P{n} OUT".
- **Revive panel**:
  - titles: "RETURNING IN {s.s}s" / "OUT OF LIVES";
  - info: "You get 6 seconds of protection when you return." / "You revive when the team enters the next room or reaches {$extraAt} for an extra life.";
  - timer lines: "Spare-life claim unlocks in {n}s of play. A teammate must have 2 or more lives." / "P{n} has {k} lives. Claim one; they always keep at least one." / "Waiting for a living teammate with 2 or more lives.";
  - button: "CLAIM P{n}'S SPARE LIFE · SPACE" / "CLAIM A SPARE LIFE · SPACE".
- **Canvas labels**: "P{n}", or "P{n} / YOU" for the local player (4200).
- **Pause**: "TEAM PAUSED" / "SETTINGS"; the notes in 3.23; "BROADCAST PAUSED" restored on leave; the menu button "Leave game" (8713).
- **Confirm** (8320): host "Leave the online game? This ends the session for all players."; guest "Leave the online game and return to the main menu?"
- **Map notes**: 3.23, and the guest map text at 8717: "Select a room to read its rules. Your team is still playing while this map is open."
- **Guest end screen** (4148-4155):
  - eyebrow "BROADCAST COMPLETE" / "TEAM DOWN"; heading "YOU BROKE THE BANK." / "OFF THE AIR.";
  - rank label "ONLINE TEAM", rank "{n} PLAYERS";
  - Continue button "WAITING FOR HOST / {n} CREDITS" (disabled); Again button "HOST CONTROLS THE NEXT SHOW" (disabled);
  - note "The host can continue or return the team to the lobby.";
  - an extra button "LEAVE ONLINE GAME".
- **Host end screen**: Again button "RETURN TEAM TO LOBBY" (4605).
- **Record footnote for a guest** (4389): "Your team is still playing while this record is open."

## 6. State

- **Session** (`coop`, 6-10, plus fields added at run time):
  - identity: `role, running, starting, myId, code, peerId, token, signalToken, options, session`;
  - socket: `ws, signalReady, signalRetry, signalReconnectTimer, cancelSocket`;
  - links: `links (Map remote→link), pendingICE (Map), hostLink, hostRetry, reconnectTimer, closing`;
  - players: `players[]`;
  - host sequencing: `events[], eventSerial, frameSeq, runEpoch, teamWipeT, health`;
  - guest sequencing: `lastEvent, lastSnapshot, inputSeq, actionSeq, seenEpoch, lastPacket, remoteMode, localMenu`;
  - `lastPing, lastProbe, ping`;
  - `notice, noticeUntil`;
  - prediction: `prediction{epoch,seq,ack,pending,accumulator,previous}, visualError{x,y}, rendering`;
  - remote motion: `_remoteMotion{time,latest,arrived,elapsed,tracks:Map}`;
  - `_poseAt, lastLocalInput, testInput`;
  - diagnostics: `stats{sent,received,snapshots}, packetBytes`.
- **Link**: `remote, id, pc, control, fast, accepted, closed, pid, lastHeard, seq (last input msg seq), action (last action seq), candidates[], count, countAt, timeout`.
- **Per player**: section 3.1.
  - Host-only transients: `motionEpoch, motionAck, _motionKey, _motionQueue, _motionCredit, _motionInput, _motionSteps`.
  - Guest-only: `_coopMotionPose`.
  - Themed rooms add their own per-player fields (`hPickupSpot, xCD, xTether, gHero, gChosen, gChoiceLeft, tMagnetCD`…).
- **Per enemy and boss**: `baseHp, hpScale`; guest-only `_coopMotionPose`.
- **Per room**: nothing co-op-specific beyond `circuit.doorLock` and the door timers.
- **Survives between rooms**: every player's lives, weapons, bonuses, perk, record, name, pid, token and connection; `outSince`/`outSerial` (out players are revived at entry); shared score, continues, `extraAt`; the whole session.
  - Motion epochs reset on every room change, because the room is part of the key.
- **Survives between runs** (return to the lobby): the session, links, names, perks and tokens. `runEpoch` increments, and the guest's `seenEpoch` makes guests reset.
- **Persisted**: only the name (`localStorage`) and the per-tab session token per room code (`sessionStorage`). Records are another area.

## 7. Controls and input

- Guest gameplay input is `inputVector()`: WASD move; IJKL, arrows or the mouse aim and fire; touch sticks with optional auto-aim; gamepad sticks, RT to fire, and LB/RB/LT for the perk (8896-8916). It is quantized into per-step commands as in 3.8.
- Host remote players read `coopInputFor`.
- Actions:

| Key | Action |
|---|---|
| Space | perk, or claim a life when out |
| E | exit vehicle |
| Esc / P | pause (local for a guest) |
| Q | map |
| M | sound |
| F | fullscreen |

- Gamepad: Start pauses, Back/Select opens the map, B exits the vehicle, and LT/LB/RB claims a life while out (8937). Themed-room T and Y actions go through `coopAction`.
- Revive panel button: pointer and keyboard events are stopped from reaching the canvas (7365-7367).
- Lobby input:
  - name field: max 16, sanitized to strip control characters and `<>`, fallback "Contestant";
  - room code field: filtered on input to `A-Z0-9`, 8 characters;
  - buttons: Host, Join, Copy (`navigator.clipboard`), perk select, Ready toggle, Start, Leave/Back;
  - connection settings: signaling URL, private relay, TURN URL/user/password, TURN-only.
- A hidden tab clears held keys and sends blank input for a guest (4176).

## 8. Sounds and voice lines

- The host patches `audio.say`, `audio.play` and `audio.stopVoice` (4616-4619):
  - every `say(name,force)` queues `voice {name,force}` **before** the local filter runs, so guests get lines even when the host is muted;
  - every `play(name)` queues `sound {name}`, at most once per 65 ms per name;
  - every `stopVoice()` queues `stopVoice` (bug 1).
- Guests play these through their own audio and voice scheduler (priority, repeat and mode filters), so a guest in a local menu or `netwait` misses them.
- Specific co-op sounds:
  - `voice 'intro'` (forced) at match start;
  - `'power'` on a spare-life claim;
  - guest `audio.resetVoice()` and `resetMusic()` on a new run;
  - `stopVoice` plus music off on lobby return, host shutdown, disconnect and leave.
- Music: guests run their own track and seek to the host's time whenever it is more than 2 s off (4129). Music ducking is the audio area's.

## 9. Drawing

- **Players** (`coopDrawPlayer` 4197-4203), used for every connected player with lives > 0 and `deadT≤0` inside the depth-sorted drawables (3492-3494) and the Tilt and Robotron views:
  - temporarily sets `p=q` and swaps the palette colour `C.cyan` to the player colour;
  - draws the normal player sprite or vehicle, so cyan accents take the player colour;
  - draws a ring at `(round(x), round(y)+12)`, radius 20, line 1.5, in the player colour;
  - draws a `pxText` label "P{n}" / "P{n} / YOU", scale 1, centred at `y-43` on foot or `y-51` in a vehicle.
  - Themed rooms have their own label variants (854, 1787, 2361, 5024, 5705, 6188).
- Off-screen markers for teammates: label "P{n}" in the player colour, priority 0 (7281).
- Stage booths light up in each pid's colour during the entrance (1615, 1637).
- The guest's own player is drawn at its predicted and smoothed pose (render wrapper). Other entities are drawn at interpolated poses.
- **DOM layers**:
  - lobby overlay, z 20;
  - wait screen: full-screen tint `#061521cb`, z 9, title 40 px display font in yellow;
  - team panel: bottom centre, z 5; under `arcade-ui` at 8 px, bottom 5 px (7352-7353);
  - notice: top 93 px, z 5; under `arcade-ui` at bottom 80 px, 8 px (7354);
  - revive panel: bottom 116 px, width ≤ 420, z 6, gold title `#f4cf61` (7345-7351).
  - Colours are in `coop-lobby.css`.
- **fx=false** (effects off): nothing co-op-specific changes. Remote effect events call the room's own effect functions, which apply `fx` themselves.

## 10. Tuning

| dv key | Default | Used for | Dev Mode schema (6296-6559) |
|---|---|---|---|
| `test.healthScale` | 1 | `coopHealthScale()` when **not** in co-op | tab `quick`, group `loadoutAdvanced` "More start options"; "Simulated team health", 1-4 step 1 "players", applies "New spawn"; help "Only enemy and boss health change. This does not add players." |
| `vehicle.armor` | 1 | armor hits of every boarded vehicle (2806); in co-op always 1, which is why bug 2 is latent | tab `player`, group `vehicles`; "Vehicle armor hits", 1-20 step 1 "hits", applies "Next board" (6365) |
| `player.magnet` | 1 | multiplies `pickupRange(q)` in the co-op `updateItems` | tab `player`, group `movement`; "Prize attraction range multiplier", 0-10 step 0.1 "×" (6341) |
| `pickup.invulnerabilitySeconds` | 6 (`INVULNERABILITY_SECONDS`) | `grantInvulnerability()` used by claim respawn, continue and room-entry revive | tab `player`, group `protection`; "Invulnerability pickup duration", 0-120 step 0.5 "s", applies "Next pickup" (6345) |
| `gnt.cap` | 65 | Gauntlet generator cap together with the co-op 70 / solo 120 (4858) | Gauntlet area |
| `ability.wipeCapacity` | 1 | Perk A starting wipes in `coopMakePlayers` | tab `player`, group `wipe` "A · Wipe Pocket"; "Wipe capacity", 1-10 step 1 "wipes" |
| `vehicle.freezeTimer` | false | stops other players' vehicle timers | tab `player`, group `vehicles`; "Vehicle timer does not decrease", 0-1 |
| `sim.speed` | 1 | frame loop step speed (8954) | tab `quick`, group `helpers` "Test controls"; "Game speed", 0.1-3 step 0.1 "×" |

- `dv()` returns the default whenever `coop.running` (6561), and Dev Mode sessions require solo (6577). So in co-op every tunable is its default.
- All co-op numbers in sections 3 and 4 are hard-coded constants. The rebuild should declare the gameplay ones (claim wait, team-wipe delay, invulnerability values, HP scale, spawn spacing) as tuning with the defaults above, and keep the transport numbers as protocol constants.

## 11. Interactions

### 11.1 The 25 wrappers installed by this area

`coopBase` (3536) captures 28 originals: `startGame resetRun update updatePlayer updateEnemies updateBoss updateItems updateExpansion updateHUD hitPlayer useNuke leaveVehicle addScore startBoss continueGame enterCircuitRoom placeAtEntry checkDoors transition chooseSponsorGift openMap closeMap pauseGame resumeGame openHow closeHow endRun render`. Of these, `enterCircuitRoom` and `render` are never used through `coopBase`.

| # | Wrapper | Line | What it changes |
|---|---|---|---|
| 1 | `update` | 4547 | guest: no simulation; host: local context, motion epochs before and after, team wipe after 1.1 s |
| 2 | `updatePlayer` | 4556 | once per connected player with lives, in their context; guests' queued commands are taken and acknowledged |
| 3 | `updateEnemies` | 4564 | restores `p` after the base switched it per enemy |
| 4 | `updateBoss` | 4565 | runs in the context of the nearest living player |
| 5 | `updateItems` | 4566 | replaced in co-op: the nearest eligible player's magnet pulls the item and that player collects it |
| 6 | `updateExpansion` | 4575 | also ticks other players' vehicle `ttl`/`flash` and ejects at 0 (not `hit`) |
| 7 | `hitPlayer` | 4579 | ignores disconnected or out players; DOWN notice event; out bookkeeping (`deadT 999`, `outSince`, `outSerial`) |
| 8 | `useNuke` | 4580 | guest → action `bomb` |
| 9 | `leaveVehicle` | 4581 | guest → action `exitVehicle` |
| 10 | `addScore` | 4582 | team extra lives and revives |
| 11 | `placeAtEntry` | 4583 | revives out players, places everyone, spreads them 32 px |
| 12 | `startBoss` | 4588 | boss setup for the other players |
| 13 | `checkDoors` | 4589 | host only: all survivors at the same door, nobody respawning |
| 14 | `chooseSponsorGift` | 4596 | nothing (pass-through) |
| 15 | `continueGame` | 4597 | host only; revives and places the other players; broadcasts |
| 16 | `startGame` | 4604 | running host → return to the lobby; running guest or lobby → ignored |
| 17 | `endRun` | 4605 | host: save, broadcast, "RETURN TEAM TO LOBBY" |
| 18 | `openMap` | 4606 | guest: local map (toggle); co-op map note |
| 19 | `closeMap` | 4607 | guest: back to local pause, or none |
| 20 | `pauseGame` | 4608 | guest: local pause; team/guest headings and notes; Restart hidden for guests |
| 21 | `resumeGame` | 4612 | guest: clears the local menu |
| 22 | `openHow` | 4613 | guest: local help |
| 23 | `closeHow` | 4614 | guest: back to local pause, or none |
| 24 | `updateHUD` | 4615 | adds the team panel, notice and revive panel |
| 25 | `render` | 8948 | guest: draws the local player at its predicted and smoothed pose |

- Also installed here: the `audio.say`, `audio.play` and `audio.stopVoice` instance patches (4616-4619).
- Wrappers of this area's functions installed elsewhere:
  - `coopMessage` at 7658-7664 handles `gclass`;
  - `coopReceiveState` at 7665-7669 forces the Gauntlet class choice.
- Effective chains (outermost first):
  - `update`: 7648 (class choice; skips everything inside while a choice is active) → 7137 (gift and hero timeouts, host only) → 6986 (Dev Mode) → 4547 (co-op) → base 3089.
  - `updateHUD`: 9352 → 7672 → 7176 → 4615 → base 3509.
  - `render`: 8948 → 6994 → base.
  - `startBoss`: 6996 → 4588 → base.
  - `endRun`: 9353 → 6998 → 4605 → base 1332.
  - `openMap`: 7465 → 4606 → base 2690.

### 11.2 What co-op calls

- Base game: `startGame`/`resetRun`, `finishPerkSelection`, `arcadePositionContestants`, `stepPlayerMovement`, `updatePerkTimers`, `grantInvulnerability`, `resetWeaponInventory`, `portalList`/`doorReached`/`transition`, `makeFloor`/`paintRoomFloor`, `adaptivePrepare`, `setOverlay`, `clearInputs`, `enterImmersive`, `inputVector`, `arcadeInputBlocked`, `startingPerksEnabled`, `bonusValue`, `specializationScale`, `money`, `escapeHTML`, `hudText`/`hudHTML`/`hudHidden`, `drawUnit`, `ring`, `pxText`.
- Records: `recordCheckpoint`, `recordObserveClient`, `recordRunProgress`.
- Themed rooms: the effect and action functions listed in 3.14 and 3.15, plus `xSnapshotValid`, `hPlayerInit`, `hSafe`.

### 11.3 What calls co-op

- `frame()` calls `coopFrame(dt,elapsed)` before the steps (8954).
- `coopSetupUI()` runs at boot (9363).
- Gameplay code reads `coop.running`, `coopLiving`, `coopWith`, `coopHealthScale`, `coopEvent`, `coopAction`, `COOP_COLORS` and `coopLocal` in about 80 places (grep `coop` outside the ranges).
- Menus set `coop.localMenu` for guests (4394, 4400, 8289, 8299, 8306, 8347). `menuHome` and `menuBack` call `coopDisconnect`/`coopBack` (8314, 8752).
- Dev Mode is blocked in co-op through `dv` (6561) and `devSessionAllowed` (6577). `devOpen` has no guard (see 12).

### 11.4 Globals read or written

`p`, `state`, `circuit`, `room`, `enemies`, `boss`, `bullets`, `enemyBullets`, `pickups`, `sponsorGifts`, `abandonedRides`, `flames`, `shotLines`, `explosions`, `floaters`, `hazards`, `particles`, `decals`, `doors`, `C.cyan` (swapped while drawing), `tLocal.coreClock`, `tLocal.bumperFlash`, `records.run`, `audio.track`, `mapReturn`, `howReturn`, `canvas`.

### 11.5 Where it goes in the rewrite (map 2.3-2.5)

- **Team rules** go to `sim/team/`: HP scale, rescale, nearest-player targeting, claim, team wipe, extra lives, entry revive and spread, same-door travel, continues, left-behind vehicles.
- **Transport, protocol, session, host and guest** go to `net/`.
- **Lobby, wait screen, team panel and revive panel** go to `ui/`.
- **Voice** events become simulation voice events from `sim/broadcast/`, so there are no `audio` patches.

## 12. Bugs, oddities and improvements

### 12.1 The three known bugs (mechanisms all confirmed in code; bug 3 is live, bug 1 is live through mute, bug 2 is latent with shipped settings; see each "Reachability" note)

1. **The host's mute, or announcer volume at 0, cuts the guests' voice lines.**
   - The `stopVoice` patch (4619) queues a `stopVoice` event on every host call. `toggleSound()` calls `audio.stopVoice()` when muting (3525). `setAnnouncerVolume()` calls `this.stopVoice()`, which is the patched instance method, on every slider input at 0 (123-125, handler 8849). Guests run `audio.stopVoice()` on the event (4144).
   - The same happens whenever the host opens pause, map, help, records, settings or confirm (3526, 2694, 3529, 4395, 8300, 8307). Those guests are normally already in `netwait` (the paused snapshot goes out before the event in the same tick), so they skip the event, but the design is the same flaw.
   - Reachability (verifier): the **mute** path is live: M (8792, 8850) or the HUD sound button (`soundBtn`, 8849) work during play, so muting cuts off whatever line every guest is hearing at that moment. The **announcer-slider** path exists in code, but the slider (`#announcerVolume`) is only in the pause card / settings menu, which puts every guest on "HOST PAUSED" (`netwait`), where events are consumed and ignored. So with the current event rules the slider reaches guests only through a packet-order race. It becomes live as soon as guests process events while the host is paused. The effect is a one-off cut, not a permanent mute: later `voice` events are still sent (the `say` patch queues them before the host's mute/volume filter at 158) and guests hear them.
   - Fix: voice scheduling lives in the simulation and emits voice events only for game reasons. Local mute and volume never go on the network.
2. **A guest's vehicle stays hit-tinted on the host (and on every screen).**
   - Base `hitPlayer` sets `p.vehicle.hit=.08` in the guest's context (1331). Only base `updateExpansion` decays `vehicle.hit`, and only for the host's own `p` (2855). The co-op wrapper ticks `ttl` and `flash` but not `hit` (4577).
   - `drawJeep` and `drawHelicopter` tint the body `#fff6c2` while `hit>0` (3214, 3236); `drawTank` tints `#ffffd4` (3171). The frozen value is also sent in snapshots.
   - **Reachability (verifier): the mechanism is confirmed, but the symptom cannot appear with shipped settings.** Vehicle armor is only ever set at boarding, `hp:dv('vehicle.armor',1)` (2806, no other writer of `vehicle.hp`), and `dv` returns the default whenever co-op runs (6561). So every co-op vehicle has 1 armor hit. The hit that sets `hit=.08` then does `--hp` → 0 and `leaveVehicle(true)` discards that vehicle object in the same call (1331, 2814-2815). A tint that "stays" needs armor ≥ 2 (only possible in a solo Dev Mode session, where the host's own `p` decays normally). The earlier audit (`docs/audit/findings-c21046d.json`, in git history at 5734d94, "after a guest's jeep or helicopter absorbs one hit") missed that. Keep it on the list as the owner's known bug, but treat it as latent: it becomes visible the moment vehicle armor exceeds 1 (a likely rebuild tuning change). The rebuild regression test must use armor ≥ 2.
   - Fix: tick every per-player vehicle timer in one loop over all players.
3. **After a continue, P2 starts on top of the host.**
   - Base `continueGame` puts the host at (480,408) (1333). The wrapper puts others at `480+(pid-1)*38`, which is 480 for pid 1 (4601). So P2 sits exactly on the host, P3 at 518 and P4 at 556, and the row is lopsided to the right.
   - Reachability (verifier): live. Any team wipe with credits left, then Continue on the host's end screen. The next snapshot (broadcast right after, 4602) shows P2 on the host's spot on every screen.
   - The wrapper also skips the Gauntlet `gSafe`/`gHP` refill and the experiment `xRescuePlayer` that the host gets. That is latent, because themed rooms are not on the co-op route.
   - Fix: one team placement function (slot `i` of `n`, spread like `placeAtEntry`), used by entry, continue and rejoin.

### 12.2 Other bugs and oddities proven from the code

4. **A version mismatch over WebRTC shows the wrong error.** The host silently ignores an `OFFER` from another build (3815). The guest sees "No direct connection. Both players may need a TURN relay…" after 23 s instead of "Different game version…", which is sent only when a `hello` arrives (relay mode). The EXPIRE "Room not found…" status is also overwritten by that same 23 s timeout text.
5. **Reloading the page forfeits the seat.** `pagehide` sends `bye` (4228, 3946), and the host marks the player `forfeited` (3878). The rejoin lookup skips forfeited players (3847), so a reload mid-run is rejected with "The show has started…". This happens even though the token is kept in `sessionStorage` precisely for rejoining.
6. **Any death stalls every guest's controls briefly.** The motion key includes the global `state.freeze>0` (3584), and `hitPlayer` sets `freeze=.12` on every death (1331). Every guest's epoch changes twice per death, which discards their unacknowledged commands until the next snapshot resets prediction (about one round trip). Mode changes and the arcade input lock have the same effect.
7. **The host's DOM HUD shows a guest's values for up to 80 ms.** `updateHUD(true)` is called while `p` and `state` are switched to a guest: base `hitPlayer` (1331), `coopClaimLife` (3555), `chooseSponsorGift` under `coopWith`, and boarding under the per-enemy switch. The next HUD refresh corrects it. Shared captions ("Walk it off…") show on every screen when anyone dies.
8. **`coopDrawPlayer` swaps `p` and `C.cyan` without try/finally** (4197-4203). A draw error leaves the context corrupted, and the frame catch does not restore it.
9. **An oversized snapshot is dropped silently (plausible).** Only cosmetic arrays are trimmed. Bullets (800), enemies (240), pickups (350), the raw circuit and the boss are not. `coopSend` returns false above 65000 bytes without a log (3672), so after 3.5 s every guest sits on "WAITING FOR THE HOST" while the host plays on.
10. **The host never sees event-only notices.** "P# DOWN / n LIVES LEFT" (4579) and guests' gift picks (2839) are only queued as events, and `coopEvent` does not show anything locally.
11. **Guests don't advance particles, floaters or decals** (4176-4183), so sparks and floating numbers step at 20 Hz. Projectiles are extrapolated to "now" while enemies are shown about 100 ms in the past, so shots and targets are on different timelines.
12. **Validation holes.**
    - `doors`, `boss`, `hazards`, `explosions`, `floaters`, `decals`, `lines` and `rides` elements are not shape-checked (4099-4119). A malformed value can throw in `render` every frame, and the frame catch shows "BROADCAST INTERRUPTED".
    - HTML injection is already closed: `round` and pids are checked, and names are escaped.
13. **A guest who loses the connection in the lobby is stuck.** `coopRetryHost` runs only while `running` (3703), and the lobby is not refreshed, so the stale seats stay visible until the player presses Leave.
14. **An invalid signaling URL shows the browser's raw exception text** (`new URL` at 3676), for example "Failed to construct 'URL': Invalid URL".
15. **"{r}/{l} AT EXIT" counts players at any door**, not the same one (4210). The text itself says all must use the same door.
16. **A player waiting to respawn blocks travel for the whole team** (4592). This is by design, but it is not explained anywhere.
17. **A disconnected player's abandoned ride keeps `hp`, `maxHp`, `hit` and `entryInvulnT`** (3903). `leaveVehicle` sets `claimable:false,hp:0,maxHp:1` instead (2816). The ride can therefore draw an enemy-style health bar and a frozen tint.
18. **`devOpen` (F8) has no co-op guard** (6670). On the host it pauses the team, and on a guest the next snapshot closes the panel. `dv` ignores all values in co-op anyway.
19. **Dead code.**
    - The `chooseSponsorGift` wrapper does nothing, and `coopBase.enterCircuitRoom` and `coopBase.render` are never used.
    - `coop.ping` and `coop.stats` are computed but never shown.
    - All themed-room co-op paths are unreachable because the co-op route (`CIRCUIT_ROUTE`, 7448) has no themed rooms: the six room event kinds, the room actions, `gclass`, the per-room enemy fields and `xSnapshotValid`. Latent bugs on those paths include a double "DOWN" notice in Ringfall (5894) and a doubled EMP ring (5518-5522).
20. **A guest in a local menu captures blank commands** without the `transition`-phase and `arcadeInputBlocked()` checks the play branch uses (4184; it does check lives, `deadT` and `freeze`). This is harmless but inconsistent.

### 12.3 Improvements for the rebuild (keep every feature and the game-show spirit)

- **Explicit players everywhere.** No global `p` and no personal fields in `state`. Every per-player value (lives, wipes, pull, perk, vehicle timers) lives on the player. This removes bugs 1-3, 7 and 8 as a class.
- **Commands and epochs.** Keep numbered commands with a resend window (120) and host catch-up (3 per step). Drop the global freeze and mode changes from the motion epoch: the host can simply not consume commands while frozen or paused. Reset only on room, vehicle, death or respawn changes, as map 2.5 describes.
- **Snapshots.** Use a fixed binary schema with declared limits. A unit test proves the largest snapshot stays under 64 KB. Send deltas with periodic full snapshots when a snapshot would be too big, and never drop one silently (map 2.5).
- **One timeline.** Draw remote projectiles at the same interpolated time as enemies, or spawn them from seeded events. Drive sparks and floating numbers from events so guests animate them at full frame rate.
- **Version check.** Always complete the handshake and reject with the "Different game version" text. Use a build-time hash of the simulation files (map 2.5) instead of a hand-bumped string.
- **Rejoin.** Send `bye` only on an explicit Leave. Keep the session token per tab so a reload mid-run returns to the same seat. Offer "Rejoin" on the wait screen.
- **Notices on every screen.** Render team notices on the host too, from the same event stream.
- **Lobby resilience.** Retry automatically in the lobby, or return to the connect panel with a clear message. Show each player's ping in the team panel or the pause screen (the value is already measured).
- **Door readiness.** Count players per door and show "2/3 AT THE NORTH EXIT". Explain on screen that a respawning teammate holds the doors.
- **Continue and rejoin placement.** Use the same slot spread as room entry (bug 3).
- **Validation.** Check every network field through the `core/` schemas, including doors, hazards and the boss. Show friendly errors for bad connection settings.
- **Tests to add**: a two- to four-player loopback session (join, ready, start, move, claim a life, team wipe, continue, return to the lobby); version mismatch; mid-run rejoin; the snapshot size bound; the three bug regressions.

## 13. Verifier additions

Checked independently against `legacy/js/game.js` (3531-4229, 4546-4620, 8945-8958 and every `coop` reference outside them), `legacy/index.html` 53-78 and 102, `legacy/css/coop-lobby.css`, and `legacy/tests/fixes.spec.mjs`. The fixes above are made in place. This section only adds what was missing.

### 13.1 Co-op rules outside the area ranges

- **Boss phase break** (1298): every living player gets `invuln=max(invuln, phaseBreak+.35)` (`phaseBreak=dv('boss.phaseBreak',HOUSE_PHASE_BREAK)`), not just the host.
- **Boss damage cannot skip a phase** "even with four players" (1309-1312): damage is clamped at the next one-third `maxHp` boundary, which then starts the next phase. Because `coopRescale` keeps the HP ratio, the boundaries stay consistent when someone joins or drops mid-fight.
- **Boss defeat** (1316, 1319): `roomRecord().livesAtDefeat` = the lowest lives among connected players, captured before the jackpot can give an extra life; every living player gets `invuln=max(invuln,30)`.
- **Boss start revives out players**: base `startBoss` calls `placeAtEntry(circuit.entry)`, which is the co-op wrapper, so out players are revived with 1 life before the `startBoss` wrapper gives the others invuln 5 / shield 5 / spread gun (1135, 4583-4588).
- **Themed-room perk swap** (`themePerkTransition` 402-410) runs for every player, connected or not: entering a themed room stores `themeOriginal` and resets to the blaster. Only the current `p` also gets `state.pullT/pullReadyT` cleared.
- `hurtPlayer(q)` (1323) is `coopWith(q, hitPlayer)` in co-op. A non-local player's perk action reads its aim from `coopInputFor(p)` (1154).
- **Local-only messages**: "Invulnerability ended." (1186), the invulnerability-pickup a11y text (1236), "Tactical roll ready." (3080), and the "Pull is ready." caption with its `power` sound (3086) fire only when `p` is the host's own player. Guests never simulate, so they never get their own versions (see 13.3, item 22).
- **Records hooks** (records area): `state.recordMode='coop'` while `coop.starting` or on the host (4325); guests keep `records.run=null` (4326); team achievements need `state.teamSeats>=2` (4285); `bestChain` updates for every connected player (2783); `recordTeamSet` flags every connected player (4331); `recordPlayer(pid)` resolves a pid (4329).
- **Liveness asymmetry**: the host drops a silent guest after 12 s, but a guest has no silence timeout on the host link. It only shows "WAITING FOR THE HOST" after 3.5 s. Its link closes through WebRTC state, the control channel closing, `reject`, `shutdown`, or (relay) the socket closing.
- **HUD placement**: the contestant entrance hides `#coopTeam` (1653); adaptive rooms move `#coopTeam` to the top right (`top:8px`, `right:65px` plus safe areas, 7105). The lobby Ready button also calls `enterImmersive()` (7329).
- **Lobby restyle details** (8625-8643): it removes the "ONLINE CO-OP 01 — 04" line and the "Same crowd…" paragraph, moves the rest of the info panel into the "How co-op works" details, moves the route note between the host card and the room settings, and hides the name field once anyone is connected (`menuLobbySync`).

### 13.2 Verbatim text missing from section 5

- Lobby small print (`index.html` 60), shown under "How co-op works":
  - "Separate lives and weapons. Starting perks change wipe, weapon, or item-pull behavior. Shared cash. Each contestant chooses their own sponsor bonuses. Players cannot hurt each other. Ringfall Marines can be hit. All survivors must use the same exit."
  - "The host runs the game. Keep the host tab open. Online play needs an internet connection. Solo play still works offline."
- Connection settings (`index.html` 68):
  - intro: "The default service only helps browsers connect. Some mobile, work, or strict home networks need a TURN relay. Enter your own relay below. Everyone must use the same signaling server. No account or relay is included."
  - labels: SIGNALING SERVER, TURN SERVER (OPTIONAL), TURN USER, TURN PASSWORD (a password field, not trimmed when read);
  - checkboxes: "Use the private signaling server to relay game traffic." and "Use the TURN relay for all game traffic.";
  - hints: "This option needs the supplied private server. It avoids direct-connection and TURN setup. Do not enable it for the default public service." and "Relay settings stay in this page only. Do not put a long-term service secret in a shared copy. Share the room code only with people you trust."
- Markup defaults that runtime overwrites: rule line "Ready up. The host starts the show.", room code "--------", code field placeholder "XXXXXXXX" (maxlength 16, cut to 8 on input), perk options "A / WIPE POCKET" … "G / DOUBLE DEAL" (replaced at 1648 by "A · {name}" … "H · Tactical Roll").
- Guest end screen also fills score, kills, prizes and time, and shows Continue only when `!win && continues>0` (4150-4152).
- Console only: "Co-op handshake:" (3752), "Invalid co-op packet:" (3790).

### 13.3 More oddities proven from the code

21. **The host's personal best includes team scores.** Base `endRun` (1332) runs unchanged on the host: `newBest = … && state.score>best` → `best=state.score; save()`. So the host's title-screen BEST can be a co-op team score. Guests never run `endRun`, so theirs never changes.
22. **The host's own banners and captions show on every screen.** `announce()` writes `state.banner` and `state.caption` (1033), and both travel in the snapshot `world`. So when the host picks a gift, every guest sees "TIER t / …" with "Your bonus lasts for this run." (2838) as if it were theirs, while a guest's own pick only gets a 4 s notice. The same applies to "Pull is ready." (the host's pull only) and to the death captions (bug 7).
23. **The `bomb` action is never sent.** A guest's `usePerkAction` returns `coopAction('perk')` before it can reach `useNuke(false)` (1151). The only other caller is `useNuke(true)` from a pickup, which runs on the host (1238). So the `useNuke` wrapper's guest branch and the host's `bomb` handler are dead code.
24. **The Gauntlet co-op cap of 70 never applies** (see 3.2): `min(70, dv('gnt.cap',65))` is 65, and `dv` is always the default in co-op.
25. **Bug 2 needs armor ≥ 2** (see 12.1), so the rebuild's regression test must board a vehicle with more than one armor hit.

### 13.4 Existing legacy tests to port

`legacy/tests/fixes.spec.mjs` has four co-op hostile-input tests. They reach internals through a `/*TEST_HOOK*/` splice (game.js 9366). Each one checks that a malicious host value cannot put markup into a guest's page:
- `world.round` (the HUD must show a number);
- a player `pid` in a snapshot (the team panel must show P2);
- a player `pid` in a `lobby` message followed by `start`;
- a guest vehicle's `hp` (the boost panel must show "1 armor hit left").

The rebuild should keep all four as `core/` schema tests.

### 13.5 Spot-check log (all matched the code unless marked)

`COOP_BUILD`, `COOP_COLORS`, the claim wait of 30 s (3539), the window of 120 (3583), catch-up of 3 when more than 6 are queued and a credit cap of 0.1 (3608-3611), the accumulator cap of 0.2 (3642), the 160 px snap and `exp(-14dt)` (3657, 4178), the 750 ms / 100 ms / 0.9-1.15 ÷500 / `max(90,0.8Δ)` / 8-sample interpolation (4045-4071), the 57000/62000 byte fallback (4013-4014), all 13 `COOP_LIMITS` (4098), snapshot tails 80/35/22/85/65 (4009-4010), field counts 30/9/11/8/8/25/12 and 16/13/8/8/9 (3979-3981), 240 msgs/s and 65000 chars/bytes (3785-3787), buffer limits of 100000/350000 (3671), 12 s / 3.5 s / 23 s / 18 s / 14 s timeouts, the backoffs 3500·2^min(n,2) and 2000·2^min(n,3), heartbeat 4.5 s and ping 1 s, sound throttle 65 ms, stale input 350 ms, team wipe 1.1 s, placeholders `480+(pid-1.5)*38,350`, continue `480+(pid-1)*38,408`, entry fan 32 px, stage booths (1517), `EXTRA_LIFE_SCORE=250000` (17), roll limits 3 / 0.38 (346), `INVULNERABILITY_SECONDS=6` (16), the pid rule (3850), the 16 message types, the 12 event kinds, and the 25 wrappers plus 28 `coopBase` names.

Corrected: the Gauntlet cap (3.2); guest menu capture checks (3.8, bug 20); when `lastHeard` updates (3.15); `OPEN` reconnect scope (3.17); leave does not clear all session fields (3.18); base continue side effects (3.21); gift pickup and drawing (3.22); the `pickupRange` formula (3.22); guest hidden tab (3.23); rejoin keeps the old name (3.16); an empty input message still refreshes `inputAt` (3.8); reachability of bugs 1-3 (12.1); tank tint (bug 2); missing tuning keys (10).
