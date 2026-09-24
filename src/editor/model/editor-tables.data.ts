// The room editor's option lists and fixed numbers. Plain values only. Enemy radii match the ordinary enemies' specs in
// sim/enemies (ENEMY_SPECS, third column); colours and abbreviations are the editor's map markers.

// Ordinary enemies a data room may spawn, in menu order.
export const EDITOR_ENEMIES = {
  grunt: {label: 'Grunt', abbr: 'G', color: '#ffab97', r: 11},
  runner: {label: 'Runner', abbr: 'R', color: '#f3d57b', r: 9},
  gunner: {label: 'Gunner', abbr: 'GN', color: '#c3a0ff', r: 12},
  mine: {label: 'Mine', abbr: 'M', color: '#ff84b5', r: 10},
  zombie: {label: 'Zombie', abbr: 'Z', color: '#87cfac', r: 11},
  zrunner: {label: 'Zombie hunter', abbr: 'ZH', color: '#65e5c4', r: 10},
  zbrute: {label: 'Zombie brute', abbr: 'ZB', color: '#b8ce71', r: 14},
  jeep: {label: 'Jeep', abbr: 'J', color: '#8bbfea', r: 18},
  tank: {label: 'Tank', abbr: 'T', color: '#93aacc', r: 18},
  helicopter: {label: 'Helicopter', abbr: 'H', color: '#e2ce97', r: 18},
} as const;

// Arena looks (the floor theme ids data rooms use).
export const EDITOR_ARENAS = {
  pit: 'Money Pit', motor: 'Motor Pool', zombie: 'Dead Air', rotor: 'Rotor Dome', cross: 'Crossfire',
  furnace: 'Furnace', last: 'Last Stand', fan: 'Fan room', cold: 'Cold storage',
} as const;

// Weapon pickups, in the game's weapon order. "none" skips only the entry pickup: supplies still drop.
export const EDITOR_WEAPONS = ['none', 'minigun', 'flame', 'blaster', 'spread', 'rocket', 'laser', 'rapid'] as const;
export const EDITOR_WEAPON_LABELS: Record<string, string> = {
  none: 'No entry pickup (supplies still drop)', minigun: 'MINIGUN', flame: 'FLAME THROWER', blaster: 'BLASTER',
  spread: 'SPREAD SHOT', rocket: 'ROCKETS', laser: 'LASER', rapid: 'RAPID FIRE',
};

export const EDITOR_HAZARDS = {none: 'None', air: 'Air strikes', heat: 'Heat marks'} as const;
export const EDITOR_MODES = {
  adaptive: 'Adaptive pressure', schedule: 'Timed waves', layout: 'Starting enemies only',
} as const;
export const EDITOR_DOOR_MODES = {cycle: 'Follow the door order', random: 'Random from the door list'} as const;
export const EDITOR_DOOR_NAMES = ['North', 'East', 'South', 'West'] as const;
export const EDITOR_DOOR_LETTERS = 'NESW';

// The arena floor enemies may stand on (the game's BOUNDS); enemy centres are inset by their radius.
export const EDITOR_BOUNDS = {l: 12, r: 948, t: 22, b: 538} as const;

// Where the player appears for each entry door (the game's entry spots).
export const EDITOR_ENTRY_POINTS = [{x: 480, y: 113}, {x: 851, y: 280}, {x: 480, y: 445}, {x: 109, y: 280}] as const;
// Door plates on the editor map: centre and rotation.
export const EDITOR_DOOR_PLATES = [[480, 30, 0], [940, 280, 90], [480, 530, 180], [20, 280, 270]] as const;

export const EDITOR_TOOLS = {place: 'Place enemies', select: 'Select / move', erase: 'Erase enemies'} as const;
export const EDITOR_FORMATIONS = {
  single: 'Single enemy', row: 'Horizontal line', column: 'Vertical line', grid: 'Grid', ring: 'Ring',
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
