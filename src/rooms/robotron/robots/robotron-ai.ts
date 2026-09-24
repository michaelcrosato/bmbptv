// Robot behaviour, one step each: Grunts chase, Hulks hunt humans (and can be pushed), Brains convert humans and fire
// cruise missiles, Spheroids and Quarks drift and build Enforcers and Tanks, Enforcers kite, Tanks circle, Progs
// dart, electrodes sit still. Everything waits while the wave warms up, while stunned and while a robot materialises.
import {atan2, clamp, cos, dist, exp, PI, sin} from '../../../core/core-api.ts';
import {
  BOUNDS, hitPlayer, livingPlayers, nearbyEnemies, randRange, tune, type Enemy, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {robBurst, robInset, robNearest, robSpawn} from '../play/robotron-arena.ts';
import {robConvert, robCrush} from '../play/robotron-humans.ts';
import {robEmitShot} from './robotron-shots.ts';
import {ROB_COLORS, ROB_FACTORY_INSET, ROB_FX} from '../robotron.data.ts';
import {
  isRobType, robEnemy, robState, type RobHuman, type RobotronEnemy, type RobotronState,
} from '../play/robotron-state.ts';
import {ROB_KEYS, ROB_SHARED, ROB_TYPE_KEYS} from '../robotron-tuning.ts';

// Where a robot is heading this step.
interface Drive { tx: number; ty: number; angle: number; distance: number; speed: number }

// The enemyUpdate hook: true for the room's own robots (Dev Mode may add ordinary enemies; they keep shared AI).
export function robEnemyUpdate(s: Sim, e: Enemy): boolean {
  const r = robState(s);
  if (!r || !isRobType(e.type)) return false;
  if (tune(s, ROB_SHARED.freezeAI) || r.stage !== 'wave' || r.ready > 0 || e.spawn > 0) return true;
  const m = robEnemy(e), dt = s.dt;
  m.age += dt;
  m.stun = Math.max(0, m.stun - dt);
  if (m.dx || m.dy) knockback(e, m, dt);
  if (m.stun > 0) return true;           // stunned robots neither move, fire nor hurt
  const live = livingPlayers(s), gun = robNearest(live, e.x, e.y);
  if (!gun) return true;                 // robots wait while every player is down
  e.target = gun.pid;
  if (e.type === 'rElectrode') { electrode(s, r, e, live); return true; }
  const d: Drive = {tx: gun.x, ty: gun.y, angle: atan2(gun.y - e.y, gun.x - e.x), distance: dist(e, gun),
    speed: e.speed};
  if (e.type === 'rHulk' || e.type === 'rBrain') hunt(s, r, e, m, d);
  steer(s, r, e, m, d);
  const vx = cos(d.angle) * d.speed, vy = sin(d.angle) * d.speed;
  e.aim = atan2(d.ty - e.y, d.tx - e.x);
  e.heading = e.type === 'rSphere' || e.type === 'rQuark' ? e.heading : d.angle;
  if (e.type === 'rEnforcer' || e.type === 'rBrain' || e.type === 'rTank') shoot(s, e, gun);
  const push = separation(s, e);
  e.x = clamp(e.x + (vx + push.x) * dt, BOUNDS.l, BOUNDS.r);
  e.y = clamp(e.y + (vy + push.y) * dt, BOUNDS.t, BOUNDS.b);
  for (const q of live) if (dist(e, q) < e.r + q.r - 2) hitPlayer(s, q);
  return true;
}

function knockback(e: Enemy, m: RobotronEnemy, dt: number): void {
  e.x = clamp(e.x + m.dx * dt, BOUNDS.l, BOUNDS.r);
  e.y = clamp(e.y + m.dy * dt, BOUNDS.t, BOUNDS.b);
  const k = exp(-dt * 7);
  m.dx = Math.abs(m.dx * k) < 0.01 ? 0 : m.dx * k;
  m.dy = Math.abs(m.dy * k) < 0.01 ? 0 : m.dy * k;
}

// Electrodes never move: they hurt on contact and short out any Grunt that walks into them (both go).
function electrode(s: Sim, r: RobotronState, e: Enemy, live: readonly Player[]): void {
  for (const q of live) if (dist(e, q) < e.r + q.r - 2) hitPlayer(s, q);
  for (const g of nearbyEnemies(s, e.x, e.y)) {
    if (g === e || g.dead || g.type !== 'rGrunt' || g.spawn > 0 || dist(g, e) >= g.r + e.r) continue;
    g.dead = true;
    e.dead = true;
    g.killedBy = e.killedBy = 'electrode';
    robBurst(s, r, e.x, e.y, ROB_FX.zap, 1.1);
    robBurst(s, r, g.x, g.y, ROB_COLORS.rGrunt ?? ROB_FX.death, 0.6);
    return;
  }
}

// Hulks and Brains go after humans: the one they chose, else the nearest. A Brain skips humans another Brain holds.
function hunt(s: Sim, r: RobotronState, e: Enemy, m: RobotronEnemy, d: Drive): void {
  const brain = e.type === 'rBrain';
  const free = (h: RobHuman) => h.status === 'alive' && (!brain || !h.captor || h.captor === e.id);
  let h = r.humans.find(x => x.id === m.target && free(x));
  if (!h) {
    let best = Infinity;
    for (const x of r.humans) if (free(x) && dist(e, x) < best) { best = dist(e, x); h = x; }
  }
  m.target = h ? h.id : 0;
  if (!h) return;
  d.tx = h.x; d.ty = h.y; d.distance = dist(e, h); d.angle = atan2(h.y - e.y, h.x - e.x);
  if (brain && d.distance < tune(s, ROB_KEYS.captureRange)) {
    d.speed = 0;
    h.captor = e.id;
    h.progress = Math.min(1, h.progress + s.dt / tune(s, ROB_KEYS.convertSeconds));
    if (h.progress >= 1) robConvert(s, r, h, e);
  }
  if (!brain && d.distance < e.r + 9 && h.safeT <= 0 && tune(s, ROB_KEYS.humansVulnerable)) robCrush(s, r, h);
}

// Each type's own way of moving toward its target.
function steer(s: Sim, r: RobotronState, e: Enemy, m: RobotronEnemy, d: Drive): void {
  switch (e.type) {
    case 'rSphere': case 'rQuark': factory(s, r, e, m, d); break;
    case 'rEnforcer':
      d.angle += d.distance < 170 ? PI * 0.68 : d.distance < 300 ? PI * 0.42 * (Math.sign(sin(e.seed)) || 1) : 0;
      d.speed *= 0.8 + sin(m.age * 3 + e.seed) * 0.2;
      break;
    case 'rTank': if (d.distance < 220) d.angle += PI / 2; break;
    case 'rGrunt': d.angle += sin(m.age * 2 + e.seed) * 0.055; break;
    case 'rProg': d.angle += sin(m.age * 5 + e.seed) * 0.25; break;
    default: break;
  }
}

// Factories drift on their own heading (turning back at the walls) and build a child every few seconds.
function factory(s: Sim, r: RobotronState, e: Enemy, m: RobotronEnemy, d: Drive): void {
  const box = robInset(ROB_FACTORY_INSET), hx = cos(e.heading), hy = sin(e.heading);
  if ((e.x <= box.l && hx < 0) || (e.x >= box.r && hx > 0)) e.heading = atan2(hy, -hx);
  if ((e.y <= box.t && hy < 0) || (e.y >= box.b && hy > 0)) e.heading = atan2(-sin(e.heading), cos(e.heading));
  d.angle = e.heading + sin(m.age * 0.6) * 1.3;
  d.speed *= 0.7;
  m.spawnT -= s.dt * tune(s, ROB_KEYS.factoryRate) * tune(s, ROB_SHARED.spawnRate);
  const blocked = tune(s, ROB_SHARED.spawnStop) || r.spawnStopped || m.made >= tune(s, ROB_KEYS.factoryLimit);
  if (m.spawnT > 0 || blocked) return;
  const spot = {x: clamp(e.x + randRange(s, 'robotron-ai', -26, 26), box.l, box.r),
    y: clamp(e.y + randRange(s, 'robotron-ai', -26, 26), box.t, box.b)};
  if (robSpawn(s, r, e.type === 'rSphere' ? 'rEnforcer' : 'rTank', spot, 1)) {
    m.made++;
    robBurst(s, r, e.x, e.y, ROB_COLORS[e.type] ?? ROB_FX.death, 0.7);
  }
  m.spawnT = tune(s, ROB_KEYS.factoryGap);
}

// Enforcers, Brains and Tanks fire at the nearest player; the `!` tell shows in the last 0.38 s.
function shoot(s: Sim, e: Enemy, gun: Player): void {
  const k = ROB_TYPE_KEYS[e.type];
  e.shootT -= s.dt * tune(s, ROB_SHARED.enemyFrequency) * (k ? tune(s, k.frequency) : 1) * tune(s, ROB_KEYS.fireRate);
  e.tell = e.shootT < 0.38 ? Math.max(0.01, e.shootT) : 0;
  if (e.shootT > 0) return;
  const aim = atan2(gun.y - e.y, gun.x - e.x);
  if (e.type === 'rBrain') { robEmitShot(s, e, aim, 'rCruise'); e.shootT = tune(s, ROB_KEYS.brainFire); }
  else if (e.type === 'rTank') { robEmitShot(s, e, aim, 'rShell'); e.shootT = tune(s, ROB_KEYS.tankFire); }
  else { robEmitShot(s, e, aim, 'rSpark'); e.shootT = tune(s, ROB_KEYS.enforcerFire); }
}

// Robots shoulder each other apart (electrodes stay put and are ignored).
function separation(s: Sim, e: Enemy): {x: number; y: number} {
  let sx = 0, sy = 0;
  for (const o of nearbyEnemies(s, e.x, e.y)) {
    if (o === e || o.dead || o.type === 'rElectrode') continue;
    const dx = e.x - o.x, dy = e.y - o.y, dd = Math.sqrt(dx * dx + dy * dy), min = e.r + o.r;
    if (dd > 0.01 && dd < min) { const push = (min - dd) / min * 48; sx += dx / dd * push; sy += dy / dd * push; }
  }
  return {x: sx, y: sy};
}
