// Star Drift: enemy specs and names, colours, the catalogue entry and its secret room, guide, rule card, player text,
// the wreck field's layout and the vector art. Plain values only (legacy game.js 1678-1682, 1900-1901, 1921,
// 1942-1961, 1972-1974, 1991-1998, 2003-2008, 2038-2059, 2084-2089, 2221-2243, 2267-2271, 2297-2362, 2392, 2400, 2424,
// 2446, 1508, 1565).
import type {RoomEntry} from '../../content/content-api.ts';
import type {RuleCard} from '../../sim/sim-api.ts';
import type {KitGuideText, Shape} from '../kit/kit-api.ts';

// [hp, speed, radius, score value].
export const DRIFT_SPECS = {
  xDrone: [4, 90, 12, 400], xSaucer: [9, 54, 18, 850], xCollector: [180, 36, 38, 15000],
} as const;

export const DRIFT_NAMES = {xDrone: 'Scrap drone', xSaucer: 'Salvage saucer', xCollector: 'The Collector'} as const;

export const DRIFT_COLORS = {accent: '#ffc08b', room: '#91bedc', player: '#e69658', brake: '#b0e5ff',
  salvage: '#ffd5a1', rock: '#afbecd', satellite: '#a9c7e7'} as const;

const CLUE = 'Clear in 180s, deliver 20 salvage, defeat 4 enemies with wreckage, and brake at most 3 times. No hits, ' +
  'lives lost or wipes.';

export const DRIFT_ENTRY: RoomEntry = {
  id: 'drift', name: 'STAR DRIFT', short: 'STAR DRIFT', tier: 4, theme: 'drift', kind: 'themed',
  color: '#91bedc', map: [350, 495], links: [], parent: null, secret: 'observatory',
  challenge: 'Thrust, coast and brake. Break wreckage for salvage; deliver twelve pieces to the centre. Defeat the ' +
    'Collector.',
  spawn: 'Scrap drones, salvage saucers and the Collector',
  gun: 'laser', doors: [], count: 0, vehicles: {}, hazard: null, rule: {maxHits: 0, seconds: 180, clue: CLUE},
};

export const OBSERVATORY_ENTRY: RoomEntry = {
  id: 'observatory', name: 'THE OBSERVATORY', short: 'OBSERVATORY', tier: 0, theme: 'vault', kind: 'secretBonus',
  color: '#91bedc', map: [0, 0], links: [], parent: 'drift', secret: null,
  challenge: "An abandoned observation deck, full of the last crew's valuables.",
  spawn: 'No enemies · 12-second gold sweep',
  gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const DRIFT_GUIDE: KitGuideText = {
  title: 'STAR DRIFT', kind: 'Zero-gravity salvage + weapon recoil',
  intro: 'You are the smallest thing in a graveyard of spacecraft. Coast, brake, and turn drifting wreckage into ' +
    'cover or a weapon.',
  rules: [
    ['THRUST AND COAST', 'Movement adds thrust. You keep drifting after releasing the controls. Firing nudges you ' +
      'backwards. Bounce off wreckage and the arena field.'],
    ['BRING IT HOME', 'Shoot wreckage to break out salvage. Carry up to three pieces and deliver them to the ' +
      'central receiver. Brake to stop and pull nearby salvage toward you.'],
    ['FACE THE COLLECTOR', 'Deliver twelve pieces to wake the Collector. Shoot its three orbiting shields, then ' +
      'break the core through three phases. Beware its final gravity pull.'],
  ],
  action: 'BRAKE', actionText: 'Stop your momentum and pull nearby salvage. It recharges in 3.5 seconds.',
  controls: 'Aim and fire normally. Starting perks are disabled in themed rooms; earned sponsor stats stay active.',
};

export const DRIFT_CARD: RuleCard = {
  title: 'THRUST. COAST. BRAKE.',
  lines: ['Shoot wreckage to release salvage.', 'Carry 3. Deliver 12 to the centre.', 'T: brake and pull salvage closer.'],
  tip: 'T / Y / BRAKE: STOP AND PULL IN SALVAGE.',
};

export const DRIFT_TEXT = {
  controls: 'T / Y / BRAKE: STOP AND PULL IN SALVAGE.',
  action: 'BRAKE',
  prompt: 'T / Y: BRAKE + PULL IN SALVAGE · SHOOT WRECKS APART',
  carrying: 'CARRYING ', carryTail: '/3 · DELIVER TO THE RECEIVER', full: 'CARGO FULL · DELIVER TO THE RECEIVER',
  hintShields: 'BREAK THE THREE ORBITING SHIELDS', hintCore: 'CORE EXPOSED / FIRE AT WILL',
  hintPull: 'CORE EXPOSED / BRAKE AGAINST THE PULL',
  delivered: 'SALVAGE +', receiver: 'SALVAGE RECEIVER', title: 'STAR DRIFT / ORBITAL SALVAGE', wreck: 'WRECK INBOUND',
} as const;

// The field: eight big wrecks on an ellipse drifting around it, the receiver at the centre, the arena's soft edge.
export const DRIFT_LAYOUT = {
  ring: {x: 480, y: 280, rx: 330, ry: 178, count: 8, spin: 22},
  big: {r: 27, hp: 6}, small: {r: 15, hp: 3, offset: 20, kickX: 55, kickY: 25, minX: 45, maxX: 915},
  receiver: {x: 480, y: 280},
  salvageArea: {l: 35, r: 925, t: 45, b: 515},
  satellites: {count: 3, r: 13, hp: 12, rx: 78, ry: 65, spin: 0.65},
  caps: {rocks: 24, salvage: 40, cargo: 3},
  rescue: {x: 450, dx: 27, y: 455}, bossSpot: [480, 124],
} as const;

// Recoil a shot gives its shooter, by gun.
export const DRIFT_RECOIL: Readonly<Record<string, number>> = {rocket: 25, spread: 12};
export const DRIFT_RECOIL_DEFAULT = 5;

// The Collector: a salvage saucer with two cargo claws.
export const COLLECTOR_ART: readonly Shape[] = [
  ['e', 0, 0, 43, 27, '#31465e'], ['e', 0, -3, 28, 23, '#ac9f8b'], ['e', 0, -9, 20, 14, '#8cbcc4'],
  ['r', -47, -15, 14, 40, '#ad794f'], ['r', -43, 11, 6, 22, '#eac48c'],
  ['r', 33, -15, 14, 40, '#ad794f'], ['r', 37, 11, 6, 22, '#eac48c'],
  ['e', 0, 10, 13, 9, '#f6cf84'],
];
export const COLLECTOR_HIT = {'#ac9f8b': '#fff1c1'} as const;

// Drawing colours: space, stars, wrecks, rocks, salvage, satellites, the receiver, the drones and the contestant.
export const DRIFT_PAINT = {
  space: '#070f23', stars: ['#7186a6', '#e4d3ae', '#3d557a'], wreck: ['#12253a', '#193048', '#0b1b2e', '#594a47'],
  border: '#42647b', title: '#ddc4a3',
  rock: ['#738092', '#afa48f', '#4d6279', '#c6c2b0'], salvage: ['#cf9a58', '#ffdf98'],
  satellite: ['#8abbf0', '#416885', '#e1d2a4'], cargo: '#ffcc7d',
  receiver: ['#335b78', '#f3bf7e', '#1c354a', '#7cafb7', '#ffd398', '#25475c', '#ebd5b2', '#101c2b'],
  drone: ['#9aafb8', '#fff0c5', '#d99073', '#83dce1'],
  suit: ['#243c4e', '#edc294', '#23394c', '#e7e5d6', '#57677b', '#90e5f2', '#25384f'],
} as const;
