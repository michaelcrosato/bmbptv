# Area spec: audio-broadcast (announcer, host voice lines, sound engine, music)

Legacy source: `legacy/js/game.js` (read-only), `legacy/index.html`, assets under `public/assets/` (`legacy/assets` is a symlink to it).
Line numbers below are legacy `game.js` lines unless a file is named.

## 1. Purpose

The "broadcast" is the game-show host: 12 supplied announcer clips joined into cues, 19 recorded host lines, a priority queue that decides which line plays, captions for what is said, and the TV-studio sound design.
It also owns the Web Audio graph (master/music/fx/voice buses and a compressor), every synthesized effect (tone and noise recipes), and the looping music track with ducking under speech.
Everything else in the game asks for sound through `audio.play(name)`, `audio.say(name,force)`, `hostLine(key,force)` and `announce(...)`. This area decides whether and how it is heard.

## 2. Line index

| Sub-feature | Lines | Notes for copying |
|---|---|---|
| `VOICES` host-line file table | 34-35 | 19 entries (`phase2` at 34, the other 18 via `Object.assign` at 35). |
| Comments on the announcer clips | 36-38 | "Cues join these clips in memory. Their playback rate stays at 1." |
| `ANNOUNCER_RECORDINGS` (12 clip files) | 39 | Clip id → mp3 path. |
| `ANNOUNCER_CLIP_INFO` (source WAV name, caption text, SHA-256) | 40 | Copy verbatim; `text` is the caption. |
| `Object.assign(VOICES,ANNOUNCER_RECORDINGS)` | 41 | `VOICES` ends with 31 keys (19 host + 12 clips). |
| `ANNOUNCER_CUES` (18 cues) | 42-61 | Variants, priority, repeatable. |
| `VOICE_PRIORITY` (host-line priorities) | 62 | 7 entries; all other host lines are priority 1. |
| `loadVoiceFile` (fetch at page load) | 63-67 | |
| `class Sound` | 68-263 | Instance: `const audio=new Sound()` at 264. |
| constructor (fields, starts all 31 fetches, music element hook) | 69-75 | |
| `init()` (AudioContext, buses, compressor, noise buffer, decode order) | 76-100 | |
| `balanceVoice()` (loudness normalisation + 3 ms edge fades) | 101-115 | |
| `setVolume` / `setMusicVolume` (ducking) / `setAnnouncerVolume` | 116-126 | |
| `initMusic` / `resetMusic` | 127-136 | |
| `tone()` oscillator primitive | 137 | |
| `hiss()` filtered-noise primitive | 138 | |
| `play(name)` effect recipes (18 names) | 139 | One long line; recipes in section 4.6. |
| `crowd()` crowd-cheer recipe | 140 | |
| `voiceScope()` | 141 | |
| `voiceAllowed(job)` | 142-156 | |
| `say(name,force)` scheduler entry | 157-191 | |
| `cueBuffer(job)` clip joining (0.14 s gaps) | 192-202 | |
| `pumpVoice()` start next line, set caption | 203-228 | |
| `cancelActiveVoice(fade)` | 229-238 | |
| `finishDeathVoice()` / `stopVoice()` / `resetVoice()` | 239-245 | |
| `music(active)` element control | 246-262 | |
| `CLEAR_IDLE_SECONDS=8, CLEAR_IDLE_REPEAT_SECONDS=12` | 359 | Idle "Go!" reminder timing. |
| `SPONSORS` (not audio, adjacent) | 958 | |
| `HOST_LINES` caption texts (19 keys) | 959 | Copy verbatim. |
| `HOST_LINES` additions `bigMoney`, `bigPrizes`, `loveIt` | 960 | Final table has 22 keys. |
| `HOST_POOLS` (prizes, streak, zombies, gifts) | 961-966 | |
| `hostDeck={}` global | 967 | Declared here; **reset to `{}` by every `resetRun` (1031)**, so decks last one run (or one title demo). |
| `announce()` (banner + caption + forced voice + host quiet window) | 1033 | Wrapped at 7130-7133 (see 11). |
| Vehicle first-sighting lines | 1070-1074 | In `spawnEnemy`. |
| `startWave` room voice (`wave` / `deadAir`) + `go` sound | 1077-1087 | |
| `clearWave` gift line + `clear` sound | 1088-1095 | |
| Prize and power-up voice in `collect()` | 1221-1248 | 1234 prize lines, 1244 power-up cue. |
| `boardReady` line when a vehicle becomes boardable | 1257-1267 | |
| Player death sound + cheer | 1331 | In `damagePlayer`. |
| `endRun` voice (win / finish death cheer) | 1332 | |
| `continueGame` voice (`luckNeed`) | 1333 | |
| `pickHost(pool)` | 2765-2769 | Biased shuffle deck. |
| `hostLine(key,force)` | 2770-2779 | Text-only fallback. |
| Streak/zombie line every 11th kill | 2788 | In `creditEnemy`. |
| `boarded` / `vehicleLost` lines | 2808, 2815 | |
| Gift chosen: power-up cue + power + crowd | 2840 | |
| `quipT` countdown (dead state) | 2850 | |
| Exit-idle reminder (`exitIdleAllowed`, `exitIdlePrompt`, `updateExitIdle`) | 2645-2675 | |
| Bonus-room "Ten seconds!" and countdown beeps | 3134-3141 | |
| Caption decay `state.captionT-=dt` | 3076 | In `updateEffects`. |
| Caption fallback texts in `updateHUD` | 3523 | |
| `syncSettings` / `toggleSound` / pause / help stop voice | 3524-3530 | |
| Co-op audio patches | 4616-4619 | Instance overrides of `say`, `play`, `stopVoice`. |
| Co-op guest receives voice/sound/stopVoice events | 4141-4143 | |
| Co-op music position in snapshot / guest resync | 4010, 4129 | |
| Banner drawing (the visible part of `announce`) | 7267-7270 | In `drawArenaHUD`. |
| Settings panel (sliders, sound button, M-key note) | 8532-8547 | |
| Keyboard M (menu handler / game handler) | 8792, 8850 | |
| Slider and button listeners | 8849 | |
| `pagehide` stops voice and music | 8925 | |
| Frame loop: `render(); audio.pumpVoice(); audio.music(state.mode==='play')` | 8958 | |
| `<audio id="gameMusic">` | `legacy/index.html:136` | |
| Pause-card volume sliders + "CIRCUIT 1 · SUPPLIED ANNOUNCER CLIPS" | `legacy/index.html:99` | |
| Hidden broadcast caption bar `#caption`, sound button | `legacy/index.html:128, 130` | |
| `#a11yStatus` live region | `legacy/index.html:133` | |
| Broadcast bar hidden by CSS | `legacy/css/responsive-layout.css:6` | `.broadcast-bar{display:none!important}` |
| Room-specific synth sounds (not owned here, use the primitives) | 1706 (`inkSound`, Paint), 5968-5979 (`hSound`, Ringfall) | Recipes in 4.7. |

## 3. Mechanics

### 3.1 Loading and start-up

- At page load (`new Sound()`, 264) every one of the 31 `VOICES` files is fetched (`loadVoiceFile`, 64-67). A non-OK HTTP status rejects that fetch. The rejection is swallowed there and surfaces at decode time.
- No `AudioContext` exists until the first `audio.init()`. Every caller is a user gesture except the co-op guest start at 3975, which runs from a network message (that guest already called `init()` when pressing Join, 4221). Callers: start game (`beginPerkSelection` 1036), fullscreen (1015), sound toggle (3525), resume (3527), close map back to play (2699), continue (1333), co-op host/join buttons (4221), co-op client start (3975), Dev start/resume (6638, 6668), room editor run (9183).
- `init()` (76-100), first call only:
  1. `ctx=new (AudioContext||webkitAudioContext)()`. If neither exists, return (no audio at all; the game still runs).
  2. `master` gain = `muted?0:volume*.58` → `DynamicsCompressor` (threshold −15 dB, ratio 5, other params browser default: knee 30, attack .003, release .25) → destination.
  3. `musicBus` gain = `musicVolume` → master. `fxBus` gain = `.55` → master. `voiceBus` gain = `1.1*announcerVolume` → master.
  4. `noise` = 1-second mono buffer at the context rate, filled with `Math.random()*2-1` (draws one random number per sample; see the cheat sheet on pinning 48 kHz).
  5. Decode order: all 31 decode chains are registered at once, the 12 announcer clips first, then the 19 host lines. Each decode starts only when its own fetch has resolved, so on a slow network the real order follows the fetches; when the fetches have all finished before the first `init()` (the usual case), the decodes are issued clips first. Each fetch → `decodeAudioData` → `balanceVoice` → stored in `buffers[name]` → `pumpVoice()`. On any error the name goes into `voiceFailed` (a warning is logged) and `pumpVoice()` runs. `voiceReady` holds the `Promise.all` but is never read.
- Every `init()` call (first or later): `initMusic()` (once: `createMediaElementSource(#gameMusic)` → `musicBus`), `musicBlocked=false` (a gesture retries blocked music), and if the context is `suspended`, `resume()` then `pumpVoice()`.

### 3.2 Voice loudness normalisation (`balanceVoice`, 101-115)

For each decoded buffer (all channels): `rms = sqrt(Σx²/N)`, `peak = max|x|`.
`gain = min(5, .86/max(.0001,peak), .10/max(.0001,rms))`: aim for RMS 0.10 (−20 dBFS), never exceed peak .86, never boost more than 5×.
Each sample is multiplied by `gain × min(1, i/edge, (N−1−i)/edge)` with `edge = max(1, round(sampleRate×.003))`: a 3 ms linear fade-in and fade-out. Pitch and speed are untouched.
Rebuild: do this once offline in the asset pipeline (or at load, deterministically); the result is a fixed per-clip gain.

### 3.3 Cue assembly (`cueBuffer`, 192-202)

- A job's `clips` is an array of clip ids. If any clip is not decoded yet, return `null` (the job waits).
- One clip: use its buffer directly. Several: build (once, cached by `signature = clips.join('|')`) a mono buffer at the context rate: clip 1, 0.14 s silence, clip 2, 0.14 s silence, ... (channel 0 only).

### 3.4 The voice scheduler: `say(name, force=false)` (157-191)

Order of checks, each returning `false` (refused) when it fails:

1. Refuse if no context, `muted`, `announcerVolume<=0`, `document.hidden`, or `state.mode` not `'play'`/`'end'`.
2. `definition = ANNOUNCER_CUES[name]`. Refuse if there is no cue and no `VOICES[name]`.
3. `priority = max(definition.priority || VOICE_PRIORITY[name] || 1, force ? 2 : 1)`. So `force` lifts a priority-1 request to 2 and nothing else.
4. **Priority-1 backlog rule.** If `priority===1`, refuse when any voice is playing, or the queue is non-empty, or less than 1.25 s since the last voice ended (`lastVoiceEnd`), or less than 3.8 s since the last voice started (`lastVoice`).
5. `repeatable = definition.repeatable===true` (only `nuke`, `death`, `powerup`).
6. **Duplicate rule.** A non-repeatable request is refused if a job with the same `name` is playing or queued.
7. Variant: `variant = voiceVariants[name]||0`; `clips = definition ? variants[variant % variants.length] : [name]`.
8. **Signature cooldown.** If `priority===1`, refuse when this exact clip sequence started less than 10 s ago (`voiceRecent`).
9. Build the job:
   - `mode = state.mode`, `room = voiceScope()` (`state.phase==='intro' ? 'money' : circuit.current || 'money'`), `requested = t` (AudioContext time).
   - `expires`: repeatable → never; `tenSeconds` → t+0.45; `idleGo` → t+1.5; priority ≥3 → t+5; priority 2 → t+2.6; priority 1 → t+1.4.
   - `rate`: 1 for cues and raw clip ids; **0.94 for host lines** (`VOICES` entries that are not clips), which play about 6% slower and lower.
   - `text`: cue → the clips' `ANNOUNCER_CLIP_INFO.text` joined with a space; host line → `HOST_LINES[name]` or `''`.
10. Refuse if `voiceAllowed(job)` fails (3.5).
11. Accepted: `voiceVariants[name]++` (variants rotate in order, per run).
12. **Pre-emption.** If `priority>=4` and the name is not `powerup`: drop every queued job that is not repeatable and has lower priority; if a voice is playing, is not repeatable, and has lower priority, cancel it with the 8 ms fade.
13. **Queue cap 3.** For a non-repeatable request with 3 or more jobs queued: take the non-repeatable queued jobs; if none, refuse; find the lowest priority (ties pick the later one); if it is ≥ this priority, refuse; otherwise evict it. Repeatable requests skip this cap.
14. Push, then sort the queue by priority (high first), then `requested` (older first). Call `pumpVoice()`. Return `true`.

Order matters: steps 11 and 12 run before the cap in step 13. A priority ≥4 request that the cap then refuses (for example 3 repeatable jobs already queued, so there is nothing optional to evict) has still advanced its variant counter and may already have cut the playing line and dropped lower queued jobs. "Accepted" (`true`) means queued, not played: the job can still expire or be dropped by `voiceAllowed` before it starts.

### 3.5 `voiceAllowed(job)` (142-156), re-checked on every pump

- False if muted, announcer volume 0 or the tab hidden.
- `finalDeath = job.name==='death' && job.mode==='play' && state.mode==='end' && !state.win`.
- False if the job's mode differs from the current mode (except `finalDeath`), or the current mode is not `play`/`end`. A pause, map, help or menu therefore drops everything.
- `idleGo` (when it is not the playing job): false unless `exitIdleAllowed()`, `state.exitIdle` exists, `exitIdle.elapsed >= 8` and `exitIdle.phase === state.phase`.
- A job made in `play` is bound to its room: false when `job.room !== voiceScope()`. A room change drops or cuts the old room's lines.
- `tenSeconds`: false unless the phase is `bonus`/`secretBonus` and `bonusT>0`. A **waiting** job is also false unless `9.4 <= bonusT <= 10.001`. A playing one finishes.

### 3.6 `pumpVoice()` (203-228)

Called from `say()`, after every decode, after context resume, and once per rendered frame (8958, after `render()`).

1. Drop queued jobs that expired (`expires < t`), are no longer allowed, or use a failed clip.
2. If a voice is playing and is no longer allowed, cancel it with a fade.
3. Return if a voice is playing, the queue is empty, the context is not `running`, or `t < voiceNextAt`.
4. `job = queue[0]`. If its buffer is not ready, return. This is head-of-line blocking: nothing behind it plays until it decodes or expires.
5. Shift it; `BufferSource` (playbackRate = `job.rate`) → per-line gain (1) → `voiceBus`. Set `voice`, `voiceGain`, `voiceJob`, `lastVoice=t`, `voiceRecent[signature]=t`, `serial=++voiceSerial`.
6. `onended`: disconnect. If still the current line (same serial and source): clear refs, `lastVoiceEnd=now`, `voiceNextAt=now+0.10` (100 ms gap between lines), `setMusicVolume()` (un-duck).
7. `start()` now; `setMusicVolume()` (duck).
8. If `job.text` is not empty: `state.quip=text`, `state.quipT=dur/rate+.5` (never displayed); `state.caption = job.name==='idleGo' ? exitIdlePrompt() : text`; `state.captionT = dur/rate + (idleGo ? 3 : 1)`; `#a11yStatus.textContent = state.caption`.

### 3.7 Cancelling and resets (229-245)

- `cancelActiveVoice(fade)`: clear refs, `++voiceSerial` (so the old `onended` is ignored). With fade: cancel scheduled gain, hold the current value, ramp linearly to 0 over 8 ms, `stop(t+.009)`, `voiceNextAt=t+.012`. Without: `stop()` now. Then `lastVoiceEnd=t` and `setMusicVolume()`.
- `finishDeathVoice()`: keep only queued `death` jobs, fade out any other playing line, pump. Used by `endRun(false)` so the last "crowd cheers" carries onto the game-over screen.
- `stopVoice()`: empty the queue, cancel without fade, `voiceNextAt=0`, `setMusicVolume()`.
- `resetVoice()`: `stopVoice()`, then clear `voiceVariants`, `voiceRecent`, `lastVoice=-10`, `lastVoiceEnd=-10`. Called per new run (1036), Dev start (6638), room-editor run (9183), co-op guest new epoch (3974).

### 3.8 Host lines: `pickHost` and `hostLine` (2765-2779)

- `pickHost(pool)`: options = `HOST_POOLS[pool]` or `[pool]`. When the pool's deck is empty, refill it with a copy shuffled by `sort(()=>Math.random()-.5)` (biased), then `pop()` from the end. Decks live in the global `hostDeck`, which `resetRun` (1031) sets back to `{}` on every new run and every return to the title demo, so a deck carries across rooms within one run only. A picked key is consumed even when the line is then refused.
- `hostLine(key, force=false)`:
  1. False if `HOST_LINES[key]` is missing or `state.mode!=='play'`.
  2. Unforced: false if less than 7 s of game time since the last host line (`state.t - state.lastHost < 7`) or during the announce quiet window (`state.t < state.hostQuiet`).
  3. `accepted = audio.say(key, force)`.
  4. If refused: when audio is really available (`!muted && announcerVolume>0 && audio.ctx`), return false. Otherwise use a **text-only fallback**: `quip`/`caption` = `HOST_LINES[key]`, `quipT=captionT=4.4`. `#a11yStatus` is not updated.
  5. `state.lastHost = state.t`; return true. Forced lines also restart the 7 s gap.
- Game time (`state.t`) only advances in `update()` while playing, not during the entrance, room briefings or hit-freeze (3089-3095). It is scaled by Dev `sim.speed`.

### 3.9 `announce(title, caption, voice='', duration=2.5, sub='')` (1033, effective version after the 7131 wrapper)

The wrapper makes the effective duration `d = min(2.2, duration)` and always passes `sub=''`.
1. `state.hostQuiet = state.t + d + 1` (unforced host lines wait up to 3.2 s).
2. `state.banner = {text:title, sub:'', time:d, max:d}` (drawn by 7267-7270).
3. `state.caption = caption`; `state.captionT = max(d+2, 5)`, which is always 5; `#a11yStatus = caption`.
4. If `voice`: `audio.say(voice, true)`. If the line starts at once, `pumpVoice` immediately replaces the caption and `#a11yStatus` with the spoken text.

### 3.10 Exit-idle reminder (2645-2675, constants at 359)

- `exitIdleAllowed()`: mode `play`, lives > 0, player alive, tab visible, phase one of `intermission, exit, secretExit, victoryExit, bonusEnd`, and `hostileCount()===0`.
- `updateExitIdle(dt)` (runs inside `updateCircuit` each step):
  - Not allowed → `state.exitIdle=null`.
  - New room or phase → `exitIdle={room, phase, x, y, prizes, elapsed:0, next:8}`.
  - Moved more than 0.5 px or picked something up → reset `elapsed=0`, `next=8`, and remove any queued `idleGo`.
  - Otherwise `elapsed += dt`. When `elapsed >= next`: `called = audio.say('idleGo')` (cue priority 2, unforced).
    - If called, or muted, or announcer at 0: `next = elapsed + 12`. If not called, show the prompt as a caption (`captionT=4`, a11y).
    - Otherwise (busy): retry 1 s later.
- When it plays, "Go!" is spoken but the caption shows `exitIdlePrompt()` for clip length + 3 s.

### 3.11 Bonus-room countdown (3134-3141)

In `bonus` (vault) / `secretBonus`, after `phaseT > 1.8`: `bonusT -= dt` (floor 0).
- When `bonusT` crosses from above 10 to ≤10 and `tenSecondCalled` is false: set it and `audio.say('tenSeconds', true)`. `tenSecondCalled` is reset at 1107 (vault, 18 s default) and 2638 (gold room / coin return, 12 s default). A timer that starts at 10 or less never calls it.
- When `bonusT < 6`, each change of `floor(bonusT)` plays `count` (5, 4, 3, 2, 1, 0: six beeps, since `lastCount` starts at 4).

### 3.12 Music (`#gameMusic`, 246-262)

- Element: `<audio id="gameMusic" hidden preload="auto" loop playsinline src="assets/music/circuit-1.mp3">` (`legacy/index.html:136`). File: 348.0 s, mono, 44.1 kHz, about 81 kbps. Routed through `musicBus` after the first `init()`, so master volume and mute apply to it.
- `music(active)`: `musicActive = active && !document.hidden`.
  - Inactive: pause if playing (the position is kept).
  - Active: no-op unless there is a context and source, it is not blocked, no `play()` is pending, and the track is paused. Then `track.play()`: on resolve, pause again if it went inactive meanwhile; on reject other than `AbortError`, set `musicBlocked=true` (retried on the next `init()`, which follows a user gesture). A synchronous throw also blocks.
- Called every frame with `state.mode==='play'` (8958) and from `setOverlay` (1032). Music therefore plays in every `play` mode (entrance, briefings, combat, intermission, transitions, prize rooms) and pauses in title, perk select, pause, help, map, records, lobby, Dev, class choice, room editor, net-wait and the end screen.
- `resetMusic()`: pause, unblock, `currentTime=0`. Only a new run (`resetRun(false)` 1031) and a co-op guest's new epoch (3974) rewind. Continues and pauses keep the position.
- A track `error` event sets `musicBlocked` and logs.
- Muted: the element keeps playing into a zero master gain, so its position advances.
- `pagehide` (8925): `stopVoice(); music(false)`.

### 3.13 Ducking (`setMusicVolume`, 117-122)

`speaking = voice is playing && announcerVolume > 0`.
- Music bus target `musicVolume × (speaking ? 0.32 : 1)`, time constant 0.04 s when ducking and 0.16 s when releasing.
- FX bus target `.55 × (speaking ? 0.85 : 1)`, time constant 0.04 s.
Runs at each line start and end, cancel, stop, music-slider move, and announcer-slider move (when above 0).

### 3.14 Volume controls

- `setVolume()`: master target `muted ? 0 : volume × .58`, time constant .025 s. Called by the master slider and `syncSettings()` (so by mute too).
- `setAnnouncerVolume()`: voice bus target `1.1 × announcerVolume`, time constant .025 s. At 0 it calls `stopVoice()`, otherwise `setMusicVolume()`.
- `toggleSound()` (3525): `init()`, flip `muted`, `syncSettings()` (button state, label, master gain, save), and `stopVoice()` when muting.
- Effective default gains: master .65×.58 = .377, fx .55, voice 1.1×.85 = .935, music .55, then the compressor.

### 3.15 Frame order

`update(STEP)` × n (requests sounds and voices) → `render()` → `audio.pumpVoice()` → `audio.music(mode==='play')` → every 80 ms `updateHUD()` (writes the caption to `#caption`). `state.captionT` decays in `updateEffects` (3076) only while `update` runs.

### 3.16 Effect primitives (137-140)

- `tone(f, d=.1, type='square', gain=.1, slide=0, at=0, bus=null)`: no-op without a context or when muted (no title check).
  - Oscillator of `type`; frequency `max(20,f)` at `t = at || now`; if `slide`, exponential ramp to `max(20,slide)` at `t+d`.
  - Gain envelope: .001 at t → linear to `gain` at t+.005 → exponential to .001 at t+d. Stops at t+d+.02 and disconnects on end.
  - Output goes to `bus || fxBus`. No caller passes `bus`, so everything goes to the fx bus.
- `hiss(d=.15, gain=.15, f=1800, at=0)`: no-op without a context or when muted.
  - Plays the shared 1 s white-noise buffer from a random offset in [0, .5) s for `d` seconds, through a low-pass biquad at `f` Hz (default Q).
  - Gain starts at `gain` (no attack), then decays exponentially to .001 at t+d. Output goes to the fx bus.
  - The source is not looped, so it stops at the end of the 1 s buffer: sound actually lasts `min(d, 1 − offset)`. Only `nuke` (.9 s, so .5-.9 s heard) and `crowd()` (1.1 s, so .5-1.0 s heard, never the full length) are affected; they end with an abrupt cut instead of reaching .001 (for `crowd`, a cut at about −19 dB below the start level at worst). Everything else is ≤ .36 s and never truncated.
- `play(name)`: no-op without a context, when muted, or in `title` mode (the attract demo is silent). The recipes are in 4.6. Unknown names do nothing.
- Throttles, using AudioContext time:
  - `minigun`, `flame`, `shot` and `laser` share `lastShot`. A request is skipped if less than .047 s (minigun, shot), .08 s (flame) or .07 s (laser) has passed since the last accepted one of any of them.
  - `hit` has its own `lastHit` with a .055 s window.
  - `rocket` and every other effect are unthrottled. Player fire (1419) maps weapons to effects: `minigun`, `flame`, `rocket`, `laser`, anything else (`blaster`, `spread`, `rapid`, including the jeep's `rapid` gun) → `shot`; vehicles use their `VEHICLE_STATS` gun (helicopter `minigun`, tank `rocket`); nothing plays in the demo (`if(!demo)`).
  - Perk E fires every weapon slot in one step (1338, `fireSinglePlayer` per slot), so the shared `lastShot` throttle lets only the first slot's sound through (a rocket slot always sounds, since `rocket` is unthrottled).
- `crowd()`: no title check. A 1.1 s hiss plus 8 random rising triangle "whoops" (4.6).

### 3.17 Co-op behaviour (patches at 4616-4619, receive at 4141-4143)

- The host's `audio.say(name,force)` first queues a `voice` event `{name,force}` for guests (even if the host then refuses it), then runs the real `say`.
- `audio.play(name)` on the host queues a `sound` event at most once per name every 65 ms of wall-clock time, then plays locally.
- `audio.stopVoice()` on the host always queues `stopVoice`. The patch is on the instance, so the internal `this.stopVoice()` calls in `setAnnouncerVolume` and `resetVoice` broadcast too.
- `coopEvent` does nothing unless this machine is the running host.
- Guests don't run `update()` (4548), so they never call `hostLine`, idle reminders or countdown voices themselves. They replay the host's `voice`/`sound`/`stopVoice` events through their own `say`/`play`/`stopVoice`, applying their own mute, volume, mode and room rules. Events are skipped while a guest has a local menu open or is in `netwait`.
- The snapshot carries `music: audio.track.currentTime` (4010). A guest in play with no local menu jumps its track to the host's position when they differ by more than 2 s (4129).
- `fireSinglePlayer` runs once per player on the host, so all players share one `lastShot` throttle.

## 4. Data tables

### 4.1 Announcer clips (39-40; files in `public/assets/audio/announcer/`)

The source WAV names and SHA-256 values are at line 40 (copy them verbatim). Durations are from ffprobe on the MP3 (44.1 kHz mono, VBR: stream bit rates 94-108 kbps, except `cheer-1.mp3` at about 73 kbps). Decoded length can differ by a few ms of encoder padding, so measure decoded lengths with a tool.

| Id | File | Caption text | Seconds | Steps at 60 Hz (ceil) |
|---|---|---|---|---|
| clipMoney | big-money.mp3 | Big money! | 1.600 | 97 |
| clipPrizes | big-prizes.mp3 | Big prizes! | 1.635 | 99 |
| clipLuck | good-luck.mp3 | Good luck! | 0.679 | 41 |
| clipDollar | i-buy-that-for-a-dollar.mp3 | I'd buy that for a dollar! | 1.737 | 105 |
| clipLove | i-love-it.mp3 | I love it! | 1.331 | 80 |
| clipTen | ten-seconds.mp3 | Ten seconds! | 1.380 | 83 |
| clipNeed | youll-need-it.mp3 | You'll need it! | 1.158 | 70 |
| clipBingo | bingo.mp3 | Bingo! | 0.908 | 55 |
| clipCheer | cheer-1.mp3 | Crowd cheers. | 2.450 | 147 |
| clipGo | go.mp3 | Go! | 0.501 | 31 |
| clipYeah | yeah.mp3 | Yeah! | 0.898 | 54 |
| clipWoo | woo.mp3 | Woo! | 0.621 | 38 |

### 4.2 Announcer cues (42-61)

Priority is the table value; `force` raises 1 to 2. "Expires" is how long a queued job waits (3.4 step 9). Joined length = sum of clips + 0.14 s per gap. Rate 1.

| Cue | Variants (rotate per run) | Spoken / caption | Prio | Repeatable | Expires | Length (s) | Requested by |
|---|---|---|---|---|---|---|---|
| intro | [Go,Go,Go] | Go! Go! Go! | 6 | no | 5 s | 1.783 | announce at 1031 (then stopped at once), 1034 perk locked |
| wave | [Luck,Need] / [Luck] | Good luck! You'll need it! / Good luck! | 3 | no | 5 s | 1.977 / 0.679 | startWave 1082 (all rooms except dead, coldstore, coldfeed) |
| boss | [Luck,Need] | Good luck! You'll need it! | 3 | no | 5 s | 1.977 | MEET THE HOUSE 1137 |
| bonus | [Money,Prizes] | Big money! Big prizes! | 3 | no | 5 s | 3.375 | PRIZE RUSH vault start 1133 |
| win | [Money,Prizes,Love] | Big money! Big prizes! I love it! | 5 | no | 5 s | 4.847 | House down 1320, jackpot 3155, endRun(true) 1332 |
| prize | [Prizes] / [Dollar] / [Money] / [Love] | one of the four | 1 | no | 1.4 s (2.6 s forced) | 1.635 / 1.737 / 1.600 / 1.331 | collect fallback 1234 (unforced), finishPrizeRoom 2635 and startSecretPrizes 2643 (forced) |
| dollar | [Dollar] | I'd buy that for a dollar! | 1 | no | 1.4 s | 1.737 | via `prizes` pool |
| bigMoney | [Money] | Big money! | 1 | no | 1.4 s | 1.600 | via `prizes` pool |
| bigPrizes | [Prizes] | Big prizes! | 1 | no | 1.4 s (2.6 s forced) | 1.635 | via `prizes` pool; forced for a rare prize (1234) |
| loveIt | [Love] | I love it! | 1 | no | 1.4 s | 1.331 | via `prizes` and `streak` pools |
| luckNeed | [Luck,Need] | Good luck! You'll need it! | 3 | no | 5 s | 1.977 | BACK ON AIR continue 1333 |
| shield | [Need] | You'll need it! | 2 | no | 2.6 s | 1.158 | **never requested** |
| boosted | [Love] | I love it! | 2 | no | 2.6 s | 1.331 | **never requested** |
| tenSeconds | [Ten] | Ten seconds! | 6 | no | 0.45 s | 1.380 | bonus timer crosses 10 s (3138) |
| nuke | [Bingo] | Bingo! | 7 | yes | never | 0.908 | screen wipe `detonateWipe` 1139 |
| death | [Cheer] | Crowd cheers. | 8 | yes | never | 2.450 | player loses a life 1331 |
| powerup | [Yeah] / [Woo] | Yeah! / Woo! | 4 (no pre-emption) | yes | never | 0.898 / 0.621 | power-up pickup 1244; sponsor gift chosen 2840 |
| idleGo | [Go] | Go! (caption: exit prompt) | 2 | no | 1.5 s | 0.501 | exit-idle reminder 2669 |

### 4.3 Host voice lines (`VOICES` 34-35, `HOST_LINES` 959, `VOICE_PRIORITY` 62; files in `public/assets/audio/voices/`)

Files are 24 kHz mono, 48 kbps. `phase2` is 22.05 kHz, 40 kbps. They play at rate 0.94, so the played length is the file length ÷ 0.94.

| Key | File | Caption (`HOST_LINES`) | Prio | File s | Played s | Steps | Triggered by |
|---|---|---|---|---|---|---|---|
| phase2 | phase2.mp3 | **none** (no `HOST_LINES` entry; text unknown) | 5 | 1.546 | 1.645 | 99 | House phase 2 announce (1302-1304) |
| warranty | warranty.mp3 | That voids the warranty! | 1 (2 forced) | 1.617 | 1.721 | 104 | House phase 3 announce (forced); `streak` pool |
| expense | expense.mp3 | Put it on the company card! | 1 | 1.755 | 1.867 | 113 | `prizes` pool |
| premium | premium.mp3 | Your insurance premium just went up! | 1 | 2.205 | 2.346 | 141 | `streak` pool |
| helicopter | helicopter.mp3 | Here comes the traffic report! | 1 (2 forced) | 1.946 | 2.070 | 125 | first helicopter spawn of the run (1073) |
| jeep | jeep.mp3 | The company cars are here! | 1 (2 forced) | 1.654 | 1.760 | 106 | first jeep spawn of the run |
| tankline | tankline.mp3 | Heavy metal. Light on safety! | 1 (2 forced) | 2.167 | 2.305 | 139 | first tank spawn of the run |
| deadAir | dead-air.mp3 | Dead air! The audience wants your brains! | 3 | 2.694 | 2.866 | 172 | startWave in rooms `dead`, `coldstore`, `coldfeed` (1081) |
| zombieLine | zombie-line.mp3 | They came back for the cash! | 1 | 1.664 | 1.770 | 107 | `zombies` pool |
| graveyard | graveyard.mp3 | Welcome to the graveyard shift! | 1 | 1.898 | 2.019 | 122 | `zombies` pool |
| boardReady | board-ready.mp3 | The keys are in it! Take the ride! | 3 | 2.208 | 2.349 | 141 | vehicle becomes boardable (1264) |
| boarded | boarded.mp3 | You are now the designated driver! | 2 | 1.926 | 2.049 | 123 | boardVehicle (2808) |
| vehicleLost | vehicle-lost.mp3 | Please return your rental in one piece! | 4 | 2.204 | 2.345 | 141 | vehicle destroyed or its timer runs out (2815, via 1331 and 2855) |
| fanGift | fan-gift.mp3 | A gift from a fan! Pick one. Keep it! | 2 | 2.933 | 3.121 | 188 | `gifts` pool (clearWave); A GIFT FROM THE FANS (3159) |
| sponsorGift | sponsor-gift.mp3 | Our sponsor has a gift. Choose wisely! | 2 | 2.633 | 2.801 | 169 | `gifts` pool (clearWave 1094) |
| killerDeal | killer-deal.mp3 | Now that is a killer deal! | 1 | 1.550 | 1.649 | 99 | `prizes` pool |
| cleanup | cleanup.mp3 | Cleanup in every aisle! | 1 | 1.472 | 1.566 | 94 | `streak` pool |
| overtime | overtime.mp3 | Our legal team is working overtime! | 1 | 2.072 | 2.205 | 133 | `streak` pool |
| reunion | reunion.mp3 | Look at that crowd! A family reunion! | 1 | 2.581 | 2.746 | 165 | `zombies` pool |

`HOST_LINES` has 3 more keys. These are cues, not files, so they play at rate 1 with the clip text as the caption; the `HOST_LINES` text is used only by the muted text fallback: `dollar` "I'd buy that for a dollar!" (in the 959 literal), plus `bigMoney` "Big money!", `bigPrizes` "Big prizes!" and `loveIt` "I love it!" (added at 960).

### 4.4 Host pools (961-966)

| Pool | Keys (deck order before shuffle) | Used when |
|---|---|---|
| prizes | dollar, bigMoney, bigPrizes, loveIt, killerDeal, expense | a non-rare prize is collected (1234), unforced; if refused, fall back to `say('prize')` |
| streak | loveIt, warranty, cleanup, overtime, premium | every 11th run kill (`state.kills%11===0`, 2788) when the kill is not a zombie; unforced |
| zombies | zombieLine, graveyard, reunion | every 11th run kill when the killed type starts with `z`; unforced |
| gifts | fanGift, sponsorGift | room cleared (`clearWave` 1094), forced |

### 4.5 Timing constants (all in seconds)

| Constant | Value | Where |
|---|---|---|
| Gap after a line ends before the next starts | 0.10 | 219 |
| Gap after a faded cancel | 0.012 | 234 |
| Cancel fade | 0.008 linear, stop at +0.009 | 234 |
| Pause inserted between joined clips | 0.14 | 198 |
| Priority-1: min time since last line ended | 1.25 | 163 |
| Priority-1: min time since last line started | 3.8 | 163 |
| Priority-1: same clip sequence cooldown | 10 | 170 |
| Queue cap (non-repeatable) | 3 jobs | 182 |
| Expiry: tenSeconds / idleGo / prio ≥3 / prio 2 / prio 1 / repeatable | 0.45 / 1.5 / 5 / 2.6 / 1.4 / never | 172 |
| tenSeconds valid window while waiting | bonusT in [9.4, 10.001] | 153 |
| Host-line rate | 0.94 | 173 |
| Caption time after a voice line | clip length ÷ rate + 1 (idleGo + 3) | 225 |
| `quipT` after a voice line | clip length ÷ rate + 0.5 | 223 |
| Unforced host-line gap (game time) | 7 | 2772 |
| Muted text fallback caption time | 4.4 | 2776 |
| Announce quiet window | min(2.2, duration) + 1 | 1033 + 7132 |
| Announce caption time | max(min(2.2,d)+2, 5) = 5 | 1033 + 7132 |
| Idle reminder first call / repeat / busy retry | 8 / 12 / 1 | 359, 2671-2673 |
| Idle movement threshold | 0.5 px | 2662 |
| Music duck level / attack TC / release TC | ×0.32 / 0.04 / 0.16 | 120 |
| FX duck level / TC | ×0.85 / 0.04 | 121 |
| Volume slider TC (master, voice) | 0.025 | 116, 124 |
| Master scale / fx bus / voice bus scale | 0.58 / 0.55 / 1.1 | 81-86 |
| Compressor | threshold −15 dB, ratio 5 | 82 |
| Voice normalisation | target RMS 0.10, peak cap 0.86, max gain 5, 3 ms edge fades | 108-112 |
| Co-op sound-event throttle per name | 65 ms wall clock | 4618 |
| Co-op guest music resync threshold | 2 s | 4129 |

### 4.6 Effect recipes: `play(name)` (139) and `crowd()` (140)

Notation: `tone(freq Hz, dur s, wave, peak gain, slideTo Hz, start offset s)` and `hiss(dur s, gain, lowpass Hz, start offset s)`. Offsets are from the current time. Items in one recipe start together unless an offset is given. All output goes to the fx bus.

| Name | Throttle | Recipe |
|---|---|---|
| minigun | 0.047 s shared `lastShot` | tone(88,.07,saw,.13,→46); hiss(.065,.16,3900); tone(165,.045,square,.05,→100) |
| flame | 0.08 s shared | hiss(.2,.18,1250); tone(61,.15,saw,.07,→39) |
| board | none | tone(98,.25,saw,.12,→220); arpeggio 523, 784, 1047 Hz: tone(f,.13,square,.1,no slide, +i×.08) |
| shot | 0.047 s shared | tone(900,.055,square,.07,→160); hiss(.035,.07,3600) |
| laser | 0.07 s shared | tone(1300,.07,saw,.065,→430) |
| rocket | none | tone(110,.2,saw,.13,→35); hiss(.14,.16,1400) |
| hit | 0.055 s own `lastHit` | tone(180,.04,square,.07,→55); hiss(.04,.075,2400) |
| boom | none | hiss(.36,.35,1500); tone(95,.3,saw,.2,→28); tone(52,.4,sine,.2,→22) |
| cash | none | tone(1174,.07,square,.08); tone(1568,.14,square,.07,no slide,+.055) |
| power | none | 392, 494, 587, 784 Hz: tone(f,.14,square,.14,no slide,+i×.065) |
| death | none | hiss(.3,.25,2100); 330, 260, 165, 82 Hz: tone(f,.17,saw,.16,no slide,+i×.09) |
| count | none | tone(660,.09,square,.13) |
| go | none | tone(1320,.3,square,.15,→660) |
| clear | none | 523, 659, 784, 1047 Hz: tone(f,.24,square,.13,no slide,+i×.12); then crowd() |
| warning | none | tone(330,.22,saw,.1,→500) |
| shield | none | tone(1400,.22,sine,.15,→300) |
| click | none | tone(600,.05,square,.08,→900) |
| nuke | none | hiss(.9,.44,2200); tone(190,.7,saw,.26,→23); then crowd() |
| enemyShot | n/a | **no case: silent** (requested at 5269, 7565) |
| crowd() | none, no title check | hiss(1.1,.13,950); 8 × tone(rnd(480,790), rnd(.3,.7), triangle, .028, →rnd(900,1250), +rnd(0,.4)) |

`saw` = `'sawtooth'`. With no slide the frequency is constant. `rnd` uses `Math.random` (presentation randomness).

### 4.7 Room synth sounds built on the same primitives (owned by other areas; listed so the recipe data moves together)

- `inkSound(kind)` (1706, Paint): guarded only by context and mute. tone(charger 670 / roller 180 / other 320, .10, sine, .06, →110); hiss(.06,.035,700).
- `hSound(id)` (5968-5979, Ringfall): sends an `hSound` co-op event, then skips without a context, when muted or in title mode.
  - assault, battle: hiss(.045,.1,2200); tone(105,.065,saw,.09,→48)
  - magnum: hiss(.06,.13,3300); tone(190,.12,triangle,.13,→45)
  - needler: tone(1500,.09,triangle,.09,→520); tone(2650,.04,sine,.04,→1300)
  - plasmaPistol, plasmaRifle: tone(560,.14,saw,.07,→190); tone(980,.10,sine,.08,→390)
  - overcharge: tone(320,.35,saw,.10,→55); tone(1500,.22,sine,.09,→180); hiss(.18,.09,1800)
  - shotgun: hiss(.2,.20,2200); tone(90,.23,saw,.14,→26)
  - sniper: hiss(.1,.13,4900); tone(240,.18,triangle,.12,→40)
  - rocket: `audio.play('rocket')`
  - sword / melee: hiss(.15,.09,3300); tone(sword 950 / melee 150, .18, triangle, .12, →sword 220 / melee 60)
  - reload: hiss(.035,.08,2800); tone(220,.05,square,.04,→120); hiss(.05,.07,1300, +.13)

### 4.8 Settings (persisted in localStorage `bmbp-tv-v1`, 26-31)

| Setting | Default | Range | Control |
|---|---|---|---|
| `muted` | false | bool | `#soundBtn`, M key |
| `volume` (master) | .65 | 0-1 (slider 0-100) | `#volume` |
| `musicVolume` | .55 | 0-1 | `#musicVolume` |
| `announcerVolume` | .85 | 0-1 | `#announcerVolume` |

Loaded values are clamped to [0,1]. The sliders are initialised from them at line 33.

## 5. Player-facing text

- Spoken-line captions: every `text` in 4.1 (cue captions join them with a space, e.g. "Good luck! You'll need it!") and every `HOST_LINES` value in 4.3.
- Exit-idle prompts (2649-2652): `Go! Take one sponsor gift. Then use an open door.` when in intermission with no gift chosen; otherwise `Go! Take any remaining power-ups. Then use an open door.`
- Idle caption fallbacks when `captionT<=0` (3523), in order:
  - phase bonus: `Grab the cash. Your time is running out.`
  - boss: `Watch the red marks. Grab the guns. Beat the House.`
  - exit: `The green door leads to the vault.`
  - combat: `Keep moving. Collect prizes. Do not get cornered.`
  - title: `The cameras are rolling. Make it worth watching.` (also the initial caption, 1031 and `index.html:128`)
  - win: `All prizes are fictional. The glory is real.`
  - otherwise: `Stay tuned. The next prize could be yours.`
- Caption bar prefix `HOST >` (`index.html:128`); air label `ON AIR` / `PAUSED` / `OFF AIR` (3523). The whole bar is hidden by CSS (section 12).
- Announce texts that carry voices (title / caption; each is followed by the voice in brackets):
  - 1031: `WELCOME, CONTESTANT!` / `Your life is the grand prize. Try not to lose it.` (intro)
  - 1034: `PERK X LOCKED` / perk hint (intro)
  - 1082: room name / room challenge (wave or deadAir)
  - 1133: `PRIZE RUSH / 230 PRIZES` / `Eighteen seconds. The prizes cover the room. Use a door when time ends.` (bonus)
  - 1137: `MEET THE HOUSE` / `The grand prize has a very large security system.` (boss)
  - 1302-1304: `PHASE n / <title>`, with caption `Armor is off. Watch the rotating shots and marked strikes.` (phase2) or `The core is exposed. Step out of the ram path. Use the gaps in the pulse.` (warranty)
  - 1320: `THE HOUSE IS DOWN!` / `You broke the bank! The lawyers are on their way.` (win)
  - 1333: `BACK ON AIR!` / `Our next contestant looks strangely familiar.` (luckNeed)
  - 2635: `CLEAN SWEEP!` or `TIME IS MONEY` / `$N collected. Leave through a door.` (prize)
  - 2643: secret room name / challenge (prize)
  - 3155: `GRAND PRIZE: $50,000` / `The House is down. Take your winnings. Then use the cash-out door.` (win)
  - 3159: `A GIFT FROM THE FANS` / `Pick one. Then walk through the cash-out door, or visit the secret lounge.` (fanGift)
  - Subtitles passed as `sub` are discarded by the wrapper.
- Settings:
  - Pause card (`index.html:99`): `MASTER VOLUME`, `MUSIC VOLUME`, `ANNOUNCER VOLUME`, small print `CIRCUIT 1 · SUPPLIED ANNOUNCER CLIPS`.
  - Menu settings relabel them (8537): `Master volume`, `Music volume`, `Announcer volume`, with readouts `NN%` and aria-valuetext `NN percent`.
  - Note (8546): `Press M at any time to mute or unmute. These levels are saved on this device.`
  - Sound button: `SOUND ON` / `SOUND OFF` (3524), aria-label `Toggle sound`, `aria-pressed` = not muted.
- Screen-reader live region `#a11yStatus` receives: every spoken caption when its line starts, announce captions, the idle prompt fallback, and other areas' notices.
- Console warnings only (not shown to players): `The music could not be played.`, `An announcer clip could not be read:`, `Audio is not available.`, `Music playback was blocked.`

## 6. State

**Per page (the `audio` singleton, 69-73), survives runs:**

| Field | Type | Meaning |
|---|---|---|
| ctx | AudioContext or null | created on the first `init()` |
| master, musicBus, fxBus, voiceBus | GainNode | buses |
| noise | AudioBuffer | 1 s white noise |
| buffers | {clipId: AudioBuffer} | decoded, normalised clips |
| voiceFiles | {name: Promise<ArrayBuffer>} | 31 fetches started at load |
| voiceFailed | Set<string> | clips that failed to fetch or decode |
| voiceCache | Map<signature, AudioBuffer> | joined cues |
| voiceReady | Promise | unused |
| voice, voiceGain, voiceJob | current source, gain, job | the playing line |
| voiceQueue | Job[] | waiting lines, sorted |
| voiceSerial | int | invalidates stale `onended` |
| voiceNextAt | ctx seconds | earliest next start |
| lastVoice, lastVoiceEnd | ctx seconds (init −10) | for priority-1 gaps |
| voiceRecent | Map<signature, ctx seconds> | for the 10 s signature rule |
| voiceVariants | {name: int} | rotation counters |
| lastShot, lastHit | ctx seconds | effect throttles |
| track | HTMLAudioElement | `#gameMusic` |
| musicSource | MediaElementAudioSourceNode | |
| musicActive, musicBlocked | bool | |
| musicPromise | Promise or null | pending `play()` |

Job = `{name, clips[], signature, priority, repeatable, mode, room, requested, expires, rate, text}`.

`voiceVariants`, `voiceRecent`, `lastVoice` and `lastVoiceEnd` reset per run (`resetVoice`). `voiceQueue` and the active voice are cleared on every room transition (1103), pause, map, help, records, prize-room finish (2632), continue (1333), Dev and lobby screens.

**Globals:** `muted`, `volume`, `musicVolume`, `announcerVolume` (saved); `hostDeck` {pool: key[]} (reset to `{}` in `resetRun`, 1031, so per run).

**Per run (`state`, reset in `resetRun` 1031):**
- `caption` (string), `captionT` (s): shown or spoken text and its remaining time.
- `quip` (string), `quipT` (s): written, never displayed.
- `lastHost` (game s, init −20), `hostQuiet` (game s, init 0).
- `introduced` {jeep|helicopter|tank: true}: vehicle intro lines, once per run across all rooms.
- `banner` {text, sub, time, max}.
- `exitIdle` {room, phase, x, y, prizes, elapsed, next} or null.

**Per prize room:** `tenSecondCalled` (bool), `lastCount` (int), `bonusT` (s).

**Per player / enemy:** nothing is stored by this area. Vehicle intro is per type per run, not per enemy.

**Between rooms:** variants, the signature cooldown, `lastHost`, `introduced` and the `hostDeck` decks carry over. The queue does not. Music position carries over within a run.

## 7. Controls and input

- **M**: toggle sound. The menu handler only acts while a menu overlay is open (8768); in play the game handler takes the key.
  - Game key handler (8850): ignores key repeat (`if(e.repeat)return` before the switch).
  - Menu handler (8792): runs first and calls `stopImmediatePropagation`. It toggles only on a non-repeat, and not while an input, select or textarea has focus (8789 returns earlier).
- **`#soundBtn` click** (8849): toggle sound.
- **Sliders**, on the `input` event (8849):
  - `#volume` → `volume = v/100`, `setVolume()`, save.
  - `#musicVolume` → clamp, `setMusicVolume()`, save.
  - `#announcerVolume` → clamp, `setAnnouncerVolume()`, save.
- Any gesture that calls `audio.init()` (3.1) unlocks the AudioContext and retries blocked music.
- The gamepad has no mute.
- Game input it reads indirectly: player position (idle detection), `state.prizes`, `hostileCount()`, `document.hidden`.

## 8. Sounds and voice lines it triggers, and when

### 8.1 Voice requests (`say`, `hostLine`, `announce`)

| When | Call | Line |
|---|---|---|
| New run reset | announce WELCOME with `intro`, immediately killed by `stopVoice` in `beginPerkSelection` | 1031, 1036 |
| Perk chosen (start of show) | announce PERK X LOCKED with `intro` "Go! Go! Go!" | 1034 |
| Any wave starts | announce room with `wave` (or `deadAir` in dead, coldstore, coldfeed) + `play('go')` | 1081-1084 |
| First jeep, helicopter or tank spawn of the run | `hostLine(key, true)` with key `jeep`, `helicopter` or `tankline` | 1070-1074 |
| Room cleared | `hostLine(pickHost('gifts'), true)` + `play('clear')` | 1094 |
| Vault prize rush starts | announce with `bonus` + `crowd()` | 1133 |
| House boss intro | announce with `boss` + `play('warning')` | 1137 |
| Screen wipe | `play('nuke')` + `say('nuke', true)`; caption `Bingo! Screen cleared.` for 3 s | 1139 |
| Prize collected | rare → `hostLine('bigPrizes', true)`; else `hostLine(pickHost('prizes'))`, if refused → `say('prize')`. The fallback goes straight to `say`, so it skips the 7 s host gap and the announce quiet window (only the priority-1 voice rules and 10 s signature rule apply). Example: a prize grabbed within 3.2 s of a voiceless announce that no line follows (`PHASE 1 / HOUSE SECURITY` 3144, `BACK TO …` 2610, themed-room banners), or about 3.8-7 s after the start of the last host line, still gets a cue reaction | 1234 |
| Power-up collected (weapon, invulnerability, shield, heart) | `say('powerup', true)` | 1244 |
| Vehicle becomes boardable (10% roll when its HP first falls to 2 or below) | `hostLine('boardReady', true)` + `play('power')` | 1264 |
| House phase 2 / 3 | announce with `phase2` / `warranty` + `play('warning')` | 1302-1305 |
| House defeated | announce with `win` + `crowd()` | 1320 |
| Player loses a life | `play('death')` + `say('death', true)`, then (same call) caption `Walk it off. Your contract is not done yet.` or, on the last life, `A brief pause for a new contestant.` for 4 s, which overwrites the "Crowd cheers." caption the pump just wrote (`#a11yStatus` keeps "Crowd cheers.") | 1331 |
| Run ends | caption `Broadcast complete. The grand prize is yours.` / `Signal lost. Use a free credit to return to this room.` with `captionT=999`; then win: `stopVoice()` + `say('win', true)`; loss: `finishDeathVoice()` | 1332 |
| Continue | `stopVoice()`, then announce with `luckNeed` | 1333 |
| Prize room timer ends or room emptied | `stopVoice()`, announce with `prize` | 2632-2635 |
| Secret prize room starts | announce with `prize` | 2643 |
| Standing still 8 s at an exit | `say('idleGo')`, repeats every 12 s | 2669 |
| Every 11th kill | `hostLine(pickHost('zombies' or 'streak'))` | 2788 |
| Board a vehicle | `play('board')` + `hostLine('boarded', true)` | 2808 |
| Vehicle destroyed or timed out | `hostLine('vehicleLost', true)` | 2815 |
| Sponsor gift chosen (by touch, or auto-picked when the 10 s `giftChoiceLeft` runs out, 7147) | voiceless `announce('TIER n / …','Your bonus lasts for this run.','',2.6)` (2838; sets `hostQuiet`, co-op guests' picks send a `notice` instead), then `say('powerup', true)` + `play('power')` + `crowd()` | 2838-2840 |
| Bonus timer crosses 10 s | `say('tenSeconds', true)` | 3138 |
| Jackpot | announce with `win` + `play('clear')` | 3155 |
| Fans' gift after the House | announce with `fanGift` | 3159 |

Themed rooms (Gauntlet, Tilt, Robotron, Ringfall, the experimental rooms) call `announce` with no voice. They get host speech only from the shared triggers (death, power-up, wipe, prizes, streak, idle, room-clear gifts).

### 8.2 Effect requests (`play`)

| Effect | Requested at |
|---|---|
| shot / laser / rocket / minigun / flame | player fire 1419 (by weapon or vehicle gun); `shot` also Gauntlet non-wizard 4822 and Robotron 5618; `laser` also Gauntlet wizard 4822 and Tilt launch 5214; `rocket` also House volley 2977, House ram charge 3036, Ringfall rocket 5976 and 6054 |
| hit | enemy damaged 1254, House damaged 1311, player vehicle hit 1331, Gauntlet 4813 and 4832, Ringfall 5864 and 5893 |
| boom | `explode()` unless quiet 1059, Geometry enemy death 580, House ram impact 3042, Gauntlet 4768, Tilt 5253, Ringfall 6065 |
| cash | pickup with value 1245, cash multiplier up 2786, salvage 2228, Gauntlet 4789 and 4792, Tilt 5232 and 5313, Robotron 5500 |
| power | extra life 1038, wipe stored 1140, throw-swap 1141, pull 1142, pickups 1231/1236/1237/1239, keys inside 1264, spirit captured 2094, secret found 2569, gift chosen 2840, pull ready 3086, co-op life claim 3555, Gauntlet 4790/4791/4920, Tilt 5228, Robotron 5499, Ringfall 5827/6009/6031/6034/6046/6123 |
| shield | invulnerability ended 1185, shield broken 1331, Robotron EMP 5520, Ringfall 5864 and 5892 |
| death | player loses a life 1331 |
| warning | House intro 1137, House phase change 1305, hazard marks 2685, House pulse 2987, mortar 3030, pulse tell 3048, ram tell 3050, Gauntlet 4739, Tilt 5215 and 5245, Robotron 5507, Ringfall 5848/5851/5897 |
| go | startWave 1084, Gauntlet 4726, Tilt 5186, Robotron 5493 |
| clear | door transition 1103, room clear 1094, jackpot 3155, Gauntlet 4775 and 4923, Tilt 5235 and 5247, Robotron 5622 and 5647 |
| count | intro countdown 3116 (**unreachable**, see 12), bonus final 6 s 3139 |
| click | tactical roll 1157, X-room action 2058, leave vehicle on foot 2816 |
| board | boardVehicle 2808 |
| nuke | screen wipe 1139, Gauntlet potion 4806, Tilt multiball 5239 |
| enemyShot | Tilt 5269 and 7565: silent |
| crowd() | vault start 1133, House down 1320, gift chosen 2840 (and inside `clear` and `nuke`) |

### 8.3 Stop and reset requests

- `stopVoice`:
  - screens and menus: pause 3526, help 3529, map 2694, records 4395, Dev screens 6641/6669/6673/6681, room editor 9168/9195, Gauntlet class choice 7598, co-op lobby, leave and disconnect 3893/3899/3906/3929/3956/4216, menus 8300/8307/8315/8348;
  - play events: mute 3525, geometry practice exit 928, door transition 1103, perk selection 1036, winning `endRun` 1332 (before `say('win',true)`), continue 1333, prize room finish 2632;
  - co-op guest receiving a `stopVoice` event 4144;
  - page hide 8925.
- `resetVoice`: 1036, 3974, 6638, 9183.
- `resetMusic`: 1031, 3974.
- `music(false)`: page hide 8925, co-op 3899/3906/3956/4216. The frame loop covers everything else.

## 9. Drawing

- This area draws nothing on the canvas. Its visible outputs:
  - the gold `announce` banner title, drawn by `drawArenaHUD` (7267-7270): centred, up to 440 px wide, text scale up to 2, alpha `clamp(time/.25,0,1)` so it fades in its last 0.25 s, below the boss bar when there is one;
  - the DOM caption `#caption` (hidden in the live layout);
  - `#a11yStatus` (screen-reader only);
  - the sound button state and slider readouts.
- `fx=false` (effects off) changes nothing in audio. Reduced motion does not affect sound.

## 10. Tuning

- This area reads **no `dv()` keys**. Its numbers are literals (section 4.5).
- Dev keys elsewhere that change when lines fire:

| Key | Default | Dev schema (6296-6559) | Effect here |
|---|---|---|---|
| `sim.speed` | 1 | tab `quick`, group `helpers` "Test controls", label "Game speed", .1-3 step .1 `×` (6336) | Scales game time (host 7 s gap, `hostQuiet`, `captionT`, `bonusT`, idle timers) but not AudioContext-timed voice rules |
| `vehicle.chance` | .10 | "Boarding chance", 0-1 step .05, `Next roll` (6362) | How often `boardReady` fires |
| `vehicle.band` | 2 | "Boarding health threshold", 1-20 HP, `Next hit` (6363) | When the boarding roll happens |
| `vehicle.time` | 60 | "Vehicle life", 1-600 s, `Next board` (6364) | When `vehicleLost` fires on timeout |
| `vehicle.armor` | 1 | "Vehicle armor hits", 1-20 hits, `Next board` (6365) | How many hits before the ride is destroyed (`vehicleLost`) |
| `vehicle.freezeTimer` | false | "Vehicle timer does not decrease" (6367) | When on, `vehicleLost` never fires on timeout (2855, 4577) |
| `room.vault.bonus` | 18 | per-room Dev field | `tenSeconds` only fires if the timer starts above 10 |
| `room.goldroom.bonus`, `room.coinreturn.bonus` | 12 | per-room Dev field | same |

## 11. Interactions

- **Reads:**
  - `state` (mode, phase, t, bonusT, exitIdle, win, prizes), `circuit.current`, `p` (x, y, deadT), `hostileCount()`;
  - `exitIdleAllowed()`, `exitIdlePrompt()`, `CLEAR_IDLE_SECONDS`;
  - `HOST_LINES` (defined at 959, used at run time by `say`);
  - `muted`, `volume`, `musicVolume`, `announcerVolume`, `document.hidden`, `rnd`, `$`.
- **Writes:** `state.caption`, `captionT`, `quip`, `quipT`, `lastHost`, `hostQuiet`, `banner` (via announce), `#a11yStatus`, `#caption` (via `updateHUD`), `#soundText`, `#soundBtn[aria-pressed]`, localStorage (via `save()`).
- **Called by:** every area in section 8, plus `setOverlay` (1032) and the frame loop (8958).
- **Runtime wrappers that change behaviour:**
  1. `announce` is replaced at 7130-7133: duration capped at 2.2, `sub` forced to `''`. Every call site gets the wrapper (the name is looked up at call time).
  2. `audio.say`, `audio.play` and `audio.stopVoice` are replaced **on the instance** at 4616-4619 (co-op broadcast; see 3.17). Internal `this.stopVoice()` calls hit the patched version; internal `this.cancelActiveVoice`/`this.pumpVoice` calls do not.
  3. The co-op `update` wrapper (4547-4549): guests never run update, so none of the voice triggers run on guests.
  4. `endRun` wrappers (4605, 6998, 9353) and `setOverlay` wrappers (8815, 9349) call the base versions first, so the audio side effects (win/death voice, music on or off) are unchanged.
  - Nothing wraps `hostLine`, `pickHost` or the `Sound` class methods themselves.
- **Tests touching it:** `legacy/tests/game.spec.mjs:44-63` (every clip decodes, and the music loads with a duration over 60 s).

## 12. Bugs, oddities and rebuild improvements

### Proven bugs and oddities

1. **Host captions are invisible to sighted players.** `state.caption` is only rendered into `#caption` (3523), which sits inside `.broadcast-bar`, hidden by `responsive-layout.css:6` (`display:none!important`). Nothing draws `state.caption` or `state.quip` on the canvas. Spoken lines and the idle prompts reach only screen readers (`#a11yStatus`). The muted fallback text reaches nobody, because `hostLine`'s fallback does not write `#a11yStatus` (2776). The frame-loop error text written to `#caption` (8958) is likewise invisible.
2. **`state.quip`/`quipT` are dead**: written at 223, 1031, 2776 and 2850, never read.
3. **Dead cues:** `shield` ("You'll need it!") and `boosted` ("I love it!") are never requested.
4. **`enemyShot` has no recipe** (139), so Tilt enemy and boss shots are silent (5269, 7565). The co-op host still broadcasts them.
5. **`voiceReady` is never read** (71, 91).
6. **Biased shuffle:** `sort(()=>Math.random()-.5)` (2767) is not a uniform shuffle. (`hostDeck` is reset per run by `resetRun`, 1031; an earlier draft of this spec wrongly said it was never reset.) `pickHost` consumes a key even when `hostLine` refuses it, so refused picks silently skip lines in the rotation.
7. **Repeatable cues have no backlog limit:** `nuke`, `death` and `powerup` never expire and skip the 3-job cap (172, 182). A burst of power-ups (for example the Sanctuary lounge's heart, invulnerability and shield, 2641, or rapid weapon drops) queues one "Yeah!/Woo!" each, and they play back to back, delaying real lines.
8. **Head-of-line blocking:** if the first queued job's clips are not decoded yet (slow network), `pumpVoice` returns (209). Every job behind it waits until it decodes or expires, even ones that are ready.
9. **Idle reminder with no AudioContext:** when audio is unavailable but not muted, `say('idleGo')` returns false forever. `updateExitIdle` retries every second and never shows the caption fallback (2670-2673). `hostLine` handles the same case with its `audio.ctx` check (2775).
10. **Announce captions are overwritten at once:** `announce` writes the room challenge to the caption and a11y text, then `say(voice,true)` usually starts at once and `pumpVoice` replaces both with the spoken text (224-226). Screen readers get "Good luck!" instead of the room's objective.
11. **The `announce` wrapper** (7131) caps every duration at 2.2 s and discards every subtitle. `captionT` is therefore always 5 and `hostQuiet` at most 3.2 s. About 25 of the 34 `announce` call sites pass a subtitle, all dead text.
12. **Wasted intro lines:** the WELCOME announce (1031) queues "Go! Go! Go!", which `beginPerkSelection` stops at once (1036). The PERK LOCKED banner and caption are overwritten in the same tick by `arcadeBeginEntrance` (1520-1522); only its voice survives. In Geometry practice the intro job is bound to room `money` and is dropped or cut when the room becomes `geometry`.
13. **Intro countdown beeps are unreachable:** `case 'intro'` (3114-3117) never runs. `update` returns early during the entrance (3091), and the entrance itself calls `startWave(0)` (1537).
14. **`win` is requested three times in a winning run** (1320, 3155, 1332). The second is normally refused as a duplicate because the first (4.85 s) is still playing 2.9 s later. The third plays at the cash-out door after a `stopVoice`. This works, but by accident rather than design.
15. **`phase2` has no caption text** (no `HOST_LINES.phase2`), so its line never updates the caption. The recording's words are not in the repo; transcribe them for the rebuild.
16. **Mixed clocks:** voice rules use AudioContext time, host-line gaps use game time. Under Dev `sim.speed` ≠ 1 they disagree, and effect throttles depend on the device's audio clock.
17. **Co-op:**
    - A host's local mute, pause, help, records, or announcer volume at 0 broadcasts `stopVoice` and cuts every guest's line (4619 plus 125, 3525, 3526, 3529, 4395).
    - Guests never hear the idle "Go!": `exitIdle` is left out of snapshots (4006), so `voiceAllowed` refuses it.
    - All players share one fire-sound throttle: one player's flamer (80 ms) can swallow another's shot sounds.
    - Host sound events are throttled by wall clock (65 ms per name).
18. **`crowd()` and `tone`/`hiss` have no title-mode guard.** Only `play()` and `say()` do. No current caller hits this during the demo, but it is fragile.
19. **The music element plays while muted** (master at 0). Only the gain protects silence. Harmless, but it uses CPU and battery.

### Improvement opportunities for the rebuild (keep every feature and the game-show feel)

1. **Deterministic broadcast schedule in `sim/broadcast/`** (as `CODEBASE-MAP-REWRITE.md` 2.3 requires).
   - Port the rules in 3.4-3.5 and the constants in 4.5, converted to 60 Hz steps: 0.10 s = 6, 1.25 s = 75, 3.8 s = 228, 10 s = 600, expiries 27 / 90 / 300 / 156 / 84 steps, join gap 0.14 s ≈ 8.4 steps (store joined lengths in steps, rounded up).
   - Store each line's length in steps as data (4.1 and 4.3 give the figures; a tool should measure the decoded buffers).
   - Emit `voice` events `{cue, clips, rate, caption}` and `voiceStop` events. The audio side only plays them.
   - Mute and volume never change the schedule. This removes the "muted text fallback" branch (2774-2777) and bug 9, and keeps co-op guests in step.
2. **A visible host caption line.** Show the spoken caption as a "HOST >" subtitle under the banner for `length+1 s` (the TV-show lower third). Keep the room objective as a separate, persistent line rather than overwriting it. This fixes bugs 1 and 10 and fits the show.
3. **Give `phase2` a caption** (transcribe the clip). Either use or delete `shield` and `boosted`: for example `shield` on the shield pickup and `boosted` on a tier 4-5 sponsor gift.
4. **Add an `enemyShot` recipe**, for example `tone(420,.06,'square',.05,→200)` on the fx bus with a 0.06 s throttle.
5. **Limit repeatables:** at most one pending job per repeatable cue (merge duplicates), and give `powerup` a 1.5 s expiry. Keep the death cheer carrying onto the game-over screen.
6. **Fair rotation:** Fisher-Yates from the presentation random stream, decks reset per run (as legacy already does), and pop only when the line is accepted (or accept that refused picks skip, but on purpose).
7. **No head-of-line blocking:** decode every clip before the first run can start (show "loading" on the start button), or skip jobs that aren't ready.
8. **One throttle per player** for fire sounds in co-op, and host-local UI actions (mute, menus) must not stop guests' voices.
9. **One intro path:** play "Go! Go! Go!" once when the contestant stage starts. Drop the dead intro countdown or make the entrance use it. Request `win` once each at jackpot and at cash-out, by design.
10. **Web Audio graph** (`audio/`): master → compressor (−15 dB, 5:1) → out; music, fx and voice buses with the same gains and ducking (×0.32 music, ×0.85 fx, 0.04 s attack, 0.16 s release). Recipes are pure data (4.6, 4.7). Guard every sound in the title demo (the demo sends no events to audio).
11. **Music:** keep the single looping `circuit-1.mp3` routed through the music bus, rewind per new run, keep the position on continue and pause, pause when the tab is hidden. A guest keeps within 2 s of the host.

## 13. Verifier additions

Independent check against `legacy/js/game.js`, `legacy/index.html` and the asset files (ffprobe). Line numbers are legacy lines.

### 13.1 Corrections made in place above

- `hostDeck` **is** reset: `resetRun` (1031) contains `hostDeck={}`, so decks last one run (or one title demo), not the page lifetime. Fixed in section 2, 3.8, 6 and 12 (bug 6, improvement 6).
- `audio.init()` is not always a gesture: the co-op guest start (3975) runs it from a network message. Fixed in 3.1.
- Decode order is registration order, not a guaranteed sequence (each decode waits for its own fetch). Fixed in 3.1.
- Announcer MP3 bit rates are 94-108 kbps, with `cheer-1.mp3` at about 73 kbps (not "95-107"). Fixed in 4.1.
- Subtitle count: about 25 of the 34 `announce` call sites pass a `sub` (not "about 20"). Fixed in 12, bug 11.
- 8.3 was missing `stopVoice` at the winning `endRun` (1332) and the guest's `stopVoice` event (4144).

### 13.2 Mechanics the draft did not state

- **`say()` order of effects** (3.4, now stated there): the variant counter and priority ≥4 pre-emption happen before the queue-cap refusal. `true` means queued, not played. `hostLine` sets `lastHost` on `true` even if the job later expires unplayed.
- **Vehicle intro is spent before it is spoken** (1071-1073): `state.introduced[type]=true` runs before `hostLine(voice,true)`, so a refused or expired intro line is never retried that run. A forced priority-2 line waits at most 2.6 s. So if it is queued behind a line longer than about 2.5 s (for example `deadAir`, 2.866 s played, plus the 0.10 s gap), it expires silently.
- **`hiss()` truncation** (138): the noise source is not looped, so `nuke` and `crowd()` noise ends early with a hard cut (see 3.16).
- **Fire-sound mapping and perk E** (1338, 1419): see 3.16. Only the first weapon slot's fire sound is heard per step with perk E.
- **Prize fallback bypasses host pacing** (1234): see 8.1.
- **Caption overwrites after a voice starts.** The pump writes the spoken text to `state.caption` and `#a11yStatus`, and some callers then overwrite `state.caption` in the same call:
  - death (1331): `Walk it off. Your contract is not done yet.` / `A brief pause for a new contestant.`, 4 s;
  - screen wipe (1139): `Bingo! Screen cleared.`, 3 s.

  `#a11yStatus` keeps the spoken text in both cases. In the other direction, `arcadeBeginEntrance` (1520-1522) overwrites the PERK LOCKED caption with `CONTESTANT STAGE / Four booths. Down the aisle, then through the right door to the Money Pit.` (`captionT=8`). It also overwrites `#a11yStatus` with `Contestant stage. Four numbered booths. The contestants will run down from their booths and through the door on the right to begin.`
- **End screen caption** (1332): `endRun` sets the end caption with `captionT=999`. A win then calls `say('win',true)`, whose pump replaces it with "Big money! Big prizes! I love it!" (`captionT` ≈ 5.85). `update()` returns early outside `play`/`title` (3089), so `captionT` never decays on the end screen and `#caption` keeps showing the spoken text. On a loss the death cheer is usually already playing, so `finishDeathVoice` keeps it and the "Signal lost" caption stays.
- **Initial caption**: `resetRun` sets `caption='The cameras are rolling. Make it worth watching.'` with `captionT=8` (1031). For a real run, the WELCOME announce immediately sets `captionT` to 5. In the title demo `update()` runs, so `captionT` decays there too.
- **Sponsor gift**: `chooseSponsorGift` first makes a voiceless `announce` (2838), which sets `hostQuiet` and the caption `Your bonus lasts for this run.`. The shared-presentation `update` wrapper auto-picks each seat's first gift when `giftChoiceLeft` (10 s, set by the `offerSponsorGifts` wrapper at 7135) runs out (7141-7147), and that auto-pick plays the same `powerup` cue, `power` and `crowd()`.
- **Hidden tab**: `visibilitychange` → `pauseGame()` when in `play` (8883), which stops voice (3526) and pauses music through `setOverlay`. `requestAnimationFrame` stops in a hidden tab, so `pumpVoice`/`music` are not called. A line already playing on the end screen keeps playing in the background.
- **Frame-loop error** (8958): the catch sets `mode='pause'` and the pause overlay but does not call `stopVoice`. The playing line is cut with a fade on the next `pumpVoice` (mode mismatch in `voiceAllowed`), and music pauses through `setOverlay`.

### 13.3 Co-op details

- **Guest captions come from the host.** The guest replaces its whole `state` with the host's world on each snapshot (`state={...msg.world}`, 4113; only `exitIdle` is left out, 4006). A caption the guest's own `pumpVoice` writes is overwritten by the host's `caption`/`captionT` on the next snapshot. The guest's `#a11yStatus` still gets its own spoken text.
- **Event buffer**: `coopEvent` keeps at most 128 pending events and drops the oldest (3674). A long burst of `sound`/`voice` events can lose some.
- **Doubled Ringfall rocket on guests (proven oddity).** `hSound('rocket')` on the host sends an `hSound` event (5968) and then calls the patched `audio.play('rocket')`, which also sends a `sound` event (4618). A guest in Ringfall receives both. `hSound('rocket',false)` calls `audio.play('rocket')` and the `sound` event calls it again. `rocket` has no throttle, so the guest hears two stacked rocket sounds.
- The host's `sound` event is queued even when the host itself skips the effect (muted, throttled, title). Each guest then applies its own mute and throttles.

### 13.4 Spot checks performed (all matched the code unless noted above)

- Tables and counts: `VOICES` 19 host keys + 12 clips = 31; `ANNOUNCER_CUES` 18 cues; `VOICE_PRIORITY` 7 entries; `HOST_LINES` 19 keys at 959 plus 3 at 960; all four `HOST_POOLS`.
- Bus gains and mixing: compressor −15 dB / 5:1; master `.58`, fx `.55`, voice `1.1`; duck ×.32 / ×.85 with time constants .04 and .16; slider time constant .025.
- Voice processing and scheduling:
  - normalisation `min(5,.86/peak,.10/rms)` with a 3 ms edge fade; 0.14 s join gap;
  - priority-1 rules 1.25 / 3.8 / 10 s; expiries .45 / 1.5 / 5 / 2.6 / 1.4; queue cap 3;
  - host rate .94; `tenSeconds` window [9.4, 10.001]; 0.10 s gap between lines; 8 ms cancel fade with a 12 ms next-line gap.
- Effects: every one of the 18 `play()` recipes plus `crowd()`, `inkSound` and all `hSound` cases, argument by argument; throttles .047 / .08 / .07 / .055.
- Host lines and idle reminder: 7 s host gap; 4.4 s fallback; announce wrapper `min(2.2,d)` and `sub=''`; idle 8 / 12 / 1 s and 0.5 px.
- Durations: all 31 clip durations and the step counts in 4.1 and 4.3 re-measured with ffprobe; joined cue lengths (1.783, 1.977, 3.375, 4.847); music 348.0 s, 44.1 kHz mono, 81 kbps.
- Defaults and Dev keys: settings defaults .65 / .55 / .85; Dev keys at 6336 and 6362-6367; per-room bonus timers (1107, 2638, 6445).
- Call sites: every `audio.play`/`say`/`crowd`/`stopVoice` call site listed in 8.1-8.3 was re-derived by a scan of the file.
- Legacy test `legacy/tests/game.spec.mjs:44-63`.
