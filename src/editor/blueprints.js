import { BOUNDS } from '../core/constants.js';
import { ENCOUNTERS } from '../content/encounters.js';
import { ROOMS } from '../sim/rooms.js';
import { ORDINARY_SPAWN_MIXES, SECRETS } from '../sim/secrets.js';
/** @typedef {import('../sim/secrets.js').PlacedEnemy} PlacedEnemy */
/** @typedef {import('../sim/secrets.js').RoomBlueprint} RoomBlueprint */
/** @typedef {import('../sim/secrets.js').RoomEditorState} RoomEditorState */
/** @type {Record<string, string>} */
export const ROOM_EDITOR_ENEMIES = {
  grunt: 'Grunt',
  runner: 'Runner',
  gunner: 'Gunner',
  mine: 'Mine',
  zombie: 'Zombie',
  zrunner: 'Zombie hunter',
  zbrute: 'Zombie brute',
  jeep: 'Jeep',
  tank: 'Tank',
  helicopter: 'Helicopter',
};
export const ROOM_EDITOR_ARENAS = {
  pit: 'Money Pit',
  motor: 'Motor Pool',
  zombie: 'Dead Air',
  rotor: 'Rotor Dome',
  cross: 'Crossfire',
  furnace: 'Furnace',
  last: 'Last Stand',
  fan: 'Fan room',
  cold: 'Cold storage',
};
export const ROOM_EDITOR_DOORS = ['North', 'East', 'South', 'West'];
export const ROOM_EDITOR_TABS = ['room', 'layout', 'spawning', 'share'];
export const ROOM_EDITOR_BOUNDS = { ...BOUNDS };
// To ship an exported edit, put its `room` object here under the original source ID.
// Local saves never write to these defaults or change a normal circuit run.
/** @type {Record<string, Omit<RoomBlueprint, 'initialEnemies'> & { initialEnemies?: PlacedEnemy[] }>} */
export const SHIPPED_ROOM_BLUEPRINTS = {};
// Filled by roomBlueprintsSetup (the first boot step): it is built from ROOMS, which another module declares.
/** @type {Record<string, RoomBlueprint>} */
export const ROOM_BLUEPRINTS = {};
export function roomBlueprintsSetup() {
  Object.assign(
    ROOM_BLUEPRINTS,
    Object.fromEntries(
      Object.entries(ORDINARY_SPAWN_MIXES).map(([id, s]) => {
        const r = ROOMS[id] || SECRETS[id],
          e = ENCOUNTERS[id];
        return [
          id,
          SHIPPED_ROOM_BLUEPRINTS[id]
            ? { initialEnemies: [], ...SHIPPED_ROOM_BLUEPRINTS[id], id, source: id }
            : {
                id,
                source: id,
                initialEnemies: [],
                name: r.name,
                arena: r.theme,
                color: r.color,
                weapon: r.gun || 'none',
                entry: 2,
                hazard: r.hazard || 'none',
                hazardInterval: r.hazard === 'heat' ? 5.2 : 6.8,
                supplies: true,
                supplyInterval: 11.5,
                mode: 'adaptive',
                duration: e.seconds,
                cap: e.cap,
                target: [...e.target],
                burst: e.burst,
                interval: e.interval,
                startDelay: 0.12,
                warning: 0.5,
                surge: true,
                adaptivePace: true,
                doors: [.../** @type {number[]} */ (r.pattern)],
                doorMode: 'cycle',
                doorBatch: id === 'money' ? 5 : 1,
                avoidPlayer: true,
                cycle: r.count,
                mix: s.mix.map(([type, weight, from]) => ({ type, weight, from })),
                overrides: [
                  ...Object.entries(r.vehicles || {}).map(([at, type]) => ({ type, at: Number(at), every: 0 })),
                  ...(s.overrides || []).map(([type, at, every]) => ({ type, at, every })),
                ],
                waves: [
                  {
                    at: 0,
                    every: 5,
                    until: Math.min(30, e.seconds),
                    type: 'grunt',
                    count: 4,
                    doors: [.../** @type {number[]} */ (r.pattern)],
                  },
                ],
              },
        ];
      }),
    ),
  );
}
/** @type {RoomEditorState} */
export const roomEditor = {
  rooms: [],
  draft: null,
  selected: 'money',
  baseline: '',
  returnTo: null,
  test: null,
  status: '',
  storageOK: true,
  tab: 'room',
  undo: [],
  redo: [],
  historyKey: null,
  placed: -1,
  brush: { tool: 'place', type: 'grunt', formation: 'single', count: 5, spacing: 60, snap: true },
  drag: null,
};
