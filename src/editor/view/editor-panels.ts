// The Room, Spawning and Import / export tabs. Field labels are the names validation messages use (editor.field.*).
import {t, upper} from '../../lang/lang-api.ts';
import {
  EDITOR_ARENAS, EDITOR_DOOR_MODES, EDITOR_DOOR_NAMES, EDITOR_ENEMIES, EDITOR_HAZARDS, EDITOR_MODES, EDITOR_WEAPONS,
} from '../model/editor-tables.data.ts';
import {editorPacingExplainer} from '../model/room-preview.ts';
import {editorEnemyLabel, type EditorRoom} from '../model/room-shape.ts';
import {edButton, edEl} from './editor-dom.ts';
import {roomField} from './editor-fields.ts';

// An option list in the player's language: each value with the words of its line.
export const editorChoices = (lines: Readonly<Record<string, string>>): Record<string, string> =>
  Object.fromEntries(Object.entries(lines).map(([value, id]) => [value, t(id)]));
export const editorEnemyChoices = (): Record<string, string> =>
  Object.fromEntries(Object.keys(EDITOR_ENEMIES).map(id => [id, editorEnemyLabel(id)]));
const doorChoices = (): Record<string, string> =>
  Object.fromEntries(EDITOR_DOOR_NAMES.map((id, i) => [String(i), t(id)]));
// The first weapon pickup: none, or a weapon by its shared name.
const weaponChoices = (): Record<string, string> => Object.fromEntries(EDITOR_WEAPONS.map(id =>
  [id, id === 'none' ? t('editor.weapon.none') : t(`weapon.${id}.name`)]));

const grid = (doc: Document, ...kids: HTMLElement[]) => edEl(doc, 'div', {class: 're-grid'}, ...kids);
const note = (doc: Document, text: string) => edEl(doc, 'p', {class: 're-note'}, text);
const title = (doc: Document, text: string) => edEl(doc, 'h3', {class: 're-section-title'}, text);
// Wrap fields that only some spawn modes use; the editor hides them in the others.
const forModes = (e: HTMLElement, modes: string) => { e.dataset.modes = modes; return e; };

export function editorRoomPanel(doc: Document, r: EditorRoom): HTMLElement {
  return edEl(doc, 'div', {},
    grid(doc, roomField(doc, r, 'name', t('editor.field.name'), 'text'),
      roomField(doc, r, 'arena', t('editor.field.arena'), 'select', editorChoices(EDITOR_ARENAS)),
      roomField(doc, r, 'color', t('editor.field.color'), 'color'),
      roomField(doc, r, 'entry', t('editor.field.entry'), 'intSelect', doorChoices()),
      roomField(doc, r, 'weapon', t('editor.field.weapon'), 'select', weaponChoices()),
      roomField(doc, r, 'hazard', t('editor.field.hazard'), 'select', editorChoices(EDITOR_HAZARDS)),
      roomField(doc, r, 'supplyInterval', t('editor.field.supply_interval')),
      roomField(doc, r, 'hazardInterval', t('editor.field.hazard_interval'))),
    roomField(doc, r, 'supplies', t('editor.field.supplies'), 'check'),
    note(doc, t('editor.room.note')));
}

function adaptiveSection(doc: Document, r: EditorRoom): HTMLElement {
  const details = (summary: string, ...kids: HTMLElement[]) =>
    edEl(doc, 'details', {class: 're-details'}, edEl(doc, 'summary', {}, summary), ...kids);
  return forModes(edEl(doc, 'section', {id: 'reAdaptive'}, title(doc, t('editor.adaptive.title')),
    grid(doc, roomField(doc, r, 'target.0', t('editor.field.target_early')),
      roomField(doc, r, 'target.1', t('editor.field.target_late')),
      roomField(doc, r, 'burst', t('editor.field.burst')), roomField(doc, r, 'interval', t('editor.field.interval')),
      roomField(doc, r, 'startDelay', t('editor.field.start_delay')),
      roomField(doc, r, 'doors', t('editor.field.doors'), 'doors'),
      roomField(doc, r, 'doorMode', t('editor.field.door_mode'), 'select', editorChoices(EDITOR_DOOR_MODES)),
      roomField(doc, r, 'doorBatch', t('editor.field.door_batch'))),
    roomField(doc, r, 'avoidPlayer', t('editor.field.avoid_player'), 'check'),
    roomField(doc, r, 'adaptivePace', t('editor.field.adaptive_pace'), 'check'),
    roomField(doc, r, 'surge', t('editor.field.surge'), 'check'),
    details(t('editor.adaptive.how'), note(doc, editorPacingExplainer())),
    title(doc, t('editor.mix.title')),
    note(doc, t('editor.mix.note')),
    edEl(doc, 'div', {class: 're-rows', id: 'reMix', 'data-rows': 'mix'}),
    edButton(doc, t('editor.mix.add'), {class: 're-add', 'data-row-add': 'mix', id: 're-mix-add'}),
    details(t('editor.cycle.title'), grid(doc, roomField(doc, r, 'cycle', t('editor.field.cycle'))),
      note(doc, t('editor.cycle.note')),
      edEl(doc, 'div', {class: 're-rows', id: 'reOverrides', 'data-rows': 'overrides'}),
      edButton(doc, t('editor.overrides.add'), {class: 're-add', 'data-row-add': 'overrides',
        id: 're-overrides-add'}))),
  'adaptive');
}

function scheduleSection(doc: Document): HTMLElement {
  return forModes(edEl(doc, 'section', {id: 'reSchedule'}, title(doc, t('editor.schedule.title')),
    note(doc, t('editor.schedule.note')),
    edEl(doc, 'div', {class: 're-rows', id: 'reWaves', 'data-rows': 'waves'}),
    edButton(doc, t('editor.waves.add'), {class: 're-add', 'data-row-add': 'waves', id: 're-waves-add'})), 'schedule');
}

export function editorSpawningPanel(doc: Document, r: EditorRoom): HTMLElement {
  return edEl(doc, 'div', {},
    grid(doc, roomField(doc, r, 'mode', t('editor.field.mode'), 'select', editorChoices(EDITOR_MODES)),
      forModes(roomField(doc, r, 'duration', t('editor.field.duration')), 'adaptive schedule'),
      roomField(doc, r, 'cap', t('editor.field.cap')),
      forModes(roomField(doc, r, 'warning', t('editor.field.warning')), 'adaptive schedule')),
    forModes(note(doc, t('editor.layout_only.note')), 'layout'),
    adaptiveSection(doc, r), scheduleSection(doc));
}

// The rows of one list (enemy mix, fixed enemies or timed waves).
export function editorRows(doc: Document, r: EditorRoom, list: 'mix' | 'overrides' | 'waves'): HTMLElement[] {
  const remove = (i: number, label: string) => edButton(doc, '×', {class: 're-remove', 'data-row-remove': list,
    'data-index': i, 'aria-label': label, id: `re-${list}-${i}-remove`});
  const enemies = editorEnemyChoices();
  if (list === 'mix') {
    return r.mix.map((_, i) => edEl(doc, 'div', {class: 're-row'},
      roomField(doc, r, `mix.${i}.type`, t('editor.field.enemy'), 'select', enemies),
      roomField(doc, r, `mix.${i}.weight`, t('editor.field.weight')),
      roomField(doc, r, `mix.${i}.from`, t('editor.field.from')),
      remove(i, t('editor.rows.remove_mix', {row: i + 1}))));
  }
  if (list === 'overrides') {
    const rows = r.overrides.map((_, i) => edEl(doc, 'div', {class: 're-row'},
      roomField(doc, r, `overrides.${i}.type`, t('editor.field.enemy'), 'select', enemies),
      roomField(doc, r, `overrides.${i}.at`, t('editor.field.at_slot')),
      roomField(doc, r, `overrides.${i}.every`, t('editor.field.every_slots')),
      remove(i, t('editor.rows.remove_fixed', {row: i + 1}))));
    return rows.length ? rows : [note(doc, t('editor.rows.no_fixed'))];
  }
  const rows = r.waves.map((_, i) => waveRow(doc, r, i, enemies));
  return rows.length ? rows : [note(doc, t('editor.rows.no_waves'))];
}

function waveRow(doc: Document, r: EditorRoom, i: number, enemies: Record<string, string>): HTMLElement {
  const tool = (label: string, action: string, aria: string, disabled = false) => edButton(doc, label, {
    'data-wave-action': action, 'data-index': i, 'aria-label': aria, disabled, id: `re-waves-${i}-${action}`});
  const wave = i + 1;
  return edEl(doc, 'div', {class: 're-row re-wave'},
    roomField(doc, r, `waves.${i}.type`, t('editor.field.enemy'), 'select', enemies),
    roomField(doc, r, `waves.${i}.count`, t('editor.field.count')),
    roomField(doc, r, `waves.${i}.doors`, t('editor.field.doors'), 'doors'),
    roomField(doc, r, `waves.${i}.at`, t('editor.field.spawn_at')),
    roomField(doc, r, `waves.${i}.every`, t('editor.field.repeat_form')),
    roomField(doc, r, `waves.${i}.until`, t('editor.field.until')),
    edEl(doc, 'div', {class: 're-row-actions'}, edEl(doc, 'span', {}, upper(t('editor.wave.label', {wave}))),
      edEl(doc, 'div', {class: 're-wave-tools'},
        tool(t('editor.wave.duplicate'), 'duplicate', t('editor.wave.duplicate_spoken', {wave})),
        tool('↑', 'up', t('editor.wave.earlier_spoken', {wave}), i === 0),
        tool('↓', 'down', t('editor.wave.later_spoken', {wave}), i === r.waves.length - 1),
        edButton(doc, t('editor.wave.remove', {wave}), {'data-row-remove': 'waves', 'data-index': i,
          id: `re-waves-${i}-remove`}))));
}

export function editorSharePanel(doc: Document): HTMLElement {
  return edEl(doc, 'div', {},
    title(doc, t('editor.share.title')),
    note(doc, t('editor.share.note')),
    edEl(doc, 'div', {class: 're-share-actions'}, edButton(doc, t('editor.share.import_file'),
      {id: 'reImportFileButton'}), edButton(doc, t('editor.share.copy'), {id: 'reCopyJSON'})),
    edEl(doc, 'input', {id: 'reImportFile', class: 're-file', type: 'file', accept: '.json,application/json',
      tabindex: -1, 'aria-hidden': 'true'}),
    edEl(doc, 'div', {class: 're-field'}, edEl(doc, 'label', {for: 'reJSON'}, t('editor.share.json')),
      edEl(doc, 'textarea', {id: 'reJSON', spellcheck: 'false', rows: 10})),
    edEl(doc, 'div', {class: 're-share-actions'}, edButton(doc, t('editor.share.import_json'), {id: 'reImportJSON'})),
    note(doc, t('editor.share.limits')));
}
