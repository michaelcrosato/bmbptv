// Changes to the draft: one field, list rows (enemy mix, fixed enemies, timed waves) and the starting layout. Each
// records an undo step first and re-validates after.
import {EDITOR_LIMITS} from './editor-tables.data.ts';
import type {EditorSession} from './editor-session.ts';
import {duplicatePlacement, placeFormation, snapPlacement} from './layout-tools.ts';
import type {EditorPlacedEnemy} from './room-shape.ts';

export type DraftRowList = 'mix' | 'overrides' | 'waves';
const ROW_MAX: Record<DraftRowList, number> = {mix: EDITOR_LIMITS.mix, overrides: EDITOR_LIMITS.overrides,
  waves: EDITOR_LIMITS.waves};

function newRow(list: DraftRowList): object {
  if (list === 'mix') return {type: 'grunt', weight: 10, from: 0};
  if (list === 'overrides') return {type: 'jeep', at: 0, every: 0};
  return {type: 'grunt', at: 0, every: 0, until: 0, count: 4, doors: [0]};
}

// Write one value at a path ('name', 'target.0', 'waves.2.doors', ...). False when nothing changed.
export function setDraftField(s: EditorSession, path: string, value: unknown): boolean {
  const keys = path.split('.'), last = keys.pop() as string;
  let at: unknown = s.draft;
  for (const k of keys) at = at && typeof at === 'object' ? (at as Record<string, unknown>)[k] : undefined;
  if (!at || typeof at !== 'object' || !Object.hasOwn(at, last)) return false;
  const obj = at as Record<string, unknown>;
  if (JSON.stringify(obj[last]) === JSON.stringify(value)) return false;
  s.remember(path);
  obj[last] = value;
  // A new enemy type has a new radius: keep it inside the arena.
  if (keys[0] === 'initialEnemies' && last === 'type') Object.assign(obj, snapPlacement(String(value), obj.x as number,
    obj.y as number));
  s.check();
  return true;
}

export function addDraftRow(s: EditorSession, list: DraftRowList): boolean {
  const rows = s.draft[list] as object[];
  if (rows.length >= ROW_MAX[list]) { s.status = `Maximum ${ROW_MAX[list]} rows.`; return false; }
  s.remember(null);
  rows.push(newRow(list));
  s.check();
  return true;
}

export function removeDraftRow(s: EditorSession, list: DraftRowList, index: number): boolean {
  const rows = s.draft[list] as object[];
  if (index < 0 || index >= rows.length) return false;
  s.remember(null);
  rows.splice(index, 1);
  s.check();
  return true;
}

export function draftWaveAction(s: EditorSession, index: number, action: 'duplicate' | 'up' | 'down'): boolean {
  const rows = s.draft.waves, to = action === 'up' ? index - 1 : index + 1, row = rows[index];
  if (!row) return false;
  if (action === 'duplicate' && rows.length >= EDITOR_LIMITS.waves) { s.status = 'Maximum 40 waves.'; return false; }
  if (action !== 'duplicate' && (to < 0 || to >= rows.length)) return false;
  s.remember(null);
  if (action === 'duplicate') rows.splice(index + 1, 0, {...row, doors: [...row.doors]});
  else [rows[index], rows[to]] = [rows[to] as typeof row, row];
  s.status = action === 'duplicate' ? 'Wave duplicated. Edit its time or enemy to vary it.'
    : 'Wave order updated. Earlier rows win ties at the same time.';
  s.check();
  return true;
}

// Add the brush's formation at a point (the arena centre by default).
export function addDraftFormation(s: EditorSession, x?: number, y?: number): boolean {
  const result = placeFormation(s.brush, s.draft, x, y);
  s.status = result.message;
  if (!result.ok) return false;
  s.remember(null);
  s.draft.initialEnemies.push(...result.enemies);
  s.placed = s.draft.initialEnemies.length - 1;
  s.check();
  return true;
}

// Move the selected starting enemy. gesture: a drag's key (one undo step per drag); otherwise a coalescing key.
export function moveDraftPlaced(s: EditorSession, x: number, y: number, key: string, snap: boolean,
  gesture = false): boolean {
  const row = s.draft.initialEnemies[s.placed];
  if (!row) return false;
  const pos = snapPlacement(row.type, x, y, snap);
  if (pos.x === row.x && pos.y === row.y) return false;
  if (gesture) s.history.rememberGesture(s.draft, key); else s.remember(key);
  Object.assign(row, pos);
  s.check();
  return true;
}

export function draftPlacedAction(s: EditorSession, action: 'clear' | 'remove' | 'duplicate'): boolean {
  const rows = s.draft.initialEnemies, row = rows[s.placed];
  if (action === 'clear') {
    if (!rows.length) return false;
    s.remember(null);
    rows.length = 0;
    s.placed = -1;
    s.status = 'Starting layout cleared. Undo restores it.';
  } else if (!row) {
    return false;
  } else if (action === 'remove') {
    s.remember(null);
    rows.splice(s.placed, 1);
    s.placed = Math.min(s.placed, rows.length - 1);
    s.status = 'Enemy removed.';
  } else {
    if (!Number.isInteger(s.draft.cap) || rows.length >= s.draft.cap) {
      s.status = 'Raise Maximum active enemies in Spawning before duplicating.';
      return false;
    }
    s.remember(null);
    rows.push(duplicatePlacement(row as EditorPlacedEnemy));
    s.placed = rows.length - 1;
    s.status = 'Enemy duplicated.';
  }
  s.check();
  return true;
}

export function selectDraftPlaced(s: EditorSession, index: number): void {
  s.placed = index >= 0 && index < s.draft.initialEnemies.length ? index : -1;
}
