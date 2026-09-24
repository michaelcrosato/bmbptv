# BMBPTV rebuild cheat sheet

Only what `CODEBASE-MAP-REWRITE.md` and the repo don't say. The rebuild now exists (2026-09-24); the sections below
marked *(done)* are kept as history. The legacy game is in git history (`legacy/` until the rebuild merged), and
`.agent/reference/*.md` describe every part of it. Sources (`git show`):
- the plan: `e522941:BMBPTV_REFACTOR_PLAN-CCO55-UNIX-2.md`;
- experiments E1-E8: `88b1dfb:refactor-feedback.md`.

## Owner
- Never give time, effort or cost estimates. No ECS.
- Port the code-drawn art as it is; don't redraw it.
- `michaelcrosato/bmbptv` (the live repo) is off-limits: copy nothing from it and compare nothing against it.
- Exact parity is not a goal (owner, 2026-09-23). The game is early: fix bugs and improve anything worth improving, on your own judgment, keeping every feature and the game-show spirit. Milestone playtests check that it's fun and nothing is missing.

## Legacy behaviour to know (keep it or improve it on purpose)
- **Practice is a Dev Mode test** for every themed room except Wars of Geometry: Dev values apply, damage numbers show, records are off. Ringfall, Gauntlet, Tilt and Robotron save a preset (5 lives, blaster) over the player's Dev values; the experimental rooms reuse the last saved ones.
- **The title demo is silent** (`audio.play` returns in title mode); don't route its events to audio.
- **Wrappers can skip each other:** the outermost of 58 layers runs first. During the Gauntlet class choice the step freezes for everyone, and its 10 s countdown pauses in a hidden tab. Full list: Appendix B of `60e644f:BMBPTV_REFACTOR_PLAN-CCO55-UNIX.md`.
- **Effects off (`fx`) does far more than stop shake and flash:**
  - particles drop 2-6× in Wars of Geometry, Gauntlet, Tilt, Robotron and Ringfall (the shared `spark()`/`inkBurst()` ignore it);
  - in Wars of Geometry: a 420-particle cap, a frozen grid, and the wide bloom drops from .72 to .42;
  - the Tilt, Robotron and Ringfall glows switch off;
  - decorative motion stops (star spin, train scroll, runes, torches, trails).
- **Portrait ALL view** turns the arena 90° over 1 s, and controls follow the screen (a still mouse is re-projected every frame). Input frames are world directions, so convert with the camera in `app/`; the map's `input/` can't import it.
- **Read reference data from the running game** (splice at `/*TEST_HOOK*/`, as `tests/fixes.spec.mjs` does), not the source. Ringfall and its secret room are added at 5784-5, Tilt and Gauntlet text is overwritten at 7701-3, `HOST_LINES`/`VOICES` grow through `Object.assign`, and `menuSetup` rebuilds every dialog.
- **Normal play uses the defaults written at the `dv()` call sites.** They match the Dev schema except for `inspect.damageNumbers`.
- **Port the UI from the running page.** `responsive-layout.css:6` hides the old chrome (`.hud` included); the live HUD is `.compact-hud`. `body.menu-ui`, `.host-show` and `.arcade-ui` are always on, and `arcade-ui`'s `!important` beats every room's timer rule.

## Known bugs (fix them) *(done: each is fixed in the rebuild, with a test)*
Causes are in `docs/audit/findings-c21046d.json`, under `verified_claims`.
- **B1:** Paint the Town's secret room, The Backlot, can't be earned: the 5th mural is off the 420-cell grid.
- **B3:** in the experimental rooms, when a player's shot kills the boss, the other player bullets survive.
- **B6:** gamepad Select opens the map for one frame, then closes it.
- **B8:** `menuSync` runs twice, which freezes the contestant-pass spotlight for new players.
- **Tilt:** `enemyShot` has no sound case, so it plays nothing.
- **Co-op** (the explicit-player design fixes all three): a host's mute or announcer at 0 cuts guests' voices; a guest's vehicle stays hit-tinted on the host; after a continue, P2 starts on top of the host.

## Running legacy exactly (measured) *(history: the rebuild compares behaviour, not hashes)*
Muted runs matched over 2,537 frames with all of these pinned (E2-E4: the crypto seed and the clock re-base are each required).
- **Clock:** Playwright's fake clock installed first, and paused.
- **Page time:** re-base `performance.now` to 0 before the game's first line; its fake origin varies by 1-39 ms, which shifts an input by one step:
  `const f=performance.now.bind(performance),b=f();performance.now=()=>f()-b;`
- **Frames:** drive rAF yourself at n×1000/60; Playwright 1.63's fake rAF fires on 16 ms boundaries (24 steps per 25 frames).
- **Random values:** seed `Math.random`, `crypto.randomUUID` and `getRandomValues` (the record id).
- **Audio rate:** pin 48 kHz even when muted: the first `audio.init` draws one random number per sample for the noise buffer.
- **Settings:** pin `fx`, and mute.

Sound on split runs at frames 77 and 377: the Web Audio and `<audio>` clocks ignore the fake clock (+0.61 s, +0.52 s). A fake Web Audio fixed it (all 2,398 calls matched): time from the fake clock at 48 kHz, `onended` on fake timers, fetches and decodes settled in order before the next step, music `play()` and `currentTime` faked.

The rewrite can't hash-match legacy (different random streams and math). To sanity-check balance, compare banded stats over 20 seeds (kills, clear time, damage taken, score).

## Tooling traps
- The Stop hook (`scripts/checkpoint.mjs`, 300 s timeout) runs `tools/gate.mjs`, then the browser tests when ui,
  input, audio, net, render, app, tests or config changed (compared with GitHub's main), then commits exactly what it
  checked and pushes `main`. It then deletes branches already in `main` and sends any other branch, open pull request
  or half-finished git step back to Claude. The checks stop after about 3.5 minutes.
- Keep the gate fast: long simulation tests need an explicit timeout and a modest step count.
- Many agents in one tree: Vitest and Playwright run 3 workers each, and every agent's extra server needs its own
  271xx port with `--strictPort`. Never `pkill -f "vite --mode e2e"`: it kills other agents' servers too.
- Oracle rules that held: both builds in one run on one machine; Canvas 2D and Web Audio call traces, not pixel
  goldens; never change the instrument in the commit it measures.
