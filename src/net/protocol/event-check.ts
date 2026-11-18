// Checking the simulation events a guest receives, one schema per kind (sim/events.ts). An event that fails its
// check, or of a kind this file does not know, is dropped alone. Words arrive as lines (ids and values, LineRef): the
// guest shows them in its own language, with textContent or fillText only.
import {arr, bool, lineRefSchema, nullable, num, oneOf, opt, str, type LineRef, type Schema} from
  '../../core/core-api.ts';
import type {SimEvent} from '../../sim/sim-api.ts';
import {boundedPlain, loose, tableKey} from './world-check.ts';

const n = num(), count = num({min: 0, max: 500}), pid = opt(num({min: 0, max: 3, int: true}));
// A line: a well-formed id, at most 8 short values, nested lines four deep (a gift's notice names its tier, bonus and
// stat inside one another).
const line = lineRefSchema({depth: 4, values: 8, text: 80});
// What a voice line says: its caption line, or '' for a recording with no words written down.
const spoken: Schema<LineRef | ''> = {kind: 'spoken', check: (v, path, errors) =>
  (v === '' ? '' : line.check(v, path, errors))};
const seconds = num({min: 0, max: 10000});   // 999: until something replaces it
const text = (max: number) => str({max});
const color = str({max: 40, pattern: /^[#\w(),.%\s-]+$/});
const clip = tableKey(str({max: 80, pattern: /^(?!.*\.\.)[\w/-]+$/}));
const at = {x: n, y: n};

const FX: Record<string, Schema<unknown>> = {
  spark: loose({...at, color, count, speed: n}),
  smoke: loose({...at, color, size: num({min: 0, max: 40}), life: num({min: 0, max: 5}),
    rise: num({min: 0, max: 500})}),
  explode: loose({...at, r: n, color}),
  decal: loose({...at, kind: n}),
  float: loose({...at, text: line, color, size: n}),
  damage: loose({...at, r: n, amount: n, shield: bool()}),
  shake: loose({amount: n}),
  flash: loose({amount: n}),
  wipe: loose({...at, color}),
  tracer: loose({...at, ex: n, ey: n, color}),
  bolt: loose({...at, ex: n, ey: n, color}),
  flame: loose({...at, angle: n, spread: n, reach: n}),
  muzzle: loose({...at, angle: n, color, count, by: pid}),
  // A room's own effect. Names may carry parts ('burst:geoDiamond:10.5'); the colour may be empty ('holeOn').
  room: loose({name: tableKey(str({max: 40, pattern: /^[\w.:-]+$/})), ...at, seed: n, a: n, b: n,
    color: str({max: 40, pattern: /^[#\w(),.%\s-]*$/})}),
};

const RUN: Record<string, Schema<unknown>> = {
  ended: loose({won: bool()}),
  continued: loose({pid: num({min: 0, max: 3, int: true})}),
  extraLife: loose({pid: num({min: 0, max: 3, int: true})}),
  room: loose({room: text(40)}),
};

const KINDS: Record<string, Schema<unknown>> = {
  // Sound ids may name a room's own set with a dot ('halo.assault', 'ink.roller').
  sound: loose({id: tableKey(str({max: 40, pattern: /^[\w.-]+$/})), pid, by: pid}),
  voice: loose({clip: tableKey(text(80)), caption: spoken, kind: oneOf('host', 'announcer'),
    clips: arr(clip, {max: 12}), rate: num({min: 0.25, max: 4}), gap: num({min: 0, max: 5}),
    steps: num({min: 0, max: 36000})}),
  voiceStop: loose({}),
  crowd: loose({}),
  banner: loose({text: line, sub: nullable(line), duration: seconds}),
  caption: loose({text: line, duration: seconds, spoken: opt(bool())}),
  notice: loose({text: line, pid}),
  a11y: loose({text: line, pid}),
  stat: loose({stat: str({max: 40, pattern: /^[\w.-]+$/}), pid: num({min: 0, max: 3, int: true}), n}),
};

// Own entries only: a kind named "constructor" or "__proto__" is unknown, not a function to call as a schema.
const entry = (table: Record<string, Schema<unknown>>, name: unknown) =>
  typeof name === 'string' && Object.hasOwn(table, name) ? table[name] : undefined;

function schemaFor(e: Record<string, unknown>): Schema<unknown> | undefined {
  if (e.k === 'fx') return entry(FX, e.fx);
  if (e.k === 'run') {
    return entry(RUN, e.what) ?? (['roomEntered', 'roomCleared', 'secretFound', 'giftsOffered', 'classChoice']
      .includes(e.what as string) ? RUN.room : undefined);
  }
  return entry(KINDS, e.k);
}

const EVENT_LIMITS = {depth: 10, items: 16, text: 400, nodes: 120} as const;

// The event if it is one this build knows and it passes its check; otherwise null.
export function checkEvent(v: unknown): SimEvent | null {
  if (!v || typeof v !== 'object' || Array.isArray(v) || !boundedPlain(v, EVENT_LIMITS)) return null;
  const schema = schemaFor(v as Record<string, unknown>);
  if (!schema) return null;
  const errors: string[] = [];
  return schema.check(v, 'event', errors) === undefined ? null : v as SimEvent;
}
