// Haunted Hotel: enemy specs and names, colours, the catalogue entry and its secret room, rule card, the kit's lines
// and floor art; the words are in haunted.lines.data.ts. Plain values only (legacy game.js 1678-1682, 1921, 2090-2095, 2206-2215, 2241-2264,
// 2291-2296, 2320-2362, 2390, 2398, 2422, 2444, 1506, 1562).
import type {RoomEntry} from '../../content/content-api.ts';
import type {RuleCard} from '../../sim/sim-api.ts';
import type {Box} from '../kit/kit-api.ts';

// [hp, speed, radius, score value]. All three are spirits: they weaken instead of dying.
export const HAUNTED_SPECS = {
  xWisp: [6, 75, 13, 550], xBellhop: [10, 48, 16, 850], xPorter: [150, 35, 35, 15000],
} as const;

// Enemy names for Dev Mode's spawn list (the Porter's is the boss bar's).
export const HAUNTED_NAMES = {xWisp: {id: 'enemy.xwisp.name'}, xBellhop: {id: 'enemy.xbellhop.name'},
  xPorter: {id: 'room.haunted.boss_name'}} as const;

export const HAUNTED_COLORS = {
  accent: '#9ff7da', room: '#b1d9bd', player: '#d7c695',
  wisp: '#c8f9e6', bellhop: '#abf0d2', porter: '#ccaaec', hit: '#fff8d5',
} as const;


export const HAUNTED_ENTRY: RoomEntry = {
  id: 'haunted', tier: 3, theme: 'haunted', kind: 'themed', color: '#b1d9bd', map: [570, 315], links: [], parent: null,
  secret: 'lostfound', gun: 'spread', doors: [], count: 0, vehicles: {}, hazard: null, rule: {maxHits: 0, seconds: 210},
};

// Its short name labels the secret exit, drawn in the pixel font (which has no '&': it showed as a gap).
export const LOSTFOUND_ENTRY: RoomEntry = {
  id: 'lostfound', tier: 0, theme: 'vault', kind: 'secretBonus', color: '#b1d9bd', map: [0, 0], links: [],
  parent: 'haunted', secret: null, gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const HAUNTED_CARD: RuleCard = {
  title: {id: 'room.haunted.card.title'},
  lines: [{id: 'room.haunted.card.step_1'}, {id: 'room.haunted.card.step_2'}, {id: 'room.haunted.card.step_3'}],
  tip: {id: 'room.haunted.card.tip'},
};

// The kit's words: the get-ready prompt (the card's tip), the action's name and the standing prompt.
export const HAUNTED_TEXT = {
  controls: {id: 'room.haunted.card.tip'}, action: {id: 'room.haunted.action'}, prompt: {id: 'room.haunted.prompt'},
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
  name: 'room.haunted.sign.name', sub: 'room.haunted.sign.sub', ruleText: 'room.haunted.sign.rule',   // painted signs
} as const;
