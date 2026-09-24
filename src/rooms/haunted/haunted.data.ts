// Haunted Hotel: enemy specs and names, colours, the catalogue entry and its secret room, guide, rule card, player
// text and floor art. Plain values only (legacy game.js 1678-1682, 1921, 2090-2095, 2206-2215, 2241-2264,
// 2291-2296, 2320-2362, 2390, 2398, 2422, 2444, 1506, 1562).
import type {RoomEntry} from '../../content/content-api.ts';
import type {RuleCard} from '../../sim/sim-api.ts';
import type {Box, KitGuideText} from '../kit/kit-api.ts';

// [hp, speed, radius, score value]. All three are spirits: they weaken instead of dying.
export const HAUNTED_SPECS = {
  xWisp: [6, 75, 13, 550], xBellhop: [10, 48, 16, 850], xPorter: [150, 35, 35, 15000],
} as const;

export const HAUNTED_NAMES = {xWisp: 'Lobby wisp', xBellhop: 'Possessed bellhop', xPorter: 'The Night Porter'} as const;

export const HAUNTED_COLORS = {
  accent: '#9ff7da', room: '#b1d9bd', player: '#d7c695',
  wisp: '#c8f9e6', bellhop: '#abf0d2', porter: '#ccaaec', hit: '#fff8d5',
} as const;

const CLUE = 'Clear in 210s, use all 3 traps, and swing one tethered spirit through 4 enemies. No hits, lives lost ' +
  'or wipes.';

export const HAUNTED_ENTRY: RoomEntry = {
  id: 'haunted', name: 'HAUNTED HOTEL', short: 'HAUNTED HOTEL', tier: 3, theme: 'haunted', kind: 'themed',
  color: '#b1d9bd', map: [570, 315], links: [], parent: null, secret: 'lostfound',
  challenge: 'Weaken spirits, tether them, and drag them onto a glowing trap. Capture nine, then capture the Night ' +
    'Porter.',
  spawn: 'Lobby wisps, possessed bellhops and the Night Porter',
  gun: 'spread', doors: [], count: 0, vehicles: {}, hazard: null, rule: {maxHits: 0, seconds: 210, clue: CLUE},
};

// Its short name labels the secret exit, drawn in the pixel font (which has no '&': it showed as a gap).
export const LOSTFOUND_ENTRY: RoomEntry = {
  id: 'lostfound', name: 'LOST AND FOUND', short: 'LOST + FOUND', tier: 0, theme: 'vault', kind: 'secretBonus',
  color: '#b1d9bd', map: [0, 0], links: [], parent: 'haunted', secret: null,
  challenge: 'Unclaimed luggage from guests who never checked out. Take your share.',
  spawn: 'No enemies · 12-second gold sweep',
  gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const HAUNTED_GUIDE: KitGuideText = {
  title: 'HAUNTED HOTEL', kind: 'Spirit capture + living weapons',
  intro: 'Check into the Aster Hotel. Weaken its residents, drag them into traps, and send the Night Porter to his ' +
    'final checkout.',
  rules: [
    ['WEAKEN A SPIRIT', 'Your guns make ghosts vulnerable. When TETHER appears, use the room action to grab a nearby ' +
      'spirit.'],
    ['SWING AND CAPTURE', 'Aim to swing the spirit through other enemies. Lead it onto a glowing floor trap and hold ' +
      'it there. Use the action again to release it.'],
    ['FINAL CHECKOUT', 'Capture nine spirits to wake the Night Porter. Break all three phases, weaken him, then drag ' +
      'him into a trap.'],
  ],
  action: 'TETHER', actionText: 'Grab a weakened spirit within 200 units; press again to release it.',
  controls: 'Move and aim to guide the spirit. Traps recharge after a capture. Starting perks are disabled in themed ' +
    'rooms; earned sponsor stats stay active.',
};

export const HAUNTED_CARD: RuleCard = {
  title: 'TETHER A SPIRIT',
  lines: ['Shoot until a spirit glows.', 'T: tether. Aim to swing it.', 'Drag it onto a trap. Capture 9.'],
  tip: 'T / Y / TETHER: GRAB A WEAK SPIRIT. DRAG IT TO A TRAP.',
};

export const HAUNTED_TEXT = {
  controls: 'T / Y / TETHER: GRAB A WEAK SPIRIT. DRAG IT TO A TRAP.',
  action: 'TETHER', release: 'RELEASE',
  prompt: 'SHOOT TO WEAKEN → TETHER → DRAG TO A TRAP',
  promptHeld: 'T / Y: RELEASE · GUIDE THE SPIRIT ONTO A TRAP',
  promptWeak: 'T / Y: TETHER THE GLOWING SPIRIT',
  hintWeak: 'TETHER THE PORTER / DRAG HIM TO A TRAP',
  hint: 'WEAKEN THE PORTER / WATCH THE PORTRAITS',
  trap: 'TRAP ', recharging: 'RECHARGING', tether: 'TETHER',
} as const;

// The three floor traps and the lobby furniture (walls: spirits float over them, people and shots don't pass).
export const HAUNTED_TRAPS: readonly {x: number; y: number}[] = [{x: 180, y: 180}, {x: 780, y: 180}, {x: 480, y: 420}];
export const HAUNTED_FURNITURE: readonly Box[] = [
  {x: 320, y: 210, w: 68, h: 38}, {x: 640, y: 210, w: 68, h: 38}, {x: 280, y: 362, w: 60, h: 36},
  {x: 680, y: 362, w: 60, h: 36},
];

// The lobby: carpet diamonds, gilt frames, four portraits, the hotel sign, wall lamps and the house rule.
export const HAUNTED_FLOOR = {
  back: '#101626', wall: '#394449', carpet: '#4e303e', diamond: '#6e4554', stud: '#ab8562', gilt: '#bb9a64',
  giltDark: '#806250', canvas: '#1a2632', portrait: '#9eb9a6', sign: '#162735', signEdge: '#d6b681',
  signText: '#ffe1a8', signSub: '#90c9ba', lamp: '#c29865', shade: '#eace9a', rule: '#adbbad',
  portraits: [145, 345, 615, 815], lampX: [35, 925], lampY: [120, 240, 360, 475],
  name: 'THE ASTER', sub: 'HOTEL & SPIRITS', ruleText: 'PLEASE DO NOT DISTURB THE DEAD',
} as const;
