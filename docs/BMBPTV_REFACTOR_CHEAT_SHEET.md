# BMBPTV rebuild cheat sheet

Goes with `CODEBASE-MAP-REWRITE.md`: only what the map and repo don't say plainly, each item checked in the code. Sources: `git show e522941:BMBPTV_REFACTOR_PLAN-CCO55-UNIX-2.md`; experiments E1-E8 in `git show 88b1dfb:refactor-feedback.md`.

## Owner
- Non-technical; talks in player words. Never give time, effort or cost estimates. No engine, UI framework, ECS or event bus.
- Port the code-drawn art and the MP3s as they are: no redrawing, no re-encoding.
- `michaelcrosato/bmbptv` (the live repo) is off-limits: copy nothing, compare nothing, deploy nothing. Parity means this repo's `js/game.js`.
- Owner requests go first.
- A bug keep-or-fix call that changes difficulty, looks or sound needs the owner's yes, on one batched yes/no sheet with a recommended default for each. Milestone playtests: "same or different?" between two links.

## Reading the legacy game for parity
- Read data from live objects after boot, not by parsing source. Splice a test API at `/*TEST_HOOK*/` (game.js:9366) through Playwright `page.route`, as `tests/fixes.spec.mjs` does. Why:
  - Ringfall (`ROOMS.halo`) and its secret room (`SECRETS.reclaimer`) are added at 5784-5;
  - Tilt and Gauntlet text is overwritten at 7701-3;
  - `HOST_LINES`, `VOICES` and `BOUNDS` are patched later;
  - `menuSetup` rebuilds every dialog in `index.html`.
- Normal play uses the defaults written at the `dv()` call sites. They match the Dev schema except for `inspect.damageNumbers`.
- Port the UI from the running page, not from `index.html` or `css/`:
  - `responsive-layout.css:6` hides `.station-bar`, `.masthead`, `.toolbar`, `.control-strip`, `.footer`, `.broadcast-bar` and `.hud`, so `#caption` never shows;
  - the live HUD is `.compact-hud`;
  - `body.menu-ui`, `.host-show` and `.arcade-ui` are always on, and `arcade-ui`'s `!important` beats every room-specific timer rule;
- The effects setting (`fx`) defaults to the opposite of prefers-reduced-motion, and covers far more than shake and flash. With it off:
  - particles drop 3-5× in every room (Wars of Geometry bursts go from 170/78/60 to 34/14);
  - the Wars of Geometry particle cap is 420, and its grid freezes;
  - glow drops from .72 to .42;
  - decorative motion stops: star spin, train scroll, runes, torches, trails.
- The full portrait view (opt-in "ALL") turns the arena 90°, and controls follow the screen:
  - keys, sticks and pad are rotated;
  - a still mouse is re-projected every frame;
  - the turn takes 1 s, or 0 s under reduced motion.

  Input frames must therefore be in world directions, and that conversion needs the camera. The map's `input/` can't import it, so do it in `app/`.
- `tLocal.core` and `hLocal.living` are cached per frame, not per step (audit B5), so per-step code will differ slightly. That is fine.

## Running legacy exactly (measured)
Muted runs matched over 2,537 frames, from play to game over, only with every one of these:
- **Clock:** Playwright's fake clock installed first, and paused.
- **Page time:** `performance.now` re-based to 0 before the game's first line. Its fake origin varies (1-4 ms, or 24-39 ms with `setFixedTime`), which shifts an input by one step. Use:
  `const f=performance.now.bind(performance),b=f();performance.now=()=>f()-b;`
- **Frames:** drive `requestAnimationFrame` yourself at n×1000/60. The fake clock in Playwright 1.63 ticks every 16 ms (62.5 Hz), so a 1/60 s loop skips a step once every 25 frames.
- **Random values:** seed `Math.random` in an init script. Also seed `crypto.randomUUID` and `getRandomValues`, because `state.recordId` comes from them.
- **Audio rate:** pin 48 kHz, even muted. The first `audio.init` draws one random number per sample to fill the noise buffer.
- **Page:** pin `fx` and mute; fresh page and storage; fixed viewport, DPR and locale.

With sound on, runs split at frame 77 (a phase timer) and frame 377 (captions). The Web Audio and `<audio>` clocks ignore the fake clock: they ran ahead 0.61 s and 0.52 s. The fix is a fake Web Audio:
- time from the fake clock, at 48 kHz;
- `onended` on fake timers;
- fetches and decodes settled in request order before the next step;
- the music's `play()` and `currentTime` faked too.

With it, sound-on runs matched as well, including all 2,398 audio calls.

## Known bugs (keep-or-fix decisions)
`docs/audit/findings-c21046d.json`, `verified_claims`: B1, B3, B6 and B8 are open; B4 and B7 are fixed.
- **B1:** Paint the Town's secret room, The Backlot, can't be earned. The 5th mural at (480,488) needs `paint[434]`, but the grid has 420 cells.
- **B3:** in the experimental rooms, player bullets survive the boss's death, because `xBullets` reassigns the list after `clearWave`.
- **B6:** gamepad Select opens the map for one frame, then closes it.
- **B8:** `menuSync` runs twice, which freezes the contestant-pass spotlight for new players.
- **Tilt:** its `enemyShot` sound has no case in `audio.play`, so it never plays.

## Process
- Parallel worktrees need separate test ports. Set `BMBP_TEST_PORT`, keep `reuseExistingServer:false`, and set Vite's `strictPort`, so a busy port fails the run rather than testing another worktree's server.
- **Oracle rules that held:** exact comparison with no tolerances; both builds in one run on one machine; Canvas 2D and Web Audio call traces instead of pixel goldens; never change the instrument in the commit it measures.
- **Blind spots for owner playtests:** real frame pacing, device audio, NAT, touch, iOS, low-end phones, and how the game feels.
