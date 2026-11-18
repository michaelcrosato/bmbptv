// The circuit's numbers: the themed route, progress order, door geometry, floor attacks and reminder timing. Its words
// (door labels, return and secret captions, clue statuses, progress labels) are lines: circuit.lines.data.ts.

// The themed route, behind the first room's south door in a solo show: every themed room in a random order, every
// `standardEvery`th room a random ordinary level from `standard` (no repeats while any is left), then the finale.
export const THEMED_ROUTE = {
  standardEvery: 3,
  standard: ['motor', 'dead', 'rotor', 'cross', 'furnace', 'last'],
  finale: 'house',
} as const;

// Live progress toward a secret, in this order: "$12,345 / $150,000", "12/160 KILLS", ... (lines circuit.progress.*).
export const PROGRESS_ORDER = ['score', 'kills', 'vehicles', 'air', 'fire', 'prizes', 'chain'] as const;
// The secret-found float's colour.
export const SECRET_COLOR = '#d2a2ef';

// A player reaches a door by walking into the wall (within `wall` units) inside a gap `half` units either side.
export const DOOR_REACH = {half: 36, wall: 4} as const;

export const CIRCUIT_TIMES = {
  travel: 1.25,          // the "NEXT ON BMBP" card between rooms
  doorsAfterChoice: 0.6, // doors ignore players this long after a gift choice or a prize room's end
  firstAttack: 4,        // first floor attack after entering
  doorEase: 9,           // door leaves ease open or shut at this rate
} as const;

// Floor attacks. heat: three grates at fixed x; the row alternates every `rowSeconds` of room time. air: marks
// near living players, clamped to the floor.
export const FLOOR_ATTACKS = {
  fuse: 1.65, damage: 25,
  heat: {xs: [240, 480, 720], rows: [375, 185], rowSeconds: 5, r: 48},
  air: {count: 2, dx: 95, dy: 65, minX: 150, maxX: 810, minY: 135, maxY: 421, r: 35},
} as const;

// "Use a door" reminders: after `first` idle seconds, then every `repeat`; a busy announcer is retried each `retry`.
export const IDLE_REMINDER = {first: 8, repeat: 12, retry: 1} as const;
