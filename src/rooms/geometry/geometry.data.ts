// Wars of Geometry: the room's plain data. Enemy specs and colours, vector shapes, the ship, text, the catalogue row,
// guide, rule card, practice loadout, the arrival mix, drops and tuning declarations.
// Legacy source: game.js 480-930 (room), 1424 (arrivals), 1514 (rule card), 2436 (catalogue), 8253-8256 (guide).
import type {RoomEntry} from '../../content/content-api.ts';
import type {PracticeLoadout, RoomGuide} from '../../sim/sim-api.ts';

// [hp, speed, radius, score value].
export const GEO_SPECS = {
  geoDiamond: [1, 85, 10, 120], geoWander: [1, 48, 10, 100], geoWeaver: [1, 91, 11, 180],
  geoSpinner: [2, 63, 13, 240], geoShard: [1, 132, 6, 65], geoSnake: [2, 108, 10, 400],
  geoRepulsor: [3, 58, 13, 400], geoBlackhole: [10, 0, 16, 1000],
} as const;
export type GeoType = keyof typeof GEO_SPECS;

export const GEO_NAMES: Readonly<Record<GeoType, string>> = {
  geoDiamond: 'Cyan diamond', geoWander: 'Purple wanderer', geoWeaver: 'Green weaver', geoSpinner: 'Pink splitter',
  geoShard: 'Pink shard', geoSnake: 'Yellow snake', geoRepulsor: 'Red repulsor', geoBlackhole: 'Black hole',
};

export const GEO_COLORS: Readonly<Record<GeoType, string>> = {
  geoDiamond: '#39bfff', geoWander: '#bb72ff', geoWeaver: '#68ff4d', geoSpinner: '#ff57d5', geoShard: '#ff83e5',
  geoSnake: '#ffcf4a', geoRepulsor: '#ff4c70', geoBlackhole: '#ff653b',
};

// Unit outlines, scaled by the enemy radius and turned by its angle (black hole: the octagon).
export const GEO_SHAPES: Readonly<Record<GeoType, readonly (readonly [number, number])[]>> = {
  geoDiamond: [[0, -1.2], [0.83, 0], [0, 1.2], [-0.83, 0]],
  geoWeaver: [[-1, -1], [1, -1], [1, 1], [-1, 1]],
  geoSpinner: [[-1, -1], [1, -1], [1, 1], [-1, 1]],
  geoShard: [[0, -1.15], [0.95, 0.75], [-0.95, 0.75]],
  geoSnake: [[1.1, 0], [-0.8, -0.7], [-0.35, 0], [-0.8, 0.7]],
  geoRepulsor: [[1, 0], [-0.75, -0.95], [-0.2, 0], [-0.75, 0.95]],
  geoWander: [[0, -1.2], [0.3, -0.3], [1.2, 0], [0.3, 0.3], [0, 1.2], [-0.3, 0.3], [-1.2, 0], [-0.3, -0.3]],
  geoBlackhole: [[1, 0], [0.7071067811865476, 0.7071067811865476], [0, 1], [-0.7071067811865476, 0.7071067811865476],
    [-1, 0], [-0.7071067811865476, -0.7071067811865476], [0, -1], [0.7071067811865476, -0.7071067811865476]],
};
export const GEO_LINK_SHAPE = [[1, 0], [0, -1], [-1, 0], [0, 1]] as const;
export const GEO_PICKUP_SHAPE = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

// The player's vector ship, nose along +x, in world units (legacy 787-852, verbatim).
export const GEO_SHIP = {
  body: [[13, 0], [9, -5], [3, -8], [-3, -8], [-9, -5], [-12, 0], [-9, 5], [-3, 8], [3, 8], [9, 5]],
  fins: [[[-7.5, -4.5], [-11.5, -9.5], [-4.5, -7]], [[-7.5, 4.5], [-11.5, 9.5], [-4.5, 7]],
    [[0, -7.5], [4.2, -12], [6.4, -6.6]], [[0, 7.5], [4.2, 12], [6.4, 6.6]]],
  barrel: [[5.5, -2.2], [14.5, -2.2], [16.8, -0.7], [16.8, 0.7], [14.5, 2.2], [5.5, 2.2]],
  muzzle: [[13.5, -1.5], [19.5, -1.5], [20.8, 0], [19.5, 1.5], [13.5, 1.5]],
  engine: [[-10.5, 0], [-18.5, -4.5], [-16.2, 0], [-18.5, 4.5]],
  core: '#081d31', cockpit: '#103451', barrelFill: '#0d2740', muzzleFill: '#9eefff', beam: '#b7f9ff',
  engineFill: '#0a2033', exhaust: '#7fe8ff', trail: '#64deff', shield: '#b2fff0',
} as const;
export const GEO_PLAYER_COLORS = ['#6ef1d2', '#ffd766', '#ff678d', '#d2a2ef'] as const;

// The arena look.
export const GEO_ART = {
  surround: '#02040d', backdropIn: '#071322', backdropOut: '#02040c', gridLine: '#205272', gridMajor: '#4994b6',
  border: '#499dcd', doorIdle: '#3873a2', doorWarn: '#ff54ce', doorOpen: '#72ffc8', holeActive: '#ffb263',
  holePulse: '#ff436f', holeCore: '#01020a', holeRim: '#ffd1a0', holeHealth: '#ffe1a1', shieldSpark: '#ff7892',
  thrust: ['#7cf5ff', '#428aff'], burstWhite: '#e8fbff', burstCyan: '#52e7ff', gem: '#8dff65', gemSpark: '#a5ff75',
  nuke: '#ff76df', shieldItem: '#69ffef', prize: '#ffe08a', star: '#ffd766', shot: '#9bfeff', blaster: '#9cfcff',
  tip: '#ecffff', enemyShot: '#ff698e', flame: '#ffb84f', crosshair: '#a6eeff', white: '#f0ffff',
} as const;

// Pickup labels on the neon floor: weapons get a "+", items their own glyph.
export const GEO_PICKUP_LABELS: Readonly<Record<string, readonly [string, string]>> = {
  blaster: ['BLASTER', '+'], spread: ['SPREAD', '+'], rapid: ['RAPID', '+'], rocket: ['ROCKET', '+'],
  laser: ['LASER', '+'], minigun: ['MINIGUN', '+'], flame: ['FLAME', '+'], nuke: ['WIPE', 'B'],
  shield: ['SHIELD', 'S'], heart: ['LIFE', '+'], invulnerability: ['INVULN', '*'],
};
export const GEO_WEAPON_COLORS: Readonly<Record<string, string>> = {
  blaster: '#6ef1d2', minigun: '#f5eca0', flame: '#ff9956', spread: '#ffd766', rocket: '#ff9d62', laser: '#90e7fa',
  rapid: '#ff678d',
};

// Arrivals: a weighted pick by time since the room opened (from = seconds), then fixed specials by arrival index.
// Wanderers stay in the mix all game (legacy lost them after 9 seconds).
export const GEO_MIX = [
  {from: 0, weights: [['geoDiamond', 78], ['geoWander', 22]]},
  {from: 9, weights: [['geoDiamond', 44], ['geoWeaver', 44], ['geoWander', 12]]},
  {from: 18, weights: [['geoDiamond', 44], ['geoWeaver', 24], ['geoSpinner', 20], ['geoWander', 12]]},
] as const;
export const GEO_SPECIALS = [
  {type: 'geoBlackhole', after: 24, every: 37, at: 19, alive: 2},
  {type: 'geoSnake', after: 29, every: 13, at: 7, alive: 99},
  {type: 'geoRepulsor', after: 43, every: 17, at: 5, alive: 99},
] as const;

// Drops from a kill (one roll), then always a gem while the floor holds fewer than GEM_CAP pickups.
export const GEO_DROPS = {gun: 0.034, shield: 0.051, wipe: 0.067, gemCap: 140, gemTtl: 10, gemValue: 65} as const;
export const GEO_GUNS = ['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'] as const;

export const GEO_TEXT = {
  lastCaption: 'No more arrivals. Clear the remaining enemies, then use a door.',
  lastFloat: 'LAST ENEMIES', nothing: 'Nothing to complete in this phase.',
  survive: 'SURVIVE THE ARRIVALS', clear: 'CLEAR THE GRID', exit: 'TAKE ONE GIFT · USE A DOOR',
  promptHole: 'SHOOT THE BLACK HOLE TO START ITS PULL', promptShield: 'FLANK RED SHIELDS',
  promptSnake: 'HIT SNAKE HEADS', promptDefault: 'HIT SNAKE HEADS · FLANK RED SHIELDS',
};

export const GEO_ENTRY: RoomEntry = {
  id: 'geometry', name: 'WARS OF GEOMETRY', short: 'WARS OF GEO', tier: 3, theme: 'geometry', kind: 'themed',
  color: '#72dcff', map: [565, 334], links: [[0, 'last'], [1, 'tilt']], parent: null, secret: null,
  challenge: 'A neon vector arena. Dodge green squares. Pink squares split into three. Hit snake heads. ' +
    'Flank red shields. Shoot a black hole to start its pull; destroy it for a chain blast.',
  spawn: 'Diamonds, wanderers, weavers, splitters, snakes, repulsors, black holes',
  gun: 'spread', doors: [0, 1, 2, 3], count: 100, vehicles: {}, hazard: null, rule: null,
};

// "{s}" becomes the arrival time (the tuning default), so the text never disagrees with the room.
export const GEO_RULE_CARD_TEXT = {
  title: 'READ THE SHAPES',
  lines: ['Shoot snake heads. Flank red shields.', 'Black holes pull enemies into chains.',
    'Survive {s} seconds, then clear the grid.'],
  tip: 'Green squares dodge your shots. Pink squares split in three.',
} as const;

export const GEO_GUIDE_TEXT: RoomGuide = {
  title: 'WARS OF GEOMETRY', subtitle: 'Neon arena + chain blasts',
  intro: 'Survive the neon arena, then clear the last enemies and collect one gift.',
  sections: [
    {heading: 'KEEP MOVING', lines: ['Enemies arrive for {s} seconds. Clear the remaining enemies after the arrival ' +
      'timer ends.']},
    {heading: 'HIT THE HEAD', lines: ['Shoot snake heads, not their tails: tails stop shots. Change direction to ' +
      'keep a clear route through the room.']},
    {heading: 'FLANK THE SHIELDS', lines: ['Red repulsors block small shots from the front. Hit them from the side, ' +
      'while they charge, or with rockets.']},
    {heading: 'USE BLACK HOLES', lines: ['A black hole sleeps until you shoot it, then pulls enemies in. Destroy it ' +
      'to trigger a chain blast. Sleeping holes still count: clear them too.']},
  ],
  controls: [
    ['MOVE AND FIRE', 'Your normal move and fire controls stay the same.'],
    ['PERKS', 'Starting perks are disabled in themed rooms; earned sponsor stats stay active.'],
    ['CAMERA', 'Z changes the camera view. Neon glow can be changed in Settings.'],
  ],
  practiceLabel: 'START PRACTICE',
};

export const GEO_PRACTICE: readonly PracticeLoadout[] = [
  {id: 'standard', label: 'NEON GRID', detail: 'The full arena: arrivals, black holes and the last enemies',
    health: 5, weapon: 'blaster'},
];

export const GEO_DEV_LABELS = {
  burst: 'NEON BURST', bigBurst: 'LARGE BURST', clearEffects: 'CLEAR EFFECTS', hole: 'SPAWN BLACK HOLE',
  endArrivals: 'END ARRIVALS', finishRoom: 'COMPLETE ROOM',
};

const ENEMIES = 'enemies', GEO_GROUP = 'Geometry behavior', EFFECTS = 'effects', FX_GROUP = 'Effects';
const ROOMS = 'rooms', ROOM_GROUP = 'WARS OF GEOMETRY';
// Tuning declarations, prefix "geo." (legacy key names).
export const GEO_TUNING_SPECS = {
  children: {type: 'num', def: 3, min: 0, max: 12, step: 1, unit: 'shards', label: 'Shards per splitter',
    tab: ENEMIES, group: GEO_GROUP, when: 'Next death'},
  tail: {type: 'num', def: 12, min: 3, max: 30, step: 1, unit: 'links', label: 'Snake tail length', tab: ENEMIES,
    group: GEO_GROUP, when: 'New spawn'},
  shield: {type: 'check', def: true, label: 'Repulsor front shield', tab: ENEMIES, group: GEO_GROUP},
  dash: {type: 'num', def: 238, min: 20, max: 600, step: 5, unit: 'units/s', label: 'Repulsor charge speed',
    tab: ENEMIES, group: GEO_GROUP},
  dashGap: {type: 'num', def: 2.8, min: 0.3, max: 15, step: 0.1, unit: 's', label: 'Time between repulsor charges',
    tab: ENEMIES, group: GEO_GROUP, when: 'Next charge'},
  pull: {type: 'num', def: 1, min: 0, max: 4, step: 0.1, unit: '×', label: 'Black hole pull strength', tab: ENEMIES,
    group: GEO_GROUP},
  range: {type: 'num', def: 200, min: 20, max: 600, step: 5, unit: 'units', label: 'Black hole base pull range',
    tab: ENEMIES, group: GEO_GROUP},
  blast: {type: 'num', def: 158, min: 10, max: 600, step: 5, unit: 'units', label: 'Black hole base blast radius',
    tab: ENEMIES, group: GEO_GROUP, when: 'Next death'},
  eat: {type: 'num', def: 14, min: 1, max: 15, step: 1, unit: 'enemies', label: 'Enemies before a black hole collapses',
    tab: ENEMIES, group: GEO_GROUP},
} as const;

// Presentation values the view reads through the room state, prefix "fx." (legacy key names, Geometry only).
export const GEO_FX_SPECS = {
  cap: {type: 'num', def: 1900, min: 100, max: 5000, step: 100, unit: 'particles', label: 'Neon particle limit',
    tab: EFFECTS, group: FX_GROUP},
  life: {type: 'num', def: 1, min: 0.1, max: 3, step: 0.1, unit: '×', label: 'Neon particle life multiplier',
    tab: EFFECTS, group: FX_GROUP, when: 'New effect'},
  grid: {type: 'num', def: 1, min: 0, max: 3, step: 0.1, unit: '×', label: 'Grid movement strength', tab: EFFECTS,
    group: FX_GROUP},
  glow: {type: 'num', def: 1, min: 0, max: 2, step: 0.1, unit: '×', label: 'Neon glow strength', tab: EFFECTS,
    group: FX_GROUP},
  particles: {type: 'num', def: 1, min: 0, max: 3, step: 0.1, unit: '×', label: 'Explosion spark count multiplier',
    tab: EFFECTS, group: FX_GROUP, when: 'New effect', help: 'Shape fragments and ship trails remain.'},
} as const;

// The room's arrivals, prefix "room.geometry." (legacy key names).
export const GEO_ROOM_SPECS = {
  seconds: {type: 'num', def: 75, min: 1, max: 600, step: 1, unit: 's', label: 'Arrival duration', tab: ROOMS,
    group: ROOM_GROUP, when: 'Restart room'},
  low: {type: 'num', def: 14, min: 1, max: 150, step: 1, unit: 'enemies', label: 'Early target count', tab: ROOMS,
    group: ROOM_GROUP, when: 'Next group'},
  high: {type: 'num', def: 36, min: 1, max: 150, step: 1, unit: 'enemies', label: 'Late target count', tab: ROOMS,
    group: ROOM_GROUP, when: 'Next group'},
  cap: {type: 'num', def: 88, min: 1, max: 200, step: 1, unit: 'enemies', label: 'Maximum active enemies', tab: ROOMS,
    group: ROOM_GROUP, when: 'Next spawn'},
  burst: {type: 'num', def: 4, min: 1, max: 30, step: 1, unit: 'enemies', label: 'Base group size', tab: ROOMS,
    group: ROOM_GROUP, when: 'Next group'},
  interval: {type: 'num', def: 0.91, min: 0.1, max: 15, step: 0.05, unit: 's', label: 'Base group interval',
    tab: ROOMS, group: ROOM_GROUP, when: 'Next group', help: 'Adaptive pacing and group warning time also affect ' +
    'arrivals.'},
  supply: {type: 'num', def: 11.5, min: 0.5, max: 120, step: 0.5, unit: 's', label: 'Time between weapon supplies',
    tab: ROOMS, group: ROOM_GROUP, when: 'Next supply'},
} as const;
