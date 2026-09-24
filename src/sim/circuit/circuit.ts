// The circuit: which room the show is in, entering and leaving rooms through doors, room records, secret rooms and
// their unlock rules, finishing rooms, prize rooms, floor hazards and "go to the exit" reminders.
// OWNER: wave-1 agent "circuit-run". The bodies below are the walking skeleton.
import {CIRCUIT_ROUTE, DATA_ROOMS, type RoomEntry} from '../../content/content-api.ts';
import {announce} from '../broadcast/broadcast.ts';
import {startWave} from '../phases/phases.ts';
import {placePlayersAtEntry} from '../players/players.ts';
import type {Sim} from '../world/sim-context.ts';
import {newRoomRecord} from '../world/world-new.ts';
import type {RoomId, RoomRecord, Side} from '../world/world-types.ts';

// The catalogue row for a room id: data rooms, plug-in rooms and their secret rooms.
export function roomEntry(s: Sim, id: RoomId): RoomEntry {
  const data = DATA_ROOMS.find(r => r.id === id);
  if (data) return data;
  const plugin = s.rooms.get(id);
  if (plugin) return plugin.entry;
  for (const r of s.rooms.all()) if (r.secretRoom?.id === id) return r.secretRoom;
  return DATA_ROOMS[0] as RoomEntry;
}

export function roomRecord(s: Sim, id: RoomId = s.w.circuit.current): RoomRecord {
  return (s.w.circuit.records[id] ??= newRoomRecord());
}

// The next room on the route after this one, 'finish' after The House, or null off the route.
export function circuitNext(s: Sim, id: RoomId): RoomId | null {
  const parent = roomEntry(s, id).parent;
  if (parent) return parent;
  const i = (CIRCUIT_ROUTE as readonly string[]).indexOf(id);
  return i < 0 ? null : CIRCUIT_ROUTE[i + 1] ?? 'finish';
}

export function enterRoom(s: Sim, id: RoomId, entry: Side): void {
  const w = s.w;
  s.room?.leave?.(s);
  w.circuit.current = id;
  s.room = s.rooms.get(id) ?? null;
  w.enemies.length = 0; w.bullets.length = 0; w.shots.length = 0; w.pickups.length = 0; w.hazards.length = 0;
  w.boss = null; w.encounter = null; w.phaseT = 0;
  const rec = roomRecord(s, id), returning = rec.cleared;
  rec.visited = true;
  if (!w.circuit.path.includes(id) || w.circuit.path[w.circuit.path.length - 1] !== id) w.circuit.path.push(id);
  w.room = s.room ? s.room.initRoom(s, returning) : null;
  for (const p of w.players) p.room = s.room?.initPlayer?.(s, p) ?? null;
  placePlayersAtEntry(s, entry);
  if (s.room?.enter) s.room.enter(s, entry, returning);
  else if (!returning) startWave(s, w.team.round);
  else announce(s, `BACK TO ${roomEntry(s, id).short}`, 'Use the north door to continue.');
}

export function finishRoom(s: Sim): void {
  const rec = roomRecord(s);
  if (rec.cleared) return;
  rec.cleared = true;
  s.w.circuit.roomsCleared++;
}

export function stepCircuit(s: Sim): void {
  const rec = roomRecord(s);
  if (!rec.cleared && (s.w.phase === 'combat' || s.w.phase === 'boss')) rec.time += s.dt;
  s.room?.step?.(s);
}
