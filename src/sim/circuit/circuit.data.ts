// The circuit's words and numbers: door labels, return and secret captions, clue statuses, progress labels, door
// geometry, floor attacks and reminder timing.

export const PORTAL_TEXT = {
  next: 'NEXT: ', cashOut: 'CASH OUT', endTest: 'END ROOM TEST', finishTest: 'FINISH ROOM TEST',
  finishTour: 'FINISH MAP TOUR', nextTest: 'NEXT TEST: ', back: 'RETURN: ', themed: 'THEMED ROUTE: ',
} as const;

// The themed route, behind the first room's south door in a solo show: every themed room in a random order, every
// `standardEvery`th room a random ordinary level from `standard` (no repeats while any is left), then the finale.
export const THEMED_ROUTE = {
  standardEvery: 3,
  standard: ['motor', 'dead', 'rotor', 'cross', 'furnace', 'last'],
  finale: 'house',
} as const;

export const RETURN_TEXT = {
  title: 'BACK TO ', sub: 'NORTH TO CONTINUE / Q FOR MAP', cashOutSub: 'NORTH TO CASH OUT / Q FOR MAP',
  north: 'Use the north door to continue.',
  cashOut: 'Use the north door to cash out and finish the show.',
  endTest: 'Use the north door to end the room test.', endTestSub: 'NORTH TO END THE TEST / Q FOR MAP',
  south: 'Use the south door to return.',
  southSub: 'SOUTH TO RETURN / Q FOR MAP',
} as const;

export const SECRET_TEXT = {
  found: 'Secret found: ', door: '. Use the purple door.', float: 'SECRET FOUND', color: '#d2a2ef',
  line: 'SECRET FOUND: ', lineDoor: ' / WEST PURPLE DOOR',
  visited: 'VISITED', open: 'SECRET DOOR OPEN', openAfter: 'OPEN AFTER CLEAR', missed: 'MISSED THIS RUN',
  hits: ' HITS',
} as const;

// Live progress toward a secret, in this order: "$12,345 / $150,000", "12/160 KILLS", ...
export const PROGRESS_ORDER = ['score', 'kills', 'vehicles', 'air', 'fire', 'prizes', 'chain'] as const;
export const PROGRESS_LABELS: Readonly<Record<string, string>> = {
  kills: ' KILLS', vehicles: ' VEHICLES', air: ' HELICOPTERS', fire: ' FIRE KILLS', prizes: ' PRIZES', chain: ' CHAIN',
};
export const TIME_LEFT_TEXT = {before: 'FINISH WITH ', after: 's LEFT'} as const;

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
export const IDLE_REMINDER = {
  first: 8, repeat: 12, retry: 1,
  gift: 'Go! Take one sponsor gift. Then use an open door.',
  exit: 'Go! Take any remaining power-ups. Then use an open door.',
} as const;
