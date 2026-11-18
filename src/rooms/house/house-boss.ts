// The House itself: creating it, its health (scaled by team size), damage with phase boundaries, phase changes and
// its defeat. Attack timers and warnings live in boss.attacks (typed here as HouseAttacks) so views can read them.
import {atan2, clamp, lineRef, PI, type LineRef} from '../../core/core-api.ts';
import {
  announce, emit, enemyHealthFactor, explodeFx, healthScale, livingPlayers, nearestLiving, roomRecord, roomState,
  setPhase, shake, sound, spark, tune,
} from '../../sim/sim-api.ts';
import type {Boss, RoomDevAction, Sim} from '../../sim/sim-api.ts';
import {HOUSE_START_ATTACKS, HOUSE_PHASES} from './house.data.ts';
import {HOUSE_BOSS} from './house-tuning.ts';

const K = HOUSE_BOSS.keys;

// Attack timers and tells (named in house.data.ts).
export type HouseAttacks = Record<keyof typeof HOUSE_START_ATTACKS, number>;

// The room's own state (world.room while in The House).
export interface HouseRoomState { supplyT: number; killer: number }

export function houseAttacks(b: Boss): HouseAttacks { return b.attacks as HouseAttacks; }

const freshAttacks = (): HouseAttacks => ({...HOUSE_START_ATTACKS});

// The House at the north door, before it rolls in. Health is the tuned base (doubled by Roided-Up Baddies) times the
// number of players.
export function newHouseBoss(s: Sim): Boss {
  const base = tune(s, K.hp) * enemyHealthFactor(s), scale = healthScale(s);
  return {kind: 'house', x: 480, y: 71, r: 56, hp: base * scale, maxHp: base * scale, baseHp: base, hpScale: scale,
    t: 0, phase: 1, phaseT: 0, transitionT: 0, hit: 0, dead: false, deathT: 0, deathBoom: 0, attacks: freshAttacks(),
    aimLocks: [], chargeDir: {x: 0, y: 1}};
}

// Keep health in step with the team size (a player joins or leaves) and the Dev base health, keeping the fraction
// left, so phase boundaries stay where they were.
export function syncHouseHealth(s: Sim, b: Boss): void {
  const base = tune(s, K.hp) * enemyHealthFactor(s), scale = healthScale(s);
  if (base === b.baseHp && scale === b.hpScale) return;
  const ratio = b.maxHp > 0 ? b.hp / b.maxHp : 1;
  b.baseHp = base; b.hpScale = scale; b.maxHp = base * scale;
  b.hp = Math.max(0.001, b.maxHp * ratio);
}

// Health at which the current phase ends: two-thirds, one-third, then zero.
export function houseBoundary(b: Boss): number { return b.phase < 3 ? b.maxHp * (3 - b.phase) / 3 : 0; }

export function houseTakesDamage(s: Sim, b: Boss | null): b is Boss {
  return !!b && !b.dead && s.w.phase === 'boss' && b.transitionT <= 0;
}

// Damage from any source. One hit can never skip a phase, even with four players' weapons.
export function damageHouse(s: Sim, dmg: number, owner: number): void {
  const b = s.w.boss;
  if (!houseTakesDamage(s, b) || !Number.isFinite(dmg) || dmg <= 0) return;
  const before = b.hp, edge = houseBoundary(b);
  b.hp = Math.max(edge + (tune(s, K.hold) ? 0.01 : 0), b.hp - dmg);
  b.hit = 0.075;
  const amount = before - b.hp;
  if (amount > 0) emit(s, {k: 'fx', fx: 'damage', x: b.x, y: b.y - b.r, r: b.r, amount, shield: false});
  sound(s, 'hit');
  if (b.phase < 3 && b.hp <= edge + 1e-6) { enterHousePhase(s, b, b.phase + 1); return; }
  if (b.hp <= 0) defeatHouse(s, b, owner);
}

// The armour breaks: a short pause (no attacks, no damage), old shots and marks cleared, everyone protected.
export function enterHousePhase(s: Sim, b: Boss, next: number): void {
  if (b.dead || next !== b.phase + 1 || next > 3) return;
  const pause = tune(s, K.phaseBreak), a = houseAttacks(b), target = nearestLiving(s, b.x, b.y);
  b.phase = next; b.phaseT = 0; b.transitionT = pause; b.aimLocks = [];
  Object.assign(a, {tell: 0, charge: 0, recovery: 0, volleyTell: 0, coreTell: 0, shotT: next === 2 ? 1 : 0.9,
    ringT: 1.5, mortarT: 2.8, chargeT: 3.8, damageFxT: 0});
  a.sweepAngle = (target ? atan2(target.y - b.y, target.x - b.x) : 0) + PI / 2;
  s.w.shots.length = 0; s.w.hazards.length = 0;
  for (const p of livingPlayers(s)) p.invuln = Math.max(p.invuln, pause + 0.35);
  const info = HOUSE_PHASES[next - 1] ?? HOUSE_PHASES[0];
  explodeFx(s, b.x - 36, b.y - 24, 38, info.blast, true);
  explodeFx(s, b.x + 34, b.y + 17, 29, '#f4cf61', true);
  shake(s, 7);
  housePhaseBanner(s, next, info.voice, Math.max(1.2, pause), true);
  sound(s, 'warning');
}

// How much Health the most-hurt connected player is missing, kept for the secret before the jackpot can give HP.
export function recordHurtAtDefeat(s: Sim): number {
  let hurt = 0;
  for (const p of s.w.players) if (p.connected) hurt = Math.max(hurt, p.maxHp - Math.max(0, p.hp));
  s.w.team.hurtAtDefeat = hurt;
  roomRecord(s).extra.hurtAtDefeat = hurt;
  return hurt;
}

// Health reached zero: the death sequence starts. Everything hostile goes, and player shots are cleared so none hang
// in the air while the step skips bullets.
export function defeatHouse(s: Sim, b: Boss, owner: number): void {
  const w = s.w, a = houseAttacks(b);
  b.hp = 0; b.dead = true; b.deathT = 0; b.deathBoom = 0; b.transitionT = 0; b.aimLocks = [];
  a.tell = 0; a.charge = 0; a.coreTell = 0; a.volleyTell = 0;
  setPhase(s, 'bossDeath');
  recordHurtAtDefeat(s);
  roomState<HouseRoomState>(s).killer = owner;
  for (const e of w.enemies) { e.dead = true; spark(s, e.x, e.y, '#a4b68b', 5, 110); }
  w.enemies.length = 0; w.shots.length = 0; w.hazards.length = 0; w.bullets.length = 0;
  for (const p of livingPlayers(s)) p.invuln = Math.max(p.invuln, 30);
  announce(s, lineRef('room.house.down.title'), lineRef('room.house.down.caption'), 'win', 3.5);
  emit(s, {k: 'crowd'});
  shake(s, 12);
}

// Dev Mode: jump straight into a phase with that phase's share of health, a clean slate and the clock restarted.
export function setHousePhase(s: Sim, phase: number): void {
  const b = s.w.boss;
  if (!b || b.dead) return;
  const n = clamp(Math.round(phase) || 1, 1, 3);
  Object.assign(b, {phase: n, hp: b.maxHp * (4 - n) / 3, x: 480, y: 178, t: 0, phaseT: 0, transitionT: 0,
    aimLocks: [], attacks: {...freshAttacks(), shotT: 0.8, ringT: 1.5, mortarT: 2.8, chargeT: 3.8}});
  setPhase(s, 'boss');
  housePhaseBanner(s, n, '', 2, true);       // replaces a stale MEET THE HOUSE or phase banner
  s.w.shots.length = 0; s.w.hazards.length = 0;
}

// Dev Mode's boss tools send these ids; they replace the shared actions of the same name while in The House.
export const HOUSE_DEV_ACTIONS: readonly RoomDevAction[] = [
  {id: 'phase', label: 'Set boss phase', run: (s: Sim, arg = '') => // lines-ok Dev Mode
    setHousePhase(s, Number(arg) || Number(tune(s, K.startPhase)))},
  {id: 'finishRoom', label: 'Defeat The House', run: (s: Sim) => { // lines-ok Dev Mode
    const b = s.w.boss;
    if (b && !b.dead) defeatHouse(s, b, 0);
  }},
];

// A phase's banner: "PHASE n / TITLE", its caption, and the phase's hint (or, as the fight starts, the secret's
// rule) as the lower third.
export function housePhaseBanner(s: Sim, phase: number, voice: string, seconds: number, hint: boolean): void {
  const n = Math.max(1, Math.min(3, phase)), at = (part: string): LineRef => lineRef(`room.house.phase_${n}.${part}`);
  announce(s, lineRef('room.house.phase_title', {phase, title: at('title')}), at('caption'), voice, seconds,
    hint ? at('hint') : lineRef('room.house.secret_sub'));
}
