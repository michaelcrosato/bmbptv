// TILT / The Million-Dollar Machine: the room's plain data. Table layout, enemy specs, text, catalogue rows, guide,
// rule card, practice loadouts and tuning declarations. Legacy source: game.js 5163-5427 and 7490-7587.
import type {RoomEntry} from '../../content/content-api.ts';
import type {PracticeLoadout, RoomGuide, RuleCard} from '../../sim/sim-api.ts';

// [hp, speed, radius, score value].
export const TILT_SPECS = {
  tMite: [2, 59, 11, 180], tSentry: [4, 24, 14, 360], tThief: [5, 72, 13, 500], tEngine: [300, 0, 37, 12000],
} as const;
export const TILT_NAMES = {tMite: 'Coil mite', tSentry: 'Bank-shot sentry', tThief: 'Ball thief', tEngine: 'The Tilt Engine'};

export const TILT_BUMPERS = [{x: 340, y: 226}, {x: 620, y: 226}, {x: 480, y: 315}] as const;
export const TILT_TARGETS = [
  {x: 150, y: 146, bank: 0, l: 'P'}, {x: 150, y: 211, bank: 0, l: 'W'}, {x: 150, y: 276, bank: 0, l: 'R'},
  {x: 423, y: 103, bank: 1, l: 'C'}, {x: 480, y: 103, bank: 1, l: 'A'}, {x: 537, y: 103, bank: 1, l: '$'},
  {x: 810, y: 146, bank: 2, l: 'A'}, {x: 810, y: 211, bank: 2, l: 'I'}, {x: 810, y: 276, bank: 2, l: 'M'},
] as const;
// Bank and bumper colours, by index.
export const TILT_COLORS = ['#f3b857', '#78ead3', '#ec8b94'] as const;
export const TILT_BANK_LABELS = [{text: 'POWER', x: 151, y: 315}, {text: 'CASH', x: 480, y: 136}, {text: 'AIM', x: 810, y: 315}];
export const TILT_BANK_PRIZES = ['spread', 'shield', 'invulnerability'] as const;
export const TILT_ASSAULT_NAMES = ['COIL RUSH', 'HOUSE RAID', 'JACKPOT RIOT'] as const;

// Player-facing text. Notices go to the table's dot-matrix display and the screen-reader status.
export const TILT_TEXT = {
  start: 'SHOOT STEEL BALLS / T: CATCH + LAUNCH',
  tilt: 'TILT! / MAGNET COOLING / KEEP SHOOTING',
  auto: 'AUTO LAUNCH / MAGNET READY',
  launched: 'BALL LAUNCHED / BANK A SHOT',
  cooling: 'MAGNET COOLING / ',
  closer: 'MOVE CLOSER TO A STEEL BALL',
  held: 'BALL HELD / AIM / T TO LAUNCH',
  banks: ['POWER BANK / BALL DAMAGE UP', 'CASH BANK / BUMPER PAYOUT DOUBLED', 'AIM BANK / MAGNET RANGE UP'],
  multiball: 'MULTIBALL / DOUBLE BUMPER PAYOUTS',
  jackpot: 'JACKPOT! / TAKE ONE GIFT / USE A DOOR',
  stolen: 'BALL STOLEN / A NEW BALL IS ON ITS WAY',
  lost: 'BALL LOST / FREE REPLACEMENT INCOMING',
  circuit: ' ON THIS BALL / KEEP IT ALIVE',
  thief: 'BALL THIEF / SHOOT IT TO RELEASE THE BALL',
  assaultsClear: 'ASSAULTS CLEAR / FINISH THE TARGET BANKS',
  finishAssaults: 'BANKS CLEAR / FINISH THE ASSAULTS',
  targetDown: 'TARGET DOWN',
  closed: 'SHUTTERS CLOSED',
  useBall: 'USE A STEEL BALL',
  ballsBreak: 'STEEL BALLS BREAK TARGETS',
  openTitle: 'TILT / COIL RUSH', openText: 'Clear three assaults. Break the target banks.',
  multiTitle: 'MULTIBALL!', multiSub: 'SHOOT / CATCH / BANK / CASH',
  multiText: 'Three target banks are down. Keep the balls alive. The machine is waking up.',
  engineTitle: 'THE TILT ENGINE', engineSub: 'WATCH THE CORE / CHARGE BALLS ON BUMPERS',
  engineText: 'Launch steel balls into the core when its shutters open. Normal gunfire cannot break its armor.',
  phase2: 'Watch the red shot fans. Keep a ball ready for the open core.', phase2Sub: 'OVERDRIVE',
  phase3: 'The core pulls steel balls inward. Use its pull to set up a shot.', phase3Sub: 'MAGNETIC MELTDOWN',
  hintClosed: 'CATCH A BALL / WAIT FOR OPEN CORE', hintOpen: 'CORE OPEN / LAUNCH A STEEL BALL',
  prompt: 'T / Y: CATCH BALL → AIM → T / Y: LAUNCH', promptHeld: 'AIM → T / Y: LAUNCH',
  promptLocked: 'TILT! MAGNET COOLING · KEEP SHOOTING',
  secret: ' CIRCUITS ON ONE BALL / ', secretClean: 'NO DRAINS OR OVERHEATS', secretDrained: 'A BALL DRAINED',
  secretTilted: 'THE MACHINE TILTED',
};

const CLUE = 'Finish with 3 complete bumper circuits on one ball, no drains or overheats, at most 3 hits, no lives lost or wipes.';

export const TILT_ENTRY: RoomEntry = {
  id: 'tilt', name: 'TILT / THE MILLION-DOLLAR MACHINE', short: 'TILT', tier: 3, theme: 'tilt', kind: 'themed',
  color: '#edc48b', map: [350, 334], links: [], parent: null, secret: 'coinreturn',
  challenge: 'Clear three enemy assaults and break all nine targets. Then defeat all three Tilt Engine phases. ' +
    'Steel balls damage the open core.',
  spawn: 'Coil mites, bank-shot sentries, ball thieves and studio raiders in three assaults, then the Tilt Engine',
  gun: 'rapid', doors: [], count: 0, vehicles: {}, hazard: null, rule: {maxHits: 3, seconds: 0, clue: CLUE},
};

export const TILT_SECRET_ROOM: RoomEntry = {
  id: 'coinreturn', name: 'THE COIN RETURN', short: 'COIN RETURN', tier: 0, theme: 'vault', kind: 'secretBonus',
  color: '#f1ce8d', map: [0, 0], links: [], parent: 'tilt', secret: null,
  challenge: 'A hidden payout tray. Collect the gold before the timer ends.', spawn: 'No enemies · 12-second gold sweep',
  gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const TILT_GUIDE: RoomGuide = {
  title: 'TILT', subtitle: 'Steel balls + target banks',
  intro: 'Turn the pinball room against the enemy. Use steel balls to break targets and damage the Tilt Engine.',
  sections: [
    {heading: 'MOVE THE BALLS', lines: ['Shoot a steel ball to move it. Use the magnet to catch a ball, aim, then launch it.']},
    {heading: 'BREAK THE TARGETS', lines: ['Clear three enemy assaults and destroy all nine targets. Keep moving between the target banks.']},
    {heading: 'STOP THE ENGINE', lines: ['Defeat all three Tilt Engine phases. Steel balls can damage its open core.']},
  ],
  controls: [
    ['T / GAMEPAD Y / MAGNET', 'Catch a nearby ball. Aim, then use the same action to LAUNCH.'],
    ['HEAT', 'Quick launches heat the magnet. Four in a row tilt the machine.'],
    ['PERKS', 'Starting perks are disabled in themed rooms; earned sponsor stats stay active.'],
    ['MOVE AND FIRE', 'Your normal move and fire controls stay the same.'],
  ],
  practiceLabel: 'START PRACTICE',
};

export const TILT_RULE_CARD: RuleCard = {
  title: 'CATCH. AIM. LAUNCH.',
  lines: ['T: catch a nearby steel ball.', 'Aim, then T again to launch.', 'Balls break targets and the open core.'],
  tip: 'Four quick launches tilt the machine.',
};

export const TILT_PRACTICE: readonly PracticeLoadout[] = [
  {id: 'table', label: 'FULL TABLE', detail: 'Assaults, target banks, multiball and the Engine', health: 5, weapon: 'blaster'},
  {id: 'engine', label: 'TILT ENGINE', detail: 'Start at the boss with two balls in play', health: 5, weapon: 'blaster'},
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
