// The kit's state helpers: creating the shared parts of the three state shapes, reading them back, and the shared
// Dev Mode switches the kit honours (declared by the shared simulation; read here by key).
import {
  enemyRoom, playerRoom, roomRecord, roomState, tune, type Enemy, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import type {TuningKey} from '../../../tuning/tuning-api.ts';
import type {AnyKitDef, KitEnemy, KitPlayer, KitState} from '../kit-types.ts';

// Shared switches (sim tuning, legacy names). The kit reads them; the shared simulation declares them.
export const SHARED_KEYS = {
  enemyFire: {key: 'enemy.fire', def: true} as TuningKey<boolean>,
  freezeAI: {key: 'sim.freezeAI', def: false} as TuningKey<boolean>,
  spawnStop: {key: 'spawn.stop', def: false} as TuningKey<boolean>,
  supplies: {key: 'spawn.supplies', def: true} as TuningKey<boolean>,
  frequency: {key: 'enemy.frequency', def: 1} as TuningKey<number>,
  bulletSpeed: {key: 'enemy.bulletSpeed', def: 1} as TuningKey<number>,
  rocketBlast: {key: 'weapon.rocket.blast', def: 61} as TuningKey<number>,
};

// Enemies still fading in are immune (the shared rule): hits, swings and sweeps pass them.
export const SPAWN_IMMUNE = 0.34;

// A per-type shared value such as enemy.xFuse.frequency.
export function typeTune(s: Sim, type: string, name: string): number {
  return tune(s, {key: `enemy.${type}.${name}`, def: 1});
}

// A return visit finds the room's counters as the boss left them (the saved summary), e.g. the receiver's 12/12.
export function newKitState(s: Sim, def: AnyKitDef, returning: boolean): KitState {
  const saved = returning ? roomRecord(s, def.id).extra : {}, stats: Record<string, number> = {};
  for (const [k, v] of Object.entries(def.stats)) stats[k] = saved[k] ?? v;
  return {id: def.id, time: 0, stage: returning ? 'clear' : 'intro', ready: returning ? 0 : tune(s, def.keys.ready),
    wave: 0, spawnT: 1, spawnStopped: false, supplyT: 5, supplies: 0, bossId: -1, nextId: 0, stats};
}

export function newKitEnemy(): KitEnemy {
  return {age: 0, phase: 1, pause: 0, windup: 0, hitCD: 0, weak: 0, held: -1, capture: 0};
}

// The active kit room's state, or null when the World holds another room's state.
export function kitState<R extends KitState = KitState>(s: Sim): R | null {
  const st = roomState<R | null>(s);
  return st && typeof st === 'object' && 'stage' in st && 'stats' in st ? st : null;
}

// A player's kit part. A player who joined after the room began gets one on first use.
export function kitPlayer<P extends KitPlayer = KitPlayer>(s: Sim, def: AnyKitDef, p: Player): P {
  if (!p.room) p.room = def.newPlayer(s, p, {cd: 0});
  return playerRoom<P>(p);
}

// An enemy's kit part. Enemies are created with one (initEnemy); a stray one gets one on first use.
export function kitEnemy<E extends KitEnemy = KitEnemy>(e: Enemy): E {
  if (!e.room) e.room = newKitEnemy();
  return enemyRoom<E>(e);
}

// The living boss, or null.
export function bossOf(s: Sim): Enemy | null {
  const st = kitState(s);
  if (!st || st.bossId < 0) return null;
  return s.w.enemies.find(e => e.id === st.bossId && !e.dead) ?? null;
}

export function liveEnemies(s: Sim): number {
  let n = 0;
  for (const e of s.w.enemies) if (!e.dead) n++;
  return n;
}

// A new id for the room's own things (bombs, rocks, loot).
export function kitId(st: KitState): number { return ++st.nextId; }

// Room counters, created on first use.
export function bump(st: KitState, stat: string, n = 1): number {
  st.stats[stat] = (st.stats[stat] ?? 0) + n;
  return st.stats[stat] as number;
}
