// The Room, Spawning and Import / export tabs. Field labels are the names validation messages use.
import {
  EDITOR_ARENAS, EDITOR_DOOR_MODES, EDITOR_DOOR_NAMES, EDITOR_ENEMIES, EDITOR_HAZARDS, EDITOR_MODES,
  EDITOR_WEAPON_LABELS,
} from '../model/editor-tables.data.ts';
import {editorPacingExplainer} from '../model/room-preview.ts';
import type {EditorRoom} from '../model/room-shape.ts';
import {edButton, edEl} from './editor-dom.ts';
import {roomField} from './editor-fields.ts';

export const EDITOR_ENEMY_CHOICES: Record<string, string> = Object.fromEntries(
  Object.entries(EDITOR_ENEMIES).map(([id, e]) => [id, e.label]));
const DOOR_CHOICES: Record<string, string> = Object.fromEntries(EDITOR_DOOR_NAMES.map((n, i) => [String(i), n]));

const grid = (doc: Document, ...kids: HTMLElement[]) => edEl(doc, 'div', {class: 're-grid'}, ...kids);
const note = (doc: Document, text: string) => edEl(doc, 'p', {class: 're-note'}, text);
const title = (doc: Document, text: string) => edEl(doc, 'h3', {class: 're-section-title'}, text);
// Wrap fields that only some spawn modes use; the editor hides them in the others.
const forModes = (e: HTMLElement, modes: string) => { e.dataset.modes = modes; return e; };

export function editorRoomPanel(doc: Document, r: EditorRoom): HTMLElement {
  return edEl(doc, 'div', {},
    grid(doc, roomField(doc, r, 'name', 'Room name', 'text'), roomField(doc, r, 'arena', 'Arena appearance', 'select',
      EDITOR_ARENAS), roomField(doc, r, 'color', 'Accent color', 'color'),
    roomField(doc, r, 'entry', 'Player entry', 'intSelect', DOOR_CHOICES),
    roomField(doc, r, 'weapon', 'First weapon pickup', 'select', EDITOR_WEAPON_LABELS),
    roomField(doc, r, 'hazard', 'Floor attacks', 'select', EDITOR_HAZARDS),
    roomField(doc, r, 'supplyInterval', 'Weapon supply interval (s)'),
    roomField(doc, r, 'hazardInterval', 'Floor attack interval (s)')),
    roomField(doc, r, 'supplies', 'Drop weapon supplies during combat', 'check'),
    note(doc, 'All arenas use the same four-door layout. Room tests start with 3 HP and a Bingo stored in Deep ' +
      'Pockets.'));
}

function adaptiveSection(doc: Document, r: EditorRoom): HTMLElement {
  const details = (summary: string, ...kids: HTMLElement[]) =>
    edEl(doc, 'details', {class: 're-details'}, edEl(doc, 'summary', {}, summary), ...kids);
  return forModes(edEl(doc, 'section', {id: 'reAdaptive'}, title(doc, 'Pace + entry doors'),
    grid(doc, roomField(doc, r, 'target.0', 'Early target count'), roomField(doc, r, 'target.1', 'Late target count'),
      roomField(doc, r, 'burst', 'Base group size'), roomField(doc, r, 'interval', 'Base group interval (s)'),
      roomField(doc, r, 'startDelay', 'First group delay (s)'),
      roomField(doc, r, 'doors', 'Door order (N, E, S, W)', 'doors'),
      roomField(doc, r, 'doorMode', 'Choose doors', 'select', EDITOR_DOOR_MODES),
      roomField(doc, r, 'doorBatch', 'Spawns before switching door')),
    roomField(doc, r, 'avoidPlayer', 'Use another allowed door when the player is camping an entrance', 'check'),
    roomField(doc, r, 'adaptivePace', 'Refill faster when the arena is quiet; slow down when crowded', 'check'),
    roomField(doc, r, 'surge', 'Add periodic surges and a final rush', 'check'),
    details('How adaptive pacing works', note(doc, editorPacingExplainer())),
    title(doc, 'Enemy mix'),
    note(doc, 'Weights set relative odds. A row becomes available at its “From slot” within each repeating cycle. ' +
      'Fixed enemies take priority.'),
    edEl(doc, 'div', {class: 're-rows', id: 'reMix', 'data-rows': 'mix'}),
    edButton(doc, '+ Add enemy', {class: 're-add', 'data-row-add': 'mix', id: 're-mix-add'}),
    details('Repeating spawn cycle + fixed enemies', grid(doc, roomField(doc, r, 'cycle', 'Spawn cycle length')),
      note(doc, 'Slots start at 1 and repeat when the cycle ends. “Every N slots” of 0 replaces just that slot. ' +
        'The first matching fixed enemy wins.'),
      edEl(doc, 'div', {class: 're-rows', id: 'reOverrides', 'data-rows': 'overrides'}),
      edButton(doc, '+ Add fixed enemy', {class: 're-add', 'data-row-add': 'overrides', id: 're-overrides-add'}))),
  'adaptive');
}

function scheduleSection(doc: Document): HTMLElement {
  return forModes(edEl(doc, 'section', {id: 'reSchedule'}, title(doc, 'Timed waves'),
    note(doc, 'Times are seconds after room entry. Counts are shared across each wave’s listed doors in order. ' +
      'Warnings appear before arrival when time allows. If the active cap is full, enemies queue until space ' +
      'opens; queued enemies still arrive after the clock ends. Clear them all to finish.'),
    edEl(doc, 'div', {class: 're-rows', id: 'reWaves', 'data-rows': 'waves'}),
    edButton(doc, '+ Add wave', {class: 're-add', 'data-row-add': 'waves', id: 're-waves-add'})), 'schedule');
}

export function editorSpawningPanel(doc: Document, r: EditorRoom): HTMLElement {
  return edEl(doc, 'div', {},
    grid(doc, roomField(doc, r, 'mode', 'Spawning mode', 'select', EDITOR_MODES),
      forModes(roomField(doc, r, 'duration', 'Arrival duration (s)'), 'adaptive schedule'),
      roomField(doc, r, 'cap', 'Maximum active enemies'),
      forModes(roomField(doc, r, 'warning', 'Door warning (s)'), 'adaptive schedule')),
    forModes(note(doc, 'Only the starting enemies from the Layout tab fight here: no doors open and there is no ' +
      'arrival timer. Defeat them all to finish the room.'), 'layout'),
    adaptiveSection(doc, r), scheduleSection(doc));
}

// The rows of one list (enemy mix, fixed enemies or timed waves).
export function editorRows(doc: Document, r: EditorRoom, list: 'mix' | 'overrides' | 'waves'): HTMLElement[] {
  const remove = (i: number, label: string) => edButton(doc, '×', {class: 're-remove', 'data-row-remove': list,
    'data-index': i, 'aria-label': label, id: `re-${list}-${i}-remove`});
  if (list === 'mix') {
    return r.mix.map((_, i) => edEl(doc, 'div', {class: 're-row'},
      roomField(doc, r, `mix.${i}.type`, 'Enemy', 'select', EDITOR_ENEMY_CHOICES),
      roomField(doc, r, `mix.${i}.weight`, 'Weight'),
      roomField(doc, r, `mix.${i}.from`, 'From slot'), remove(i, `Remove enemy mix row ${i + 1}`)));
  }
  if (list === 'overrides') {
    const rows = r.overrides.map((_, i) => edEl(doc, 'div', {class: 're-row'},
      roomField(doc, r, `overrides.${i}.type`, 'Enemy', 'select', EDITOR_ENEMY_CHOICES),
      roomField(doc, r, `overrides.${i}.at`, 'At slot'), roomField(doc, r, `overrides.${i}.every`, 'Every N slots'),
      remove(i, `Remove fixed enemy ${i + 1}`)));
    return rows.length ? rows : [note(doc, 'No fixed enemies. Every spawn uses the weighted mix.')];
  }
  const rows = r.waves.map((_, i) => waveRow(doc, r, i));
  return rows.length ? rows : [note(doc, 'Add a wave to bring enemies into this room.')];
}

function waveRow(doc: Document, r: EditorRoom, i: number): HTMLElement {
  const tool = (label: string, action: string, aria: string, disabled = false) => edButton(doc, label, {
    'data-wave-action': action, 'data-index': i, 'aria-label': aria, disabled, id: `re-waves-${i}-${action}`});
  return edEl(doc, 'div', {class: 're-row re-wave'},
    roomField(doc, r, `waves.${i}.type`, 'Enemy', 'select', EDITOR_ENEMY_CHOICES),
    roomField(doc, r, `waves.${i}.count`, 'Enemies per wave'),
    roomField(doc, r, `waves.${i}.doors`, 'Door order (N, E, S, W)', 'doors'),
    roomField(doc, r, `waves.${i}.at`, 'Spawn at (s)'),
    roomField(doc, r, `waves.${i}.every`, 'Repeat every (s) · 0 = once'),
    roomField(doc, r, `waves.${i}.until`, 'Last repeat by (s)'),
    edEl(doc, 'div', {class: 're-row-actions'}, edEl(doc, 'span', {}, `WAVE ${i + 1}`),
      edEl(doc, 'div', {class: 're-wave-tools'}, tool('Duplicate', 'duplicate', `Duplicate wave ${i + 1}`),
        tool('↑', 'up', `Move wave ${i + 1} earlier`, i === 0),
        tool('↓', 'down', `Move wave ${i + 1} later`, i === r.waves.length - 1),
        edButton(doc, `Remove wave ${i + 1}`, {'data-row-remove': 'waves', 'data-index': i,
          id: `re-waves-${i}-remove`}))));
}

export function editorSharePanel(doc: Document): HTMLElement {
  return edEl(doc, 'div', {},
    title(doc, 'Take your room with you'),
    note(doc, 'Export a room file to back it up, share it, or hand it off for a game update. Import a file or ' +
      'paste an exported room below. Imports open as new drafts.'),
    edEl(doc, 'div', {class: 're-share-actions'}, edButton(doc, 'Import room file', {id: 'reImportFileButton'}),
      edButton(doc, 'Copy current room JSON', {id: 'reCopyJSON'})),
    edEl(doc, 'input', {id: 'reImportFile', class: 're-file', type: 'file', accept: '.json,application/json',
      tabindex: -1, 'aria-hidden': 'true'}),
    edEl(doc, 'div', {class: 're-field'}, edEl(doc, 'label', {for: 'reJSON'}, 'Room JSON'),
      edEl(doc, 'textarea', {id: 'reJSON', spellcheck: 'false', rows: 10})),
    edEl(doc, 'div', {class: 're-share-actions'}, edButton(doc, 'Import pasted JSON', {id: 'reImportJSON'})),
    note(doc, 'Rooms save only on this device. Room files contain ordinary enemies and their spawn settings. ' +
      'Maximum file size: 250 KB. Files from the previous version of the game open too.'));
}
