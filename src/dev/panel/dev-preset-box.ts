// The Presets tab: built-in setups, named presets (save, load, delete), settings files (export, import), the test
// report, "save session", and resetting every Dev Mode value.
import {devBox, devButton, devEl, devLabelled, devSelect} from './dev-dom.ts';
import {BUILT_IN_PRESETS, PRESET_TEXT, STATUS} from '../dev-text.data.ts';
import {MAX_IMPORT_BYTES, MAX_PRESET_NAME, type DevSettings} from '../model/dev-settings.ts';

export interface PresetHost {
  readonly values: DevSettings;
  readonly win: Window;
  status(text: string): void;
  valuesReplaced(): void;            // re-render and apply what can apply to a running test
  redraw(): void;                    // re-render only (the preset list changed, the values did not)
  exportSettings(): void;
  exportReport(): void;
  saveSession(): void;
}

function loadAll(t: PresetHost, values: Readonly<Record<string, unknown>>, name: string): void {
  t.values.replace(values, false);
  t.values.persist();
  t.valuesReplaced();
  t.status(name + STATUS.loaded);
}

function namedPresets(doc: Document, t: PresetHost): HTMLElement {
  const name = devEl(doc, 'input', {type: 'text', maxlength: String(MAX_PRESET_NAME), placeholder: PRESET_TEXT.nameHint,
    autocomplete: 'off'}) as HTMLInputElement;
  const names = t.values.presetNames(), chosen = names.includes(t.values.chosenPreset) ? t.values.chosenPreset : '';
  const list = devSelect(doc, [['', PRESET_TEXT.choose], ...names.map(n => [n, n] as const)], chosen);
  const save = () => {
    const result = t.values.savePreset(name.value), clean = name.value.trim().slice(0, MAX_PRESET_NAME);
    if (result === 'name') { t.status(STATUS.presetName); return; }
    if (result === 'limit') { t.status(STATUS.presetLimit); return; }
    t.redraw();
    t.status(result === 'saved' ? `${STATUS.presetSaved}${clean}.` : t.values.storage === 'bad' ? STATUS.presetHeld :
      STATUS.presetPageOnly);
  };
  const load = () => {
    if (!list.value || !t.values.loadPreset(list.value)) { t.status(STATUS.presetChoose); return; }
    t.valuesReplaced();
    t.status(list.value + STATUS.loaded);
  };
  const remove = () => {
    const pick = list.value;
    if (!pick || !t.values.deletePreset(pick)) { t.status(STATUS.presetChoose); return; }
    t.redraw();
    t.status(`${STATUS.presetDeleted}${pick}.`);
  };
  return devBox(doc, PRESET_TEXT.save, '',
    devEl(doc, 'div', {class: 'dev-row'}, devLabelled(doc, PRESET_TEXT.name, name, 'dmPresetName'),
      devButton(doc, PRESET_TEXT.saveButton, save, {'data-preset-action': 'save'})),
    devEl(doc, 'div', {class: 'dev-row'}, devLabelled(doc, PRESET_TEXT.saved, list, 'dmPresetList'),
      devButton(doc, PRESET_TEXT.load, load, {'data-preset-action': 'load'}),
      devButton(doc, PRESET_TEXT.remove, remove, {'data-preset-action': 'delete'})));
}

async function importFile(t: PresetHost, file: File): Promise<void> {
  if (file.size > MAX_IMPORT_BYTES) { t.status(STATUS.importTooLarge); return; }
  try {
    const got = t.values.importText(await file.text());
    t.valuesReplaced();
    t.status(`${STATUS.imported}${STATUS.loaded}${got.ignored ? ` ${got.ignored}${STATUS.ignored}` : ''}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    t.status(message === 'too large' ? STATUS.importTooLarge : message === 'kind' ? STATUS.importKind :
      STATUS.importFailed + message);
  }
}

function files(doc: Document, t: PresetHost): HTMLElement {
  const picker = devEl(doc, 'input', {type: 'file', accept: '.json,application/json', hidden: '',
    'aria-label': PRESET_TEXT.importButton}) as HTMLInputElement;
  picker.addEventListener('change', () => {
    const file = picker.files?.[0];
    if (file) void importFile(t, file).finally(() => { picker.value = ''; });
  });
  return devBox(doc, PRESET_TEXT.move, PRESET_TEXT.moveNote, devEl(doc, 'div', {class: 'dev-actions'},
    devButton(doc, PRESET_TEXT.exportButton, () => t.exportSettings(), {'data-preset-action': 'export'}),
    devButton(doc, PRESET_TEXT.importButton, () => picker.click(), {'data-preset-action': 'import'}),
    devButton(doc, PRESET_TEXT.report, () => t.exportReport(), {'data-preset-action': 'report'}),
    devButton(doc, PRESET_TEXT.session, () => t.saveSession(), {'data-preset-action': 'session'}), picker));
}

export function presetTools(doc: Document, t: PresetHost): HTMLElement[] {
  const builtIns = devEl(doc, 'div', {class: 'dev-actions'}, ...BUILT_IN_PRESETS.map(([id, label, name, values]) =>
    devButton(doc, label, () => loadAll(t, values, name), {'data-preset': id})));
  const reset = devEl(doc, 'details', {class: 'dev-group'}, devEl(doc, 'summary', {}, PRESET_TEXT.reset),
    devEl(doc, 'p', {class: 'dev-note'}, PRESET_TEXT.resetNote),
    devButton(doc, PRESET_TEXT.resetButton, () => loadAll(t, {}, PRESET_TEXT.defaults), {'data-preset': 'default'}));
  const storage = t.values.storage === 'ok' ? STATUS.storageOk : t.values.storage === 'bad' ? STATUS.storageBad :
    STATUS.storageOff;
  return [devBox(doc, PRESET_TEXT.builtIn, PRESET_TEXT.builtInNote, builtIns), namedPresets(doc, t), files(doc, t),
    reset, devEl(doc, 'p', {class: 'dev-note', 'data-storage': t.values.storage}, storage)];
}
