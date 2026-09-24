// Dev Mode's values: only the settings that differ from their defaults, checked against their declarations, saved in
// the browser (persistence's devPresetsKey) with up to 20 named presets, and moved between copies as settings files.
// Saved values never change a normal game; they apply only to Dev Mode tests.
import {DEV_LIMITS, devPresetsKey, type Store} from '../../persistence/persistence-api.ts';
import {normalizeTuning, type TuningDecl, type TuningValue} from '../../tuning/tuning-api.ts';

export type DevValueMap = Record<string, TuningValue>;

export const MAX_PRESETS = DEV_LIMITS.presets, MAX_PRESET_NAME = DEV_LIMITS.presetName, MAX_IMPORT_BYTES = 250_000;
const FILE_KIND = 'bmbp-dev-settings';

const blank = <T>(): Record<string, T> => Object.create(null) as Record<string, T>;
// Own properties only, so names such as "__proto__" stay ordinary keys.
function putOwn<T>(map: Record<string, T>, key: string, value: T): void {
  Object.defineProperty(map, key, {value, enumerable: true, configurable: true, writable: true});
}

// A value from the panel or a file, checked strictly: the clean value, or the reason it cannot apply.
export function checkDevValue(d: TuningDecl, raw: unknown): {value: TuningValue} | {error: string} {
  if (d.type === 'check' && typeof raw !== 'boolean') return {error: `Use true or false for ${d.label}.`};
  if (d.type === 'select' && (typeof raw !== 'string' || !Object.hasOwn(d.options, raw))) {
    return {error: `Invalid option for ${d.label}.`};
  }
  let v = raw;
  if (d.type === 'num') {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return {error: `Enter a finite number for ${d.label}.`};
    v = d.step ? d.min + Math.round((raw - d.min) / d.step) * d.step : raw;
  }
  const clean = normalizeTuning(d, v);
  return clean === undefined ? {error: `Invalid value for ${d.label}.`} : {value: clean};
}

export class DevSettings {
  private readonly byKey: Record<string, TuningDecl> = blank();
  private values: DevValueMap = blank();
  presets: Record<string, DevValueMap> = blank();
  chosenPreset = '';                  // the preset last saved or loaded, kept selected in the list
  private readonly store: Store;
  storage: 'ok' | 'off' | 'bad' = 'ok';

  constructor(decls: readonly TuningDecl[], store: Store) {
    for (const d of decls) if (!(d.key in this.byKey)) putOwn(this.byKey, d.key, d);
    this.store = store;
    const saved = store.load(devPresetsKey);
    // Saved values that cannot be read (or come from a newer version) are left alone; no storage at all is "off".
    const state = store.state(devPresetsKey);
    this.storage = state === 'unreadable' || state === 'newer' ? 'bad'
      : state === 'blocked' || !store.ok ? 'off' : 'ok';
    this.replace(saved.values, false);
    for (const [name, map] of Object.entries(saved.presets)) putOwn(this.presets, name, this.clean(map, false).values);
  }

  decl(key: string): TuningDecl | undefined { return this.byKey[key]; }
  get(key: string): TuningValue {
    const v = this.values[key];
    return v !== undefined ? v : this.byKey[key]?.def ?? 0;
  }
  num(key: string): number { const v = this.get(key); return typeof v === 'number' ? v : Number(v) || 0; }
  str(key: string): string { return String(this.get(key)); }
  bool(key: string): boolean { return this.get(key) === true; }
  isChanged(key: string): boolean { return this.values[key] !== undefined; }
  changed(): DevValueMap { return {...this.values}; }
  changedCount(): number { return Object.keys(this.values).length; }

  // Set one value from the panel. Returns null, or the reason it was refused (the old value stays).
  set(key: string, raw: unknown): string | null {
    const d = this.byKey[key];
    if (!d) return `Unknown setting: ${key}.`;
    const got = checkDevValue(d, raw);
    if ('error' in got) return got.error;
    if (got.value === d.def) delete this.values[key]; else putOwn(this.values, key, got.value);
    this.persist();
    return null;
  }

  reset(keys: readonly string[]): void {
    for (const k of keys) delete this.values[k];
    this.persist();
  }

  // Replace every value (a preset, a file, the saved data). Strict: the first invalid value throws its reason.
  replace(values: Readonly<Record<string, unknown>>, strict: boolean): {ignored: number} {
    const got = this.clean(values, strict);
    this.values = got.values;
    return {ignored: got.ignored};
  }

  private clean(values: Readonly<Record<string, unknown>>, strict: boolean): {values: DevValueMap; ignored: number} {
    const out = blank<TuningValue>();
    let ignored = 0;
    for (const [key, raw] of Object.entries(values)) {
      const d = this.byKey[key];
      if (!d) { ignored++; continue; }
      const got = checkDevValue(d, raw);
      if ('error' in got) { if (strict) throw new Error(got.error); ignored++; continue; }
      if (got.value !== d.def) putOwn(out, key, got.value);
    }
    return {values: out, ignored};
  }

  persist(): boolean {
    if (this.storage === 'bad') return false;
    const ok = this.store.save(devPresetsKey, {values: this.values, presets: this.presets});
    this.storage = ok ? 'ok' : 'off';
    return ok;
  }

  presetNames(): string[] { return Object.keys(this.presets); }

  // Save the current values under a name: saved, saved for this page only, or why not.
  savePreset(rawName: string): 'saved' | 'pageOnly' | 'name' | 'limit' {
    const name = rawName.trim().slice(0, MAX_PRESET_NAME);
    if (!name || name === '__proto__') return 'name';
    if (!Object.hasOwn(this.presets, name) && this.presetNames().length >= MAX_PRESETS) return 'limit';
    putOwn(this.presets, name, {...this.values});
    this.chosenPreset = name;
    return this.persist() ? 'saved' : 'pageOnly';
  }
  loadPreset(name: string): boolean {
    if (!Object.hasOwn(this.presets, name)) return false;
    this.replace(this.presets[name] ?? {}, false);
    this.chosenPreset = name;
    this.persist();
    return true;
  }
  deletePreset(name: string): boolean {
    if (!Object.hasOwn(this.presets, name)) return false;
    delete this.presets[name];
    if (this.chosenPreset === name) this.chosenPreset = '';
    this.persist();
    return true;
  }

  // A settings file: changed values only, with a version, so new defaults reach old files.
  exportText(): string { return JSON.stringify({version: 2, kind: FILE_KIND, values: this.values}, null, 2); }

  // Read a settings file. Version 2 files (this game) hold changed values and must be valid throughout. Version 1
  // files (the legacy game) hold every value of an older list: settings that no longer exist or no longer accept
  // that value are skipped and counted.
  importText(text: string): {ignored: number} {
    if (text.length > MAX_IMPORT_BYTES) throw new Error('too large');
    const data = JSON.parse(text) as {version?: unknown; kind?: unknown; values?: unknown};
    if (!data || (data.version !== 1 && data.version !== 2) || data.kind !== FILE_KIND ||
      typeof data.values !== 'object' || data.values === null || Array.isArray(data.values)) throw new Error('kind');
    const got = this.replace(data.values as Record<string, unknown>, data.version === 2);
    this.persist();
    return got;
  }
}
