// Robotron / Last Human: names, colours, enemy specs, the five waves, sprite rows, text, guide, rule card, catalogue
// entry and the secret lounge. Plain values only (legacy game.js 5430-5439, 5651-5659, 1512, 1568, 2414-2449, 8249).
import type {RoomEntry} from '../../content/content-api.ts';
import type {PracticeLoadout, RoomGuide, RuleCard} from '../../sim/sim-api.ts';

// [hp, speed, radius, score value] per robot type.
export const ROB_SPECS = {
  rGrunt: [1, 82, 10, 100], rHulk: [1, 42, 17, 0], rSphere: [7, 29, 16, 800], rEnforcer: [2, 71, 11, 250],
  rBrain: [10, 48, 15, 1000], rProg: [3, 116, 10, 350], rQuark: [8, 23, 15, 900], rTank: [5, 36, 15, 500],
  rElectrode: [1, 0, 9, 0],
} as const;

export const ROB_NAMES = {
  rGrunt: 'Robotron / Grunt', rHulk: 'Robotron / Indestructible Hulk', rSphere: 'Robotron / Spheroid',
  rEnforcer: 'Robotron / Enforcer', rBrain: 'Robotron / Brain', rProg: 'Robotron / Converted human',
  rQuark: 'Robotron / Quark', rTank: 'Robotron / Tank', rElectrode: 'Robotron / Electrode',
} as const;

export const ROB_COLORS: Readonly<Record<string, string>> = {
  rGrunt: '#ff493e', rHulk: '#53ff76', rSphere: '#ff71ed', rEnforcer: '#ffbe50', rBrain: '#d880ff', rProg: '#ff738f',
  rQuark: '#77e4ff', rTank: '#688fff', rElectrode: '#ee5662',
};

// Burst power when each type is destroyed (everything else 1.2).
export const ROB_DEATH_POWER: Readonly<Record<string, number>> = {rBrain: 2, rGrunt: 0.8};

// The five waves. Robots spawn in the listed order, after the humans.
export const ROB_WAVES = [
  {name: 'BREAKOUT', hint: 'TOUCH HUMANS TO SAVE THEM / PUSH HULKS WITH SHOTS', humans: 5,
    types: [['rGrunt', 26], ['rHulk', 3], ['rElectrode', 9]]},
  {name: 'THE ROBOT FACTORY', hint: 'DESTROY SPHEROIDS BEFORE THEY BUILD ENFORCERS', humans: 6,
    types: [['rGrunt', 23], ['rSphere', 2], ['rEnforcer', 4], ['rHulk', 3], ['rElectrode', 8]]},
  {name: 'BRAIN DRAIN', hint: 'BRAINS CONVERT HUMANS / BREAK THE PURPLE LINK', humans: 10,
    types: [['rGrunt', 20], ['rBrain', 3], ['rHulk', 4], ['rElectrode', 6]]},
  {name: 'RICOCHET', hint: 'QUARKS BUILD TANKS / SHOOT DOWN THE BOUNCING SHELLS', humans: 6,
    types: [['rGrunt', 22], ['rQuark', 3], ['rTank', 3], ['rHulk', 3], ['rElectrode', 8]]},
  {name: 'LAST HUMAN', hint: 'EVERY MACHINE IS ACTIVE / SAVE WHO YOU CAN', humans: 10,
    types: [['rGrunt', 26], ['rSphere', 2], ['rBrain', 3], ['rQuark', 2], ['rTank', 3], ['rEnforcer', 4], ['rHulk', 5],
      ['rElectrode', 8]]},
] as const;

// Where things live. Players and robots use the shared bounds; humans stroll inside a calmer inner box.
export const ROB_HUMAN_BOX = {l: 72, r: 888, t: 82, b: 478} as const;
// Factory children appear this far inside the bounds.
export const ROB_FACTORY_INSET = 78;
// How far a new robot's edge keeps from alive humans. Hulks keep well clear: one placed at the legacy 28 crushed
// its neighbour about two seconds into the wave, before anyone could reach it (a third of the humans, some waves).
export const ROB_HUMAN_GAP = {any: 28, rHulk: 120} as const;

// Enemy shots: base speed key, radius, life, colour.
export const ROB_SHOTS = {
  rSpark: {r: 4, life: 6, color: '#ffda72'},
  rShell: {r: 5, life: 6, color: '#94baff'},
  rCruise: {r: 4, life: 5, color: '#ffa2ff'},
} as const;

export const ROB_GUNS = ['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'] as const;

// Effect colours (bursts and rings).
export const ROB_FX = {
  rescue: '#a9fff4', convert: '#ff76cd', restore: '#afffdb', lost: '#f5bc72', zap: '#ff8860', bounce: '#87bdff',
  block: '#7bff9e', shotDown: '#fff2bd', emp: '#9efffb', waveClear: '#9fffda', roomClear: '#acfff3',
  death: '#b2fff6', savedText: '#b6fff1', freeText: '#aaffde', lostText: '#ff8476',
} as const;

// Sprite rows (legacy R_ART) and their palette. Spheroid, Quark and Electrode are drawn from rectangles.
export const ROB_ART: Readonly<Record<string, readonly string[]>> = {
  rGrunt: ['....yyyy....', '...yyyyyy...', '...ykkyky...', '....yyyy....', '.rrrrrrrrrr.', 'rrrRRRRRRrrr',
    'yy.RRyyRR.yy', 'yy.RRRRRR.yy', '...rrrrrr...', '...rr..rr...', '...rr..rr...', '..rr....rr..', '..rr....rr..',
    '..ww....ww..'],
  rHulk: ['.....ffff.....', '....ffffff....', '....fkkfkf....', '.....ffff.....', '..gggggggggg..', '.ggGGGGGGGGgg.',
    'gggGGGggGGGggg', 'gg.GGGggGGG.gg', 'gg.GGGGGGGG.gg', 'ff.gggggggg.ff', '...gggggggg...', '...ggg..ggg...',
    '...ggg..ggg...', '...ggg..ggg...', '..GGGG..GGGG..', '..kkkk..kkkk..'],
  rBrain: ['....pppppp....', '..pPPpPPpPPp..', '.pPPppPPppPPp.', 'pPPpPPppPPpPPp', 'pPpPpPPpPpPPpp', 'pPPpPPpPPppPPp',
    '.pPwwPPwwPPp..', '...ppPPPPpp...', '.....gggg.....', '...gGggggGg...', '...gGgkkgGg...', '....gggggg....',
    '....gg..gg....', '...gg....gg...', '...ww....ww...'],
  rEnforcer: ['......y......', '.....yyy.....', '.....yyy.....', '....ywywy....', '....yykyy....', '...yyyyyyy...',
    '..yyyyyyyyy..', '.yyyyyyyyyyy.', '..kkkwwwkkk..', '....rrrrr....', '.....rrr.....', '......r......'],
  rProg: ['....rrrr....', '...rffffr...', '...frkkff...', '....ffff....', '..rrrrrrrr..', '.rrrwwwwrrr.', 'ff.rrkkrr.ff',
    'ff.rrrrrr.ff', '...rrrrrr...', '...yy..yy...', '...yy..yy...', '..yy....yy..', '..kk....kk..'],
  rTank: ['..bbbbbbbb..', '.bBBBBBBBBb.', 'bbBBwwwwBBbb', 'bbBBkkkkBBbb', 'bbBBwwwwBBbb', 'bbBBBBBBBBbb', 'bbBBBBBBBBbb',
    'kkbbbbbbbbkk', 'kkkkkkkkkkkk', 'kk..kkkk..kk'],
};

export const ROB_PALETTE: Readonly<Record<string, string>> = {
  y: '#ffd477', k: '#08090f', r: '#ff5048', R: '#e82d35', w: '#fff6d7', g: '#3cff68', G: '#c2ff88', f: '#e6e5c0',
  p: '#a548e4', P: '#e4a6ff', b: '#477cef', B: '#99bcff',
};

export const ROB_ART_SCALE: Readonly<Record<string, number>> = {rHulk: 2.35, rBrain: 2.15, rTank: 2.5};
export const ROB_HUMAN_COLORS = ['#66e6ff', '#ffb4da', '#ffe36a'] as const;

// Player-facing text.
export const ROB_TEXT = {
  charged: 'RESCUE POWER / EMP CHARGED / OVERDRIVE',
  full: 'RESCUE POWER / EMP FULL +$2,000 / OVERDRIVE',
  converted: 'HUMAN CONVERTED / DESTROY THE PROG TO FREE THEM',
  lost: 'HUMAN LOST / PUSH HULKS AWAY FROM PEOPLE',
  emp: 'EMP / SHOTS CLEARED / MACHINES STOPPED',
  waveClear: 'WAVE CLEAR / RESCUE THE REMAINING HUMANS',
  returned: 'HUMANITY SURVIVES / USE AN OPEN EXIT',
  takeGift: 'TAKE ONE GIFT', useExit: 'USE AN OPEN EXIT',
  weapon: 'PULSE RIFLE',
  prompt: 'T / Y: EMP · TOUCH HUMANS TO RESCUE',
} as const;

// Cash paid when a rescue charge completes while the EMP stock is already full.
export const ROB_FULL_BONUS = 2000;

export const ROB_ENTRY: RoomEntry = {
  id: 'robotron', name: 'ROBOTRON / LAST HUMAN', short: 'ROBOTRON', tier: 3, theme: 'robotron', kind: 'themed',
  color: '#ffac88', map: [135, 425], links: [], parent: null, secret: 'sanctuary',
  challenge: 'Five full-screen robot waves. Touch humans to rescue them. Push indestructible Hulks away. Destroy ' +
    'factories and Brains. Shoot down enemy shots. T uses a rescue-powered EMP. Clear killable robots, then use the ' +
    'safe rescue window.',
  spawn: 'Grunts, Hulks, Spheroids, Enforcers, Brains, Progs, Quarks, Tanks, and electrodes',
  gun: 'rapid', doors: [0, 1, 2, 3], count: 5, vehicles: {}, hazard: null,
  rule: {maxHits: 0, seconds: 0,
    clue: 'Rescue all 37 humans across five waves: none lost, missed or converted; no hits, wipes or EMP.'},
};

export const ROB_SANCTUARY: RoomEntry = {
  id: 'sanctuary', name: 'THE HUMAN SANCTUARY', short: 'SANCTUARY', tier: 0, theme: 'vault', kind: 'lounge',
  color: '#b0f8de', map: [0, 0], links: [], parent: 'robotron', secret: null,
  challenge: 'A safe shelter for the rescued humans. Take the supplies and prizes. There is no timer. Return through ' +
    'the marked door.',
  spawn: 'No enemies / 18 prizes / extra life, shield, and invulnerability',
  gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const ROB_GUIDE: RoomGuide = {
  title: 'LAST HUMAN', subtitle: 'Human rescue + five waves',
  intro: 'Save the humans. Keep moving through five waves of robots.',
  sections: [
    {heading: 'SAVE THE HUMANS', lines: ['Touch a human to rescue them. Do not let the robots reach them first.']},
    {heading: 'CHARGE THE EMP',
      lines: ['Rescues charge the EMP. Use it to clear nearby threats when the room becomes crowded.']},
    {heading: 'SURVIVE FIVE WAVES',
      lines: ['Move and fire in different directions. Keep a route open as new enemies enter.']},
  ],
  controls: [
    ['T, gamepad Y, or the EMP button', 'Use an EMP'],
    ['Touch a human', 'Rescue them'],
    ['Move and fire', 'The normal controls'],
    ['Perks', 'Starting perks are disabled in themed rooms; earned sponsor stats stay active.'],
  ],
  practiceLabel: 'START PRACTICE',
};

export const ROB_RULE_CARD: RuleCard = {
  title: 'SAVE THE HUMANS',
  lines: ['Touch humans before robots reach them.', 'Rescues charge your T: EMP.', 'Clear 5 waves. Hulks cannot be killed.'],
  tip: 'Shoot Hulks to push them away from people.',
};

// Practice starts (also Dev Mode's room shortcuts). An id 'waveN' starts at wave N; only the full run from wave 1
// can open the secret room.
export const ROB_PRACTICE: readonly PracticeLoadout[] = [
  {id: 'standard', label: 'BREAKOUT', detail: 'All five waves with the pulse rifle', health: 5, weapon: 'blaster'},
  {id: 'wave3', label: 'BRAIN DRAIN', detail: 'Starts at wave 3: Brains convert humans', health: 5, weapon: 'blaster'},
  {id: 'wave5', label: 'LAST HUMAN', detail: 'Starts at wave 5: every machine is active', health: 5,
    weapon: 'blaster'},
];

// Dev Mode group headings and notes, by group id.
export const ROB_GROUPS = {
  robQuick: ['Last Human / room tests',
    'Five full-screen waves. Save humans by touch. Hulks and electrodes do not block a wave clear.'],
  robRescue: ['Human rescue + conversion', 'Player fire is safe for humans. Hulks crush humans. Brains convert them. ' +
    'Destroy the converted enemy or use EMP to free them.'],
  robPower: ['Rescue EMP + pulse rifle',
    'EMP charges are shared in co-op. Each full rescue charge also starts a short overdrive for any gun.'],
  robMachines: ['Factories + enemy fire',
    'Per-type health, speed, score, and fire multipliers are in the Enemies section.'],
  robEffects: ['Pixel effects', 'Reduced screen effects keep fewer fragments and disable the outer glow.'],
} as const;

// Tuning declarations (Dev Mode tab "Robotron / Rescue"), read through robotron-tuning.ts as rob.<name>.
const QUICK = {tab: 'robotron', group: ROB_GROUPS.robQuick[0]} as const;
const RESCUE = {tab: 'robotron', group: ROB_GROUPS.robRescue[0]} as const;
const POWER = {tab: 'robotron', group: ROB_GROUPS.robPower[0]} as const;
const MACHINES = {tab: 'robotron', group: ROB_GROUPS.robMachines[0]} as const;
const EFFECTS = {tab: 'robotron', group: ROB_GROUPS.robEffects[0]} as const;
const WAVE_CHOICES = {'1': '1 / BREAKOUT', '2': '2 / THE ROBOT FACTORY', '3': '3 / BRAIN DRAIN', '4': '4 / RICOCHET', '5': '5 / LAST HUMAN'};

export const ROB_TUNING_SPECS = {
  startWave: {type: 'select', def: '1', options: WAVE_CHOICES, label: 'Start wave', ...QUICK, when: 'Next room', help: ROB_GROUPS.robQuick[1]},
  waveSize: {type: 'num', def: 1, min: 0.1, max: 2.5, step: 0.1, unit: '×', label: 'Robot formation size', ...QUICK, when: 'Next wave'},
  humans: {type: 'num', def: 1, min: 0, max: 3, step: 0.1, unit: '×', label: 'Human count', ...QUICK, when: 'Next wave'},
  enemyCap: {type: 'num', def: 110, min: 10, max: 140, step: 1, unit: 'enemies', label: 'Maximum enemies', ...QUICK, when: 'New spawn'},
  loopWave: {type: 'check', def: false, label: 'Repeat the same wave', ...QUICK, when: 'Wave end'},
  spawnWarning: {type: 'num', def: 1.2, min: 0.6, max: 5, step: 0.1, unit: 's', label: 'Spawn warning', ...QUICK, when: 'Next wave'},
  safeRadius: {type: 'num', def: 145, min: 90, max: 220, step: 5, unit: 'px', label: 'Clear space around players', ...QUICK, when: 'New formation'},
  rescueWindow: {type: 'num', def: 6, min: 1, max: 30, step: 0.5, unit: 's', label: 'Safe rescue time between waves', ...QUICK, when: 'Next clear'},
  rescueValue: {type: 'num', def: 1000, min: 0, max: 10000, step: 100, unit: 'cash', label: 'Base rescue value', ...RESCUE, when: 'Next rescue',
    help: ROB_GROUPS.robRescue[1]},
  rescueRadius: {type: 'num', def: 25, min: 12, max: 100, step: 1, unit: 'px', label: 'Contact rescue distance', ...RESCUE},
  humanSpeed: {type: 'num', def: 21, min: 0, max: 100, step: 1, unit: 'px/s', label: 'Human movement speed', ...RESCUE},
  freezeHumans: {type: 'check', def: false, label: 'Stop human movement', ...RESCUE},
  humansVulnerable: {type: 'check', def: true, label: 'Hulks can kill humans', ...RESCUE},
  convertSeconds: {type: 'num', def: 2.8, min: 0.5, max: 15, step: 0.1, unit: 's', label: 'Time to convert a human', ...RESCUE},
  captureRange: {type: 'num', def: 78, min: 20, max: 180, step: 1, unit: 'px', label: 'Brain capture distance', ...RESCUE},
  waveBonus: {type: 'num', def: 1500, min: 0, max: 10000, step: 100, unit: 'cash', label: 'Wave clear base bonus', ...RESCUE, when: 'Next clear'},
  startEMP: {type: 'num', def: 1, min: 0, max: 5, step: 1, unit: 'charges', label: 'Starting EMP charges', ...POWER, when: 'Next room',
    help: ROB_GROUPS.robPower[1]},
  empCap: {type: 'num', def: 2, min: 1, max: 5, step: 1, unit: 'charges', label: 'Maximum EMP charges', ...POWER},
  rescuesPerEMP: {type: 'num', def: 3, min: 1, max: 10, step: 1, unit: 'humans', label: 'Rescues per EMP charge', ...POWER},
  empDamage: {type: 'num', def: 4, min: 0, max: 100, step: 1, unit: 'HP', label: 'EMP damage', ...POWER, when: 'Next use'},
  empStun: {type: 'num', def: 2, min: 0.1, max: 10, step: 0.1, unit: 's', label: 'EMP stun time', ...POWER, when: 'Next use'},
  overdriveSeconds: {type: 'num', def: 4, min: 0, max: 20, step: 0.5, unit: 's', label: 'Rescue overdrive duration', ...POWER, when: 'Next charge'},
  blasterInterval: {type: 'num', def: 0.11, min: 0.035, max: 1, step: 0.005, unit: 's', label: 'Pulse rifle fire interval', ...POWER, when: 'New shot'},
  blasterSpeed: {type: 'num', def: 760, min: 200, max: 1600, step: 10, unit: 'px/s', label: 'Pulse rifle shot speed', ...POWER, when: 'New shot'},
  blasterDamage: {type: 'num', def: 1.25, min: 0.1, max: 50, step: 0.05, unit: 'HP', label: 'Pulse rifle damage', ...POWER, when: 'New shot'},
  electrodes: {type: 'check', def: true, label: 'Include electrodes', ...MACHINES, when: 'Next wave',
    help: ROB_GROUPS.robMachines[1]},
  hulkPush: {type: 'num', def: 110, min: 0, max: 300, step: 5, unit: 'px/s', label: 'Hulk push per hit', ...MACHINES, when: 'Next hit'},
  factoryGap: {type: 'num', def: 4, min: 0.5, max: 30, step: 0.1, unit: 's', label: 'Time between factory spawns', ...MACHINES, when: 'Next spawn'},
  factoryLimit: {type: 'num', def: 4, min: 0, max: 10, step: 1, unit: 'enemies', label: 'Children per factory', ...MACHINES, when: 'Next spawn'},
  factoryRate: {type: 'num', def: 1, min: 0, max: 5, step: 0.1, unit: '×', label: 'Factory rate multiplier', ...MACHINES},
  fireRate: {type: 'num', def: 1, min: 0, max: 5, step: 0.1, unit: '×', label: 'Room enemy fire multiplier', ...MACHINES},
  enforcerFire: {type: 'num', def: 2.1, min: 0.3, max: 20, step: 0.1, unit: 's', label: 'Enforcer shot interval', ...MACHINES, when: 'Next attack'},
  brainFire: {type: 'num', def: 2.9, min: 0.3, max: 20, step: 0.1, unit: 's', label: 'Brain missile interval', ...MACHINES, when: 'Next attack'},
  tankFire: {type: 'num', def: 2.6, min: 0.3, max: 20, step: 0.1, unit: 's', label: 'Tank shot interval', ...MACHINES, when: 'Next attack'},
  sparkSpeed: {type: 'num', def: 175, min: 40, max: 500, step: 5, unit: 'px/s', label: 'Enforcer shot speed', ...MACHINES, when: 'New shot'},
  shellSpeed: {type: 'num', def: 150, min: 40, max: 500, step: 5, unit: 'px/s', label: 'Tank shell speed', ...MACHINES, when: 'New shot'},
  cruiseSpeed: {type: 'num', def: 126, min: 40, max: 400, step: 5, unit: 'px/s', label: 'Cruise missile speed', ...MACHINES, when: 'New shot'},
  cruiseTurn: {type: 'num', def: 1.7, min: 0, max: 6, step: 0.1, unit: 'rad/s', label: 'Cruise missile turn speed', ...MACHINES},
  shellBounces: {type: 'num', def: 3, min: 0, max: 10, step: 1, unit: 'bounces', label: 'Tank shell bounces', ...MACHINES},
  supplyGap: {type: 'num', def: 15, min: 3, max: 60, step: 1, unit: 's', label: 'Time between supplies', ...MACHINES, when: 'Next supply'},
  particles: {type: 'num', def: 1, min: 0, max: 3, step: 0.1, unit: '×', label: 'Pixel burst amount', ...EFFECTS, when: 'Next burst',
    help: ROB_GROUPS.robEffects[1]},
  particleCap: {type: 'num', def: 650, min: 0, max: 1400, step: 25, unit: 'particles', label: 'Pixel fragment limit', ...EFFECTS, when: 'Next burst'},
  glow: {type: 'check', def: true, label: 'Small sprite glow', ...EFFECTS},
} as const;

export const ROB_GUN_SPEC = {
  gun: {type: 'select', def: 'rapid', label: 'First weapon supply', tab: 'rooms', group: 'ROBOTRON / LAST HUMAN', when: 'Restart room',
    options: {spread: 'Spread shot', rapid: 'Rapid fire', rocket: 'Rockets', laser: 'Laser', minigun: 'Minigun', flame: 'Flame thrower'}},
} as const;
