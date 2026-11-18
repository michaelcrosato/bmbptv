// The three Marines (legacy 6129-6135, hHitMarine 5807): walk up to one to rally them; rallied Marines follow the
// nearest player in a line, fire at the nearest visible enemy (the kill is the player's), and lose 1 HP per hit
// from enemy fire and any blast. They never heal. Keeping all three at 80+ HP is part of the secret.
import {atan2, cos, dist, dist2, lineRef, minBy, norm, pushRolling, sin} from '../../../core/core-api.ts';
import {floatText, livingPlayers, nextId, tune, type Player, type Sim} from '../../../sim/sim-api.ts';
import {RING_FLOATS} from '../ringfall.data.ts';
import {RING_CAPS, ringRoom, type RingMarine} from '../ringfall-state.ts';
import {RING_SHARED, RING_TUNE} from '../ringfall-tuning.ts';
import {ringCloaked} from '../field/ring-cloak.ts';
import {ringBurst, ringSay} from '../field/ring-fx.ts';
import {ringBlocked, ringMove, ringSafe} from '../field/ring-geometry.ts';
import {ringRoute} from '../field/ring-route.ts';
import {ringPlayerOf} from '../armory/ring-armor.ts';

export const RING_MARINE_HP = 100;

export function ringStepMarines(s: Sim): void {
  const r = ringRoom(s), living = livingPlayers(s);
  for (const m of r.marines) {
    m.hitT = Math.max(0, m.hitT - s.dt);
    const near = minBy(living, q => dist2(q, m));
    if (m.dead || !near) continue;
    if (!m.saved && dist(m, near) < 30) rally(s, m, near);
    if (!m.saved || tune(s, RING_SHARED.freezeAI)) continue;
    follow(s, m, near);
    shoot(s, m, near);
  }
}

function rally(s: Sim, m: RingMarine, q: Player): void {
  const r = ringRoom(s), rp = ringPlayerOf(s, q);
  m.saved = true;
  r.stats.marines++;
  rp.hp = Math.min(tune(s, RING_TUNE.health), rp.hp + 25);
  ringBurst(s, m.x, m.y, '#cadf99', 0.8);
  ringSay(s, lineRef('room.ringfall.rallied', {n: r.marines.filter(x => x.saved).length}));
}

function follow(s: Sim, m: RingMarine, q: Player): void {
  const goal = ringSafe(q.x + (m.id - 1) * 30, q.y + 37, 9);
  if (dist(m, goal) <= 38) return;
  const body = {x: m.x, y: m.y, r: m.r}, next = ringRoute(ringRoom(s), -100 - m.id, body, goal);
  const n = norm(next.x - m.x, next.y - m.y);
  ringMove(body, n.x * 145 * s.dt, n.y * 145 * s.dt);
  m.x = body.x; m.y = body.y; m.walk += s.dt * 7;
}

// Supporting fire: 800 u/s rounds every 0.65 s at the nearest visible enemy within 430.
function shoot(s: Sim, m: RingMarine, q: Player): void {
  m.fireT -= s.dt;
  if (m.fireT > 0 || !tune(s, RING_TUNE.marineFire)) return;
  m.fireT = 0.65;
  const target = minBy(s.w.enemies.filter(e => !e.dead && e.spawn <= 0 && dist(m, e) < 430 && !ringCloaked(s.w, e) &&
    !ringBlocked(m, e)), e => dist2(m, e));
  if (!target) return;
  const a = atan2(target.y - m.y, target.x - m.x), c = cos(a), n = sin(a);
  m.aim = a;
  pushRolling(ringRoom(s).shots, {id: nextId(s), x: m.x, y: m.y, px: m.x, py: m.y, vx: c * 800, vy: n * 800, t: 0.7,
    r: 2, damage: tune(s, RING_TUNE.marineDamage), kind: 'marine', gun: 'assault', owner: q.pid, hits: [],
    dead: false}, RING_CAPS.shots);
}

// A Marine takes a hit (only while the fight is on).
export function ringHitMarine(s: Sim, m: RingMarine): void {
  const r = ringRoom(s);
  if (m.dead || m.hp <= 0 || s.w.phase !== 'combat' || r.ready > 0) return;
  m.hp = Math.max(0, m.hp - 1); m.hitT = 0.2;
  ringBurst(s, m.x, m.y, '#e6c897', 0.3);
  if (m.hp > 0) return;
  m.dead = true; m.fireT = 0;
  r.stats.marineDeaths++;
  ringSay(s, lineRef('room.ringfall.marine_down', {n: m.id + 1, k: r.marines.filter(x => !x.dead).length}));
  floatText(s, lineRef('room.ringfall.float.marine'), m.x, m.y - 25, RING_FLOATS.marine, 2);
}
