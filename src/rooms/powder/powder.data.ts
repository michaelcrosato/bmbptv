// Powder Keg: enemy specs and names, colours, the catalogue entry and its secret room, guide, rule card, player text
// and vector art. Plain values only (legacy game.js 1678-1682, 1921, 2241-2256, 2281-2290, 2320-2362, 2389, 2397,
// 2421, 2443, 1505, 1566, 8260).
import type {RoomEntry} from '../../content/content-api.ts';
import type {RuleCard} from '../../sim/sim-api.ts';
import type {KitGuideText, Shape} from '../kit/kit-api.ts';

// [hp, speed, radius, score value].
export const POWDER_SPECS = {
  xFuse: [4, 66, 12, 350], xMole: [7, 48, 14, 500], xForeman: [180, 32, 38, 15000],
} as const;

export const POWDER_NAMES = {xFuse: 'Fuse runner', xMole: 'Powder mole', xForeman: 'The Foreman'} as const;

export const POWDER_COLORS = {
  accent: '#ffba68', room: '#ecad75', player: '#82d1bf', blastOwn: '#ffd48c', blastEnemy: '#f58c89',
} as const;

const CLUE = 'Clear in 180s, chain 8 bombs in one blast, and open all 3 magazines. No hits, lives lost or wipes.';

export const POWDER_ENTRY: RoomEntry = {
  id: 'powder', name: 'POWDER KEG', short: 'POWDER KEG', tier: 2, theme: 'powder', kind: 'themed',
  color: '#ecad75', map: [570, 135], links: [], parent: null, secret: 'fusebox',
  challenge: 'Blast open three powder magazines. Chain bombs through the brickwork. Defeat the Foreman with ' +
    'explosions.',
  spawn: 'Fuse runners, powder moles and the Foreman',
  gun: 'rapid', doors: [], count: 0, vehicles: {}, hazard: null, rule: {maxHits: 0, seconds: 180, clue: CLUE},
};

export const FUSEBOX_ENTRY: RoomEntry = {
  id: 'fusebox', name: 'THE FUSE BOX', short: 'FUSE BOX', tier: 0, theme: 'vault', kind: 'secretBonus',
  color: '#ecad75', map: [0, 0], links: [], parent: 'powder', secret: null,
  challenge: 'The demolition crew left its hazard pay here. Sweep the room, then return.',
  spawn: 'No enemies · 12-second gold sweep',
  gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const POWDER_GUIDE: KitGuideText = {
  title: 'POWDER KEG', kind: 'Bomb chains + breakable arenas',
  intro: 'Turn an industrial playground into one enormous chain reaction. Open three powder magazines, then ' +
    'demolish the Foreman.',
  rules: [
    ['LIGHT THE FUSE', 'Place up to three bombs. Shoot a fuse to detonate early. Blasts travel in four directions, ' +
      'stop at solid pillars, and break the first brick they reach.'],
    ['REBUILD THE ARENA', 'Chain bombs and TNT barrels together. Open all three marked magazines to summon the ' +
      'Foreman. Keep an escape route clear.'],
    ['BREAK THE FOREMAN', 'Your bombs tear through his armor. His planted bombs can join your chains. Survive all ' +
      'three phases.'],
  ],
  action: 'BOMB', actionText: 'Place a bomb. The fuse lasts 2.2 seconds.',
  controls: 'Bomb blasts can hurt you and teammates. Starting perks are disabled in themed rooms; earned sponsor ' +
    'stats stay active.',
};

export const POWDER_CARD: RuleCard = {
  title: 'PLANT A BOMB',
  lines: ['T: plant. Shoot the fuse.', 'Chain blasts open 3 magazines.', 'Bomb the Foreman. Leave an escape route.'],
  tip: 'T / Y / BOMB: PLACE A BOMB. SHOOT FUSES.',
};

export const POWDER_TEXT = {
  controls: 'T / Y / BOMB: PLACE A BOMB. SHOOT FUSES.',
  action: 'BOMB',
  prompt: 'T / Y: BOMB · SHOOT THE FUSE · ESCAPE THE CROSS BLAST',
  hint: 'BOMBS BREAK HIS ARMOR / SHOOT THE FUSES',
  magazine: 'MAGAZINE OPEN',
  chain: ' BOMB CHAIN',
  armor: 'BOMBS ONLY',
} as const;

// Exit rings by door side (N, E, S, W), moved onto open lanes where the default spots put a label under the pillars
// by the north door and the bricks by the west (secret) door.
export const POWDER_EXITS = [{x: 480, y: 72}, {x: 859, y: 280}, {x: 480, y: 463}, {x: 60, y: 280}] as const;

// The floor: frame, 17 x 9 checker cells with rivets, hazard stripes and signage.
export const POWDER_FLOOR = {
  back: '#242438', frame: '#714149', pit: '#2d3444', cellA: '#434557', cellB: '#3b3d4d', rivet: '#535363',
  stripeA: '#f5b65e', stripeB: '#382634', title: '#ffd996', sub: '#dfb09d',
  titleText: 'POWDER KEG', subText: 'BMBP DEMOLITION COMPANY  /  MIND THE FUSE',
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
