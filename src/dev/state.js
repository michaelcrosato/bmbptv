import { clamp } from '../core/math.js';
import { STORAGE } from '../core/storage.js';
import { WEAPONS } from '../content/weapons.js';
import { coop } from '../net/state.js';
import { TUNING } from '../sim/tuning.js';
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
export const dev = {
  active: false,
  tour: /** @type {any} */ (null),
  returnMode: /** @type {Mode} */ ('title'),
  focus: /** @type {HTMLElement | null} */ (null),
  tab: 'quick',
  values: /** @type {Record<string, any>} */ ({}),
  presets: /** @type {Record<string, Record<string, any>>} */ (Object.create(null)),
  lastStatus: '',
  storageOK: true,
  enemy: 'geoDiamond',
  weapon: 'spread',
  room: 'geometry',
  query: '',
  fps: 60,
  frames: 0,
  perfAt: performance.now(),
  stepBusy: false,
};
export function devNormalize(f, value, strict = false) {
  if (f.type === 'check') {
    if (typeof value === 'boolean') return value;
    if (strict) throw new Error('Use true or false for ' + f.label + '.');
    return f.value;
  }
  if (f.type === 'select') {
    if (typeof value === 'string' && Object.hasOwn(f.options, value)) return value;
    if (strict) throw new Error('Invalid option for ' + f.label + '.');
    return f.value;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    if (strict) throw new Error('Enter a finite number for ' + f.label + '.');
    return f.value;
  }
  const n = clamp(value, f.min, f.max);
  return f.step === 1 ? Math.round(n) : Math.round(n * 100000) / 100000;
}
export function devClean(values, strict = false) {
  if (!values || typeof values !== 'object' || Array.isArray(values))
    throw new Error('The preset must contain a settings object.');
  const out = {};
  for (const f of Object.values(DEV_SCHEMA))
    out[f.key] = Object.hasOwn(values, f.key) ? devNormalize(f, values[f.key], strict) : f.value;
  return out;
}
export function devLoadSaved() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE.dev) || 'null');
    if (s?.version === 1 || s?.version === 2) {
      // WHY: version 1 saved every value, which froze old defaults; its values are dropped once, presets are kept.
      if (s.version === 2) dev.values = devClean(s.values);
      if (s.presets && typeof s.presets === 'object')
        for (const [name, values] of Object.entries(s.presets).slice(0, 20))
          if (name.length <= 40)
            try {
              dev.presets[name] = devClean(values);
            } catch {}
    }
  } catch {
    dev.storageOK = false;
  }
}
export function dv(key, fallback = TUNING[key]) {
  return dev.active && !coop.running && Object.hasOwn(dev.values, key) ? dev.values[key] : fallback;
}
