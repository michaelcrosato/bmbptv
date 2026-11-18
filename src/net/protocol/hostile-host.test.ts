// A hostile or broken host. Every name a guest looks up in its own tables (weapons, gifts, vehicles, rooms, sounds,
// voice clips, event kinds) arrives checked, so no snapshot or event reaches a table miss or a prototype member such
// as "constructor", which crashed the guest's HUD, renderer or sound and stopped its game (BROADCAST INTERRUPTED).
import {describe, expect, it} from 'vitest';
import {hashValue, NEUTRAL_INPUT} from '../../core/core-api.ts';
import {makeRoomRegistry, newRunWorld, routeConfig, runPlayer, type World} from '../../sim/sim-api.ts';
import {GuestFeed} from '../guest/guest-feed.ts';
import {guestCommand} from '../host/host-events.ts';
import type {Link} from '../net-types.ts';
import {checkEvent} from './event-check.ts';
import {NET} from './net-limits.ts';
import type {Msg} from './net-messages.ts';
import {splitText, Wire} from './wire.ts';
import {checkWorld} from './world-check.ts';

const RESERVED = ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf'];
type Bag = Record<string, unknown>;
// Valid JSON that no number check sees (it is an object), yet it throws wherever it is compared, counted or shown.
const NOT_A_NUMBER = (): unknown => JSON.parse('{"toString": 1, "valueOf": 1}');

// A World with every part the HUD and renderer look names up for, as JSON (what the network delivers).
function world(): World {
  const w = newRunWorld(routeConfig([runPlayer('Ann', ['ripleys']), runPlayer('Bo', ['sneaky'])], true), 5);
  const [a, b] = w.players as unknown as [Bag, Bag];
  a.weaponSlots = [{type: 'rocket', t: 5, max: 9, fireT: 0, level: 1}];
  b.hidden = true;
  b.vehicle = {type: 'jeep', hp: 5, maxHp: 9, ttl: 20, vx: 0, vy: 0, heading: 0, aim: 0, walk: 0};
  w.enemies.push({id: 90, type: 'grunt', x: 300, y: 300, r: 11, hp: 3, maxHp: 3, dead: false} as never);
  w.rides.push({id: 91, room: w.circuit.current, type: 'tank', hp: 1, maxHp: 1, ttl: 12, x: 800, y: 420,
    heading: 0} as never);
  w.team.gifts.push({id: 92, owner: 1, boost: 'ammo', tier: 3, x: 329, y: 280, sponsor: 'titan_motors', taken: false});
  w.circuit.portals.push({side: 0, to: 'motor', label: {id: 'door.next', values: {room: {id: 'room.motor.short'}}},
    kind: 'route'});
  w.broadcast.banner = {text: {id: 'wave.clear.title', values: {bonus: 2500}}, sub: {id: 'wave.clear.sub'}, t: 1,
    max: 2};
  w.broadcast.caption = {id: 'circuit.secret.found', values: {room: {id: 'room.fanclub.name'}}};
  w.broadcast.briefing = {n: 3, t: 0.05, duration: 4, ready: [1], room: 'tilt'};
  w.broadcast.entrance = {n: 0, t: 0, duration: 4, ready: []};
  w.boss = {...house(), aimLocks: [{x: 432, y: 90, t: 1.2}]} as never;
  return JSON.parse(JSON.stringify(w)) as World;
}

const player = (w: World, i: number) => w.players[i] as unknown as Bag;
// A line nested `depth` deep (a room's name inside a gift inside a notice...), and a values map with `n` entries.
const deepLine = (depth: number): Bag => (depth <= 1 ? {id: 'room.money.name'} :
  {id: 'gift.detail', values: {bonus: deepLine(depth - 1)}});
const manyValues = (n: number): Bag => Object.fromEntries(Array.from({length: n}, (_, i) => [`v${i}`, i]));
const house = () => ({kind: 'house', x: 480, y: 71, r: 56, hp: 9, maxHp: 9, attacks: {shotT: 1}, aimLocks: []});
const MUTATIONS: [string, (w: World) => void][] = [
  ['an unknown gun', w => { player(w, 0).weapon = 'bogus'; }],
  ['a gun named after a prototype member', w => { player(w, 0).weapon = 'constructor'; }],
  ['a Sneaky state that is not true or false', w => { player(w, 1).hidden = 'yes'; }],
  ['an unknown Ripley\'s slot', w => {
    player(w, 0).weaponSlots = [{type: 'bogus', t: 1, max: 1, fireT: 0, level: 1}];
  }],
  ['slots that are not a list', w => { player(w, 0).weaponSlots = 'x'; }],
  ['gift stats that are not numbers', w => { player(w, 0).bonuses = null; }],
  ['an unknown vehicle', w => { (player(w, 1).vehicle as Bag).type = 'bogus'; }],
  ['an unknown parked ride', w => { (w.rides[0] as unknown as Bag).type = 'constructor'; }],
  ['an unknown sponsor gift', w => { (w.team.gifts[0] as unknown as Bag).boost = 'bogus'; }],
  ['gifts that are not a list', w => { (w.team as unknown as Bag).gifts = 'x'; }],
  ['a missing gift', w => { (w.team.gifts as unknown[])[0] = null; }],
  ['Dev Mode stacks that are not numbers', w => { (w.team as unknown as Bag).boosts = null; }],
  ['exits that are not a list', w => { (w.circuit as unknown as Bag).portals = 'x'; }],
  ['a banner that is not a banner', w => { (w.broadcast as unknown as Bag).banner = 'x'; }],
  // Words arrive as lines (an id in the line list and its values), never as sentences.
  ['a door label in words instead of a line', w => { (w.circuit.portals[0] as unknown as Bag).label = 'NEXT: MOTOR'; }],
  ['a door label whose id is not an id', w => { (w.circuit.portals[0] as unknown as Bag).label = {id: 'Next Door!'}; }],
  ['a banner line nested too deep', w => { (w.broadcast.banner as unknown as Bag).text = deepLine(6); }],
  ['a banner line with too many values', w => {
    (w.broadcast.banner as unknown as Bag).sub = {id: 'wave.clear.sub', values: manyValues(9)}; }],
  ['a caption line with a value that is neither text, a number nor a line', w => {
    (w.broadcast as unknown as Bag).caption = {id: 'circuit.secret.found', values: {room: {name: 'x'}}}; }],
  ['a caption line with a value too long to be a name', w => {
    (w.broadcast as unknown as Bag).caption = {id: 'net.joined', values: {player: 'x'.repeat(81)}}; }],
  ['a caption in words instead of a line', w => { (w.broadcast as unknown as Bag).caption = 'Secret found!'; }],
  ['a sponsor that is not a key', w => { (w.team.gifts[0] as unknown as Bag).sponsor = 'TITAN MOTORS'; }],
  ['a rule card without its ready list', w => { (w.broadcast as unknown as Bag).briefing = {n: 0, t: 0, duration: 4,
    room: 'tilt'}; }],
  ['a rule card for a room named after a prototype member', w => { w.broadcast.briefing = {n: 0, t: 0, duration: 4,
    ready: [], room: 'constructor'}; }],
  ['a walk-on with a ready list that is not a list', w => { (w.broadcast as unknown as Bag).entrance = {n: 0, t: 0,
    duration: 4, ready: 'x'}; }],
  ['an enemy look named after a prototype member', w => { (w.enemies[0] as unknown as Bag).type = 'constructor'; }],
  ['a room named after a prototype member', w => { w.circuit.current = 'constructor'; }],
  ["The House's attack timers that are not numbers", w => { w.boss = {...house(), attacks: null} as never; }],
  ["The House's aim locks that are not a list", w => { w.boss = {...house(), aimLocks: null} as never; }],
  ['a phase named after a prototype member', w => { (w as unknown as Bag).phase = '__proto__'; }],
  // Fields the renderer, HUD and prediction read without naming them here: none may be an object posing as a number.
  ['a hit-freeze timer that cannot become a number', w => { (w.team as unknown as Bag).freeze = NOT_A_NUMBER(); }],
  ["a player's protection timer that cannot become a number", w => { player(w, 0).invulnerabilityT = NOT_A_NUMBER(); }],
  ["an enemy's walk cycle that cannot become a number", w => {
    (w.enemies[0] as unknown as Bag).walk = NOT_A_NUMBER(); }],
  ['a perk the pause screen cannot name', w => { player(w, 0).perks = ['Z']; }],
  ['an own gun the HUD cannot name', w => { player(w, 0).guns = ['blaster', 'bogus']; }],
  ['a roll cooldown in words (the perk button formats it)', w => { player(w, 0).rollCD = '9'; }],
  ['run counters that are not counters (prediction adds distance)', w => { player(w, 1).stats = null; }],
  ['prize counters that are not a map (records read them)', w => { (player(w, 1).stats as Bag).prizes = null; }],
  ['room records that are not a map', w => { (w.circuit as unknown as Bag).records = null; }],
  ['a room record that is missing', w => { (w.circuit.records as Bag).money = null; }],
  ["a room record without its own counters (The House's secret reads them)", w => {
    (w.circuit.records as Bag).house = {visited: true, cleared: false}; }],
];

describe('a hostile host: snapshots', () => {
  it('a real World passes', () => {
    const got = checkWorld(world());
    expect(got.ok ? [] : got.errors).toEqual([]);
  });

  it.each(MUTATIONS)('refuses %s', (_, mutate) => {
    const w = world();
    mutate(w);
    expect(checkWorld(JSON.parse(JSON.stringify(w))).ok).toBe(false);
  });

  it('the guest keeps its last good World and asks for a whole one again', () => {
    const feed = new GuestFeed(() => ({tuning: {values: {}, decls: {}, hash: ''}, rooms: makeRoomRegistry([])}));
    const w = world();
    player(w, 0).weapon = 'bogus';
    const snap = {t: 'snap', run: 1, seq: 1, base: -1, tick: w.tick, mode: 'play', hash: hashValue(w), music: 0,
      acks: [], w} as unknown as Msg<'snap'>;
    expect(feed.apply(snap, 1, 0)).toBe(false);
    expect(feed.latest).toBeNull();
    expect(feed.ack).toBe(-1);
  });

  it('refuses a show placed in a solo-only room, whose state has no network check', () => {
    const solo = {id: 'solo-room', flags: {perksOff: true, ownsCombat: true, fullScreen: false, solo: true}} as never;
    const feed = new GuestFeed(() => ({tuning: {values: {}, decls: {}, hash: ''}, rooms: makeRoomRegistry([solo])}));
    const snapOf = (w: World) => ({t: 'snap', run: 1, seq: 1, base: -1, tick: w.tick, mode: 'play', hash: hashValue(w),
      music: 0, acks: [], w}) as unknown as Msg<'snap'>;
    const w = world();
    w.circuit.current = 'solo-room';
    expect(feed.apply(snapOf(w), 1, 0)).toBe(false);
    expect(feed.apply(snapOf(world()), 1, 0)).toBe(true);
  });
});

describe("a hostile host: the guest's prediction", () => {
  // The guest replays its own unconfirmed frames on every snapshot with the host's movement code: before the check
  // named these fields, the replay threw on them (inside the message handler, or in the next frame).
  it.each([
    ['run counters that are null', (w: World) => { player(w, 1).stats = null; }],
    ['a hit-freeze timer that cannot become a number', (w: World) => {
      (w.team as unknown as Bag).freeze = NOT_A_NUMBER(); }],
  ])('refuses a snapshot with %s instead of throwing', (_, mutate) => {
    const feed = new GuestFeed(() => ({tuning: {values: {}, decls: {}, hash: ''}, rooms: makeRoomRegistry([])}));
    const playing = () => {
      const w = world();
      Object.assign(w.broadcast, {entrance: null, briefing: null, lock: 0});
      w.phase = 'combat';
      return w;
    };
    const snap = (w: World, seq: number) => ({t: 'snap', run: 1, seq, base: -1, tick: seq, mode: 'play',
      hash: hashValue(w), music: 0, acks: [[1, 0, 0]], w}) as unknown as Msg<'snap'>;
    const good = playing();
    expect(feed.apply(snap(good, 1), 1, 0)).toBe(true);
    for (let i = 0; i < 3; i++) feed.step(1, {...NEUTRAL_INPUT, mx: 1});
    const bad = JSON.parse(JSON.stringify(playing())) as World;
    mutate(bad);
    expect(() => feed.apply(snap(bad, 2), 1, 1)).not.toThrow();
    expect(feed.latest).toBe(good);
    expect(() => feed.step(1, {...NEUTRAL_INPUT, mx: 1})).not.toThrow();
  });
});

describe("the guest's window of snapshots", () => {
  it('forgets a snapshot once it leaves the window, even when the one 40 later was lost on the way', () => {
    const feed = new GuestFeed(() => ({tuning: {values: {}, decls: {}, hash: ''}, rooms: makeRoomRegistry([])}));
    const w = world(), hash = hashValue(w);
    const snap = (seq: number, base = -1) => ({t: 'snap', run: 1, seq, base, tick: seq, mode: 'play', hash, music: 0,
      acks: [], w: base < 0 ? w : undefined}) as unknown as Msg<'snap'>;
    for (let seq = 1; seq <= 90; seq++) if (seq !== 41) expect(feed.apply(snap(seq), 1, seq)).toBe(true);
    expect(feed.apply(snap(91, 60), 1, 91)).toBe(true);    // inside the window: "nothing changed since 60"
    expect(feed.apply(snap(92, 1), 1, 92)).toBe(false);    // snapshot 1 is long gone
    expect(feed.stats.missingBase).toBe(1);
  });
});

describe('a hostile host: events', () => {
  it('an event whose kind names a prototype member is dropped, not a crash', () => {
    for (const name of RESERVED) {
      expect(checkEvent({k: name})).toBeNull();
      expect(checkEvent({k: 'fx', fx: name, x: 1, y: 1})).toBeNull();
      expect(checkEvent({k: 'run', what: name, room: 'money'})).toBeNull();
    }
  });

  it('one bad event in a batch costs only itself; the rest still play', () => {
    const feed = new GuestFeed(() => ({tuning: {values: {}, decls: {}, hash: ''}, rooms: makeRoomRegistry([])}));
    expect(() => feed.events(1, [[0, {k: 'crowd'}], [0, {k: 'constructor'}], [0, {k: 'voiceStop'}]])).not.toThrow();
    expect(feed.stats).toMatchObject({events: 2, badEvents: 1});
  });

  it('words arrive as lines: an id and its values, checked like any other name', () => {
    const notice = {k: 'notice', text: {id: 'gift.taken_by', values: {player: 'Ann', gift: deepLine(3)}}};
    expect(checkEvent(notice)).not.toBeNull();
    expect(checkEvent({k: 'banner', text: {id: 'run.continue.title'}, sub: null, duration: 2})).not.toBeNull();
    expect(checkEvent({k: 'notice', text: 'Ann joined the show.'})).toBeNull();
    expect(checkEvent({k: 'banner', text: {id: 'run.continue.title'}, sub: 'BACK ON AIR', duration: 2})).toBeNull();
    expect(checkEvent({k: 'caption', text: {id: 'Bad Id'}, duration: 3})).toBeNull();
    expect(checkEvent({k: 'a11y', text: deepLine(5)})).toBeNull();
    expect(checkEvent({k: 'a11y', text: {id: 'net.joined', values: manyValues(9)}})).toBeNull();
    expect(checkEvent({k: 'fx', fx: 'float', x: 1, y: 1, text: {id: 'pickup.bingo', extra: 1}, color: '#fff',
      size: 1})).toBeNull();
    for (const name of RESERVED) {
      expect(checkEvent({k: 'notice', text: JSON.parse(`{"id": "net.joined", "values": {"${name}": 1}}`)})).toBeNull();
    }
  });

  it('sound ids, voice clips and room effect names never name a prototype member', () => {
    const voice = {k: 'voice', clip: 'announcer/go', caption: '', kind: 'announcer', clips: ['announcer/go'], rate: 1,
      gap: 0, steps: 60};
    const fx = {k: 'fx', fx: 'room', name: 'burst', x: 1, y: 2, seed: 3, a: 0, b: 0, color: '#fff'};
    expect([checkEvent(voice), checkEvent({k: 'sound', id: 'shot'}), checkEvent(fx)]).not.toContain(null);
    for (const name of RESERVED) {
      expect(checkEvent({k: 'sound', id: name})).toBeNull();
      expect(checkEvent({...voice, clips: [name]})).toBeNull();
      expect(checkEvent({...voice, clip: name})).toBeNull();
      expect(checkEvent({...fx, name})).toBeNull();
    }
  });
});

class Pipe implements Link {
  readonly remote = 'peer';
  closed = false;
  onmessage: ((text: string) => void) | null = null;
  onclose: (() => void) | null = null;
  send(): boolean { return true; }
  close(): void { this.closed = true; }
}

describe('a hostile peer on the wire', () => {
  it('a message sent in parts bigger than any sender makes is dropped, so no link holds more than 2 MB', () => {
    const heard = (size: number) => {
      const link = new Pipe(), got: Msg[] = [], wire = new Wire(link, () => 0);
      wire.onmessage = m => got.push(m);
      const parts = splitText(JSON.stringify({t: 'pong', at: 1, pad: 'x'.repeat(3 * size)}), size);
      parts.forEach((part, i) => link.onmessage?.(`~7,${i},${parts.length}|${part}`));
      return got.length;
    };
    expect(heard(NET.partChars)).toBe(1);
    expect(heard(NET.maxMessageBytes - 20)).toBe(0);
  });

  it('a guest command named after a prototype member is dropped by the host, not thrown', () => {
    for (const c of RESERVED) expect(guestCommand({c, pid: 1}, 1)).toBeNull();
    expect(guestCommand({c: 'gift', pid: 3, index: 0}, 1)).toEqual({c: 'gift', pid: 1, index: 0});
  });
});
