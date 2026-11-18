# 52in1's hub files (vendored)

Copies of the hub's own files, unmodified, from `michaelcrosato/52in1` at commit
`fdc2dd62c7a4768bf288ead56ac4675aa1ef4e29` (2026-11-18). They let this repo run the hub's checks offline.

| File | From | Used by |
|---|---|---|
| `session.js` | `lib/hub/session.js` (client 1.4.0) | `tools/one-file.mjs` pastes it, unmodified, as the page's first script |
| `bridge.js`, `round.js` | `lib/hub/` | `npm run hub:check` (the session harness's parts) |
| `fill-grade.mjs` | `scripts/lib/fill.mjs` | `npm run hub:fill` (the hub's own window grading) |
| `session-protocol.md` | `lib/hub/README.md` | the AI Hub Session Protocol v1 (sessions, modes, the card, the rules) |
| `catalogue.md` | `lib/hub/catalogue.md` | AI Hub Catalogue v1 (the package, the head, the whole window, the DualSense) |
| `languages.md` | `lib/hub/languages.md` | AI Hub Languages v1 (the line list, drawing text, choosing the language) |
| `retrofit-settings.md`, `retrofit-moments.md` | `lib/hub/` | the hub's own guides for a game's controller settings and moments |

Never edit them: the hub replaces an unmodified session client with each new version and leaves an edited one alone.
To refresh, copy them again from a clone of 52in1 (or from https://52in1.com/lib/hub/), update the commit above and
run the three checks. Two of 52in1's files are not copied here: the catalogue checker (`catalogue-check.mjs`, for
`npm run hub:catalogue`) and the session harness page (`harness.html`, for `npm run hub:check`). `tools/hub-file.mjs`
takes them from a 52in1 clone beside this repo (`../52in1/lib/hub/`), or fetches them from https://52in1.com/lib/hub/
into `.agent/cache/hub/` (git-ignored). The specs are also online at https://52in1.com/lib/hub/README.md, `catalogue.md` and
`languages.md`.
