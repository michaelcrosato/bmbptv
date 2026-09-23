# Tests

| Folder | What | Runs in |
| --- | --- | --- |
| `unit/` | `node:test` checks on files: structure, imports, room boundaries, tuning, assets, sounds, co-op limits | `npm run test:quick` (~3 s) |
| `smoke/` | Playwright drives the built game in Chromium: boot, menus, bug pins (`fixes-*.spec.js`), the UI contract | `npm test` |
| `replay/` + `golden/` | The oracle: seeded replays with a manual clock, hashed every 60 steps, compared exactly with `golden/*.json` | `@gate` ones in `npm test`, all in `npm run test:full` |
| `recordings/` | F10 flight recordings imported as tests (`npm run replay:import`) | `replay/recordings.spec.js` |

## Adding tests

- **A bug fix:** a smoke test in the matching `smoke/fixes-*.spec.js`, named in words the owner would use
  ("the Reclaimer Cache has a heart"), that fails before the fix.
- **A new room or mode:** a scenario in `replay/scenarios.js` (`setup` runs once in the page, `during(k)` before each
  step; both may use only their parameters), then `npm run bless -- -m "new room" --grep <name>`.
- **Co-op:** `replay/coop.js` opens 2–4 pages on a loopback relay; goldens are `golden/coop-*.json`.
- Tag a replay `gate` only if `npm test` stays under ~60 s.

## The page side

`src/testing/hook.js` (`window.__bmbp`, loaded only under automation) reads and calls game code by name
(`B.get('world.p.lives')`, `B.call('devStart', 'vault')`, `B.startRoom(id, opts)`), steps the simulation and returns
the snapshot the oracle hashes. Per-player fields are observed once (`state`, `coop.personalView`).

## When a golden differs

A refactor must leave every golden byte-identical. The failure names the first step and the state part that
diverged (`state`, `p`, `enemies`, `canvas`...). Find the cause; never bless to make a refactor pass. Bless only in
a `behavior` commit, with the reason (`docs/BLESS-LOG.md` records it).

## Rules

- Deterministic only: no retries, no waits on wall-clock time. A flaky test is fixed or removed the same day.
- Wait for the page with `waitInPage` (`replay/harness.js`), never `page.waitForFunction`: the replay clock freezes
  its polling, so one missed check hung a co-op replay for 10 minutes.
- Tests serve their own build on `BMBP_TEST_PORT` (default 47317); parallel agents each pick another port.
