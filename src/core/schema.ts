// Schemas: declare a shape once, then check untrusted data against it (network messages, saves, imports, config).
// A check never throws: it returns the cleaned value or the first few problems. Every list and string has a limit.

export type Check<T> = (value: unknown, path: string, errors: string[]) => T | undefined;
export interface Schema<T> { readonly kind: string; readonly check: Check<T> }
export type Infer<S> = S extends Schema<infer T> ? T : never;

const MAX_ERRORS = 5;
function fail(errors: string[], path: string, message: string): undefined {
  if (errors.length < MAX_ERRORS) errors.push(`${path || 'value'}: ${message}`);
  return undefined;
}

export function num(opts: {min?: number; max?: number; int?: boolean} = {}): Schema<number> {
  const {min = -1e12, max = 1e12, int = false} = opts;
  return {kind: 'num', check: (v, path, errors) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fail(errors, path, 'not a finite number');
    if (int && !Number.isInteger(v)) return fail(errors, path, 'not a whole number');
    if (v < min || v > max) return fail(errors, path, `outside ${min}..${max}`);
    return v;
  }};
}

export function bool(): Schema<boolean> {
  return {kind: 'bool', check: (v, path, errors) => typeof v === 'boolean' ? v : fail(errors, path, 'not true/false')};
}

export function str(opts: {max: number; pattern?: RegExp}): Schema<string> {
  return {kind: 'str', check: (v, path, errors) => {
    if (typeof v !== 'string') return fail(errors, path, 'not text');
    if (v.length > opts.max) return fail(errors, path, `longer than ${opts.max}`);
    if (opts.pattern && !opts.pattern.test(v)) return fail(errors, path, 'unexpected characters');
    return v;
  }};
}

export function oneOf<const T extends readonly (string | number)[]>(...values: T): Schema<T[number]> {
  return {kind: 'oneOf', check: (v, path, errors) =>
    values.includes(v as T[number]) ? v as T[number] : fail(errors, path, `not one of ${values.join(', ')}`)};
}

export function arr<T>(item: Schema<T>, opts: {max: number}): Schema<T[]> {
  return {kind: 'arr', check: (v, path, errors) => {
    if (!Array.isArray(v)) return fail(errors, path, 'not a list');
    if (v.length > opts.max) return fail(errors, path, `more than ${opts.max} items`);
    const out: T[] = [];
    for (let i = 0; i < v.length; i++) {
      const got = item.check(v[i], `${path}[${i}]`, errors);
      if (got === undefined) return undefined;
      out.push(got);
    }
    return out;
  }};
}

type Shape = Record<string, Schema<unknown>>;
type ObjOf<S extends Shape> = {[K in keyof S]: Infer<S[K]>};

// Unknown keys are dropped; missing keys fail unless their schema is opt().
export function obj<S extends Shape>(shape: S): Schema<ObjOf<S>> {
  return {kind: 'obj', check: (v, path, errors) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return fail(errors, path, 'not an object');
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(shape)) {
      const schema = shape[key] as Schema<unknown>;
      const raw = (v as Record<string, unknown>)[key];
      if (raw === undefined && schema.kind === 'opt') continue;
      const got = schema.check(raw, path ? `${path}.${key}` : key, errors);
      if (got === undefined) return undefined;
      out[key] = got;
    }
    return out as ObjOf<S>;
  }};
}

export function opt<T>(inner: Schema<T>): Schema<T | undefined> {
  return {kind: 'opt', check: (v, path, errors) => v === undefined ? undefined : inner.check(v, path, errors)};
}

export function nullable<T>(inner: Schema<T>): Schema<T | null> {
  return {kind: 'nullable', check: (v, path, errors) => v === null ? null : inner.check(v, path, errors)};
}

export function record<T>(value: Schema<T>, opts: {max: number; key?: RegExp}): Schema<Record<string, T>> {
  return {kind: 'record', check: (v, path, errors) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return fail(errors, path, 'not an object');
    const keys = Object.keys(v);
    if (keys.length > opts.max) return fail(errors, path, `more than ${opts.max} keys`);
    const out: Record<string, T> = {};
    for (const key of keys) {
      if (opts.key && !opts.key.test(key)) return fail(errors, path, `bad key ${key.slice(0, 20)}`);
      const got = value.check((v as Record<string, unknown>)[key], `${path}.${key}`, errors);
      if (got === undefined) return undefined;
      out[key] = got;
    }
    return out;
  }};
}

// Anything plain and bounded (for opaque room state): depth, list sizes and string lengths are capped.
export function plain(opts: {maxDepth: number; maxItems: number; maxString: number}): Schema<unknown> {
  const walk = (v: unknown, depth: number): boolean => {
    if (v === null || typeof v === 'boolean') return true;
    if (typeof v === 'number') return Number.isFinite(v);
    if (typeof v === 'string') return v.length <= opts.maxString;
    if (depth >= opts.maxDepth || typeof v !== 'object') return false;
    const items = Array.isArray(v) ? v : Object.values(v as object);
    return items.length <= opts.maxItems && items.every(item => walk(item, depth + 1));
  };
  return {kind: 'plain', check: (v, path, errors) => walk(v, 0) ? v : fail(errors, path, 'not bounded plain data')};
}

export type Parsed<T> = {ok: true; value: T} | {ok: false; errors: string[]};
export function parse<T>(schema: Schema<T>, value: unknown): Parsed<T> {
  const errors: string[] = [];
  const got = schema.check(value, '', errors);
  if (got === undefined && schema.kind !== 'opt') {
    return {ok: false, errors: errors.length ? errors : ['invalid']};
  }
  return {ok: true, value: got as T};
}
