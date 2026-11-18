// The room kit: the shared engine of the experimental themed rooms (Powder Keg, Haunted Hotel, High Noon, Paint the
// Town, Star Drift), rebuilt from the legacy "experiments" (game.js 1675-2403; spec .agent/reference/experimental.md).
// Rooms import it only through this file, and their views through kit-view.ts. The engine lives in engine/ (state,
// geometry, shots, enemy AI, boss, flow, hooks) and parts/ (grid, bombs, captures, carry, scaffolds, test helpers).
// Worked examples: rooms/powder (grid, bombs), rooms/haunted (captures), rooms/train (moving walls, custom moves).
//
// HOW TO BUILD A KIT ROOM (folder layout as in rooms/powder: the contract, view, data and css at the top; rules,
// state, tuning and tests in a sub-folder so each folder's load set stays small)
// 1. State: `interface MyState extends KitState {...}`, `MyPlayer extends KitPlayer` (or CapturePlayer, CarryPlayer),
//    and `MyEnemy extends KitEnemy` if enemies need more. Plain data only; room counters go in st.stats (numbers).
// 2. Tuning: `const T = kitTuning('myroom', 'My Room', 'spread', {waveEvery...})` gives T.keys (KitKeys) and T.decls
//    (the standard myroom.* keys and room.myroom.gun); add the room's own with defineTuning('myroom', ...).
// 3. A KitDef (kit-types.ts): ids, the boss (name, spot, drift), [regular, heavy] waves, ghosts, strafers, volleys,
//    texts, stats and the secret rule, then hooks. Required: newState, newPlayer, rescue, objectiveMet, objective,
//    action. Hooks that need the def itself (captures, carry) close over the room's DEF constant.
// 4. The RoomSim: `{id, entry, secretRoom, flags: KIT_FLAGS, enemyTypes, enemyNames, tuning, guide: kitGuide(id),
//    ruleCard, practice: kitPractice(gun), devActions: kitDevActions(DEF, extra), keys: [], ...kitHooks(DEF)}`. Any
//    hook may be overridden after the spread; call the kit's own inside if you still want it.
// 5. Words: every text the def hands the kit is a line (LineRef) from the room's `<room>.lines.data.ts`: the boss's
//    name (room.<id>.boss_name), text {controls, action, prompt}, the objective, fields and markers; kitGuide(id)
//    reads room.<id>.guide.* (kind, intro, rule_1..3 and their _text, action, notes) and room.<id>.action.
//
// WHERE A ROOM JOINS (in step order)
// - Players: tick (before moving), speed, motion (custom motion in combat: drift inertia, a dash), move (true: the
//   room moved the player, no wall collision), afterMove (falls, bounces, painting a dash), action (T: return the
//   cooldown or null), dodges (shots and contact pass), guard (block a shot: a brella), resetPlayer (death, respawn,
//   continue, clear; `died` tells a death, e.g. to drop cargo). A room's own guns: override RoomSim.fire (return false
//   to let the normal gun fire too, e.g. after adding recoil).
// - Enemies: enemyTick (each active enemy, bosses too: paint under it; returns a speed multiplier), steer (non-boss
//   direction), moveEnemy (true: moved by the room), attack (before the fan; true skips it), armor, onDefeat.
// - Shots: walls and props block and are hit (hitProp); trail marks each shot's path (after any damage, so a hit is
//   judged on the floor as it was, and never after the clear); onSplash reacts to player blasts.
// - Room: step (after arrivals and supplies; stop early if st.stage turns 'clear'), onEnter, onAwaken, onFinish
//   (last chance to finish stats; save a return layout with packDigits into the room record's extra), waveSpot,
//   afterSpawn, supply (drop rotation), giftSpot, hint, markers, fields, prompt, actionLabel.
//
// WHAT THE KIT RUNS
// - Stages: intro (get-ready countdown after the rule card) → objective → boss (objectiveMet summons it) → clear.
// - Arrivals: waves of [regular, heavy] under a live cap; supplies every 10 s (every third a shield). The room world
//   keeps stepping while nobody is alive (legacy N11); nothing more runs once the room is clear (N12).
// - Enemies: chase, strafe, boss drift; a telegraphed attack (windup, aim locked) ending in a fan of shots; contact
//   damage. Ghosts weaken instead of dying and are captured (tetherAction, stepCaptures).
// - Shots: swept bullets and enemy shots that stop at walls and props; rockets blast on impact, on timeout and at
//   the edge (N8); splash reaches only what it can see; minigun rays and flames touch props. Nothing lands inside a
//   wall or prop (V1): pickups move to the nearest clear spot.
// - Boss: damage in thirds (one hit never skips a phase), a pause and cleared enemy shots at each phase, armour via
//   def.armor. Its death saves st.stats into the room record's extra (plus bossDead: 1), clears every enemy and
//   every shot in flight, player bullets included (legacy B3), then the shared room clear (bonus, gifts, exits).
// - Players: wall sliding that never crosses a wall (N14), safe spots on entry/respawn/continue, the action's guards
//   and cooldown with a click (also for a release: N7). Dev Mode: clear enemies (the boss stays), end arrivals,
//   finish the room, summon the boss, next boss phase, and no vehicles. A boss Dev Mode spawns is summoned in place.
//
// Numbers: world units and seconds; exact math only (this is simulation code).
export type * from './kit-types.ts';

// Assembling a room.
export {kitHooks} from './engine/kit-hooks.ts';                   // every contract hook from a KitDef
export {KIT_ARMS, KIT_FLAGS, kitDevActions, kitGuide, kitPractice, kitTuning} from './parts/kit-scaffold.ts';

// State: the active kit state (null in another room), a player's or enemy's kit part, the boss, counters, ids, the
// shared switches the kit reads, and how long an arriving enemy stays immune.
export {bossOf, bump, kitEnemy, kitId, kitPlayer, kitState, liveEnemies, SHARED_KEYS, SPAWN_IMMUNE}
  from './engine/kit-state.ts';

// Flow: summon the boss, defeat an enemy outright (credit + death), finish the room, force the next boss phase,
// the boss hint, the attack an enemy makes when its windup ends, a fan of shots, placing an enemy.
export {kitAwaken, kitDefeat, kitFinish, kitHint, kitNextPhase} from './engine/kit-boss.ts';
export {fireFan, kitAttack, spawnAt} from './engine/kit-enemies.ts';

// Geometry: rays against circles and boxes, the nearest wall or prop along a ray, line of sight, safe positions
// (spotClear: also clear of props), moving a body with wall sliding, the nearest safe spot.
export {moveBody, nearestSafe, positionSafe, rayToBox, rayToCircle, raySurface, spotClear, visible, wallsNear}
  from './engine/kit-geom.ts';

// Shots: a player blast (splash that respects walls), the rocket radius, the swept steps (for rooms that wrap them).
export {kitBlast, kitBulletStep, kitShotStep, rocketRadius} from './engine/kit-shots.ts';

// Grid cells: index and centre, walls from solid cells near an area, cells under a disk, walking a blast arm, and
// packing cell values into numbers for the room record.
export {cellAt, cellCenter, cellsInDisk, cellWalls, packDigits, unpackDigits, walkCells} from './parts/kit-grid.ts';

// Fuse bombs on a grid: burning fuses, lighting a bomb, and the breadth-first chain of a blast.
export {chainBlast, isLit, lightBomb, tickFuses, UNLIT} from './parts/kit-bombs.ts';

// Captures: the tether action, releasing, the nearest tetherable ghost, the per-step capture rules.
export {CAPTURE_RULES, releaseTether, stepCaptures, tetherAction, tetherTarget} from './parts/kit-capture.ts';

// Carry and deliver: touch pickups (loot, salvage) and delivering cargo in a zone.
export {deliverCargo, pickUpItems} from './parts/kit-carry.ts';

// Dev test helpers: a practice run of one room, stepping it with a bot, and a Sim over its World.
export {kitBot, kitPracticeRun, kitSim, kitSteps} from './parts/kit-testing.ts';
