// Spawn pacing for every room that uses the shared waves: profiles (legacy ENCOUNTERS), enemy mixes (legacy
// ORDINARY_SPAWN_MIXES) and the pacing defaults. A plan is these rows plus the room's doors, cycle and vehicles.
import type {MixData, PlanDefaults, SpawnProfile} from './room-plans.ts';

export const SPAWN_PROFILES: Readonly<Record<string, SpawnProfile>> = {
  geometry: {seconds: 75, target: [14, 36], cap: 88, burst: 4, interval: 0.91},
  money: {seconds: 45, target: [16, 30], cap: 58, burst: 4, interval: 0.80},
  motor: {seconds: 60, target: [22, 38], cap: 68, burst: 4, interval: 0.82},
  dead: {seconds: 60, target: [32, 52], cap: 92, burst: 6, interval: 0.76},
  rotor: {seconds: 75, target: [24, 42], cap: 74, burst: 4, interval: 0.84},
  cross: {seconds: 75, target: [24, 42], cap: 74, burst: 4, interval: 0.85},
  furnace: {seconds: 80, target: [32, 54], cap: 94, burst: 6, interval: 0.78},
  last: {seconds: 90, target: [34, 58], cap: 100, burst: 6, interval: 0.76},
  fanclub: {seconds: 45, target: [16, 28], cap: 54, burst: 4, interval: 0.85},
  garage: {seconds: 50, target: [18, 32], cap: 60, burst: 4, interval: 0.85},
  coldstore: {seconds: 50, target: [24, 42], cap: 78, burst: 5, interval: 0.84},
  hangar: {seconds: 60, target: [20, 36], cap: 64, burst: 4, interval: 0.86},
  offcamera: {seconds: 60, target: [18, 34], cap: 60, burst: 4, interval: 0.90},
  coldfeed: {seconds: 65, target: [26, 44], cap: 80, burst: 5, interval: 0.78},
  sponsors: {seconds: 75, target: [28, 48], cap: 86, burst: 5, interval: 0.78},
};

// The profile a room without its own row falls back to.
export const DEFAULT_PROFILE_ROOM = 'money';

// Row order matters for the weighted pick. Vehicle slots come from each room's `vehicles` and win over these.
export const SPAWN_MIXES: Readonly<Record<string, MixData>> = {
  money: {mix: [['runner', 18, 15], ['grunt', 82, 0]], doorBatch: 5},
  motor: {mix: [['runner', 23, 0], ['gunner', 12, 0], ['grunt', 65, 0]]},
  dead: {mix: [['zrunner', 20, 0], ['zombie', 80, 0]], overrides: [['zbrute', 12, 13]]},
  rotor: {mix: [['gunner', 30, 0], ['runner', 22, 0], ['grunt', 48, 0]]},
  cross: {mix: [['gunner', 43, 0], ['runner', 20, 0], ['grunt', 37, 0]], overrides: [['mine', 8, 9]]},
  furnace: {mix: [['zrunner', 21, 0], ['zombie', 79, 0]], overrides: [['zbrute', 6, 7]]},
  last: {mix: [['gunner', 20, 0], ['runner', 16, 0], ['mine', 7, 0], ['zbrute', 13, 0], ['zombie', 19, 0],
    ['grunt', 25, 0]]},
  fanclub: {mix: [['runner', 100, 0]]},
  garage: {mix: [['grunt', 100, 0]]},
  coldstore: {mix: [['zombie', 100, 0]], overrides: [['zbrute', 5, 6]]},
  hangar: {mix: [['gunner', 40, 0], ['grunt', 60, 0]]},
  offcamera: {mix: [['gunner', 100, 0]], overrides: [['mine', 2, 3]]},
  coldfeed: {mix: [['zrunner', 100, 0]]},
  sponsors: {mix: [['runner', 100, 0]], overrides: [['gunner', 0, 3]]},
};

export const PLAN_DEFAULTS: PlanDefaults = {
  startDelay: 0.12, warning: 0.5, surge: true, adaptivePace: true, doorMode: 'cycle', avoidPlayer: true,
  supplies: true, supplyInterval: 11.5,
};

// Seconds between floor attacks, by hazard.
export const HAZARD_INTERVALS: Readonly<Record<string, number>> = {heat: 5.2, air: 6.8};

// Dev Mode's "play all maps" order; each room is followed by its secret room.
export const DEV_TOUR_ORDER: readonly string[] = ['money', 'motor', 'dead', 'rotor', 'cross', 'furnace', 'last',
  'vault', 'house', 'geometry', 'gauntlet', 'tilt', 'robotron', 'ringfall', 'powder', 'haunted', 'paint', 'drift',
  'train'];

// The enemy types Dev Mode may force into a shared-wave room ("Enemy mix" and its override). Dev Mode's words are
// developer text, outside the line list.
export const DEV_MIX_CHOICES: Readonly<Record<string, string>> = {
  room: 'Original mix', grunt: 'Grunt', runner: 'Runner', gunner: 'Gunner', mine: 'Mine', zombie: 'Zombie', // lines-ok dev
  zrunner: 'Zombie hunter', zbrute: 'Zombie brute', jeep: 'Jeep', tank: 'Tank', helicopter: 'Helicopter', // lines-ok dev
};

// Dev Mode's "Arrival doors" choices (0 north, 1 east, 2 south, 3 west); 'original' keeps the room's pattern.
export const DEV_DOOR_PATTERNS: Readonly<Record<string, readonly (0 | 1 | 2 | 3)[]>> = {
  all: [0, 1, 2, 3], ns: [0, 2], ew: [1, 3], north: [0], east: [1], south: [2], west: [3],
};
export const DEV_DOOR_CHOICES: Readonly<Record<string, string>> = {
  original: 'Original pattern', all: 'All doors', ns: 'North + south', ew: 'East + west', // lines-ok Dev Mode
  north: 'North only', east: 'East only', south: 'South only', west: 'West only', // lines-ok Dev Mode
};
