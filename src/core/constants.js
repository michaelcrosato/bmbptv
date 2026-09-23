// The arena's world size; every room shares it (the camera scales it to the screen).
export const ARENA_W = 960,
  ARENA_H = 560;
export const TAU = Math.PI * 2,
  STEP = 1 / 60,
  BOUNDS = { l: 12, r: 948, t: 22, b: 538 };
export const EXTRA_LIFE_SCORE = 250000;
// Shared, screen-independent expanded floor: 960 × 540, centered on the old world.
export const ARENA_FRAME = { x: 0, y: 10, w: 960, h: 540 };
export const C = {
  cyan: '#6ef1d2',
  gold: '#ffd766',
  pink: '#ff678d',
  white: '#edf5dc',
  dark: '#07121d',
  red: '#f86a63',
};
