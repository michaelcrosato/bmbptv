import { WEAPONS } from '../content/weapons.js';
export const DEV_TABS = {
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
export const DEV_SCHEMA = Object.create(null),
  DEV_GROUPS = [];
export function devGroup(tab, id, title, note, advanced = false, entity = '') {
  const group = { tab, id, title, note, advanced, entity, fields: [] };
  DEV_GROUPS.push(group);
  return group;
}
export function devField(g, key, label, value, min, max, step = 1, unit = '', when = 'Live', help = '') {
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
export function devChoice(g, key, label, value, options, when = 'Next test', help = '') {
  const f = devField(g, key, label, value, 0, 0, 0, '', when, help);
  f.type = 'select';
  f.options = options;
  return f;
}
// Filled by devSchemaSetup (boot): built from the room tables.
export const devRoomChoices = {};
// Filled by devSchemaSetup (boot): every room, each parent followed by its secret room.
export const DEV_TOUR_ROUTE = [];
export const DEV_DIAGNOSTIC_KEYS = { Backquote: 'Backtick (`)', F6: 'F6', F7: 'F7', F10: 'F10' };
export const devGunChoices = Object.fromEntries(Object.entries(WEAPONS).map(([id, w]) => [id, w.name]));
