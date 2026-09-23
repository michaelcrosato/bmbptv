# Co-op networking

2–4 players over WebRTC (PeerJS signalling, optional TURN relay). The host runs the whole simulation; guests send
input and draw the host's snapshots, predicting their own movement in between.

| File | Contents |
| --- | --- |
| `state.js` | `coop` (role, links, players, stats), `COOP_BUILD` (protocol version: peers with another value are refused), colours |
| `link.js` | transport: signalling, data channels, retries, sending and broadcasting, room events (`coopEvent`) |
| `session.js` | lobby, hello/roster, joining, starting a match, leaving, the end screen |
| `snapshot.js` | what the host sends each tick (`coopSnapshot`, packed rows) and how a guest applies it (`COOP_HOST_OWNED`, `COOP_LIMITS`, `coopReceiveState`) |
| `motion.js` | input windows, guest-side prediction and reconciliation, remote interpolation |
| `dispatch.js` | the game's entry points that differ in co-op (`updatePlayer`, `hitPlayer`, `startGame`, `openMap`...) |

## Rules

- The host is the only authority. A guest never trusts its own copy of anything in `COOP_HOST_OWNED`.
- Any change to what goes over the wire (fields, order, message types) must bump `COOP_BUILD`, or old and new
  builds will misread each other. Keep snapshots byte-identical in refactors (the co-op goldens check it).
- A guest rejects any snapshot over `COOP_LIMITS`; every limit must stay at least the host's cap in
  `ENTITY_CAPS` (`tests/unit/coop-limits.test.js`).
- Per-player fields (lives, wipes, perk...) live on each player; `coopPersonal` lists the ones the run state carried
  before, so the wire format stays the same.
- Tests: `tests/replay/coop.js` runs 2–4 pages on a loopback relay; goldens `tests/golden/coop-*.json`.
