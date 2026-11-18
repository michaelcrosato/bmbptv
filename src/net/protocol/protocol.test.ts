import {describe, expect, it} from 'vitest';
import {hashValue, makeStream, nextFloat, NEUTRAL_INPUT} from '../../core/core-api.ts';
import {LIMITS, newRunWorld, routeConfig, runPlayer, type World} from '../../sim/sim-api.ts';
import {applyPatch, diff, share} from './delta.ts';
import {checkEvent} from './event-check.ts';
import {NET} from './net-limits.ts';
import {checkMessage, fromWire, toWire} from './net-messages.ts';
import {splitText, Wire} from './wire.ts';
import {checkWorld} from './world-check.ts';
import type {Channel, Link} from '../net-types.ts';

const roundTrip = (a: unknown, b: unknown) => applyPatch(a, JSON.parse(JSON.stringify(diff(a, b) ?? null)) ?? a);
const json = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function world(seed = 5): World {
  return newRunWorld(routeConfig([runPlayer('Ann', ['deepPockets']), runPlayer('Bo', ['samus'])], true), seed);
}

function enemy(id: number, x: number) {
  return {id, type: 'grunt', x, y: 100, r: 11, hp: 3, maxHp: 3, dead: false};
}

describe('delta patches', () => {
  it('rebuilds the new version exactly, sharing what did not change', () => {
    const a = {n: 1, list: [1, 2, 3], nested: {keep: {deep: true}, gone: 1}};
    const b = {n: 2, list: [1, 2], nested: {keep: a.nested.keep, added: 'x'}};
    const c = roundTrip(a, b) as typeof b;
    expect(c).toEqual(b);
    expect(c.nested.keep).toBe(a.nested.keep);
    expect(diff(a, json(a))).toBeUndefined();
  });

  it('diffs lists of things by id, so a removal does not resend the rest', () => {
    const big = (id: number, x: number) => ({...enemy(id, x), speed: 60, value: 100, walk: 0, hit: 0, spawn: 0.5,
      seed: id * 7, heading: 0.25, aim: 1.5, shootT: 1.5, tell: 0, lock: false, mineT: -1, ramT: 0, burnT: 0});
    const a = {enemies: Array.from({length: 20}, (_, i) => big(i + 1, i * 10))};
    const b = {enemies: [...a.enemies.slice(1, 10), big(11, 101), ...a.enemies.slice(11), big(30, 5)]};
    const p = diff(a, b);
    expect(JSON.stringify(p).length).toBeLessThan(JSON.stringify(b).length / 5);
    expect(roundTrip(a, b)).toEqual(b);
  });

  it('keeps key order, so both sides fingerprint the same World', () => {
    const a = {x: 1, y: 2, z: 3};
    const b = {x: 1, z: 3, y: 4};   // y deleted and added back at the end
    const c = roundTrip(a, b);
    expect(Object.keys(c as object)).toEqual(['x', 'z', 'y']);
    expect(hashValue(c)).toBe(hashValue(b));
  });

  it('round-trips random edits of a real World', () => {
    const rng = makeStream(11, 'delta');
    let a = json(world());
    for (let round = 0; round < 60; round++) {
      const b = json(a);
      const r = () => nextFloat(rng);
      b.tick += 1; b.t += 1 / 60;
      for (const p of b.players) { p.x += r() * 3; p.y -= r() * 2; }
      if (r() < 0.6) b.enemies.push({...b.enemies[0] ?? {}, ...enemy(1000 + round, r() * 900)} as never);
      if (r() < 0.3) b.enemies.splice(Math.floor(r() * b.enemies.length), 1);
      for (const e of b.enemies) e.x += r();
      if (r() < 0.2) b.rng[`s${round}`] = [1, 2, 3, 4];
      const c = roundTrip(a, b);
      expect(hashValue(c)).toBe(hashValue(b));
      a = c as World;
    }
  });

  it('rejects malformed patches instead of guessing', () => {
    expect(() => applyPatch({a: 1}, [9])).toThrow();
    expect(() => applyPatch([1, 2], [2, 5, 7, 1])).toThrow();
    expect(() => applyPatch({}, [1, JSON.parse('{"__proto__": 1}')])).toThrow();
    expect(() => applyPatch([], [3, [1], [], []])).toThrow();
  });

  it('shares unchanged parts between snapshots', () => {
    const live = world();
    const one = share(undefined, live) as World;
    expect(one).toEqual(json(live));
    live.players[0]!.x += 5;
    const two = share(one, live) as World;
    expect(two.players[1]).toBe(one.players[1]);
    expect(two.players[0]).not.toBe(one.players[0]);
    expect(two.circuit).toBe(one.circuit);
    expect(share(two, live)).toBe(two);
  });
});

describe('messages', () => {
  it('accepts well-formed messages and drops the rest', () => {
    expect(checkMessage({t: 'hello', v: 'b', name: 'Ann', token: 'X'})).not.toBeNull();
    expect(checkMessage({t: 'hello', v: 'b', name: 'Ann'})).toBeNull();
    expect(checkMessage({t: 'nope'})).toBeNull();
    expect(checkMessage({t: 'reject', text: 'x'.repeat(181)})).toBeNull();
    expect(checkMessage({t: 'lobby', running: false, players: new Array(5).fill(
      {pid: 1, name: 'a', ready: true, perks: ['deepPockets'], cards: [], connected: true, ping: 3})})).toBeNull();
  });

  it('carries a guest\'s contestant with strict limits, dropping unknown keys', () => {
    const steps = {health: 3, prize: 3};
    const ok = {t: 'contestant', name: 'Ann', perks: ['deepPockets', 'weaponHog'], cards: ['rumble'], extra: 'dropped',
      build: {levels: steps, tiers: {vitality: 1}, sliders: {vitality: -1}, solo: {perkSlots: 2}, guns: ['blaster'],
        spare: 1}};
    const got = checkMessage(ok) as {build: object} & Record<string, unknown> | null;
    expect(got).not.toBeNull();
    expect(Object.keys(got ?? {}).sort()).toEqual(['build', 'cards', 'name', 'perks', 't']);
    expect(Object.keys(got?.build ?? {}).sort()).toEqual(['guns', 'levels', 'sliders', 'solo', 'tiers']);
    const bad = (patch: object, build: object = {}) => checkMessage({...ok, ...patch, build: {...ok.build, ...build}});
    expect(bad({name: 'X'.repeat(17)})).toBeNull();
    expect(bad({perks: ['deepPockets', 'Z']})).toBeNull();
    expect(bad({cards: ['<img>']})).toBeNull();
    expect(bad({cards: ['a', 'b', 'c', 'd', 'e']})).toBeNull();
    expect(bad({}, {levels: {health: 10}})).toBeNull();
    expect(bad({}, {levels: {'bad key': 1}})).toBeNull();
    expect(bad({}, {guns: ['a', 'b', 'c', 'd', 'e']})).toBeNull();
    expect(bad({}, {levels: Object.fromEntries([...'abcdefghijklmnopq'].map(k => [k, 1]))})).toBeNull();
  });

  it('carries input frames as tuples and checks every value', () => {
    const f = {...NEUTRAL_INPUT, mx: -127, my: 5, aim: 4095, fire: true, action: 2, extra: 3, auto: true};
    expect(fromWire(toWire(f))).toEqual(f);
    const ok = {t: 'input', run: 1, ack: 3, epoch: 2, first: 10, frames: [toWire(f)]};
    expect(checkMessage(ok)).not.toBeNull();
    expect(checkMessage({...ok, frames: [[0, 0, 5000, 0, 0, 0, 0, 0, 0]]})).toBeNull();
    expect(checkMessage({...ok, frames: [[0, 0, 0, 2, 0, 0, 0, 0, 0]]})).toBeNull();
    expect(checkMessage({...ok, frames: new Array(NET.inputWindow + 1).fill(toWire(f))})).toBeNull();
  });
});

describe('the World check', () => {
  it('passes a real World and keeps fields it does not name', () => {
    const w = json(world()) as World & {extra?: number};
    w.extra = 3;
    const got = checkWorld(w);
    expect(got.ok).toBe(true);
    expect(got.ok && (got.world as typeof w).extra).toBe(3);
  });

  it('refuses a World with bad shapes, too many things, or prototype keys', () => {
    const bad = json(world());
    (bad.players[0] as unknown as {x: string}).x = 'left';
    expect(checkWorld(bad).ok).toBe(false);
    const many = json(world());
    many.enemies = new Array(LIMITS.enemies + 1).fill(enemy(1, 1)) as never;
    expect(checkWorld(many).ok).toBe(false);
    const doors = json(world());
    doors.doors.pop();
    expect(checkWorld(doors).ok).toBe(false);
    expect(checkWorld(JSON.parse(`{"__proto__": {}, ${JSON.stringify(world()).slice(1)}`)).ok).toBe(false);
  });

  it('refuses the hostile values the old game\'s co-op tests used: round, player slot, lobby slot, ride armor', () => {
    const markup = '<img src=x onerror=alert(1)>';
    const round = json(world());
    (round.team as unknown as {round: string}).round = markup;
    expect(checkWorld(round).ok).toBe(false);
    const pid = json(world());
    (pid.players[1] as unknown as {pid: string}).pid = markup;
    expect(checkWorld(pid).ok).toBe(false);
    const seat = {pid: 1, name: 'Bo', ready: true, perks: ['deepPockets', 'samus'], cards: ['rumble'], connected: true,
      ping: 3};
    expect(checkMessage({t: 'lobby', running: true, players: [seat]})).not.toBeNull();
    expect(checkMessage({t: 'lobby', running: true, players: [{...seat, pid: markup}]})).toBeNull();
    expect(checkMessage({t: 'lobby', running: true, players: [{...seat, cards: [markup]}]})).toBeNull();
    expect(checkMessage({t: 'lobby', running: true, players: [{...seat, perks: ['Z']}]})).toBeNull();
    expect(checkMessage({t: 'start', run: 1, pid: 9})).toBeNull();
    const ride = json(world());
    ride.players[1]!.vehicle = {type: 'jeep', hp: markup, maxHp: 2, ttl: 9} as never;
    expect(checkWorld(ride).ok).toBe(false);
  });
});

describe('the event check', () => {
  it('keeps known events and drops unknown or malformed ones', () => {
    expect(checkEvent({k: 'notice', text: {id: 'player.down_notice', values: {player: 'P2'}}})).not.toBeNull();
    expect(checkEvent({k: 'fx', fx: 'spark', x: 1, y: 2, color: '#fff', count: 3, speed: 4})).not.toBeNull();
    expect(checkEvent({k: 'run', what: 'roomEntered', room: 'money'})).not.toBeNull();
    expect(checkEvent({k: 'fx', fx: 'spark', x: 1, y: 2, color: '<b>', count: 3, speed: 4})).toBeNull();
    // Rocket trails and wrecked vehicles smoke on guests' screens too; a huge puff is refused.
    const puff = {k: 'fx', fx: 'smoke', x: 1, y: 2, color: '#839082', size: 5, life: 0.6, rise: 25};
    expect(checkEvent(puff)).not.toBeNull();
    expect(checkEvent({...puff, size: 900})).toBeNull();
    expect(checkEvent({k: 'voice', clip: 'a', caption: '', kind: 'host', clips: ['../x'], rate: 1, gap: 0,
      steps: 1})).toBeNull();
    expect(checkEvent({k: 'mystery'})).toBeNull();
    // Room sound sets are named with a dot; guests must hear Ringfall's guns and Paint's ink too.
    for (const id of ['shot', 'halo.assault', 'ink.roller']) expect(checkEvent({k: 'sound', id})).not.toBeNull();
    expect(checkEvent({k: 'sound', id: 'shot', by: 1})).not.toBeNull();
    expect(checkEvent({k: 'sound', id: 'shot', by: '<b>'})).toBeNull();
    expect(checkEvent({k: 'sound', id: '<b>'})).toBeNull();
    expect(checkEvent({k: 'notice', text: {id: 'net.joined', values: {player: 'x'.repeat(81)}}})).toBeNull();
  });

  it("keeps a room's own effects: Wars of Geometry's death bursts and a black hole switching on", () => {
    const fx = {k: 'fx', fx: 'room', x: 1, y: 2, seed: 3, a: 0, b: 24, color: '#39bfff'};
    expect(checkEvent({...fx, name: 'burst:geoDiamond:10.5'})).not.toBeNull();
    expect(checkEvent({...fx, name: 'holeOn', color: ''})).not.toBeNull();
    expect(checkEvent({...fx, name: '<img>'})).toBeNull();
    expect(checkEvent({...fx, name: 'burst', color: '<b>'})).toBeNull();
  });
});

class PipeLink implements Link {
  readonly remote = 'pipe';
  closed = false;
  peer: PipeLink | null = null;
  sent: string[] = [];
  onmessage: ((text: string) => void) | null = null;
  onclose: (() => void) | null = null;
  send(_c: Channel, text: string): boolean { this.sent.push(text); return true; }
  close(): void { this.closed = true; }
  flush(order = (texts: string[]) => texts): void {
    for (const t of order(this.sent.splice(0))) this.peer?.onmessage?.(t);
  }
}

describe('the wire', () => {
  it('splits big messages into parts that arrive in any order', () => {
    const a = new PipeLink(), b = new PipeLink();
    a.peer = b;
    const out = new Wire(a, () => 0), into = new Wire(b, () => 0), got: unknown[] = [];
    into.onmessage = m => got.push(m);
    const w = json(world());
    w.enemies = Array.from({length: 1500}, (_, i) => ({...enemy(i + 1, i), type: 'grunt'.repeat(6)})) as never;
    out.send({t: 'snap', run: 1, seq: 1, base: -1, tick: 0, mode: 'play', hash: '0123456789abcdef', music: 0,
      acks: [], w, d: undefined});
    expect(a.sent.length).toBeGreaterThan(1);
    expect(a.sent.every(t => t.length <= NET.partChars + 30)).toBe(true);
    a.flush(t => t.reverse());
    expect(got).toHaveLength(1);
    expect(hashValue((got[0] as {w: unknown}).w)).toBe(hashValue(w));
  });

  it('never splits a character in two', () => {
    const text = '😀'.repeat(10);
    const parts = splitText(text, 5);
    expect(parts.join('')).toBe(text);
    expect(parts.every(p => !/[\ud800-\udbff]$/.test(p))).toBe(true);
  });

  it('limits how many messages a guest may send each second', () => {
    const a = new PipeLink(), b = new PipeLink();
    a.peer = b;
    const into = new Wire(b, () => 0, 5);
    let n = 0;
    into.onmessage = () => n++;
    for (let i = 0; i < 9; i++) a.send('reliable', JSON.stringify({t: 'bye', keep: false}));
    a.flush();
    expect(n).toBe(5);
  });

  it('takes no split messages from a guest (nothing a guest sends is that big)', () => {
    const a = new PipeLink(), b = new PipeLink();
    a.peer = b;
    const into = new Wire(b, () => 0, 240, false), got: unknown[] = [];
    into.onmessage = m => got.push(m);
    const text = JSON.stringify({t: 'hello', v: 'x', name: 'N', token: 'T'});
    a.send('reliable', `~1,0,2|${text.slice(0, 10)}`);
    a.send('reliable', `~1,1,2|${text.slice(10)}`);
    a.send('reliable', text);
    a.flush();
    expect(got).toHaveLength(1);
    expect(into.stats.received).toBe(1);
  });
});
