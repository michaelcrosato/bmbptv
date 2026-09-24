// Ordinary enemies: [hp, speed, radius, score value]. Plug-in rooms add their own types through the room contract.
export const ENEMY_SPECS = {
  grunt: [1, 67, 11, 100], runner: [1, 114, 9, 150], gunner: [3, 53, 12, 300], tank: [9, 37, 18, 700],
  mine: [2, 37, 10, 200], jeep: [7, 92, 18, 700], helicopter: [8, 104, 18, 850], zombie: [2, 44, 11, 170],
  zrunner: [2, 96, 10, 240], zbrute: [6, 34, 14, 500],
} as const;

export const ENEMY_NAMES = {
  grunt: 'Grunt', runner: 'Runner', gunner: 'Gunner', tank: 'Tank', mine: 'Mine', jeep: 'Jeep',
  helicopter: 'Helicopter', zombie: 'Zombie', zrunner: 'Zombie hunter', zbrute: 'Zombie brute',
} as const;

export const VEHICLE_ENEMIES = ['jeep', 'helicopter', 'tank'] as const;
// The undead: flames hurt them 1.5x, and burning them counts toward Dead Air's secret.
export const ZOMBIE_ENEMIES = ['zombie', 'zrunner', 'zbrute'] as const;

// Every shooter's timer runs at this fraction of real time (so a 2.05 s reload fires every 2.73 s).
export const ENEMY_FIRE_SCALE = 0.75;

// How the four shooting types move and fire. reach: the distance they hold (circle or orbit); near: gunners and
// tanks back off inside it; tell: the lock-on warning before a shot, in seconds; lockSpeed: movement while locked;
// spread: angle offsets of one volley; reload: the next shot timer (a random range for gunners); muzzle: where the
// muzzle flash shows along the aim; flash: its spark count and speed.
export const ENEMY_SHOOTERS = {
  gunner: {reach: 215, near: 125, tell: 0.48, lockSpeed: 0.32, spread: [0], shotSpeed: 170, shot: 'normal',
    reload: [1.5, 2.4], muzzle: 20, flash: [5, 50]},
  tank: {reach: 255, near: 125, tell: 0.48, lockSpeed: 0.32, spread: [-0.18, 0, 0.18], shotSpeed: 140, shot: 'big',
    reload: [2.5, 2.5], muzzle: 20, flash: [5, 50]},
  jeep: {reach: 196, near: 0, tell: 0.45, lockSpeed: 0.5, spread: [-0.06, 0.06], shotSpeed: 185, shot: 'normal',
    reload: [2.05, 2.05], muzzle: 22, flash: [5, 60]},
  helicopter: {reach: 254, near: 0, tell: 0.45, lockSpeed: 0.65, spread: [-0.13, 0, 0.13], shotSpeed: 166,
    shot: 'normal', reload: [2.6, 2.6], muzzle: 22, flash: [5, 60]},
} as const;

// Movement numbers: vehicles circle inside reach + circle and also back off inside reach - backOff; jeeps turn
// their body at turn per second, helicopters turn their nose at noseTurn; runners weave; zombies lurch.
export const ENEMY_MOTION = {
  circle: 55, backOff: 70, backOffPush: 0.7, jeepTurn: 3.7, noseTurn: 2.4, heliBob: [0.78, 0.22, 1.4],
  gunnerOrbit: 0.5, gunnerRetreat: 0.4, weave: 0.28, runnerWeave: 5, zrunnerWeave: 4, lurch: [0.76, 0.36, 3],
  separation: 75, separationGap: 2,
} as const;

// A mine arms when its target comes within trigger, then blows after fuse seconds, hurting every ground player
// whose centre is within blast (the explosion drawn is fxRadius wide).
export const MINE_RULES = {trigger: 85, fuse: 0.9, blast: 62, fxRadius: 58, color: '#fa8bb8', shotRadius: 27,
  shotColor: '#ed92b2'} as const;

// Spark colours: a hit (x, y - 5, 3 sparks at 70) and a death (8 at 130; the brute adds 14 at 150).
export const ENEMY_SPARKS = {
  hitVehicle: '#ffd786', hitZombie: '#aabd74', hitOther: '#b1c6a1',
  deathZombie: '#99a76b', deathRunner: '#d66874', deathGunner: '#b092d4', deathOther: '#a4b68b', brute: '#bac27d',
  scrap: '#828879', muzzle: '#ff678d', ember: '#ffad55', smoke: '#839082',
} as const;

// Wear and tear the player can read: a burning enemy sheds an ember every `emberEvery` steps (legacy: a 20% chance
// per step), and an enemy vehicle below `smokeBelow` of its health puffs smoke every `smokeEvery` steps (legacy 13%):
// `smokeSize` units, rising at `smokeRise` for `smokeLife` seconds (legacy 5, 25, .6).
// The cadence comes from the step count, so every screen shows the same puffs.
export const ENEMY_WEAR = {emberEvery: 5, smokeEvery: 8, smokeBelow: 0.4, smokeSize: 5, smokeLife: 0.6, smokeRise: 25,
} as const;

// Seconds an enemy is fading in; damage is ignored while more than immune is left, contact hurts only below contact.
// Its door stays open doorOpen seconds and flashes a warning for doorWarn.
export const ENEMY_SPAWN = {time: 0.55, immune: 0.34, contact: 0.1, doorOpen: 0.8, doorWarn: 0.35} as const;
