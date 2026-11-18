// The editor's room: one shape for game-room blueprints, drafts, saved rooms, room files and test runs (the legacy
// "room plan", section 3.1 of the editor reference). Reading checks types and list sizes only; ranges and the rules of
// each spawn mode are checked by room-rules.ts, so a room with a mistake still opens and can be fixed.
import {t, type LineValues} from '../../lang/lang-api.ts';
import {EDITOR_BOUNDS as BOUNDS, EDITOR_ENEMIES, EDITOR_LIMITS} from './editor-tables.data.ts';

export type EditorSpawnMode = 'adaptive' | 'schedule' | 'layout';
export interface EditorMixRow { type: string; weight: number; from: number }          // from: zero-based slot
export interface EditorOverrideRow { type: string; at: number; every: number }        // at: zero-based slot
export interface EditorWaveRow {
  type: string; at: number; every: number; until: number; count: number; doors: number[];
}
export interface EditorPlacedEnemy { type: string; x: number; y: number; facing: number }

// Field order is the file order. Strings are free text here; room-rules.ts checks them against the option lists.
export interface EditorRoom {
  id: string; source: string | null; name: string; arena: string; color: string; weapon: string; entry: number;
  hazard: string; hazardInterval: number; supplies: boolean; supplyInterval: number;
  mode: string; duration: number; cap: number; burst: number; interval: number; startDelay: number; warning: number;
  surge: boolean; adaptivePace: boolean; doors: number[]; doorMode: string; doorBatch: number; avoidPlayer: boolean;
  cycle: number; target: number[]; mix: EditorMixRow[]; overrides: EditorOverrideRow[]; waves: EditorWaveRow[];
  initialEnemies: EditorPlacedEnemy[];
}

export type EditorRoomRead = {ok: true; room: EditorRoom} | {ok: false; error: string};

export const EDITOR_ROOM_ID = /^[a-z0-9][a-z0-9-]*$/;
const TEXT_KEYS = ['name', 'arena', 'color', 'weapon', 'hazard', 'mode', 'doorMode'] as const;
const NUMBER_KEYS = ['entry', 'hazardInterval', 'supplyInterval', 'duration', 'cap', 'burst', 'interval', 'startDelay',
  'warning', 'doorBatch', 'cycle'] as const;
const BOOL_KEYS = ['supplies', 'surge', 'adaptivePace', 'avoidPlayer'] as const;

// A damaged room file says which part is wrong (an editor.damage.* line), naming a file's own keys as written.
class Damaged extends Error {}
const damaged = (id: string, values: LineValues = {}): never => {
  throw new Damaged(t('editor.damaged', {problem: t(id, values)}));
};
type Bag = Record<string, unknown>;

function bag(value: unknown, what: string): Bag {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) damaged('editor.damage.not_entry', {what});
  return value as Bag;
}
function text(o: Bag, key: string, max: number): string {
  const v = o[key];
  if (typeof v !== 'string' || v.length > max) damaged('editor.damage.text', {key});
  return v as string;
}
function num(o: Bag, key: string, what: string): number {
  const v = o[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) damaged('editor.damage.number', {what});
  return v as number;
}
function list(o: Bag, key: string, max: number): unknown[] {
  const v = o[key];
  if (!Array.isArray(v)) damaged('editor.damage.list', {key});
  if ((v as unknown[]).length > max) damaged('editor.damage.rows', {key, max});
  return v as unknown[];
}
function sides(v: unknown, what: string): number[] {
  if (!Array.isArray(v) || v.length > EDITOR_LIMITS.doors) damaged('editor.damage.door_list', {what});
  return (v as unknown[]).map(n => (typeof n === 'number' && Number.isFinite(n) ? n :
    damaged('editor.damage.doors', {what})));
}

function readRows(o: Bag): Pick<EditorRoom, 'mix' | 'overrides' | 'waves' | 'initialEnemies'> {
  const mix = list(o, 'mix', EDITOR_LIMITS.mix).map((v, i) => {
    const what = t('editor.damage.mix_row', {row: i + 1}), r = bag(v, what);
    return {type: text(r, 'type', 32), weight: num(r, 'weight', what), from: num(r, 'from', what)};
  });
  const overrides = list(o, 'overrides', EDITOR_LIMITS.overrides).map((v, i) => {
    const what = t('editor.damage.fixed', {row: i + 1}), r = bag(v, what);
    return {type: text(r, 'type', 32), at: num(r, 'at', what), every: num(r, 'every', what)};
  });
  const waves = list(o, 'waves', EDITOR_LIMITS.waves).map((v, i) => {
    const what = t('editor.damage.wave', {row: i + 1}), r = bag(v, what);
    return {type: text(r, 'type', 32), at: num(r, 'at', what), every: num(r, 'every', what),
      until: num(r, 'until', what), count: num(r, 'count', what), doors: sides(r.doors, what)};
  });
  // Version 1 files predate starting enemies; a missing facing faces right.
  const placedRaw = o.initialEnemies === undefined ? [] : list(o, 'initialEnemies', EDITOR_LIMITS.placed);
  const initialEnemies = placedRaw.map((v, i) => {
    const what = t('editor.damage.starting', {row: i + 1}), r = bag(v, what);
    return {type: text(r, 'type', 32), x: num(r, 'x', what), y: num(r, 'y', what),
      facing: r.facing === undefined ? 0 : num(r, 'facing', what)};
  });
  return {mix, overrides, waves, initialEnemies};
}

// Read any stored or imported room into the editor shape (unknown keys are dropped, key order is the file order).
export function readEditorRoom(value: unknown): EditorRoomRead {
  try {
    const o = bag(value, t('editor.damage.room'));
    const id = text(o, 'id', EDITOR_LIMITS.id);
    if (!EDITOR_ROOM_ID.test(id)) damaged('editor.damage.id');
    const source = typeof o.source === 'string' && EDITOR_ROOM_ID.test(o.source) ? o.source : null;
    const out: Bag = {id, source};
    for (const key of TEXT_KEYS) out[key] = text(o, key, key === 'name' ? 200 : 32);
    for (const key of NUMBER_KEYS) out[key] = num(o, key, key);
    for (const key of BOOL_KEYS) {
      if (typeof o[key] !== 'boolean') damaged('editor.damage.switch', {key});
      out[key] = o[key];
    }
    out.doors = sides(o.doors, t('editor.damage.room'));
    const target = list(o, 'target', 2);
    if (target.length !== 2) damaged('editor.damage.no_targets');
    out.target = target.map(n => (typeof n === 'number' && Number.isFinite(n) ? n :
      damaged('editor.damage.targets')));
    return {ok: true, room: orderEditorRoom({...out, ...readRows(o)} as unknown as EditorRoom)};
  } catch (error) {
    if (error instanceof Damaged) return {ok: false, error: error.message};
    throw error;
  }
}

// A copy with the keys in file order (JSON comparisons and files stay stable).
export function orderEditorRoom(r: EditorRoom): EditorRoom {
  return {
    id: r.id, source: r.source, name: r.name, arena: r.arena, color: r.color, weapon: r.weapon, entry: r.entry,
    hazard: r.hazard, hazardInterval: r.hazardInterval, supplies: r.supplies, supplyInterval: r.supplyInterval,
    mode: r.mode, duration: r.duration, cap: r.cap, burst: r.burst, interval: r.interval, startDelay: r.startDelay,
    warning: r.warning, surge: r.surge, adaptivePace: r.adaptivePace, doors: [...r.doors], doorMode: r.doorMode,
    doorBatch: r.doorBatch, avoidPlayer: r.avoidPlayer, cycle: r.cycle, target: [...r.target],
    mix: r.mix.map(m => ({type: m.type, weight: m.weight, from: m.from})),
    overrides: r.overrides.map(m => ({type: m.type, at: m.at, every: m.every})),
    waves: r.waves.map(w => ({type: w.type, at: w.at, every: w.every, until: w.until, count: w.count,
      doors: [...w.doors]})),
    initialEnemies: r.initialEnemies.map(e => ({type: e.type, x: e.x, y: e.y, facing: e.facing})),
  };
}

export function cloneEditorRoom(r: EditorRoom): EditorRoom { return orderEditorRoom(r); }

// Safe stand-ins for numbers left empty in sections the spawn mode does not use, so a stored or exported room always
// reads back (validation already guarantees the numbers the mode uses). Door lists in unused sections are cut to the
// length readEditorRoom accepts, for the same reason.
const STAND_IN: Record<string, number> = {entry: 2, hazardInterval: 6.8, supplyInterval: 11.5, duration: 30, cap: 30,
  burst: 4, interval: 0.8, startDelay: 0.12, warning: 0.5, doorBatch: 1, cycle: 44};
const finite = (v: number, d: number) => (Number.isFinite(v) ? v : d);

export function finiteEditorRoom(room: EditorRoom): EditorRoom {
  const r = orderEditorRoom(room) as unknown as Record<string, unknown>;
  for (const key of NUMBER_KEYS) r[key] = finite(r[key] as number, STAND_IN[key] ?? 0);
  const out = r as unknown as EditorRoom;
  out.target = out.target.map((n, i) => finite(n, i ? 20 : 10));
  const doors = (list: number[]) => list.slice(0, EDITOR_LIMITS.doors).map(n => finite(n, 0));
  out.doors = doors(out.doors);
  out.mix = out.mix.map(m => ({type: m.type, weight: finite(m.weight, 0), from: finite(m.from, 0)}));
  out.overrides = out.overrides.map(m => ({type: m.type, at: finite(m.at, 0), every: finite(m.every, 0)}));
  out.waves = out.waves.map(w => ({type: w.type, at: finite(w.at, 0), every: finite(w.every, 0),
    until: finite(w.until, 0), count: finite(w.count, 1), doors: doors(w.doors)}));
  out.initialEnemies = out.initialEnemies.map(e => ({type: e.type, x: finite(e.x, 480), y: finite(e.y, 280),
    facing: finite(e.facing, 0)}));
  return out;
}

export function editorEnemyRadius(type: string): number {
  return (EDITOR_ENEMIES as Record<string, {r: number}>)[type]?.r ?? 15;
}

// An enemy's name in the player's language (the shared enemy.<id>.name line), or its id when it is not one.
export function editorEnemyLabel(type: string): string {
  return Object.hasOwn(EDITOR_ENEMIES, type) ? t(`enemy.${type}.name`) : type;
}

export function isEditorEnemy(type: string): boolean { return Object.hasOwn(EDITOR_ENEMIES, type); }

// Where an enemy's centre may be: inside the arena, inset by its radius.
export function editorPlacementBounds(type: string): {minX: number; maxX: number; minY: number; maxY: number} {
  const r = editorEnemyRadius(type);
  return {minX: BOUNDS.l + r, maxX: BOUNDS.r - r, minY: BOUNDS.t + r, maxY: BOUNDS.b - r};
}
