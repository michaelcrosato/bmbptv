// Blasts and grenades (legacy hBlast, hGrenadeStep, hThrowEnemyGrenade). Cover shields anything behind it. Player
// blasts hurt enemies and Marines, and their owner with falloff (capped at 40); hostile blasts hurt players and
// Marines. Frags bounce; plasma grenades stick to the first body they touch.
import {dist, exp, keepWhere, norm, pow, pushCapped} from '../../../core/core-api.ts';
import {isAlive, livingPlayers, nextId, shake, sound, tune, type Enemy, type Player, type Sim, type Vec} from
  '../../../sim/sim-api.ts';
import {RING_TEXT} from '../ringfall.data.ts';
import {RING_CAPS, ringFoe, ringRoom, type RingGrenade} from '../ringfall-state.ts';
import {RING_TUNE} from '../ringfall-tuning.ts';
import {ringBurst, ringPulse, ringSay} from '../field/ring-fx.ts';
import {ringBlocked, ringMove, ringSegmentHit} from '../field/ring-geometry.ts';
import {ringDamage} from '../squads/ring-damage.ts';
import {ringHitMarine} from '../mission/ring-marines.ts';
import {ringHurt} from './ring-armor.ts';

const BLAST_COLOR: Readonly<Record<string, string>> = {supercombine: '#f8a1e4', sticky: '#8ccfff', fuel: '#b7f886'};
const DRAG = exp(-1.25 / 60); // per step
const ENEMY_FUSE = 2;

export function ringBlast(s: Sim, x: number, y: number, rad: number, damage: number, kind: string, owner: number,
  selfDamage: boolean, hostile: boolean): void {
  const r = ringRoom(s), at = {x, y}, color = BLAST_COLOR[kind] ?? '#ffd49b';
  const falloff = (d: number): number => 1 - 0.35 * Math.min(1, d / rad);
  ringBurst(s, x, y, color, 2); ringPulse(s, x, y, color, rad, 0.45); shake(s, 4); sound(s, 'boom');
  if (!hostile) {
    for (const e of [...s.w.enemies]) {
      const d = dist(at, e);
      if (!e.dead && d < rad + e.r && !ringBlocked(at, e, 1)) ringDamage(s, e, damage * falloff(d), kind, owner, at);
    }
  }
  for (const m of r.marines) if (!m.dead && dist(at, m) < rad + m.r && !ringBlocked(at, m, 1)) ringHitMarine(s, m);
  for (const q of livingPlayers(s)) {
    if (!hostile && (!selfDamage || q.pid !== owner)) continue;
    const d = dist(at, q);
    if (d < rad + q.r && !ringBlocked(at, q, 1)) ringHurt(s, q, hostile ? damage : Math.min(40, damage) * falloff(d));
  }
}

export function ringStepGrenades(s: Sim): void {
  const r = ringRoom(s);
  for (const g of [...r.grenades]) { // a blast may end a boss phase, which removes hostile grenades
    if (g.dead) continue;
    g.age += s.dt; g.t -= s.dt;
    if (g.attach) follow(s, g);
    if (!g.attach) fly(s, g);
    if (g.t > 0) continue;
    g.dead = true;
    const damage = g.hostile ? 36 : g.sticky ? tune(s, RING_TUNE.stickyDamage) : tune(s, RING_TUNE.fragDamage);
    ringBlast(s, g.x, g.y, g.r, damage, g.sticky ? 'sticky' : 'frag', g.owner, true, g.hostile);
  }
  keepWhere(r.grenades, g => !g.dead);
}

function follow(s: Sim, g: RingGrenade): void {
  const host: Vec | undefined = g.hostile ? s.w.players.find(q => q.pid + 1 === g.attach && isAlive(q)) :
    s.w.enemies.find(e => e.id === g.attach && !e.dead);
  if (host) { g.x = host.x; g.y = host.y; } else g.attach = 0;
}

// Free flight: slide along cover, bounce off it, slow down, and (plasma) stick to what it passes through.
function fly(s: Sim, g: RingGrenade): void {
  const before = {x: g.x, y: g.y}, body = {x: g.x, y: g.y, r: 5}, dx = g.vx * s.dt, dy = g.vy * s.dt;
  ringMove(body, dx, dy);
  if (Math.abs(body.x - g.x) < Math.abs(dx) * 0.4) g.vx *= -0.55;
  if (Math.abs(body.y - g.y) < Math.abs(dy) * 0.4) g.vy *= -0.55;
  g.x = body.x; g.y = body.y;
  g.vx *= DRAG; g.vy *= DRAG;
  if (g.sticky && g.age > 0.04) stick(s, g, before);
}

function stick(s: Sim, g: RingGrenade, from: Vec): void {
  const bodies = g.hostile ? livingPlayers(s).map(q => ({x: q.x, y: q.y, r: q.r, id: q.pid + 1, pid: q.pid})) :
    s.w.enemies.filter(e => !e.dead && e.spawn <= 0).map(e => ({x: e.x, y: e.y, r: e.r, id: e.id, pid: g.owner}));
  for (const t of bodies) {
    if (ringSegmentHit(from.x, from.y, g.x, g.y, 6, t.x, t.y, t.r) < 0) continue;
    g.x = t.x; g.y = t.y; g.attach = t.id; g.t = Math.min(g.t, 1.05); g.vx = 0; g.vy = 0;
    ringSay(s, g.hostile ? RING_TEXT.stuckPlayer : RING_TEXT.stuckEnemy, t.pid);
    return;
  }
}

// An Elite or the Zealot lobs a plasma grenade. It is thrown hard enough to come to rest on the target's spot as
// its fuse runs out (legacy throws fell short at about 62%), and the landing zone is marked from the throw.
export function ringThrowAt(s: Sim, e: Enemy, q: Player): void {
  const r = ringRoom(s), n = norm(q.x - e.x, q.y - e.y), d = Math.min(300, dist(e, q));
  const steps = Math.round(ENEMY_FUSE / s.dt), reach = s.dt * (1 - pow(DRAG, steps)) / (1 - DRAG);
  const speed = Math.max(0, d - 20) / reach, a = {x: e.x + n.x * 20, y: e.y + n.y * 20};
  pushCapped(r.grenades, {id: nextId(s), x: a.x, y: a.y, vx: n.x * speed, vy: n.y * speed, t: ENEMY_FUSE, age: 0,
    sticky: true, hostile: true, owner: -1, attach: 0, r: 68, tx: e.x + n.x * d, ty: e.y + n.y * d, dead: false},
  RING_CAPS.grenades);
  ringFoe(e).reveal = Math.max(ringFoe(e).reveal, 1);
  ringSay(s, RING_TEXT.incoming, q.pid);
}
