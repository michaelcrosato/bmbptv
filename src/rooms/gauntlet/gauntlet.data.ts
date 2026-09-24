// The Gauntlet (The Hollow Keep): every fixed number, place, colour and line of text the room uses. Plain values only.
// Ported from legacy/js/game.js 4621-5161 and 7589-7703 (see .agent/reference/gauntlet.md).
import type {RoomEntry} from '../../content/content-api.ts';
import type {PracticeLoadout, RoomGuide, RuleCard} from '../../sim/sim-api.ts';
import type {TuningSpec} from '../../tuning/tuning-api.ts';

// [hp, speed, radius, score value] per dungeon enemy type.
export const GNT_SPECS = {
  gGrunt: [2, 61, 11, 160], gGhost: [1, 76, 10, 130], gDemon: [3, 49, 12, 320], gLobber: [3, 42, 12, 360],
  gSorcerer: [4, 55, 12, 450], gDeath: [20, 65, 13, 1200], gGenerator: [24, 0, 18, 1000], gWarden: [850, 55, 27, 8500],
} as const;

export const GNT_NAMES = {
  gGrunt: 'Dungeon grunt', gGhost: 'Restless ghost', gDemon: 'Ember demon', gLobber: 'Bone lobber',
  gSorcerer: 'Veiled sorcerer', gDeath: 'Death', gGenerator: 'Monster generator', gWarden: 'The Hollow King',
} as const;

// The four classes. desc leaves out the vitality number: code adds it, so it follows the vitality tuning.
export const GNT_HERO_IDS = ['warrior', 'valkyrie', 'wizard', 'elf'] as const;
export const GNT_HEROES = {
  warrior: {name: 'WARRIOR', weapon: 'THROWN AXES', color: '#f3b564', hp: 120, speed: 0.95, rate: 0.27, damage: 3.1,
    shotSpeed: 445, shot: 'gaxe', r: 6, spread: [0], pierce: false, splash: false,
    desc: 'Heavy axes. Strong single hits.', perk: 'Most vitality'},
  valkyrie: {name: 'VALKYRIE', weapon: 'PIERCING SPEARS', color: '#9be9ee', hp: 100, speed: 1, rate: 0.22, damage: 1.9,
    shotSpeed: 650, shot: 'gspear', r: 4, spread: [0], pierce: true, splash: false,
    desc: 'Spears pass through enemies.', perk: 'Pierces'},
  wizard: {name: 'WIZARD', weapon: 'ARCANE BOLTS', color: '#b59dff', hp: 90, speed: 1, rate: 0.23, damage: 1.9,
    shotSpeed: 430, shot: 'gbolt', r: 4, spread: [0], pierce: false, splash: true,
    desc: 'Bolts burst on impact.', perk: 'Splash'},
  elf: {name: 'ELF', weapon: 'TWIN ARROWS', color: '#b8e685', hp: 90, speed: 1.16, rate: 0.16, damage: 1,
    shotSpeed: 740, shot: 'garrow', r: 4, spread: [-0.045, 0.045], pierce: false, splash: false,
    desc: 'Two fast arrows per shot. Fast movement.', perk: 'Fastest'},
} as const;

// The keep. Walls and gates are {x, y, w, h}; the outer stone is solid except the four door openings.
// The two upper pillars stand 32 units further out than in the legacy keep (x 288 and 640): the old 16-unit gap
// in front of the side gates fitted nothing that walks, so opening them did nothing. Now heroes and monsters use
// them once the King wakes; the King himself (radius 27) still cannot.
export const GNT_WALLS = [
  {x: 256, y: 144, w: 32, h: 96}, {x: 288, y: 320, w: 32, h: 80},
  {x: 672, y: 144, w: 32, h: 96}, {x: 640, y: 320, w: 32, h: 80},
  {x: 336, y: 80, w: 112, h: 32}, {x: 512, y: 80, w: 112, h: 32},
  {x: 336, y: 112, w: 32, h: 64}, {x: 336, y: 240, w: 32, h: 64},
  {x: 592, y: 112, w: 32, h: 64}, {x: 592, y: 240, w: 32, h: 64},
  {x: 368, y: 272, w: 80, h: 32}, {x: 512, y: 272, w: 80, h: 32},
  {x: 112, y: 272, w: 112, h: 24}, {x: 736, y: 272, w: 112, h: 24},
] as const;
export const GNT_OUTER_WALLS = [
  {x: 0, y: 0, w: 440, h: 64}, {x: 520, y: 0, w: 440, h: 64},
  {x: 0, y: 494, w: 440, h: 66}, {x: 520, y: 494, w: 440, h: 66},
  {x: 0, y: 64, w: 56, h: 176}, {x: 0, y: 320, w: 56, h: 174},
  {x: 904, y: 64, w: 56, h: 176}, {x: 904, y: 320, w: 56, h: 174},
] as const;
// The outer stonework as drawn: the band inside the solid pieces above, open at the four doors.
export const GNT_STONE_ART = [
  {x: 24, y: 24, w: 416, h: 40}, {x: 520, y: 24, w: 416, h: 40}, {x: 24, y: 494, w: 416, h: 40},
  {x: 520, y: 494, w: 416, h: 40}, {x: 24, y: 64, w: 32, h: 176}, {x: 24, y: 320, w: 32, h: 174},
  {x: 904, y: 64, w: 32, h: 176}, {x: 904, y: 320, w: 32, h: 174},
] as const;
// Door arches (N, E, S, W): centre and turn; exit rings sit inside the openings.
export const GNT_ARCHES = [[480, 16, 0], [954, 280, 1.5707963267948966], [480, 544, 3.141592653589793],
  [6, 280, -1.5707963267948966]] as const;
export const GNT_EXIT_POINTS = [{x: 480, y: 46}, {x: 914, y: 280}, {x: 480, y: 514}, {x: 46, y: 280}] as const;
export const GNT_GATES = [
  {x: 448, y: 272, w: 64, h: 32, key: 'gate'}, {x: 336, y: 176, w: 32, h: 64, key: 'flanks'},
  {x: 592, y: 176, w: 32, h: 64, key: 'flanks'}, {x: 448, y: 80, w: 64, h: 32, key: 'crown'},
] as const;
export const GNT_GATE_SPOT = {x: 480, y: 323, reach: 42} as const;

// Generator sources: position, what they summon, whether they drop a key.
export const GNT_SOURCES = [
  {x: 176, y: 176, type: 'gGhost', key: false, guard: 'gGhost'},
  {x: 176, y: 384, type: 'gGrunt', key: true, guard: 'gGrunt'},
  {x: 784, y: 176, type: 'gDemon', key: false, guard: 'gSorcerer'},
  {x: 784, y: 384, type: 'gLobber', key: true, guard: 'gLobber'},
] as const;
export const GNT_TORCHES = [[80, 96], [272, 128], [320, 256], [688, 128], [880, 96], [272, 416], [688, 416],
  [400, 116], [560, 116], [80, 458], [880, 458]] as const;
export const GNT_TELEPORTS = [{x: 112, y: 128, to: 1, label: 'I'}, {x: 848, y: 432, to: 0, label: 'II'}] as const;
export const GNT_TRAPS = [{x: 232, y: 264, w: 48, h: 32}, {x: 680, y: 264, w: 48, h: 32},
  {x: 440, y: 336, w: 80, h: 24}] as const;
export const GNT_TRAP_TIMING = {stagger: 1.75, warn: 1.8, active: 0.8} as const;
export const GNT_RESPAWNS = [[480, 420], [100, 350], [860, 350], [240, 350], [720, 350]] as const;
export const GNT_KING_SPOT = {x: 480, y: 180} as const;
export const GNT_ENTRY_SPOTS = [[480, 150], [870, 280], [480, 470], [90, 280]] as const;

// What lies on the floor at the start.
export const GNT_START = {
  players: {x: 480, y: 454, gap: 26},
  food: [[240, 176], [720, 176], [240, 368], [720, 368], [480, 224]],
  chests: [[112, 224], [240, 432], [720, 432], [848, 224]],
  potions: [[432, 360], [528, 360]],
  star: [480, 136], gun: {type: 'spread', x: 480, y: 392, ttl: 40},
  bossFood: [[240, 368], [720, 368]], bossPlayer: [480, 376],
} as const;
export const GNT_PICKUPS = ['gKey', 'gPotion', 'gFood', 'gChest'] as const;
export const GNT_GUNS = ['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'] as const;

// Colours the simulation sends with its effects (bursts, sparks, floating text).
export const GNT_COLORS = {
  ghost: '#a2e6d5', demon: '#ffac68', arcane: '#b996ff', generator: '#82ddbb', other: '#d0b592',
  genSpawn: '#93cdb0', king: '#c8a4ff', kingPhase: '#d6b5ff', kingCharge: '#f0b46f', kingImmune: '#e8d2ff',
  gold: '#efce87', key: '#e8c778', potion: '#b69cff', food: '#bbdf93', chest: '#f5cd6e', foodLost: '#cd9a59',
  foodLostText: '#ecb784', hurt: '#f2b883', hurtText: '#ffaaa0', purge: '#c6a3ff', purgeText: '#d5c3ff',
  findPotion: '#b7a1df', teleport: '#b99cf5', sorcererJump: '#b8a2ff', deathTip: '#d8b6ff', deathSpark: '#bca4e9',
  gateTip: '#f2cf7e', genDown: '#bcf2c3', attack: '#ffc28a', wall: '#e9c584', magic: '#b59dff', debris: '#e4c98f',
  spent: '#ffd766',
} as const;

export const GNT_TEXT = {
  start: ['THE GAUNTLET', 'Destroy four generators. Take two keys to the gold gate. Defeat the Hollow King.',
    '4 GENERATORS / 2 KEYS / 1 KING'],
  gate: ['THE GOLD GATE IS OPEN', 'Destroy all four generators to break the royal ward.', 'ENTER THE INNER KEEP'],
  king: ['THE HOLLOW KING', 'The side gates are open. Move away from the marked attacks.', 'PHASE 1 / THE CROWN AWAKES'],
  phase2: ['THE HOLLOW KING / 2', 'THE CURSE SPREADS', 'DODGE THE RUNE MARKS'],
  phase3: ['THE HOLLOW KING / 3', 'THE LAST CROWN', 'DODGE THE CHARGE'],
  death: ['DEATH WALKS THE KEEP', 'Normal shots do not harm Death. Use a potion.', 'T / POTION'],
  crown: ['THE CROWN IS BROKEN', 'The dungeon is clear. Take a sponsor gift, then choose your exit.',
    'THE GAUNTLET / CONQUERED'],
  sealsDone: 'All generators destroyed. Take two keys to the gold gate.',
  sealsDoneGate: 'All generators destroyed. The Hollow King stirs.',
} as const;

// The class choice screen.
export const GNT_CHOICE = {eyebrow: 'THE GAUNTLET / CLASS SELECT', title: 'CHOOSE YOUR CLASS', seconds: 10} as const;

export const GNT_ENTRY: RoomEntry = {
  id: 'gauntlet', name: 'THE GAUNTLET', short: 'GAUNTLET', tier: 3, theme: 'gauntlet', kind: 'themed',
  color: '#d3c58c', map: [135, 334], links: [[0, 'last'], [1, 'geometry']], parent: null, secret: 'relicvault',
  challenge: 'Choose one of four classes. Destroy four generators, open the gold gate, and defeat the three-phase ' +
    'Hollow King.',
  spawn: 'Ghosts, grunts, demons, lobbers, sorcerers, Death, and the Hollow King',
  gun: 'spread', doors: [0, 1, 2, 3], count: 4, vehicles: {}, hazard: null,
  rule: {maxHits: 0, seconds: 150,
    clue: 'Defeat the King in 150s with all 4 chests, no hits, wipes, potions or destroyed food.'},
};

export const GNT_RELIC_VAULT: RoomEntry = {
  id: 'relicvault', name: 'THE RELIC VAULT', short: 'RELIC VAULT', tier: 0, theme: 'vault', kind: 'secretBonus',
  color: '#e7d29e', map: [0, 0], links: [], parent: 'gauntlet', secret: null,
  challenge: 'The hidden royal treasury. Collect the gold before the 12-second timer ends.',
  spawn: 'No enemies / timed relic treasury', gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

export const GNT_GUIDE: RoomGuide = {
  title: 'THE GAUNTLET', subtitle: 'Dungeon + class choice',
  intro: 'Enter the Hollow Keep. Choose a class, break the seals, and defeat the Hollow King.',
  sections: [
    {heading: 'CHOOSE A CLASS', lines: ['Select one of four classes before combat. The class selection screen ' +
      'shows each weapon and ability.', 'WARRIOR: thrown axes, the most vitality.', 'VALKYRIE: spears that pierce.',
      'WIZARD: bolts that burst on impact.', 'ELF: twin arrows and the fastest feet.']},
    {heading: 'OPEN THE KEEP', lines: ['Destroy four generators. Collect the keys and open the gold gate.',
      'Food restores vitality, but shots can destroy it.']},
    {heading: 'DEFEAT THE KING', lines: ['Break all four seals to wake the King. Survive his three phases.',
      'Normal shots cannot hurt Death: use a potion.']},
  ],
  controls: [
    ['T / GAMEPAD Y / POTION', 'Use a potion: it clears nearby monsters, shots and marks, through walls.'],
    ['PURPLE PADS', 'Teleport between pads I and II. Step off before using one again.'],
    ['SPIKE PLATES', 'Glow before they strike.'],
    ['PERKS', 'Starting perks are disabled in themed rooms; earned sponsor stats stay active.'],
    ['SECRET', 'Open all four chests before the King falls, then win cleanly to unlock the Relic Vault.'],
  ],
  practiceLabel: 'START PRACTICE',
};

export const GNT_RULE_CARD: RuleCard = {
  title: 'BREAK THE DUNGEON',
  lines: ['Destroy 4 monster generators.', 'Take 2 keys to the gold gate.', 'T: potion. Save food for healing.'],
  tip: 'Death ignores normal shots. Use a potion.',
};

export const GNT_PRACTICE: readonly PracticeLoadout[] = [
  {id: 'standard', label: 'THE HOLLOW KEEP', detail: 'Generators, keys, the gold gate and the King', lives: 5,
    weapon: 'blaster'},
  {id: 'king', label: 'THE HOLLOW KING', detail: 'Start at the King: seals broken, gold gate open', lives: 5,
    weapon: 'blaster'},
];

const T = 'gauntlet';
const START = 'Dungeon tests', SOURCES = 'Monster generators', HEALTH = 'Vitality, food and potions';
const THREATS = 'Traps, Death and the King', VISUALS = 'Dungeon effects';
// Tuning declarations (keys gnt.<name>), fed to defineTuning in gauntlet-tuning.ts.
export const GNT_TUNING_SPECS = {
  hero: {type: 'select', def: 'warrior', label: 'Dungeon hero', tab: T, group: START, when: 'Next room / apply hero',
    options: {warrior: 'WARRIOR', valkyrie: 'VALKYRIE', wizard: 'WIZARD', elf: 'ELF'},
    help: 'A hero replaces the blaster only inside this room.'},
  startStage: {type: 'select', def: 'dungeon', label: 'Dungeon start point', tab: T, group: START,
    when: 'Restart room', options: {dungeon: 'Full dungeon', boss: 'Hollow King fight (no chests)'}},
  startPotions: {type: 'num', def: 1, min: 0, max: 8, step: 1, unit: 'potions', label: 'Starting potions', tab: T,
    group: START, when: 'Next room / loadout'},
  holdKing: {type: 'check', def: false, label: 'Do not let the Hollow King die', tab: T, group: START, when: 'Live'},
  skipClassChoice: {type: 'check', def: false, label: 'Skip class choice in Dev tests', tab: T, group: START,
    when: 'Next room'},
  generators: {type: 'check', def: true, label: 'Generators can spawn monsters', tab: T, group: SOURCES, when: 'Live',
    help: 'These control generator output, not a timed wave. Individual health and speed are in Enemies.'},
  genInterval: {type: 'num', def: 3.2, min: 0.2, max: 30, step: 0.1, unit: 's', label: 'Time between spawn groups',
    tab: T, group: SOURCES, when: 'Next group'},
  genBurst: {type: 'num', def: 2, min: 1, max: 10, step: 1, unit: 'monsters', label: 'Monsters per spawn group',
    tab: T, group: SOURCES, when: 'Next group'},
  cap: {type: 'num', def: 65, min: 8, max: 120, step: 1, unit: 'enemies', label: 'Maximum dungeon enemies', tab: T,
    group: SOURCES, when: 'Next spawn'},
  mix: {type: 'select', def: 'original', label: 'Generator monster mix', tab: T, group: SOURCES, when: 'Next spawn',
    options: {original: 'Use each generator type', gGrunt: 'Dungeon grunt', gGhost: 'Restless ghost',
      gDemon: 'Ember demon', gLobber: 'Bone lobber', gSorcerer: 'Veiled sorcerer'}},
  supply: {type: 'num', def: 14, min: 1, max: 120, step: 0.5, unit: 's', label: 'Time between weapon supplies', tab: T,
    group: SOURCES, when: 'Next supply'},
  vitalityScale: {type: 'num', def: 1, min: 0.25, max: 5, step: 0.1, unit: '×', label: 'Hero vitality multiplier',
    tab: T, group: HEALTH, when: 'Next room / apply hero',
    help: 'A hit removes vitality in this room. Zero vitality costs one normal life. Invulnerability still blocks it.'},
  damageTaken: {type: 'num', def: 1, min: 0, max: 5, step: 0.1, unit: '×', label: 'Damage taken multiplier', tab: T,
    group: HEALTH, when: 'Next hit'},
  hitGrace: {type: 'num', def: 0.65, min: 0.1, max: 4, step: 0.05, unit: 's', label: 'Protection after a vitality hit',
    tab: T, group: HEALTH, when: 'Next hit'},
  drain: {type: 'num', def: 0.35, min: 0, max: 5, step: 0.05, unit: 'HP/s', label: 'Vitality drain per second', tab: T,
    group: HEALTH, when: 'Live', help: 'Drain alone cannot kill. It stops during protection and after combat.'},
  foodHeal: {type: 'num', def: 40, min: 1, max: 500, step: 1, unit: 'HP', label: 'Vitality per food pickup', tab: T,
    group: HEALTH, when: 'Next pickup', help: 'Food stays on the floor while vitality is full.'},
  breakableFood: {type: 'check', def: true, label: 'Player shots can destroy food', tab: T, group: HEALTH,
    when: 'Live'},
  foodDrop: {type: 'num', def: 0.045, min: 0, max: 1, step: 0.005, label: 'Food drop chance', tab: T, group: HEALTH,
    when: 'Next kill'},
  potionDrop: {type: 'num', def: 0.025, min: 0, max: 1, step: 0.005, label: 'Potion drop chance', tab: T,
    group: HEALTH, when: 'Next kill'},
  potionCap: {type: 'num', def: 3, min: 1, max: 8, step: 1, unit: 'potions', label: 'Potion capacity', tab: T,
    group: HEALTH, when: 'Next pickup'},
  potionDamage: {type: 'num', def: 22, min: 1, max: 250, step: 1, unit: 'HP', label: 'Potion damage', tab: T,
    group: HEALTH, when: 'Next use', help: 'Death is removed by a potion regardless of this value.'},
  potionRadius: {type: 'num', def: 300, min: 50, max: 1000, step: 10, unit: 'units', label: 'Potion range', tab: T,
    group: HEALTH, when: 'Next use'},
  chestValue: {type: 'num', def: 2500, min: 0, max: 50000, step: 100, unit: 'cash', label: 'Cash per treasure chest',
    tab: T, group: HEALTH, when: 'Next chest'},
  traps: {type: 'check', def: true, label: 'Enable spike traps', tab: T, group: THREATS, when: 'Live',
    help: 'Existing attacks remain when a control is disabled.'},
  trapCycle: {type: 'num', def: 5.6, min: 2, max: 20, step: 0.1, unit: 's', label: 'Spike trap cycle', tab: T,
    group: THREATS, when: 'Live'},
  teleports: {type: 'check', def: true, label: 'Enable floor teleport pads', tab: T, group: THREATS, when: 'Live'},
  reaper: {type: 'check', def: true, label: 'Death can enter the dungeon', tab: T, group: THREATS, when: 'Live'},
  reaperGap: {type: 'num', def: 36, min: 5, max: 120, step: 1, unit: 's', label: 'Time between Death checks', tab: T,
    group: THREATS, when: 'Next arrival'},
  lobWarning: {type: 'num', def: 1.3, min: 0.4, max: 4, step: 0.1, unit: 's', label: 'Lobbed attack warning time',
    tab: T, group: THREATS, when: 'New attack'},
  lobRadius: {type: 'num', def: 33, min: 10, max: 90, step: 1, unit: 'units', label: 'Lobbed attack radius', tab: T,
    group: THREATS, when: 'New attack'},
  teleportGap: {type: 'num', def: 8, min: 1, max: 30, step: 0.5, unit: 's', label: 'Sorcerer teleport interval',
    tab: T, group: THREATS, when: 'Next teleport'},
  kingAttack: {type: 'num', def: 1.9, min: 0.5, max: 12, step: 0.1, unit: 's', label: 'King attack interval', tab: T,
    group: THREATS, when: 'Next attack'},
  kingAdds: {type: 'check', def: true, label: 'King can summon monsters', tab: T, group: THREATS, when: 'Live'},
  kingCharge: {type: 'check', def: true, label: 'King can charge in phase 3', tab: T, group: THREATS, when: 'Live'},
  kingSummonGap: {type: 'num', def: 7, min: 2, max: 30, step: 0.5, unit: 's', label: 'King reinforcement interval',
    tab: T, group: THREATS, when: 'Next summon'},
  particles: {type: 'num', def: 1, min: 0, max: 3, step: 0.1, unit: '×', label: 'Dungeon particle count multiplier',
    tab: T, group: VISUALS, when: 'Next burst', help: 'Particles do not change combat.'},
} as const satisfies Record<string, TuningSpec>;
