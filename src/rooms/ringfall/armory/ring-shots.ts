// Projectiles (legacy hUpdateShots, hTrack): player and Marine shots, then enemy bolts. Shots stop at cover and the
// walls, needles and overcharge bolts home in, sniper rounds pierce three enemies, rockets and fuel rods blast.
// Player bullets pass friendly Marines now (only blasts and enemy fire hurt them), so chip damage cannot spoil the
// secret; enemy bolts still hit them.
import {angleDiff, atan2, clamp, cos, distXY, keepWhere, norm, sin, type Vec} from '../../../core/core-api.ts';
import {livingPlayers, tune, type Enemy, type Player, type Sim} from '../../../sim/sim-api.ts';
import {ringRoom, type RingMarine, type RingShot} from '../ringfall-state.ts';
import {RING_TUNE} from '../ringfall-tuning.ts';
import {ringBurst} from '../field/ring-fx.ts';
import {ringBlocked, ringSegmentHit, ringTravel} from '../field/ring-geometry.ts';
import {ringDamage} from '../squads/ring-damage.ts';
import {ringHitMarine} from '../mission/ring-marines.ts';
import {ringHurt} from './ring-armor.ts';
import {ringBlast} from './ring-blast.ts';

const WALL_COLOR: Readonly<Record<string, string>> = {needle: '#e6a9f8', plasma: '#80e4ff'};

export function ringStepShots(s: Sim): void {
  const r = ringRoom(s), foes = s.w.enemies.filter(e => !e.dead && e.spawn <= 0);
  for (const b of r.shots) {
    if (b.dead) continue;
    if (b.kind === 'needle' || b.kind === 'overcharge') {
      home(s, b, foes, b.kind === 'needle' ? tune(s, RING_TUNE.needleTurn) : 1.5);
    }
    const wall = ringTravel(b, s.dt);
    strike(s, b);
    if (b.dead || (!wall && b.t > 0)) continue;
    b.dead = true;
    if (b.kind === 'rocket') rocket(s, b);
    else if (wall) ringBurst(s, b.x, b.y, WALL_COLOR[b.kind] ?? '#dccaa0', 0.22);
  }
  keepWhere(r.shots, b => !b.dead);
}

// Every enemy the shot's path crossed this step, nearest first.
function strike(s: Sim, b: RingShot): void {
  const hits: {e: Enemy; t: number}[] = [];
  for (const e of s.w.enemies) {
    if (e.dead || e.spawn > 0 || b.hits.includes(e.id)) continue;
    const t = ringSegmentHit(b.px, b.py, b.x, b.y, b.r, e.x, e.y, e.r);
    if (t >= 0) hits.push({e, t});
  }
  hits.sort((a, c) => a.t - c.t);
  for (const {e, t} of hits) {
    if (b.dead) break;
    const owner = s.w.players[b.owner];
    if (owner) owner.stats.hits++;
    s.w.team.hits++;
    if (b.kind === 'rocket') { place(b, t); rocket(s, b); b.dead = true; break; }
    b.hits.push(e.id);
    ringDamage(s, e, b.damage, b.kind === 'marine' ? 'kinetic' : b.kind, b.owner, {x: b.px, y: b.py});
    if (b.gun !== 'sniper' || b.hits.length >= 3) b.dead = true;
  }
}

const place = (b: RingShot, t: number): void => {
  const n = norm(b.x - b.px, b.y - b.py);
  b.x = b.px + n.x * t; b.y = b.py + n.y * t;
};
const rocket = (s: Sim, b: RingShot): void => ringBlast(s, b.x, b.y, 96, b.damage, 'rocket', b.owner, true, false);

// Turn toward the best target ahead: near, within 1.15 rad of the heading and in sight.
function home(s: Sim, b: RingShot, targets: readonly Vec[], turn: number): void {
  const a = atan2(b.vy, b.vx);
  let best: Vec | null = null, score = Infinity;
  for (const e of targets) {
    const d = distXY(b.x, b.y, e.x, e.y), off = Math.abs(angleDiff(a, atan2(e.y - b.y, e.x - b.x)));
    if (d < 400 && off < 1.15 && d + off * 70 < score && !ringBlocked(b, e)) { best = e; score = d + off * 70; }
  }
  if (!best) return;
  const heading = a + clamp(angleDiff(a, atan2(best.y - b.y, best.x - b.x)), -turn * s.dt, turn * s.dt);
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  b.vx = cos(heading) * speed; b.vy = sin(heading) * speed;
}

// Enemy bolts: the nearest living player or Marine on the path takes it. Fuel rods blast on contact or a wall.
export function ringStepBolts(s: Sim): void {
  const r = ringRoom(s), living = livingPlayers(s);
  for (const b of r.bolts) {
    if (b.dead) continue;
    if (b.kind === 'eNeedle') home(s, b, living, 0.95);
    const wall = ringTravel(b, s.dt);
    let first = Infinity, player: Player | null = null, marine: RingMarine | null = null;
    for (const q of living) {
      const d = ringSegmentHit(b.px, b.py, b.x, b.y, b.r, q.x, q.y, q.r - 1);
      if (d >= 0 && d < first) { first = d; player = q; }
    }
    for (const m of r.marines) {
      const d = m.dead ? -1 : ringSegmentHit(b.px, b.py, b.x, b.y, b.r, m.x, m.y, m.r);
      if (d >= 0 && d < first) { first = d; marine = m; player = null; }
    }
    if (player || marine) {
      b.dead = true;
      if (b.kind === 'fuel') { place(b, first); ringBlast(s, b.x, b.y, 62, b.damage, 'fuel', -1, false, true); }
      else if (marine) ringHitMarine(s, marine);
      else if (player) ringHurt(s, player, b.damage);
    } else if (wall || b.t <= 0) {
      b.dead = true;
      if (b.kind === 'fuel' && wall) ringBlast(s, b.x, b.y, 62, b.damage, 'fuel', -1, false, true);
      else if (wall) ringBurst(s, b.x, b.y, '#84d8ed', 0.18);
    }
  }
  keepWhere(r.bolts, b => !b.dead);
}
