# BMBPTV rebuild cheat sheet

Companion to `CODEBASE-MAP-REWRITE.md`. Only what the map and repo won't tell you. Source: refactor plan v2 and experiments E1-E8 (`git show 88b1dfb:refactor-feedback.md`).

## Owner
- Non-technical. Speaks in player words; answers "same or different?" playtests and yes/no sheets with a recommended default. Changes to difficulty, looks or sound need a yes first. Owner requests come first.
- Keep gameplay and procedural art. No engine, UI framework, ECS or event bus. No time estimates.
- Repo stays separate from live `michaelcrosato/bmbptv`; nothing deploys from here. Live = Vercel, which also serves `privacy.html` and `/cloud-client.js`.
- Keep commit kinds distinct: harness, refactor, fix, change.

## Running legacy `js/game.js` as the parity oracle (measured)
- Splice a test API at `/*TEST_HOOK*/` via `page.route`; look functions up at call time (58 run-time overrides).
- Muted runs are exact (2,537 frames) only with all of:
  - Playwright fake clock installed first, paused; harness drives rAF, one step per frame;
  - `performance.now` re-based to 0 before line 1 (origin drifts 1-39 ms → one-step input shift): `const f=performance.now.bind(performance),b=f();performance.now=()=>f()-b;`
  - seeded `Math.random`, `crypto.randomUUID`/`getRandomValues` (record id is state);
  - pinned effects setting (follows reduced-motion; changes draw counts), viewport, DPR, locale, fresh storage.
- Sound on splits (frame 77 phase timer, 377 captions): Web Audio and `<audio>` clocks ignore the fake clock. Fix: fake Web Audio (time from fake clock, 48 kHz, `onended` on fake timers, fetch+decode settled before next step in order, music `play`/`currentTime` faked) → 2,398 audio calls identical.
- One shared random stream, 161 sites: noise buffer draws per sample, every hiss draws, `render`/`spark` draw. Drawing and audio shift gameplay.
- Wall-clock gameplay: perk auto-pick, co-op 50 ms send, touch-hold, Gauntlet pad timing, `document.hidden` in exit-idle, render-clock caches.
- Rewrite vs legacy can't match hashes. Use constant-RNG lockstep (every draw 0.1/0.5/0.9) for ported logic, and banded stats over 20 seeds (kills, clear time, damage taken, score). Label them weaker.
- Dev-panel entry isn't normal play (`dv()` returns panel values).
- Offline co-op: `coopRelayLink` sends via `coop.ws`; swap in a fake relay with seeded loss/reorder/dup/stall/reconnect.

## Oracle lessons
- Exact, no tolerances. Compare two builds in one run on one machine; no cross-machine pixel goldens; no LLM visual judging.
- Trace Canvas 2D and Web Audio calls (args, styles, transforms): exact and machine-independent.
- UI: DOM + computed styles at 390x844, 820x1180, 1280x800.
- Record legacy's (mode x key) handler matrix; the new router must reproduce it.
- Snapshot everything minus a reviewed exclude list; a field in neither list fails.
- Never change the instrument (adapter, goldens, existing tests) in the commit it measures.
- Trust an oracle only after coverage + mutation (≥90% of non-equivalent mutants; "equivalent" needs a fresh review).
- Green can't see: unreached code, unobserved fields, frame pacing, device audio, NAT, touch, iOS, low-end phones, feel. Owner playtests cover those.
- Recorder: store simulation input (world directions), not raw events, since the camera rotates keys and touch; replay one recording at two viewports. Store settings the sim reads (effects, aim assist, sound).
- Cadence test: 30/60/144 Hz and rendering off, with changing input.

## Legacy traps (decide keep or fix)
- Bugs: Paint secret unearnable; stray bullets in theme rooms; gamepad Select map shortcut; double `menuSync`; co-op continue skips theme rescue for guests; guest vehicle hit-flash never decays on host; host HUD drawn with guest data; `stopVoice` broadcast to guests; missing `enemyShot` sound. More: `docs/audit/findings-c21046d.json`, `git show 60e644f:BMBPTV_REFACTOR_PLAN-CCO55-UNIX.md` (Appendix A).
- `dv()` call-site defaults disagree with dev-schema defaults (292 keys): choose each true default by decision.
- Current room comes from 3 sources: `room`, `circuit.current`, plus `state.experiment.id` for Paint.
- Guests predict movement, rolls and firing: same protocol ≠ same rules.

## Tooling facts
- Node ≥22.18 runs `.ts` directly (verified 22.22.1).
- Vite 8 dev and `vite preview` answer range requests with 206; `preview` needs `appType:'mpa'` for `/`.
- Module cycles only crash on load-time reads of uninitialized bindings.
- Gate refuses: fewer tests, `.only/.skip/.fixme`, retries, sim mocks in oracles, protected paths edited outside named scripts. Deny destructive git (`reset --hard`, `clean`, `checkout --`, `restore`, `stash drop/clear`, `tag -d`, force push, `gc --prune`) and deploys.
- At most 3 parallel lanes plus 1 integrator owning shared core and codemods; each worktree gets its own 271xx port.
- A cross-vendor reviewer (diffs to OpenAI) needs owner approval.
