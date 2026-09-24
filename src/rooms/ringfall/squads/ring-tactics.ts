// What each enemy wants this step (legacy hEnemyUpdate 5925-5942): panic, retreat to cover, or the type's own
// plan. Grunts, Elites and Jackals strafe at their preferred range and fire volleys; Snipers keep their distance and
// lock a beam; Hunters circle, then fire a fuel rod or charge; Stalkers (and Silent Judgment in sword mode) lunge.
// A plan starting an attack returns null: the enemy stands and winds up.
import {angleDiff, clamp, cos, dist, norm, sin, wrapAngle, type Vec} from '../../../core/core-api.ts';
import {nextId, sound, tune, type Enemy, type Player, type Sim} from '../../../sim/sim-api.ts';
import {RING_COVER} from '../ringfall.data.ts';
import {ringRoom, type RingAction, type RingFoe, type RingShotKind} from '../ringfall-state.ts';
import {RING_SHARED, RING_TUNE, ringFoeKeys} from '../ringfall-tuning.ts';
import {ringBurst} from '../field/ring-fx.ts';
import {ringBlocked, ringSafe} from '../field/ring-geometry.ts';

export interface RingSight { q: Player; angle: number; distance: number; visible: boolean }
export interface RingPlan { dest: Vec; speed: number; action: RingAction }

export function ringPlan(s: Sim, e: Enemy, f: RingFoe, v: RingSight): RingPlan | null {
  if (f.fear > 0) {
    const n = norm(e.x - v.q.x, e.y - v.q.y);
    f.burst = 0;
    return {dest: ringSafe(e.x + n.x * 130, e.y + n.y * 130, e.r), speed: e.speed * 1.6, action: 'panic'};
  }
  const retreat = (e.type === 'rfElite' || e.type === 'rfStalker') && f.shield < f.shieldMax * 0.22 && f.regenT > 0;
  if (retreat && tune(s, RING_TUNE.eliteRetreat)) {
    return {dest: cover(e, v.q), speed: e.speed * 1.14, action: 'retreat'};
  }
  const zealotSword = e.type === 'rfZealot' && (f.phase === 3 || (Math.floor(f.age / 5) % 2 === 0 && v.distance < 300));
  f.sword = e.type === 'rfStalker' || zealotSword;
  if (e.type === 'rfHunter') return hunter(s, e, f, v);
  if (e.type === 'rfSniper') return sniper(s, e, f, v);
  if (f.sword) return sword(s, e, f, v);
  return rifle(s, e, f, v);
}

const toward = (e: Enemy, v: RingSight): RingPlan => ({dest: v.q, speed: e.speed, action: 'advance'});
const aside = (e: Enemy, a: number, d: number): Vec => ringSafe(e.x + cos(a) * d, e.y + sin(a) * d, e.r);

function hunter(s: Sim, e: Enemy, f: RingFoe, v: RingSight): RingPlan | null {
  ringTurn(e, v.angle, f.enraged ? 1.45 : 0.85, s.dt);
  if (e.shootT <= 0 && v.visible) {
    ringAttack(s, e, f, v.distance < 185 ? 'lunge' : 'fuel', tune(s, RING_TUNE.hunterWarning), v.angle);
    return null;
  }
  if (v.distance < 200) return {dest: aside(e, v.angle + 1.1, 50), speed: e.speed * 0.55, action: 'advance'};
  return toward(e, v);
}

function sniper(s: Sim, e: Enemy, f: RingFoe, v: RingSight): RingPlan | null {
  let plan = toward(e, v);
  if (v.distance < 260) {
    const n = norm(e.x - v.q.x, e.y - v.q.y);
    plan = {dest: ringSafe(e.x + n.x * 120, e.y + n.y * 120, e.r), speed: e.speed, action: 'advance'};
  } else if (v.visible) plan = {dest: {x: e.x, y: e.y}, speed: 0, action: 'advance'};
  if (e.shootT > 0 || !v.visible) return plan;
  ringAttack(s, e, f, 'snipe', tune(s, RING_TUNE.sniperWarning), v.angle);
  return null;
}

function sword(s: Sim, e: Enemy, f: RingFoe, v: RingSight): RingPlan | null {
  if (e.shootT <= 0 && v.distance < 320 && v.visible) {
    ringAttack(s, e, f, 'lunge', e.type === 'rfZealot' ? 0.85 : 1, v.angle);
    return null;
  }
  return v.distance < 90 ? {dest: aside(e, v.angle + 1.1, 110), speed: e.speed, action: 'advance'} : toward(e, v);
}

function rifle(s: Sim, e: Enemy, f: RingFoe, v: RingSight): RingPlan | null {
  const preferred = e.type === 'rfGrunt' ? 170 : e.type === 'rfJackal' ? 235 : 215;
  let plan = toward(e, v);
  if (v.visible && v.distance < preferred + 70) {
    const side = sin(e.seed) > 0 ? 1 : -1, a = v.angle + side * (v.distance < preferred ? 2.2 : 1.45);
    plan = {dest: aside(e, a, 100), speed: e.speed * (e.type === 'rfJackal' ? 0.5 : 0.85),
      action: e.type === 'rfElite' ? 'flank' : 'skirmish'};
  }
  if (e.shootT > 0 || !v.visible || v.distance >= 620) return plan;
  ringAttack(s, e, f, 'volley', e.type === 'rfGrunt' ? 0.55 : 0.38, v.angle);
  return null;
}

// The far side of the cover block that best hides e from the threat q (legacy hRetreat).
function cover(e: Enemy, q: Vec): Vec {
  let best: Vec | null = null, cost = Infinity;
  for (const b of RING_COVER) {
    const n = norm(b.x - q.x, b.y - q.y);
    const spot = ringSafe(b.x + n.x * (b.w / 2 + e.r + 21), b.y + n.y * (b.h / 2 + e.r + 21), e.r);
    const c = dist(e, spot) + (ringBlocked(q, spot) ? 0 : 300);
    if (c < cost) { cost = c; best = spot; }
  }
  return best ?? ringSafe(e.x + (e.x - q.x) * 0.5, e.y + (e.y - q.y) * 0.5, e.r);
}

// Begin a telegraphed attack: the aim locks and the enemy shows itself; beams, fuel rods and charges warn.
export function ringAttack(s: Sim, e: Enemy, f: RingFoe, action: RingAction, seconds: number, angle: number): void {
  f.action = action; f.timer = seconds; f.aimLock = angle; e.aim = angle;
  f.reveal = Math.max(f.reveal, seconds + 0.5);
  if (action !== 'volley') sound(s, 'warning');
}

export function ringTurn(e: Enemy, angle: number, rate: number, dt: number): void {
  e.aim = wrapAngle(e.aim + clamp(angleDiff(e.aim, angle), -rate * dt, rate * dt));
}

// An enemy shot from the edge of its body (legacy hEmit). Enemy fire can be switched off in Dev Mode.
export function ringBolt(s: Sim, e: Enemy, a: number, kind: RingShotKind, speed: number, damage: number): void {
  const r = ringRoom(s);
  if (!tune(s, RING_SHARED.enemyFire) || r.bolts.length >= 175) return;
  const sp = speed * tune(s, RING_TUNE.enemyShotSpeed) * tune(s, RING_SHARED.shotSpeed) *
    tune(s, ringFoeKeys(e.type).bulletSpeed), c = cos(a), n = sin(a);
  r.bolts.push({id: nextId(s), x: e.x + c * (e.r + 3), y: e.y + n * (e.r + 3), px: e.x, py: e.y, vx: c * sp,
    vy: n * sp, t: 4, r: kind === 'fuel' ? 7 : kind === 'beam' ? 3 : 4, damage, kind, gun: 'none', owner: -1, hits: [],
    dead: false});
  ringBurst(s, e.x + c * e.r, e.y + n * e.r, kind === 'eNeedle' ? '#f89be9' : kind === 'fuel' ? '#a7fd7c' : '#6cdfff',
    0.18);
}
