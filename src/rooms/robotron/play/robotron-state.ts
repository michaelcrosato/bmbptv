// Robotron's three state shapes (room, per enemy, per player), their starting values and limits. Plain JSON data:
// it hashes, saves, replays and travels to co-op guests as it is. EMP stock, charge and overdrive are room-wide, so
// players share them in co-op; humans, conversion and the EMP are decided by whoever runs the World (the host).
import type {LineRef} from '../../../core/core-api.ts';
import {enemyRoom, roomState, type Enemy, type Sim} from '../../../sim/sim-api.ts';
import {ROB_SPECS} from '../robotron.data.ts';

export type RobHumanStatus = 'alive' | 'saved' | 'lost' | 'converted' | 'missed';
export type RobStage = 'wave' | 'rescue' | 'clear';
export type RobType = keyof typeof ROB_SPECS;

export interface RobHuman {
  id: number; x: number; y: number; style: number; status: RobHumanStatus;
  angle: number; turnT: number; walk: number;
  captor: number;              // the id of the Brain converting this human, or 0
  progress: number;            // conversion, 0..1
  safeT: number;               // seconds Hulks leave a new or freed human alone
}

// One finished wave, for the summary and the secret.
export interface RobWaveRow {
  wave: number; saved: number; lost: number; missed: number; converted: number; total: number;
}

export interface RobotronState {
  stage: RobStage;
  wave: number;                // 1..5
  time: number;
  ready: number;               // wave warm-up: robots, firing and the EMP wait while it counts down
  breakT: number;              // the rescue window between waves
  humans: RobHuman[];          // this wave's humans (every status), reset each wave
  serial: number;
  rescued: number; lost: number; missed: number; converted: number; recovered: number; total: number;
  chain: number; bestChain: number;   // rescues in a row: the value rises to x5
  waveSaved: number; waveLost: number; waveConverted: number; waveTotal: number;
  history: RobWaveRow[];
  emp: number; charge: number; empCD: number; empUsed: number;
  overdrive: number;           // seconds of faster fire for any gun
  supplyT: number;
  notice: LineRef | null; noticeT: number; noticeMax: number;
  shotDown: number;
  spawnStopped: boolean;       // Dev Mode "end arrivals": factories stop building
  clean: boolean;              // the five waves were played in order, untouched by Dev actions (the secret needs it)
  bannerDue: boolean;          // show the wave banner on the first step after the rule card
  shells: {id: number; n: number}[]; // bounces per live tank shell
  // Presentation settings copied from tuning each step, so every screen draws the same.
  look: {glow: boolean; particles: number; particleCap: number; factoryLimit: number};
}

export interface RobotronEnemy {
  age: number; stun: number;
  dx: number; dy: number;      // Hulk knockback velocity
  made: number; spawnT: number; // factory children built, time to the next
  target: number;              // the human a Hulk or Brain is after (id, 0 for none)
  human: number;               // a Prog's converted human (id, 0 for none)
  warm: number;                // the warm-up this robot started with (for its spawn box)
}

export interface RobotronPlayer { rescues: number }  // humans this player has saved in the room

export const ROB_LIMITS = {humans: 60, waveHumans: 40, history: 12, shells: 160, shots: 150} as const;

export function newRobotronState(emp: number): RobotronState {
  return {stage: 'wave', wave: 1, time: 0, ready: 0, breakT: 0, humans: [], serial: 0, rescued: 0, lost: 0, missed: 0,
    converted: 0, recovered: 0, total: 0, chain: 0, bestChain: 0, waveSaved: 0, waveLost: 0, waveConverted: 0,
    waveTotal: 0, history: [], emp, charge: 0, empCD: 0, empUsed: 0, overdrive: 0, supplyT: 12, notice: null,
      noticeT: 0,
    noticeMax: 1, shotDown: 0, spawnStopped: false, clean: true, bannerDue: false, shells: [],
    look: {glow: true, particles: 1, particleCap: 650, factoryLimit: 4}};
}

export function newRobotronEnemy(spawnT: number): RobotronEnemy {
  return {age: 0, stun: 0, dx: 0, dy: 0, made: 0, spawnT, target: 0, human: 0, warm: 1.2};
}

export function newRobotronPlayer(): RobotronPlayer { return {rescues: 0}; }

export function isRobType(type: string): type is RobType { return Object.hasOwn(ROB_SPECS, type); }

// The room state, or null when another room is active.
export function robState(s: Sim): RobotronState | null {
  return s.room?.id === 'robotron' && s.w.room ? roomState<RobotronState>(s) : null;
}

// A robot's own part; foreign enemies (Dev Mode spawns) get one too, from initEnemy.
export function robEnemy(e: Enemy): RobotronEnemy {
  const m = enemyRoom<RobotronEnemy | null>(e);
  if (m) return m;
  const fresh = newRobotronEnemy(4);
  e.room = fresh;
  return fresh;
}
