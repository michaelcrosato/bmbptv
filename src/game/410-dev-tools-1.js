const ENEMY_SPECS = {
  ...X_SPECS,
  ...H_SPECS,
  ...R_SPECS,
  ...T_SPECS,
  ...G_SPECS,
  ...GEO_SPECS,
  grunt: [1, 67, 11, 100],
  runner: [1, 114, 9, 150],
  gunner: [3, 53, 12, 300],
  tank: [9, 37, 18, 700],
  mine: [2, 37, 10, 200],
  jeep: [7, 92, 18, 700],
  helicopter: [8, 104, 18, 850],
  zombie: [2, 44, 11, 170],
  zrunner: [2, 96, 10, 240],
  zbrute: [6, 34, 14, 500],
};
const DEV_NAMES = {
  ...X_NAMES,
  ...H_NAMES,
  ...R_NAMES,
  ...T_NAMES,
  ...G_NAMES,
  grunt: 'Grunt',
  runner: 'Runner',
  gunner: 'Gunner',
  tank: 'Tank',
  mine: 'Mine',
  jeep: 'Jeep',
  helicopter: 'Helicopter',
  zombie: 'Zombie',
  zrunner: 'Zombie hunter',
  zbrute: 'Zombie brute',
  geoDiamond: 'Cyan diamond',
  geoWander: 'Purple wanderer',
  geoWeaver: 'Green weaver',
  geoSpinner: 'Pink splitter',
  geoShard: 'Pink shard',
  geoSnake: 'Yellow snake',
  geoRepulsor: 'Red repulsor',
  geoBlackhole: 'Black hole',
};
const DEV_TABS = {
  quick: 'Quick Test',
  diagnostics: 'Diagnostics',
  player: 'Player + perks',
  weapons: 'Weapons',
  enemies: 'Enemies',
  rooms: 'Rooms + spawns',
  gauntlet: 'Gauntlet',
  tilt: 'TILT / Pinball',
  robotron: 'Robotron / Rescue',
  halo: 'Halo / Ringfall',
  boss: 'The House',
  effects: 'Effects',
  presets: 'Presets',
};
const DEV_SCHEMA = Object.create(null),
  DEV_GROUPS = [];
function devGroup(tab, id, title, note, advanced = false, entity = '') {
  const group = { tab, id, title, note, advanced, entity, fields: [] };
  DEV_GROUPS.push(group);
  return group;
}
function devField(g, key, label, value, min, max, step = 1, unit = '', when = 'Live', help = '') {
  const f = {
    key,
    label,
    value,
    min,
    max,
    step,
    unit,
    when,
    help,
    type: typeof value === 'boolean' ? 'check' : 'number',
    group: g.id,
    tab: g.tab,
    entity: g.entity,
  };
  DEV_SCHEMA[key] = f;
  g.fields.push(f);
  return f;
}
function devChoice(g, key, label, value, options, when = 'Next test', help = '') {
  const f = devField(g, key, label, value, 0, 0, 0, '', when, help);
  f.type = 'select';
  f.options = options;
  return f;
}
const devRoomChoices = Object.fromEntries(
  [...Object.entries(ROOMS), ...Object.entries(SECRETS)].map(([id, r]) => [
    id,
    r.name + (SECRETS[id] ? ' · SECRET' : ''),
  ]),
);
// Every parent is followed by its secret room. Keep the normal campaign separate.
const DEV_TOUR_ROUTE = Object.freeze(
  [
    'money',
    'motor',
    'dead',
    'rotor',
    'cross',
    'furnace',
    'last',
    'vault',
    'house',
    'geometry',
    'gauntlet',
    'tilt',
    'robotron',
    'halo',
    'powder',
    'haunted',
    'paint',
    'drift',
    'train',
  ].flatMap((id) => (ROOMS[id].secret ? [id, ROOMS[id].secret] : [id])),
);
const DEV_DIAGNOSTIC_KEYS = { Backquote: 'Backtick (`)', F6: 'F6', F7: 'F7', F10: 'F10' };
const devGunChoices = Object.fromEntries(Object.entries(WEAPONS).map(([id, w]) => [id, w.name]));
