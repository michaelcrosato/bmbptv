# Big Money Big Prizes TV

A browser twin-stick arcade shooter styled as a 90s game show: nine rooms on one route, themed rooms that play like
other arcade classics, secrets to earn, bosses, vehicles, online co-op for up to four, and career records with Google
sign-in. Everything, art included, is drawn in code. Play it at **https://bmbptv.vercel.app**.

The game is written and maintained by AI agents; `AGENTS.md` is their manual and the place to start reading.

## Run it

```sh
npm run setup      # once: installs packages and the test browser (Node 24)
npm run dev        # the game at http://127.0.0.1:3000, reloading on edits
npm test           # the checks every change must pass (~1 minute)
```

`npm run dev:lan` lets phones on the same Wi-Fi join. Locally, records save on the device; online records and sign-in
exist only on the hosted game (`supabase/README.md`).

## Layout

| Path | What |
| --- | --- |
| `index.html`, `styles.css`, `css/` | The page: every menu and overlay, and its styling |
| `src/` | The game, one folder per job (simulation, themed rooms, co-op, drawing, menus, sound, input, records) |
| `assets/` | Sounds and the menu font |
| `tests/` | Unit checks, smoke tests, and golden replays that pin the gameplay exactly |
| `supabase/` | The records database |
| `docs/` | Decisions, feedback and refactor notes |

## History

Until 2026-09-21 the game was one self-contained `bmbptv.html` (tag `old-main`). It was then split into modules and
rebuilt with Vite, strict JSDoc types and golden-replay tests, with gameplay kept identical (`docs/REFACTOR-STATUS.md`,
tag `stage2-done`); the changes since are in `docs/decisions.md`.
