// Paint the Town's state: the 28 x 15 paint grid (0 bare, 1 teal for the players, 2 pink for the enemies), three
// presses, five mural stencils, and each player's ink abilities (Squid Roll, the charger's charge, the brella's
// guard). The painted floor, claimed presses and revealed murals are saved in the room record when the Director falls,
// so a return visit shows the town as it was left.
import {distXY} from '../../../core/core-api.ts';
import {roomRecord, type Sim} from '../../../sim/sim-api.ts';
import {
  cellAt, cellsInDisk, kitState, packDigits, unpackDigits, type GridSpec, type KitPlayer, type KitState,
} from '../../kit/kit-api.ts';
import {PAINT_LAYOUT} from '../paint.data.ts';

export const PAINT_GRID: GridSpec = PAINT_LAYOUT.grid;
export const TEAM = {bare: 0, teal: 1, pink: 2} as const;
const CELLS = PAINT_GRID.cols * PAINT_GRID.rows;

export interface Press { x: number; y: number; progress: number; done: boolean }
export interface Mural { x: number; y: number; cell: number; done: boolean }
export interface PaintState extends KitState {
  paint: number[];          // one team per cell
  presses: Press[];
  murals: Mural[];
  drops: number;            // ink weapon supply drops so far (they take turns)
}

// Squid Roll (dash seconds left and its aim), the charger (charge seconds, the trigger last step, a release waiting
// for the gun to be ready) and the brella's guard seconds.
export interface InkPlayer extends KitPlayer {
  dash: number; dashAim: number; charge: number; held: boolean; release: boolean; guard: number;
}

export function paintState(s: Sim): PaintState | null {
  const st = kitState<PaintState>(s);
  return st && Array.isArray(st.paint) && Array.isArray(st.presses) ? st : null;
}

export const newInkPlayer = (base: KitPlayer): InkPlayer =>
  ({...base, dash: 0, dashAim: 0, charge: 0, held: false, release: false, guard: 0});

export function newPaintState(s: Sim, base: KitState, returning: boolean): PaintState {
  const saved = returning ? savedTown(s) : null;
  const presses = PAINT_LAYOUT.presses.map(([x, y], i) => {
    const done = !!saved && (saved.presses & (1 << i)) > 0;
    return {x, y, progress: done ? 1 : 0, done};
  });
  const murals = PAINT_LAYOUT.murals.map(([x, y], i) =>
    ({x, y, cell: cellAt(PAINT_GRID, x, y), done: !!saved && (saved.murals & (1 << i)) > 0}));
  return {...base, paint: saved?.paint ?? new Array<number>(CELLS).fill(TEAM.bare), presses, murals, drops: 0};
}

// The team of the cell under a point (bare off the grid).
export function teamAt(st: PaintState, x: number, y: number): number {
  const i = cellAt(PAINT_GRID, x, y);
  return i < 0 ? TEAM.bare : st.paint[i] ?? TEAM.bare;
}

// Paint every cell whose centre lies within r (plus half a cell) of the point.
export function paintDisk(st: PaintState, x: number, y: number, r: number, team: number): void {
  for (const i of cellsInDisk(PAINT_GRID, x, y, r)) st.paint[i] = team;
}

// A stroke: disks every 24 units or less along the segment.
export function paintLine(st: PaintState, x0: number, y0: number, x1: number, y1: number, r: number,
  team: number): void {
  const steps = Math.max(1, Math.ceil(distXY(x0, y0, x1, y1) / 24));
  for (let i = 0; i <= steps; i++) paintDisk(st, x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps, r, team);
}

// The share of the floor painted teal, 0..1.
export function tealShare(st: PaintState): number {
  let n = 0;
  for (const v of st.paint) if (v === TEAM.teal) n++;
  return n / CELLS;
}

// A mural shows when its cell and the cells beside it are all teal. A neighbour off the grid is not needed, so the
// mural on the bottom row can be revealed too (legacy B1 required one, which made THE BACKLOT impossible).
export function muralPainted(st: PaintState, m: Mural): boolean {
  const {cols, rows} = PAINT_GRID, c = m.cell % cols, r = Math.floor(m.cell / cols);
  if (m.cell < 0) return false;
  const around = [[c, r], [c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]] as const;
  return around.every(([x, y]) => x < 0 || y < 0 || x >= cols || y >= rows || st.paint[y * cols + x] === TEAM.teal);
}

// The town as the Director left it, in the room record: the grid packed 30 cells per number, and bit masks of the
// claimed presses and revealed murals.
const SAVED = {base: 3, per: 30, key: 'paint'} as const;

export function saveTown(s: Sim, st: PaintState): void {
  const extra = roomRecord(s, 'paint').extra;
  packDigits(st.paint, SAVED.base, SAVED.per).forEach((n, i) => { extra[`${SAVED.key}${i}`] = n; });
  extra.pressMask = st.presses.reduce((m, p, i) => (p.done ? m | (1 << i) : m), 0);
  extra.muralMask = st.murals.reduce((m, p, i) => (p.done ? m | (1 << i) : m), 0);
}

function savedTown(s: Sim): {paint: number[]; presses: number; murals: number} | null {
  const extra = roomRecord(s, 'paint').extra, packed: number[] = [];
  for (let i = 0; extra[`${SAVED.key}${i}`] !== undefined; i++) packed.push(extra[`${SAVED.key}${i}`] as number);
  if (!packed.length) return null;
  return {paint: unpackDigits(packed, SAVED.base, SAVED.per, CELLS), presses: extra.pressMask ?? 0,
    murals: extra.muralMask ?? 0};
}
