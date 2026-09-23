// ROBOTRON / LAST HUMAN. Original pixel art and a five-wave rescue room.
// All combat state is plain data. The co-op host owns humans, conversion, and EMP.
/** @type {Record<string, number[]>} */
export const R_SPECS = {
  rGrunt: [1, 82, 10, 100],
  rHulk: [1, 42, 17, 0],
  rSphere: [7, 29, 16, 800],
  rEnforcer: [2, 71, 11, 250],
  rBrain: [10, 48, 15, 1000],
  rProg: [3, 116, 10, 350],
  rQuark: [8, 23, 15, 900],
  rTank: [5, 36, 15, 500],
  rElectrode: [1, 0, 9, 0],
};
/** @type {Record<string, string>} */
export const R_NAMES = {
  rGrunt: 'Robotron / Grunt',
  rHulk: 'Robotron / Indestructible Hulk',
  rSphere: 'Robotron / Spheroid',
  rEnforcer: 'Robotron / Enforcer',
  rBrain: 'Robotron / Brain',
  rProg: 'Robotron / Converted human',
  rQuark: 'Robotron / Quark',
  rTank: 'Robotron / Tank',
  rElectrode: 'Robotron / Electrode',
};
export const R_WAVES = [
  {
    name: 'BREAKOUT',
    hint: 'TOUCH HUMANS TO SAVE THEM / PUSH HULKS WITH SHOTS',
    humans: 5,
    types: { rGrunt: 26, rHulk: 3, rElectrode: 9 },
  },
  {
    name: 'THE ROBOT FACTORY',
    hint: 'DESTROY SPHEROIDS BEFORE THEY BUILD ENFORCERS',
    humans: 6,
    types: { rGrunt: 23, rSphere: 2, rEnforcer: 4, rHulk: 3, rElectrode: 8 },
  },
  {
    name: 'BRAIN DRAIN',
    hint: 'BRAINS CONVERT HUMANS / BREAK THE PURPLE LINK',
    humans: 10,
    types: { rGrunt: 20, rBrain: 3, rHulk: 4, rElectrode: 6 },
  },
  {
    name: 'RICOCHET',
    hint: 'QUARKS BUILD TANKS / SHOOT DOWN THE BOUNCING SHELLS',
    humans: 6,
    types: { rGrunt: 22, rQuark: 3, rTank: 3, rHulk: 3, rElectrode: 8 },
  },
  {
    name: 'LAST HUMAN',
    hint: 'EVERY MACHINE IS ACTIVE / SAVE WHO YOU CAN',
    humans: 10,
    types: { rGrunt: 26, rSphere: 2, rBrain: 3, rQuark: 2, rTank: 3, rEnforcer: 4, rHulk: 5, rElectrode: 8 },
  },
];
// This room's own enemy fields a co-op host sends, after the common ones (net/snapshot.js). Changing the list
// changes the wire format: bump COOP_BUILD (net/state.js).
export const R_NET_FIELDS = Object.freeze('rAge rStun rDX rDY rMade rSpawnT rTarget rHuman'.split(' '));
// The room's hints, in order: they flash one at a time over its first 30 seconds, the first during the countdown
// ("T:" becomes the player's room-action key).
export const R_HINTS = Object.freeze([
  'SAVE THE HUMANS',
  'Touch humans before robots reach them.',
  'Rescues charge your T: EMP.',
  'Clear 5 waves. Hulks cannot be killed.',
]);
