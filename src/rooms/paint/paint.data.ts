// Paint the Town: enemy specs and names, colours, the catalogue entry and its secret room, guide, rule card, player
// text, the arena layout, the seven ink weapons and the cel-shaded vector art. Plain values only (legacy game.js
// 1678-1682, 1684-1874, 1896-1899, 1921, 1925-1935, 2038-2059, 2216-2243, 2265-2266, 2280, 2391, 2399, 2423, 2445,
// 1507, 1564).
import type {RoomEntry} from '../../content/content-api.ts';
import type {RuleCard} from '../../sim/sim-api.ts';
import type {KitGuideText} from '../kit/kit-api.ts';

// [hp, speed, radius, score value]. The Director is drawn 2.05 times larger than its radius.
export const PAINT_SPECS = {
  xDauber: [4, 70, 12, 350], xRoller: [10, 47, 17, 800], xDirector: [200, 34, 38, 15000],
} as const;

export const PAINT_NAMES = {xDauber: 'Paint dauber', xRoller: 'Heavy roller', xDirector: 'The Colour Director'} as const;

export const PAINT_COLORS = {
  accent: '#46cde1', room: '#f184b1', teal: '#25d6c3', pink: '#ef3c9c', enemyHit: '#fff9d0',
  tealBurst: '#27d7c6', swingBurst: '#29d7c4', pinkBurst: '#ef43a0', deathBurst: '#f24aa5', blocked: '#b3fff0',
  splat: '#f34aab', claimed: '#9affed', mural: '#fff6b2',
} as const;

const CLUE = 'Clear in 180s with 90% of the floor painted and all 5 murals revealed. No hits, lives lost or wipes.';

export const PAINT_ENTRY: RoomEntry = {
  id: 'paint', name: 'PAINT THE TOWN', short: 'PAINT THE TOWN', tier: 3, theme: 'paint', kind: 'themed',
  color: '#f184b1', map: [570, 405], links: [], parent: null, secret: 'backlot',
  challenge: 'Paint your routes. Stand on painted presses to claim all three. Paint beneath the Colour Director to ' +
    'expose its armor.',
  spawn: 'Splattershot crew, Splat Rollers and the Colour Director',
  gun: 'spread', doors: [], count: 0, vehicles: {}, hazard: null, rule: {maxHits: 0, seconds: 180, clue: CLUE},
};

export const BACKLOT_ENTRY: RoomEntry = {
  id: 'backlot', name: 'THE BACKLOT', short: 'THE BACKLOT', tier: 0, theme: 'vault', kind: 'secretBonus',
  color: '#f184b1', map: [0, 0], links: [], parent: 'paint', secret: null,
  challenge: "Behind the finished mural: the sponsors' prize warehouse.",
  spawn: 'No enemies · 12-second gold sweep',
  gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const PAINT_GUIDE: KitGuideText = {
  title: 'PAINT THE TOWN', kind: 'Cel-shaded ink battles + territory',
  intro: 'Make a mess with Splattershot, Splat Dualies, Slosher, Splat Charger, Splat Roller, Inkbrush and Splat ' +
    'Brella. Claim the presses and stop the Colour Director.',
  rules: [
    ['SHOOT TO PAINT', 'Splatoon ink weapons paint the floor teal. You move 35% faster on your ink. The pink team ' +
      'paints back with ink weapons of its own.'],
    ['CLAIM THE PRESSES', 'Paint beneath each of the three circular presses and stand there for four seconds to ' +
      'claim it. Use Squid Roll from your ink to cross danger. A Splat Roller lays a wide lane; the charger inks a ' +
      'long line.'],
    ['COLOUR THE DIRECTOR', 'Claim all three presses to summon the Director. Its body shields the floor from your ' +
      'shots: Squid Roll or sweep ink beneath it, or ink its path, to expose its armor. Then break its three phases.'],
  ],
  action: 'SQUID ROLL', actionText: 'Launch from your teal ink toward your aim. Recharges in 3.5 seconds.',
  controls: 'Hold fire to charge the Splat Charger; release to shoot. Ink weapons replace your usual guns here; your ' +
    'usual loadout returns in ordinary rooms unless you die. Starting perks are disabled in themed rooms; earned ' +
    'sponsor stats stay active.',
};

export const PAINT_CARD: RuleCard = {
  title: 'MAKE YOUR MARK',
  lines: ['Ink weapons paint teal escape routes.', 'Hold each painted press for 4 seconds.',
    'T: Squid Roll. Ink beneath the boss.'],
  tip: 'T / Y: SQUID ROLL FROM YOUR INK. INK + HOLD EACH PRESS.',
};

export const PAINT_TEXT = {
  controls: 'T / Y: SQUID ROLL FROM YOUR INK. INK + HOLD EACH PRESS.',
  action: 'SQUID ROLL',
  prompt: 'T / Y: SQUID ROLL · INK AND HOLD ALL 3 PRESSES',
  hold: 'PAINT THIS PRESS · STAY ', inkPress: 'INK THIS PRESS TEAL, THEN HOLD IT',
  hint: 'SQUID ROLL UNDER THE DIRECTOR TO EXPOSE IT', exposed: 'DIRECTOR EXPOSED / KEEP FIRING',
  noInk: 'INK THE FLOOR FIRST / SQUID ROLL STARTS IN YOUR TEAL INK',
  claimed: 'PRESS CLAIMED', mural: 'MURAL ', revealed: ' REVEALED',
  sign: 'TEAL CREW / ON AIR', crate: 'INK', title: 'PAINT THE TOWN', pressHold: 'INK + HOLD 4s', pressDone: 'CLAIMED',
  practice: '5 lives · Splattershot · Slosher, Roller and Charger on the floor',
} as const;

// The 28 x 15 paint grid (cells 32 units, from (32, 40)); three presses; five mural stencils (the fifth on the bottom
// row, below press 3's label: its missing lower neighbour is not required, legacy bug B1); two ink crates; the two
// extra ink weapons waiting on first entry.
export const PAINT_LAYOUT = {
  grid: {cols: 28, rows: 15, cell: 32, left: 32, top: 40},
  presses: [[192, 168], [768, 168], [480, 392]],
  murals: [[112, 296], [336, 104], [624, 104], [848, 296], [480, 488]],
  crates: [[320, 270, 45, 80], [640, 270, 45, 80]],
  extraGuns: [['rocket', 185, 422], ['laser', 775, 422]],
  giftY: 486, bossSpot: [480, 124],
} as const;

// The seven ink weapons, by the gun each replaces. rate: seconds between triggers; damage: per shot or swing.
export const INK_WEAPONS = {
  blaster: {name: 'SPLATTERSHOT', kind: 'shooter', rate: 0.15, damage: 1.4, color: '#23dac9'},
  rapid: {name: 'SPLAT DUALIES', kind: 'dualies', rate: 0.17, damage: 0.9, color: '#23dac9'},
  spread: {name: 'SLOSHER', kind: 'slosher', rate: 0.65, damage: 3.2, color: '#ffc93c'},
  laser: {name: 'SPLAT CHARGER', kind: 'charger', rate: 0.18, damage: 2, color: '#69e7dc'},
  rocket: {name: 'SPLAT ROLLER', kind: 'roller', rate: 0.65, damage: 8, color: '#ffc93c'},
  minigun: {name: 'INKBRUSH', kind: 'brush', rate: 0.19, damage: 2.3, color: '#ee50a4'},
  flame: {name: 'SPLAT BRELLA', kind: 'brella', rate: 0.62, damage: 0.72, color: '#ee50a4'},
} as const;

// Supply drops take turns through every ink weapon (legacy N1 skipped the roller and the dualies).
export const INK_DROPS = ['rocket', 'spread', 'laser', 'rapid', 'minigun', 'flame'] as const;

// Firing models. Shots: [angle offsets], [side offsets], radius, life s, speed; jitter is the shooter's random wobble.
export const INK_SHOTS = {
  shooter: {angles: [0], sides: [0], r: 5, life: 0.55, speed: 500, jitter: 0.04},
  dualies: {angles: [-0.018, 0.018], sides: [-8, 8], r: 5, life: 0.5, speed: 480, jitter: 0},
  slosher: {angles: [-0.16, 0, 0.16], sides: [0, 0, 0], r: 11, life: 0.72, speed: 335, jitter: 0},
  brella: {angles: [-0.225, -0.135, -0.045, 0.045, 0.135, 0.225], sides: [0, 0, 0, 0, 0, 0], r: 4, life: 0.4,
    speed: 450, jitter: 0},
} as const;
export const INK_MUZZLE = 16;
export const INK_GUARD = {time: 0.42, cone: 1};                     // the brella's guard: seconds, half-angle rad
export const INK_CHARGER = {full: 0.72, base: 2, bonus: 8, reach: 160, reachBonus: 490, line: 21, end: 36, pad: 3,
  hitPad: 4, lineTime: 0.18, lineColor: '#2ee3d0'} as const;
export const INK_SWINGS = {
  roller: {reach: 112, spread: 0.67, paint: 25, burst: 15},
  brush: {reach: 98, spread: 0.85, paint: 18, burst: 8},
} as const;
export const INK_ROLL_TRAIL = {ahead: 24, r: 33};                     // a held roller inks a lane as you walk

// Paint radii: what each kind of ink leaves on the floor.
export const INK_SPLATS = {
  shotPath: 16, shotHit: 48, enemyPath: 20, enemyHitPath: 22, enemyHit: 28, enter: 56, respawn: 40, dashStart: 48,
  dash: 30,
  dauber: 20, roller: 35, directorWake: 24, directorWakeBack: 30, directorStomp: 55, sweep: 26,
} as const;

// The pink team's attacks: shots [count, spacing rad, speed, radius, life] and the roller sweep.
export const PINK_ATTACKS = {
  dauber: [2, 0.12, 215, 5, 1.8], slosh: [3, 0.19, 185, 9, 1.3], brella: [7, 0.12, 215, 5, 1.8],
  sweep: {rays: 3, step: 0.2, paint: 138, reach: 155, cone: 0.85, burst: 100},
} as const;

// Cel-shaded vector art. Points are flat [x, y, ...] lists; '' means no outline. Colour tokens: $ink (the weapon's
// colour), $body (the contestant's team colour), $shade (the team's darker trim).
export type InkShape =
  | readonly ['p', readonly number[], string, string, number]                          // polygon: fill, outline
  | readonly ['rr', number, number, number, number, number, string, string, number]    // rounded rect x y w h r
  | readonly ['el', number, number, number, number, string, string, number]            // ellipse cx cy rx ry
  | readonly ['arc', number, number, number, number, number, string, number]           // arc cx cy r a0 a1
  | readonly ['pl', readonly number[], string, number];                               // polyline stroke

const O = '#11182d';

const GUN_SHOOTER: readonly InkShape[] = [
  ['rr', 1, -7, 30, 14, 5, '#ffcc32', O, 3], ['rr', 6, -12, 17, 9, 4, '$ink', O, 3],
  ['rr', 25, -4, 13, 8, 3, '#fff4d7', O, 3], ['rr', 3, 5, 9, 11, 3, '#254351', O, 3],
];

export const INK_GUN_ART: Readonly<Record<string, readonly InkShape[]>> = {
  shooter: GUN_SHOOTER,
  dualies: [
    ['rr', 1, -16, 30, 14, 5, '#ffcc32', O, 3], ['rr', 6, -21, 17, 9, 4, '$ink', O, 3],
    ['rr', 25, -13, 13, 8, 3, '#fff4d7', O, 3], ['rr', 3, -4, 9, 11, 3, '#254351', O, 3],
    ['rr', 1, 2, 30, 14, 5, '#ffcc32', O, 3], ['rr', 6, -3, 17, 9, 4, '$ink', O, 3],
    ['rr', 25, 5, 13, 8, 3, '#fff4d7', O, 3], ['rr', 3, 14, 9, 11, 3, '#254351', O, 3],
  ],
  roller: [
    ['p', [0, -2, 21, -2, 21, -23, 28, -23, 28, 23, 21, 23, 21, 3, 0, 3], '#fff0c0', O, 3],
    ['rr', 22, -27, 15, 54, 6, '$ink', O, 3], ['rr', 26, -25, 9, 46, 4, '#64f3d8', '', 0],
  ],
  brush: [
    ['rr', 0, -3, 29, 6, 3, '#eab56a', O, 3], ['p', [27, -11, 41, -15, 46, -9, 43, 0, 47, 9, 40, 15, 27, 10], '$ink', O, 3],
    ['p', [27, -10, 34, -12, 34, 12, 27, 10], '#f8f4d2', O, 3],
  ],
  slosher: [
    ['p', [7, -14, 34, -11, 30, 15, 10, 15], '#ffe242', O, 3], ['el', 20, -12, 14, 6, '#26d9c8', O, 2.5],
    ['arc', 15, 0, 17, 1.7, 4.6, O, 3],
  ],
  brella: [
    ['rr', 0, -3, 29, 6, 3, '#e6d4ae', O, 3], ['p', [27, -26, 40, -15, 44, 0, 40, 15, 27, 26, 31, 0], '$ink', O, 3],
    ['pl', [29, -22, 36, 0, 29, 22], '#fff0c1', 2],
  ],
  charger: [
    ['rr', 0, -7, 39, 13, 4, '#f3d244', O, 3], ['rr', 27, -4, 28, 7, 3, '#eff6d5', O, 3],
    ['rr', 7, -13, 17, 9, 3, '$ink', O, 3], ['rr', 5, 4, 8, 13, 3, '#161d31', O, 3],
  ],
};

// The contestant (players teal, the pink team pink), legs drawn separately so they can stride.
export const INK_BODY: readonly InkShape[] = [
  ['rr', -12, -11, 23, 24, 6, '$body', O, 3], ['p', [-10, 2, 10, 5, 10, 12, -8, 12], '$shade', '', 0],
  ['rr', -17, -10, 8, 22, 4, '#ffe16a', O, 3], ['rr', -16, -7, 6, 10, 3, '$body', '', 0],
  ['el', 0, -19, 13, 13, '#ffdab3', O, 2.5],
  ['p', [-13, -24, -10, -35, 1, -38, 12, -32, 17, -23, 10, -24, 11, -7, 4, -12, 3, -25, -2, -23, -7, -25, -9, -7, -16, -10],
    '$body', O, 3],
  ['p', [-8, -32, 1, -35, 9, -31, 0, -31], '#a2fff0', '', 0], ['rr', -9, -22, 18, 8, 4, '#172033', '', 0],
  ['el', -4, -18, 3, 4, '#fff8dc', '', 0], ['el', 5, -18, 3, 4, '#fff8dc', '', 0],
  ['el', -3, -18, 1.4, 2.7, '#141b30', '', 0], ['el', 6, -18, 1.4, 2.7, '#141b30', '', 0],
];
export const INK_TRIM = {player: '#168d93', enemy: '#b2197e', leg: '#fff2c6', hand: '#ffdbb1', shadow: '#11182d55'};

export const INK_SQUID: readonly InkShape[] = [
  ['p', [23, 0, 6, -15, -11, -13, -19, -6, -10, 0, -19, 6, -11, 13, 6, 15], '#2ce1ce', O, 3],
  ['el', 9, -5, 5, 4, '#fff7dd', O, 2.5], ['el', 9, 5, 5, 4, '#fff7dd', O, 2.5],
];
export const INK_CROWN: readonly InkShape[] = [
  ['p', [-14, -32, -17, -46, -5, -40, 0, -50, 7, -40, 18, -45, 14, -31], '#ffdc38', O, 3],
];

// The painted floor: team fills and outlines, gloss on every 11th painted cell, the clip of the arena.
export const INK_LAYER = {
  fill: ['', '#24cdb9', '#ed3da0'], stroke: ['', '#167d88', '#992275'], gloss: ['', '#96fbe0', '#ffa1d3'],
  clip: [32, 48, 896, 464, 14], scale: 2,
} as const;

export const INK_PICKUP_LABELS: Readonly<Record<string, string>> = {
  shield: 'BUBBLER', invulnerability: 'INK ARMOR', nuke: 'SPLASHDOWN', cash: '$', gold: '$$',
};
