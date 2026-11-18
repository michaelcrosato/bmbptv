// Doors: which exits are open (the portal list, refreshed each step into the World), reaching a door, door leaves
// opening and closing, and travel. In co-op every standing player must stand in the same open door; then the whole
// team leaves together (downed players come along and are revived at the next door).
import {DEV_TOUR_ORDER} from '../../content/content-api.ts';
import {lineRef, pushCapped} from '../../core/core-api.ts';
import {stopVoice} from '../broadcast/broadcast.ts';
import {setPhase} from '../phases/phases.ts';
import type {Sim} from '../sim-types.ts';
import {sound} from '../world/fx.ts';
import {LIMITS} from '../world/limits.ts';
import {BOUNDS, DOOR_SPOTS} from '../world/world-new.ts';
import type {Phase, Player, Portal, RoomId, Side} from '../world/world-types.ts';
import {CIRCUIT_TIMES, DOOR_REACH} from './circuit.data.ts';
import {circuitNext, roomEntry, roomExists, roomShort} from './room-lookup.ts';
import {peekRecord} from './room-records.ts';
import {chooseRoute, themedPortal} from './themed-route.ts';

// Phases in which exits are open.
export const EXIT_PHASES: readonly Phase[] = ['exit', 'bonusEnd', 'secretExit', 'victoryExit'];
// The open exits right now, in priority order.
export function portalList(s: Sim): Portal[] {
  const w = s.w;
  if (!EXIT_PHASES.includes(w.phase)) return [];
  const id = w.circuit.current, e = roomEntry(s, id), short = (room: RoomId) => roomShort(roomEntry(s, room));
  if (w.config.kind === 'editor') {
    return [{side: 0, to: 'finish', label: lineRef('door.finish_test'), kind: 'route'}];
  }
  if (w.config.tour) {
    const next = tourNext(s, id);
    const label = next === 'finish' ? lineRef('door.finish_tour') : lineRef('door.next_test', {room: short(next)});
    return [{side: 0, to: next, label, kind: 'route'}];
  }
  if (e.parent) return [{side: 2, to: e.parent, label: lineRef('door.return', {room: short(e.parent)}),
    kind: 'return'}];
  const next = circuitNext(s, id) ?? 'finish';
  const label = !w.circuit.route.includes(id) ? lineRef('door.end_test') : next === 'finish' ?
    lineRef('door.cash_out') : lineRef('door.next', {room: short(next)});
  const list: Portal[] = [{side: 0, to: next, label, kind: 'route'}];
  const themed = themedPortal(s, id);
  if (themed) list.push(themed);
  const rec = peekRecord(w, id);
  if (e.secret && rec.secretUnlocked && !rec.secretVisited && roomExists(s, e.secret)) {
    list.push({side: 3, to: e.secret, label: short(e.secret), kind: 'secret'});
  }
  return list;
}

// Dev Mode's "play all maps": each room in the tour order followed by its secret room, then 'finish'.
export function tourRooms(s: Sim): RoomId[] {
  const out: RoomId[] = [];
  for (const id of DEV_TOUR_ORDER) {
    if (!roomExists(s, id)) continue;
    out.push(id);
    const secret = roomEntry(s, id).secret;
    if (secret && roomExists(s, secret)) out.push(secret);
  }
  return out;
}
export function tourNext(s: Sim, id: RoomId): RoomId {
  const list = tourRooms(s), i = list.indexOf(id);
  return list[i + 1] ?? 'finish';
}

export function refreshPortals(s: Sim): void {
  const out = s.w.circuit.portals;
  out.length = 0;
  for (const p of portalList(s)) pushCapped(out, p, LIMITS.portals);
}

// Whether a player is walking into a door: within a few units of the wall, inside the gap around the door.
export function doorReached(p: Player, side: Side): boolean {
  const d = DOOR_SPOTS[side], half = DOOR_REACH.half, wall = DOOR_REACH.wall;
  if (side === 0) return p.y <= BOUNDS.t + wall && Math.abs(p.x - d.x) < half;
  if (side === 1) return p.x >= BOUNDS.r - wall && Math.abs(p.y - d.y) < half;
  if (side === 2) return p.y >= BOUNDS.b - wall && Math.abs(p.x - d.x) < half;
  return p.x <= BOUNDS.l + wall && Math.abs(p.y - d.y) < half;
}

// The open door this player stands in, or null.
export function portalAt(s: Sim, p: Player): Portal | null {
  return s.w.circuit.portals.find(q => doorReached(p, q.side)) ?? null;
}

// Door leaves: a door opens while its timer runs (arrivals) or while it is an open exit, and eases shut otherwise.
function animateDoors(s: Sim): void {
  const dt = s.dt, portals = s.w.circuit.portals, ease = Math.min(1, dt * CIRCUIT_TIMES.doorEase);
  s.w.doors.forEach((d, i) => {
    d.timer = Math.max(0, d.timer - dt);
    d.warn = Math.max(0, d.warn - dt);
    const target = d.timer > 0 || portals.some(q => q.side === i) ? 1 : 0;
    d.open += (target - d.open) * ease;
  });
}

// Each step: refresh the exits, move the door leaves, and send the team through a door when everyone is in it.
export function stepDoors(s: Sim): void {
  const c = s.w.circuit;
  refreshPortals(s);
  animateDoors(s);
  c.doorLock = Math.max(0, c.doorLock - s.dt);
  if (c.doorLock > 0 || !c.portals.length) return;
  const team = s.w.players.filter(p => p.connected && p.hp > 0);
  if (!team.length) return;
  let door: Portal | null = null;
  for (const p of team) {
    const at = portalAt(s, p);
    if (!at || (door && at.side !== door.side)) return;
    door = at;
  }
  if (door) transition(s, door);
}

// Leave through a door: the arena empties and the "NEXT ON BMBP" card shows while the team travels.
export function transition(s: Sim, portal: Portal): void {
  const w = s.w;
  chooseRoute(s, portal);
  w.circuit.travel = {to: portal.to, entry: portal.kind === 'return' ? 3 : ((portal.side + 2) % 4) as Side};
  stopVoice(s);
  w.team.gifts.length = 0; w.bullets.length = 0; w.shots.length = 0; w.enemies.length = 0;
  w.hazards.length = 0; w.blasts.length = 0;
  s.cache.grid = null;
  setPhase(s, 'transition');
  w.circuit.portals.length = 0;
  sound(s, 'clear');
}
