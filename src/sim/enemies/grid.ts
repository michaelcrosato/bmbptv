// The spatial grid: enemies bucketed into 52-unit cells, rebuilt from the World when asked for after a change.
// It lives in the step's cache, never in the World.
import type {Sim} from '../world/sim-context.ts';
import type {Enemy} from '../world/world-types.ts';

const CELL = 52;
const key = (cx: number, cy: number) => `${cx},${cy}`;

export function rebuildGrid(s: Sim): void {
  const grid: Record<string, Enemy[]> = {};
  for (const e of s.w.enemies) {
    if (e.dead) continue;
    const k = key(Math.floor(e.x / CELL), Math.floor(e.y / CELL));
    (grid[k] ??= []).push(e);
  }
  s.cache.grid = grid;
}

// Enemies in the 3 x 3 cells around (x, y): everything within at least 52 units.
export function nearbyEnemies(s: Sim, x: number, y: number): Enemy[] {
  if (!s.cache.grid) rebuildGrid(s);
  const grid = s.cache.grid as Record<string, Enemy[]>;
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), out: Enemy[] = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cell = grid[key(cx + i, cy + j)];
    if (cell) for (const e of cell) out.push(e);
  }
  return out;
}

// Every enemy in the cells within `reach` of (x, y): at least everything whose centre is that close. A reach past
// eight cells (a runaway value) returns every living enemy.
export function enemiesAround(s: Sim, x: number, y: number, reach: number): Enemy[] {
  if (!(reach <= CELL * 8) || !Number.isFinite(x) || !Number.isFinite(y)) return s.w.enemies.filter(e => !e.dead);
  if (!s.cache.grid) rebuildGrid(s);
  const grid = s.cache.grid as Record<string, Enemy[]>, out: Enemy[] = [];
  const x0 = Math.floor((x - reach) / CELL), x1 = Math.floor((x + reach) / CELL);
  const y0 = Math.floor((y - reach) / CELL), y1 = Math.floor((y + reach) / CELL);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const cell = grid[key(cx, cy)];
    if (cell) for (const e of cell) out.push(e);
  }
  return out;
}

export function invalidateGrid(s: Sim): void { s.cache.grid = null; }
