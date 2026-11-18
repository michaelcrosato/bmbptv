// High Noon: enemy specs and names, colours, the catalogue entry and its secret room, rule card, the kit's lines,
// the train's layout and vector art; the words are in train.lines.data.ts. Plain values only (legacy game.js 1678-1682, 1902-1904, 1921, 1962-1980,
// 2038-2059, 2232-2243, 2272-2276, 2305-2362, 2393, 2401, 2425, 2447, 1509, 1563).
import type {RoomEntry} from '../../content/content-api.ts';
import type {RuleCard} from '../../sim/sim-api.ts';
import type {Shape} from '../kit/kit-api.ts';

// [hp, speed, radius, score value]. The Golden Engine never moves on its own: it rides mail car 2.
export const TRAIN_SPECS = {
  xBandit: [4, 68, 12, 450], xGatling: [10, 30, 17, 950], xEngine: [210, 0, 41, 15000],
} as const;

// Enemy names for Dev Mode's spawn list (the Engine's is the boss bar's).
export const TRAIN_NAMES = {xBandit: {id: 'enemy.xbandit.name'}, xGatling: {id: 'enemy.xgatling.name'},
  xEngine: {id: 'room.train.boss_name'}} as const;

// Exit rings by door side (N, E, S, W), clear of the cars (the default spots sat under mail car 2 and the lead car)
// and in line with their doors, so walking straight on from a ring goes through; the view draws them over the planks.
export const TRAIN_EXITS = [{x: 480, y: 44}, {x: 900, y: 264}, {x: 480, y: 463}, {x: 60, y: 264}] as const;

export const TRAIN_COLORS = {accent: '#ffd178', room: '#deb679', player: '#c99460'} as const;


export const TRAIN_ENTRY: RoomEntry = {
  id: 'train', tier: 4, theme: 'train', kind: 'themed', color: '#deb679', map: [570, 495], links: [], parent: null,
  secret: 'mailcar', gun: 'spread', doors: [], count: 0, vehicles: {}, hazard: null, rule: {maxHits: 0, seconds: 150},
};

export const MAILCAR_ENTRY: RoomEntry = {
  id: 'mailcar', tier: 0, theme: 'vault', kind: 'secretBonus', color: '#deb679', map: [0, 0], links: [],
  parent: 'train', secret: null, gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const TRAIN_CARD: RuleCard = {
  title: {id: 'room.train.card.title'},
  lines: [{id: 'room.train.card.step_1'}, {id: 'room.train.card.step_2'}, {id: 'room.train.card.step_3'}],
  tip: {id: 'room.train.card.tip'},
};

// The kit's words: the get-ready prompt (the card's tip), the action's name and the standing prompt; the main cars'
// livery.
export const TRAIN_TEXT = {
  controls: {id: 'room.train.card.tip'}, action: {id: 'room.train.action'}, prompt: {id: 'room.train.prompt'},
  express: 'room.train.sign.express',   // the main cars' painted livery (a line id)
} as const;

// Three main cars (ids 0-2) on the lower track and three mail cars (3-5) swaying on the upper one; a walkway strip
// joins the main cars; each mail car carries a mail bag between two gold bonds; each car has two crates.
export const TRAIN_LAYOUT = {
  mainY: 344, mailY: 144, main: {w: 228, h: 144}, mail: {w: 174, h: 105}, baseX: 220, gapX: 260,
  walkway: {l: 100, r: 860, t: 319, b: 369}, fallY: 344,
  loot: [{kind: 'bag', offset: 0}, {kind: 'bond', offset: -49}, {kind: 'bond', offset: 49}],
  lootY: 27, crates: [{dx: -68, dy: 13, w: 28, h: 35}, {dx: 60, dy: -20, w: 30, h: 30}],
  engineCar: 4, enemyMargin: 22, vaultInset: 20, grab: 25,
} as const;

// The Golden Engine: a boiler block with a firebox that glows while it is open.
export const ENGINE_ART: readonly Shape[] = [
  ['r', -65, -33, 130, 70, '#3b3741'], ['r', -57, -27, 114, 56, '#b8894d'], ['r', -36, -35, 72, 10, '#efd598'],
  ['r', -23, -44, 46, 15, '#51484a'], ['e', 0, 2, 29, 28, '#403d45'], ['e', 0, 2, 18, 18, '#ad8155'],
  ['e', -57, -19, 7, 8, '#272f3d'], ['e', -57, 2, 7, 8, '#272f3d'], ['e', -57, 23, 7, 8, '#272f3d'],
  ['e', 57, -19, 7, 8, '#272f3d'], ['e', 57, 2, 7, 8, '#272f3d'], ['e', 57, 23, 7, 8, '#272f3d'],
];
export const ENGINE_OPEN = {'#403d45': '#efbe70', '#ad8155': '#fff2af'} as const;
export const ENGINE_HIT = {'#b8894d': '#fff0b7'} as const;

export const TRAIN_HUMAN = {suit: '#506579', skin: '#ddab7c', brim: '#52363f', crown: '#815744'} as const;

// Car paint: [face, inner panel, rim, roof slats, label] for mail cars and main cars.
export const CAR_PAINT = {
  mail: ['#63808a', '#45616e', '#344553', '#6f9093', '#d1d9ba'], main: ['#b56b45', '#94583f', '#5a313a', '#c48154',
    '#edbd81'],
} as const;
