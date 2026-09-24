// Dev Mode's saved values and named presets, keyed by tuning key (the legacy dv() names). Dev Mode checks each value
// against its tuning declaration when it loads them; here only the shape and the limits are checked.
import type {DevPresets, DevValues, SaveKey} from './persistence-types.ts';

export const DEV_LIMITS = {presets: 20, presetName: 40, keys: 2000, keyLength: 100, text: 200} as const;

// Plain values only; unknown shapes are skipped one by one rather than failing the whole file.
export function devValuesFrom(raw: unknown): DevValues | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: DevValues = {};
  for (const [key, v] of Object.entries(raw).slice(0, DEV_LIMITS.keys)) {
    if (key.length > DEV_LIMITS.keyLength || key === '__proto__') continue;
    if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) out[key] = v;
    else if (typeof v === 'string' && v.length <= DEV_LIMITS.text) out[key] = v;
  }
  return out;
}

// The first 20 presets whose names fit (the legacy rule); a preset that is not an object is dropped.
export function devPresetsFrom(raw: unknown): DevPresets | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>, values = devValuesFrom(r.values ?? {});
  if (!values) return undefined;
  const presets: Record<string, DevValues> = {};
  const saved = r.presets && typeof r.presets === 'object' && !Array.isArray(r.presets) ? r.presets : {};
  for (const [name, v] of Object.entries(saved).slice(0, DEV_LIMITS.presets)) {
    const clean = devValuesFrom(v);
    if (clean && name.length <= DEV_LIMITS.presetName && name !== '__proto__') presets[name] = clean;
  }
  return {values, presets};
}

export const devPresetsKey: SaveKey<DevPresets> = {
  name: 'bmbp2-dev', version: 1, maxBytes: 600_000, defaults: () => ({values: {}, presets: {}}),
  read: raw => devPresetsFrom(raw),
};
