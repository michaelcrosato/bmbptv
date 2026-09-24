// High Noon: enemy specs and names, colours, the catalogue entry and its secret room, guide, rule card, player text,
// the train's layout and vector art. Plain values only (legacy game.js 1678-1682, 1902-1904, 1921, 1962-1980,
// 2038-2059, 2232-2243, 2272-2276, 2305-2362, 2393, 2401, 2425, 2447, 1509, 1563).
import type {RoomEntry} from '../../content/content-api.ts';
import type {RuleCard} from '../../sim/sim-api.ts';
import type {KitGuideText, Shape} from '../kit/kit-api.ts';

// [hp, speed, radius, score value]. The Golden Engine never moves on its own: it rides mail car 2.
export const TRAIN_SPECS = {
  xBandit: [4, 68, 12, 450], xGatling: [10, 30, 17, 950], xEngine: [210, 0, 41, 15000],
} as const;

export const TRAIN_NAMES = {xBandit: 'Rail bandit', xGatling: 'Gatling carriage', xEngine: 'The Golden Engine'} as const;

// Exit rings by door side (N, E, S, W), clear of the cars (the default spots sat under mail car 2 and the lead car)
// and in line with their doors, so walking straight on from a ring goes through; the view draws them over the planks.
export const TRAIN_EXITS = [{x: 480, y: 44}, {x: 900, y: 264}, {x: 480, y: 463}, {x: 60, y: 264}] as const;

export const TRAIN_COLORS = {accent: '#ffd178', room: '#deb679', player: '#c99460'} as const;

const CLUE = 'Clear in 150s, recover all 3 mail bags and 6 bonds, and land 6 vaults on moving mail cars. No hits, ' +
  'lives lost or wipes.';

export const TRAIN_ENTRY: RoomEntry = {
  id: 'train', name: 'HIGH NOON', short: 'HIGH NOON', tier: 4, theme: 'train', kind: 'themed',
  color: '#deb679', map: [570, 495], links: [], parent: null, secret: 'mailcar',
  challenge: 'Aim at a roof and vault across. Recover three mail bags from the moving cars, then crack the Golden ' +
    'Engine.',
  spawn: 'Rail bandits, Gatling carriages and the Golden Engine',
  gun: 'spread', doors: [], count: 0, vehicles: {}, hazard: null, rule: {maxHits: 0, seconds: 150, clue: CLUE},
};

export const MAILCAR_ENTRY: RoomEntry = {
  id: 'mailcar', name: 'THE PRIVATE MAIL CAR', short: 'PRIVATE MAIL', tier: 0, theme: 'vault', kind: 'secretBonus',
  color: '#deb679', map: [0, 0], links: [], parent: 'train', secret: null,
  challenge: 'The most valuable cargo never appeared on the manifest. Collect it.',
  spawn: 'No enemies · 12-second gold sweep',
  gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const TRAIN_GUIDE: KitGuideText = {
  title: 'HIGH NOON', kind: 'Moving train roofs + daring vaults',
  intro: 'The million-dollar mail run is under attack. Fight across moving roofs, steal the mail back, and crack the ' +
    'Golden Engine.',
  rules: [
    ['RIDE THE ROOFS', 'Blue mail carriages move alongside your train. Cover, enemies, and loot move with them. ' +
      'Wooden walkways join your three main cars.'],
    ['MAKE THE JUMP', 'Aim at another carriage and vault onto its roof. Recover all three mail bags. Gold bonds ' +
      'reward a more thorough search. Walking off a roof costs a hit.'],
    ['CRACK THE ENGINE', 'Recover the mail to summon the Golden Engine. Dodge its volley, then shoot the boiler while ' +
      'it glows. Break all three phases.'],
  ],
  action: 'VAULT', actionText: 'Jump toward another roof in your aim direction. It recharges in 1.1 seconds.',
  controls: 'Keep moving and shooting during the heist. Starting perks are disabled in themed rooms; earned sponsor ' +
    'stats stay active.',
};

export const TRAIN_CARD: RuleCard = {
  title: 'JUMP THE CARRIAGES',
  lines: ['Aim at the next train roof.', 'T: vault onto that carriage.', 'Recover 3 mail bags. Stay on the roofs.'],
  tip: 'T / Y / VAULT: AIM AT A ROOF AND JUMP.',
};

export const TRAIN_TEXT = {
  controls: 'T / Y / VAULT: AIM AT A ROOF AND JUMP.',
  action: 'VAULT',
  prompt: 'T / Y: JUMP CARRIAGES · AIM AT THE NEXT ROOF',
  hintOpen: 'BOILER OPEN / FIRE NOW', hint: 'DODGE THE VOLLEY / WAIT FOR THE BOILER',
  fell: 'MISSED THE ROOF / AIM AT A CARRIAGE, THEN VAULT',
  noRoof: 'AIM AT ANOTHER ROOF TO VAULT',
  bag: 'MAIL SECURED', bond: 'GOLD BOND',
  express: 'BMBP EXPRESS', mail: 'MAIL ',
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
