// Branching broadcast circuit. Travel requires a physical door crossing.
/** @type {Record<string, { seconds: number, target: number[], cap: number, burst: number, interval: number }>} */
export const ENCOUNTERS = {
  geometry: { seconds: 75, target: [14, 36], cap: 88, burst: 4, interval: 0.91 },
  money: { seconds: 45, target: [16, 30], cap: 58, burst: 4, interval: 0.8 },
  motor: { seconds: 60, target: [22, 38], cap: 68, burst: 4, interval: 0.82 },
  dead: { seconds: 60, target: [32, 52], cap: 92, burst: 6, interval: 0.76 },
  rotor: { seconds: 75, target: [24, 42], cap: 74, burst: 4, interval: 0.84 },
  cross: { seconds: 75, target: [24, 42], cap: 74, burst: 4, interval: 0.85 },
  furnace: { seconds: 80, target: [32, 54], cap: 94, burst: 6, interval: 0.78 },
  last: { seconds: 90, target: [34, 58], cap: 100, burst: 6, interval: 0.76 },
  fanclub: { seconds: 45, target: [16, 28], cap: 54, burst: 4, interval: 0.85 },
  garage: { seconds: 50, target: [18, 32], cap: 60, burst: 4, interval: 0.85 },
  coldstore: { seconds: 50, target: [24, 42], cap: 78, burst: 5, interval: 0.84 },
  hangar: { seconds: 60, target: [20, 36], cap: 64, burst: 4, interval: 0.86 },
  offcamera: { seconds: 60, target: [18, 34], cap: 60, burst: 4, interval: 0.9 },
  coldfeed: { seconds: 65, target: [26, 44], cap: 80, burst: 5, interval: 0.78 },
  sponsors: { seconds: 75, target: [28, 48], cap: 86, burst: 5, interval: 0.78 },
};
