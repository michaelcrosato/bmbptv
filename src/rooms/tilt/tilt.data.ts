// TILT / The Million-Dollar Machine: the room's plain data. Table layout, enemy specs, catalogue rows, guide, rule
// card, practice loadouts and tuning declarations; the words are in tilt.lines.data.ts. Legacy source: game.js
// 5163-5427 and 7490-7587.
// lines-ok-file: the strings left here are ids, colours, the targets' painted letters, Dev Mode test-action names and
// tuning labels (developer text).
import type {RoomEntry} from '../../content/content-api.ts';
import type {PracticeLoadout, RoomGuide, RuleCard} from '../../sim/sim-api.ts';

// [hp, speed, radius, score value].
export const TILT_SPECS = {
  tMite: [2, 59, 11, 180], tSentry: [4, 24, 14, 360], tThief: [5, 72, 13, 500], tEngine: [300, 0, 37, 12000],
} as const;
// Enemy names for Dev Mode's spawn list.
export const TILT_NAMES = {tMite: {id: 'enemy.tmite.name'}, tSentry: {id: 'enemy.tsentry.name'},
  tThief: {id: 'enemy.tthief.name'}, tEngine: {id: 'enemy.tengine.name'}} as const;

export const TILT_BUMPERS = [{x: 340, y: 226}, {x: 620, y: 226}, {x: 480, y: 315}] as const;
export const TILT_TARGETS = [
  {x: 150, y: 146, bank: 0, l: 'P'}, {x: 150, y: 211, bank: 0, l: 'W'}, {x: 150, y: 276, bank: 0, l: 'R'},
  {x: 423, y: 103, bank: 1, l: 'C'}, {x: 480, y: 103, bank: 1, l: 'A'}, {x: 537, y: 103, bank: 1, l: '$'},
  {x: 810, y: 146, bank: 2, l: 'A'}, {x: 810, y: 211, bank: 2, l: 'I'}, {x: 810, y: 276, bank: 2, l: 'M'},
] as const;
// Bank and bumper colours, by index.
export const TILT_COLORS = ['#f3b857', '#78ead3', '#ec8b94'] as const;
// Where each bank's name (room.tilt.view.bank_<n>) is painted.
export const TILT_BANK_LABELS = [{x: 151, y: 315}, {x: 480, y: 136}, {x: 810, y: 315}] as const;
export const TILT_BANK_PRIZES = ['spread', 'shield', 'invulnerability'] as const;

export const TILT_ENTRY: RoomEntry = {
  id: 'tilt', tier: 3, theme: 'tilt', kind: 'themed', color: '#edc48b', map: [350, 334], links: [], parent: null,
  secret: 'coinreturn', gun: 'rapid', doors: [], count: 0, vehicles: {}, hazard: null, rule: {maxHits: 3, seconds: 0},
};

export const TILT_SECRET_ROOM: RoomEntry = {
  id: 'coinreturn', tier: 0, theme: 'vault', kind: 'secretBonus', color: '#f1ce8d', map: [0, 0], links: [],
  parent: 'tilt', secret: null, gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const TILT_GUIDE: RoomGuide = {
  title: {id: 'room.tilt.short'}, subtitle: {id: 'room.tilt.guide.kind'}, intro: {id: 'room.tilt.guide.intro'},
  sections: [
    {heading: {id: 'room.tilt.guide.rule_1'}, lines: [{id: 'room.tilt.guide.rule_1_text'}]},
    {heading: {id: 'room.tilt.guide.rule_2'}, lines: [{id: 'room.tilt.guide.rule_2_text'}]},
    {heading: {id: 'room.tilt.guide.rule_3'}, lines: [{id: 'room.tilt.guide.rule_3_text'}]},
  ],
  controls: [
    [{id: 'room.tilt.guide.magnet'}, {id: 'room.tilt.guide.magnet_text'}],
    [{id: 'room.tilt.guide.heat'}, {id: 'room.tilt.guide.heat_text'}],
    [{id: 'room.tilt.guide.perks'}, {id: 'room.tilt.guide.perks_text'}],
    [{id: 'room.tilt.guide.move'}, {id: 'room.tilt.guide.move_text'}],
  ],
  practiceLabel: {id: 'rooms.guide.start'},
};

export const TILT_RULE_CARD: RuleCard = {
  title: {id: 'room.tilt.card.title'},
  lines: [{id: 'room.tilt.card.step_1'}, {id: 'room.tilt.card.step_2'}, {id: 'room.tilt.card.step_3'}],
  tip: {id: 'room.tilt.card.tip'},
};

export const TILT_PRACTICE: readonly PracticeLoadout[] = [
  {id: 'table', label: {id: 'room.tilt.practice.table'}, detail: {id: 'room.tilt.practice.table_detail'}, health: 5,
    weapon: 'blaster'},
  {id: 'engine', label: {id: 'room.tilt.practice.engine'}, detail: {id: 'room.tilt.practice.engine_detail'}, health: 5,
    weapon: 'blaster'},
];

// Dev Mode test actions. The tilt-* ids are the room's own; finishRoom, endArrivals, clearEnemies and phase replace the
// shared actions of the same id in this room.
export const TILT_DEV_LABELS = {
  'tilt-ball': 'SERVE A BALL', 'tilt-magnet': 'CATCH / LAUNCH', 'tilt-banks': 'CLEAR TARGET BANKS',
  'tilt-boss': 'JUMP TO ENGINE', 'tilt-cool': 'COOL MAGNET', 'tilt-tilt': 'TRIGGER TILT', 'tilt-clearBalls': 'CLEAR STEEL BALLS',
  finishRoom: 'COMPLETE ROOM', endArrivals: 'END ARRIVALS', clearEnemies: 'CLEAR ENEMIES (KEEP THE ENGINE)',
  phase: 'ENGINE PHASE',
};

const START = {tab: 'tilt', group: 'The Million-Dollar Machine'} as const;
const PHYS = {tab: 'tilt', group: 'Steel balls and magnet'} as const;
const RISK = {tab: 'tilt', group: 'Heat, payouts and the Engine'} as const;
// Tuning declarations, prefix "tilt." (legacy key names).
export const TILT_TUNING_SPECS = {
  startStage: {type: 'select', def: 'banks', options: {banks: 'Target banks', multiball: 'Multiball', boss: 'The Tilt Engine'},
    label: 'Start stage', ...START, when: 'Next room',
    help: 'Local room tests. Steel balls break targets and the exposed boss core. Player shots steer balls.'},
  enemyCap: {type: 'num', def: 120, min: 0, max: 140, step: 1, unit: 'enemies', label: 'Maximum active table enemies', ...START, when: 'Next arrival'},
  spawnGap: {type: 'num', def: 3.4, min: 0.5, max: 30, step: 0.1, unit: 's', label: 'Time between assault groups', ...START, when: 'Next arrival'},
  supplyGap: {type: 'num', def: 18, min: 2, max: 60, step: 1, unit: 's', label: 'Time between protection drops', ...START, when: 'Next drop'},
  groupSize: {type: 'num', def: 20, min: 1, max: 30, step: 1, unit: 'enemies', label: 'Enemies per assault group', ...START, when: 'Next group',
    help: 'Original rate: 1 every 3.4 seconds. Default: 20 every 3.4 seconds. Active cap limits simultaneous enemies.'},
  waveSize: {type: 'num', def: 192, min: 20, max: 600, step: 1, unit: 'enemies', label: 'Enemies in each assault', ...START, when: 'Next room'},
  waveMix: {type: 'select', def: 'mixed', options: {mixed: 'Pinball / studio / mixed', pinball: 'Pinball enemies only'},
    label: 'Assault enemy mix', ...START, when: 'Next group'},
  waveBreak: {type: 'num', def: 3, min: 0, max: 10, step: 0.5, unit: 's', label: 'Pause between assaults', ...START, when: 'Next assault'},
  bossAdds: {type: 'num', def: 29, min: 0, max: 100, step: 1, unit: 'enemies', label: 'Boss reinforcements per phase', ...START, when: 'Next phase'},
  gravity: {type: 'num', def: 78, min: 0, max: 300, step: 5, unit: 'units/s²', label: 'Ball pull toward return', ...PHYS,
    help: 'Physics uses fixed steps and speed limits. The ball return cannot take a player life.'},
  launchSpeed: {type: 'num', def: 530, min: 150, max: 1000, step: 10, unit: 'units/s',
    label: 'Launch speed (also serves and flippers)', ...PHYS, when: 'Next launch'},
  maxSpeed: {type: 'num', def: 690, min: 200, max: 1400, step: 10, unit: 'units/s', label: 'Maximum ball speed', ...PHYS},
  shotImpulse: {type: 'num', def: 140, min: 20, max: 500, step: 10, unit: 'units/s',
    label: 'Push from player shots (minigun x0.55)', ...PHYS, when: 'Next shot'},
  bumperKick: {type: 'num', def: 105, min: 0, max: 400, step: 5, unit: 'units/s', label: 'Push from bumpers', ...PHYS, when: 'Next bounce'},
  ballDamage: {type: 'num', def: 7, min: 1, max: 100, step: 1, unit: 'HP', label: 'Base steel ball damage', ...PHYS, when: 'Next hit'},
  ballCap: {type: 'num', def: 5, min: 1, max: 8, step: 1, unit: 'balls', label: 'Maximum steel balls', ...PHYS, when: 'Next serve'},
  serveGap: {type: 'num', def: 2, min: 0.2, max: 10, step: 0.1, unit: 's', label: 'Ball replacement interval', ...PHYS, when: 'Next serve'},
  magnetRange: {type: 'num', def: 185, min: 50, max: 1000, step: 5, unit: 'units', label: 'Magnet catch range', ...PHYS, when: 'Next catch'},
  holdSeconds: {type: 'num', def: 4, min: 1, max: 20, step: 0.5, unit: 's', label: 'Time before automatic launch', ...PHYS, when: 'Next catch'},
  aimAssist: {type: 'check', def: true, label: 'Small target aim correction', ...PHYS},
  shotBounces: {type: 'num', def: 2, min: 0, max: 8, step: 1, unit: 'bounces', label: 'Player shot bounces', ...PHYS, when: 'Next bounce'},
  heatPerLaunch: {type: 'num', def: 28, min: 0, max: 100, step: 1, unit: '%', label: 'Heat per magnet launch', ...RISK, when: 'Next launch',
    help: 'Heat disables the magnet and return paddles. It does not remove player control. Automatic launches add no heat.'},
  heatCool: {type: 'num', def: 9, min: 1, max: 50, step: 1, unit: '%/s', label: 'Heat removed per second', ...RISK},
  lockSeconds: {type: 'num', def: 3.5, min: 0.5, max: 15, step: 0.5, unit: 's', label: 'Tilt lock duration', ...RISK, when: 'Next tilt'},
  multiballSeconds: {type: 'num', def: 12, min: 1, max: 90, step: 1, unit: 's', label: 'Multiball length', ...RISK, when: 'Next multiball'},
  bossCycle: {type: 'num', def: 6.4, min: 2, max: 20, step: 0.1, unit: 's', label: 'Boss shutter cycle', ...RISK},
  bossOpen: {type: 'num', def: 3.4, min: 1, max: 20, step: 0.1, unit: 's', label: 'Boss open time in each cycle', ...RISK},
  bossFireGap: {type: 'num', def: 1.65, min: 0.5, max: 12, step: 0.1, unit: 's', label: 'Boss shot interval', ...RISK, when: 'Next attack'},
  sentryGap: {type: 'num', def: 3.2, min: 0.5, max: 12, step: 0.1, unit: 's', label: 'Sentry shot interval', ...RISK, when: 'Next attack'},
  enemyShotSpeed: {type: 'num', def: 125, min: 40, max: 500, step: 5, unit: 'units/s', label: 'Sentry shot speed', ...RISK, when: 'Next shot'},
  holdBoss: {type: 'check', def: false, label: 'Do not defeat the final boss phase', ...RISK},
  bankValue: {type: 'num', def: 1500, min: 0, max: 50000, step: 100, unit: 'cash', label: 'Cash per completed target bank', ...RISK, when: 'Next bank'},
  jackpot: {type: 'num', def: 15000, min: 0, max: 100000, step: 500, unit: 'cash', label: 'Room jackpot', ...RISK, when: 'Room clear'},
  particles: {type: 'num', def: 1, min: 0, max: 3, step: 0.1, unit: '×', label: 'Table particle count', ...RISK, when: 'Next burst'},
  trails: {type: 'check', def: true, label: 'Steel ball trails', ...RISK},
} as const;

// Keys with shared names this room declares so Dev Mode can set them: the first weapon supply (room.tilt.gun) and The
// Coin Return's timer (room.coinreturn.bonus). The prize room code reads the timer.
export const TILT_GUN_SPEC = {
  gun: {type: 'select', def: 'rapid', label: 'First weapon supply', tab: 'rooms', group: 'TILT / THE MILLION-DOLLAR MACHINE',
    when: 'Restart room',
    options: {spread: 'Spread shot', rapid: 'Rapid fire', rocket: 'Rockets', laser: 'Laser', minigun: 'Minigun', flame: 'Flame thrower'}},
} as const;
export const COIN_RETURN_SPEC = {
  bonus: {type: 'num', def: 12, min: 1, max: 300, step: 1, unit: 's', label: 'Prize room timer', tab: 'rooms',
    group: 'THE COIN RETURN', when: 'Restart room'},
} as const;
// The table enemies that fire (Dev Mode's per-type shot frequency and speed).
export const TILT_SHOOTERS = ['tSentry', 'tEngine'] as const;
