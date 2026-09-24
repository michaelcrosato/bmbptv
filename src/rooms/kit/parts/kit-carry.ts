// Carry and deliver: loose items a player picks up by touch (High Noon's mail bags and bonds are scored at once;
// Star Drift's salvage goes into a player's cargo), and cargo delivered by standing in a zone.
import {distXY} from '../../../core/core-api.ts';
import {isAlive, type Player, type Sim} from '../../../sim/sim-api.ts';
import type {AnyKitDef, CarryItem, CarryPlayer, CarryTake} from '../kit-types.ts';
import {kitPlayer} from '../engine/kit-state.ts';

// Each untaken item goes to the first living player within `radius` that `can` take it; it is marked taken.
export function pickUpItems<T extends CarryItem>(s: Sim, items: readonly T[], radius: number,
  can: (p: Player) => boolean = () => true): CarryTake<T>[] {
  const out: CarryTake<T>[] = [];
  for (const item of items) {
    if (item.taken) continue;
    const p = s.w.players.find(q => isAlive(q) && can(q) && distXY(q.x, q.y, item.x, item.y) < radius);
    if (!p) continue;
    item.taken = true;
    out.push({item, p});
  }
  return out;
}

// Every living player with cargo inside the zone delivers all of it. Returns who delivered how much.
export function deliverCargo(s: Sim, def: AnyKitDef, x: number, y: number, r: number): {p: Player; n: number}[] {
  const out: {p: Player; n: number}[] = [];
  for (const p of s.w.players) {
    if (!isAlive(p)) continue;
    const q = kitPlayer<CarryPlayer>(s, def, p);
    if (q.cargo > 0 && distXY(p.x, p.y, x, y) < r) { out.push({p, n: q.cargo}); q.cargo = 0; }
  }
  return out;
}
