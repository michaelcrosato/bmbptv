// The studio arena's look as data: floor palettes per theme, the show's floor signs, the rail around the arena,
// door positions and the exit rings. Legacy makeFloor (322-336), paintRoomFloor (2733-2750), drawExtendedFloor
// (7470-7490), doors (339) and exit rings (2754-2761).
// The emblem's words and the rail's signs are line ids (render.lines.data.ts), painted in the player's language; a
// `word` that is no line id (BMBP, $$, 08) is painted as it is.

export interface FloorLook {
  edge: string; base: string; light: string; dark: string; tileTop: string; lanes: string; ring: string;
  word: string;                  // a line id, or lettering painted as it is (BMBP, $$, 08)
  sub: string; wordSize: number; stripeH: string; stripeV: string;
  signs: readonly [string, string, string, string];
}

// vault, boss and zombie change the look; every other plain theme uses the pit look.
export const FLOOR_LOOKS: Readonly<Record<string, FloorLook>> = {
  pit: {edge: '#37585d', base: '#2c3e43', light: '#304248', dark: '#283b40', tileTop: '#3a4b4f', lanes: '#85b6ae24',
    ring: '#b5d6c4', word: 'BMBP', sub: 'arena.emblem.television', wordSize: 5, stripeH: '#64b8a9', stripeV: '#64b8a9',
    signs: ['arena.sign.studio', 'arena.sign.slogan', 'arena.sign.your_life',
      'arena.sign.no_refunds']},
  vault: {edge: '#6f6542', base: '#343a32', light: '#394032', dark: '#30382e', tileTop: '#454a39', lanes: '#7b704533',
    ring: '#f5cf6b', word: '$$', sub: 'arena.emblem.take_it_all', wordSize: 8, stripeH: '#ac914b', stripeV: '#ac914b',
    signs: ['arena.sign.cash', 'arena.sign.slogan', 'arena.sign.your_life', 'arena.sign.no_refunds']},
  boss: {edge: '#584254', base: '#28303d', light: '#2b3340', dark: '#252c38', tileTop: '#343a46', lanes: '#82677633',
    ring: '#f9a2b9', word: '08', sub: 'room.house.name', wordSize: 8, stripeH: '#b95d78', stripeV: '#ba627c',
    signs: ['arena.sign.studio', 'arena.sign.house', 'arena.sign.your_life',
      'arena.sign.no_refunds']},
  zombie: {edge: '#69714a', base: '#303f35', light: '#33443a', dark: '#2a3930', tileTop: '#3a4b42', lanes: '#85b6ae24',
    ring: '#b5d6c4', word: 'arena.emblem.dead', sub: 'arena.emblem.air', wordSize: 5, stripeH: '#64b8a9', stripeV: '#64b8a9',
    signs: ['arena.sign.studio', 'arena.sign.slogan', 'arena.sign.your_life',
      'arena.sign.no_refunds']},
};

// Where the four floor signs sit on the rail (x, y, width) and their ink.
export const SIGN_SPOTS: readonly (readonly [number, number, number, string])[] = [
  [101, 28, 216, '#6ef1d2'], [643, 28, 216, '#ffd766'], [103, 501, 212, '#ffd766'], [645, 501, 212, '#ff678d'],
];

// The room's short name on a dark plate (x, y, width, height), painted on the floor of a route room just inside the
// south wall, left of the door. It once stood by the north wall, where the HUD's objective and secret lines (top
// left, over the arena's top wall) cut through it; the objective names the room too, so nothing is lost on screens
// where the camera puts them over it anyway.
export const NAME_PLATE = {x: 88, y: 455, w: 220, h: 19} as const;

// The rail: everything outside the inner floor (72..888 x 82..477), with a grid and a rim.
export interface RailStyle { fill: string; line: string; gridAlpha: number; cell: number }
export const RAIL_STUDIO: RailStyle = {fill: '#2c3e43', line: '#557b7b', gridAlpha: 0.18, cell: 40};
export const RAIL_VAULT: RailStyle = {fill: '#343a32', line: '#aa9958', gridAlpha: 0.18, cell: 40};
export const RAIL_INNER = {x: 72, y: 82, w: 816, h: 395} as const;
// The themed rooms' rails (legacy drawExtendedFloor palettes), for their views' `rail` field.
export const THEMED_RAILS: Readonly<Record<string, RailStyle>> = {
  tilt: {fill: '#153b39', line: '#73baad', gridAlpha: 0.18, cell: 40},
  robotron: {fill: '#000208', line: '#ff524c', gridAlpha: 0, cell: 40},
  ringfall: {fill: '#273c35', line: '#728e7b', gridAlpha: 0.18, cell: 40},
  gauntlet: {fill: '#272b29', line: '#8c8970', gridAlpha: 0.18, cell: 32},
  geometry: {fill: '#020815', line: '#17657c', gridAlpha: 0.5, cell: 40},
};
export const RAIL_OPEN = '#7cf4c5';

// Door centres and the rotation that turns each door's local +y into the arena (N, E, S, W).
export const DOOR_FRAMES: readonly (readonly [number, number, number])[] = [
  [480, 16, 0], [954, 280, 1.5707963267948966], [480, 544, 3.141592653589793], [6, 280, -1.5707963267948966],
];

export const DOOR_COLORS = {exit: '#6ef1d2', secret: '#d2a2ef', arriving: '#ff678d', idle: '#d3b355'} as const;

// The exit rings just inside each door (standard rooms).
export const EXIT_RING_SPOTS: readonly (readonly [number, number])[] = [[480, 92], [859, 280], [480, 463], [99, 280]];
