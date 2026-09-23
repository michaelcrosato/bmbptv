import { world } from './state.js';
export const grid = /** @type {Map<string, Enemy[]>} */ (new Map()),
  cellSize = 52;
/**
 * @param {number} x
 * @param {number} y
 */
export function gridKey(x, y) {
  return Math.floor(x / cellSize) + ',' + Math.floor(y / cellSize);
}
export function buildGrid() {
  grid.clear();
  for (const e of world.enemies) {
    if (e.dead) continue;
    const key = gridKey(e.x, e.y);
    if (!grid.has(key)) grid.set(key, []);
    /** @type {Enemy[]} */ (grid.get(key)).push(e);
  }
}
/**
 * @param {number} x
 * @param {number} y
 */
export function nearby(x, y) {
  const out = [],
    cx = Math.floor(x / cellSize),
    cy = Math.floor(y / cellSize);
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const a = grid.get(cx + i + ',' + (cy + j));
      if (a) out.push(...a);
    }
  return out;
}
