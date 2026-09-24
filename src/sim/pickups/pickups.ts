// Pickups: weapons, prizes, cash, gold, shields, extra lives, wipes and invulnerability; placing them, the magnet
// pull toward players, collecting, and supply drops.
// OWNER: wave-1 agent "enemies-combat". The bodies below are the walking skeleton.
import {clamp, dist, keepWhere, pushCapped} from '../../core/core-api.ts';
import {addScore} from '../combat/combat.ts';
import {isAlive} from '../players/players.ts';
import {floatText, sound} from '../world/fx.ts';
import {LIMITS} from '../world/limits.ts';
import {nextId, randRange, type Sim} from '../world/sim-context.ts';
import type {Pickup, Player} from '../world/world-types.ts';

export function spawnPickup(s: Sim, type: string, x: number, y: number, ttl = 14, owner = -1): Pickup | null {
  if (s.room?.spawnPickup?.(s, type, x, y, ttl)) return null;
  const item: Pickup = {id: nextId(s), type, x: clamp(x, 100, 861), y: clamp(y, 103, 454), t: ttl, max: ttl,
    bob: randRange(s, 'pickups', 0, 6.283185307179586), collected: false, owner};
  return pushCapped(s.w.pickups, item, LIMITS.pickups) ? item : null;
}

export function collect(s: Sim, p: Player, item: Pickup): void {
  if (item.collected || s.room?.collect?.(s, p, item)) return;
  item.collected = true;
  p.stats.pickups++;
  s.w.team.prizes++;
  const value = item.type === 'gold' ? 1500 : item.type === 'cash' ? 500 : 0;
  if (!value) return;
  addScore(s, value, p.pid);
  sound(s, 'cash');
  floatText(s, `$${value}`, item.x, item.y - 14, '#ffd766', 2);
}

export function stepPickups(s: Sim): void {
  for (const item of s.w.pickups) {
    item.t -= s.dt;
    if (item.t <= 0) { item.collected = true; continue; }
    for (const p of s.w.players) {
      const mine = item.owner < 0 || item.owner === p.pid;
      if (isAlive(p) && mine && dist(p, item) < p.r + 14) { collect(s, p, item); break; }
    }
  }
  keepWhere(s.w.pickups, i => !i.collected);
}
