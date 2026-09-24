// Form fields bound to a room path (data-path). Each field has a stable id, an error line the validation fills, and
// number fields take their min/max from the room rules (refreshed after every edit, so they never go stale).
import {EDITOR_DOOR_LETTERS} from '../model/editor-tables.data.ts';
import {editorFieldRange, parseEditorDoors, readRoomPath} from '../model/room-rules.ts';
import type {EditorRoom} from '../model/room-shape.ts';
import {edEl, edFieldId, edOptions} from './editor-dom.ts';

export type EditorFieldKind = 'number' | 'text' | 'select' | 'intSelect' | 'check' | 'doors' | 'color';
export type EditorFieldControl = HTMLInputElement | HTMLSelectElement;

const doorsText = (v: unknown) =>
  (Array.isArray(v) ? v.map(n => EDITOR_DOOR_LETTERS[n as number] ?? '?').join(', ') : '');

function displayValue(room: EditorRoom, path: string, kind: EditorFieldKind): string {
  const v = readRoomPath(room, path);
  if (kind === 'doors') return doorsText(v);
  if (kind === 'number') {
    const offset = editorFieldRange(room, path)?.offset ?? 0;
    return typeof v === 'number' && Number.isFinite(v) ? String(v + offset) : '';
  }
  return v === undefined || v === null ? '' : String(v);
}

function control(doc: Document, room: EditorRoom, path: string, kind: EditorFieldKind,
  choices: Record<string, string>): EditorFieldControl {
  const id = edFieldId(path), base = {id, 'data-path': path, 'aria-describedby': `${id}-error`};
  if (kind === 'select' || kind === 'intSelect') {
    const s = edEl(doc, 'select', {...base, 'data-kind': kind},
      ...edOptions(doc, choices, displayValue(room, path, kind)));
    s.value = displayValue(room, path, kind);
    return s;
  }
  const type = kind === 'check' ? 'checkbox' : kind === 'doors' ? 'text' : kind;
  const input = edEl(doc, 'input', {...base, type, 'data-kind': kind, spellcheck: kind === 'text' ? 'true' : 'false',
    autocomplete: 'off', maxlength: path === 'name' ? 48 : kind === 'doors' ? 60 : undefined,
    step: kind === 'number' ? 'any' : undefined, inputmode: kind === 'number' ? 'decimal' : undefined});
  if (kind === 'check') input.checked = readRoomPath(room, path) === true;
  else input.value = displayValue(room, path, kind);
  syncFieldLimits(input, room);
  return input;
}

// One labelled field. choices: the options of a select.
export function roomField(doc: Document, room: EditorRoom, path: string, label: string,
  kind: EditorFieldKind = 'number', choices: Record<string, string> = {}): HTMLElement {
  const input = control(doc, room, path, kind, choices), id = input.id;
  const error = edEl(doc, 'span', {class: 're-error', id: `${id}-error`, hidden: true});
  if (kind === 'check') {
    return edEl(doc, 'div', {class: 're-check-field'}, edEl(doc, 'label', {class: 're-check', for: id}, input, label),
      error);
  }
  return edEl(doc, 'div', {class: 're-field'}, edEl(doc, 'label', {for: id}, label), input, error);
}

// The draft value a control holds now.
export function fieldControlValue(c: EditorFieldControl): unknown {
  const kind = c.dataset.kind;
  if (c instanceof HTMLInputElement && c.type === 'checkbox') return c.checked;
  if (kind === 'doors') return parseEditorDoors(c.value);
  if (kind === 'intSelect') return Number(c.value);
  if (kind === 'number') return c.value.trim() === '' ? NaN : Number(c.value) - Number(c.dataset.offset ?? 0);
  return c.value;
}

export function syncFieldLimits(c: EditorFieldControl, room: EditorRoom): void {
  if (c.dataset.kind !== 'number') return;
  const r = editorFieldRange(room, c.dataset.path ?? '');
  if (!r) return;
  const shown = (n: number) => String(Math.round((n + r.offset) * 100) / 100), min = shown(r.min), max = shown(r.max);
  if (c.getAttribute('min') !== min) c.setAttribute('min', min);
  if (c.getAttribute('max') !== max) c.setAttribute('max', max);
  c.dataset.offset = String(r.offset);
}

// Show the draft's value in a control the player is not typing in (drags, undo, re-clamped positions).
export function syncFieldControl(c: EditorFieldControl, room: EditorRoom, focused: Element | null): void {
  syncFieldLimits(c, room);
  if (c === focused) return;
  const path = c.dataset.path ?? '', kind = (c.dataset.kind ?? 'text') as EditorFieldKind;
  if (c instanceof HTMLInputElement && c.type === 'checkbox') c.checked = readRoomPath(room, path) === true;
  else {
    const v = displayValue(room, path, kind);
    if (c.value !== v) c.value = v;
  }
}

// Mark a control invalid (or clear it) and fill its error line.
export function markFieldControl(c: EditorFieldControl, message: string): void {
  const error = c.ownerDocument.getElementById(`${c.id}-error`);
  if (message) c.setAttribute('aria-invalid', 'true'); else c.removeAttribute('aria-invalid');
  if (error) { if (error.textContent !== message) error.textContent = message; error.hidden = !message; }
}
