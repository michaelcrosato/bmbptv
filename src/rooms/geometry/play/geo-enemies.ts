// Wars of Geometry enemy behaviour, one step: black holes pull and swallow; wanderers drift and bounce; weavers
// sidestep incoming shots; snakes wiggle toward the player with a trailing tail; repulsors walk shield-first, then
// warn and charge; the rest chase. Then eased movement, separation, the tail, and contact with players.
// Legacy: updateGeoEnemy 592-658.
import {atan2, clamp, cos, exp, PI, sin, wrapAngle} from '../../../core/core-api.ts';
import type {Bullet, Enemy, Player, Sim} from '../../../sim/sim-api.ts';
import {
  BOUNDS, clampToRoom, damageEnemy, hitPlayer, livingPlayers, nearbyEnemies, nearestLiving, tune,
} from '../../../sim/sim-api.ts';
import {geoPart, type GeoEnemy} from '../geometry-state.ts';
import {GEO_SHARED_TUNE, GEO_TUNE} from '../geometry-tuning.ts';
import {placeGeoDoorArrival} from './geo-waves.ts';

const T = GEO_TUNE.keys;
interface Steer { vx: number; vy: number; speed: number }

// The enemyUpdate hook: true when this is a geometry enemy (shared code leaves it alone).
export function updateGeoEnemy(s: Sim, e: Enemy): boolean {
  const g = geoPart(e);
  if (!g) return false;
  if (!g.placed) placeGeoDoorArrival(s, e, g);
  if (e.spawn > 0) return true;
  g.age += s.dt;
  g.grace = Math.max(0, g.grace - s.dt);
  if (e.type === 'geoBlackhole') { stepHole(s, e, g); return true; }
  const target = nearestLiving(s, e.x, e.y) ?? s.w.players[e.target] ?? {x: 480, y: 280, pid: e.target};
  e.target = target.pid;
  const dx = target.x - e.x, dy = target.y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
  const steer = steerFor(s, e, g, dx / d, dy / d, dx, dy);
  moveGeoEnemy(s, e, g, steer);
  touchPlayers(s, e, g);
  return true;
}

function steerFor(s: Sim, e: Enemy, g: GeoEnemy, ux: number, uy: number, dx: number, dy: number): Steer {
  if (e.type === 'geoWander') return wander(e, g, s.dt);
  if (e.type === 'geoWeaver') return weave(s, e, g, ux, uy);
  if (e.type === 'geoSnake') {
    const aim = atan2(dy, dx) + sin(g.age * 4.2 + e.seed) * 0.48;
    e.heading += wrapAngle(aim - e.heading) * Math.min(1, s.dt * 2.7);
    return {vx: cos(e.heading), vy: sin(e.heading), speed: e.speed};
  }
  if (e.type === 'geoRepulsor') return repulse(s, e, g, ux, uy, dx, dy);
  return {vx: ux, vy: uy, speed: e.speed};
}

// Ignores the player: a slow drifting heading that bounces off the walls.
function wander(e: Enemy, g: GeoEnemy, dt: number): Steer {
  e.heading += sin(g.age * 0.8 + e.seed) * dt * 0.75;
  const c = cos(e.heading), sn = sin(e.heading);
  if ((e.x < BOUNDS.l + 12 && c < 0) || (e.x > BOUNDS.r - 12 && c > 0)) e.heading = PI - e.heading;
  if ((e.y < BOUNDS.t + 12 && sn < 0) || (e.y > BOUNDS.b - 12 && sn > 0)) e.heading = -e.heading;
  return {vx: cos(e.heading), vy: sin(e.heading), speed: e.speed};
}

// Steps across the line of the nearest shot that will pass within 38 units in the next quarter second.
function weave(s: Sim, e: Enemy, g: GeoEnemy, ux: number, uy: number): Steer {
  let danger: Bullet | null = null, nearest = Infinity;
  for (const b of s.w.bullets) {
    const v2 = b.vx * b.vx + b.vy * b.vy;
    if (b.dead || !v2) continue;
    const rx = e.x - b.x, ry = e.y - b.y, ahead = (rx * b.vx + ry * b.vy) / v2;
    if (ahead < 0 || ahead > 0.25) continue;
    const mx = rx - b.vx * ahead, my = ry - b.vy * ahead;
    if (mx * mx + my * my < 38 * 38 && ahead < nearest) { nearest = ahead; danger = b; }
  }
  if (danger) {
    const l = Math.sqrt(danger.vx * danger.vx + danger.vy * danger.vy), nx = danger.vx / l, ny = danger.vy / l;
    const cross = nx * (e.y - danger.y) - ny * (e.x - danger.x);
    const side = cross === 0 ? (sin(e.seed) >= 0 ? 1 : -1) : Math.sign(cross);
    return {vx: ux * 0.28 - ny * side * 1.7, vy: uy * 0.28 + nx * side * 1.7, speed: e.speed * 1.15};
  }
  const w = sin(g.age * 4 + e.seed) * 0.2;
  return {vx: ux - uy * w, vy: uy + ux * w, speed: e.speed};
}

// Walks toward the player shield-first; every few seconds locks a line (the tell), then charges along it.
function repulse(s: Sim, e: Enemy, g: GeoEnemy, ux: number, uy: number, dx: number, dy: number): Steer {
  const dt = s.dt;
  g.turn -= dt;
  if (g.dash > 0) {
    g.dash = Math.max(0, g.dash - dt);
    return {vx: cos(e.heading), vy: sin(e.heading), speed: tune(s, T.dash) * tune(s, GEO_SHARED_TUNE.enemySpeed)};
  }
  if (e.tell > 0) {
    e.tell = Math.max(0, e.tell - dt);
    if (e.tell === 0) { g.dash = 0.55; g.turn = tune(s, T.dashGap); }
    return {vx: ux, vy: uy, speed: 5};
  }
  e.heading = atan2(dy, dx);
  if (g.turn <= 0) { e.tell = 0.6; return {vx: ux, vy: uy, speed: 5}; }
  return {vx: ux, vy: uy, speed: e.speed};
}

function moveGeoEnemy(s: Sim, e: Enemy, g: GeoEnemy, st: Steer): void {
  const dt = s.dt, l = Math.sqrt(st.vx * st.vx + st.vy * st.vy) || 1;
  const vx = st.vx / l * st.speed, vy = st.vy / l * st.speed;
  let sx = 0, sy = 0;
  for (const o of nearbyEnemies(s, e.x, e.y)) {
    if (o === e || o.dead || o.type === 'geoBlackhole') continue;
    const ox = e.x - o.x, oy = e.y - o.y, len = Math.sqrt(ox * ox + oy * oy), r = e.r + o.r + 2;
    if (len > 0 && len < r) { const k = (r - len) / r * 65; sx += ox / len * k; sy += oy / len * k; }
  }
  const ease = 1 - exp(-dt * (e.type === 'geoWeaver' ? 12 : 7));
  g.gvx += (vx - g.gvx) * ease;
  g.gvy += (vy - g.gvy) * ease;
  e.x = clamp(e.x + (g.gvx + sx) * dt, BOUNDS.l + 3, BOUNDS.r - 3);
  e.y = clamp(e.y + (g.gvy + sy) * dt, BOUNDS.t + 3, BOUNDS.b - 3);
  if (g.tail.length) followGeoTail(g.tail, e.x, e.y);
}

// Each link keeps within 9 units of the one ahead of it.
export function followGeoTail(tail: number[], hx: number, hy: number): void {
  let x = hx, y = hy;
  for (let i = 0; i < tail.length; i += 2) {
    const tx = (tail[i] ?? x) - x, ty = (tail[i + 1] ?? y) - y, len = Math.sqrt(tx * tx + ty * ty) || 1;
    if (len > 9) { tail[i] = x + tx / len * 9; tail[i + 1] = y + ty / len * 9; }
    x = tail[i] ?? x; y = tail[i + 1] ?? y;
  }
}

// Body or tail contact costs the player a hit (shared rules decide shields and protection).
function touchPlayers(s: Sim, e: Enemy, g: GeoEnemy): void {
  if (g.grace > 0) return;
  for (const p of livingPlayers(s)) {
    if (e.dead || p.vehicle?.type === 'helicopter') continue;
    if (touches(e, g, p)) hitPlayer(s, p);
  }
}

function touches(e: Enemy, g: GeoEnemy, p: Player): boolean {
  const dx = p.x - e.x, dy = p.y - e.y, reach = e.r + p.r - 1;
  if (dx * dx + dy * dy < reach * reach) return true;
  const tr = p.r + 4;
  for (let i = 0; i < g.tail.length; i += 2) {
    const tx = p.x - (g.tail[i] ?? 0), ty = p.y - (g.tail[i + 1] ?? 0);
    if (tx * tx + ty * ty < tr * tr) return true;
  }
  return false;
}

// An active black hole: swallows what reaches its core, pulls enemies and players, grows, and collapses when full.
function stepHole(s: Sim, e: Enemy, g: GeoEnemy): void {
  if (!g.active) return;
  const dt = s.dt, reach = tune(s, T.range) + Math.min(g.eat, 10) * 5, pull = tune(s, T.pull);
  for (const q of s.w.enemies) {
    if (q.dead || q === e || q.claimable || q.type === 'geoBlackhole' || q.spawn > 0) continue;
    const dx = e.x - q.x, dy = e.y - q.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < e.r + q.r * 0.5 + 3) {
      damageEnemy(s, q, 9999, {noDrop: true, kind: 'gravity', owner: g.owner});
      if (q.dead) g.eat = Math.min(15, g.eat + 1);
      continue;
    }
    if (d < reach) { const f = (1 - d / reach) * 165 * pull * dt; q.x += dx / d * f; q.y += dy / d * f; }
  }
  for (const p of livingPlayers(s)) {
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < reach) { const f = (1 - d / reach) * 70 * pull * dt; p.x += dx / d * f; p.y += dy / d * f; clampToRoom(p); }
    if (d < e.r + p.r - 1) hitPlayer(s, p);
  }
  e.r = g.baseR + Math.min(g.eat, 10) * 0.45;
  if (g.eat >= tune(s, T.eat)) damageEnemy(s, e, 9999, {noDrop: false, kind: 'gravity', owner: g.owner});
}
