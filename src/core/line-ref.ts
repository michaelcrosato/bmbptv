// A line the simulation hands on instead of a sentence (decision 0017): its id in the game's line list and the values
// for its blanks. The simulation runs the same on every copy and never makes text; views turn a LineRef into words in
// the player's language (lang's lineText), and co-op guests receive ids, not English. Values are numbers, strings that
// are not words (a typed name, a code), or other LineRefs (a room's name inside a banner).
import {num, str, type Schema} from './schema.ts';

export interface LineRef {
  readonly id: string;
  readonly values?: Readonly<Record<string, string | number | LineRef>>;
}

export const lineRef = (id: string, values?: LineRef['values']): LineRef => (values ? {id, values} : {id});
export const isLineRef = (v: unknown): v is LineRef =>
  !!v && typeof v === 'object' && typeof (v as {id?: unknown}).id === 'string';

// The shape of an id in the line list (AI Hub Languages v1).
export const LINE_ID_PATTERN = /^[a-z0-9_]+(\.[a-z0-9_]+)*$/;

export interface LineRefLimits { depth: number; values: number; text: number }
// A line from the network: a well-formed id, a few blanks named in word characters, each a finite number, a short
// string or a nested line, nested at most `depth` deep. Views show what it names with textContent or fillText only.
export function lineRefSchema(limits: LineRefLimits = {depth: 3, values: 6, text: 80}): Schema<LineRef> {
  const id = str({max: 80, pattern: LINE_ID_PATTERN}), text = str({max: limits.text}), n = num();
  const check = (v: unknown, path: string, errors: string[], depth: number): LineRef | undefined => {
    const fail = (why: string): undefined => {
      if (errors.length < 5) errors.push(`${path}: ${why}`);
      return undefined;
    };
    if (!v || typeof v !== 'object' || Array.isArray(v)) return fail('not a line');
    const o = v as Record<string, unknown>;
    if (Object.keys(o).some(k => k !== 'id' && k !== 'values')) return fail('unexpected keys');
    if (id.check(o.id, `${path}.id`, errors) === undefined) return undefined;
    if (o.values === undefined) return v as LineRef;
    if (!o.values || typeof o.values !== 'object' || Array.isArray(o.values)) return fail('values: not an object');
    const entries = Object.entries(o.values);
    if (entries.length > limits.values) return fail(`more than ${limits.values} values`);
    for (const [k, value] of entries) {
      if (!/^\w{1,24}$/.test(k) || k in Object.prototype) return fail('bad value name');
      const at = `${path}.values.${k}`;
      const ok = typeof value === 'number' ? n.check(value, at, errors) !== undefined
        : typeof value === 'string' ? text.check(value, at, errors) !== undefined
          : depth > 1 && check(value, at, errors, depth - 1) !== undefined;
      if (!ok) return fail('bad value');
    }
    return v as LineRef;
  };
  return {kind: 'line', check: (v, path, errors) => check(v, path, errors, limits.depth)};
}
