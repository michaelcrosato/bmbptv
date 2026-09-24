// Finding rooms: the catalogue row for an id (data rooms, plug-in rooms, their secret rooms, an editor test room),
// the route order, and the room under test in the editor.
import {CIRCUIT_ROUTE, DATA_ROOMS, PLAN_DEFAULTS, type DoorSide, type PlanMode, type RoomEntry, type RoomHazard,
  type SpawnPlan} from '../../content/content-api.ts';
import type {Sim} from '../sim-types.ts';
import type {RoomId, Side} from '../world/world-types.ts';

// An editor test room: its row, its plan and the door the team enters by.
export interface TestRoom { entry: RoomEntry; plan: SpawnPlan; side: Side }

const ROUTE: readonly string[] = CIRCUIT_ROUTE;
const MODES: readonly PlanMode[] = ['adaptive', 'schedule', 'layout'];

// The catalogue row for a room id. Unknown ids get the first data room, so a bad id never stops the game.
export function roomEntry(s: Sim, id: RoomId): RoomEntry {
  const test = testRoomOf(s);
  if (test && test.entry.id === id) return test.entry;
  const data = DATA_ROOMS.find(r => r.id === id);
  if (data) return data;
  const plugin = s.rooms.get(id);
  if (plugin) return plugin.entry;
  for (const r of s.rooms.all()) if (r.secretRoom?.id === id) return r.secretRoom;
  return DATA_ROOMS[0] as RoomEntry;
}

// Whether an id names a room this run can enter.
export function roomExists(s: Sim, id: RoomId): boolean {
  if (testRoomOf(s)?.entry.id === id || DATA_ROOMS.some(r => r.id === id) || s.rooms.get(id)) return true;
  return s.rooms.all().some(r => r.secretRoom?.id === id);
}

// The clear-bonus tier: the room's own, else its parent's, else 1.
export function roomTier(s: Sim, id: RoomId): number {
  const e = roomEntry(s, id);
  return e.tier || (e.parent ? roomEntry(s, e.parent).tier : 0) || 1;
}

// The next room after this one: a secret room's parent, the next room of this show's route, 'finish' after the
// last, or null for a room off the route.
export function circuitNext(s: Sim, id: RoomId): RoomId | null {
  const parent = roomEntry(s, id).parent, route = s.w.circuit.route;
  if (parent) return parent;
  const i = route.indexOf(id);
  return i < 0 ? null : route[i + 1] ?? 'finish';
}

// The route room a room belongs to (itself, or a secret room's parent on the route), or null.
export function circuitMain(s: Sim, id: RoomId): RoomId | null { return mainOf(s, id, s.w.circuit.route); }

// The same on the nine-level show, whichever route this show took: the levels and their secret rooms, which start
// without a rule card.
export function showLevel(s: Sim, id: RoomId): RoomId | null { return mainOf(s, id, ROUTE); }

function mainOf(s: Sim, id: RoomId, route: readonly RoomId[]): RoomId | null {
  if (route.includes(id)) return id;
  const parent = roomEntry(s, id).parent;
  return parent && route.includes(parent) ? parent : null;
}

// The editor's room under test, read from the run config. The editor checks it before the run starts; this only
// turns its flat room shape into a catalogue row and a plan, filling anything missing with safe defaults.
export function testRoomOf(s: Sim): TestRoom | null {
  const raw = s.w.config.kind === 'editor' ? s.w.config.editorRoom : null;
  return typeof raw === 'object' && raw !== null ? readTestRoom(raw as Record<string, unknown>) : null;
}

const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const text = (v: unknown, d: string): string => (typeof v === 'string' ? v : d);
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const rows = <T>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : []);
const sides = (v: unknown): DoorSide[] => rows<number>(v).filter(n => n === 0 || n === 1 || n === 2 || n === 3) as
  DoorSide[];

function readTestRoom(o: Record<string, unknown>): TestRoom | null {
  const id = text(o.id, ''), name = text(o.name, '');
  if (!id || !name) return null;
  const doors = sides(o.doors), weapon = text(o.weapon, 'none'), hazard = text(o.hazard, 'none');
  const entry: RoomEntry = {id, name, short: name.replace(/^THE /, '').slice(0, 24), tier: 1, theme: text(o.arena, 'pit'),
    kind: 'combat', color: text(o.color, '#69e3d1'), map: [0, 0], links: [], parent: null, secret: null,
    challenge: 'Clear the room.', spawn: '', gun: weapon === 'none' ? null : weapon, doors,
    count: Math.max(1, num(o.cycle, 1)), vehicles: {},
    hazard: hazard === 'air' || hazard === 'heat' ? hazard as RoomHazard : null, rule: null};
  const target = rows<number>(o.target);
  const mode = text(o.mode, 'adaptive') as PlanMode;
  const plan: SpawnPlan = {mode: MODES.includes(mode) ? mode : 'adaptive', duration: num(o.duration, 45),
    target: [num(target[0], 16), num(target[1], 30)], cap: num(o.cap, 58), burst: num(o.burst, 4),
    interval: num(o.interval, 0.8), startDelay: num(o.startDelay, PLAN_DEFAULTS.startDelay),
    warning: num(o.warning, PLAN_DEFAULTS.warning), surge: bool(o.surge, true),
    adaptivePace: bool(o.adaptivePace, true),
    doors: doors.length ? doors : [0, 1, 2, 3], doorMode: o.doorMode === 'random' ? 'random' : 'cycle',
    doorBatch: Math.max(1, num(o.doorBatch, 1)), avoidPlayer: bool(o.avoidPlayer, true), cycle: entry.count,
    mix: rows(o.mix), overrides: rows(o.overrides), waves: rows(o.waves), initialEnemies: rows(o.initialEnemies),
    supplies: bool(o.supplies, true), supplyInterval: num(o.supplyInterval, PLAN_DEFAULTS.supplyInterval),
    hazardInterval: num(o.hazardInterval, 6.8)};
  const side = num(o.entry, 2);
  return {entry, plan, side: (side === 0 || side === 1 || side === 3 ? side : 2) as Side};
}
