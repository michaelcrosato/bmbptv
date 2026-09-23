import { BOUNDS } from '../core/constants.js';
import { X_SPECS } from '../rooms/experiment/data.js';
import { X_ENEMY_THEME } from '../rooms/experiment/room.js';
import { GEO_SPECS } from '../rooms/geometry/data.js';
import { chooseGeoEnemy } from '../rooms/geometry/enemies.js';
import { H_SPECS } from '../rooms/halo/data.js';
import { R_SPECS } from '../rooms/robotron/data.js';
import { T_SPECS } from '../rooms/tilt/data.js';
import { doors } from '../content/doors.js';
import { ENCOUNTERS } from '../content/encounters.js';
import { ENEMY_SPECS } from '../content/enemies.js';
import { simRandom } from './010-core.js';
import { pres, world } from './018-state.js';
import { makeFloor } from './030-font-sprites-prizes.js';
import { spawnEnemy } from './085-camera-combat-b.js';
import { hostileCount } from './100-circuit.js';
import { ROOMS, SECRET_RULES } from './160-rooms-blueprints-1.js';
import { paintRoomFloor } from './180-circuit-travel.js';
import { dev, dv } from './415-dev-tools-b.js';
import { devSessionAllowed } from './420-dev-tools-2.js';
import { CIRCUIT_MODE } from './480-view-route.js';
/** @typedef {import('./100-circuit.js').Encounter} Encounter */
/** @typedef {import('./160-rooms-blueprints-1.js').RoomDef} RoomDef */
/** @typedef {import('./160-rooms-blueprints-1.js').RoomRecord} RoomRecord */
/** @typedef {import('./100-circuit.js').ScheduledBatch} ScheduledBatch */
/** @typedef {import('./160-rooms-blueprints-1.js').SecretRoomInfo} SecretRoomInfo */
/** An ordinary room's spawn rules. Mix rows: [enemy, weight, first slot]; override rows: [enemy, slot, repeat every]. */
/** @typedef {{ mix: [string, number, number][], overrides?: [string, number, number][] }} SpawnMix */
/** @typedef {{ type: string, weight: number, from: number }} SpawnMixRow */
/** @typedef {{ type: string, at: number, every: number }} SpawnOverride */
/** @typedef {{ type: string, at: number, every: number, until: number, count: number, doors: number[] }} SpawnWave */
/** @typedef {{ type: string, x: number, y: number, facing: number }} PlacedEnemy */
/**
 * A room editor room (ROOM_BLUEPRINTS, a saved or exported room, the room editor's draft): roomEditorClean checks one.
 * @typedef {object} RoomBlueprint
 * @property {string} id
 * @property {string | null} source
 * @property {string} name
 * @property {string} arena
 * @property {string} color
 * @property {string} weapon
 * @property {number} entry
 * @property {string} hazard 'none', 'air' or 'heat'
 * @property {number} hazardInterval
 * @property {boolean} supplies
 * @property {number} supplyInterval
 * @property {'adaptive' | 'schedule' | 'layout'} mode
 * @property {number} duration
 * @property {number} cap
 * @property {number[]} target
 * @property {number} burst
 * @property {number} interval
 * @property {number} startDelay
 * @property {number} warning
 * @property {boolean} surge
 * @property {boolean} adaptivePace
 * @property {number[]} doors
 * @property {'cycle' | 'random'} doorMode
 * @property {number} doorBatch
 * @property {boolean} avoidPlayer
 * @property {number} cycle
 * @property {SpawnMixRow[]} mix
 * @property {SpawnOverride[]} overrides
 * @property {SpawnWave[]} waves
 * @property {PlacedEnemy[]} initialEnemies
 */
/** @typedef {{ time: number, type: string, side: number, x: number, y: number }} RoomTestArrival */
/** A room editor playtest in progress (roomEditorRun). */
/** @typedef {{ plan: RoomBlueprint, watch: boolean, paused: boolean, log: RoomTestArrival[], total: number }} RoomTest */
/**
 * The room editor (570/580-room-editor): the rooms saved in this browser, the room being edited and its history.
 * @typedef {object} RoomEditorState
 * @property {RoomBlueprint[]} rooms
 * @property {RoomBlueprint | null} draft
 * @property {string} selected
 * @property {string} baseline
 * @property {{ mode: Mode, focus: Element | null } | null} returnTo
 * @property {RoomTest | null} test
 * @property {string} status
 * @property {boolean} storageOK
 * @property {string} tab
 * @property {RoomBlueprint[]} undo
 * @property {RoomBlueprint[]} redo
 * @property {string | null} historyKey
 * @property {number} placed
 * @property {{ tool: string, type: string, formation: string, count: number, spacing: number, snap: boolean }} brush
 * @property {{ id: number, start: Point, x: number, y: number } | null} drag
 * @property {{ name: string, total: number, log: RoomTestArrival[] }} [lastTest]
 */
/** @type {Record<string, SecretRoomInfo>} */
export const SECRETS = {
  fusebox: {
    name: 'THE FUSE BOX',
    short: 'FUSE BOX',
    parent: 'powder',
    theme: 'vault',
    kind: 'secretBonus',
    color: '#ecad75',
    ports: [],
    challenge: 'The demolition crew left its hazard pay here. Sweep the room, then return.',
  },
  lostfound: {
    name: 'LOST AND FOUND',
    short: 'LOST & FOUND',
    parent: 'haunted',
    theme: 'vault',
    kind: 'secretBonus',
    color: '#b1d9bd',
    ports: [],
    challenge: 'Unclaimed luggage from guests who never checked out. Take your share.',
  },
  backlot: {
    name: 'THE BACKLOT',
    short: 'THE BACKLOT',
    parent: 'paint',
    theme: 'vault',
    kind: 'secretBonus',
    color: '#f184b1',
    ports: [],
    challenge: "Behind the finished mural: the sponsors' prize warehouse.",
  },
  observatory: {
    name: 'THE OBSERVATORY',
    short: 'OBSERVATORY',
    parent: 'drift',
    theme: 'vault',
    kind: 'secretBonus',
    color: '#91bedc',
    ports: [],
    challenge: "An abandoned observation deck, full of the last crew's valuables.",
  },
  mailcar: {
    name: 'THE PRIVATE MAIL CAR',
    short: 'PRIVATE MAIL',
    parent: 'train',
    theme: 'vault',
    kind: 'secretBonus',
    color: '#deb679',
    ports: [],
    challenge: 'The most valuable cargo never appeared on the manifest. Collect it.',
  },

  sanctuary: {
    name: 'THE HUMAN SANCTUARY',
    short: 'SANCTUARY',
    parent: 'robotron',
    theme: 'vault',
    kind: 'lounge',
    challenge:
      'A safe shelter for the rescued humans. Take the supplies and prizes. There is no timer. Return through the marked door.',
    spawn: 'No enemies / 18 prizes / extra life, shield, and invulnerability',
    color: '#b0f8de',
  },
  coinreturn: {
    name: 'THE COIN RETURN',
    short: 'COIN RETURN',
    parent: 'tilt',
    theme: 'vault',
    kind: 'secretBonus',
    challenge: 'A hidden payout tray. Collect the gold before the timer ends.',
    spawn: 'No enemies / 12-second gold sweep',
    color: '#f1ce8d',
  },
  relicvault: {
    name: 'THE RELIC VAULT',
    short: 'RELIC VAULT',
    parent: 'gauntlet',
    theme: 'vault',
    kind: 'secretBonus',
    challenge: 'The hidden royal treasury. Collect the gold before the 12-second timer ends.',
    spawn: 'No enemies / timed relic treasury',
    color: '#e7d29e',
  },
  fanclub: {
    name: 'THE FAN CLUB',
    short: 'FAN CLUB',
    parent: 'money',
    theme: 'fan',
    count: 18,
    gun: 'spread',
    pattern: [0],
    challenge: 'The front row fights back. Clear one door of fast fans.',
    spawn: 'Runner groups · north door',
    color: '#99e4c3',
  },
  garage: {
    name: 'SPARE PARTS',
    short: 'SPARE PARTS',
    parent: 'motor',
    theme: 'motor',
    count: 20,
    gun: 'rapid',
    pattern: [1, 3],
    vehicles: { 4: 'jeep', 14: 'tank' },
    challenge: 'A small armed repair crew guards a parts cache.',
    spawn: 'Jeeps, tanks, and grunts · side doors',
    color: '#dfc276',
  },
  coldstore: {
    name: 'COLD STORAGE',
    short: 'COLD STORAGE',
    parent: 'dead',
    theme: 'cold',
    count: 24,
    gun: 'flame',
    pattern: [0, 2],
    challenge: 'Heavy zombies guard a frozen prize shipment.',
    spawn: 'Zombies and brutes · north and south',
    color: '#a2ded6',
  },
  hangar: {
    name: 'HANGAR NINE',
    short: 'HANGAR NINE',
    parent: 'rotor',
    theme: 'rotor',
    count: 22,
    gun: 'minigun',
    pattern: [0, 1],
    vehicles: { 3: 'helicopter', 12: 'helicopter' },
    challenge: 'Flight crews defend a hidden hangar.',
    spawn: 'Hueys and gunners · north and east',
    color: '#86d2e4',
  },
  offcamera: {
    name: 'OFF CAMERA',
    short: 'OFF CAMERA',
    parent: 'cross',
    theme: 'cross',
    count: 22,
    gun: 'laser',
    pattern: [3],
    challenge: 'A single firing line. Mines block the direct approach.',
    spawn: 'Gunners and mines · west door',
    color: '#d8b3eb',
  },
  coldfeed: {
    name: 'COLD FEED',
    short: 'COLD FEED',
    parent: 'furnace',
    theme: 'cold',
    count: 26,
    gun: 'flame',
    pattern: [2, 3],
    challenge: 'Fast zombies rush the cooling room from two sides.',
    spawn: 'Zombie hunters · south and west',
    color: '#91cfdc',
  },
  sponsors: {
    name: 'SPONSOR SUITE',
    short: 'SPONSOR SUITE',
    parent: 'last',
    theme: 'fan',
    count: 28,
    gun: 'rocket',
    pattern: [0, 1, 2, 3],
    challenge: 'Security has one last small-print clause. Clear the room.',
    spawn: 'Gunners and runners · all doors',
    color: '#f2d798',
  },
  goldroom: {
    name: 'THE GOLD ROOM',
    short: 'GOLD ROOM',
    parent: 'vault',
    theme: 'vault',
    kind: 'secretBonus',
    challenge: 'A hidden reserve. Collect 40 gold bars before 12 seconds pass.',
    spawn: 'No enemies · timed gold sweep',
    color: '#ffe39b',
  },
  winners: {
    name: "WINNER'S LOUNGE",
    short: 'WINNER LOUNGE',
    parent: 'house',
    theme: 'fan',
    kind: 'lounge',
    challenge: 'The private prize shelf. Take every gift, then leave by the door.',
    spawn: 'No enemies · final fan gifts',
    color: '#b8ffe0',
  },
  reclaimer: {
    name: 'THE RECLAIMER CACHE',
    short: 'RECLAIMER',
    parent: 'halo',
    theme: 'vault',
    kind: 'lounge',
    challenge: 'A safe cache for the squad. Take the supplies, then return to the cleared ring.',
    spawn: 'No enemies / supplies and prizes',
    color: '#c3e6a5',
  },
};
// These are the same spawn rules used by the game and the room editor.
// Mix rows: [enemy, weight, first slot]. Override rows: [enemy, slot, repeat every].
// Slots are zero-based internally and repeat with the room's spawn cycle.
/** @type {Record<string, SpawnMix>} */
export const ORDINARY_SPAWN_MIXES = {
  money: {
    mix: [
      ['runner', 18, 15],
      ['grunt', 82, 0],
    ],
  },
  motor: {
    mix: [
      ['runner', 23, 0],
      ['gunner', 12, 0],
      ['grunt', 65, 0],
    ],
  },
  dead: {
    mix: [
      ['zrunner', 20, 0],
      ['zombie', 80, 0],
    ],
    overrides: [['zbrute', 12, 13]],
  },
  rotor: {
    mix: [
      ['gunner', 30, 0],
      ['runner', 22, 0],
      ['grunt', 48, 0],
    ],
  },
  cross: {
    mix: [
      ['gunner', 43, 0],
      ['runner', 20, 0],
      ['grunt', 37, 0],
    ],
    overrides: [['mine', 8, 9]],
  },
  furnace: {
    mix: [
      ['zrunner', 21, 0],
      ['zombie', 79, 0],
    ],
    overrides: [['zbrute', 6, 7]],
  },
  last: {
    mix: [
      ['gunner', 20, 0],
      ['runner', 16, 0],
      ['mine', 7, 0],
      ['zbrute', 13, 0],
      ['zombie', 19, 0],
      ['grunt', 25, 0],
    ],
  },
  fanclub: { mix: [['runner', 100, 0]] },
  garage: { mix: [['grunt', 100, 0]] },
  coldstore: { mix: [['zombie', 100, 0]], overrides: [['zbrute', 5, 6]] },
  hangar: {
    mix: [
      ['gunner', 40, 0],
      ['grunt', 60, 0],
    ],
  },
  offcamera: { mix: [['gunner', 100, 0]], overrides: [['mine', 2, 3]] },
  coldfeed: { mix: [['zrunner', 100, 0]] },
  sponsors: { mix: [['runner', 100, 0]], overrides: [['gunner', 0, 3]] },
};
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
/**
 * @param {string} [id]
 * @returns {RoomBlueprint | null}
 */
export function roomSpawnPlan(id = world.circuit?.current) {
  return roomEditor.test && id === 'money' && devSessionAllowed() ? roomEditor.test.plan : ROOM_BLUEPRINTS[id] || null;
}
/** @param {string} id */
export function roomSpawnProfile(id) {
  const p = roomSpawnPlan(id);
  return p
    ? { seconds: p.duration, target: p.target, cap: p.cap, burst: p.burst, interval: p.interval }
    : ENCOUNTERS[id] || ENCOUNTERS.money;
}
/**
 * @param {RoomBlueprint} plan
 * @param {number} index
 * @param {number} n
 */
export function roomMixEnemy(plan, index, n) {
  const slot = index % plan.cycle,
    override = plan.overrides.find((r) => slot >= r.at && (r.every ? (slot - r.at) % r.every === 0 : slot === r.at));
  if (override) return override.type;
  const pool = plan.mix.filter((r) => r.weight > 0 && slot >= r.from),
    total = pool.reduce((sum, r) => sum + r.weight, 0);
  let threshold = 0;
  for (const r of pool) {
    threshold += r.weight;
    if (n * total < threshold) return r.type;
  }
  return pool.at(-1)?.type || 'grunt';
}
/**
 * @param {Encounter & { next: (number | null)[], queue: ScheduledBatch[] }} wave
 * @param {RoomBlueprint} plan
 */
export function roomScheduleStep(wave, plan) {
  let live = hostileCount();
  /** @type {ScheduledBatch[]} */
  const due = [];
  for (let i = 0; i < plan.waves.length; i++) {
    const row = plan.waves[i];
    // WHY (casts): wave.next[i] was just checked for null; the checker cannot narrow an element read by a loop index.
    while (wave.next[i] !== null && /** @type {number} */ (wave.next[i]) <= wave.elapsed + 1e-7) {
      due.push({ row: i, at: /** @type {number} */ (wave.next[i]), left: row.count, spawned: 0 });
      const next = /** @type {number} */ (wave.next[i]) + row.every;
      wave.next[i] = row.every > 0 && next <= row.until + 1e-7 ? next : null;
    }
    if (wave.next[i] !== null && /** @type {number} */ (wave.next[i]) - wave.elapsed <= plan.warning)
      for (const side of row.doors) {
        doors[side].warn = Math.max(doors[side].warn, 0.1);
        doors[side].timer = Math.max(doors[side].timer, 0.4);
      }
  }
  due.sort((a, b) => a.at - b.at || a.row - b.row);
  wave.queue.push(...due);
  while (wave.queue.length && live < plan.cap) {
    const batch = wave.queue[0],
      row = plan.waves[batch.row],
      side = row.doors[batch.spawned % row.doors.length];
    spawnEnemy(row.type, side);
    world.state.spawned++;
    live++;
    batch.spawned++;
    batch.left--;
    if (!batch.left) wave.queue.shift();
  }
  if (wave.elapsed >= wave.duration - 1e-7 && !wave.queue.length) {
    wave.closed = true;
    world.state.caption = 'No more arrivals. Clear the remaining enemies.';
    world.state.captionT = 4;
  }
}
/**
 * @param {string} [id]
 * @returns {RoomDef}
 */
export function roomDef(id = world.circuit?.current) {
  const original = ROOMS[id] || SECRETS[id] || ROOMS.money,
    plan = roomSpawnPlan(id);
  /** @type {RoomDef} */
  const base = plan
    ? {
        ...original,
        name: plan.name,
        short: plan.name.replace(/^THE /, '').slice(0, 24),
        theme: plan.arena,
        color: plan.color,
        gun: plan.weapon === 'none' ? null : plan.weapon,
        hazard: plan.hazard === 'none' ? null : plan.hazard,
        pattern: plan.doors,
        count: plan.cycle,
      }
    : original;
  if (roomEditor.test && id === 'money') {
    base.secret = null;
    base.clue = '';
    base.challenge = 'Clear the room.';
  }
  if (!dev.active) return base;
  /** @type {Record<string, number[]>} */
  const patterns = { all: [0, 1, 2, 3], ns: [0, 2], ew: [1, 3], north: [0], east: [1], south: [2], west: [3] };
  return {
    ...base,
    gun: dv('room.' + id + '.gun', base.gun),
    pattern: patterns[dv('room.' + id + '.doors', 'original')] || base.pattern,
  };
}
/**
 * @param {string} [id]
 * @returns {RoomRecord}
 */
export function roomRecord(id = world.circuit.current) {
  return (
    world.circuit.records[id] ||
    (world.circuit.records[id] = {
      visited: false,
      cleared: false,
      gift: false,
      secretUnlocked: false,
      secretVisited: false,
      kills: 0,
      vehicles: 0,
      air: 0,
      fire: 0,
      chain: 0,
      wipes: 0,
      deaths: 0,
      damageHits: 0,
      continues: 0,
      score: 0,
      prizes: 0,
      time: 0,
    })
  );
}
export function initCircuit(demo = false) {
  world.circuit = {
    mode: CIRCUIT_MODE,
    current: 'money',
    records: {},
    path: demo ? [] : ['money'],
    edges: [],
    entry: 2,
    travel: null,
    doorLock: 0.8,
    hazardT: 4,
    roomsCleared: 0,
  };

  world.abandonedRides = [];
  roomRecord('money').visited = !demo;
  pres.mapSelection = 'money';
  if (!demo) {
    makeFloor('pit');
    paintRoomFloor();
  }
}
/**
 * @param {string} id
 * @param {number} index
 * @returns {string}
 */
export function chooseRoomEnemy(id, index) {
  const forced = dv('spawn.override') === 'room' ? dv('room.' + id + '.mix', 'room') : dv('spawn.override');
  if (
    forced !== 'room' &&
    ENEMY_SPECS[forced] &&
    (!X_SPECS[forced] || X_ENEMY_THEME[forced] === id) &&
    (!GEO_SPECS[forced] || id === 'geometry') &&
    (!T_SPECS[forced] || id === 'tilt') &&
    (!R_SPECS[forced] || id === 'robotron') &&
    (!H_SPECS[forced] || id === 'halo')
  )
    return forced;
  const n = simRandom(),
    plan = roomSpawnPlan(id);
  if (plan) return roomMixEnemy(plan, index, n);
  return id === 'geometry' ? chooseGeoEnemy(index) : 'grunt';
}
/** @param {string} id */
export function conditionMet(id) {
  const r = roomRecord(id),
    rule = SECRET_RULES[id];
  return (
    !!rule &&
    r.cleared &&
    r.deaths === 0 &&
    r.wipes === 0 &&
    r.continues === 0 &&
    r.damageHits <= rule.maxHits &&
    (!rule.seconds || r.time <= rule.seconds + 1e-7) &&
    !!rule.met(r)
  );
}
/** @param {string} id */
export function clueStatus(id) {
  const r = roomRecord(id),
    rule = SECRET_RULES[id];
  if (r.secretVisited) return 'VISITED';
  if (r.secretUnlocked) return r.cleared ? 'SECRET DOOR OPEN' : 'OPEN AFTER CLEAR';
  if (!rule) return '';
  if (r.secretChecked) return 'MISSED THIS RUN';
  if (
    r.deaths ||
    r.wipes ||
    r.continues ||
    r.damageHits > rule.maxHits ||
    (rule.seconds && r.time > rule.seconds + 1e-7)
  )
    return 'MISSED THIS RUN';
  return (
    rule.progress(r) +
    ' / ' +
    r.damageHits +
    '/' +
    rule.maxHits +
    ' HITS' +
    (rule.seconds ? ' / ' + Math.ceil(r.time) + '/' + rule.seconds + 's' : '')
  );
}
