// Robotron's shared helpers: placing robots and humans away from players, spawning with a warm-up, notices and the
// room's seeded effects (bursts and rings the view draws).
import {clamp, dist, TAU, type LineRef, type Vec} from '../../../core/core-api.ts';
import {
  a11y, BOUNDS, emit, healthScale, livingPlayers, randInt, randRange, spawnEnemy, tune, type Enemy, type Player,
  type Sim,
} from '../../../sim/sim-api.ts';
import {ROB_HUMAN_BOX, ROB_HUMAN_GAP, ROB_SPECS} from '../robotron.data.ts';
import {isRobType, ROB_LIMITS, robEnemy, type RobHuman, type RobotronState} from './robotron-state.ts';
import {ROB_KEYS, ROB_SHARED, ROB_TYPE_KEYS} from '../robotron-tuning.ts';

export interface RobBox { l: number; r: number; t: number; b: number }

// The living players, nearest first to (x, y) when asked.
export function robNearest(list: readonly Player[], x: number, y: number): Player | undefined {
  let best: Player | undefined, bestD = Infinity;
  for (const q of list) {
    const d = (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y);
    if (d < bestD) { best = q; bestD = d; }
  }
  return best;
}

// A spot inside `box` with room around it: away from living players (the safe radius), live robots and, when asked
// (humanGap not null), `humanGap` clear of alive humans. Up to 100 tries; the first good one wins, else the best seen.
export function robSafeSpot(s: Sim, r: RobotronState, radius: number, humanGap: number | null, box: RobBox): Vec {
  const players = livingPlayers(s), safe = tune(s, ROB_KEYS.safeRadius);
  let best: Vec = {x: (box.l + box.r) / 2, y: box.t + radius}, rating = -Infinity;
  for (let i = 0; i < 100; i++) {
    const v = {x: randRange(s, 'robotron-spawn', box.l, box.r), y: randRange(s, 'robotron-spawn', box.t, box.b)};
    let score = 500;
    for (const q of players) score = Math.min(score, dist(v, q) - safe - radius);
    for (const e of s.w.enemies) if (!e.dead) score = Math.min(score, dist(v, e) - e.r - radius - 8);
    if (humanGap !== null) {
      for (const h of r.humans) if (h.status === 'alive') score = Math.min(score, dist(v, h) - radius - humanGap);
    }
    if (score > rating) { rating = score; best = v; }
    if (score >= 0) return v;
  }
  return best;
}

export const robInset = (pad: number): RobBox =>
  ({l: BOUNDS.l + pad, r: BOUNDS.r - pad, t: BOUNDS.t + pad, b: BOUNDS.b - pad});

function liveCount(s: Sim): number {
  let n = 0;
  for (const e of s.w.enemies) if (!e.dead) n++;
  return n;
}

// A robot at a spot (or a safe one) that warms up for `warmup` seconds before it moves, fires or can be hurt.
export function robSpawn(s: Sim, r: RobotronState, type: string, spot: Vec | null, warmup: number): Enemy | null {
  if (!isRobType(type) || liveCount(s) >= tune(s, ROB_KEYS.enemyCap)) return null;
  const spec = ROB_SPECS[type], gap = type === 'rHulk' ? ROB_HUMAN_GAP.rHulk : ROB_HUMAN_GAP.any;
  const v = spot ?? robSafeSpot(s, r, spec[2], gap, robInset(spec[2] + 8));
  const e = spawnEnemy(s, type, 0, {x: v.x, y: v.y, facing: 0}), k = ROB_TYPE_KEYS[type];
  if (!e || !k) return null;
  // Dev Mode's per-type values, applied without the shared speed jitter (the table speed, as players knew it).
  e.baseHp = tune(s, k.hp) * tune(s, ROB_SHARED.enemyHp);
  e.hpScale = healthScale(s);
  e.hp = e.maxHp = e.baseHp * e.hpScale;
  e.r = tune(s, k.radius);
  e.value = tune(s, k.value);
  e.speed = tune(s, k.speed) * tune(s, ROB_SHARED.enemySpeed);
  e.x = clamp(v.x, BOUNDS.l, BOUNDS.r);
  e.y = clamp(v.y, BOUNDS.t + e.r, BOUNDS.b - e.r);
  e.spawn = warmup;
  e.heading = e.seed;                    // factories drift along this and turn back at walls
  robEnemy(e).warm = Math.max(0.01, warmup);
  return e;
}

// A new human for this wave, at a spot (clamped into the walk box) or a safe one.
export function robAddHuman(s: Sim, r: RobotronState, spot: Vec | null, style: number | null = null): RobHuman | null {
  if (r.humans.length >= ROB_LIMITS.humans) return null;
  const b = ROB_HUMAN_BOX, v = spot ?? robSafeSpot(s, r, 11, null, b);
  const id = ++r.serial;
  const h: RobHuman = {id, x: clamp(v.x, b.l, b.r), y: clamp(v.y, b.t, b.b), style: style ?? id % 3,
    status: 'alive', angle: randRange(s, 'robotron-humans', 0, TAU), turnT: randRange(s, 'robotron-humans', 0.3, 1.5),
    walk: randRange(s, 'robotron-humans', 0, 6), captor: 0, progress: 0, safeT: 1.8};
  r.humans.push(h);
  r.total++;
  r.waveTotal++;
  return h;
}

// The room's notice line: drawn on screen by the view (in the context prompt's place) and read out by screen readers.
export function robNotice(s: Sim, r: RobotronState, text: LineRef, seconds = 3): void {
  r.notice = text;
  r.noticeT = seconds;
  r.noticeMax = Math.max(0.01, seconds);
  a11y(s, text);
}

// A burst of pixel fragments (power scales count and speed); a strong one also rings.
export function robBurst(s: Sim, r: RobotronState, x: number, y: number, color: string, power = 1): void {
  emit(s, {k: 'fx', fx: 'room', name: 'burst', x, y, seed: randInt(s, 'robotron-fx', 0, 0x7fffffff), a: power,
    b: r.look.particles, color});
}

// A square ring growing to `radius` over `life` seconds.
export function robRing(s: Sim, x: number, y: number, color: string, radius = 80, life = 0.4): void {
  emit(s, {k: 'fx', fx: 'room', name: 'ring', x, y, seed: 0, a: radius, b: life, color});
}
