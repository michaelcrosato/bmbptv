// Room rules: the range of every number field (shared by validation and the form's min/max), and validation that
// reports every problem with the field's label, its row and one-based slots. Only what the spawn mode uses is checked,
// so a mistake in a hidden section never blocks a room (the hidden data is kept as it is).
import {
  EDITOR_ARENAS, EDITOR_DOOR_LETTERS, EDITOR_DOOR_MODES, EDITOR_HAZARDS, EDITOR_LIMITS, EDITOR_MODES, EDITOR_WEAPONS,
} from './editor-tables.data.ts';
import {isEditorEnemy, editorPlacementBounds, type EditorRoom, type EditorWaveRow} from './room-shape.ts';

export interface EditorFieldRange { label: string; min: number; max: number; int: boolean; offset: number }
export interface EditorIssue { path: string; message: string }

type Top = [label: string, min: number, max: number, int: boolean];
const TOP: Record<string, Top> = {
  entry: ['Player entry', 0, 3, true],
  hazardInterval: ['Floor attack interval (s)', 0.5, 60, false],
  supplyInterval: ['Weapon supply interval (s)', 0.5, 120, false],
  duration: ['Arrival duration (s)', 1, 600, false],
  cap: ['Maximum active enemies', 1, 200, true],
  burst: ['Base group size', 1, 50, true],
  interval: ['Base group interval (s)', 0.1, 30, false],
  startDelay: ['First group delay (s)', 0, 30, false],
  warning: ['Door warning (s)', 0, 5, false],
  doorBatch: ['Spawns before switching door', 1, 50, true],
  cycle: ['Spawn cycle length', 1, 1000, true],
};

const whole = (v: number, lo: number, hi: number, fallback: number) =>
  Number.isInteger(v) && v >= lo && v <= hi ? v : fallback;
const range = (label: string, min: number, max: number, int = false, offset = 0): EditorFieldRange =>
  ({label, min, max, int, offset});

function rowRange(room: EditorRoom, list: string, index: number, key: string): EditorFieldRange | null {
  const cycle = whole(room.cycle, 1, 1000, 1000), duration = Number.isFinite(room.duration) ? room.duration : 600;
  const limit = room.mode === 'schedule' ? Math.min(600, Math.max(0, duration)) : 600;
  if (list === 'mix') return key === 'weight' ? range('Weight', 0, 1000) : key === 'from'
    ? range('From slot', 0, cycle - 1, true, 1) : null;
  if (list === 'overrides') return key === 'at' ? range('At slot', 0, cycle - 1, true, 1) : key === 'every'
    ? range('Every N slots', 0, cycle, true) : null;
  if (list === 'waves') {
    const at = room.waves[index]?.at ?? 0;
    if (key === 'at') return range('Spawn at (s)', 0, limit);
    if (key === 'every') return range('Repeat every (s)', 0, 600);
    if (key === 'until') return range('Last repeat by (s)', Number.isFinite(at) ? Math.max(0, at) : 0, limit);
    return key === 'count' ? range('Enemies per wave', 1, 200, true) : null;
  }
  if (list === 'initialEnemies') {
    const b = editorPlacementBounds(room.initialEnemies[index]?.type ?? '');
    if (key === 'x') return range('X position', b.minX, b.maxX);
    if (key === 'y') return range('Y position', b.minY, b.maxY);
    return key === 'facing' ? range('Facing (degrees clockwise)', 0, 360) : null;
  }
  return null;
}

// The range of a number field, by its path in the room ('cap', 'target.1', 'waves.2.until', ...).
export function editorFieldRange(room: EditorRoom, path: string): EditorFieldRange | null {
  const parts = path.split('.');
  if (parts.length === 1) {
    const top = TOP[path];
    return top ? range(top[0], top[1], top[2], top[3]) : null;
  }
  if (parts[0] === 'target') {
    const cap = whole(room.cap, 1, 200, 200);
    return range(parts[1] === '0' ? 'Early target count' : 'Late target count', 1, cap, true);
  }
  return rowRange(room, parts[0] ?? '', Number(parts[1]), parts[2] ?? '');
}

const fmt = (n: number) => String(Math.round(n * 100) / 100);
export function editorRangeMessage(r: EditorFieldRange): string {
  return `${r.label} must be ${r.int ? 'a whole number' : 'a number'} from ${fmt(r.min + r.offset)} to ` +
    `${fmt(r.max + r.offset)}.`;
}

export function readRoomPath(room: EditorRoom, path: string): unknown {
  let at: unknown = room;
  for (const key of path.split('.')) {
    at = at && typeof at === 'object' ? (at as Record<string, unknown>)[key] : undefined;
  }
  return at;
}

export function roomNumberOk(room: EditorRoom, path: string): boolean {
  const r = editorFieldRange(room, path), v = readRoomPath(room, path);
  return !!r && typeof v === 'number' && Number.isFinite(v) && v >= r.min && v <= r.max &&
    (!r.int || Number.isInteger(v));
}

// How many times a timed wave arrives.
export function editorWaveOccurrences(w: EditorWaveRow): number {
  return w.every > 0 ? Math.floor((w.until - w.at) / w.every + 1e-7) + 1 : 1;
}

class Issues {
  readonly list: EditorIssue[] = [];
  readonly room: EditorRoom;
  constructor(room: EditorRoom) { this.room = room; }
  add(path: string, message: string): void { if (this.list.length < 60) this.list.push({path, message}); }
  number(path: string, prefix = ''): void {
    const range = editorFieldRange(this.room, path);
    if (range && !roomNumberOk(this.room, path)) this.add(path, prefix + editorRangeMessage(range));
  }
  choice(path: string, options: object, message: string): void {
    if (!Object.hasOwn(options, String(readRoomPath(this.room, path)))) this.add(path, message);
  }
  enemy(path: string, prefix: string): void {
    if (isEditorEnemy(String(readRoomPath(this.room, path)))) return;
    this.add(path, `${prefix}Choose an ordinary room enemy.`);
  }
  doors(path: string, prefix = ''): void {
    const v = readRoomPath(this.room, path) as number[];
    if (!v.length || v.some(n => !Number.isInteger(n) || n < 0 || n > 3)) {
      this.add(path, `${prefix}Door order: use at least one door, written N, E, S or W, separated by commas.`);
    } else if (v.length > EDITOR_LIMITS.doors) {
      this.add(path, `${prefix}Door order: use at most ${EDITOR_LIMITS.doors} doors.`);
    }
  }
}

const DOOR_WORDS = ['NORTH', 'EAST', 'SOUTH', 'WEST'];
// What the player typed in a door-order field: "N, E", "N E", "NESW" (one letter per door) or "north, west". Anything
// else becomes -1, which validation reports (the legacy editor read "NESW" as North only).
export function parseEditorDoors(text: string): number[] {
  const out: number[] = [];
  for (const token of text.toUpperCase().split(/[\s,;/]+/).filter(Boolean)) {
    const word = DOOR_WORDS.indexOf(token);
    if (word >= 0) out.push(word);
    else if (/^[NESW]+$/.test(token)) for (const letter of token) out.push(EDITOR_DOOR_LETTERS.indexOf(letter));
    else out.push(-1);
  }
  return out;
}

function checkRoomTab(c: Issues): void {
  const r = c.room;
  if (!r.name.trim() || r.name.length > EDITOR_LIMITS.name) c.add('name', 'Enter a room name (up to 48 characters).');
  c.choice('arena', EDITOR_ARENAS, 'Choose an arena appearance.');
  if (!/^#[0-9a-f]{6}$/i.test(r.color)) c.add('color', 'Choose a room accent color.');
  c.number('entry');
  if (!(EDITOR_WEAPONS as readonly string[]).includes(r.weapon)) c.add('weapon', 'Choose the first weapon pickup.');
  c.choice('hazard', EDITOR_HAZARDS, 'Choose the floor attacks.');
  if (r.hazard !== 'none') c.number('hazardInterval');
  if (r.supplies) c.number('supplyInterval');
}

function checkAdaptive(c: Issues): void {
  const r = c.room;
  for (const key of ['target.0', 'target.1', 'burst', 'interval', 'startDelay', 'doorBatch', 'cycle']) c.number(key);
  c.doors('doors');
  c.choice('doorMode', EDITOR_DOOR_MODES, 'Choose how doors are picked.');
  r.mix.forEach((_, i) => {
    const p = `Enemy mix row ${i + 1}: `;
    c.enemy(`mix.${i}.type`, p); c.number(`mix.${i}.weight`, p); c.number(`mix.${i}.from`, p);
  });
  if (!r.mix.some(m => m.weight > 0 && m.from === 0)) {
    c.add('mix', 'At least one enemy mix row needs a positive weight from slot 1.');
  }
  r.overrides.forEach((_, i) => {
    const p = `Fixed enemy ${i + 1}: `;
    c.enemy(`overrides.${i}.type`, p); c.number(`overrides.${i}.at`, p); c.number(`overrides.${i}.every`, p);
  });
}

function checkSchedule(c: Issues): void {
  const r = c.room;
  r.waves.forEach((w, i) => {
    const p = `Wave ${i + 1}: `;
    c.enemy(`waves.${i}.type`, p);
    for (const key of ['count', 'at', 'every', 'until']) c.number(`waves.${i}.${key}`, p);
    if (w.every > 0 && w.every < 0.1) {
      c.add(`waves.${i}.every`, `${p}Repeated waves must be at least 0.1 seconds apart.`);
    }
    c.doors(`waves.${i}.doors`, p);
  });
  const total = r.waves.reduce((n, w) => n + (Number.isFinite(w.count) ? w.count : 0) * editorWaveOccurrences(w), 0);
  if (total > EDITOR_LIMITS.scheduled) c.add('waves', 'A timed room can bring at most 10,000 enemies.');
  if (!r.waves.length && !r.initialEnemies.length) {
    c.add('waves', 'Add a wave or a starting enemy, so the room has someone to fight.');
  }
}

function checkPlaced(c: Issues): void {
  const r = c.room;
  if (roomNumberOk(r, 'cap') && r.initialEnemies.length > r.cap) {
    c.add('cap', 'Starting enemies exceed the maximum active enemies. Raise the cap or remove a placement.');
  }
  r.initialEnemies.forEach((_, i) => {
    const p = `Starting enemy ${i + 1}: `;
    c.enemy(`initialEnemies.${i}.type`, p);
    for (const key of ['x', 'y', 'facing']) c.number(`initialEnemies.${i}.${key}`, p);
  });
  if (r.mode === 'layout' && !r.initialEnemies.length) {
    c.add('mode', 'Place at least one starting enemy on the Layout tab, or choose another spawning mode.');
  }
}

// Every problem, in form order. An empty list means the room can be saved, played and exported.
export function validateEditorRoom(room: EditorRoom): EditorIssue[] {
  const c = new Issues(room);
  checkRoomTab(c);
  c.choice('mode', EDITOR_MODES, 'Choose a spawning mode.');
  c.number('cap');
  if (room.mode === 'adaptive' || room.mode === 'schedule') { c.number('duration'); c.number('warning'); }
  if (room.mode === 'adaptive') checkAdaptive(c);
  if (room.mode === 'schedule') checkSchedule(c);
  checkPlaced(c);
  return c.list;
}

// The tab that holds a field, so the editor can show the field a message is about.
export function editorTabOfPath(path: string): 'room' | 'layout' | 'spawning' {
  const key = path.split('.')[0] ?? '';
  if (key === 'initialEnemies') return 'layout';
  return ['name', 'arena', 'color', 'entry', 'weapon', 'hazard', 'hazardInterval', 'supplies', 'supplyInterval']
    .includes(key) ? 'room' : 'spawning';
}
