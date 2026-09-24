// Grid cells for kit rooms: a rectangle of square cells (Powder Keg's brickwork, Paint the Town's floor), the walls
// its solid cells make, the cells a disk covers, and packing cell values into a few exact numbers for the room record.
import type {Vec} from '../../../core/core-api.ts';
import type {Box, GridSpec} from '../kit-types.ts';

// The cell index under a point, or -1 off the grid.
export function cellAt(g: GridSpec, x: number, y: number): number {
  const c = Math.floor((x - g.left) / g.cell), r = Math.floor((y - g.top) / g.cell);
  return c >= 0 && r >= 0 && c < g.cols && r < g.rows ? r * g.cols + c : -1;
}

export function cellCenter(g: GridSpec, i: number): Vec {
  return {x: g.left + (i % g.cols + 0.5) * g.cell, y: g.top + (Math.floor(i / g.cols) + 0.5) * g.cell};
}

// Walls of `size` centred on every cell whose value passes `solid`, for the cells near the area (l, t, r, b).
export function cellWalls(g: GridSpec, cells: readonly number[], size: number, solid: (v: number) => boolean,
  l: number, t: number, r: number, b: number): Box[] {
  const pad = size / 2, out: Box[] = [];
  const c0 = Math.max(0, Math.floor((l - pad - g.left) / g.cell)), c1 = Math.min(g.cols - 1,
    Math.floor((r + pad - g.left) / g.cell));
  const r0 = Math.max(0, Math.floor((t - pad - g.top) / g.cell)), r1 = Math.min(g.rows - 1,
    Math.floor((b + pad - g.top) / g.cell));
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      const i = row * g.cols + col;
      if (!solid(cells[i] ?? 0)) continue;
      const c = cellCenter(g, i);
      out.push({x: c.x, y: c.y, w: size, h: size});
    }
  }
  return out;
}

// Every cell whose centre lies within `r` of (x, y), plus half a cell (a painted disk).
export function cellsInDisk(g: GridSpec, x: number, y: number, r: number): number[] {
  const out: number[] = [], reach = r + g.cell * 0.5;
  const c0 = Math.max(0, Math.floor((x - r - g.left) / g.cell)), c1 = Math.min(g.cols - 1,
    Math.floor((x + r - g.left) / g.cell));
  const r0 = Math.max(0, Math.floor((y - r - g.top) / g.cell)), r1 = Math.min(g.rows - 1,
    Math.floor((y + r - g.top) / g.cell));
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      const i = row * g.cols + col, c = cellCenter(g, i), ddx = c.x - x, ddy = c.y - y;
      if (ddx * ddx + ddy * ddy < reach * reach) out.push(i);
    }
  }
  return out;
}

// Walk from a cell in one of the four directions, up to `reach` cells: `visit` sees each cell in turn and returns
// false to stop there (after including it) or null to stop before it. Returns the cells included.
export function walkCells(g: GridSpec, from: number, dc: number, dr: number, reach: number,
  visit: (i: number) => boolean | null): number[] {
  const out: number[] = [], col = from % g.cols, row = Math.floor(from / g.cols);
  for (let n = 1; n <= reach; n++) {
    const c = col + dc * n, r = row + dr * n;
    if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) break;
    const i = r * g.cols + c, go = visit(i);
    if (go === null) break;
    out.push(i);
    if (!go) break;
  }
  return out;
}

// Pack small whole numbers (0 .. base-1) into exact numbers, `per` digits each, and back. Room records hold only
// numbers, so a room saves its layout for a return visit this way.
export function packDigits(values: readonly number[], base: number, per: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < values.length; i += per) {
    let n = 0;
    for (let j = Math.min(values.length, i + per) - 1; j >= i; j--) n = n * base + (values[j] ?? 0);
    out.push(n);
  }
  return out;
}

export function unpackDigits(packed: readonly number[], base: number, per: number, count: number): number[] {
  const out: number[] = [];
  for (const chunk of packed) {
    let n = chunk;
    for (let j = 0; j < per && out.length < count; j++) { out.push(n % base); n = Math.floor(n / base); }
  }
  while (out.length < count) out.push(0);
  return out;
}
