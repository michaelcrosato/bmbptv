// TILT / THE MILLION-DOLLAR MACHINE. Local art and deterministic fixed-step physics.
// Room state is plain data so the host can send it through the existing co-op snapshot.
/** @type {Record<string, number[]>} */
export const T_SPECS = {
  tMite: [2, 59, 11, 180],
  tSentry: [4, 24, 14, 360],
  tThief: [5, 72, 13, 500],
  tEngine: [300, 0, 37, 12000],
};
/** @type {Record<string, string>} */
export const T_NAMES = {
  tMite: 'Coil mite',
  tSentry: 'Bank-shot sentry',
  tThief: 'Ball thief',
  tEngine: 'The Tilt Engine',
};
export const T_BUMPERS = [
  { x: 340, y: 226, r: 28 },
  { x: 620, y: 226, r: 28 },
  { x: 480, y: 315, r: 28 },
];
export const T_TARGETS = [
  { x: 150, y: 146, bank: 0, l: 'P' },
  { x: 150, y: 211, bank: 0, l: 'W' },
  { x: 150, y: 276, bank: 0, l: 'R' },
  { x: 423, y: 103, bank: 1, l: 'C' },
  { x: 480, y: 103, bank: 1, l: 'A' },
  { x: 537, y: 103, bank: 1, l: '$' },
  { x: 810, y: 146, bank: 2, l: 'A' },
  { x: 810, y: 211, bank: 2, l: 'I' },
  { x: 810, y: 276, bank: 2, l: 'M' },
];
// This room's own enemy fields a co-op host sends, after the common ones (net/snapshot.js). Changing the list
// changes the wire format: bump COOP_BUILD (net/state.js).
export const T_NET_FIELDS = Object.freeze('tAge tPhase tOpen tPause tCarry tTell tAttack tOwner'.split(' '));
// The room's hints, in order: they flash one at a time over its first 30 seconds, the first during the countdown
// ("T:" becomes the player's room-action key).
export const T_HINTS = Object.freeze([
  'CATCH. AIM. LAUNCH.',
  'T: catch a nearby steel ball.',
  'Aim. T: launch the ball.',
  'Balls break targets and the open core.',
]);
