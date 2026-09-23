import { clamp } from '../core/math.js';
import { STORAGE } from '../core/storage.js';
import { WEAPONS } from '../content/weapons.js';
import { coop } from '../net/state.js';
import { TUNING } from '../sim/tuning.js';
/**
 * One Dev Mode setting (a row in the dev panel). devField() in state.js.
 * @typedef {object} DevField
 * @property {string} key the tuning key, e.g. 'player.speed'
 * @property {string} label
 * @property {any} value the default: a number, a boolean (check) or an option key (select)
 * @property {number} min
 * @property {number} max
 * @property {number} step
 * @property {string} unit
 * @property {string} when when the change takes effect ('Live', 'Next test'...)
 * @property {string} help
 * @property {string} type 'number', 'check' or 'select'
 * @property {string} group the DevGroup id
 * @property {string} tab the DEV_TABS key
 * @property {string} entity the weapon, enemy or room the setting belongs to ('' for none)
 * @property {Record<string, string>} [options] a select's choices (option key -> label); only on 'select' fields
 */
/**
 * A section of settings in a Dev Mode tab. devGroup() in state.js.
 * @typedef {{ tab: string, id: string, title: string, note: string, advanced: boolean, entity: string, fields: DevField[] }} DevGroup
 */
/**
 * The 'Play all maps' tour (dev.tour while it runs).
 * @typedef {{ active: boolean, index: number, wait: number | null, finished: boolean }} DevTour
 */
/**
 * Dev Mode's state (the dev object).
 * @typedef {object} DevState
 * @property {boolean} active
 * @property {DevTour | null} tour
 * @property {Mode} returnMode
 * @property {HTMLElement | null} focus
 * @property {string} tab
 * @property {Record<string, any>} values
 * @property {Record<string, Record<string, any>>} presets
 * @property {string} lastStatus
 * @property {boolean} storageOK
 * @property {string} enemy
 * @property {string} weapon
 * @property {string} room
 * @property {string} query
 * @property {number} fps
 * @property {number} frames
 * @property {number} perfAt
 * @property {boolean} stepBusy
 * @property {string} [diagHTML] the diagnostics panel's last HTML (set by devRenderDiagnostics)
 */
/** @type {Record<string, string>} */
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
export const DEV_SCHEMA = /** @type {Record<string, DevField>} */ (Object.create(null)),
  DEV_GROUPS = /** @type {DevGroup[]} */ ([]);
/**
 * @param {string} tab
 * @param {string} id
 * @param {string} title
 * @param {string} note
 * @param {boolean} [advanced]
 * @param {string} [entity]
 * @returns {DevGroup}
 */
export function devGroup(tab, id, title, note, advanced = false, entity = '') {
  const group = { tab, id, title, note, advanced, entity, fields: [] };
  DEV_GROUPS.push(group);
  return group;
}
/**
 * @param {DevGroup} g
 * @param {string} key
 * @param {string} label
 * @param {any} value
 * @param {number} min
 * @param {number} max
 * @param {number} [step]
 * @param {string} [unit]
 * @param {string} [when]
 * @param {string} [help]
 */
export function devField(g, key, label, value, min, max, step = 1, unit = '', when = 'Live', help = '') {
  /** @type {DevField} */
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
/**
 * @param {DevGroup} g
 * @param {string} key
 * @param {string} label
 * @param {string} value
 * @param {Record<string, string>} options
 * @param {string} [when]
 * @param {string} [help]
 */
export function devChoice(g, key, label, value, options, when = 'Next test', help = '') {
  const f = devField(g, key, label, value, 0, 0, 0, '', when, help);
  f.type = 'select';
  f.options = options;
  return f;
}
// Filled by devSchemaSetup (boot): built from the room tables.
/** @type {Record<string, string>} */
export const devRoomChoices = {};
// Filled by devSchemaSetup (boot): every room, each parent followed by its secret room.
/** @type {string[]} */
export const DEV_TOUR_ROUTE = [];
export const DEV_DIAGNOSTIC_KEYS = { Backquote: 'Backtick (`)', F6: 'F6', F7: 'F7', F10: 'F10' };
export const devGunChoices = Object.fromEntries(Object.entries(WEAPONS).map(([id, w]) => [id, w.name]));
/** @type {DevState} */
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
/**
 * @param {DevField} f
 * @param {any} value
 * @param {boolean} [strict]
 */
export function devNormalize(f, value, strict = false) {
  if (f.type === 'check') {
    if (typeof value === 'boolean') return value;
    if (strict) throw new Error('Use true or false for ' + f.label + '.');
    return f.value;
  }
  if (f.type === 'select') {
    if (typeof value === 'string' && Object.hasOwn(/** @type {Record<string, string>} */ (f.options), value))
      return value;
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
/**
 * @param {Record<string, any>} values a settings object (from a preset, an import or saved storage)
 * @param {boolean} [strict]
 */
export function devClean(values, strict = false) {
  if (!values || typeof values !== 'object' || Array.isArray(values))
    throw new Error('The preset must contain a settings object.');
  /** @type {Record<string, any>} */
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
/** @param {string} key */
export function dv(key, fallback = /** @type {Record<string, any>} */ (TUNING)[key]) {
  return dev.active && !coop.running && Object.hasOwn(dev.values, key) ? dev.values[key] : fallback;
}
