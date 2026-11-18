// The room editor's option lists and fixed numbers. Plain values only: each option names its line (the words are in
// editor.lines.data.ts; enemies are the shared enemy.<id>.name lines). Enemy radii match the ordinary enemies' specs
// in sim/enemies (ENEMY_SPECS, third column); colours and abbreviations are the editor's map markers.

// Ordinary enemies a data room may spawn, in menu order.
export const EDITOR_ENEMIES = {
  grunt: {abbr: 'G', color: '#ffab97', r: 11},
  runner: {abbr: 'R', color: '#f3d57b', r: 9},
  gunner: {abbr: 'GN', color: '#c3a0ff', r: 12},
  mine: {abbr: 'M', color: '#ff84b5', r: 10},
  zombie: {abbr: 'Z', color: '#87cfac', r: 11},
  zrunner: {abbr: 'ZH', color: '#65e5c4', r: 10},
  zbrute: {abbr: 'ZB', color: '#b8ce71', r: 14},
  jeep: {abbr: 'J', color: '#8bbfea', r: 18},
  tank: {abbr: 'T', color: '#93aacc', r: 18},
  helicopter: {abbr: 'H', color: '#e2ce97', r: 18},
} as const;

// Arena looks (the floor theme ids data rooms use).
export const EDITOR_ARENAS = {
  pit: 'editor.arena.pit', motor: 'editor.arena.motor', zombie: 'editor.arena.zombie', rotor: 'editor.arena.rotor',
  cross: 'editor.arena.cross', furnace: 'editor.arena.furnace', last: 'editor.arena.last', fan: 'editor.arena.fan',
  cold: 'editor.arena.cold',
} as const;

// Weapon pickups, in the game's weapon order. "none" skips only the entry pickup: supplies still drop.
export const EDITOR_WEAPONS = ['none', 'minigun', 'flame', 'blaster', 'spread', 'rocket', 'laser', 'rapid'] as const;

export const EDITOR_HAZARDS = {none: 'editor.hazard.none', air: 'editor.hazard.air', heat: 'editor.hazard.heat'} as const;
export const EDITOR_MODES = {
  adaptive: 'editor.mode.adaptive', schedule: 'editor.mode.schedule', layout: 'editor.mode.layout',
} as const;
export const EDITOR_DOOR_MODES = {cycle: 'editor.door_mode.cycle', random: 'editor.door_mode.random'} as const;
export const EDITOR_DOOR_NAMES = ['editor.door.0', 'editor.door.1', 'editor.door.2', 'editor.door.3'] as const;
export const EDITOR_DOOR_LETTERS = 'NESW'; // lines-ok the letters players type for doors

// The arena floor enemies may stand on (the game's BOUNDS); enemy centres are inset by their radius.
export const EDITOR_BOUNDS = {l: 12, r: 948, t: 22, b: 538} as const;

// Where the player appears for each entry door (the game's entry spots).
export const EDITOR_ENTRY_POINTS = [{x: 480, y: 113}, {x: 851, y: 280}, {x: 480, y: 445}, {x: 109, y: 280}] as const;
// Door plates on the editor map: centre and rotation.
export const EDITOR_DOOR_PLATES = [[480, 30, 0], [940, 280, 90], [480, 530, 180], [20, 280, 270]] as const;

export const EDITOR_TOOLS = {place: 'editor.tool.place', select: 'editor.tool.select', erase: 'editor.tool.erase'} as const;
export const EDITOR_FORMATIONS = {
  single: 'editor.formation.single', row: 'editor.formation.row', column: 'editor.formation.column',
  grid: 'editor.formation.grid', ring: 'editor.formation.ring',
} as const;

// Limits shared by validation, the brush and the library.
export const EDITOR_LIMITS = {
  rooms: 50, mix: 30, overrides: 64, waves: 40, placed: 200, doors: 16, scheduled: 10000, name: 48, id: 64,
  fileBytes: 250000, undo: 100, log: 80, formation: 40, spacingMin: 32, spacingMax: 160, snap: 20,
  nearEntry: 60, coalesceMs: 1000,
} as const;

// The adaptive pacing constants the explainer describes (the encounter code's values).
export const EDITOR_PACING = {
  quiet: 0.55, refill: 0.14, quietBonus: 2, slow: 1.3, fast: 0.6, surgeCycle: 12, surgeFrom: 8, finalRush: 10,
  surgeTarget: 6, surgeGroup: 2,
} as const;
