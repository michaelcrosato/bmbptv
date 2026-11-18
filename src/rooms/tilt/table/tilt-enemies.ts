// The table's small enemies (coil mites, bank-shot sentries, ball thieves) and the three assault waves that bring
// them, mixed with studio raiders; the Engine's reinforcements use the same groups.
import {atan2, clamp, cos, dist, HALF_PI, lineRef, sin, type Vec} from '../../../core/core-api.ts';
import {
  announce, BOUNDS, emitShot, hitPlayer, livingPlayers, nearbyEnemies, nearestLiving, rand, sound, spawnEnemy,
  spawnPickup, tune, type Enemy, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {TILT_BUMPERS} from '../tilt.data.ts';
import {pushFromBumpers} from './tilt-ball.ts';
import {TILT_ENGINE, liveEngine, tBurst, tenemy, tNotice, type TiltState} from '../tilt-state.ts';
import {multiball, serve} from './tilt-table.ts';
import {TILT_KEYS as K, TILT_SHARED as SK} from '../tilt-tuning.ts';

// An enemy shot: bank shots ('tiltBank') bounce once off the walls.
export function tiltShot(s: Sim, e: Enemy, a: number, reach: number, speed: number, bank: boolean, life: number): void {
  emitShot(s, e.x + cos(a) * reach, e.y + sin(a) * reach, cos(a) * speed, sin(a) * speed, bank ? 'tiltBank' : 'tilt',
    e.type);
  const shot = s.w.shots[s.w.shots.length - 1];
  if (shot && shot.id === s.w.nextId) shot.t = life;
}

// Move a table enemy (or a studio raider through the moveEnemy hook): inside the walls, outside bumpers and core.
export function moveTilt(s: Sim, e: Enemy, dx: number, dy: number): void {
  e.x = clamp(e.x + dx, BOUNDS.l, BOUNDS.r);
  e.y = clamp(e.y + dy, BOUNDS.t, BOUNDS.b);
  pushFromBumpers(s, e);
}

export function updateSmall(s: Sim, t: TiltState, e: Enemy): void {
  const er = tenemy(e);
  er.age += s.dt;
  if (e.spawn > 0 || tune(s, SK.freezeAI)) return;
  const p = nearestLiving(s, e.x, e.y);
  if (p) e.target = p.pid;
  let goal: Vec | undefined = p;
  if (e.type === 'tThief' && !er.carry) {
    let best = Infinity;
    for (const b of t.balls) if (b.held < 0 && dist(b, e) < best) { best = dist(b, e); goal = b; }
  }
  if (!goal) return;
  const d = dist(e, goal) || 1;
  let factor = e.type === 'tSentry' ? sentry(s, e, p, d) : 1;
  if (er.carry) {
    factor = -0.65;
    const {l, r, t: top, b} = BOUNDS;
    if (e.x < l + 18 || e.x > r - 18 || e.y < top + 18 || e.y > b - 18) {
      e.dead = true;
      tNotice(s, t, lineRef('room.tilt.stolen'), 2);
      return;
    }
  }
  let vx = (goal.x - e.x) / d, vy = (goal.y - e.y) / d;
  for (const o of nearbyEnemies(s, e.x, e.y)) {
    const l = dist(o, e);
    if (o === e || o.dead || o.type === TILT_ENGINE || l <= 0 || l >= 30) continue;
    vx += (e.x - o.x) / l; vy += (e.y - o.y) / l;
  }
  moveTilt(s, e, vx * e.speed * factor * s.dt, vy * e.speed * factor * s.dt);
  if (p && dist(e, p) < e.r + p.r - 2) hitPlayer(s, p);
}

// Sentries hold their distance and fire a bank shot every few seconds, re-aiming during a half-second telegraph.
function sentry(s: Sim, e: Enemy, p: Player | undefined, d: number): number {
  e.shootT -= s.dt;
  if (p && e.shootT > 0 && e.shootT < 0.5) { e.tell = e.shootT; e.aim = atan2(p.y - e.y, p.x - e.x); }
  if (e.shootT <= 0) {
    e.tell = 0;
    if (tune(s, SK.fire)) {
      tiltShot(s, e, e.aim, 18, tune(s, K.enemyShotSpeed) * tune(s, SK.bulletSpeed) * tune(s, SK.sentryBulletSpeed),
        true, 5);
      sound(s, 'enemyShot');
    }
    e.shootT = tune(s, K.sentryGap) / Math.max(0.01, tune(s, SK.frequency) * tune(s, SK.sentryFrequency));
  }
  return d < 220 ? -0.35 : d < 270 ? 0 : 1;
}

// A small table enemy died: a burst, a carried ball comes back, and one in five drops cash or gold.
export function smallDeath(s: Sim, t: TiltState, e: Enemy, noDrop: boolean): void {
  const er = tenemy(e);
  tBurst(s, e.x, e.y, e.type === 'tThief' ? '#d49eec' : '#f5c47a', 1.1);
  if (er.carry) { er.carry = false; serve(s, t, e.x, e.y, -HALF_PI, er.owner); }
  if (!noDrop && rand(s, 'tilt-drops') < 0.2) {
    spawnPickup(s, rand(s, 'tilt-drops') < 0.65 ? 'cash' : 'gold', e.x, e.y, 14);
  }
}

// Dev Mode's pauses (spawn.stop, sim.freezeAI) hold the assault; "end arrivals" makes the enemies on the table the
// last ones, and the assaults still end once they are gone (legacy stalled there and never allowed multiball).
export function stepAssault(s: Sim, t: TiltState): void {
  if (tune(s, SK.stop) || tune(s, SK.freezeAI)) return;
  const cap = Math.min(140, Math.max(0, tune(s, K.enemyCap)));
  let live = 0;
  for (const e of s.w.enemies) if (!e.dead && e.type !== TILT_ENGINE) live++;
  if (t.stage === 'boss') { if (!t.spawnStopped) bossAdds(s, t, Math.min(cap, 72), live); return; }
  const a = t.assault;
  if (a.done || t.stage !== 'banks') return;
  if (t.spawnStopped) Object.assign(a, {wave: 3, left: 0, breakT: 0});
  if (a.left <= 0 && live === 0) {
    if (a.wave >= 3) {
      a.done = true;
      tNotice(s, t, lineRef('room.tilt.assaults_clear'), 3);
      if (t.targets.every(Boolean)) multiball(s, t);
      return;
    }
    Object.assign(a, {wave: a.wave + 1, left: a.waveSize, breakT: tune(s, K.waveBreak), gap: 0});
    announce(s, lineRef('room.tilt.assault_title', {wave: a.wave}), lineRef(`room.tilt.assault_${a.wave}`), '', 1.6);
    s.w.shots.length = 0;
  }
  if (a.breakT > 0) { a.breakT = Math.max(0, a.breakT - s.dt); return; }
  a.gap -= s.dt * tune(s, SK.rate);
  if (a.left > 0 && a.gap <= 0 && live < cap) {
    const made = spawnGroup(s, t, Math.min(Math.round(tune(s, K.groupSize)), a.left, cap - live), a.wave, false);
    a.left -= made;
    a.gap = made ? tune(s, K.spawnGap) : 0.25;
  }
}

// The Engine's reinforcements: a fresh budget each phase, in groups of up to six.
function bossAdds(s: Sim, t: TiltState, room: number, live: number): void {
  const e = liveEngine(s), er = e && tenemy(e);
  if (!e || !er || e.spawn > 0 || er.pause > 0) return;
  if (t.bossAssault?.phase !== er.phase) t.bossAssault = {phase: er.phase, left: tune(s, K.bossAdds), gap: 3};
  const b = t.bossAssault;
  b.gap -= s.dt * tune(s, SK.rate);
  if (b.left <= 0 || b.gap > 0 || live >= room) return;
  const made = spawnGroup(s, t, Math.min(6, b.left, room - live), er.phase, true);
  b.left -= made;
  b.gap = made ? 4.8 : 0.25;
}

function assaultType(n: number, wave: number, pinball: boolean): string {
  if (pinball) return n < 14 ? 'tMite' : n < 18 ? 'tSentry' : 'tThief';
  if (wave === 2) return n < 11 ? 'grunt' : n < 17 ? 'runner' : 'gunner';
  return n < 8 ? 'tMite' : n < 12 ? 'runner' : n < 16 ? 'tSentry' : n < 18 ? 'gunner' : 'tThief';
}

// A spot along the walls, clear of players (130) and bumpers; tried in a fixed pattern, null if none is free.
function findSpot(group: number, i: number, players: Player[]): Vec | null {
  const {l, r, t, b} = BOUNDS;
  for (let attempt = 0; attempt < 24; attempt++) {
    const side = (group + i + attempt) % 4, u = 0.09 + ((i * 37 + group * 17 + attempt * 23) % 83) / 100;
    const v = side === 0 ? {x: l + u * (r - l), y: t + 30} : side === 1 ? {x: r - 30, y: t + u * (b - t)}
      : side === 2 ? {x: l + u * (r - l), y: b - 30} : {x: l + 30, y: t + u * (b - t)};
    if (players.every(q => dist(q, v) > 130) && TILT_BUMPERS.every(q => dist(q, v) > 50)) return v;
  }
  return null;
}

export function spawnGroup(s: Sim, t: TiltState, count: number, wave: number, boss: boolean): number {
  const a = t.assault, group = a.pulse++, players = livingPlayers(s);
  const pinball = tune(s, K.waveMix) === 'pinball' || wave === 1 || boss;
  let made = 0;
  for (let i = 0; i < count; i++) {
    const at = findSpot(group, i, players);
    if (!at) continue;
    const e = spawnEnemy(s, assaultType((a.totalSpawned + made) % 20, wave, pinball), 0, {...at, facing: 0});
    if (!e) break;
    e.spawn = 1.2;
    e.shootT = 1.5 + (i % 7) * 0.18;
    made++;
  }
  a.totalSpawned += made;
  return made;
}
