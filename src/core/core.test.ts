import {describe, expect, it} from 'vitest';
import {atan, atan2, cos, exp, hashValue, log, makeStream, nextFloat, pow, sin, tan} from './core-api.ts';
import {moveVector, NEUTRAL_INPUT, quantizeAim, quantizeAxis} from './core-api.ts';
import {arr, lineRef, lineRefSchema, num, obj, parse, str} from './core-api.ts';

const inputs = (n: number, scale: number) => Array.from({length: n}, (_, i) => (i / n - 0.5) * 2 * scale + i * 1e-7);

describe('exact math', () => {
  it('matches the engine within a few units in the last place', () => {
    for (const x of inputs(4000, 60)) {
      expect(Math.abs(sin(x) - Math.sin(x))).toBeLessThan(1e-14);
      expect(Math.abs(cos(x) - Math.cos(x))).toBeLessThan(1e-14);
      expect(Math.abs(atan(x) - Math.atan(x))).toBeLessThan(1e-14);
      expect(Math.abs(atan2(x, 3.7 - x) - Math.atan2(x, 3.7 - x))).toBeLessThan(1e-14);
    }
    for (const x of inputs(2000, 40)) {
      expect(Math.abs(exp(x) / Math.exp(x) - 1)).toBeLessThan(1e-14);
      const y = Math.abs(x) + 1e-3;
      expect(Math.abs(log(y) - Math.log(y))).toBeLessThan(1e-14);
      expect(Math.abs(pow(y, 0.37) / Math.pow(y, 0.37) - 1)).toBeLessThan(1e-13);
    }
    expect(tan(0.5)).toBeCloseTo(Math.tan(0.5), 14);
  });
  it('handles the edges', () => {
    expect(atan2(0, -1)).toBe(Math.PI);
    expect(atan2(-1, 0)).toBe(-Math.PI / 2);
    expect(pow(2, 10)).toBe(1024);
    expect(pow(0.5, -2)).toBe(4);
    expect(exp(0)).toBe(1);
    expect(log(1)).toBe(0);
    expect(Number.isNaN(sin(Infinity))).toBe(true);
  });
  it('never changes: a fingerprint of 20,000 results is fixed', () => {
    const out: number[] = [];
    for (const x of inputs(5000, 500)) out.push(sin(x), cos(x), atan2(x, 1.5), exp(x / 100));
    expect(hashValue(out)).toMatchSnapshot();
  });
});

describe('random streams', () => {
  it('are pure functions of seed and name', () => {
    const a = makeStream(42, 'enemies'), b = makeStream(42, 'enemies'), c = makeStream(42, 'bullets');
    const seqA = Array.from({length: 5}, () => nextFloat(a));
    expect(seqA).toEqual(Array.from({length: 5}, () => nextFloat(b)));
    expect(seqA).not.toEqual(Array.from({length: 5}, () => nextFloat(c)));
    for (const v of seqA) expect(v >= 0 && v < 1).toBe(true);
  });
  it('survive a JSON round trip', () => {
    const s = makeStream(7, 'x');
    nextFloat(s);
    const copy = JSON.parse(JSON.stringify(s));
    expect(nextFloat(copy)).toBe(nextFloat(s));
  });
});

describe('schemas', () => {
  const S = obj({name: str({max: 8}), hits: arr(num({min: 0, max: 9, int: true}), {max: 3})});
  it('accept good data and drop unknown keys', () => {
    expect(parse(S, {name: 'ok', hits: [1, 2], extra: 1})).toEqual({ok: true, value: {name: 'ok', hits: [1, 2]}});
  });
  it('reject bad data with a path', () => {
    const r = parse(S, {name: 'ok', hits: [1, 2, 3, 4]});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toContain('hits');
    expect(parse(S, {name: 'x'.repeat(9), hits: []}).ok).toBe(false);
  });
});

describe('hashValue', () => {
  it('is stable and sensitive to every bit', () => {
    expect(hashValue({a: 1, b: [2, 3]})).toBe(hashValue({a: 1, b: [2, 3]}));
    expect(hashValue({a: 1})).not.toBe(hashValue({a: 1 + Number.EPSILON}));
    expect(hashValue(0)).toBe(hashValue(-0));
  });
  it('hashes every NaN alike: their bits differ by CPU and engine (x86 arithmetic sets the sign bit)', () => {
    const f = new Float64Array(1), u = new Uint32Array(f.buffer);
    u[0] = 1; u[1] = 0x7ff80000;
    const payload = f[0] as number, arithmetic = Math.sqrt(-1);
    expect(hashValue([payload, arithmetic, -NaN])).toBe(hashValue([NaN, NaN, NaN]));
  });
});

describe('input frames', () => {
  it('never carry -0 or NaN: a recorded or sent frame would carry 0 and steer differently', () => {
    for (const v of [-0.001, -0.0039, -0, -1e-17]) expect(Object.is(quantizeAxis(v), 0), String(v)).toBe(true);
    expect(quantizeAxis(NaN)).toBe(0);
    expect(quantizeAim(NaN)).toBe(0);
    expect(quantizeAxis(-0.6)).toBe(-76);
    // A stick pushed left with a hair of upward noise: atan2(-0, -1) is -PI, but the same frame after JSON is PI.
    const v = moveVector({...NEUTRAL_INPUT, mx: -127, my: -0});
    expect(atan2(v.y, v.x)).toBe(atan2(0, -1));
  });
});

describe('lines handed on by the simulation', () => {
  it('a line is an id and its values; empty values are left out', () => {
    expect(lineRef('door.cash_out')).toEqual({id: 'door.cash_out'});
    expect(lineRef('door.next', {room: lineRef('room.motor.short')})).toEqual({id: 'door.next',
      values: {room: {id: 'room.motor.short'}}});
  });

  it('a line from the network is checked: id shape, value count, value kinds and nesting', () => {
    const line = lineRefSchema({depth: 2, values: 2, text: 10});
    const ok = (v: unknown) => parse(line, v).ok;
    expect(ok({id: 'net.joined', values: {player: 'Ann'}})).toBe(true);
    expect(ok({id: 'door.next', values: {room: {id: 'room.money.short'}}})).toBe(true);
    expect(ok({id: 'Not An Id'})).toBe(false);
    expect(ok('NEXT: MONEY PIT')).toBe(false);
    expect(ok({id: 'a.b', extra: 1})).toBe(false);
    expect(ok({id: 'a.b', values: {a: 1, b: 2, c: 3}})).toBe(false);          // too many values
    expect(ok({id: 'a.b', values: {name: 'x'.repeat(11)}})).toBe(false);      // too long to be a name
    expect(ok({id: 'a.b', values: {n: Infinity}})).toBe(false);
    expect(ok({id: 'a.b', values: {room: {name: 'x'}}})).toBe(false);         // an object that is not a line
    expect(ok({id: 'a', values: {b: {id: 'b', values: {c: {id: 'c'}}}}})).toBe(false); // nested too deep
    expect(ok(JSON.parse('{"id": "a", "values": {"__proto__": 1}}'))).toBe(false);
  });
});
