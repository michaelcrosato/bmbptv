# 52in1's hub files (vendored)

Copies of the hub's own files, unmodified, from `michaelcrosato/52in1` at commit
`fdc2dd62c7a4768bf288ead56ac4675aa1ef4e29` (2026-11-18). They let this repo run the hub's checks offline.

| File | From | Used by |
|---|---|---|
| `session.js` | `lib/hub/session.js` (client 1.4.0) | `tools/one-file.mjs` pastes it, unmodified, as the page's first script |
| `harness.html`, `bridge.js`, `round.js` | `lib/hub/` | `npm run hub:check` (the session harness) |
| `catalogue-check.mjs` | `lib/hub/` | `npm run hub:catalogue` |
| `fill-grade.mjs` | `scripts/lib/fill.mjs` | `npm run hub:fill` (the hub's own window grading) |

Never edit them: the hub replaces an unmodified session client with each new version and leaves an edited one alone.
To refresh, copy them again from a clone of 52in1 (or from https://52in1.com/lib/hub/), update the commit above and
run the three checks. The specs they implement: https://52in1.com/lib/hub/README.md, `catalogue.md`, `languages.md`.
