// TILT state shapes (room, player, enemy: plain data in world.room, player.room, enemy.room) and the small helpers
// every TILT file shares: state access, notices and seeded presentation bursts.
import type {LineRef} from '../../core/core-api.ts';
import {
  a11y, emit, enemyRoom, playerRoom, roomState, tune, type Enemy, type Player, type Sim,
} from '../../sim/sim-api.ts';
import {TILT_KEYS as K} from './tilt-tuning.ts';

export type TiltStage = 'banks' | 'multiball' | 'boss' | 'clear';

export interface TiltBall {
  id: number; x: number; y: number; vx: number; vy: number;
  charge: number;     // 0..3: bonus damage; charged balls (>= 1) can't be stolen
  mask: number;       // bumpers hit since the last circuit (bits 0-2)
  circuits: number;   // completed bumper circuits on this ball
  owner: number;      // pid credited for the ball's damage and score
  held: number;       // holder's pid, or -1
  holdT: number; holdMax: number; // seconds before the automatic launch, of the hold's full length
  aim: number;        // a held ball's launch direction (aim assist applied), for the preview line
  bumpCD: number;     // bumper scoring cooldown
  hitCD: number; lastHit: number; // damage cooldown against the enemy last hit
  dead: boolean;
}

export interface TiltAssault {
  wave: number; waveSize: number; left: number; totalSpawned: number; pulse: number; gap: number; breakT: number;
  done: boolean;
}

export interface TiltState {
  time: number; stage: TiltStage;
  targets: boolean[]; banks: boolean[];
  balls: TiltBall[]; serial: number;
  serveT: number; supplyT: number; multiT: number;
  heat: number; lockT: number; flipper: number; perLaunch: number; trails: boolean;
  drains: number; overheats: number; combo: number; comboT: number;
  notice: LineRef | null; noticeT: number; hintT: number;
  assault: TiltAssault;
  bossAssault: {phase: number; left: number; gap: number} | null;
  spawnStopped: boolean;           // Dev Mode: no more arrivals
  opened: boolean;                 // the opening banner has run (after the rule card, which clears banners)
  bounces: Record<string, number>; // player bullet id -> wall and bumper bounces
}

export interface TiltPlayer { magnetCD: number }

// age: seconds alive; phase 1-3, open, warm (core about to open), pause (phase break): the Engine;
// carry, owner: a thief holding a stolen ball and whose it was; attack: the Engine's volley count.
export interface TiltEnemy {
  age: number; phase: number; open: boolean; warm: boolean; pause: number; carry: boolean; owner: number;
  attack: number;
}

export const TILT_BALL_R = 10;
export const TILT_ENGINE = 'tEngine';

export function newAssault(s: Sim, done: boolean): TiltAssault {
  const size = Math.round(tune(s, K.waveSize));
  return {wave: 1, waveSize: size, left: done ? 0 : size, totalSpawned: 0, pulse: 0, gap: 1, breakT: 0, done};
}

export function newTiltState(s: Sim, returning: boolean): TiltState {
  return {time: 0, stage: returning ? 'clear' : 'banks', targets: Array(9).fill(returning),
    banks: [returning, returning, returning], balls: [], serial: 0, serveT: 0.8, supplyT: 13, multiT: 0,
    heat: 0, lockT: 0, flipper: 0, perLaunch: tune(s, K.heatPerLaunch), trails: tune(s, K.trails), drains: 0,
    overheats: 0, combo: 0, comboT: 0, notice: null, noticeT: 0, hintT: 0,
    assault: newAssault(s, returning), bossAssault: null, spawnStopped: false, opened: returning,
    bounces: {}};
}

export function newTiltEnemy(): TiltEnemy {
  return {age: 0, phase: 1, open: false, warm: false, pause: 0, carry: false, owner: 0, attack: 0};
}

export const tiltOf = (s: Sim): TiltState | null => (s.room?.id === 'tilt' ? roomState<TiltState>(s) : null);
export const pinOf = (p: Player): TiltPlayer => playerRoom<TiltPlayer>(p) ?? {magnetCD: 0};
export const tenemy = (e: Enemy): TiltEnemy => enemyRoom<TiltEnemy>(e);
export const liveEngine = (s: Sim): Enemy | undefined => s.w.enemies.find(e => e.type === TILT_ENGINE && !e.dead);

// A table notice: the dot-matrix display shows it; screen readers hear it (only its player, when one is given).
export function tNotice(s: Sim, t: TiltState, text: LineRef, seconds = 3, pid?: number): void {
  t.notice = text;
  t.noticeT = seconds;
  a11y(s, text, pid);
}

// A particle burst drawn by the view; the seed makes it look the same on every screen.
export function tBurst(s: Sim, x: number, y: number, color: string, power = 1, name = 'burst', a = power): void {
  const seed = (s.w.tick * 7919 + Math.round(x) * 31 + Math.round(y)) | 0;
  emit(s, {k: 'fx', fx: 'room', name, x, y, seed, a, b: tune(s, K.particles), color});
}
