// The House's tuning declarations as plain values: the legacy boss.* keys and defaults (Dev Mode's "boss" tab) and its
// room keys. house-tuning.ts turns them into typed keys.
import type {TuningKey, TuningSpec} from '../../tuning/tuning-api.ts';

const FIGHT = {tab: 'boss', group: 'Boss fight'} as const;
const TIMING = {tab: 'boss', group: 'Attack timing'} as const;
const ROOM = {tab: 'rooms', group: 'THE HOUSE'} as const;

export const HOUSE_BOSS_SPECS = {
  startPhase: {type: 'select', def: '1', label: 'Starting phase', ...FIGHT, when: 'New boss',
    options: {'1': '1 · Armored / twin cannons', '2': '2 · Breached / spiral + marks', '3': '3 · Meltdown / pulse + ram'},
    help: 'Choose any phase. Restart the boss for a clean test. Phase changes clear old attacks.'},
  hp: {type: 'num', def: 850, min: 3, max: 50000, step: 10, unit: 'HP', label: 'Base health', ...FIGHT,
    help: 'Multiplied by the number of players.', when: 'New boss / apply'},
  hold: {type: 'check', def: false, label: 'Hold current phase and prevent defeat', ...FIGHT},
  attacks: {type: 'check', def: true, label: 'Enable boss shots and marked strikes', ...FIGHT, when: 'New attack',
    help: 'Ram movement has a separate switch below.'},
  frequency: {type: 'num', def: 1, min: 0.1, max: 8, step: 0.1, unit: '×', label: 'Shot frequency multiplier', ...FIGHT,
    when: 'Next attack'},
  bulletSpeed: {type: 'num', def: 1, min: 0.1, max: 4, step: 0.1, unit: '×', label: 'Boss shot speed multiplier', ...FIGHT,
    when: 'New shot'},
  move: {type: 'num', def: 1, min: 0, max: 4, step: 0.1, unit: '×', label: 'Normal movement multiplier', ...FIGHT},
  adds: {type: 'check', def: true, label: 'Enable reinforcements', ...FIGHT, when: 'Next group'},
  phaseBreak: {type: 'num', def: 1.8, min: 0, max: 10, step: 0.1, unit: 's', label: 'Pause between phases', ...TIMING,
    when: 'Next phase'},
  volley: {type: 'num', def: 1.55, min: 0.15, max: 20, step: 0.05, unit: 's', label: 'Cannon volley interval', ...TIMING,
    when: 'Next volley'},
  volleyTell: {type: 'num', def: 0.52, min: 0.1, max: 5, step: 0.02, unit: 's', label: 'Cannon warning time', ...TIMING,
    when: 'Next volley'},
  spiral: {type: 'num', def: 0.24, min: 0.08, max: 5, step: 0.02, unit: 's', label: 'Spiral shot interval', ...TIMING,
    when: 'Next shot'},
  spiralTurn: {type: 'num', def: 0.86, min: 0.05, max: 4, step: 0.01, unit: 'rad/s', label: 'Spiral rotation speed', ...TIMING},
  mortar: {type: 'num', def: 4.1, min: 0.5, max: 30, step: 0.1, unit: 's', label: 'Marked strike interval', ...TIMING,
    when: 'Next strike'},
  mortarTell: {type: 'num', def: 1.5, min: 0.2, max: 10, step: 0.1, unit: 's', label: 'Marked strike warning time', ...TIMING,
    when: 'Next strike'},
  mortarRadius: {type: 'num', def: 36, min: 8, max: 100, step: 1, unit: 'units', label: 'Marked strike radius', ...TIMING,
    when: 'Next strike'},
  pulse: {type: 'num', def: 3.6, min: 0.5, max: 30, step: 0.1, unit: 's', label: 'Pulse interval', ...TIMING, when: 'Next pulse'},
  pulseTell: {type: 'num', def: 1.05, min: 0.1, max: 5, step: 0.05, unit: 's', label: 'Pulse warning time', ...TIMING,
    when: 'Next pulse'},
  ram: {type: 'check', def: true, label: 'Enable ram attack', ...TIMING},
  ramSpeed: {type: 'num', def: 510, min: 30, max: 1200, step: 10, unit: 'units/s', label: 'Ram speed', ...TIMING},
  ramTell: {type: 'num', def: 1.15, min: 0.1, max: 5, step: 0.05, unit: 's', label: 'Ram warning time', ...TIMING, when: 'Next ram'},
  ramGap: {type: 'num', def: 5.8, min: 0.5, max: 30, step: 0.1, unit: 's', label: 'Ram interval', ...TIMING, when: 'Next ram'},
  ramRest: {type: 'num', def: 1.2, min: 0.1, max: 10, step: 0.1, unit: 's', label: 'Recovery after ram', ...TIMING, when: 'Next ram'},
  // New: later phases halve warnings (the tempo); this floor keeps the phase-3 ram and pulse warnings dodgeable.
  tellFloor: {type: 'num', def: 0.45, min: 0, max: 2, step: 0.05, unit: 's', label: 'Shortest attack warning', ...TIMING,
    help: 'Later phases halve warning times, never below this (or the base time, if shorter).', when: 'Next attack'},
  addDuration: {type: 'num', def: 90, min: 0, max: 600, step: 1, unit: 's', label: 'Reinforcement duration', ...TIMING},
  addRate: {type: 'num', def: 1, min: 0.1, max: 8, step: 0.1, unit: '×', label: 'Reinforcement frequency', ...TIMING,
    when: 'Next group'},
  addCount: {type: 'num', def: 1, min: 0.25, max: 4, step: 0.25, unit: '×', label: 'Reinforcement group size multiplier',
    ...TIMING, when: 'Next group'},
} as const satisfies Record<string, TuningSpec>;

export const HOUSE_ROOM_SPECS = {
  supply: {type: 'num', def: 10, min: 0.5, max: 120, step: 0.5, unit: 's', label: 'Time between weapon supplies', ...ROOM,
    when: 'Next supply'},
  gun: {type: 'select', def: 'rocket', label: 'First weapon supply', ...ROOM, when: 'Restart room',
    options: {blaster: 'BLASTER', minigun: 'MINIGUN', flame: 'FLAME THROWER', spread: 'SPREAD SHOT', rocket: 'ROCKETS',
      laser: 'LASER', rapid: 'RAPID FIRE'}},
} as const satisfies Record<string, TuningSpec>;

// Declared by enemies, encounter and Dev Mode; The House reads them with the same defaults.
export const HOUSE_SHARED_KEYS = {
  enemyFrequency: {key: 'enemy.frequency', def: 1},
  enemyBulletSpeed: {key: 'enemy.bulletSpeed', def: 1},
  supplies: {key: 'spawn.supplies', def: true},
  spawnStop: {key: 'spawn.stop', def: false},
  freezeAI: {key: 'sim.freezeAI', def: false},
} satisfies Record<string, TuningKey<number | boolean>>;
