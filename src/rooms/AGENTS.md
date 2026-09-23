# Rooms

Each themed room lives in `src/rooms/<room>/` with the same files: `room.js` (state, flow, the room's step), `player.js`
(weapons, moves, pickups), `enemies.js`, `render.js` (drawing and effects), `input.js`, `dev.js` (dev panel and room
guide), `tuning.js` (the room's tuning defaults, part of `TUNING`; a data module), `data.js` (enemy stats and names, and `*_NET_FIELDS`: the room's enemy fields a co-op host sends; a data module) and `plugin.js`: one object with the hooks the shared game calls
(the experiment rooms add `paint.js`, `paint-render.js` and `net.js`). `registry.js`
decides which plugin is active (`activeRoom()`; `null` in the circuit arenas, the Vault and the House).

Shared code never asks `isHalo()` / `isTilt()` / ... itself: it calls `activeRoom()?.hook?.(...)` and falls back to
its default when the room has no such hook. A room's own folder may use its own predicates freely.

## Hooks (all optional)

The full list, with arguments and return values, is `RoomPlugin` in `contract.d.ts`. Every plugin is marked
`/** @type {RoomPlugin} */`, so `npm run typecheck` rejects a misspelled or unknown hook. The ones that need explaining:

| Hook | Called by | Returns / does |
| --- | --- | --- |
| `arcadeTick(dt)` | `updateArcade` (host, every frame in play) | room upkeep outside the fixed step |
| `action(hold)` | the room action button / T key (`arcadeAction`) | the room's special action; truthy if it happened |
| `holdAction` | holding the action button | `true`: a hold is a different action (`action(true)`) |
| `actionButton()` | the action button label (`arcadeActionHUD`) | `{ label, aria }` shown when not in a vehicle |
| `actionCount()` | the action button label | a number shown after the label (charges left) |
| `weaponLabel(el)` | the HUD weapon line | `true` if the room drew it (Ringfall's guns) |
| `weaponTap()` / `weaponHold()` | tapping / holding the HUD weapon line | swap gun / change grenade type |
| `urgentObjective()` | the objective line, before gifts and exits | text, or `undefined` for the shared line |
| `objective()` | the objective line | text (`''` shows nothing), or `undefined` for the shared line |
| `boss()` | the boss bar | `{ q, name }` for a boss the shared code cannot find |
| `idleBossHint()` | the boss hint when there is no boss | text |
| `bossPhasePause()` | the boss hint | `true` while the boss fight is paused between phases |
| `healthBar(q)` | the bar under each player | `{ hp, max, shield?, shieldMax? }` in rooms with health |
| `markers(targets)` | off-screen markers | pushes `{ x, y, label, priority }` entries |
| `giftRow` / `giftSpot(gift)` | sponsor gift layout | the gifts' y position / move a gift to a safe spot |

## Adding a room

1. Make `src/rooms/<room>/` with `data.js` (only data), its modules, and `plugin.js` exporting
   `/** @type {RoomPlugin} */ export const <room>Room = { id: '<room>', ... }`.
2. Add it to `activeRoom()` and `roomPlugins()` in `registry.js`.
3. Implement the hooks the room needs; add a new hook (to the shared code and `contract.d.ts`) only when no existing
   one fits.
4. Add golden replays for the room (`tests/replay/scenarios.js`, `npm run bless -- -m "new room" --grep <name>`).
