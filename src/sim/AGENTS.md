# Simulation

The game itself: what happens in each fixed step, independent of how it is drawn or heard.

| File | Contents |
| --- | --- |
| `state.js` | `world` (everything a run changes), modes and phases (`setMode`/`setPhase` are the only writers), `makeState`, `makePlayer`, `clearArena`, entity caps |
| `step.js` | `update(dt)`: one fixed step as a named, ordered list (room holds, clocks, death wait, systems, then `phaseStep`: each room phase's own step, e.g. `combatStep` in `encounters.js`, `bossDeathStep` in `boss.js`) |
| `run.js` | new run, continue, end of run, score |
| `player.js` `weapons.js` `perks.js` `vehicles.js` | the players and what they carry |
| `enemies.js` `boss.js` `encounters.js` `grid.js` | enemies, the House boss, spawn waves, the spatial grid |
| `pickups.js` `gifts.js` `effects.js` `host.js` | pickups and prizes, sponsor gifts and bonuses, particles and floating text, the host's lines |
| `circuit.js` `rooms.js` `secrets.js` `doors.js` | the route through the rooms, room data, secret rooms, doors and exits |
| `arcade.js` `adaptive.js` | themed-room upkeep and the contestant entrance; the adaptive arena layout |
| `team.js` | co-op helpers every system uses (living players, nearest player, shared lives) |
| `tuning.js` | `TUNING`: every tuning default (read with `dv('key')`) |

## Rules

- Deterministic: gameplay randomness only from `simRandom`/`rnd`/`irnd` (`core/random.js`); cosmetic randomness
  from `fxRandom`. Never `Math.random` (a unit test checks).
- Code acting for a player takes it as a parameter (`pl = world.p`); in co-op the host runs the simulation for
  everyone. Lives, wipes and the perk belong to each player, not to `world.state`.
- No direct page access here (`$()`, `document`, `window`, storage): put it in a function in `ui/` or `render/` and
  call that (`screenReaderSay`, `fillEndScreen`, `setArenaLayoutClasses`...; `tests/unit/sim-boundary.test.js`).
- Themed rooms change behavior through their plugin hooks (`activeRoom()?.hook?.()`), never `if (isHalo())`.
- A refactor here must leave every golden replay byte-identical (`npm run test:full`).
