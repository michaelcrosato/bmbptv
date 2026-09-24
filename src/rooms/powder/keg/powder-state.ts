// Powder Keg's state: the 17 x 9 brickwork grid, bombs and TNT barrels, and fading blast crosses. The grid is saved
// in the room record when the Foreman falls, so a return visit shows the arena as it was left.
import {roomRecord, type Sim} from '../../../sim/sim-api.ts';
import {
  cellCenter, kitId, kitState, packDigits, unpackDigits, type GridBomb, type GridSpec, type KitState,
} from '../../kit/kit-api.ts';

export interface PowderBlast { cells: number[]; t: number; owner: number }
export interface PowderState extends KitState {
  grid: number[];           // cell values (POWDER_CELL)
  bombs: GridBomb[];        // at most POWDER_LIMITS.bombs, live and lit or TNT barrels
  blasts: PowderBlast[];    // the latest crosses, fading
}

export const POWDER_GRID: GridSpec = {cols: 17, rows: 9, cell: 48, left: 72, top: 64};
export const POWDER_CELL = {floor: 0, pillar: 1, brick: 2, magazine: 3} as const;
export const POWDER_LIMITS = {bombs: 24, blasts: 16, blastTime: 0.42, wall: 44, bombRadius: 10} as const;

const MAGAZINES: readonly (readonly [number, number])[] = [[2, 2], [14, 2], [8, 4]];
const BARRELS: readonly (readonly [number, number])[] = [[4, 0], [6, 0], [8, 0], [10, 0], [12, 0], [0, 4], [16, 4]];
const SAVED = {base: 4, per: 20, key: 'grid'} as const;

export function powderState(s: Sim): PowderState | null {
  const st = kitState<PowderState>(s);
  return st && Array.isArray(st.grid) && Array.isArray(st.bombs) ? st : null;
}

// Pillars on odd rows and columns, bricks in a fixed pattern, clear lanes, three magazines (legacy layout).
export function freshGrid(): number[] {
  const {cols, rows} = POWDER_GRID, grid: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      grid.push(r % 2 === 1 && c % 2 === 1 ? POWDER_CELL.pillar : (c * 7 + r * 11) % 5 < 3 ? POWDER_CELL.brick : 0);
    }
  }
  for (let c = 0; c < cols; c++) { grid[7 * cols + c] = 0; grid[c] = 0; }
  for (let r = 0; r < rows; r++) { grid[r * cols] = 0; grid[r * cols + 16] = 0; grid[r * cols + 8] = 0; }
  for (const [c, r] of MAGAZINES) grid[r * cols + c] = POWDER_CELL.magazine;
  return grid;
}

export function newPowderState(s: Sim, base: KitState, returning: boolean): PowderState {
  const st: PowderState = {...base, grid: returning ? savedGrid(s) : freshGrid(), bombs: [], blasts: []};
  if (!returning) for (const [c, r] of BARRELS) plantBomb(st, r * POWDER_GRID.cols + c, 999, -1, true);
  return st;
}

export function plantBomb(st: PowderState, cell: number, fuse: number, owner: number, barrel = false): void {
  const c = cellCenter(POWDER_GRID, cell);
  st.bombs.push({id: kitId(st), cell, x: c.x, y: c.y, r: POWDER_LIMITS.bombRadius, fuse, owner, barrel,
    dead: false});
}

// The grid as the Foreman left it, packed into the room record (four cell values fit in two bits each).
export function saveGrid(s: Sim, st: PowderState): void {
  const extra = roomRecord(s, 'powder').extra;
  packDigits(st.grid, SAVED.base, SAVED.per).forEach((n, i) => { extra[`${SAVED.key}${i}`] = n; });
}

function savedGrid(s: Sim): number[] {
  const extra = roomRecord(s, 'powder').extra, packed: number[] = [];
  for (let i = 0; extra[`${SAVED.key}${i}`] !== undefined; i++) packed.push(extra[`${SAVED.key}${i}`] as number);
  if (!packed.length) return freshGrid().map(v => (v === POWDER_CELL.magazine ? 0 : v));
  return unpackDigits(packed, SAVED.base, SAVED.per, POWDER_GRID.cols * POWDER_GRID.rows);
}
