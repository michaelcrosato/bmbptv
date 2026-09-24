// Checking a World that arrived from the network before a guest draws it. Two passes: the whole value must be
// bounded plain data (depth, sizes, text lengths, finite numbers, no "__proto__" keys), and the parts that drawing,
// the HUD and prediction read must have the right shapes and stay within the simulation's caps. Fields this file
// does not name pass through untouched, so the World can grow without breaking online play.
import {
  arr, bool, INPUT_FRAME_SCHEMA, nullable, num, obj, parse, str, type Schema,
} from '../../core/core-api.ts';
import {LIMITS, type World} from '../../sim/sim-api.ts';

type Shape = Record<string, Schema<unknown>>;

// Checks the named keys only and keeps the value as it came (core's obj() would drop unknown keys).
export function loose(shape: Shape): Schema<unknown> {
  const inner = obj(shape);
  return {kind: 'loose', check: (v, path, errors) => (inner.check(v, path, errors) === undefined ? undefined : v)};
}

const n = num(), id = num({min: 0, max: 2147483647, int: true}), text = (max: number) => str({max});
const list = (item: Schema<unknown>, max: number) => arr(item, {max});

const PLAYER = loose({
  pid: num({min: 0, max: 3, int: true}), name: text(24), connected: bool(), lives: num({min: 0, max: 999, int: true}),
  x: n, y: n, r: n, aim: n, deadT: n, invuln: n, weapon: text(16), input: INPUT_FRAME_SCHEMA,
  vehicle: nullable(loose({type: text(16), hp: n, maxHp: n, ttl: n})),
});
const ENEMY = loose({id, type: text(32), x: n, y: n, r: n, hp: n, maxHp: n, dead: bool()});

const WORLD = loose({
  format: num({int: true}), seed: n, tick: num({min: 0, int: true}), t: n, phase: text(24),
  config: loose({kind: text(12), online: bool(), players: list(loose({name: text(24)}), LIMITS.players)}),
  team: loose({score: n, extraAt: n, continues: n, round: num({min: 0, int: true}), ended: bool(), win: bool()}),
  players: list(PLAYER, LIMITS.players),
  enemies: list(ENEMY, LIMITS.enemies),
  bullets: list(loose({id, owner: n, x: n, y: n, vx: n, vy: n, type: text(32)}), LIMITS.bullets),
  shots: list(loose({id, x: n, y: n, vx: n, vy: n, r: n, type: text(32)}), LIMITS.shots),
  pickups: list(loose({id, type: text(32), x: n, y: n}), LIMITS.pickups),
  hazards: list(loose({id, type: text(32), x: n, y: n, r: n}), LIMITS.hazards),
  blasts: list(loose({id, x: n, y: n, r: n}), LIMITS.blasts),
  doors: list(loose({open: n, timer: n, warn: n}), 4),
  circuit: loose({current: text(40), entry: num({min: 0, max: 3, int: true}), path: list(text(40), LIMITS.path)}),
  rides: list(loose({id, type: text(16), x: n, y: n}), LIMITS.rides),
  boss: nullable(loose({x: n, y: n, r: n, hp: n, maxHp: n})),
  broadcast: loose({caption: text(600)}),
});

export interface PlainLimits { depth: number; items: number; text: number; nodes: number }
export const PLAIN_LIMITS: PlainLimits = {depth: 14, items: 4096, text: 4000, nodes: 400000};

// True when v is JSON-like data within the limits: no functions, cycles, non-finite numbers or prototype keys.
export function boundedPlain(v: unknown, limits: PlainLimits = PLAIN_LIMITS): boolean {
  let nodes = 0;
  const walk = (x: unknown, depth: number): boolean => {
    if (++nodes > limits.nodes) return false;
    if (x === null || typeof x === 'boolean') return true;
    if (typeof x === 'number') return Number.isFinite(x);
    if (typeof x === 'string') return x.length <= limits.text;
    if (typeof x !== 'object' || depth >= limits.depth) return false;
    if (Array.isArray(x)) return x.length <= limits.items && x.every(item => walk(item, depth + 1));
    const keys = Object.keys(x);
    if (keys.length > limits.items) return false;
    for (const k of keys) {
      if (k === '__proto__' || k.length > 200 || !walk((x as Record<string, unknown>)[k], depth + 1)) return false;
    }
    return true;
  };
  return walk(v, 0);
}

// The World if it passes both checks, else the first problems.
export function checkWorld(v: unknown): {ok: true; world: World} | {ok: false; errors: string[]} {
  if (!boundedPlain(v)) return {ok: false, errors: ['world: not bounded plain data']};
  const got = parse(WORLD, v);
  if (!got.ok) return got;
  if ((v as World).doors.length !== 4) return {ok: false, errors: ['world.doors: not four doors']};
  return {ok: true, world: v as World};
}
