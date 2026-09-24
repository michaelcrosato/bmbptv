// Fuse bombs on a grid. A bomb sits in a cell; its fuse burns down (a barrel's only once lit) and it blasts in a cross:
// `reach` cells each way, stopping before a solid cell and breaking the first breakable one. A blast sets off every
// bomb it reaches, breadth first, so one fuse can start a long chain. The room decides what blasts do (damage,
// opened caches, score); this finds which bombs and cells take part.
import type {Chain, GridBomb, GridSpec} from '../kit-types.ts';
import {walkCells} from './kit-grid.ts';

export const UNLIT = 20;   // a barrel's fuse stays at 999 until something lights it (then below this)

// Burn every lit fuse.
export function tickFuses(bombs: readonly GridBomb[], dt: number): void {
  for (const b of bombs) if (!b.dead && (!b.barrel || b.fuse < UNLIT)) b.fuse -= dt;
}

export const isLit = (b: GridBomb) => !b.barrel || b.fuse < UNLIT;

// Light a bomb from outside (a shot, a splash): its fuse drops to `fuse` unless it is already shorter.
export function lightBomb(b: GridBomb, fuse: number, owner: number): void {
  b.fuse = Math.min(b.fuse, fuse);
  if (owner >= 0) b.owner = owner;
}

const DIRS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Detonate `first` and everything its chain reaches. Bombs that go off are marked dead (the caller removes them);
// broken cells are set to 0 in `cells`.
export function chainBlast(g: GridSpec, cells: number[], bombs: readonly GridBomb[], first: GridBomb, reach: number,
  solid: number, breakable: number): Chain {
  const queue: GridBomb[] = [first], seen: number[] = [], covered: number[] = [];
  const out: Chain = {cells: covered, count: 0, owner: first.owner, broken: []};
  const cover = (i: number) => { if (!covered.includes(i)) covered.push(i); };
  while (queue.length) {
    const b = queue.shift() as GridBomb;
    if (b.dead || seen.includes(b.id)) continue;
    seen.push(b.id);
    b.dead = true;
    if (out.owner < 0 && b.owner >= 0) out.owner = b.owner;
    cover(b.cell);
    for (const [dc, dr] of DIRS) {
      for (const i of walkCells(g, b.cell, dc, dr, reach, c => blastStep(cells, c, solid, breakable, out))) {
        cover(i);
        for (const other of bombs) if (!other.dead && other.cell === i) queue.push(other);
      }
    }
  }
  out.count = seen.length;
  return out;
}

// One cell of a blast arm: stop before solid cells; break and stop at breakable ones; pass through floor.
function blastStep(cells: number[], i: number, solid: number, breakable: number, out: Chain): boolean | null {
  const v = cells[i] ?? 0;
  if (v === solid) return null;
  if (v >= breakable) { cells[i] = 0; out.broken.push({cell: i, was: v}); return false; }
  return true;
}
