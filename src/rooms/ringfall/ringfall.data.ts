// Ringfall's data: enemy specs and colours, the ten guns, the fixed layout (cover, relays, Marines, racks), squads,
// the catalogue rows, guide, rule card, practice loadouts, room keys, tuning declarations, sound recipes and the art's
// polygon rows; the words are in ringfall.lines.data.ts. Plain values only. Ported from legacy/js/game.js 5766-6295.
// lines-ok-file: the strings left here are ids, colours, the relays' state names, Dev Mode choices and tuning labels.
import type {RoomEntry} from '../../content/content-api.ts';
import type {PracticeLoadout, RoomKey, RuleCard} from '../../sim/sim-api.ts';

// Enemy stats [hp, speed, radius, score] (legacy H_SPECS, 5768), dev names and body colours (5769-5770).
export const RING_SPECS = {
  rfGrunt: [6, 62, 10, 180], rfElite: [18, 90, 13, 700], rfJackal: [9, 65, 12, 450], rfSniper: [8, 63, 11, 650],
  rfHunter: [90, 46, 24, 2500], rfStalker: [16, 110, 12, 850], rfZealot: [210, 90, 20, 15000],
} as const;
// Enemy names for Dev Mode's spawn list.
export const RING_NAMES = {
  rfGrunt: {id: 'enemy.rfgrunt.name'}, rfElite: {id: 'enemy.rfelite.name'}, rfJackal: {id: 'enemy.rfjackal.name'},
  rfSniper: {id: 'enemy.rfsniper.name'}, rfHunter: {id: 'enemy.rfhunter.name'}, rfStalker: {id: 'enemy.rfstalker.name'},
  rfZealot: {id: 'enemy.rfzealot.name'},
} as const;
export const RING_COLORS: Readonly<Record<string, string>> = {
  rfGrunt: '#d89757', rfElite: '#658df2', rfJackal: '#a4c99e', rfSniper: '#de97f7', rfHunter: '#4e85d9',
  rfStalker: '#a8bdce', rfZealot: '#e7bc69',
};

// The ten guns (legacy H_GUNS, 5771-5782; names room.ringfall.gun.<id>, short names .gun_short.<id>). rate: seconds
// between trigger pulls; life: projectile seconds.
export const RING_GUNS = {
  assault: {color: '#c3d7b8', rate: 0.092, damage: 1.7, speed: 930,
    mag: 32, reload: 1.65, spread: 0.065, life: 0.9, kind: 'kinetic'},
  battle: {color: '#e4d8b3', rate: 0.42, damage: 2.6, speed: 1150,
    mag: 36, reload: 2, spread: 0.012, life: 0.9, kind: 'precision'},
  magnum: {color: '#e8e1cd', rate: 0.34, damage: 6, speed: 1080, mag: 12,
    reload: 1.35, spread: 0.012, life: 0.85, kind: 'precision'},
  plasmaPistol: {color: '#93fb6b', rate: 0.15, damage: 1.8, speed: 510,
    mag: 100, reload: 2.3, spread: 0.01, life: 1.5, kind: 'plasma'},
  plasmaRifle: {color: '#77dfff', rate: 0.11, damage: 1.4, speed: 620,
    mag: 100, reload: 2.2, spread: 0.028, life: 1.3, kind: 'plasma'},
  needler: {color: '#f89feb', rate: 0.11, damage: 1, speed: 420, mag: 20,
    reload: 1.8, spread: 0.065, life: 1.7, kind: 'needle'},
  shotgun: {color: '#ebc193', rate: 0.82, damage: 2.5, speed: 920, mag: 6,
    reload: 2.1, spread: 0.24, life: 0.23, kind: 'kinetic'},
  sniper: {color: '#ccf1ed', rate: 0.95, damage: 18, speed: 2400,
    mag: 4, reload: 2.5, spread: 0, life: 0.6, kind: 'precision'},
  rocket: {color: '#ffc58b', rate: 0.9, damage: 34, speed: 460, mag: 2,
    reload: 2.7, spread: 0, life: 2, kind: 'rocket'},
  sword: {color: '#a1eaff', rate: 0.68, damage: 26, speed: 0, mag: 100,
    reload: 2.4, spread: 0, life: 0, kind: 'sword'},
} as const;

// The fixed layout (5805, 5819, 5824, 5849-5852). Cover boxes are centre and size.
export const RING_COVER = [
  {x: 270, y: 207, w: 82, h: 28}, {x: 690, y: 207, w: 82, h: 28}, {x: 270, y: 350, w: 66, h: 26},
  {x: 690, y: 350, w: 66, h: 26}, {x: 438, y: 270, w: 30, h: 72}, {x: 522, y: 270, w: 30, h: 72},
] as const;
export const RING_RELAYS = [
  {id: 'comms', name: 'COMMS', x: 157, y: 145, drop: 'sword'},
  {id: 'armory', name: 'ARMORY', x: 480, y: 135, drop: 'shield'},
  {id: 'shield', name: 'SHIELD', x: 803, y: 145, drop: 'sniper'},
] as const;
export const RING_MARINES = [{x: 134, y: 304, fireT: 1}, {x: 480, y: 324, fireT: 1.4}, {x: 826, y: 304, fireT: 1.8}];
export const RING_RACKS = [
  {x: 174, y: 413, gun: 'shotgun', locked: false}, {x: 334, y: 496, gun: 'battle', locked: false},
  {x: 626, y: 496, gun: 'sniper', locked: false}, {x: 786, y: 413, gun: 'needler', locked: false},
  {x: 480, y: 393, gun: 'assault', locked: false}, {x: 480, y: 187, gun: 'rocket', locked: true},
] as const;
export const RING_PAD = {x: 480, y: 300, drawn: 61} as const;
export const RING_START_SQUADS = [{x: 155, y: 140, kind: 'patrol'}, {x: 480, y: 120, kind: 'shield'},
  {x: 805, y: 140, kind: 'sniper'}] as const;
// Squad make-up (5847); the first Elite leads the squad.
export const RING_SQUADS = {
  patrol: ['rfElite', 'rfGrunt', 'rfGrunt', 'rfGrunt'],
  shield: ['rfElite', 'rfJackal', 'rfJackal', 'rfGrunt', 'rfGrunt'],
  sniper: ['rfElite', 'rfSniper', 'rfJackal', 'rfGrunt', 'rfGrunt'],
  sword: ['rfStalker', 'rfJackal', 'rfGrunt', 'rfGrunt'],
} as const;
// Field weapons dropped by the fallen (the Sniper now leaves its rifle too).
export const RING_LOOT: Readonly<Record<string, string>> = {
  rfStalker: 'sword', rfJackal: 'plasmaPistol', rfGrunt: 'needler', rfElite: 'plasmaRifle', rfSniper: 'sniper',
};
// Shared weapon pickups become field racks here (1219).
export const RING_PICKUP_GUNS: Readonly<Record<string, string>> = {
  blaster: 'assault', spread: 'shotgun', rapid: 'plasmaRifle', minigun: 'assault', laser: 'sniper', rocket: 'rocket',
  flame: 'needler',
};

// Colours of the floating words over enemies and the squad (the words are lines).
export const RING_FLOATS = {
  shieldDown: '#baf5ff', shieldBreak: '#b1f5ff', back: '#d8f2a7', combine: '#ffb9f7', panic: '#ffe6a1',
  marine: '#ffa8a0', med: '#b9e7a9',
} as const;
// Catalogue rows (5784-5785, 2416).
export const RING_ENTRY: RoomEntry = {
  id: 'ringfall', tier: 3, theme: 'ringfall', kind: 'themed', color: '#aaca8b', map: [565, 425], links: [[0, 'last'],
  [1, 'robotron']], parent: null, secret: 'reclaimer', gun: null, doors: [0, 1, 2, 3], count: 3, vehicles: {},
  hazard: null, rule: {maxHits: 3, seconds: 180},
};
export const RING_SECRET_ROOM: RoomEntry = {
  id: 'reclaimer', tier: 0, theme: 'vault', kind: 'lounge', color: '#c3e6a5', map: [0, 0], links: [],
  parent: 'ringfall', secret: null, gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

// The field guide (8237-8240), rule card (1513) and practice loadouts. A loadout id is '<gun>+<gun>' for any two
// of the ten guns; these are the presets the guide lists.
// The guide screen's controls, by their lines' ids (room.ringfall.guide.<id>, and <id>_text); the room builds it.
export const RING_GUIDE_CONTROLS = ['swap', 'grenade_type', 'grenade', 'melee', 'reload', 'take', 'touch', 'perks'] as const;
export const RING_RULE_CARD: RuleCard = {
  title: {id: 'room.ringfall.card.title'},
  lines: [{id: 'room.ringfall.card.step_1'}, {id: 'room.ringfall.card.step_2'}, {id: 'room.ringfall.card.step_3'}],
  tip: {id: 'room.ringfall.card.tip'},
};
export const RING_PRACTICE: readonly PracticeLoadout[] = [
  {id: 'assault+plasmaPistol', label: {id: 'room.ringfall.practice.standard'},
    detail: {id: 'room.ringfall.practice.standard_detail'}, health: 5, weapon: 'blaster'},
  {id: 'battle+plasmaPistol', label: {id: 'room.ringfall.practice.marksman'},
    detail: {id: 'room.ringfall.practice.marksman_detail'}, health: 5, weapon: 'blaster'},
  {id: 'assault+plasmaRifle', label: {id: 'room.ringfall.practice.breaker'},
    detail: {id: 'room.ringfall.practice.breaker_detail'}, health: 5, weapon: 'blaster'},
  {id: 'shotgun+sword', label: {id: 'room.ringfall.practice.close'}, detail: {id: 'room.ringfall.practice.close_detail'},
    health: 5, weapon: 'blaster'},
  {id: 'sniper+magnum', label: {id: 'room.ringfall.practice.long'}, detail: {id: 'room.ringfall.practice.long_detail'},
    health: 5, weapon: 'blaster'},
  {id: 'needler+plasmaRifle', label: {id: 'room.ringfall.practice.covenant'},
    detail: {id: 'room.ringfall.practice.covenant_detail'}, health: 5, weapon: 'blaster'},
  // Legacy let practice pick any two guns; with these two presets every gun can start the mission.
  {id: 'rocket+plasmaPistol', label: {id: 'room.ringfall.practice.heavy'},
    detail: {id: 'room.ringfall.practice.heavy_detail'}, health: 5, weapon: 'blaster'},
  {id: 'magnum+plasmaPistol', label: {id: 'room.ringfall.practice.sidearms'},
    detail: {id: 'room.ringfall.practice.sidearms_detail'}, health: 5, weapon: 'blaster'},
];
// Room keys, delivered as bits of the input frame's extra presses (labels: their touch buttons; the controls
// {key:reload}, {key:swap}, {key:grenade_type}, {key:melee} and {key:take} name them in lines). T (the room action;
// gamepad Y) throws a grenade.
export const RING_KEYS: readonly RoomKey[] = [
  {code: 'KeyR', bit: 0, label: {id: 'room.ringfall.key.reload'}, pad: 2},
  {code: 'KeyX', bit: 1, label: {id: 'room.ringfall.key.swap'}, pad: 4},
  {code: 'KeyG', bit: 2, label: {id: 'room.ringfall.key.grenade_type'}, pad: 12},
  {code: 'KeyF', bit: 3, label: {id: 'room.ringfall.key.melee'}, pad: 5},
  {code: 'KeyE', bit: 4, label: {id: 'room.ringfall.key.take'}, pad: 13},
];

// Tuning declarations: the legacy halo.* keys, now ringfall.* (Dev Mode tab "Ringfall", 6248-6260).
const tab = 'ringfall';
const mission = 'RINGFALL / mission test', armor = 'Spartan armor and equipment';
const squads = 'Squads, shields and weak points', boss = 'Silent Judgment and mission rules';
const rules = 'Plasma and Needler rules', display = 'Combat display';
export const RING_GUN_CHOICES = {assault: 'MA5 ASSAULT RIFLE', battle: 'BR55 BATTLE RIFLE', magnum: 'M6D MAGNUM',
  plasmaPistol: 'PLASMA PISTOL', plasmaRifle: 'PLASMA RIFLE', needler: 'NEEDLER', shotgun: 'M90 SHOTGUN',
  sniper: 'SRS99 SNIPER RIFLE', rocket: 'M41 SPNKR', sword: 'ENERGY SWORD'} as const;
export const RING_TUNING = {
  startStage: {type: 'select', def: 'relays', options: {relays: 'Three relays', hunters: 'Bonded Hunters',
    zealot: 'Silent Judgment', extract: 'Extraction'}, label: 'Starting stage', tab, group: mission, when: 'Next room',
  help: 'Select a stage and a two-weapon loadout. These weapons replace the normal room guns.'},
  primary: {type: 'select', def: 'assault', options: RING_GUN_CHOICES, label: 'Primary weapon', tab, group: mission,
    when: 'Next loadout'},
  secondary: {type: 'select', def: 'plasmaPistol', options: RING_GUN_CHOICES, label: 'Secondary weapon', tab,
    group: mission, when: 'Next loadout'},
  enemyCap: {type: 'num', def: 32, min: 8, max: 80, step: 1, unit: 'enemies', label: 'Maximum active enemies', tab,
    group: mission, when: 'Next spawn'},
  captureSeconds: {type: 'num', def: 4, min: 0.2, max: 30, step: 0.1, unit: 's', label: 'Relay capture time', tab,
    group: mission},
  evacSeconds: {type: 'num', def: 12, min: 1, max: 90, step: 1, unit: 's', label: 'Extraction hold time', tab,
    group: mission},
  fireRate: {type: 'num', def: 1, min: 0, max: 4, step: 0.1, unit: '×', label: 'Enemy attack frequency', tab,
    group: mission},
  incomingDamage: {type: 'num', def: 1, min: 0, max: 5, step: 0.1, unit: '×', label: 'Incoming damage', tab,
    group: mission},
  health: {type: 'num', def: 100, min: 10, max: 500, step: 5, unit: 'HP', label: 'Player health', tab, group: armor,
    when: 'Next loadout', help: 'A hit delays shield recharge. All existing invulnerability effects still block damage.'},
  shield: {type: 'num', def: 75, min: 10, max: 300, step: 5, unit: 'HP', label: 'Player energy shield', tab,
    group: armor},
  shieldDelay: {type: 'num', def: 4, min: 0.1, max: 20, step: 0.1, unit: 's', label: 'Shield recharge delay', tab,
    group: armor, when: 'Next hit'},
  shieldRate: {type: 'num', def: 24, min: 0, max: 150, step: 1, unit: 'HP/s', label: 'Shield recharge per second',
    tab, group: armor},
  reloadScale: {type: 'num', def: 1, min: 0.1, max: 4, step: 0.1, unit: '×', label: 'Reload time scale', tab,
    group: armor, when: 'Next reload'},
  frags: {type: 'num', def: 2, min: 0, max: 4, step: 1, unit: 'grenades', label: 'Starting frag grenades', tab,
    group: armor, when: 'Next loadout'},
  stickies: {type: 'num', def: 2, min: 0, max: 4, step: 1, unit: 'grenades', label: 'Starting plasma grenades', tab,
    group: armor, when: 'Next loadout'},
  grenadeFuse: {type: 'num', def: 1.6, min: 0.6, max: 5, step: 0.1, unit: 's', label: 'Player grenade fuse', tab,
    group: armor, when: 'Next throw'},
  grenadeRadius: {type: 'num', def: 86, min: 30, max: 180, step: 2, unit: 'units', label: 'Player grenade radius', tab,
    group: armor, when: 'Next throw'},
  fragDamage: {type: 'num', def: 28, min: 1, max: 100, step: 1, unit: 'HP', label: 'Frag blast damage', tab,
    group: armor},
  stickyDamage: {type: 'num', def: 40, min: 1, max: 150, step: 1, unit: 'HP', label: 'Plasma grenade damage', tab,
    group: armor},
  meleeDamage: {type: 'num', def: 12, min: 1, max: 100, step: 1, unit: 'HP', label: 'Melee damage', tab, group: armor},
  meleeReach: {type: 'num', def: 54, min: 20, max: 160, step: 2, unit: 'units', label: 'Melee reach', tab,
    group: armor},
  meleeCooldown: {type: 'num', def: 0.8, min: 0.2, max: 4, step: 0.05, unit: 's', label: 'Melee cooldown', tab,
    group: armor},
  swordReach: {type: 'num', def: 82, min: 30, max: 220, step: 2, unit: 'units', label: 'Sword reach', tab,
    group: armor},
  pickupRange: {type: 'num', def: 48, min: 20, max: 200, step: 2, unit: 'units', label: 'Weapon pickup range', tab,
    group: armor},
  rackCooldown: {type: 'num', def: 15, min: 0, max: 90, step: 1, unit: 's', label: 'Weapon rack refill cooldown',
    tab, group: armor},
  eliteShield: {type: 'num', def: 20, min: 0, max: 100, step: 1, unit: 'HP', label: 'Elite shield health', tab,
    group: squads, when: 'New spawn', help: 'Health, speed, radius and score are also in the per-type enemy editor.'},
  jackalShield: {type: 'num', def: 28, min: 0, max: 150, step: 1, unit: 'HP', label: 'Jackal shield health', tab,
    group: squads, when: 'New spawn'},
  stalkerShield: {type: 'num', def: 12, min: 0, max: 100, step: 1, unit: 'HP', label: 'Stalker shield health', tab,
    group: squads, when: 'New spawn'},
  eliteRetreat: {type: 'check', def: true, label: 'Elites retreat when shields break', tab, group: squads},
  eliteDodge: {type: 'check', def: true, label: 'Elites evade shots and grenades', tab, group: squads},
  dodgeGap: {type: 'num', def: 2.4, min: 0.5, max: 10, step: 0.1, unit: 's', label: 'Time between evasive moves', tab,
    group: squads, when: 'Next dodge'},
  gruntPanic: {type: 'num', def: 4.5, min: 0, max: 20, step: 0.5, unit: 's', label: 'Panic after leader death', tab,
    group: squads, when: 'Leader death'},
  enemyRegen: {type: 'check', def: true, label: 'Elite shield recharge', tab, group: squads},
  enemyRegenDelay: {type: 'num', def: 4.2, min: 0.5, max: 20, step: 0.1, unit: 's', label: 'Enemy shield recharge delay',
    tab, group: squads, when: 'Next hit'},
  enemyShieldRate: {type: 'num', def: 6, min: 0, max: 80, step: 1, unit: 'HP/s', label: 'Enemy shield recharge speed',
    tab, group: squads},
  plasmaShield: {type: 'num', def: 2.8, min: 0.1, max: 10, step: 0.1, unit: '×', label: 'Plasma damage against shields',
    tab, group: squads},
  kineticShield: {type: 'num', def: 0.7, min: 0.05, max: 3, step: 0.05, unit: '×',
    label: 'Ballistic damage against shields', tab, group: squads},
  precisionBonus: {type: 'num', def: 2, min: 1, max: 5, step: 0.1, unit: '×', label: 'Precision damage without shields',
    tab, group: squads},
  hunterArmor: {type: 'num', def: 0.12, min: 0.01, max: 1, step: 0.01, unit: '×', label: 'Hunter front damage scale',
    tab, group: squads},
  hunterWeakness: {type: 'num', def: 3.4, min: 1, max: 8, step: 0.1, unit: '×', label: 'Hunter back / recovery damage',
    tab, group: squads},
  hunterWarning: {type: 'num', def: 1.2, min: 0.4, max: 4, step: 0.1, unit: 's', label: 'Hunter attack warning', tab,
    group: squads},
  hunterGap: {type: 'num', def: 4.8, min: 1, max: 15, step: 0.1, unit: 's', label: 'Hunter fuel-rod interval', tab,
    group: squads},
  sniperWarning: {type: 'num', def: 1.25, min: 0.4, max: 4, step: 0.05, unit: 's', label: 'Sniper warning time', tab,
    group: squads},
  sniperGap: {type: 'num', def: 4.3, min: 1, max: 15, step: 0.1, unit: 's', label: 'Sniper shot interval', tab,
    group: squads},
  sniperSpeed: {type: 'num', def: 900, min: 250, max: 1600, step: 25, unit: 'units/s', label: 'Enemy beam speed', tab,
    group: squads},
  enemyGrenades: {type: 'check', def: true, label: 'Elite grenade attacks', tab, group: squads},
  enemyShotSpeed: {type: 'num', def: 1, min: 0.25, max: 3, step: 0.05, unit: '×', label: 'Enemy shot speed scale', tab,
    group: squads},
  swordDash: {type: 'num', def: 470, min: 150, max: 750, step: 10, unit: 'units/s',
    label: 'Enemy sword charge speed (Hunters use ×0.7)', tab, group: squads},
  bossHP: {type: 'num', def: 210, min: 30, max: 2000, step: 10, unit: 'HP', label: 'Zealot body health', tab,
    group: boss, when: 'New spawn', help: 'Boss phase thresholds prevent one hit from skipping a complete phase.'},
  bossShield: {type: 'num', def: 38, min: 0, max: 300, step: 2, unit: 'HP', label: 'Zealot shield health', tab,
    group: boss, when: 'New spawn'},
  holdBoss: {type: 'check', def: false, label: 'Do not defeat the final boss phase', tab, group: boss},
  captureRadius: {type: 'num', def: 43, min: 20, max: 120, step: 1, unit: 'units', label: 'Capture radius', tab,
    group: boss},
  contestRadius: {type: 'num', def: 75, min: 20, max: 160, step: 1, unit: 'units', label: 'Enemy contest radius', tab,
    group: boss},
  evacRadius: {type: 'num', def: 85, min: 35, max: 180, step: 5, unit: 'units', label: 'Extraction pad radius', tab,
    group: boss},
  evacContest: {type: 'check', def: true, label: 'Enemies on the pad pause extraction', tab, group: boss},
  dropWarning: {type: 'num', def: 2.4, min: 1, max: 8, step: 0.1, unit: 's', label: 'Dropship warning', tab,
    group: boss, when: 'Next drop'},
  supplyGap: {type: 'num', def: 20, min: 3, max: 90, step: 1, unit: 's', label: 'Medkit and grenade supply interval',
    tab, group: boss, when: 'Next supply'},
  marineFire: {type: 'check', def: true, label: 'Marine supporting fire', tab, group: boss},
  marineDamage: {type: 'num', def: 1.4, min: 0, max: 10, step: 0.1, unit: 'HP', label: 'Marine bullet damage', tab,
    group: boss, when: 'Next shot'},
  overchargeTime: {type: 'num', def: 0.8, min: 0.2, max: 2, step: 0.05, unit: 's', label: 'Plasma pistol charge time',
    tab, group: rules, help: 'Hold fire to overcharge the plasma pistol. Release a short press for a normal shot.'},
  overchargeDamage: {type: 'num', def: 4, min: 0.5, max: 40, step: 0.5, unit: 'HP', label: 'Overcharge bolt damage',
    tab, group: rules},
  overheatTime: {type: 'num', def: 2, min: 0.4, max: 6, step: 0.1, unit: 's', label: 'Plasma rifle cooldown', tab,
    group: rules},
  needleCount: {type: 'num', def: 7, min: 2, max: 15, step: 1, unit: 'needles', label: 'Needles for a supercombine',
    tab, group: rules},
  needleWindow: {type: 'num', def: 2.2, min: 0.5, max: 8, step: 0.1, unit: 's', label: 'Needle attachment window', tab,
    group: rules},
  needleBlast: {type: 'num', def: 30, min: 5, max: 150, step: 1, unit: 'HP', label: 'Supercombine damage', tab,
    group: rules},
  needleTurn: {type: 'num', def: 2.6, min: 0, max: 8, step: 0.1, unit: 'rad/s', label: 'Needler tracking rate', tab,
    group: rules},
  shotSpeed: {type: 'num', def: 1, min: 0.25, max: 3, step: 0.1, unit: '×', label: 'Player shot speed scale', tab,
    group: rules},
  enemyBars: {type: 'check', def: false, label: 'Always show enemy health bars', tab, group: display,
    help: 'All art is drawn in code. No external images or weapon files are loaded.'},
  radar: {type: 'check', def: true, label: 'Motion-tracker sweep (reveals camouflage)', tab, group: display},
} as const;

// Art rows (6160-6224), as [x, y] polygons in each drawing's local units.
export const RING_ART = {
  gruntBody: [[-11, -5], [-12, -11], [2, -9], [7, -5], [7, 6], [-3, 10], [-10, 5]],
  chest: [[-11, -8], [-2, -11], [8, -7], [10, 0], [7, 8], [-2, 11], [-12, 7]],
  shoulderL: [[-6, -15], [3, -16], [8, -10], [-2, -7], [-8, -10]],
  shoulderR: [[-6, 15], [3, 16], [8, 10], [-2, 7], [-8, 10]],
  helmet: [[0, -5], [7, -6], [13, -3], [13, 3], [7, 6], [0, 5]],
  visor: [[7, -4], [14, -3], [14, 3], [7, 4]],
  hunterArmL: [[5, -20], [18, -17], [23, -6], [18, 4], [8, 0]],
  hunterArmR: [[3, 13], [20, 11], [25, 17], [18, 23], [2, 20]],
  phantom: [[-72, 12], [-54, -4], [-26, -9], [-16, -22], [21, -20], [35, -7], [61, -3], [78, 10], [30, 6], [18, 21],
    [-15, 20], [-29, 6]],
  walkway: [[353, 72], [608, 72], [651, 101], [621, 373], [585, 461], [374, 461], [336, 373], [310, 101]],
  platform: [[24, 14], [924, 14], [946, 36], [946, 524], [924, 546], [36, 546], [14, 524], [14, 36]],
  console: [[-12, -10], [8, -14], [14, 2], [7, 14], [-13, 10]],
  corpse: [[-9, -7], [8, -4], [13, 4], [-4, 7]],
  sword: [[2, 0], [11, -4], [42, -5], [22, 0], [42, 5], [11, 4]],
  needler: [[-12, 4], [-9, -6], [4, -7], [13, -2], [9, 5]],
  plasma: [[-9, 4], [-12, -3], [-5, -8], [9, -5], [16, 0], [10, 5]],
} as const;
