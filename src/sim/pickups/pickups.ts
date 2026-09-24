// Pickups on the floor: placing them, their lifetimes, the magnet pull toward the nearest player who may take them,
// touch collection, weapon supply drops, and the random gun and prize rolls. What each item does is in
// pickup-collect.ts.
import {clamp, cos, dist2, keepWhere, pushCapped, sin, TAU} from '../../core/core-api.ts';
import {isAlive, livingPlayers} from '../players/players.ts';
import {bonusValue} from '../rewards/rewards.ts';
import {LIMITS} from '../world/limits.ts';
import {nextId, rand, randPick, randRange, tune, type Sim} from '../world/sim-context.ts';
import type {Pickup, Player, SpecialWeaponId} from '../world/world-types.ts';
import {collect} from './pickup-collect.ts';
import {PICKUP_KEYS} from './pickups-tuning.ts';
import {PICKUP_AREA, PICKUP_REACH, PRIZES} from './prizes.data.ts';
import {GUN_DROPS} from '../weapons/weapons.data.ts';

export {collect} from './pickup-collect.ts';
export {PRIZES} from './prizes.data.ts';

const GOLDEN_ANGLE = 2.399963229728653;   // spreads each item's bob phase without using a random stream

// Place an item (clamped to the floor area). ttl: seconds before it vanishes. owner: -1 for anyone, or the one
// player who may take it. Returns null when the room took it over (a weapon rack) or the list is full.
export function spawnPickup(s: Sim, type: string, x: number, y: number, ttl: number = PICKUP_AREA.ttl,
  owner = -1): Pickup | null {
  if (s.room?.spawnPickup?.(s, type, x, y, ttl)) return null;
  const id = nextId(s);
  const item: Pickup = {id, type, x: clamp(x, PICKUP_AREA.x[0], PICKUP_AREA.x[1]),
    y: clamp(y, PICKUP_AREA.y[0], PICKUP_AREA.y[1]), t: ttl, max: ttl, bob: (id * GOLDEN_ANGLE) % TAU,
    collected: false, owner};
  return pushCapped(s.w.pickups, item, LIMITS.pickups) ? item : null;
}

// One of the six special weapons, uniformly.
export function randomGunDrop(s: Sim, streamName = 'drops'): SpecialWeaponId {
  return randPick(s, streamName, GUN_DROPS);
}

// A random prize by the PRIZES weights (the Mystery prize is never rolled).
export function pickPrize(s: Sim, streamName = 'drops'): string {
  let roll = rand(s, streamName) * 100;
  for (const [type, prize] of Object.entries(PRIZES)) {
    roll -= prize.weight;
    if (roll < 0) return type;
  }
  return 'toaster';
}

export function isPrize(type: string): boolean { return Object.hasOwn(PRIZES, type); }

// A payout after this player's PRIZES bonus, in whole dollars.
export function prizePayout(s: Sim, p: Player, value: number): number {
  return Math.round(value * (1 + bonusValue(s, p, 'prize')));
}

// How far this player's magnet reaches now: 55 units (69 in prize rooms, 210 in the jackpot), times the pull-range
// bonus and the Dev multiplier.
export function pickupRange(s: Sim, p: Player): number {
  const phase = s.w.phase;
  const base = phase === 'jackpot' ? PICKUP_REACH.jackpot
    : phase === 'bonus' || phase === 'secretBonus' ? PICKUP_REACH.bonusRoom : PICKUP_REACH.base;
  return base * (1 + bonusValue(s, p, 'magnet')) * tune(s, PICKUP_KEYS.magnet);
}

export function touchRadius(p: Player): number { return p.vehicle ? PICKUP_REACH.vehicleTouch : PICKUP_REACH.touch; }

// A weapon supply (a random gun unless named) 75-140 units from a living player: the one given, else one chosen at
// random, so in co-op every player gets supplies. Lasts 17 s.
export function supplyDrop(s: Sim, type?: string, near?: Player): Pickup | null {
  const living = livingPlayers(s);
  const p = near ?? (living.length ? randPick(s, 'supply', living) : s.w.players[0]);
  if (!p) return null;
  const kind = type ?? randomGunDrop(s, 'supply');
  const a = randRange(s, 'supply', 0, TAU);
  const d = randRange(s, 'supply', PICKUP_AREA.supplyDistance[0], PICKUP_AREA.supplyDistance[1]);
  return spawnPickup(s, kind, clamp(p.x + cos(a) * d, PICKUP_AREA.supplyX[0], PICKUP_AREA.supplyX[1]),
    clamp(p.y + sin(a) * d, PICKUP_AREA.supplyY[0], PICKUP_AREA.supplyY[1]), PICKUP_AREA.supplyTtl);
}

// The nearest living player who may take this item and whose magnet or touch reaches it.
function pickupTaker(s: Sim, item: Pickup): Player | null {
  let best: Player | null = null, bestD2 = Infinity;
  for (const q of s.w.players) {
    if (!isAlive(q) || (item.owner >= 0 && item.owner !== q.pid)) continue;
    const d2 = dist2(item, q), reach = Math.max(pickupRange(s, q), touchRadius(q));
    if (d2 >= reach * reach || d2 >= bestD2) continue;
    if (s.room?.canCollect && !s.room.canCollect(s, q, item)) continue;
    best = q; bestD2 = d2;
  }
  return best;
}

export function stepPickups(s: Sim): void {
  const jackpot = s.w.phase === 'jackpot';
  const speed = tune(s, PICKUP_KEYS.pullSpeed) * (jackpot ? PICKUP_REACH.jackpotPullSpeed / PICKUP_REACH.pullSpeed : 1);
  for (const item of s.w.pickups) {
    if (item.collected) continue;
    item.t -= s.dt;
    if (item.t <= 0) { item.collected = true; continue; }
    const q = pickupTaker(s, item);
    if (!q) continue;
    const d = Math.sqrt(dist2(item, q));
    if (d < pickupRange(s, q) && d > 0) {
      const move = Math.min(d, speed * s.dt);
      item.x += (q.x - item.x) / d * move;
      item.y += (q.y - item.y) / d * move;
    }
    const touch = touchRadius(q);
    if (dist2(item, q) < touch * touch) collect(s, q, item);
  }
  keepWhere(s.w.pickups, i => !i.collected);
}
