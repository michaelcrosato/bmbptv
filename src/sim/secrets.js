import { audio } from '../audio/audio.js';
import { roomDef, roomRecord } from './circuit.js';
import { floatText } from './effects.js';
import { ROOMS, SECRET_RULES } from './rooms.js';
import { world } from './state.js';
/** @typedef {import('./rooms.js').SecretRoomInfo} SecretRoomInfo */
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
/** @typedef {{ time: number, type: string, side: number | null, x: number, y: number }} RoomTestArrival */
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
/** An open door out of the room (portalList): which side, where it leads, and its label. */
/** @typedef {{ side: number, to: string, label: string, kind: string }} Portal */
export function checkSecret(pl = world.p) {
  if (!ROOMS[world.circuit.current] || !roomDef().secret) return;
  const r = roomRecord();
  if (!r.cleared || r.secretChecked) return;
  r.secretChecked = true;
  if (!r.secretUnlocked && conditionMet(world.circuit.current)) {
    r.secretUnlocked = true;
    world.state.caption =
      'Secret found: ' + SECRETS[/** @type {string} */ (roomDef().secret)].name + '. Use the purple door.';
    world.state.captionT = 5;
    floatText('SECRET FOUND', pl.x, pl.y - 48, '#d2a2ef', 1);
    audio.play('power');
  }
}
