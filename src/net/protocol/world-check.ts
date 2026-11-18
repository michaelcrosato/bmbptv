// Checking a World that arrived from the network before a guest draws it. Two passes: the whole value must be
// bounded plain data (depth, sizes, text lengths, finite numbers, no keys named like Object members), and the parts
// that drawing, the HUD and prediction read must have the right shapes and stay within the simulation's caps.
// Fields this file does not name pass through untouched, so the World can grow without breaking online play.
import {
  arr, bool, INPUT_FRAME_SCHEMA, lineRefSchema, nullable, num, obj, oneOf, parse, record, str, type Schema,
} from '../../core/core-api.ts';
import {BOOSTS, LIMITS, PERK_IDS, type BaseGunId, type SpecialWeaponId, type VehicleType, type World}
  from '../../sim/sim-api.ts';

type Shape = Record<string, Schema<unknown>>;

// Checks the named keys only and keeps the value as it came (core's obj() would drop unknown keys).
export function loose(shape: Shape): Schema<unknown> {
  const inner = obj(shape);
  return {kind: 'loose', check: (v, path, errors) => (inner.check(v, path, errors) === undefined ? undefined : v)};
}

// A name the guest looks up in this build's tables (rooms, sounds, clips, enemy looks). Never one every plain object
// already answers to ("constructor", "toString", "__proto__"...): the lookup would find a function, not nothing.
export function tableKey(inner: Schema<string>): Schema<string> {
  return {kind: 'key', check: (v, path, errors) => {
    const got = inner.check(v, path, errors);
    if (got === undefined || !(got in Object.prototype)) return got;
    if (errors.length < 5) errors.push(`${path}: reserved name`);
    return undefined;
  }};
}

const n = num(), id = num({min: 0, max: 2147483647, int: true}), text = (max: number) => str({max});
const key = (max: number) => tableKey(str({max}));
const list = (item: Schema<unknown>, max: number) => arr(item, {max});
// The closed sets the HUD reads names from. `satisfies` fails the build when the simulation adds one.
const GUNS = Object.keys({blaster: 1, shotgun: 1, smg: 1, rifle: 1} satisfies Record<BaseGunId, 1>);
const WEAPONS = [...GUNS, ...Object.keys({minigun: 1, flame: 1, spread: 1, rocket: 1, laser: 1, rapid: 1} satisfies
  Record<SpecialWeaponId, 1>)];
const weapon = oneOf(...WEAPONS), special = oneOf(...WEAPONS.filter(w => !GUNS.includes(w))), gun = oneOf(...GUNS);
const vehicle = oneOf(...Object.keys({jeep: 1, helicopter: 1, tank: 1} satisfies Record<VehicleType, 1>));
const stats = record(n, {max: 64});
// Words are lines (ids and values): door labels name a room, banners and captions a room, a gift or a clue.
const line = lineRefSchema({depth: 4, values: 8, text: 80});
const perk = oneOf(...PERK_IDS);
// A room's record: the map, the pause screen's secret line and records read its flags and its own counters.
const ROOM_RECORD = loose({visited: bool(), cleared: bool(), extra: stats});

const PLAYER = loose({
  pid: num({min: 0, max: 3, int: true}), name: text(24), connected: bool(), hp: num({min: 0, max: 999, int: true}),
  maxHp: num({min: 0, max: 999, int: true}), reviveT: n, guns: list(gun, 4),
  x: n, y: n, r: n, aim: n, deadT: n, invuln: n, weapon, input: INPUT_FRAME_SCHEMA,
  weaponSlots: list(loose({type: special, t: n, max: n, fireT: n, level: n}), 8),
  bonuses: stats, vehicle: nullable(loose({type: vehicle, hp: n, maxHp: n, ttl: n})),
  // The perk button (its cooldown text and stored Bingos), Adrenaline and Sneaky (drawing), and the run counters
  // that prediction and records add to.
  perks: list(perk, PERK_IDS.length), rollCD: n, zapCD: n, wipes: n, adrenaline: n, hidden: bool(),
  stats: loose({prizes: stats}),
});
const ENEMY = loose({id, type: key(32), x: n, y: n, r: n, hp: n, maxHp: n, dead: bool()});
const GIFT = loose({id, owner: n, boost: oneOf(...Object.keys(BOOSTS)), tier: n, x: n, y: n,
  sponsor: str({max: 40, pattern: /^[a-z0-9_]*$/}), taken: bool()});
const PORTAL = loose({side: num({min: 0, max: 3, int: true}), to: key(40), label: line,
  kind: oneOf('route', 'secret', 'return')});
// The walk-on and a rule card: who pressed ready (the card's button and the countdown bar read it).
const HOLD = {n, t: n, duration: n, ready: list(num({min: 0, max: 3, int: true}), LIMITS.players)};

const WORLD = loose({
  format: num({int: true}), seed: n, tick: num({min: 0, int: true}), t: n, phase: key(24),
  config: loose({kind: key(12), online: bool(), players: list(loose({name: text(24)}), LIMITS.players)}),
  team: loose({score: n, extraAt: n, continues: n, round: num({min: 0, int: true}), ended: bool(), win: bool(),
    gifts: list(GIFT, LIMITS.gifts), boosts: stats}),
  players: list(PLAYER, LIMITS.players),
  enemies: list(ENEMY, LIMITS.enemies),
  bullets: list(loose({id, owner: n, x: n, y: n, vx: n, vy: n, type: key(32)}), LIMITS.bullets),
  shots: list(loose({id, x: n, y: n, vx: n, vy: n, r: n, type: key(32)}), LIMITS.shots),
  pickups: list(loose({id, type: key(32), x: n, y: n}), LIMITS.pickups),
  hazards: list(loose({id, type: key(32), x: n, y: n, r: n}), LIMITS.hazards),
  blasts: list(loose({id, x: n, y: n, r: n}), LIMITS.blasts),
  doors: list(loose({open: n, timer: n, warn: n}), 4),
  circuit: loose({current: key(40), entry: num({min: 0, max: 3, int: true}), path: list(key(40), LIMITS.path),
    route: list(key(40), LIMITS.path), south: list(key(40), LIMITS.path),
    portals: list(PORTAL, LIMITS.portals), records: record(ROOM_RECORD, {max: 256})}),
  rides: list(loose({id, type: vehicle, x: n, y: n}), LIMITS.rides),
  boss: nullable(loose({x: n, y: n, r: n, hp: n, maxHp: n, attacks: stats,
    aimLocks: list(loose({x: n, y: n, t: n}), LIMITS.aimLocks)})),
  broadcast: loose({caption: nullable(line), banner: nullable(loose({text: line, sub: nullable(line), t: n, max: n})),
    briefing: nullable(loose({...HOLD, room: key(40)})), entrance: nullable(loose(HOLD))}),
});

export interface PlainLimits { depth: number; items: number; text: number; nodes: number }
export const PLAIN_LIMITS: PlainLimits = {depth: 14, items: 4096, text: 4000, nodes: 400000};

// True when v is JSON-like data within the limits: no functions, cycles or non-finite numbers, and no key every plain
// object already has ("__proto__", "toString", "valueOf"...): {"toString": 1, "valueOf": 1} where a number belongs
// throws wherever the guest counts or shows it ("Cannot convert object to primitive value").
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
      if (k in Object.prototype || k.length > 200 || !walk((x as Record<string, unknown>)[k], depth + 1)) return false;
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
