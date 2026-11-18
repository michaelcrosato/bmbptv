// Room rules: the range of every number field (shared by validation and the form's min/max), and validation that
// reports every problem with the field's label, its row and one-based slots, in the player's language (lines
// editor.field.* and editor.issue.*). Only what the spawn mode uses is checked, so a mistake in a hidden section never
// blocks a room (the hidden data is kept as it is).
import {t} from '../../lang/lang-api.ts';
import {
  EDITOR_ARENAS, EDITOR_DOOR_LETTERS, EDITOR_DOOR_MODES, EDITOR_HAZARDS, EDITOR_LIMITS, EDITOR_MODES, EDITOR_WEAPONS,
} from './editor-tables.data.ts';
import {isEditorEnemy, editorPlacementBounds, type EditorRoom, type EditorWaveRow} from './room-shape.ts';

export interface EditorFieldRange { label: string; min: number; max: number; int: boolean; offset: number }
export interface EditorIssue { path: string; message: string }

// Each top-level number field: its label's line, and its range.
type Top = [label: string, min: number, max: number, int: boolean];
const TOP: Record<string, Top> = {
  entry: ['editor.field.entry', 0, 3, true],
  hazardInterval: ['editor.field.hazard_interval', 0.5, 60, false],
  supplyInterval: ['editor.field.supply_interval', 0.5, 120, false],
  duration: ['editor.field.duration', 1, 600, false],
  cap: ['editor.field.cap', 1, 200, true],
  burst: ['editor.field.burst', 1, 50, true],
  interval: ['editor.field.interval', 0.1, 30, false],
  startDelay: ['editor.field.start_delay', 0, 30, false],
  warning: ['editor.field.warning', 0, 5, false],
  doorBatch: ['editor.field.door_batch', 1, 50, true],
  cycle: ['editor.field.cycle', 1, 1000, true],
};

const whole = (v: number, lo: number, hi: number, fallback: number) =>
  Number.isInteger(v) && v >= lo && v <= hi ? v : fallback;
// A field's range; its label is shown in the player's language.
const range = (label: string, min: number, max: number, int = false, offset = 0): EditorFieldRange =>
  ({label: t(label), min, max, int, offset});

function rowRange(room: EditorRoom, list: string, index: number, key: string): EditorFieldRange | null {
  const cycle = whole(room.cycle, 1, 1000, 1000), duration = Number.isFinite(room.duration) ? room.duration : 600;
  const limit = room.mode === 'schedule' ? Math.min(600, Math.max(0, duration)) : 600;
  if (list === 'mix') return key === 'weight' ? range('editor.field.weight', 0, 1000) : key === 'from'
    ? range('editor.field.from', 0, cycle - 1, true, 1) : null;
  if (list === 'overrides') return key === 'at' ? range('editor.field.at_slot', 0, cycle - 1, true, 1) :
    key === 'every' ? range('editor.field.every_slots', 0, cycle, true) : null;
  if (list === 'waves') {
    const at = room.waves[index]?.at ?? 0;
    if (key === 'at') return range('editor.field.spawn_at', 0, limit);
    if (key === 'every') return range('editor.field.repeat', 0, 600);
    if (key === 'until') return range('editor.field.until', Number.isFinite(at) ? Math.max(0, at) : 0, limit);
    return key === 'count' ? range('editor.field.count', 1, 200, true) : null;
  }
  if (list === 'initialEnemies') {
    const b = editorPlacementBounds(room.initialEnemies[index]?.type ?? '');
    if (key === 'x') return range('editor.field.x', b.minX, b.maxX);
    if (key === 'y') return range('editor.field.y', b.minY, b.maxY);
    return key === 'facing' ? range('editor.field.facing', 0, 360) : null;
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
    return range(parts[1] === '0' ? 'editor.field.target_early' : 'editor.field.target_late', 1, cap, true);
  }
  return rowRange(room, parts[0] ?? '', Number(parts[1]), parts[2] ?? '');
}

const fmt = (n: number) => Math.round(n * 100) / 100;
export function editorRangeMessage(r: EditorFieldRange): string {
  return t(r.int ? 'editor.issue.range_int' : 'editor.issue.range', {field: r.label, min: fmt(r.min + r.offset),
    max: fmt(r.max + r.offset)});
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

// A problem in a row says which row first: the row's line (editor.issue.mix_row...) with its number, or none.
interface Row { line: string; row: number }
const inRow = (row: Row | null, issue: string): string => (row ? t(row.line, {row: row.row, issue}) : issue);

class Issues {
  readonly list: EditorIssue[] = [];
  readonly room: EditorRoom;
  constructor(room: EditorRoom) { this.room = room; }
  add(path: string, message: string): void { if (this.list.length < 60) this.list.push({path, message}); }
  number(path: string, row: Row | null = null): void {
    const range = editorFieldRange(this.room, path);
    if (range && !roomNumberOk(this.room, path)) this.add(path, inRow(row, editorRangeMessage(range)));
  }
  choice(path: string, options: object, message: string): void {
    if (!Object.hasOwn(options, String(readRoomPath(this.room, path)))) this.add(path, t(message));
  }
  enemy(path: string, row: Row): void {
    if (isEditorEnemy(String(readRoomPath(this.room, path)))) return;
    this.add(path, inRow(row, t('editor.issue.enemy')));
  }
  doors(path: string, row: Row | null = null): void {
    const v = readRoomPath(this.room, path) as number[];
    if (!v.length || v.some(n => !Number.isInteger(n) || n < 0 || n > 3)) {
      this.add(path, inRow(row, t('editor.issue.doors')));
    } else if (v.length > EDITOR_LIMITS.doors) {
      this.add(path, inRow(row, t('editor.issue.doors_max', {max: EDITOR_LIMITS.doors})));
    }
  }
}

const DOOR_WORDS = ['NORTH', 'EAST', 'SOUTH', 'WEST']; // lines-ok door words players may type in English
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
  if (!r.name.trim() || r.name.length > EDITOR_LIMITS.name) c.add('name', t('editor.issue.name'));
  c.choice('arena', EDITOR_ARENAS, 'editor.issue.arena');
  if (!/^#[0-9a-f]{6}$/i.test(r.color)) c.add('color', t('editor.issue.color'));
  c.number('entry');
  if (!(EDITOR_WEAPONS as readonly string[]).includes(r.weapon)) c.add('weapon', t('editor.issue.weapon'));
  c.choice('hazard', EDITOR_HAZARDS, 'editor.issue.hazard');
  if (r.hazard !== 'none') c.number('hazardInterval');
  if (r.supplies) c.number('supplyInterval');
}

function checkAdaptive(c: Issues): void {
  const r = c.room;
  for (const key of ['target.0', 'target.1', 'burst', 'interval', 'startDelay', 'doorBatch', 'cycle']) c.number(key);
  c.doors('doors');
  c.choice('doorMode', EDITOR_DOOR_MODES, 'editor.issue.door_mode');
  r.mix.forEach((_, i) => {
    const p = {line: 'editor.issue.mix_row', row: i + 1};
    c.enemy(`mix.${i}.type`, p); c.number(`mix.${i}.weight`, p); c.number(`mix.${i}.from`, p);
  });
  if (!r.mix.some(m => m.weight > 0 && m.from === 0)) c.add('mix', t('editor.issue.mix_start'));
  r.overrides.forEach((_, i) => {
    const p = {line: 'editor.issue.fixed_row', row: i + 1};
    c.enemy(`overrides.${i}.type`, p); c.number(`overrides.${i}.at`, p); c.number(`overrides.${i}.every`, p);
  });
}

function checkSchedule(c: Issues): void {
  const r = c.room;
  r.waves.forEach((w, i) => {
    const p = {line: 'editor.issue.wave_row', row: i + 1};
    c.enemy(`waves.${i}.type`, p);
    for (const key of ['count', 'at', 'every', 'until']) c.number(`waves.${i}.${key}`, p);
    if (w.every > 0 && w.every < 0.1) c.add(`waves.${i}.every`, inRow(p, t('editor.issue.wave_gap')));
    c.doors(`waves.${i}.doors`, p);
  });
  const total = r.waves.reduce((n, w) => n + (Number.isFinite(w.count) ? w.count : 0) * editorWaveOccurrences(w), 0);
  if (total > EDITOR_LIMITS.scheduled) c.add('waves', t('editor.issue.too_many'));
  if (!r.waves.length && !r.initialEnemies.length) c.add('waves', t('editor.issue.nobody'));
}

function checkPlaced(c: Issues): void {
  const r = c.room;
  if (roomNumberOk(r, 'cap') && r.initialEnemies.length > r.cap) {
    c.add('cap', t('editor.issue.cap'));
  }
  r.initialEnemies.forEach((_, i) => {
    const p = {line: 'editor.issue.starting_row', row: i + 1};
    c.enemy(`initialEnemies.${i}.type`, p);
    for (const key of ['x', 'y', 'facing']) c.number(`initialEnemies.${i}.${key}`, p);
  });
  if (r.mode === 'layout' && !r.initialEnemies.length) {
    c.add('mode', t('editor.issue.layout_empty'));
  }
}

// Every problem, in form order. An empty list means the room can be saved, played and exported.
export function validateEditorRoom(room: EditorRoom): EditorIssue[] {
  const c = new Issues(room);
  checkRoomTab(c);
  c.choice('mode', EDITOR_MODES, 'editor.issue.mode');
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
