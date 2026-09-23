import { $ } from '../core/dom.js';
import { escapeHTML } from '../core/math.js';
import { STORAGE } from '../core/storage.js';
import { ENEMY_SPECS } from '../content/enemies.js';
import { WEAPONS } from '../content/weapons.js';
import { devOptions } from '../dev/panel.js';
import {
  ROOM_BLUEPRINTS,
  ROOM_EDITOR_ARENAS,
  ROOM_EDITOR_BOUNDS,
  ROOM_EDITOR_ENEMIES,
  roomEditor,
} from './blueprints.js';
import { roomEditorRender } from './room-editor-ui.js';
import { roomEditorStatus } from './room-editor.js';
/** @typedef {import('../sim/secrets.js').RoomBlueprint} RoomBlueprint */
/** The room editor's input kinds (roomEditorField): 'doors' is a text box of N, E, S, W. */
/** @typedef {'number' | 'select' | 'check' | 'text' | 'color' | 'doors'} RoomEditorFieldKind */
// ROOM EDITOR / local authoring, shared spawn definitions, isolated playtests.
/**
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function roomEditorClone(value) {
  return structuredClone(value);
}
export function roomEditorResetHistory() {
  roomEditor.undo = [];
  roomEditor.redo = [];
  roomEditor.historyKey = null;
  roomEditor.placed = -1;
  roomEditor.drag = null;
}
/** @param {string | null} [key] */
export function roomEditorRemember(key = null) {
  if (key && roomEditor.historyKey === key) return;
  roomEditor.undo.push(roomEditorClone(/** @type {RoomBlueprint} */ (roomEditor.draft)));
  if (roomEditor.undo.length > 100) roomEditor.undo.shift();
  roomEditor.redo = [];
  roomEditor.historyKey = key;
}
export function roomEditorHistory(redo = false) {
  const from = redo ? roomEditor.redo : roomEditor.undo,
    to = redo ? roomEditor.undo : roomEditor.redo;
  if (!from.length) return;
  const focus = document.activeElement?.id;
  to.push(roomEditorClone(/** @type {RoomBlueprint} */ (roomEditor.draft)));
  roomEditor.draft = /** @type {RoomBlueprint} */ (from.pop());
  roomEditor.historyKey = null;
  roomEditor.drag = null;
  roomEditor.placed = Math.min(roomEditor.placed, roomEditor.draft.initialEnemies.length - 1);
  roomEditorRender();
  roomEditorStatus(redo ? 'Edit restored.' : 'Edit undone.');
  if (focus && $(focus) && !$(focus).disabled) $(focus).focus({ preventScroll: true });
}
export function roomEditorHistoryUI() {
  if ($('reUndo')) {
    $('reUndo').disabled = !roomEditor.undo.length;
    $('reRedo').disabled = !roomEditor.redo.length;
  }
}
/**
 * Checks a room definition (untrusted: a saved, imported or edited room) and returns a clean copy; throws on anything invalid.
 * @param {any} value
 * @returns {RoomBlueprint}
 */
export function roomEditorClean(value) {
  /** @type {(message: string) => never} */
  const fail = (message) => {
    throw new Error(message);
  };
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Choose a room definition.');
  /**
   * @param {string} key
   * @param {number} max
   */
  const text = (key, max) =>
    typeof value[key] === 'string' && value[key].trim().length && value[key].length <= max
      ? value[key].trim()
      : fail('Enter ' + key + ' (up to ' + max + ' characters).');
  /**
   * @param {any} object
   * @param {string | number} key
   * @param {number} min
   * @param {number} max
   */
  const number = (object, key, min, max, integer = false) =>
    typeof object[key] === 'number' &&
    Number.isFinite(object[key]) &&
    object[key] >= min &&
    object[key] <= max &&
    (!integer || Number.isInteger(object[key]))
      ? object[key]
      : fail(key + ' must be ' + (integer ? 'a whole number ' : '') + 'between ' + min + ' and ' + max + '.');
  /**
   * @param {string} key
   * @param {string[]} options
   */
  const choice = (key, options) => (options.includes(value[key]) ? value[key] : fail('Choose a valid ' + key + '.'));
  /** @param {string} key */
  const bool = (key) => (typeof value[key] === 'boolean' ? value[key] : fail('Choose a value for ' + key + '.'));
  /** @param {string} type */
  const enemy = (type) =>
    Object.hasOwn(ROOM_EDITOR_ENEMIES, type) ? type : fail('Only ordinary room enemies are supported.');
  /** @param {unknown} list */
  const sides = (list) =>
    Array.isArray(list) &&
    list.length > 0 &&
    list.length <= 16 &&
    list.every((n) => Number.isInteger(n) && n >= 0 && n <= 3)
      ? [...list]
      : fail('Use at least one door: N, E, S or W.');
  /**
   * @param {string} key
   * @param {number} max
   */
  const list = (key, max) =>
    Array.isArray(value[key]) && value[key].length <= max
      ? value[key]
      : fail('Use at most ' + max + ' ' + key + ' rows.');
  const id = text('id', 64);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) fail('Room ID must use letters, numbers and hyphens.');
  if (value.source !== null && !Object.hasOwn(ROOM_BLUEPRINTS, value.source)) fail('Unknown source room.');
  if (typeof value.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(value.color)) fail('Choose a room accent color.');
  // WHY: target, mix, overrides, waves and initialEnemies are checked and filled in below.
  const out = /** @type {RoomBlueprint} */ ({
    id,
    source: value.source,
    name: text('name', 48),
    arena: choice('arena', Object.keys(ROOM_EDITOR_ARENAS)),
    color: value.color,
    weapon: choice('weapon', ['none', ...Object.keys(WEAPONS)]),
    entry: number(value, 'entry', 0, 3, true),
    hazard: choice('hazard', ['none', 'air', 'heat']),
    hazardInterval: number(value, 'hazardInterval', 0.5, 60),
    supplies: bool('supplies'),
    supplyInterval: number(value, 'supplyInterval', 0.5, 120),
    mode: choice('mode', ['adaptive', 'schedule', 'layout']),
    duration: number(value, 'duration', 1, 600),
    cap: number(value, 'cap', 1, 200, true),
    burst: number(value, 'burst', 1, 50, true),
    interval: number(value, 'interval', 0.1, 30),
    startDelay: number(value, 'startDelay', 0, 30),
    warning: number(value, 'warning', 0, 5),
    surge: bool('surge'),
    adaptivePace: bool('adaptivePace'),
    doors: sides(value.doors),
    doorMode: choice('doorMode', ['cycle', 'random']),
    doorBatch: number(value, 'doorBatch', 1, 50, true),
    avoidPlayer: bool('avoidPlayer'),
    cycle: number(value, 'cycle', 1, 1000, true),
  });
  if (!Array.isArray(value.target) || value.target.length !== 2) fail('Set the early and late target counts.');
  out.target = [
    number(value.target, 0, 1, out.mode === 'adaptive' ? out.cap : 200, true),
    number(value.target, 1, 1, out.mode === 'adaptive' ? out.cap : 200, true),
  ];
  out.mix = list('mix', 30).map((row) => ({
    type: enemy(row?.type),
    weight: number(row, 'weight', 0, 1000),
    from: number(row, 'from', 0, out.cycle - 1, true),
  }));
  if (!out.mix.some((row) => row.weight > 0 && row.from === 0))
    fail('At least one enemy mix row needs positive weight starting at slot 1.');
  out.overrides = list('overrides', 64).map((row) => ({
    type: enemy(row?.type),
    at: number(row, 'at', 0, out.cycle - 1, true),
    every: number(row, 'every', 0, out.cycle, true),
  }));
  out.waves = list('waves', 40).map((row) => {
    enemy(row?.type);
    const limit = out.mode === 'schedule' ? out.duration : 600,
      at = number(row, 'at', 0, limit),
      every = number(row, 'every', 0, 600),
      until = number(row, 'until', at, limit);
    if (every > 0 && every < 0.1) fail('Repeated waves must be at least 0.1 seconds apart.');
    return { type: row.type, at, every, until, count: number(row, 'count', 1, 200, true), doors: sides(row.doors) };
  });
  const total = out.waves.reduce(
    (sum, w) => sum + w.count * (w.every ? Math.floor((w.until - w.at) / w.every + 1e-7) + 1 : 1),
    0,
  );
  if (total > 10000) fail('A timed room can contain at most 10,000 scheduled enemies.');
  const placed = value.initialEnemies ?? [];
  if (!Array.isArray(placed) || placed.length > 200) fail('Use at most 200 starting enemies.');
  if (placed.length > out.cap)
    fail('Starting enemies exceed the maximum active enemies. Raise the cap or remove a placement.');
  out.initialEnemies = placed.map((row) => {
    const type = enemy(row?.type),
      r = ENEMY_SPECS[type][2],
      b = ROOM_EDITOR_BOUNDS;
    return {
      type,
      x: number(row, 'x', b.l + r, b.r - r),
      y: number(row, 'y', b.t + r, b.b - r),
      facing: row.facing === undefined ? 0 : number(row, 'facing', 0, 360),
    };
  });
  return out;
}
/** @param {unknown} raw */
export function roomEditorParse(raw) {
  if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > 250000)
    throw new Error('Room files must be smaller than 250 KB.');
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('This is not valid room JSON.');
  }
  if (data?.format !== 'bmbp-room' || ![1, 2].includes(data.version))
    throw new Error('Choose a BMBP room export (version 1 or 2).');
  return roomEditorClean(data.room);
}
export function roomEditorRead() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE.roomEditor) || 'null');
    if (!saved) return;
    if (![1, 2].includes(saved.version) || !Array.isArray(saved.rooms) || saved.rooms.length > 50) throw new Error();
    const seen = new Set(),
      rooms = [];
    for (const value of saved.rooms) {
      const room = roomEditorClean(value);
      if (Object.hasOwn(ROOM_BLUEPRINTS, room.id) || seen.has(room.id)) throw new Error();
      seen.add(room.id);
      rooms.push(room);
    }
    roomEditor.rooms = rooms;
  } catch {
    roomEditor.status = 'Some saved rooms could not be loaded. You can import a room backup.';
    roomEditor.storageOK = false;
  }
}
/** @param {RoomBlueprint[]} rooms */
export function roomEditorPersist(rooms) {
  try {
    localStorage.setItem(STORAGE.roomEditor, JSON.stringify({ version: 2, rooms }));
    roomEditor.storageOK = true;
    roomEditor.rooms = rooms;
    return true;
  } catch {
    roomEditor.storageOK = false;
    roomEditorStatus('Browser storage is unavailable or full. Export your room to keep a copy.');
    return false;
  }
}
/**
 * One labelled input for the draft field at `path` (dotted, e.g. 'waves.0.at'): its value is of any type.
 * @param {string} path
 * @param {string} label
 * @param {RoomEditorFieldKind} [kind]
 * @param {Record<string, string> | null} [options] the choices of a 'select'
 * @param {number} [min]
 * @param {number} [max]
 * @param {number} [offset] added to a number for display (slots are shown from 1)
 */
export function roomEditorField(path, label, kind = 'number', options = null, min = 0, max = 600, offset = 0) {
  const v = path.split('.').reduce((/** @type {any} */ o, /** @type {string} */ k) => o?.[k], roomEditor.draft),
    id = 're-' + path.replaceAll('.', '-'),
    attrs = ' id="' + (path === 'name' ? 'reName' : id) + '" data-re-path="' + path + '"';
  let input;
  if (kind === 'select')
    input = '<select' + attrs + '>' + devOptions(/** @type {Record<string, string>} */ (options), v) + '</select>';
  else if (kind === 'check')
    return (
      '<label class="re-check"><input' +
      attrs +
      ' type="checkbox" ' +
      (v ? 'checked' : '') +
      '>' +
      escapeHTML(label) +
      '</label>'
    );
  else
    input =
      '<input' +
      attrs +
      ' type="' +
      (kind === 'doors' ? 'text' : kind) +
      '" ' +
      (kind === 'number'
        ? 'min="' + min + '" max="' + max + '" step="any" inputmode="decimal" data-offset="' + offset + '"'
        : '') +
      (kind === 'doors' ? ' data-kind="doors"' : '') +
      (path === 'name' ? ' maxlength="48"' : '') +
      ' value="' +
      escapeHTML(
        kind === 'doors'
          ? v.map((/** @type {number} */ n) => 'NESW'[n] || '?').join(', ')
          : typeof v === 'number'
            ? v + offset
            : v,
      ) +
      '">';
  return (
    '<label class="re-field" for="' +
    (path === 'name' ? 'reName' : id) +
    '"><span>' +
    escapeHTML(label) +
    '</span>' +
    input +
    '</label>'
  );
}
export function roomEditorRows() {
  const f = roomEditorField,
    p = /** @type {RoomBlueprint} */ (roomEditor.draft);
  $('reMix').innerHTML = p.mix
    .map(
      (row, i) =>
        '<div class="re-row">' +
        f('mix.' + i + '.type', 'Enemy', 'select', ROOM_EDITOR_ENEMIES) +
        f('mix.' + i + '.weight', 'Weight', 'number', null, 0, 1000) +
        f('mix.' + i + '.from', 'From slot', 'number', null, 1, p.cycle, 1) +
        '<button type="button" data-re-remove="mix" data-index="' +
        i +
        '" aria-label="Remove enemy mix row ' +
        (i + 1) +
        '">×</button></div>',
    )
    .join('');
  $('reOverrides').innerHTML =
    p.overrides
      .map(
        (row, i) =>
          '<div class="re-row">' +
          f('overrides.' + i + '.type', 'Enemy', 'select', ROOM_EDITOR_ENEMIES) +
          f('overrides.' + i + '.at', 'At slot', 'number', null, 1, p.cycle, 1) +
          f('overrides.' + i + '.every', 'Every N slots', 'number', null, 0, p.cycle) +
          '<button type="button" data-re-remove="overrides" data-index="' +
          i +
          '" aria-label="Remove override ' +
          (i + 1) +
          '">×</button></div>',
      )
      .join('') || '<p class="re-note">No fixed enemies. Every spawn uses the weighted mix.</p>';
  $('reWaves').innerHTML =
    p.waves
      .map(
        (row, i) =>
          '<div class="re-row re-wave">' +
          f('waves.' + i + '.type', 'Enemy', 'select', ROOM_EDITOR_ENEMIES) +
          f('waves.' + i + '.count', 'Enemies per wave', 'number', null, 1, 200) +
          f('waves.' + i + '.doors', 'Door order (N, E, S, W)', 'doors') +
          f('waves.' + i + '.at', 'Spawn at (s)', 'number', null, 0, p.duration) +
          f('waves.' + i + '.every', 'Repeat every (s) · 0 = once', 'number', null, 0, 600) +
          f('waves.' + i + '.until', 'Last repeat by (s)', 'number', null, 0, p.duration) +
          '<div class="re-row-actions"><span>WAVE ' +
          (i + 1) +
          '</span><div class="re-wave-tools"><button type="button" data-re-wave-action="duplicate" data-index="' +
          i +
          '" aria-label="Duplicate wave ' +
          (i + 1) +
          '">Duplicate</button><button type="button" data-re-wave-action="up" data-index="' +
          i +
          '" aria-label="Move wave ' +
          (i + 1) +
          ' earlier" ' +
          (i === 0 ? 'disabled' : '') +
          '>↑</button><button type="button" data-re-wave-action="down" data-index="' +
          i +
          '" aria-label="Move wave ' +
          (i + 1) +
          ' later" ' +
          (i === p.waves.length - 1 ? 'disabled' : '') +
          '>↓</button><button type="button" data-re-remove="waves" data-index="' +
          i +
          '">Remove wave ' +
          (i + 1) +
          '</button></div></div></div>',
      )
      .join('') || '<p class="re-note">Add a wave to bring enemies into this room.</p>';
}
