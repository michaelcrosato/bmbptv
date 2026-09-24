// Building the room registry and typed access to a room's own state shapes.
import type {Sim} from '../sim-types.ts';
import type {Enemy, Player} from '../world/world-types.ts';
import type {AnyRoomSim, RoomRegistry} from './room-contract.ts';

export function makeRoomRegistry(rooms: readonly AnyRoomSim[]): RoomRegistry {
  // A total order (equal ids compare 0): with an inconsistent comparator the order is up to the engine.
  const sorted = [...rooms].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const byId: Record<string, AnyRoomSim> = {};
  for (const r of sorted) byId[r.id] = r;
  return {get: id => (Object.hasOwn(byId, id) ? byId[id] : undefined), all: () => sorted};
}

// Typed access to the room's own state shapes, for use inside that room's code.
export function roomState<R>(s: Sim): R { return s.w.room as R; }
export function playerRoom<P>(p: Player): P { return p.room as P; }
export function enemyRoom<E>(e: Enemy): E { return e.room as E; }
