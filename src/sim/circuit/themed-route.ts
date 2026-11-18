// The themed route: a solo show may leave its first room by the south door instead of the north one, and then plays
// every themed room in a random order, an ordinary level every third room, and The House last. The order is drawn
// when the show starts (on its own stream), so the south door can name its first room.
import {lineRef} from '../../core/core-api.ts';
import type {Sim} from '../sim-types.ts';
import {randInt} from '../world/sim-context.ts';
import type {Portal, RoomId} from '../world/world-types.ts';
import {THEMED_ROUTE} from './circuit.data.ts';
import {roomEntry, roomExists, roomShort} from './room-lookup.ts';

const STREAM = 'themed-route';

function shuffled(s: Sim, items: readonly RoomId[]): RoomId[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(s, STREAM, 0, i), a = out[i] as RoomId;
    out[i] = out[j] as RoomId;
    out[j] = a;
  }
  return out;
}

// The rooms after the first one: themed rooms, an ordinary level in every third place, then the finale.
export function themedRouteOrder(s: Sim): RoomId[] {
  const themed = shuffled(s, s.rooms.all().filter(r => r.entry.kind === 'themed').map(r => r.id));
  if (!themed.length) return [];
  const standard = shuffled(s, THEMED_ROUTE.standard.filter(id => roomExists(s, id)));
  const out: RoomId[] = [];
  let k = 0;
  const every = THEMED_ROUTE.standardEvery;
  const addStandard = (): void => { if (standard.length) out.push(standard[k++ % standard.length] as RoomId); };
  for (const id of themed) {
    if ((out.length + 1) % every === 0) addStandard();
    out.push(id);
  }
  if ((out.length + 1) % every === 0) addStandard();
  if (roomExists(s, THEMED_ROUTE.finale)) out.push(THEMED_ROUTE.finale);
  return out;
}

// At the start of a show: offer the themed route to a solo contestant (themed rooms are solo-only).
export function offerThemedRoute(s: Sim): void {
  const cfg = s.w.config;
  const solo = cfg.kind === 'route' && !cfg.online && cfg.players.length === 1;
  s.w.circuit.south = solo ? themedRouteOrder(s) : [];
}

// The south door of the show's first room, while the themed route is on offer.
export function themedPortal(s: Sim, id: RoomId): Portal | null {
  const c = s.w.circuit, first = c.south[0];
  if (!first || id !== c.route[0]) return null;
  return {side: 2, to: first, label: lineRef('door.themed', {room: roomShort(roomEntry(s, first))}), kind: 'route'};
}

// Leaving the first room by a route door settles the choice: the south door switches the show to the themed route.
export function chooseRoute(s: Sim, portal: Portal): void {
  const c = s.w.circuit;
  if (portal.kind !== 'route' || !c.south.length || c.current !== c.route[0]) return;
  if (portal.side === 2) c.route = [c.current, ...c.south];
  c.south = [];
}
