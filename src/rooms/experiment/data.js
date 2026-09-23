/** @type {Record<string, number[]>} */
export const X_SPECS = {
  xFuse: [4, 66, 12, 350],
  xMole: [7, 48, 14, 500],
  xForeman: [180, 32, 38, 15000],
  xWisp: [6, 75, 13, 550],
  xBellhop: [10, 48, 16, 850],
  xPorter: [150, 35, 35, 15000],
  xDauber: [4, 70, 12, 350],
  xRoller: [10, 47, 17, 800],
  xDirector: [200, 34, 38, 15000],
  xDrone: [4, 90, 12, 400],
  xSaucer: [9, 54, 18, 850],
  xCollector: [180, 36, 38, 15000],
  xBandit: [4, 68, 12, 450],
  xGatling: [10, 30, 17, 950],
  xEngine: [210, 0, 41, 15000],
};
/** @type {Record<string, string>} */
export const X_NAMES = {
  xFuse: 'Fuse runner',
  xMole: 'Powder mole',
  xForeman: 'The Foreman',
  xWisp: 'Lobby wisp',
  xBellhop: 'Possessed bellhop',
  xPorter: 'The Night Porter',
  xDauber: 'Paint dauber',
  xRoller: 'Heavy roller',
  xDirector: 'The Colour Director',
  xDrone: 'Scrap drone',
  xSaucer: 'Salvage saucer',
  xCollector: 'The Collector',
  xBandit: 'Rail bandit',
  xGatling: 'Gatling carriage',
  xEngine: 'The Golden Engine',
};
// This room's own enemy fields a co-op host sends, after the common ones (net/snapshot.js). Changing the list
// changes the wire format: bump COOP_BUILD (net/state.js).
export const X_NET_FIELDS = Object.freeze(
  'xAge xPhase xPause xWeak xHeld xCapture xHitCD xCar xOpen xWindup xVX xVY'.split(' '),
);
// Each experiment room's hints, in order: they flash one at a time over its first 30 seconds, the first during the countdown
// ("T:" becomes the player's room-action key).
export const X_HINTS = Object.freeze({
  powder: [
    'PLANT A BOMB',
    'T: plant. Shoot the fuse.',
    'Chain blasts open 3 magazines.',
    'Bomb the Foreman. Leave an escape route.',
  ],
  haunted: [
    'TETHER A SPIRIT',
    'Shoot until a spirit glows.',
    'T: tether. Aim to swing it.',
    'Drag it onto a trap. Capture 9.',
  ],
  paint: [
    'MAKE YOUR MARK',
    'Ink weapons paint teal escape routes.',
    'Hold each painted press for 4 seconds.',
    'T: Squid Roll. Ink beneath the boss.',
  ],
  drift: [
    'THRUST. COAST. BRAKE.',
    'Shoot wreckage to release salvage.',
    'Carry 3. Deliver 12 to the centre.',
    'T: brake and pull salvage closer.',
  ],
  train: [
    'JUMP THE CARRIAGES',
    'Aim at the next train roof.',
    'T: vault onto that carriage.',
    'Recover 3 mail bags. Stay on the roofs.',
  ],
});
