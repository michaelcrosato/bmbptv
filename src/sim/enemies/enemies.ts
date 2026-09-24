// Ordinary enemies: spawning at doors, the standard AI for every ordinary type, separation and contact damage.
// Plug-in rooms take over their own enemy types through the enemyUpdate hook.
// OWNER: wave-1 agent "enemies-combat". The bodies below are the walking skeleton.
import {atan2, clamp, keepWhere, pushCapped} from '../../core/core-api.ts';
import {healthScale} from '../team/team.ts';
import {hitPlayer, nearestLiving} from '../players/players.ts';
import {LIMITS} from '../world/limits.ts';
import {nextId, randRange, type Sim} from '../world/sim-context.ts';
import {BOUNDS, DOOR_SPOTS, newEnemyBase} from '../world/world-new.ts';
import type {Placement} from '../sim-types.ts';
import type {Enemy} from '../world/world-types.ts';
import {ENEMY_SPECS} from './enemies.data.ts';
import {invalidateGrid, rebuildGrid} from './grid.ts';

export function enemySpec(s: Sim, type: string): readonly [number, number, number, number] {
  const own = s.room?.enemyTypes[type];
  if (own) return own;
  return (ENEMY_SPECS as Record<string, readonly [number, number, number, number]>)[type] ?? ENEMY_SPECS.grunt;
}

// Spawn an enemy at a door (0 N, 1 E, 2 S, 3 W), or at a placement. Returns null when the list is full.
export function spawnEnemy(s: Sim, type: string, door = 0, placement: Placement | null = null): Enemy | null {
  const d = DOOR_SPOTS[door] ?? DOOR_SPOTS[0], vertical = door % 2 === 0;
  const offset = randRange(s, 'enemies', -25, 25);
  const [baseHp, speed, r, value] = enemySpec(s, type);
  const scale = healthScale(s);
  const e = newEnemyBase(nextId(s), type, d.sx + (vertical ? offset : 0), d.sy + (vertical ? 0 : offset));
  Object.assign(e, {baseHp, hpScale: scale, hp: baseHp * scale, maxHp: baseHp * scale, r, value,
    speed: speed + randRange(s, 'enemies', -6, 6), walk: randRange(s, 'enemies', 0, 10),
    shootT: randRange(s, 'enemies', 1.2, 2.1), seed: randRange(s, 'enemies', 0, 6.283185307179586)});
  if (placement) { e.x = placement.x; e.y = placement.y; e.spawn = 0; }
  e.heading = e.aim = atan2(280 - e.y, 480 - e.x);
  e.room = s.room?.initEnemy?.(s, e) ?? null;
  if (!pushCapped(s.w.enemies, e, LIMITS.enemies)) return null;
  const doorState = s.w.doors[door as 0 | 1 | 2 | 3];
  if (!placement && doorState) { doorState.timer = 0.8; doorState.warn = 0.35; }
  invalidateGrid(s);
  return e;
}

// Enemies still fighting (not dead, not a boardable wreck).
export function hostileCount(s: Sim): number {
  let n = 0;
  for (const e of s.w.enemies) if (!e.dead && !e.claimable) n++;
  return n;
}

export function stepEnemies(s: Sim): void {
  const {w, dt} = s;
  rebuildGrid(s);
  for (const e of w.enemies) {
    if (e.dead) continue;
    e.hit = Math.max(0, e.hit - dt);
    e.spawn = Math.max(0, e.spawn - dt);
    e.walk += dt * e.speed * 0.16;
    if (s.room?.enemyUpdate?.(s, e)) continue;
    const target = nearestLiving(s, e.x, e.y);
    if (!target) continue;
    e.target = target.pid;
    const dx = target.x - e.x, dy = target.y - e.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
    e.aim = atan2(dy, dx);
    e.x = clamp(e.x + dx / len * e.speed * dt, BOUNDS.l - 2, BOUNDS.r + 2);
    e.y = clamp(e.y + dy / len * e.speed * dt, BOUNDS.t - 4, BOUNDS.b + 4);
    if (len < e.r + target.r && e.spawn <= 0.1) hitPlayer(s, target);
  }
  keepWhere(w.enemies, e => !e.dead);
  invalidateGrid(s);
}
