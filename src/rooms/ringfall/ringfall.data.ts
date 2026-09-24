// Ringfall's data: enemy specs and colours, the ten guns, the fixed layout (cover, relays, Marines, racks), squads,
// every player-facing text, the catalogue rows, guide, rule card, practice loadouts, room keys, tuning declarations,
// sound recipes and the art's polygon rows. Plain values only. Ported from legacy/js/game.js 5766-6295.
import type {RoomEntry} from '../../content/content-api.ts';
import type {PracticeLoadout, RoomGuide, RoomKey, RuleCard} from '../../sim/sim-api.ts';

// Enemy stats [hp, speed, radius, score] (legacy H_SPECS, 5768), dev names and body colours (5769-5770).
export const RING_SPECS = {
  rfGrunt: [6, 62, 10, 180], rfElite: [18, 90, 13, 700], rfJackal: [9, 65, 12, 450], rfSniper: [8, 63, 11, 650],
  rfHunter: [90, 46, 24, 2500], rfStalker: [16, 110, 12, 850], rfZealot: [210, 90, 20, 15000],
} as const;
export const RING_NAMES = {
  rfGrunt: 'Grunt / morale', rfElite: 'Elite / shield tactics', rfJackal: 'Jackal / directional shield',
  rfSniper: 'Jackal / beam rifle', rfHunter: 'Hunter / bonded pair', rfStalker: 'Elite / active camouflage',
  rfZealot: 'Zealot / Silent Judgment',
} as const;
export const RING_COLORS: Readonly<Record<string, string>> = {
  rfGrunt: '#d89757', rfElite: '#658df2', rfJackal: '#a4c99e', rfSniper: '#de97f7', rfHunter: '#4e85d9',
  rfStalker: '#a8bdce', rfZealot: '#e7bc69',
};

// The ten guns (legacy H_GUNS, 5771-5782). rate: seconds between trigger pulls; life: projectile seconds.
export const RING_GUNS = {
  assault: {name: 'MA5 ASSAULT RIFLE', short: 'MA5 / ASSAULT', color: '#c3d7b8', rate: 0.092, damage: 1.7, speed: 930,
    mag: 32, reload: 1.65, spread: 0.065, life: 0.9, kind: 'kinetic'},
  battle: {name: 'BR55 BATTLE RIFLE', short: 'BR55 / BURST', color: '#e4d8b3', rate: 0.42, damage: 2.6, speed: 1150,
    mag: 36, reload: 2, spread: 0.012, life: 0.9, kind: 'precision'},
  magnum: {name: 'M6D MAGNUM', short: 'M6D / MAGNUM', color: '#e8e1cd', rate: 0.34, damage: 6, speed: 1080, mag: 12,
    reload: 1.35, spread: 0.012, life: 0.85, kind: 'precision'},
  plasmaPistol: {name: 'PLASMA PISTOL', short: 'PLASMA PISTOL', color: '#93fb6b', rate: 0.15, damage: 1.8, speed: 510,
    mag: 100, reload: 2.3, spread: 0.01, life: 1.5, kind: 'plasma'},
  plasmaRifle: {name: 'PLASMA RIFLE', short: 'PLASMA RIFLE', color: '#77dfff', rate: 0.11, damage: 1.4, speed: 620,
    mag: 100, reload: 2.2, spread: 0.028, life: 1.3, kind: 'plasma'},
  needler: {name: 'NEEDLER', short: 'NEEDLER', color: '#f89feb', rate: 0.11, damage: 1, speed: 420, mag: 20,
    reload: 1.8, spread: 0.065, life: 1.7, kind: 'needle'},
  shotgun: {name: 'M90 SHOTGUN', short: 'M90 / SHOTGUN', color: '#ebc193', rate: 0.82, damage: 2.5, speed: 920, mag: 6,
    reload: 2.1, spread: 0.24, life: 0.23, kind: 'kinetic'},
  sniper: {name: 'SRS99 SNIPER RIFLE', short: 'SRS99 / SNIPER', color: '#ccf1ed', rate: 0.95, damage: 18, speed: 2400,
    mag: 4, reload: 2.5, spread: 0, life: 0.6, kind: 'precision'},
  rocket: {name: 'M41 SPNKR', short: 'M41 / ROCKETS', color: '#ffc58b', rate: 0.9, damage: 34, speed: 460, mag: 2,
    reload: 2.7, spread: 0, life: 2, kind: 'rocket'},
  sword: {name: 'ENERGY SWORD', short: 'ENERGY SWORD', color: '#a1eaff', rate: 0.68, damage: 26, speed: 0, mag: 100,
    reload: 2.4, spread: 0, life: 0, kind: 'sword'},
} as const;

// The fixed layout (5805, 5819, 5824, 5849-5852). Cover boxes are centre and size.
export const RING_COVER = [
  {x: 270, y: 207, w: 82, h: 28}, {x: 690, y: 207, w: 82, h: 28}, {x: 270, y: 350, w: 66, h: 26},
  {x: 690, y: 350, w: 66, h: 26}, {x: 438, y: 270, w: 30, h: 72}, {x: 522, y: 270, w: 30, h: 72},
] as const;
export const RING_RELAYS = [
  {id: 'comms', name: 'COMMS', x: 157, y: 145, drop: 'sword', title: 'COMMS SECURED',
    sub: 'CAMOUFLAGED ELITES ARE NOW VISIBLE'},
  {id: 'armory', name: 'ARMORY', x: 480, y: 135, drop: 'shield', title: 'ARMORY SECURED',
    sub: 'ROCKET RACK UNLOCKED. WEAPONS REFILLED.'},
  {id: 'shield', name: 'SHIELD', x: 803, y: 145, drop: 'sniper', title: 'SHIELD RELAY SECURED',
    sub: 'FASTER RECHARGE. RETURN HERE FOR HEALTH.'},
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
export const RING_RESPAWNS = [{x: 480, y: 380}, {x: 220, y: 290}, {x: 740, y: 290}, {x: 480, y: 170}, {x: 480, y: 435}];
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

// Notices and announcements (section 5). {n}, {k} and {gun} are filled in by the code.
export const RING_TEXT = {
  start: ['RINGFALL', 'Capture three relays.', 'CAPTURE THE THREE RELAYS IN ANY ORDER'],
  intro: 'BREAK THEIR SHIELDS. BREAK THEIR FORMATION.',
  complete: 'MISSION COMPLETE / CHOOSE A DOOR',
  marineDown: 'MARINE {n} DOWN / {k} SURVIVORS',
  rallied: 'MARINE RALLIED / {n} OF 3 / SQUAD SUPPORT ACTIVE',
  hunters: ['BONDED HUNTERS', 'Bait the charge. Hit the orange back.', 'BAIT THE CHARGE. HIT THE ORANGE BACK.'],
  zealot: ['SILENT JUDGMENT', 'Plasma breaks his shield. Move off the dash line.',
    'PLASMA BREAKS HIS SHIELD. MOVE OFF THE DASH LINE.'],
  phase2: ['PHASE 2', 'Comms jammed. Watch the motion tracker.', 'COMMS JAMMED. WATCH THE MOTION TRACKER.'],
  phase3: ['PHASE 3', 'Sword rush. Bait the dash into cover.', 'SWORD RUSH. BAIT THE DASH INTO COVER.'],
  zealotDown: ['SILENT JUDGMENT DEFEATED', 'Clear the remaining guards.', 'CLEAR THE REMAINING GUARDS'],
  leaderDown: 'SQUAD LEADER DOWN / GRUNTS ARE BREAKING FORMATION',
  bondBroken: ['BOND BROKEN', 'The surviving Hunter attacks faster.', 'THE SURVIVING HUNTER ATTACKS FASTER'],
  extract: ['PELICAN INBOUND', 'Hold the central landing pad.', 'HOLD THE CENTRAL LANDING PAD'],
  extracted: 'EXTRACTION COMPLETE / TAKE ONE GIFT, THEN CHOOSE A DOOR',
  shieldDown: 'SHIELD DOWN / BREAK LINE OF SIGHT TO RECHARGE',
  overheat: 'PLASMA RIFLE OVERHEATED / SWAP WEAPONS OR LET IT COOL',
  equipped: 'EQUIPPED / {gun}',
  refilled: 'AMMO / {gun} REFILLED',
  incoming: 'INCOMING PLASMA GRENADE / LEAVE THE MARKED AREA',
  stuckEnemy: 'PLASMA STUCK / KEEP CLEAR OF THE BLAST',
  stuckPlayer: 'STUCK / SHIELD PROTECTION CAN BLOCK THE BLAST',
  contested: 'PAD CONTESTED / CLEAR THE LANDING ZONE',
  tape: 'Tale of the tape: {a} shield breaks, {b} flanks, {c} supercombines, {d} of 3 Marines home.',
} as const;
export const RING_FLOATS = {
  shieldDown: ['SHIELD DOWN', '#baf5ff'], shieldBreak: ['SHIELD BREAK', '#b1f5ff'], back: ['BACK STRIKE', '#d8f2a7'],
  combine: ['SUPERCOMBINE', '#ffb9f7'], panic: ['PANIC', '#ffe6a1'], marine: ['MARINE DOWN', '#ffa8a0'],
  med: ['MEDKIT + GRENADES', '#b9e7a9'],
} as const;
// The HUD's stage prompts (the gamepad's Y is the room action, so Y throws: the legacy hint is now true).
export const RING_PROMPTS = {
  relays: 'T / Y: GRENADE · CAPTURE THE 3 RELAYS', hunters: 'T / Y: GRENADE · BAIT THE CHARGE, HIT THE BACK',
  zealot: 'PLASMA BREAKS HIS SHIELD · MOVE OFF THE DASH LINE', extract: 'HOLD THE LANDING PAD', clear: '',
  take: 'E: TAKE {gun}', guards: 'T / Y: GRENADE · CLEAR THE REMAINING GUARDS', guardsLeft: 'CLEAR {n} GUARDS',
  dropInbound: 'DROPSHIP INBOUND',
} as const;

// Catalogue rows (5784-5785, 2416).
export const RING_ENTRY: RoomEntry = {
  id: 'ringfall', name: 'HALO / RINGFALL', short: 'RINGFALL', tier: 3, theme: 'ringfall', kind: 'themed',
  color: '#aaca8b', map: [565, 425], links: [[0, 'last'], [1, 'robotron']], parent: null, secret: 'reclaimer',
  challenge: 'Capture three relays in any order. Break shields with plasma. Flank Jackals and Hunters. Defeat the ' +
    'bonded pair and the cloaked Zealot, then hold the extraction pad. R reloads, X swaps weapons, T throws a ' +
    'grenade, G changes grenade type, F strikes, and E takes a field weapon.',
  spawn: 'Grunt squads, shielded Elites, Jackals, snipers, Hunters, camouflaged sword Elites, and the Zealot',
  gun: null, doors: [0, 1, 2, 3], count: 3, vehicles: {}, hazard: null,
  rule: {maxHits: 3, seconds: 180, clue: 'Extract in 180s with all 3 Marines rallied and each at 80/100 health or ' +
    'better; at most 3 player hits, no lives lost or wipes.'},
};
export const RING_SECRET_ROOM: RoomEntry = {
  id: 'reclaimer', name: 'THE RECLAIMER CACHE', short: 'RECLAIMER', tier: 0, theme: 'vault', kind: 'lounge',
  color: '#c3e6a5', map: [0, 0], links: [], parent: 'ringfall', secret: null,
  challenge: 'A safe cache for the squad. Take the supplies, then return to the cleared ring.',
  spawn: 'No enemies / supplies and prizes', gun: null, doors: [], count: 0, vehicles: {}, hazard: null, rule: null,
};

// The field guide (8237-8240), rule card (1513) and practice loadouts. A loadout id is '<gun>+<gun>' for any two
// of the ten guns; these are the presets the guide lists.
export const RING_GUIDE: RoomGuide = {
  title: 'RINGFALL', subtitle: 'Shield + cover combat', practiceLabel: 'TRY HALO / RINGFALL',
  intro: 'Capture three relays. Break the enemy defenses. Bring the squad to the extraction pad.',
  sections: [
    {heading: 'USE COVER', lines: ['Carry two guns and fire the selected gun. Use plasma against shields. Empty ' +
      'guns reload automatically.']},
    {heading: 'CAPTURE THE RELAYS', lines: ['COMMS reveals camouflage. ARMORY supplies weapons and ammunition. ' +
      'SHIELD improves recharge and provides healing.']},
    {heading: 'COMPLETE THE MISSION', lines: ['Defeat the Hunters and Zealot, then hold extraction. Each Marine has ' +
      '100 HP and loses 1 HP per hit. Your bullets pass them, but your blasts can hurt them.']},
  ],
  controls: [['X', 'Swap weapons'], ['G', 'Change grenade type'], ['T', 'Throw a grenade'], ['F', 'Melee strike'],
    ['R', 'Reload'], ['E', 'Take a field weapon. Walk over one that matches your gun to refill it.'],
    ['Touch', 'Tap the weapon name to swap; hold it to change grenade type. Tap the room action to throw; hold it ' +
      'for melee.'],
    ['Perks', 'Starting perks are disabled in themed rooms; earned sponsor stats stay active.']],
};
export const RING_RULE_CARD: RuleCard = {
  title: 'CAPTURE THE RELAYS',
  lines: ['Stand at 3 relays to capture them.', 'T: grenade. X: swap. R: reload.', 'Break shields, then fire. Use cover.'],
  tip: 'Plasma breaks shields. Hit Hunters in the back.',
};
export const RING_PRACTICE: readonly PracticeLoadout[] = [
  {id: 'assault+plasmaPistol', label: 'STANDARD ISSUE', detail: 'MA5 assault rifle and plasma pistol', lives: 5,
    weapon: 'blaster'},
  {id: 'battle+plasmaPistol', label: 'MARKSMAN', detail: 'BR55 battle rifle and plasma pistol', lives: 5,
    weapon: 'blaster'},
  {id: 'assault+plasmaRifle', label: 'SHIELD BREAKER', detail: 'MA5 assault rifle and plasma rifle', lives: 5,
    weapon: 'blaster'},
  {id: 'shotgun+sword', label: 'CLOSE QUARTERS', detail: 'M90 shotgun and energy sword', lives: 5, weapon: 'blaster'},
  {id: 'sniper+magnum', label: 'LONG RANGE', detail: 'SRS99 sniper rifle and M6D magnum', lives: 5, weapon: 'blaster'},
  {id: 'needler+plasmaRifle', label: 'COVENANT ARMS', detail: 'Needler and plasma rifle', lives: 5, weapon: 'blaster'},
  // Legacy let practice pick any two guns; with these two presets every gun can start the mission.
  {id: 'rocket+plasmaPistol', label: 'HEAVY WEAPONS', detail: 'M41 rocket launcher and plasma pistol', lives: 5,
    weapon: 'blaster'},
  {id: 'magnum+plasmaPistol', label: 'SIDEARMS', detail: 'M6D magnum and plasma pistol', lives: 5, weapon: 'blaster'},
];
// Room keys, delivered as bits of the input frame's extra presses. T (the room action; gamepad Y) throws a grenade.
export const RING_KEYS: readonly RoomKey[] = [
  {code: 'KeyR', bit: 0, label: 'RELOAD', pad: 2}, {code: 'KeyX', bit: 1, label: 'SWAP WEAPON', pad: 4},
  {code: 'KeyG', bit: 2, label: 'GRENADE TYPE', pad: 12}, {code: 'KeyF', bit: 3, label: 'MELEE', pad: 5},
  {code: 'KeyE', bit: 4, label: 'TAKE WEAPON', pad: 13},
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
