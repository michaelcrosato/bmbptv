// Small helpers every part of the Gauntlet uses: dungeon bursts, drops placed clear of walls, floor marks, counts
// and the dungeon enemy spawner.
import {pushCapped, type Vec} from '../../../core/core-api.ts';
import {
  clearWave, emit, nearestLiving, nextId, spawnEnemy, spawnPickup, tune, type Enemy, type Pickup, type Player,
  type Sim,
} from '../../../sim/sim-api.ts';
import {GNT} from '../gauntlet-tuning.ts';
import {gntBlockedIn, gntSafe, gntWalls} from './gauntlet-walls.ts';

// A dungeon burst (particles and a ring). The view draws it; the seed makes it look the same everywhere.
export function gntBurst(s: Sim, x: number, y: number, color: string, power = 1): void {
  const seed = (s.w.tick * 7919 + Math.round(x) * 131 + Math.round(y) * 17 + s.events.length) >>> 0;
  emit(s, {k: 'fx', fx: 'room', name: 'burst', x, y, seed, a: power, b: tune(s, GNT.keys.particles), color});
}

// A ring that grows to radius r (the potion's purge).
export function gntRing(s: Sim, x: number, y: number, r: number, color: string): void {
  emit(s, {k: 'fx', fx: 'room', name: 'ring', x, y, seed: 0, a: r, b: 0.6, color});
}

// Place a pickup on free floor near (x, y).
export function gntDrop(s: Sim, type: string, x: number, y: number, ttl = 9999): Pickup | null {
  const item = spawnPickup(s, type, x, y, ttl);
  if (!item) return null;
  const spot = gntSafe(s, x, y, 12);
  item.x = spot.x;
  item.y = spot.y;
  return item;
}

// A warning mark on the floor that strikes when its time runs out (lobbed bones, the King's runes).
export function gntMark(s: Sim, type: string, at: Vec, r: number, t: number, cap: number): void {
  pushCapped(s.w.hazards, {id: nextId(s), type, x: at.x, y: at.y, r, t, max: t, warn: t, damage: 25, hit: false,
    source: 'gauntlet'}, cap);
}

// Spawn a dungeon enemy on free floor; it rises from a rune for 0.8 s.
export function gntSpawn(s: Sim, type: string, x: number, y: number): Enemy | null {
  const e = spawnEnemy(s, type, 2, {x, y, facing: 0});
  if (!e) return null;
  Object.assign(e, gntSafe(s, x, y, e.r));
  e.spawn = 0.8;
  return e;
}

export function gntLiveCount(s: Sim): number {
  let n = 0;
  for (const e of s.w.enemies) if (!e.dead) n++;
  return n;
}

export function gntTarget(s: Sim, e: Enemy): Player | undefined { return nearestLiving(s, e.x, e.y); }

// Players still in the room with a life left (dead ones included while they wait to respawn).
export function gntInPlay(s: Sim): Player[] { return s.w.players.filter(p => p.connected && p.lives > 0); }

// The room is clear: the shared clear sequence, then any prize it dropped inside a wall moves to free floor (an item
// in a wall could be neither seen nor collected).
export function gntClearWave(s: Sim): void {
  clearWave(s);
  const walls = gntWalls(s);
  for (const item of s.w.pickups) {
    if (!item.collected && gntBlockedIn(walls, item.x, item.y, 12)) Object.assign(item, gntSafe(s, item.x, item.y, 12));
  }
}
