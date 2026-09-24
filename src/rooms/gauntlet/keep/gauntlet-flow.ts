// Monster pathing: head straight at a visible target, else follow a breadth-first distance field over 16-unit cells
// toward the target's cell. Big units (the King) use a wider clearance.
// A field depends only on the open gates, the target cell and the size class, so fields are memoized here: the result
// is the same whether or not it was cached, and nothing in the World changes.
import {atan2, clamp, type Vec} from '../../../core/core-api.ts';
import type {Sim} from '../../../sim/sim-api.ts';
import type {GntBody, GntRoom} from '../gauntlet-state.ts';
import {gntBlockedIn, gntMaskFor, gntVisibleIn, gntWallsFor} from './gauntlet-walls.ts';

const CELL = 16, NX = 60, NY = 34, OY = 10, SIZE = NX * NY, MEMO_CAP = 96;
// The King's grid is shifted half a cell so a column of centres runs through x 480, the middle of the gold gate:
// with his clearance (28) he can then path out of the keep and back, instead of pressing against its walls.
const originX = (big: boolean) => (big ? 8 : 0);
const passMemo: Record<string, Uint8Array> = {};
let fieldMemo: Record<string, Int16Array> = {};
let fieldCount = 0;

function passGrid(mask: number, big: boolean): Uint8Array {
  const id = `${mask}:${big ? 1 : 0}`, known = passMemo[id];
  if (known) return known;
  const walls = gntWallsFor(mask), radius = big ? 28 : 13, grid = new Uint8Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    const x = originX(big) + (i % NX) * CELL + 8, y = OY + Math.floor(i / NX) * CELL + 8;
    grid[i] = gntBlockedIn(walls, x, y, radius) ? 0 : 1;
  }
  passMemo[id] = grid;
  return grid;
}

function buildField(pass: Uint8Array, tx: number, ty: number): Int16Array {
  const d = new Int16Array(SIZE).fill(-1), todo = new Int16Array(SIZE);
  let start = tx + ty * NX;
  if (!pass[start]) {
    let best = Infinity;
    for (let i = 0; i < SIZE; i++) {
      if (!pass[i]) continue;
      const dx = i % NX - tx, dy = Math.floor(i / NX) - ty, dd = dx * dx + dy * dy;
      if (dd < best) { best = dd; start = i; }
    }
  }
  let head = 0, tail = 0;
  todo[tail++] = start;
  d[start] = 0;
  while (head < tail) {
    const i = todo[head++] as number, cx = i % NX, cy = Math.floor(i / NX), next = (d[i] as number) + 1;
    const around = [cx > 0 ? i - 1 : -1, cx < NX - 1 ? i + 1 : -1, cy > 0 ? i - NX : -1, cy < NY - 1 ? i + NX : -1];
    for (const k of around) if (k >= 0 && (d[k] as number) < 0 && pass[k]) { d[k] = next; todo[tail++] = k; }
  }
  return d;
}

function field(mask: number, big: boolean, tx: number, ty: number): Int16Array {
  const id = `${mask}:${big ? 1 : 0}:${tx},${ty}`, known = fieldMemo[id];
  if (known) return known;
  if (fieldCount >= MEMO_CAP) { fieldMemo = {}; fieldCount = 0; }
  const f = buildField(passGrid(mask, big), tx, ty);
  fieldMemo[id] = f;
  fieldCount++;
  return f;
}

const cellX = (x: number, big: boolean) => clamp(Math.floor((x - originX(big)) / CELL), 0, NX - 1);
const cellY = (y: number) => clamp(Math.floor((y - OY) / CELL), 0, NY - 1);

// The heading (radians) a unit should walk to reach the target.
export function gntFlow(s: Sim, q: GntBody, target: Vec): number {
  const mask = gntMaskFor(s.w.room as GntRoom | null, q.r), walls = gntWallsFor(mask), pad = q.r + 1;
  const direct = atan2(target.y - q.y, target.x - q.x);
  if (gntVisibleIn(walls, q, target, pad)) return direct;
  const big = q.r > 18, f = field(mask, big, cellX(target.x, big), cellY(target.y));
  const x = cellX(q.x, big), y = cellY(q.y);
  let best = Infinity, bx = 0, by = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const xx = x + i, yy = y + j;
      if (xx < 0 || xx >= NX || yy < 0 || yy >= NY) continue;
      const steps = f[xx + yy * NX] as number;
      if (steps < 0) continue;
      const to = {x: originX(big) + xx * CELL + 8, y: OY + yy * CELL + 8};
      if (!gntVisibleIn(walls, q, to, pad)) continue;
      const cost = steps * CELL + Math.sqrt((to.x - q.x) * (to.x - q.x) + (to.y - q.y) * (to.y - q.y));
      if (cost < best) { best = cost; bx = to.x; by = to.y; }
    }
  }
  return best < Infinity ? atan2(by - q.y, bx - q.x) : direct;
}
