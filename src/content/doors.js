/** A door of the arena. @typedef {(typeof doors)[number]} Door */
export const doors = [
  { x: 480, y: 16, a: 0, sx: 480, sy: 34 },
  { x: 954, y: 280, a: Math.PI / 2, sx: 936, sy: 280 },
  { x: 480, y: 544, a: Math.PI, sx: 480, sy: 526 },
  { x: 6, y: 280, a: -Math.PI / 2, sx: 24, sy: 280 },
].map((d) => ({ ...d, open: 0, timer: 0, warn: 0 }));
