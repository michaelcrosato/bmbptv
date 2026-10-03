// Dev Mode's words and fixed tables: tab names, group notes, tool labels, status lines and the built-in setups.
// Setting labels, ranges and help come from each tuning declaration; these are the panel's own texts.

// Tabs in sidebar order. Tabs that declarations add and this list does not know follow, in name order.
export const DEV_TABS: readonly (readonly [string, string])[] = [
  ['quick', 'Quick Test'], ['diagnostics', 'Diagnostics'], ['money', 'Money + prizes'],
  ['player', 'Player + perks'], ['weapons', 'Weapons'],
  ['enemies', 'Enemies'], ['rooms', 'Rooms + spawns'], ['gauntlet', 'Gauntlet'], ['tilt', 'TILT / Pinball'],
  ['robotron', 'Robotron / Rescue'], ['ringfall', 'Halo / Ringfall'], ['boss', 'The House'], ['effects', 'Effects'],
];

// Display titles for declaration groups whose name is a short id.
export const GROUP_TITLES: Readonly<Record<string, string>> = {show: 'Show pacing'};

// The Quick Test tab's groups in this order (others follow): starting, touring and controlling come before detail.
export const QUICK_GROUP_ORDER: readonly string[] = ['Start a test', 'Play all maps', 'Test controls',
  'More start options', 'Show pacing'];
export const PRESETS_TAB = ['presets', 'Presets'] as const;

// Notes shown under a group's title, by group title.
export const GROUP_NOTES: Readonly<Record<string, string>> = {
  'Start a test': 'Choose any room, including secret rooms. No route or unlock is required.',
  'Play all maps': 'Visit every normal, themed and secret room once. Each secret follows its parent. Choose a gift ' +
    'when offered; the tour continues after the room clears. F9 pauses for inspection.',
  'More start options': 'Inventory, shield, entry door, and skipping introductions.',
  'Test controls': 'These controls apply only after you start or enable a test.',
  'Enemy drop chances': 'Ordinary enemies use one loot roll. These chances are independent shares of that roll.',
  'Money pickup amounts': 'Base cash values before the player\'s PRIZES sponsor bonus.',
  'Prize amounts': 'Base prize values before the player\'s PRIZES sponsor bonus.',
  'Prize drop mix': 'Relative shares inside a prize drop. Shares are normalized, so they do not need to total 100%.',
  'Player settings': 'Movement and damage settings also use any sponsor boosts from the current run.',
  'Invulnerability pickup': 'Collect a gold star to block damage. A second star resets the timer; it does not add time.',
  'Deep Pockets + Retribution': 'Capacity changes apply to the next refill. Use Refill abilities to fill the pocket.',
  'Rip and Tear': 'Kills credited to the player fill the meter; it drains once no kill came for the wait.',
  'Sneaky + size perks': 'Size changes apply on the next step. Gigantaur and Tiny Tim cannot ride vehicles.',
  'Vehicles': 'Boarding changes affect the next eligible vehicle. Drive speed applies now.',
  'Sponsor boosts': 'Set the number of boost stacks for this test. These values apply to the current player.',
  'All weapons': 'Duration changes apply to the next pickup or equip action. Existing shots keep their values.',
  'All enemies': 'Per-type settings and these multipliers combine. Health changes keep the current health percentage.',
  'Arrival controls': 'The room still uses its normal enemy mix unless you choose an override.',
  'Boss fight': 'Choose any phase. Restart the boss for a clean test. Phase changes clear old attacks.',
  'Attack timing': 'All times use game time. Shot frequency also scales the cannon, spiral, pulse, and mortar timers.',
  'Effects': 'Performance limits still apply. Settings controls screen effects and neon glow.',
  'On-screen diagnostics': 'Choose the information to show during a local test. The on-screen button or the ` F6 F7 ' +
    'F10 keys toggle the panel and the inspection marks. F9 pauses; step through frames to inspect changes.',
  'Information to inspect': 'Values refresh four times per second without changing the simulation.',
  'Visual inspection': 'Turn on Show diagnostics to draw these marks over the arena.',
  'Damage feedback': 'Floating numbers show actual enemy health lost (gold) and shield damage (cyan). Local tests ' +
    'only, whether or not diagnostics are shown.',
};

// Groups that start collapsed (more detail than a quick test needs).
export const ADVANCED_GROUPS: readonly string[] = ['More start options', 'Deep Pockets + Retribution', 'I am Samus',
  'Heretic', 'Rip and Tear', 'Sneaky + size perks', 'Pilot + Time + Particular', 'Vehicles', 'Sponsor boosts',
  'Touch aim assist', 'Co-op team rules', 'Geometry behavior', 'Attack timing', 'Information to inspect',
  'Visual inspection'];

export const DEV_TEXT = {
  eyebrow: 'BMBP / LOCAL TEST LAB', title: 'DEV MODE', back: 'BACK', closeLabel: 'Back: close Dev Mode',
  stateOn: 'TEST ACTIVE · RECORDS OFF', stateOff: 'TOOLS OFF · NORMAL PLAY IS UNCHANGED',
  network: 'Dev Mode is for local tests only. Leave online co-op to use these controls.',
  savedNote: 'Saved values do not enable Dev Mode. A normal game uses its original rules.',
  keys: 'F8 · Dev panel   F9 · Pause + inspect', findLabel: 'Find a setting',
  findHint: 'Find a setting: roll, fire, health…', clear: 'CLEAR', clearLabel: 'Clear search',
  footNote: 'Number fields apply on Enter or when you leave the field.',
  start: 'START TEST', startAll: 'PLAY ALL MAPS', enable: 'ENABLE ON THIS RUN', resume: 'RESUME TEST',
  inspect: 'PAUSE + INSPECT', end: 'END TEST', section: 'Tool section', resetGroup: 'RESET THIS SECTION',
  readyStatus: 'Choose a room. Select Start test.', changed: ' changed settings', changedOne: ' changed setting',
  noMatch: 'No setting matches. Try another word.', live: 'Live',
  badge: 'DEV TEST · RECORDS OFF', badgePaused: ' · PAUSED', badgeLabel: '. Open Dev Mode',
  dockTitle: 'PAUSED / INSPECT', dockLabel: 'Paused test controls', step1: 'STEP 1 FRAME', step60: 'ADVANCE 1 SECOND',
  dockResume: 'RESUME', dockPanel: 'DEV PANEL', saveSession: 'SAVE SESSION', statsOn: 'STATS ON', statsOff: 'STATS OFF',
  nextMap: 'NEXT MAP', finishTour: 'FINISH TOUR', diagLabel: 'Live test diagnostics', speed: 'Speed',
  diagEmpty: 'Choose information in Dev Mode → Diagnostics.', single: 'Single room',
  loadFailed: 'Dev Mode could not load. Reload the page to try again.',
} as const;

export const STATUS = {
  soloOnly: 'Dev tools are local only. Leave the online game first.',
  leaveCoop: 'Leave online co-op before you start a local test.',
  needTest: 'Start a test, or select Enable on this run first.',
  needTestInspect: 'Start a test first.', ended: 'The test has ended. Start a new test to continue.',
  enabled: 'Current run is now a test. No further player records will be saved.',
  enableRefused: 'Choose a room and select Start test.', started: 'Test started: ', tourStarted: 'Map tour started.',
  restarted: 'Test restarted with the selected loadout.',
  applied: 'Applied: ', set: ' set. ', startToUse: 'Start a test to use it.', reset: ' settings reset.',
  resetDone: ' reset.', resetOne: ' is back to its default.',
  presetName: 'Enter a preset name.', presetLimit: 'The limit is 20 presets. Delete one first.',
  presetSaved: 'Preset saved: ', presetPageOnly: 'Preset saved for this page only. Browser storage is not available.',
  presetHeld: 'Preset saved for this page only. The saved Dev settings could not be read, so they are left untouched.',
  presetChoose: 'Choose a saved preset first.', presetDeleted: 'Deleted preset: ',
  loaded: ' loaded. Restart a test to apply all values.', importTooLarge: 'The settings file is too large. ' +
    'Maximum size: 250 KB.', importKind: 'This is not a Dev Mode settings file.', importFailed: 'Import failed. ',
  imported: 'Imported settings', ignored: ' unknown settings were ignored.', exported: 'Settings exported.',
  report: 'Test report saved.', session: 'Session saved. It replays this run step for step.',
  noSession: 'Nothing recorded yet. Start a test and play a moment first.', effects: 'Effects cleared.',
  storageOk: 'Settings and presets are stored in this browser.',
  storageOff: 'Browser storage is not available. Export settings before you close this page.',
  storageBad: 'Saved Dev settings could not be read. They are kept untouched; changes last for this page only.',
} as const;

// Names shown after "Applied: " for the shared test actions.
export const ACTION_NAMES: Readonly<Record<string, string>> = {
  loadout: 'selected loadout', restart: 'restart room', jump: 'jump to room', heal: 'restore health and shield',
  refill: 'refill weapons and abilities', clearAttacks: 'clear hostile attacks', clearEnemies: 'remove enemies',
  endArrivals: 'end arrivals', finishRoom: 'complete room', unlock: 'unlock secret door', gift: 'take first gift',
  equip: 'equip weapon', applyEnemies: 'apply enemy values', applyBoss: 'apply boss health', phase: 'set boss phase',
  spawn: 'spawn', pickup: 'place pickup', invulnerability: 'invulnerability', clearProtection: 'clear timed protection',
  collect: 'collect all pickups', board: 'board vehicle', burst: 'neon burst', bigBurst: 'large burst',
  clearEffects: 'clear effects', tourNext: 'next map',
};

// The Quick Test "Current test" box: [action, button label].
export const QUICK_ACTIONS: readonly (readonly [string, string])[] = [
  ['loadout', 'Apply selected loadout'], ['restart', 'Restart current room'], ['jump', 'Jump to selected room'],
  ['heal', 'Restore health + shield'], ['refill', 'Refill weapons + abilities'], ['clearAttacks', 'Clear hostile attacks'],
  ['clearEnemies', 'Remove enemies'], ['endArrivals', 'End enemy arrivals'], ['finishRoom', 'Complete room'],
  ['unlock', 'Unlock secret door'], ['gift', 'Take first gift'], ['invulnerability', 'Grant invulnerability'],
  ['clearProtection', 'Clear timed protection'],
];
export const QUICK_NOTE = 'Jump keeps your loadout. Restart applies the selected loadout. Complete room keeps the ' +
  'gift and exit sequence.';
export const TOUR_BOX = {title: 'Play all maps', note: 'Tour every room, including secret rooms. Start at The Money ' +
  'Pit and advance after each clear.'};

export const PICKUP_CHOICES: readonly (readonly [string, string])[] = [
  ['shield', 'SHIELD'], ['invulnerability', 'INVULNERABILITY / GOLD STAR'], ['nuke', 'WIPE'], ['heart', 'EXTRA HP'],
  ['cash', 'CASH'], ['gold', 'GOLD'], ['spread', 'SPREAD SHOT'], ['rapid', 'RAPID FIRE'], ['rocket', 'ROCKETS'],
  ['laser', 'LASER'], ['minigun', 'MINIGUN'], ['flame', 'FLAME THROWER'], ['geom', 'GEOM'], ['gFood', 'DUNGEON FOOD'],
  ['gPotion', 'MAGIC POTION'], ['gKey', 'DUNGEON KEY'], ['gChest', 'TREASURE CHEST'],
];
export const VEHICLE_CHOICES: readonly (readonly [string, string])[] = [['jeep', 'JEEP'], ['helicopter', 'HUEY'],
  ['tank', 'TANK']];
export const DOOR_CHOICES: readonly (readonly [string, string])[] = [['-1', 'All doors'], ['0', 'North'],
  ['1', 'East'], ['2', 'South'], ['3', 'West']];

// Built-in setups: [id, button, status name, changed values]. Keys a build does not declare are ignored.
export const BUILT_IN_PRESETS: readonly (readonly [string, string, string, Readonly<Record<string, unknown>>])[] = [
  ['gauntlet', 'GAUNTLET DUNGEON', 'Gauntlet dungeon preset', {'test.room': 'gauntlet', 'test.weapon': 'blaster',
    'test.lives': 5, 'gnt.hero': 'warrior', 'gnt.startStage': 'dungeon'}],
  ['geometry', 'WARS OF GEOMETRY FX', 'Wars of Geometry effects preset', {'test.room': 'geometry',
    'test.weapon': 'spread', 'player.god': true, 'player.infiniteWeapon': true}],
  ['boss', 'BOSS PATTERNS', 'Boss patterns preset', {'test.room': 'house', 'test.weapon': 'blaster',
    'player.god': true, 'boss.hold': true, 'boss.adds': false}],
  ['weapon', 'WEAPON TEST', 'Weapon test preset', {'test.room': 'cross', 'test.weapon': 'minigun', 'player.god': true,
    'player.infiniteWeapon': true, 'spawn.stop': true, 'enemy.fire': false, 'inspect.stats': true,
    'inspect.health': true}],
  ['stress', 'BUSY ARENA', 'Busy arena preset', {'test.room': 'geometry', 'player.god': true,
    'player.infiniteWeapon': true, 'spawn.freezeClock': true, 'spawn.rate': 3, 'room.geometry.cap': 150,
    'room.geometry.low': 100, 'room.geometry.high': 150, 'room.geometry.burst': 12}],
];

export const PRESET_TEXT = {
  builtIn: 'Built-in test setups', builtInNote: 'Load a setup, then select Start test. Loading does not start a run.',
  save: 'Save a setup', name: 'Preset name', nameHint: 'For example: Slow green squares', saveButton: 'SAVE PRESET',
  saved: 'Saved presets', choose: 'Choose a saved preset', load: 'LOAD SELECTED', remove: 'DELETE SELECTED',
  move: 'Move settings between copies', exportButton: 'EXPORT SETTINGS', importButton: 'IMPORT SETTINGS',
  report: 'EXPORT TEST REPORT', session: 'SAVE SESSION',
  moveNote: 'Settings files contain changed values only. Unknown fields are ignored. Numbers are limited to safe ' +
    'ranges. A test report includes settings, room state and enemy state; a session replays the whole run. ' +
    'Neither is a saved game.',
  reset: 'Reset all settings', resetNote: 'This resets Dev Mode values. It does not remove named presets or player ' +
    'records.', resetButton: 'RESET DEV SETTINGS', defaults: 'Default settings',
};

export const TOOL_TEXT = {
  current: 'Current test', roomTools: 'Room tools: ', roomToolsNone: 'This room has no tools of its own.',
  shortcuts: 'Room shortcuts', shortcutsNote: 'Start a test at a themed room\'s practice setup.',
  weapon: 'Weapon', equip: 'EQUIP', pickups: 'Pickups + vehicles', pickupType: 'Pickup type', place: 'PLACE PICKUP',
  collectAll: 'COLLECT ALL PICKUPS', grant: 'GRANT INVULNERABILITY', clearProtection: 'CLEAR TIMED PROTECTION',
  vehicle: 'Vehicle', board: 'BOARD VEHICLE', spawnBox: 'Manual spawn',
  spawnNote: 'Themed enemies spawn only in their own room.', enemyType: 'Enemy type', count: 'Count', door: 'Door',
  spawn: 'SPAWN SELECTED', removeAll: 'REMOVE ALL ENEMIES', applyEnemies: 'APPLY VALUES TO LIVE ENEMIES',
  roomBox: 'Open a room', roomPick: 'Room to open', openRoom: 'OPEN THIS ROOM', editor: 'OPEN ROOM EDITOR',
  bossBox: 'Boss controls',
  bossRestart: 'RESTART BOSS TEST', phase: 'Boss phase', setPhase: 'SET PHASE NOW', applyBoss: 'APPLY BOSS HEALTH',
  defeat: 'DEFEAT BOSS', effectsBox: 'Effect tests', burst: 'NEON BURST', bigBurst: 'LARGE BURST',
  clearEffects: 'CLEAR EFFECTS', readouts: 'Readouts', secret: ' · SECRET',
  roomStart: 'Start this room', roomStartNote: 'Each setup starts a local test in this room.',
  roomActions: 'Room actions', roomActionsNote: 'They act on this room while a test runs in it.',
  next: 'Next: ', finishNext: 'Finish next', matching: ' matching settings. Clear the search to show actions.',
  matchingOne: ' matching setting. Clear the search to show actions.',
};
