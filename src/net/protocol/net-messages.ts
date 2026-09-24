// Every message of online co-op, declared once: its fields and limits, who sends it and on which channel. A message
// is checked on arrival; one that fails is dropped whole. Snapshots and events carry opaque parts (the World, a
// patch, simulation events) that world-check.ts and event-check.ts check after this first pass.
import {
  arr, bool, INPUT_FRAME_SCHEMA, num, obj, oneOf, record, str, type Infer, type InputFrame, type Schema,
} from '../../core/core-api.ts';
import {NET} from './net-limits.ts';

const any: Schema<unknown> = {kind: 'any', check: v => v};
const optAny: Schema<unknown> = {kind: 'opt', check: v => v};
const int = (min: number, max = 2147483647) => num({min, max, int: true});
const pid = int(0, NET.maxPlayers - 1);
const run = int(0);
const PERKS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

// An input frame on the wire: [mx, my, aim, fire, action, exit, room, extra, auto], booleans as 0/1.
export type WireFrame = [number, number, number, number, number, number, number, number, number];
export function fromWire(v: readonly number[]): InputFrame {
  const [mx, my, aim, fire, action, exit, room, extra, auto] = v as WireFrame;
  return {mx, my, aim, fire: fire === 1, action, exit, room, extra, auto: auto === 1};
}
export function toWire(f: InputFrame): WireFrame {
  return [f.mx, f.my, f.aim, f.fire ? 1 : 0, f.action, f.exit, f.room, f.extra, f.auto ? 1 : 0];
}
const wireFrame: Schema<WireFrame> = {kind: 'frame', check: (v, path, errors) => {
  if (!Array.isArray(v) || v.length !== 9 || !v.every(x => x === 0 || x === 1 || Number.isInteger(x))) {
    errors.push(`${path}: not an input frame`);
    return undefined;
  }
  const flags = (v[3] === 0 || v[3] === 1) && (v[8] === 0 || v[8] === 1);
  return flags && INPUT_FRAME_SCHEMA.check(fromWire(v), path, errors) ? v as WireFrame : undefined;
}};

const perks = arr(oneOf(...PERKS), {max: PERKS.length});
const cards = arr(str({max: 24, pattern: /^[A-Za-z]+$/}), {max: NET.maxPlayers});
// A contestant's upgrades: small whole numbers by stat, pair and upgrade id, and the spawn guns. The host makes them
// safe with the simulation's checkBuild before a run.
const steps = record(int(-9, 9), {max: 16, key: /^[A-Za-z]{1,24}$/});
const build = obj({levels: steps, tiers: steps, sliders: steps, solo: steps,
  guns: arr(str({max: 12, pattern: /^[a-z]+$/}), {max: 4})});
const seat = obj({pid, name: str({max: NET.nameLength}), ready: bool(), perks, cards, connected: bool(),
  ping: int(-1, 60000)});
// [pid, motion epoch, last input frame the host applied (-1: none yet in this epoch)]
const ack = arr(int(-1), {max: 3});

export const MESSAGES = {
  // guest -> host
  hello: obj({t: oneOf('hello'), v: str({max: 64}), name: str({max: 40}), token: str({max: 64})}),
  input: obj({t: oneOf('input'), run, ack: int(-1), epoch: int(0), first: int(0),
    frames: arr(wireFrame, {max: NET.inputWindow})}),
  cmd: obj({t: oneOf('cmd'), run, seq: int(1), cmd: any}),
  // The guest's contestant: name, equipped perks, upgrades and picked Challenge Cards.
  contestant: obj({t: oneOf('contestant'), name: str({max: NET.nameLength}), perks, build, cards}),
  ready: obj({t: oneOf('ready'), ready: bool()}),
  ping: obj({t: oneOf('ping'), at: num(), rtt: int(-1, 60000)}),
  bye: obj({t: oneOf('bye'), keep: bool()}),      // keep: the page is closing (a reload takes the seat back)
  // host -> guest
  welcome: obj({t: oneOf('welcome'), v: str({max: 64}), pid, code: str({max: 12}), running: bool()}),
  reject: obj({t: oneOf('reject'), text: str({max: 180})}),
  lobby: obj({t: oneOf('lobby'), running: bool(), players: arr(seat, {max: NET.maxPlayers})}),
  start: obj({t: oneOf('start'), run: int(1), pid}),
  snap: obj({t: oneOf('snap'), run, seq: int(1), base: int(-1), tick: int(0), mode: oneOf('play', 'paused', 'ended'),
    hash: str({max: 16, pattern: /^[0-9a-f]{16}$/}), music: num({min: 0, max: 86400}),
    acks: arr(ack, {max: NET.maxPlayers}), w: optAny, d: optAny}),
  events: obj({t: oneOf('events'), run, from: int(1), list: arr(arr(any, {max: 2}), {max: NET.eventsPerMessage})}),
  pong: obj({t: oneOf('pong'), at: num()}),
  shutdown: obj({t: oneOf('shutdown')}),
} as const;

export type MsgType = keyof typeof MESSAGES;
export type Msg<K extends MsgType = MsgType> = {[T in K]: Infer<(typeof MESSAGES)[T]>}[K];

export const FROM_GUEST: readonly MsgType[] = ['hello', 'input', 'cmd', 'contestant', 'ready', 'ping', 'bye'];
// Periodic snapshots and inputs may be lost or reordered: the next one repairs it. Everything else is reliable.
export const FAST: readonly MsgType[] = ['input', 'snap'];

// The checked message, or null.
export function checkMessage(raw: unknown): Msg | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const t = (raw as {t?: unknown}).t;
  if (typeof t !== 'string' || !Object.hasOwn(MESSAGES, t)) return null;
  const errors: string[] = [];
  return (MESSAGES[t as MsgType] as Schema<Msg>).check(raw, t, errors) ?? null;
}
