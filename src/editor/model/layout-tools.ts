// The layout brush: snapping, formations of starting enemies, duplicates, nudges and layout warnings. Pure functions
// on arena coordinates (960 x 560, the game's own).
import {EDITOR_ENTRY_POINTS, EDITOR_LIMITS} from './editor-tables.data.ts';
import {editorEnemyRadius, editorPlacementBounds, type EditorRoom, type EditorPlacedEnemy} from './room-shape.ts';

export type EditorBrushTool = 'place' | 'select' | 'erase';
export type EditorFormation = 'single' | 'row' | 'column' | 'grid' | 'ring';
export interface EditorBrush {
  tool: EditorBrushTool; type: string; formation: EditorFormation; count: number; spacing: number; snap: boolean;
}
export const DEFAULT_EDITOR_BRUSH: EditorBrush = {tool: 'place', type: 'grunt', formation: 'single', count: 5,
  spacing: 60, snap: true};
export const EDITOR_ARENA_CENTER = {x: 480, y: 280} as const;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Round to whole units (or the 20-unit grid) and keep the enemy inside the arena.
export function snapPlacement(type: string, x: number, y: number, snap = false): {x: number; y: number} {
  const b = editorPlacementBounds(type), step = snap ? EDITOR_LIMITS.snap : 1;
  return {x: clamp(Math.round(x / step) * step, b.minX, b.maxX), y: clamp(Math.round(y / step) * step, b.minY, b.maxY)};
}

function offsets(f: EditorFormation, n: number, gap: number): {x: number; y: number}[] {
  const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), mid = (n - 1) / 2;
  return Array.from({length: n}, (_, i) => {
    if (f === 'row') return {x: (i - mid) * gap, y: 0};
    if (f === 'column') return {x: 0, y: (i - mid) * gap};
    if (f === 'ring') {
      // First at the top, then clockwise on screen.
      const a = i * 2 * Math.PI / n - Math.PI / 2, r = Math.max(gap, n * gap / (2 * Math.PI));
      return {x: Math.cos(a) * r, y: Math.sin(a) * r};
    }
    if (f === 'grid') return {x: (i % cols - (cols - 1) / 2) * gap, y: (Math.floor(i / cols) - (rows - 1) / 2) * gap};
    return {x: 0, y: 0};
  });
}

export type EditorFormationResult = {ok: true; enemies: EditorPlacedEnemy[]; message: string} |
  {ok: false; message: string};

// A formation centred on (x, y), moved inward so all of it fits. Facing down, like the legacy editor.
export function placeFormation(brush: EditorBrush, room: EditorRoom, x: number = EDITOR_ARENA_CENTER.x,
  y: number = EDITOR_ARENA_CENTER.y): EditorFormationResult {
  const single = brush.formation === 'single', n = single ? 1 : brush.count, gap = single ? 60 : brush.spacing;
  if (!Number.isInteger(n) || n < 1 || n > EDITOR_LIMITS.formation || !Number.isFinite(gap) ||
    gap < EDITOR_LIMITS.spacingMin || gap > EDITOR_LIMITS.spacingMax) {
    return {ok: false, message: 'Use 1–40 enemies and spacing between 32 and 160.'};
  }
  const cap = Number.isInteger(room.cap) ? room.cap : 0;
  if (room.initialEnemies.length + n > cap) {
    return {ok: false, message: `This formation exceeds the ${cap} enemy cap. ` +
      'Raise Maximum active enemies in Spawning first.'};
  }
  const pts = offsets(brush.formation, n, gap), b = editorPlacementBounds(brush.type);
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  if (maxX - minX > b.maxX - b.minX || maxY - minY > b.maxY - b.minY) {
    return {ok: false, message: 'The formation does not fit. Reduce its count or spacing.'};
  }
  const c = snapPlacement(brush.type, x, y, brush.snap);
  const cx = clamp(c.x, b.minX - minX, b.maxX - maxX), cy = clamp(c.y, b.minY - minY, b.maxY - maxY);
  const enemies = pts.map(p => ({type: brush.type, ...snapPlacement(brush.type, cx + p.x, cy + p.y), facing: 90}));
  return {ok: true, enemies, message: n === 1 ? '1 starting enemy placed.' : `${n} starting enemies placed.`};
}

// A copy 20 units down and right, or up/left where that would leave the arena.
export function duplicatePlacement(e: EditorPlacedEnemy): EditorPlacedEnemy {
  const b = editorPlacementBounds(e.type);
  const dx = e.x + 20 > b.maxX ? -20 : 20, dy = e.y + 20 > b.maxY ? -20 : 20;
  return {...e, ...snapPlacement(e.type, e.x + dx, e.y + dy)};
}

// Arrow-key step: 1 with Shift, else the snap grid, else 5.
export function layoutNudgeStep(shift: boolean, snap: boolean): number {
  return shift ? 1 : snap ? EDITOR_LIMITS.snap : 5;
}

// The enemy under a point (topmost first), within its marker's reach.
export function placedEnemyAt(room: EditorRoom, x: number, y: number): number {
  for (let i = room.initialEnemies.length - 1; i >= 0; i--) {
    const e = room.initialEnemies[i] as EditorPlacedEnemy;
    if (Math.hypot(e.x - x, e.y - y) <= Math.max(27, editorEnemyRadius(e.type))) return i;
  }
  return -1;
}

export function layoutWarnings(room: EditorRoom): string[] {
  const rows = room.initialEnemies, start = EDITOR_ENTRY_POINTS[room.entry];
  const near = !!start && rows.some(e => Math.hypot(e.x - start.x, e.y - start.y) < EDITOR_LIMITS.nearEntry);
  const overlap = rows.some((e, i) => rows.slice(i + 1).some(o =>
    Math.hypot(e.x - o.x, e.y - o.y) < editorEnemyRadius(e.type) + editorEnemyRadius(o.type)));
  const out: string[] = [];
  if (near) out.push('Enemies are close to the player entry.');
  if (overlap) out.push('Some starting enemies overlap; they may separate as play begins.');
  return out;
}
