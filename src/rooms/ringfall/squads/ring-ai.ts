// One enemy's step (legacy hEnemyUpdate, 5900): timers and shield recharge, volleys in flight, charges, wind-ups,
// recovery, then the plan (ring-tactics), grenades, dodges, movement around cover and contact damage. Enemies deal
// with the nearest living player, found fresh each step (legacy cached it per rendered frame).
import {atan2, cos, dist, distXY, norm, sin, type Vec} from '../../../core/core-api.ts';
import {livingPlayers, nearbyEnemies, nearestLiving, rand, randRange, tune, type Enemy, type Sim} from
  '../../../sim/sim-api.ts';
import {isRingFoe, ringFoe, ringRoom, type RingFoe, type RingRoom} from '../ringfall-state.ts';
import {RING_SHARED, RING_TUNE, ringFoeKeys} from '../ringfall-tuning.ts';
import {ringBurst} from '../field/ring-fx.ts';
import {ringBlocked, ringMove} from '../field/ring-geometry.ts';
import {ringRoute} from '../field/ring-route.ts';
import {ringHurt} from '../armory/ring-armor.ts';
import {ringThrowAt} from '../armory/ring-blast.ts';
import {ringBolt, ringPlan, ringTurn, type RingPlan, type RingSight} from './ring-tactics.ts';

const REGEN = ['rfElite', 'rfStalker', 'rfZealot'];
const TIMED = ['snipe', 'fuel', 'lunge', 'volley'];

// The enemyUpdate hook's body.
export function ringFoeStep(s: Sim, e: Enemy): void {
  const r = ringRoom(s);
  if (!isRingFoe(e) || tune(s, RING_SHARED.freezeAI)) return;
  if (r.stage === 'clear' || e.spawn > 0 || r.ready > 0 || s.w.phase !== 'combat') return;
  const q = nearestLiving(s, e.x, e.y), f = ringFoe(e), dt = s.dt;
  if (!q) return;
  e.target = q.pid;
  timers(f, dt);
  if (f.phaseT > 0) return;
  if (REGEN.includes(e.type) && f.regenT <= 0 && tune(s, RING_TUNE.enemyRegen)) {
    f.shield = Math.min(f.shieldMax, f.shield + tune(s, RING_TUNE.enemyShieldRate) * dt);
  }
  if (f.stun > 0) return;
  const v: RingSight = {q, angle: atan2(q.y - e.y, q.x - e.x), distance: dist(e, q), visible: !ringBlocked(e, q, 2)};
  const pace = tune(s, RING_SHARED.frequency) * tune(s, ringFoeKeys(e.type).frequency) * tune(s, RING_TUNE.fireRate) *
    (f.enraged ? 1.45 : 1);
  e.shootT -= dt * pace; f.grenadeT -= dt * pace;
  if (f.burst > 0) volley(s, e, f, v.visible);
  if (f.action === 'dash') { dash(s, e, f); return; }
  if (f.timer > 0 && TIMED.includes(f.action)) { windUp(s, e, f, v); return; }
  if (f.recover > 0) { f.action = 'recover'; return; }
  const plan = ringPlan(s, e, f, v);
  if (!plan) return;
  if (plan.action !== 'panic' && plan.action !== 'retreat') grenade(s, e, f, v);
  dodge(s, r, e, f);
  if (f.evade > 0) {
    f.evade -= dt;
    ringMove(e, f.dashX * 260 * dt, f.dashY * 260 * dt);
    f.action = 'evade';
    return;
  }
  f.action = plan.action;
  walk(s, r, e, plan);
  if (e.type !== 'rfHunter') ringTurn(e, v.angle, e.type === 'rfJackal' ? 1.8 : 5, dt);
  touch(s, e, e.type === 'rfHunter' ? 28 : 14, -2);
}

function timers(f: RingFoe, dt: number): void {
  f.stun = Math.max(0, f.stun - dt); f.fear = Math.max(0, f.fear - dt); f.reveal = Math.max(0, f.reveal - dt);
  f.regenT = Math.max(0, f.regenT - dt); f.nailT = Math.max(0, f.nailT - dt); f.dodgeCD = Math.max(0, f.dodgeCD - dt);
  f.recover = Math.max(0, f.recover - dt); f.phaseT = Math.max(0, f.phaseT - dt);
  f.age += dt;
  if (f.nailT <= 0) f.nails = 0;
}

// Players touching e take `damage` (reach: extra contact distance).
function touch(s: Sim, e: Enemy, damage: number, reach: number): void {
  for (const q of livingPlayers(s)) if (dist(e, q) < e.r + q.r + reach) ringHurt(s, q, damage);
}

// A volley in flight: one shot every 0.15 s along the locked aim, while the target is in sight.
function volley(s: Sim, e: Enemy, f: RingFoe, visible: boolean): void {
  f.burstT -= s.dt;
  if (f.burstT > 0) return;
  if (visible) {
    const kind = e.type === 'rfGrunt' && e.seed > 3 ? 'eNeedle' : 'ePlasma';
    ringBolt(s, e, f.aimLock + randRange(s, 'ringfall-ai', -0.045, 0.045), kind, e.type === 'rfGrunt' ? 200 : 260,
      e.type === 'rfZealot' ? 19 : 15);
  }
  f.burst--;
  f.burstT = 0.15;
}

// A sword or Hunter charge along the locked aim; it ends early against cover.
function dash(s: Sim, e: Enemy, f: RingFoe): void {
  const hunter = e.type === 'rfHunter', speed = tune(s, RING_TUNE.swordDash) * (hunter ? 0.7 : 1), dt = s.dt;
  const bx = e.x, by = e.y;
  ringMove(e, cos(f.aimLock) * speed * dt, sin(f.aimLock) * speed * dt);
  f.timer -= dt;
  if (f.timer <= 0 || distXY(e.x, e.y, bx, by) < speed * dt * 0.35) {
    f.action = 'recover'; f.recover = hunter ? 1.5 : 1.05;
    e.shootT = e.type === 'rfZealot' && f.phase === 3 ? 1.3 : 2.7;
    ringBurst(s, e.x, e.y, hunter ? '#efbe74' : '#a3eaff', 0.5);
  }
  touch(s, e, hunter ? 40 : 34, 6);
}

// A telegraphed attack winding up; a sniper keeps tracking until the last 0.3 s. Then it fires.
function windUp(s: Sim, e: Enemy, f: RingFoe, v: RingSight): void {
  if (f.action === 'snipe' && f.timer > 0.3) { ringTurn(e, v.angle, 2.5, s.dt); f.aimLock = e.aim; }
  f.timer -= s.dt;
  if (f.timer > 0) return;
  const act = f.action;
  f.action = 'advance';
  if (act === 'snipe') {
    if (v.visible) ringBolt(s, e, f.aimLock, 'beam', tune(s, RING_TUNE.sniperSpeed), 38);
    e.shootT = tune(s, RING_TUNE.sniperGap); f.recover = 0.4;
  } else if (act === 'fuel') {
    ringBolt(s, e, f.aimLock, 'fuel', 185, 30);
    e.shootT = tune(s, RING_TUNE.hunterGap); f.recover = 1.3;
  } else if (act === 'lunge') {
    f.action = 'dash'; f.timer = e.type === 'rfHunter' ? 0.55 : 0.46;
  } else {
    f.burst = e.type === 'rfZealot' ? 5 : e.type === 'rfGrunt' ? 2 : 3; f.burstT = 0;
    e.shootT = e.type === 'rfGrunt' ? 3.8 : e.type === 'rfJackal' ? 3.2 : 2.8;
  }
}

function grenade(s: Sim, e: Enemy, f: RingFoe, v: RingSight): void {
  if (f.grenadeT > 0 || (e.type !== 'rfElite' && e.type !== 'rfZealot') || v.distance >= 390 || !v.visible) return;
  if (!tune(s, RING_TUNE.enemyGrenades)) return;
  ringThrowAt(s, e, v.q);
  f.grenadeT = 7 + rand(s, 'ringfall-ai') * 3;
}

// Shielded Elites sidestep a grenade about to blow or a shot about to hit.
function dodge(s: Sim, r: RingRoom, e: Enemy, f: RingFoe): void {
  if (!REGEN.includes(e.type) || f.dodgeCD > 0 || !tune(s, RING_TUNE.eliteDodge)) return;
  const threat: Vec | undefined = r.grenades.find(g => !g.hostile && !g.dead && dist(g, e) < 100 && g.t < 1.25) ??
    incoming(r, e);
  if (!threat) return;
  const n = norm(e.x - threat.x, e.y - threat.y), side = sin(e.seed) > 0 ? 1 : -1;
  f.dashX = -n.y * side + 0; f.dashY = n.x * side + 0; // + 0: never -0 in the World (JSON would make it 0)
  f.dodgeCD = tune(s, RING_TUNE.dodgeGap); f.evade = 0.25; f.reveal = Math.max(f.reveal, 0.5);
}

// One of the last 55 player shots heading at e and about to pass within reach.
function incoming(r: RingRoom, e: Enemy): Vec | undefined {
  for (let i = Math.max(0, r.shots.length - 55); i < r.shots.length; i++) {
    const b = r.shots[i];
    if (!b || b.dead || b.kind === 'marine') continue;
    const d = distXY(b.x, b.y, e.x, e.y), speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1;
    const ahead = (e.x - b.x) * b.vx + (e.y - b.y) * b.vy > 0;
    if (d < 130 && d > 15 && ahead && Math.abs((e.x - b.x) * b.vy - (e.y - b.y) * b.vx) / speed < e.r + 6) return b;
  }
  return undefined;
}

// Head for the plan's destination around cover, pushed apart from close neighbours.
function walk(s: Sim, r: RingRoom, e: Enemy, plan: RingPlan): void {
  const goal = ringRoute(r, e.id, e, plan.dest);
  if (dist(e, goal) <= 5) return;
  const n = norm(goal.x - e.x, goal.y - e.y);
  let sx = 0, sy = 0;
  for (const o of nearbyEnemies(s, e.x, e.y)) {
    if (o === e || o.dead) continue;
    const gap = dist(e, o);
    if (gap > 0 && gap < e.r + o.r + 5) { sx += (e.x - o.x) / gap * 24; sy += (e.y - o.y) / gap * 24; }
  }
  ringMove(e, (n.x * plan.speed + sx) * s.dt, (n.y * plan.speed + sy) * s.dt);
}
