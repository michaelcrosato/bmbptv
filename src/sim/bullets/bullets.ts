// Player bullets and enemy shots: flight, the arena edge (Bank Shot bounces a bullet off it once), hits on enemies,
// the boss and players. Hits are tested along the whole path a shot covered in the step, so fast shots never pass
// through a target. Rooms join through bulletStep/shotStep (the whole step of one shot) and bulletContact/shotContact
// (after the move: walls, bounces). Time, What Is Time? slows enemy shots.
import {atan2, clamp, cos, keepWhere, pushCapped, pushRolling, sin} from '../../core/core-api.ts';
import {damageBoss, damageEnemy, splash} from '../combat/combat.ts';
import {shootable, sweepCircle} from '../combat/hit-tests.ts';
import {enemiesAround} from '../enemies/grid.ts';
import {ENEMY_KEYS} from '../enemies/enemies-tuning.ts';
import {enemySlow} from '../perks/perks.ts';
import {rocketBlast} from '../weapons/weapons.ts';
import {hitPlayer, isAlive} from '../players/players.ts';
import {smoke, spark} from '../world/fx.ts';
import {LIMITS} from '../world/limits.ts';
import {nextId, tune, type Sim} from '../world/sim-context.ts';
import {BOUNDS} from '../world/world-new.ts';
import type {TuningKey} from '../../tuning/tuning-api.ts';
import type {BulletSpec} from '../sim-types.ts';
import type {Bullet, Enemy, Player, Shot} from '../world/world-types.ts';

export const BOSS_HIT_ID = -1;           // stands for the boss in a bullet's hitIds
const EDGE = 5;                           // shots end this far outside the arena
const SHOT_LIFE = 7;
const ROCKET_AREA = {x: [65, 895], y: [75, 482]} as const;   // a rocket that runs out explodes inside this box
// The grey trail a rocket leaves: a puff on 3 of every 5 steps, spread out (legacy: a 60% chance per step).
const ROCKET_SMOKE = {steps: [true, false, true, false, true], color: '#84978a', size: 4, life: 0.3} as const;
const BOSS_ATTACKS: TuningKey<boolean> = {key: 'boss.attacks', def: true};
const MAX_ENEMY_RADIUS = 60;             // the largest enemy radius Dev Mode allows

// Player bullet types with their own rules: 'rocket' (splash on the first hit and when it runs out). Every other
// type ('normal', 'laser', 'tossed', ...) is a plain shot; `pierce` lets it pass through that many more enemies.
export function addBullet(s: Sim, spec: BulletSpec): Bullet | null {
  const b: Bullet = {id: nextId(s), px: spec.x, py: spec.y, level: 1, pierce: 0, bounce: 0, blastScale: 1, hitIds: [],
    dead: false, ...spec};
  return pushCapped(s.w.bullets, b, LIMITS.bullets) ? b : null;
}

// Per-source speed handles: enemy.<source>.bulletSpeed (a room may declare its own).
const sourceKeys: Record<string, TuningKey<number>> = {};
function sourceSpeedKey(source: string): TuningKey<number> {
  return (sourceKeys[source] ??= Object.freeze({key: `enemy.${source}.bulletSpeed`, def: 1}));
}

// An enemy or boss shot with velocity (vx, vy), used as given (callers apply their speed tuning) but for Time, What Is
// Time?'s slowdown. Dev Mode can stop enemy fire (enemy.fire) and the boss's attacks (boss.attacks, source 'house').
// 'big' shots are larger.
export function emitShot(s: Sim, x: number, y: number, vx: number, vy: number, type = 'normal',
  source = 'enemy'): void {
  if (!tune(s, ENEMY_KEYS.fire) || (source === 'house' && !tune(s, BOSS_ATTACKS))) return;
  const slow = enemySlow(s);
  const shot: Shot = {id: nextId(s), x, y, vx: vx * slow, vy: vy * slow, t: SHOT_LIFE, r: type === 'big' ? 6 : 4, type,
    source, dead: false};
  pushCapped(s.w.shots, shot, LIMITS.shots);
}

// An ordinary enemy's shot by angle and base speed, scaled by enemy.bulletSpeed and enemy.<source>.bulletSpeed.
export function shootAt(s: Sim, x: number, y: number, angle: number, speed: number, type = 'normal',
  source = 'enemy'): void {
  const v = speed * tune(s, ENEMY_KEYS.bulletSpeed) * tune(s, sourceSpeedKey(source));
  emitShot(s, x, y, cos(angle) * v, sin(angle) * v, type, source);
}

const outside = (x: number, y: number) =>
  x < BOUNDS.l - EDGE || x > BOUNDS.r + EDGE || y < BOUNDS.t - EDGE || y > BOUNDS.b + EDGE;

// Bank Shot: a bullet that crossed the arena edge this step comes back off it, once.
function bounce(b: Bullet): void {
  if (b.bounce <= 0) return;
  const flipX = b.x < BOUNDS.l || b.x > BOUNDS.r, flipY = b.y < BOUNDS.t || b.y > BOUNDS.b;
  if (!flipX && !flipY) return;
  if (flipX) { b.x = b.x < BOUNDS.l ? 2 * BOUNDS.l - b.x : 2 * BOUNDS.r - b.x; b.vx = -b.vx; }
  if (flipY) { b.y = b.y < BOUNDS.t ? 2 * BOUNDS.t - b.y : 2 * BOUNDS.b - b.y; b.vy = -b.vy; }
  b.angle = atan2(b.vy, b.vx);
  b.bounce--;
}

export function stepBullets(s: Sim): void {
  const {w, dt} = s;
  for (const b of w.bullets) {
    if (b.dead || s.room?.bulletStep?.(s, b)) continue;
    b.px = b.x; b.py = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt;
    bounce(b);
    if (b.type === 'rocket' && ROCKET_SMOKE.steps[(w.tick + b.id) % ROCKET_SMOKE.steps.length]) {
      smoke(s, b.px, b.py, ROCKET_SMOKE.color, ROCKET_SMOKE.size, ROCKET_SMOKE.life);
    }
    if (s.room?.bulletContact?.(s, b) || b.dead) continue;
    hitTargets(s, b);   // the last stretch still counts: a shot that runs out or leaves the floor hits on its way
    if (!b.dead && (b.t <= 0 || outside(b.x, b.y))) expire(s, b);
  }
  keepWhere(w.bullets, b => !b.dead);
}

// Out of time or off the floor: a rocket goes off (a smaller, weaker blast), anything else fizzles.
function expire(s: Sim, b: Bullet): void {
  b.dead = true;
  if (b.type !== 'rocket') { spark(s, b.x, b.y, '#ffd766', 3, 80); return; }
  splash(s, clamp(b.x, ROCKET_AREA.x[0], ROCKET_AREA.x[1]), clamp(b.y, ROCKET_AREA.y[0], ROCKET_AREA.y[1]),
    rocketBlast(s, b) * 48 / 61, b.damage * 0.8, b.owner);
}

// Co-op prediction (a guest's own copy of the World): every player shot flies one step as stepBullets moves it, but
// touches nothing (the host decides hits); a shot out of time or off the floor ends.
export function flyBullets(s: Sim): void {
  for (const b of s.w.bullets) {
    b.px = b.x; b.py = b.y;
    b.x += b.vx * s.dt; b.y += b.vy * s.dt; b.t -= s.dt;
    bounce(b);
  }
  keepWhere(s.w.bullets, b => b.t > 0 && !outside(b.x, b.y));
}

// Whether a player shot's path this step (px, py to x, y) ends on a target in this World: its first contact for a
// rocket, or more contacts than it has pierce left. Changes nothing: a co-op guest asks it about the enemies it draws.
export function shotStops(s: Sim, b: Bullet): boolean {
  return pathHits(s, b).length > (b.type === 'rocket' ? 0 : b.pierce);
}

// Everything the bullet touches along its path this step, nearest first: a rocket blows up at the first contact;
// any other shot damages targets in order, spending one pierce on each, until it is used up.
function hitTargets(s: Sim, b: Bullet): void {
  const hits = pathHits(s, b), first = hits[0];
  if (!first) return;
  countHit(s, b);
  if (b.type === 'rocket') {
    b.dead = true;
    splash(s, b.px + (b.x - b.px) * first.t, b.py + (b.y - b.py) * first.t, rocketBlast(s, b), b.damage, b.owner);
    return;
  }
  for (const h of hits) {
    if (h.e && (h.e.dead || h.e.claimable)) continue;   // an earlier hit this step already finished it
    if (h.e) {
      damageEnemy(s, h.e, b.damage, {kind: 'normal', owner: b.owner});
      pushRolling(b.hitIds, h.e.id, LIMITS.hitIds);
    } else {
      damageBoss(s, b.damage, b.owner);
      pushRolling(b.hitIds, BOSS_HIT_ID, LIMITS.hitIds);
      spark(s, b.px + (b.x - b.px) * h.t, b.py + (b.y - b.py) * h.t, '#ffc59a', 5, 90);
    }
    if (b.pierce > 0) b.pierce--;
    else { b.dead = true; return; }
  }
}

// A contact along the path: an enemy, or the boss (e null), at fraction t of the step's move.
interface PathHit { e: Enemy | null; t: number }

// The search covers half the move, the bullet and the largest enemy Dev Mode allows, around the move's midpoint.
function pathHits(s: Sim, b: Bullet): PathHit[] {
  const dx = b.x - b.px, dy = b.y - b.py, half = Math.sqrt(dx * dx + dy * dy) / 2, hits: PathHit[] = [];
  for (const e of enemiesAround(s, b.px + dx / 2, b.py + dy / 2, half + b.r + MAX_ENEMY_RADIUS)) {
    if (!shootable(s, e, b.hitIds)) continue;
    const t = sweepCircle(b.px, b.py, b.x, b.y, e.x, e.y, e.r + b.r);
    if (t !== null) hits.push({e, t});
  }
  const bossT = bossContact(s, b);
  if (bossT !== null) hits.push({e: null, t: bossT});
  return hits.sort((a, c) => a.t - c.t);
}

// A bullet counts one hit however many targets it pierces (accuracy is hits per shot, never above 100%).
function countHit(s: Sim, b: Bullet): void {
  if (b.hitIds.length) return;
  s.w.team.hits++;
  const shooter = s.w.players[b.owner];
  if (shooter) shooter.stats.hits++;
}

// The boss can be hit only in its fight phase and not during a phase break (shots pass through it then).
function bossContact(s: Sim, b: Bullet): number | null {
  const boss = s.w.boss;
  if (!boss || boss.dead || s.w.phase !== 'boss' || boss.transitionT > 0 || b.hitIds.includes(BOSS_HIT_ID)) return null;
  return sweepCircle(b.px, b.py, b.x, b.y, boss.x, boss.y, boss.r + b.r);
}

export function stepShots(s: Sim): void {
  const {w, dt} = s;
  for (const shot of w.shots) {
    if (shot.dead || s.room?.shotStep?.(s, shot)) continue;
    const x0 = shot.x, y0 = shot.y;
    shot.x += shot.vx * dt; shot.y += shot.vy * dt; shot.t -= dt;
    if (s.room?.shotContact?.(s, shot) || shot.dead) continue;
    if (shot.t <= 0 || outside(shot.x, shot.y)) { shot.dead = true; continue; }
    const target = firstPlayerHit(s, shot, x0, y0);
    // The shot is used up even when protection blocks the hit.
    if (target) { shot.dead = true; hitPlayer(s, target); }
  }
  keepWhere(w.shots, shot => !shot.dead);
}

// The living player the shot reaches first along its move this step, if any.
function firstPlayerHit(s: Sim, shot: Shot, x0: number, y0: number): Player | null {
  let best: Player | null = null, at = 2;
  for (const p of s.w.players) {
    if (!isAlive(p)) continue;
    const t = sweepCircle(x0, y0, shot.x, shot.y, p.x, p.y, p.r + shot.r - 2);
    if (t !== null && t < at) { best = p; at = t; }
  }
  return best;
}
