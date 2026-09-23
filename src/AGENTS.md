# Game code

ES modules, one folder per job. Start at `main.js` → `boot.js` (`BOOT_STEPS`, the ordered start-up list) →
`loop.js` (`frame`). Folders with their own guide: `sim/`, `rooms/`, `net/`, `render/`, `ui/`.

| Folder | Job |
| --- | --- |
| `core/` `content/` | Data modules: constants, DOM handles, randomness, saved settings, helpers; weapon/enemy/vehicle tables. They import only data modules (so do `rooms/<room>/data.js` and `tuning.js`). |
| `sim/` | The simulation: world state, the fixed step, players, enemies, combat, the circuit |
| `rooms/<room>/` | Each themed room, as a plugin (`rooms/contract.d.ts` lists the hooks) |
| `net/` `render/` `ui/` | Co-op networking; drawing the canvas; menus, dialogs, screens |
| `audio/` `input/` | Sound and announcer; keyboard, pointer, touch and controllers |
| `records/` `dev/` `editor/` | Career records, Dev Mode and the F10 flight recorder, the room editor |
| `testing/hook.js` | `window.__bmbp`, loaded only under automation (`../tests/AGENTS.md`) |

## Rules (enforced by `npm run test:quick` and `npm run typecheck`)

- Import lines are generated: run `npm run fix-imports` after moving code or using something from another module
  (it also writes JSDoc type aliases). Top-level names are unique across `src/`. Moving many declarations:
  `node tools/move-decl.mjs` or `node tools/regroup.mjs`; renaming: `node tools/scope.mjs`.
- Modules only declare. Load-time work (listeners, setup) is a named function in `BOOT_STEPS`. While loading, a module
  reads only its own declarations and data modules (`node tools/load-deps.mjs` names violations); a table built from
  other modules' tables is filled by a boot step. At most 1,000 lines per module after its imports.
- Changing state lives in `world` (`sim/state.js`: run state, `world.p`, entity lists, circuit; what the co-op host
  sends), `pres` (`ui/state.js`) or `settings` (`core/storage.js`); never a top-level `let`.
- Players are explicit: `world.p` is this browser's player. Code acting for a player takes it as a parameter, usually
  last (`pl = world.p`); the co-op host calls it once per player. Never reassign `world.p` to act as someone else.
  `node tools/thread-player.mjs <fn...>` adds the parameter; `node tools/callgraph.mjs` shows who calls what.
- Strict types with JSDoc (`/** @param {Enemy} e */`); shared types in `types.d.ts`. `npm run same-code` proves a
  typing change left the code identical.
- `/cloud-client.js` (the Supabase client) is imported lazily and exists only in the hosted build, which Vercel makes
  with the public Supabase values (`scripts/cloud.mjs`); locally and in tests, records stay on the device. Records
  the game saves must be ones the database accepts (`supabase/migrations/`, checked by `tests/smoke/records-db.spec.js`).
