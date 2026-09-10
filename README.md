# Big Money Big Prizes TV

A standalone arcade twin-stick shooter: **The Broadcast Circuit**. `bmbptv.html` is the source of truth and contains the game code, styles, canvas graphics, music, announcer recordings, and sound effects. Edit that file to change the game.

## Local development

Use Node.js 24 and npm:

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>. Refresh after editing the source. To use another port, set the `PORT` environment variable.

All game assets and gameplay code are embedded in the HTML. Solo play works offline when opening the HTML directly; scores, settings, prize collections, achievements, and lifetime records save in the browser. No environment variables or API keys are required to build or play solo. The build uses esbuild to bundle the optional Supabase browser client; Playwright and PGlite are used for testing.

Online co-op supports up to four players using native browser WebRTC and the default PeerJS signaling service. It needs an internet connection and may need a TURN relay on restrictive networks. Optional custom signaling and relay settings are available in the co-op menu; no private signaling or TURN server is included in this repository.

## Build and preview

```sh
npm run build
npm run preview
```

The build copies `bmbptv.html` without changing its contents to `dist/index.html` and `dist/bmbptv.html`. Both `/` and `/bmbptv.html` serve the game. It also copies `privacy.html` and writes `cloud-client.js` and `cloud-config.json` for optional online records. The browser only loads the Supabase client when configured. Generated files are ignored by Git; edit the original HTML, then rebuild.

## Prizes and player records

Open **Player Record + Leaderboard** from the title, pause, or result screen. The record includes a prize shelf, 12 achievements, lifetime survival time, longest life, deaths, personal enemy kills, shots, toasters and other pickups, prize value, winnings, vehicles boarded, screen wipes, sponsor gifts, continues, room discoveries, and separate solo/co-op bests.

The merchandise pool includes a toaster, color TV, DVD player, smart phone, dishwasher, fridge, hot tub, lawn mower, couch, steak knives, and a rare car. Mystery prizes are still in prize rooms. All merchandise uses the same 32 × 32 drawing cell and the existing pickup collision/magnet rules. Cars make up 1% of merchandise drops; the existing overall enemy drop frequency is unchanged. The Vault still has 230 separate pickups and five mystery gifts.

Records count actual play, not the title demo or time in menus. Death animations do not add alive time. Co-op kills, shots, deaths, and pickups belong to their actual player (including projectiles and delayed fire kills). Winnings, kill chains, room discoveries, and victories are shared. Boarding is tracked separately from killing an enemy. Continues keep the same show. A new show resets sponsor boosts but keeps lifetime records. This is a career record, not a cross-device mid-combat resume slot.

## Google sign-in and shared leaderboards

The new Supabase project is provisioned, the migration is applied, and Google Auth has been verified against the live database. Google is currently in external testing mode; the [Supabase setup and release guide](supabase/README.md) records the configuration and remaining public-release steps. For a fresh local checkout, copy `.env.example` to `.env.local` and supply the project's public URL and publishable key. The dev server and build read `.env.local`; Vercel builds can use the same named environment variables. Only the two explicitly public values go into the browser configuration; service-role/secret keys are rejected.

Sign-in carries guest records into that Google account once. Subsequent accounts have separate records. Saves happen every five seconds, on exit/visibility changes, and at run boundaries. Cloud sync runs on sign-in, every 30 seconds, on reconnection, and when opening the record. Offline progress merges with the cloud when connectivity returns. A run stays attached to the account that started it; signing out changes the owner of new runs. Google sign-in navigates back to the title screen, preserving the current run's career stats.

Players choose a public arcade name and opt into the leaderboard. Solo and co-op boards each show one best score per player, with continues allowed. Google names, emails, account IDs, and private lifetime records are not exposed by the public leaderboard. Scores come from the browser and are suitable for a casual arcade board, not a tamper-proof competition.

## Tests

Install the test browsers once, then run the suite:

```sh
npm ci
npm run test:install
npm test
```

`npm test` builds the production files, runs the database/security checks, and starts a local test server on port 3108 when needed. It checks gameplay, co-op, player records, and the cloud client in Chromium, plus the shipped page in desktop Chromium, mobile Chromium, and WebKit. `npm run test:records-db` runs the SQL checks separately. `npm run test:game` builds and runs the Chromium checks; `npm run test:ui` builds and opens Playwright's test interface. Failure screenshots and traces are saved under the ignored `test-results/` directory.

Gameplay tests inject a private test hook into intercepted browser responses to control simulation time and construct edge cases. The source and production HTML do not expose that API. The co-op suite includes real native WebRTC between two browser pages using mocked signaling, plus deterministic signaling, reconnect, cancellation, and relay failure cases. These tests require no public signaling service or credentials; cross-network NAT/TURN connectivity and physical controllers still need device testing.

Cloud tests run the actual bundled Supabase client against the actual SQL migration in PGlite. HTTP transport and Google's account chooser are simulated, including PKCE callback exchange, sign-out, second-device restoration, offline saves, and lost acknowledgements. Database tests verify ownership, row security, input validation, retry merging, and public leaderboard fields. These tests do not substitute for completing a real Google sign-in against the configured project.

GitHub Actions runs the full suite on pushes and pull requests. For Linux development, install browser system dependencies with `npx playwright install --with-deps chromium webkit`.

## Controls

- Move: WASD or the left gamepad stick
- Aim and fire: arrow keys, IJKL, the right gamepad stick, or aim with the mouse and hold left click
- Screen wipe: Space or Shift
- Pause and settings: Escape or P
- Circuit map: Q
- Leave a vehicle: E
- Mute: M
- Touch: drag on the left to move and auto-fire; drag on the right to aim and fire

The pause menu includes sound, display, and restart controls. Open **How to Play** for the complete rules and gamepad controls.

## GitHub and Vercel

Private repository: <https://github.com/michaelcrosato/bmbptv>

Live game: <https://bmbptv.vercel.app>

Vercel project: <https://vercel.com/michaelcrosato-1122s-projects/bmbptv>

Vercel is connected to the GitHub repository with `main` as the production branch. Pushing to `main` deploys the game automatically. It uses the settings in `vercel.json`: the **Other** framework preset, `npm ci` to install, `npm run build` to build, and `dist` as the output directory.

Only the generated game files are deployed. Local dependencies, `.vercel` settings, and environment files are ignored by Git.
