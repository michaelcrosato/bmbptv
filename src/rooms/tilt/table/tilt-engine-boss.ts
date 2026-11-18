// The Tilt Engine: shutters that open on a cycle, sway, aimed fans and rotating rings, floor marks, the phase-3
// magnetic pull, and armour that only a steel ball can hurt, and only while the core is open.
import {atan2, clamp, lineRef, pushCapped, sin, TAU} from '../../../core/core-api.ts';
import {
  announce, BOUNDS, creditEnemy, emit, floatText, livingPlayers, nearestLiving, nextId, sound, tune, type Enemy,
  type Sim,
} from '../../../sim/sim-api.ts';
import {TILT_ENGINE, tBurst, tenemy, type TiltEnemy, type TiltState} from '../tilt-state.ts';
import {tiltShot} from './tilt-enemies.ts';
import {finish} from './tilt-table.ts';
import {TILT_KEYS as K, TILT_SHARED as SK} from '../tilt-tuning.ts';

export function updateEngine(s: Sim, t: TiltState, e: Enemy): void {
  const er = tenemy(e), dt = s.dt;
  if (e.spawn > 0 || tune(s, SK.freezeAI)) return;
  er.pause = Math.max(0, er.pause - dt);
  if (er.pause > 0) return;
  er.age += dt;
  const phase = er.phase, cycle = Math.max(2, tune(s, K.bossCycle) - (phase - 1) * 0.6);
  const open = Math.min(cycle - 0.7, tune(s, K.bossOpen) - (phase - 1) * 0.25), into = er.age % cycle;
  er.open = into >= cycle - open;
  er.warm = !er.open && into >= cycle - open - 0.5; // the core glows half a second before it opens
  if (!er.open && phase > 1) {
    const to = 480 + sin(er.age * 0.65) * (phase === 3 ? 145 : 80);
    e.x += clamp(to - e.x, -140 * dt, 140 * dt);
  }
  e.shootT -= dt * tune(s, SK.frequency) * tune(s, SK.engineFrequency);
  const p = nearestLiving(s, e.x, e.y);
  if (e.shootT <= 0.7 && e.tell <= 0 && p) { e.aim = atan2(p.y - e.y, p.x - e.x); e.tell = 0.7; }
  e.tell = Math.max(0, Math.min(e.tell, e.shootT));
  if (e.shootT <= 0) volley(s, e, er);
  if (phase !== 3 || er.open) return;
  for (const b of t.balls) {
    if (b.held >= 0) continue;
    const dx = e.x - b.x, dy = e.y - b.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    b.vx += dx / d * 155 * dt; b.vy += dy / d * 155 * dt;
  }
}

// Phase 1 fires a bouncing aimed fan; later phases alternate a wider fan with a rotating ring that has two gaps,
// and drop a floor mark under every living player.
function volley(s: Sim, e: Enemy, er: TiltEnemy): void {
  const phase = er.phase;
  er.attack++;
  e.tell = 0;
  e.shootT = tune(s, K.bossFireGap) / (1 + (phase - 1) * 0.16);
  if (tune(s, SK.fire)) {
    const v = (155 + phase * 18) * tune(s, SK.bulletSpeed) * tune(s, SK.engineBulletSpeed);
    if (phase === 1 || er.attack % 2) {
      for (let k = -phase - 2; k <= phase + 2; k++) tiltShot(s, e, e.aim + k * 0.16, 44, v, phase === 1, 6);
    } else {
      const n = phase === 3 ? 22 : 18, offset = er.attack * 0.31;
      for (let k = 0; k < n; k++) {
        if (k % Math.floor(n / 2) > 1) tiltShot(s, e, offset + k * TAU / n, 44, v * 0.85, true, 6);
      }
    }
    sound(s, 'enemyShot');
  }
  if (phase < 2 || !tune(s, SK.hazards)) return;
  const {l, r, t, b} = BOUNDS;
  for (const q of livingPlayers(s)) {
    const x = clamp(q.x, l + 36, r - 36), y = clamp(q.y, t + 36, b - 36), mr = phase === 3 ? 42 : 34;
    pushCapped(s.w.hazards, {id: nextId(s), type: 'tiltMark', x, y, r: mr, t: 1.25, max: 1.25, warn: 1.25, damage: 25,
      hit: false, source: TILT_ENGINE}, 24);
  }
}

// The damageEnemy hook for the Engine. Each phase is a third of its health; surplus damage never carries over.
export function damageEngine(s: Sim, t: TiltState, e: Enemy, dmg: number, kind: string, owner: number): null {
  const er = tenemy(e);
  if (er.pause > 0 || !er.open || kind !== 'pinball') {
    if (t.hintT <= s.w.t) {
      t.hintT = s.w.t + 2.5;
      floatText(s, lineRef(er.open ? 'room.tilt.use_ball' : 'room.tilt.closed'), e.x, e.y + 53, '#e4c785', 1);
    }
    return null;
  }
  const before = e.hp, bound = er.phase < 3 ? e.maxHp * (3 - er.phase) / 3 : 0;
  e.hp = Math.max(bound + (tune(s, K.holdBoss) && er.phase === 3 ? 0.01 : 0), e.hp - dmg);
  emit(s, {k: 'fx', fx: 'damage', x: e.x, y: e.y, r: e.r, amount: before - e.hp, shield: false});
  e.hit = 0.13;
  tBurst(s, e.x, e.y, '#f4c978', 1);
  sound(s, 'boom');
  if (e.hp <= 0) {
    Object.assign(e, {dead: true, killedBy: kind, creditPid: owner});
    creditEnemy(s, e);
    finish(s, t, owner);
  } else if (er.phase < 3 && e.hp <= bound + 0.001) {
    phaseBreak(s, e, er);
  }
  return null;
}

// Dev Mode's boss phase control: the Engine drops to the start of phase 2 or 3 through a normal phase break.
export function jumpToPhase(s: Sim, e: Enemy, phase: number): void {
  const er = tenemy(e), to = Math.min(3, Math.max(2, Math.round(phase)));
  if (er.phase >= to) return;
  er.phase = to - 1;
  e.hp = e.maxHp * (3 - to + 1) / 3;
  phaseBreak(s, e, er);
}

function phaseBreak(s: Sim, e: Enemy, er: TiltEnemy): void {
  Object.assign(er, {phase: er.phase + 1, pause: 1.6, age: 0, open: false, warm: false});
  e.tell = 0; // a telegraph never survives the break
  s.w.shots.length = 0;
  s.w.hazards.length = 0;
  for (const q of livingPlayers(s)) q.invuln = Math.max(q.invuln, 2);
  const two = er.phase === 2;
  const part = two ? 'phase_2' : 'phase_3';
  announce(s, lineRef('room.tilt.phase_title', {phase: er.phase}), lineRef(`room.tilt.${part}`), '', 1.8,
    lineRef(`room.tilt.${part}_sub`));
}
