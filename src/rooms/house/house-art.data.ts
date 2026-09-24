// The House's fixed shapes, copied from the legacy drawBoss, relative to its centre and drawn in order.
// ['r', dx, dy, w, h, colour] is a rectangle; ['l', x1, y1, x2, y2, colour, width] a line. Colour names resolved by the
// view: body, edge (they change by phase and on a hit), eye, screen and screen2 (they change once the armour breaks).
export type HouseShape = readonly ['r', number, number, number, number, string] |
  readonly ['l', number, number, number, number, string, number];

export const HOUSE_HULL = [
  ['r', -55, -49, 110, 102, '#0a1821'], ['r', -53, -47, 106, 94, 'body'], ['r', -49, -51, 98, 9, 'edge'],
  ['r', -53, -39, 7, 71, 'edge'], ['r', 47, -39, 6, 70, '#5f524a'], ['r', -47, 39, 94, 10, '#5a4c43'],
  ['r', -42, -43, 84, 61, '#243435'], ['r', -38, -39, 76, 53, '#060f17'], ['r', -36, -37, 72, 49, 'screen'],
  ['r', -34, -35, 68, 45, 'screen2'],
] as const satisfies readonly HouseShape[];

// The intact face: eyes, pupils, brows, a mouth with six teeth, and scanlines every 4 px.
export const HOUSE_FACE = [
  ['r', -26, -23, 20, 4, 'eye'], ['r', 6, -23, 20, 4, 'eye'], ['r', -22, -18, 14, 10, 'eye'], ['r', 8, -18, 14, 10, 'eye'],
  ['r', -15, -17, 5, 7, '#18282c'], ['r', 10, -17, 5, 7, '#18282c'],
  ['r', -29, -28, 15, 4, '#182d30'], ['r', -16, -25, 11, 4, '#182d30'], ['r', 5, -25, 11, 4, '#182d30'],
  ['r', 15, -28, 14, 4, '#182d30'], ['r', -22, 0, 44, 3, '#071821'], ['r', -18, 3, 36, 5, '#d1d6a3'],
  ['r', -16, 3, 2, 5, '#486456'], ['r', -10, 3, 2, 5, '#486456'], ['r', -4, 3, 2, 5, '#486456'],
  ['r', 2, 3, 2, 5, '#486456'], ['r', 8, 3, 2, 5, '#486456'], ['r', 14, 3, 2, 5, '#486456'],
  ['r', -33, -34, 66, 1, '#071b232a'], ['r', -33, -30, 66, 1, '#071b232a'], ['r', -33, -26, 66, 1, '#071b232a'],
  ['r', -33, -22, 66, 1, '#071b232a'], ['r', -33, -18, 66, 1, '#071b232a'], ['r', -33, -14, 66, 1, '#071b232a'],
  ['r', -33, -10, 66, 1, '#071b232a'], ['r', -33, -6, 66, 1, '#071b232a'], ['r', -33, -2, 66, 1, '#071b232a'],
  ['r', -33, 2, 66, 1, '#071b232a'], ['r', -33, 6, 66, 1, '#071b232a'],
] as const satisfies readonly HouseShape[];

// Cracked glass, removed armour and exposed wires, kept from phase 2 on.
export const HOUSE_RAGE_DAMAGE = [
  ['l', 12, -37, 3, -24, '#101b23', 4], ['l', 3, -24, 12, -11, '#101b23', 4], ['l', 3, -24, -10, -20, '#ecaf8a', 1],
  ['l', 12, -11, 5, 9, '#ecaf8a', 2], ['l', -34, 6, -20, -4, '#111820', 4], ['l', -20, -4, -9, 8, '#111820', 2],
  ['r', -50, -24, 10, 20, '#19242b'], ['r', -48, -20, 4, 12, '#724138'],
  ['l', -48, -6, -42, 8, '#f29169', 2], ['l', -42, 8, -49, 16, '#6c7381', 2],
  ['r', 27, 33, 16, 7, '#342a2a'], ['r', -30, -48, 12, 4, '#413330'], ['r', -36, 38, 14, 6, '#352b2b'],
] as const satisfies readonly HouseShape[];

// Phase 3: the screen is gone. Behind the core's rings, then the white-hot core, broken plates and a torn track.
export const HOUSE_CORE_BACK = [
  ['r', -35, -36, 70, 48, '#101820'], ['r', -29, -30, 57, 37, '#352630'],
] as const satisfies readonly HouseShape[];

export const HOUSE_CORE_FRONT = [
  ['r', -6, -17, 12, 14, '#fff0b1'], ['r', -3, -20, 6, 20, '#fff9d7'],
  ['l', -33, -35, -19, -28, '#9bb5b0', 3], ['l', 33, -34, 24, -24, '#718c91', 4],
  ['l', -31, 10, -24, 2, '#9bb5b0', 3], ['l', 32, 10, 19, 7, '#718c91', 3],
  ['r', 38, -44, 15, 25, '#101a23'], ['r', 43, -41, 11, 6, '#6c6b67'],
  ['l', 43, -32, 50, -18, '#f09065', 2], ['l', 50, -18, 42, -7, '#765346', 3],
  ['r', 65, 7, 8, 18, '#111c24'], ['l', 70, 17, 80, 36, '#696453', 5], ['l', 80, 36, 70, 46, '#4a4946', 5],
] as const satisfies readonly HouseShape[];
