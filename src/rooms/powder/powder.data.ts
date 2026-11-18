// Powder Keg: enemy specs and names, colours, the catalogue entry and its secret room, rule card, the kit's lines and
// vector art; the words are in powder.lines.data.ts. Plain values only (legacy game.js 1678-1682, 1921, 2241-2256, 2281-2290, 2320-2362, 2389, 2397,
// 2421, 2443, 1505, 1566, 8260).
import type {RoomEntry} from '../../content/content-api.ts';
import type {RuleCard} from '../../sim/sim-api.ts';
import type {Shape} from '../kit/kit-api.ts';

// [hp, speed, radius, score value].
export const POWDER_SPECS = {
  xFuse: [4, 66, 12, 350], xMole: [7, 48, 14, 500], xForeman: [180, 32, 38, 15000],
} as const;

// Enemy names for Dev Mode's spawn list (the Foreman's is the boss bar's).
export const POWDER_NAMES = {xFuse: {id: 'enemy.xfuse.name'}, xMole: {id: 'enemy.xmole.name'},
  xForeman: {id: 'room.powder.boss_name'}} as const;

export const POWDER_COLORS = {
  accent: '#ffba68', room: '#ecad75', player: '#82d1bf', blastOwn: '#ffd48c', blastEnemy: '#f58c89',
} as const;


export const POWDER_ENTRY: RoomEntry = {
  id: 'powder', tier: 2, theme: 'powder', kind: 'themed', color: '#ecad75', map: [570, 135], links: [], parent: null,
  secret: 'fusebox', gun: 'rapid', doors: [], count: 0, vehicles: {}, hazard: null, rule: {maxHits: 0, seconds: 180},
};

export const FUSEBOX_ENTRY: RoomEntry = {
  id: 'fusebox', tier: 0, theme: 'vault', kind: 'secretBonus', color: '#ecad75', map: [0, 0], links: [],
  parent: 'powder', secret: null, gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const POWDER_CARD: RuleCard = {
  title: {id: 'room.powder.card.title'},
  lines: [{id: 'room.powder.card.step_1'}, {id: 'room.powder.card.step_2'}, {id: 'room.powder.card.step_3'}],
  tip: {id: 'room.powder.card.tip'},
};

// The kit's words: the get-ready prompt (the card's tip), the action's name and the standing prompt.
export const POWDER_TEXT = {
  controls: {id: 'room.powder.card.tip'}, action: {id: 'room.powder.action'}, prompt: {id: 'room.powder.prompt'},
} as const;

// Exit rings by door side (N, E, S, W), moved onto open lanes where the default spots put a label under the pillars
// by the north door and the bricks by the west (secret) door.
export const POWDER_EXITS = [{x: 480, y: 72}, {x: 859, y: 280}, {x: 480, y: 463}, {x: 60, y: 280}] as const;

// The floor: frame, 17 x 9 checker cells with rivets, hazard stripes and signage.
export const POWDER_FLOOR = {
  back: '#242438', frame: '#714149', pit: '#2d3444', cellA: '#434557', cellB: '#3b3d4d', rivet: '#535363',
  stripeA: '#f5b65e', stripeB: '#382634', title: '#ffd996', sub: '#dfb09d',
  titleText: 'POWDER KEG', subText: 'BMBP DEMOLITION COMPANY  /  MIND THE FUSE', // lines-ok painted signs
} as const;

// Grid blocks by cell value: [face, top edge]. 1 pillar, 2 brick, 3 powder magazine.
export const POWDER_BLOCKS = {
  1: ['#858d9f', '#bec1c5'], 2: ['#b75d54', '#e18c68'], 3: ['#b36b34', '#e18c68'],
} as const;

// The Foreman, a boxy demolition robot with a TNT chest (hit flash swaps the body colour).
export const FOREMAN_ART: readonly Shape[] = [
  ['r', -33, -23, 66, 52, '#687380'], ['r', -39, -28, 78, 13, '#eab769'], ['r', -25, -47, 50, 23, '#ec9c4e'],
  ['r', -14, -17, 28, 15, '#2a384e'], ['r', -10, -13, 7, 6, '#ffcd78'], ['r', 4, -13, 7, 6, '#ffcd78'],
  ['r', -43, -5, 18, 37, '#b76749'], ['r', -32, 28, 24, 13, '#29394a'], ['r', 25, -5, 18, 37, '#b76749'],
  ['r', 8, 28, 24, 13, '#29394a'], ['r', -13, 7, 26, 18, '#f3c67a'], ['t', 'TNT', 0, 20, 10, '#221c33'],
];
export const FOREMAN_HIT = {'#687380': '#fff1b1'} as const;

// Small humans: suit, skin, hat brim and crown; moles carry a pack.
export const POWDER_HUMAN = {suit: '#65778b', skin: '#ddab7c', brim: '#f3b857', crown: '#d88c45'} as const;
