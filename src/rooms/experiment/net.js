import { X_IDS } from './room.js';
/** @typedef {import('../../net/snapshot.js').CoopStateMessage} CoopStateMessage */
/** @typedef {import('./room.js').XState} XState */
/**
 * Whether a host snapshot's experiment room state (and each player's experiment fields) is one the game can produce.
 * @param {CoopStateMessage} msg
 */
export function xSnapshotValid(msg) {
  if (!X_IDS.includes(msg.circuit?.current)) return true;
  /** @type {XState | undefined} read as the room state it claims to be; every field is checked below */
  const x = msg.world?.experiment;
  if (
    !x ||
    x.id !== msg.circuit.current ||
    !Number.isFinite(x.time) ||
    x.time < 0 ||
    !Number.isFinite(x.ready) ||
    !['intro', 'objective', 'boss', 'clear'].includes(x.stage) ||
    !x.stats
  )
    return false;
  for (const [key, max] of Object.entries({
    grid: 153,
    bombs: 24,
    blasts: 16,
    traps: 3,
    paint: 420,
    pads: 3,
    rocks: 24,
    salvage: 40,
    satellites: 3,
    cars: 6,
    bags: 9,
  }))
    if (
      !Array.isArray(/** @type {Record<string, any>} */ (x)[key]) ||
      /** @type {Record<string, any>} */ (x)[key].length > max
    )
      return false;
  /**
   * Whether each of `keys` (space-separated) is a finite number in `q`.
   * @param {Record<string, any>} q
   * @param {string} keys
   */
  const nums = (q, keys) => q && keys.split(' ').every((k) => Number.isFinite(q[k]));
  if (
    !nums(
      x.stats,
      'chain caches captures trapMask swingBest paintBest murals delivered rockKills brakes bags bonds vaults',
    ) ||
    Object.values(x.stats).some((v) => v < 0)
  )
    return false;
  if (
    x.id === 'powder' &&
    (x.cols !== 17 ||
      x.rows !== 9 ||
      x.cell !== 48 ||
      x.left !== 72 ||
      x.top !== 64 ||
      !Number.isInteger(x.gridVersion) ||
      x.grid.length !== 153 ||
      x.grid.some((v) => !Number.isInteger(v) || v < 0 || v > 3))
  )
    return false;
  if (
    x.id === 'paint' &&
    (x.cols !== 28 ||
      x.rows !== 15 ||
      x.cell !== 32 ||
      x.left !== 32 ||
      x.top !== 40 ||
      x.paint.length !== 420 ||
      x.paint.some((v) => !Number.isInteger(v) || v < 0 || v > 2) ||
      !Array.isArray(x.stencils) ||
      x.stencils.length !== 5 ||
      x.stencils.some((q) => !nums(q, 'x y')) ||
      x.pads.length !== 3)
  )
    return false;
  if (
    (x.id === 'haunted' && x.traps.length !== 3) ||
    (x.id === 'train' && (x.cars.length !== 6 || x.bags.length !== 9))
  )
    return false;
  for (const [key, fields] of Object.entries({
    bombs: 'id cell x y fuse owner',
    traps: 'x y t used',
    pads: 'x y progress',
    rocks: 'id x y r hp vx vy level owner hitT',
    salvage: 'id x y vx vy',
    satellites: 'id x y r hp angle',
    cars: 'id x y w h dx',
  }))
    if (/** @type {Thing[]} */ (/** @type {Record<string, any>} */ (x)[key]).some((q) => !nums(q, fields)))
      return false;
  if (
    x.bombs.some((b) => !Number.isInteger(b.cell) || b.cell < 0 || b.cell >= 153) ||
    x.blasts.some(
      (b) =>
        !nums(b, 't owner') ||
        !Array.isArray(b.cells) ||
        b.cells.length > 153 ||
        b.cells.some((i) => !Number.isInteger(i) || i < 0 || i >= 153),
    )
  )
    return false;
  if (
    x.bags.some(
      (b) => !nums(b, 'id car offset') || !['bag', 'bond'].includes(b.kind) || !x.cars.some((c) => c.id === b.car),
    )
  )
    return false;
  return msg.players.every(
    (q) =>
      nums(q, 'xCD xVX xVY xTether xCargo xDashT') &&
      Number.isInteger(q.xCargo) &&
      q.xCargo >= 0 &&
      q.xCargo <= 3 &&
      Array.isArray(q.xSwingIds) &&
      q.xSwingIds.length <= 150 &&
      q.xSwingIds.every(Number.isInteger) &&
      (!q.xDashT || Number.isFinite(q.xDashAim)) &&
      (!q.xLeap ||
        (nums(q.xLeap, 'x y tx ty t car ox oy') &&
          q.xLeap.t >= 0 &&
          q.xLeap.t <= 1 &&
          x.cars.some((c) => c.id === q.xLeap.car))),
  );
}
