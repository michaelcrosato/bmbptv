// Tuning: every tunable value is declared once, next to the code that reads it (default, label, range, Dev Mode
// tab). A run's table is built from the declarations plus any Dev Mode values; the simulation reads it with tv().
// Dev Mode changes during a run arrive as recorded commands, so sessions replay them exactly.
import {clamp, hashValue} from '../core/core-api.ts';

export type TuningValue = number | boolean | string;

// tab: the Dev Mode tab; group: its heading there; unit: shown after the value; when: when a change applies.
interface DeclBase { label: string; tab: string; group?: string; help?: string; unit?: string; when?: string }
export interface NumDecl extends DeclBase { type: 'num'; def: number; min: number; max: number; step?: number }
export interface CheckDecl extends DeclBase { type: 'check'; def: boolean }
export interface SelectDecl extends DeclBase { type: 'select'; def: string; options: Readonly<Record<string, string>> }
export type TuningSpec = NumDecl | CheckDecl | SelectDecl;
export type TuningDecl = TuningSpec & {key: string};

// A typed handle for one value: carries its default, so reading never needs a fallback at the call site.
export interface TuningKey<T extends TuningValue> { readonly key: string; readonly def: T }
type KeyOf<S extends TuningSpec> = TuningKey<S extends NumDecl ? number : S extends CheckDecl ? boolean : string>;
export type TuningKeys<M extends Record<string, TuningSpec>> = {readonly [K in keyof M]: KeyOf<M[K]>};

export interface TuningGroup<M extends Record<string, TuningSpec>> { keys: TuningKeys<M>; decls: readonly TuningDecl[] }

// defineTuning('weapon.rocket', {blast: {type: 'num', def: 61, min: 10, max: 200, label: 'Blast radius', tab: ...}})
// gives keys.blast = {key: 'weapon.rocket.blast', def: 61}.
export function defineTuning<const M extends Record<string, TuningSpec>>(prefix: string, specs: M): TuningGroup<M> {
  const keys: Record<string, TuningKey<TuningValue>> = {};
  const decls: TuningDecl[] = [];
  for (const name of Object.keys(specs)) {
    const spec = specs[name] as TuningSpec;
    const key = prefix ? `${prefix}.${name}` : name;
    keys[name] = Object.freeze({key, def: spec.def});
    decls.push(Object.freeze({...spec, key}));
  }
  return {keys: Object.freeze(keys) as TuningKeys<M>, decls: Object.freeze(decls)};
}

export interface TuningTable {
  readonly values: Readonly<Record<string, TuningValue>>;   // only values that differ from their defaults
  readonly decls: Readonly<Record<string, TuningDecl>>;
  readonly hash: string;
}

// Clamp and round a value to its declaration; undefined when it cannot apply.
export function normalizeTuning(decl: TuningDecl, value: unknown): TuningValue | undefined {
  if (decl.type === 'check') return typeof value === 'boolean' ? value : undefined;
  if (decl.type === 'select') {
    return typeof value === 'string' && Object.hasOwn(decl.options, value) ? value : undefined;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const n = clamp(value, decl.min, decl.max);
  // + 0: never -0 (a Dev value typed as -0), which a recorded session carries as 0.
  return (decl.step === 1 ? Math.round(n) : Math.round(n * 100000) / 100000) + 0;
}

export function buildTuningTable(decls: readonly TuningDecl[],
  overrides: Readonly<Record<string, unknown>> = {}): TuningTable {
  const byKey: Record<string, TuningDecl> = {};
  for (const d of [...decls].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))) byKey[d.key] = d;
  const values: Record<string, TuningValue> = {};
  for (const key of Object.keys(overrides).sort()) {
    const decl = byKey[key];
    if (!decl) continue;
    const v = normalizeTuning(decl, overrides[key]);
    if (v !== undefined && v !== decl.def) values[key] = v;
  }
  return Object.freeze({values: Object.freeze(values), decls: Object.freeze(byKey),
    hash: hashValue(values)});
}

// A table with one value changed (Dev Mode's tuning command).
export function withTuning(table: TuningTable, key: string, value: unknown): TuningTable {
  const decl = table.decls[key];
  if (!decl) return table;
  return buildTuningTable(Object.values(table.decls), {...table.values, [key]: value});
}

export const DEFAULT_TUNING: TuningTable = buildTuningTable([]);

// Read a value: the table's value when set and of the right type, else the declared default.
export function tv<T extends TuningValue>(table: TuningTable, k: TuningKey<T>): T {
  const v = table.values[k.key];
  return (typeof v === typeof k.def ? v : k.def) as T;
}
