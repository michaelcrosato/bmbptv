# AGENTS.md: the rulebook

Every agent (Claude, GPT or any other) reads this first; it is all you need to start a task. The code is written
and maintained entirely by agents. The owner is not a programmer: they ask for features, playtest, approve changes
and defer to your judgment, so make routine technical decisions yourself. Lasting choices are decision records in
`.agent/state/decisions/`; "the design" (as in "design 2.8") is the rebuild's plan, in git history:
`git show 5734d94:docs/CODEBASE-MAP-REWRITE.md`.

**Last plan (finished 2026-11-18):** `.agent/plans/2026-11-52in1.md`: the game joined 52in1 (no online services,
original music, ready for translation, full controller and DualSense support, co-op on one screen and through 52in1).
Its Log says what changed and why; a new plan goes beside it in `.agent/plans/`.

## Talking to the owner
- Plain language, leading with what changed for the player. Skip jargon, or say what a term means.
- Deliver what was asked, at the intended scope. A better approach or a related problem: mention it in a sentence
  rather than doing it unasked.
- Ask only when different readings of a request would lead to materially different games.

## The game
A twin-stick arcade shooter dressed as a TV game show: a 9-level route ending with The House (the final boss), secret
rooms, ten themed rooms (in practice, or on a solo show's themed route through the Money Pit's south door), co-op for
up to four (on one screen with PLAY TOGETHER, or online through 52in1), and contestants who bank Prize Money between
shows. All art is drawn in code and the music is composed in
code; there are no voices (the host's lines are captions). The game runs fully offline and keeps everything on the
device: no accounts, online scores or database (decision 0016). It goes online only through 52in1's sessions: the race
(parallel), a shared show (shared-world co-op, decision 0019) and six short moments (decision 0020).

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | Play at http://127.0.0.1:27182 |
| `npm run gate` | What every commit must pass: types, lint, boundaries, names, unit tests, budgets, assets, README facts, lines, the one-file page |
| `npm run e2e` | Browser tests (Playwright, Chromium) against the test build |
| `npm test` | Gate, then browser tests |
| `npm run build` | The whole game as one self-contained page, `bmbptv.html` (see *Sharing the game*) |
| `npm run where <words>` | Finds a player's word, a line, a name, an event, a tuning key, a screen or a saved key |
| `npm run budget [folder]` | A folder's load set in tokens, and its largest files |
| `npm run replay <file>` | Replays a saved session (Dev Mode's "save session") in Node; names the first step that differs |
| `npm run net-lab [-- --ping 150 --jitter 50 --loss 5 ...]` | Plays a co-op show over a simulated network and reports how it looks and feels for the host and the guests |
| `npm run new:room <id>` | Creates a registered, playable empty room folder from the template |
| `npm run hub:check` / `hub:catalogue` / `hub:fill` | 52in1's checks: every session mode in its harness, the catalogue checker, the window-fill grade |
| `npm run package -- --version v2 --model … --effort … --harness …` | The 52in1 package in `dist/52in1/` (page with build tags, three covers); never committed |
| `npm run checkpoint` / `undo` / `history` | Save a green state to `main` and GitHub / step back one checkpoint / list recent ones |
| `npm run rollback -- <commit>` | Puts the game back as it was at that commit, as one new checkpoint |
| `npm run test:saving` | Scenario tests for the saving tools in throwaway repos (a few minutes); run after changing `scripts/` |

Tools print a line per stage and at most five lines per failure; full logs go to `.agent/logs/`.

**Ports.** Other people's servers run on this machine: 27182 play and previews, 27183 browser tests, 27184 the hub
harness, another 271xx for anything extra (`BMBP_TEST_PORT`, `HUB_CHECK_PORT` move the test servers, for parallel
agents). Never 3000, 5173, 8000, 8080 or 8765.

## How to read the repo
1. This file. 2. The contract file of the folder you change (`<folder>-api.ts`) and the contracts it imports; its
   README. 3. For behaviour carried over from the previous one-file game, its reference spec:
   `.agent/reference/<area>.md` (exact numbers, text, and a line index into that game, which lives in git history).
4. Folders import each other only through contracts, as `tools/boundaries.mjs` allows. File names and exported names
   are unique across `src/` (`names`); contracts may republish.
5. Nothing is replaced or patched at run time: no wrappers, event bus or hidden globals (`no-import-assign`, review).
6. The simulation is exact: core, content, tuning, sim and room files (not views) use only arithmetic, `Math.sqrt`,
   the exact `Math` functions (abs, floor, ceil, round, trunc, sign, min, max, fround, imul, clz32) and
   `core/exact-math.ts`. Never `Math.random`, `Math.sin`..., `**`, clocks, the page, sound, storage or making text
   (lint). Randomness comes from named seeded streams: `rand(s, 'my-stream')`. A change to what the simulation
   computes bumps the gameplay version, and old sessions still load (decisions 0011, 0013).
7. Data is checked where it enters (network, saves, imports); every list has a cap (`sim/world/limits.ts`).
8. A fix lands with a test. Tests are never weakened, skipped or deleted to get green.
9. Tool output is short. 10. A lesson learned becomes a check or a decision record.

Size limits (lint, decision 0015): files ≤ 800 lines (data files `*.data.ts` ≤ 3000, tests ≤ 1200), functions ≤ 120
lines, lines ≤ 120 characters. Write classes or small named functions rather than one long factory closure.

## Where to change what
| The request is about | Go to |
|---|---|
| A themed room, or The House | `src/rooms/<room>/` |
| An ordinary route room, The Vault, or their secret rooms | `src/content/rooms/` (data only) |
| A weapon, perk, vehicle, pickup or prize | `src/sim/weapons/`, `perks/`, `vehicles/`, `pickups/` |
| "Faster", "more", "longer" | The tuning key: `npm run where "<words>"` |
| What the host says, and when (captions) | `src/sim/broadcast/` |
| Any word a player reads | its `*.lines.data.ts` table (registered in `src/lines.ts`); `src/lang/` shows it (`.agent/plans/lines-guide.md`) |
| Lives, revives, doors, scaling in co-op | `src/sim/team/`; online co-op is `src/net/` |
| A menu, screen or setting; the HUD | `src/ui/` |
| Contestants: upgrade tables, prices, Challenge Cards | `src/sim/contestant/` (data); the shop, Prize Money and Prize Box: `src/ui/screens/contestants/`; banking a show: `src/app/contestants/` |
| Controls, controllers, button names | `src/input/` (bindings are data); rumble and the DualSense: `src/app/links/pad-link.ts` |
| Music and sound effects | `src/audio/` (songs are text patterns in `music/song-*.data.ts`) |
| 52in1: sessions, settings, tags | `src/aihub/`, `src/app/links/session-link.ts` (`shared-round.ts`, `moment-round.ts`), the head of `index.html`, `tools/hub/` |
| A 52in1 moment | `src/sim/moments/` (the table, the set-up and the judging), its `hub:moment` tag in `index.html` |
| Same-screen co-op (PLAY TOGETHER) | `src/app/together/`, `src/ui/screens/together/`; seat colours in `src/core/seat-colors.ts` |
| Saves and records (all on the device) | `src/persistence/`, `src/records/` |
| Dev Mode or the room editor | `src/dev/`, `src/editor/` |

## Conventions
- Match the surrounding style: short comments that say why; small functions; data in `*.data.ts` files.
- Every player-facing word is a line (AI Hub Languages v1): code says `t('id', {values})`, the simulation carries line
  ids and values, never sentences. Controls in lines are `{key:action}` tags.
- Graphics are code-drawn pixel art (`makeSprite` rows and palettes, `pxText`). No image or audio files.
- Delete files that become unused. Keep the game fully offline: no CDNs, frameworks or new runtime dependencies.
- The previous one-file game lives in git history (`.agent/reference/README.md` says how to read it).
- `src/ui/screens/privacy/privacy.lines.data.ts` is the owner-approved privacy notice and terms: change its wording only
  when asked, and keep it true when what the game stores or shares changes.

## 52in1
The game is one of 52in1's games (github.com/michaelcrosato/52in1). Its three specs are vendored in `tools/hub/`:
`session-protocol.md` (AI Hub Session Protocol v1: `window.AIHub`, the modes, the round), `catalogue.md` (AI Hub
Catalogue v1: the head tags, the package, the whole window, `AIHubSettings` and the DualSense) and `languages.md`
(AI Hub Languages v1: the `game-lines` block). `tools/hub/session.js` is pasted unmodified as the page's first script;
never edit it. Refresh the folder from 52in1 when its specs change. The hub owns the PS button and the Create + Options
pair, the master volume and the player's vibration scale. Before a package: `npm run hub:check`, `hub:catalogue`
(no ✗) and `hub:fill` (no bars) pass.

## Sharing the game: one file
The game is shared and tested as one self-contained page, `bmbptv.html` at the top of the repo: code, styles, font
and lines inside it, so it plays opened straight from disk, offline, with no server. `npm run build`
(`tools/one-file.mjs`) makes it; the checkpoint remakes it before every save and the gate fails when it is not what
the code makes, so every commit carries a current file. Never edit it by hand. Nothing is hosted; GitHub holds the
latest file; 52in1 gets the package.

## Saving work: one branch, always on GitHub
The owner wants a simple, clean repo: `main` is the only branch, here and on GitHub, and nothing is ever left open.
- `npm run checkpoint -- "<plain one-line summary>"` (or the Claude Code Stop hook, which runs it) runs the gate, plus
  the browser tests when ui, input, audio, net, render or app changed; green, it commits everything to `main` and
  pushes. Red: fix the cause. Never push by hand, `git reset --hard`, rewrite pushed commits or force-push.
- A branch or worktree made for a task lands on `main` as one commit: commit its work on the branch, then
  `git merge --squash <branch>`, and delete the branch once its work is in. No merge commits; never a pull request for
  our own work.
- Outside pull requests and branches are yours to settle at once: read the change skeptically; take a good one with
  `git fetch origin pull/<n>/head && git merge --squash FETCH_HEAD`, naming its author and number in the summary,
  and close it once the checkpoint has sent that commit to GitHub
  (`gh pr close <n> --delete-branch --comment "Taken into main, thanks"`).
  If the idea is good but the work isn't, redo it on `main` and close it; otherwise just close it.
- Rollback: `npm run rollback -- <sha>` puts the game back as it was at that commit, as one new checked commit, and
  keeps today's saving tools and rules; `npm run undo` steps back one commit. After changing the saving tools, run
  `npm run test:saving`.
- On 2026-09-24 this repo took over bmbptv: its `main` joins the two histories in one merge, the first parent the game
  that was live before (its tags `old-main`, `stage2-done`... are on GitHub), the second this rebuild. That merge is
  the only one.

## Definition of done
`npm run gate` passes; `npm run e2e` passes when ui, input, audio, net, render or app changed. New behaviour has a
test. The words are lines. The work is saved on `main` and on GitHub, and no other branch, worktree or pull request is
left behind.
