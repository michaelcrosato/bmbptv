// Shared by the determinism tests (determinism.test.ts, determinism-rooms.test.ts): a bot with room keys and actions,
// the commands players, menus and Dev Mode send, and check(), which plays a scenario three times (twice, then with the
// World copied through JSON every 500 steps), replays the first run's recorded session, and compares them all.
import {expect} from 'vitest';
import {hashValue, type InputFrame} from '../src/core/core-api.ts';
import {ROOM_SIMS} from '../src/rooms/room-sims.ts';
import {botFrame} from '../src/testing/bot.ts';
import {buildTuningTable} from '../src/tuning/tuning-api.ts';
import {checkSession, devEnemyCatalog, makeRoomRegistry, makeSim, newRunWorld, replaySession, SessionRecorder,
  SIM_TUNING, step, type Command, type RunConfig, type SimEvent, type StepContext, type World}
  from '../src/sim/sim-api.ts';

export const decls = [...SIM_TUNING, ...ROOM_SIMS.flatMap(r => r.tuning)];
export const rooms = makeRoomRegistry(ROOM_SIMS);
const PRINT_EVERY = 50, COPY_EVERY = 500;

export interface Scenario {
  name: string; config: RunConfig; seed: number; steps: number;
  commands?: (i: number, w: World, ctx: StepContext) => Command[];
}

// The test bot, plus room keys, room actions and vehicle exits on a fixed pattern so rooms' own abilities run too.
function frame(w: World, pid: number, i: number): InputFrame {
  const f = botFrame(w as never, pid), k = i + pid * 37;
  return {...f, room: k % 173 === 0 ? 1 : 0, extra: k % 61 === 0 ? 1 << ((k >> 6) % 8) : 0,
    exit: k % 997 === 0 ? 1 : 0, auto: pid === 1 && !f.fire};
}

// A value JSON would not carry over unchanged, and where it is; '' when the World is plain data. An object reached
// twice is shared: JSON would split it into two copies that no longer change together.
function unsafe(value: unknown, path: string, seen = new Set<object>(), depth = 0): string {
  if (depth > 40) return `${path}: nested too deeply`;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return '';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return `${path}: ${value}`;
    return Object.is(value, -0) ? `${path}: -0` : '';
  }
  if (typeof value !== 'object') return `${path}: ${typeof value}`;
  if (seen.has(value)) return `${path}: shared with another part of the World`;
  seen.add(value);
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      if (value[i] === undefined) return `${path}[${i}]: undefined`;
      const bad = unsafe(value[i], `${path}[${i}]`, seen, depth + 1);
      if (bad) return bad;
    }
    return '';
  }
  if (Object.getPrototypeOf(value) !== Object.prototype) return `${path}: not a plain object`;
  for (const [key, item] of Object.entries(value)) {
    const bad = item === undefined ? '' : unsafe(item, `${path}.${key}`, seen, depth + 1);
    if (bad) return bad;
  }
  return '';
}

interface Played { prints: string[]; problems: string[]; w: World; replayed: string }

// One run. The plain run is also recorded as a session (frames as text, fingerprints) and replayed from its JSON.
function play(sc: Scenario, copy: boolean): Played {
  const ctx = {tuning: buildTuningTable(decls), rooms};
  let w = newRunWorld(sc.config, sc.seed), events: SimEvent[] = [];
  const prints: string[] = [], problems: string[] = [];
  const rec = copy ? null : new SessionRecorder({build: 'test', seed: sc.seed, config: sc.config, tuning: ctx.tuning});
  for (let i = 1; i <= sc.steps; i++) {
    const frames = w.players.map(p => frame(w, p.pid, i)), commands = sc.commands?.(i, w, ctx) ?? [];
    events.push(...step(w, frames, commands, ctx));
    rec?.record(frames, commands, w);
    // Every step (the recorded runs): a JSON copy can come at any step, and an unsafe value can last only one (the
    // title demo's -0 stick did).
    const bad = copy || problems.length >= 3 ? '' : unsafe(w, 'w');
    if (bad) problems.push(`step ${i}: ${bad}`);
    if (i % PRINT_EVERY === 0) {
      prints.push(`${i}:${hashValue(w)}:${hashValue(events)}`);
      events = [];
    }
    if (copy && i % COPY_EVERY === 0) w = JSON.parse(JSON.stringify(w)) as World;
  }
  return {prints, problems, w, replayed: rec ? replayed(rec) : ''};
}

// '' when the recorded session replays exactly from its JSON, else where it differs.
function replayed(rec: SessionRecorder): string {
  const got = checkSession(JSON.parse(JSON.stringify(rec.session())));
  if (!got.ok) return got.errors.join('; ');
  const r = replaySession(got.session, decls, rooms);
  return r.ok ? '' : JSON.stringify(r.mismatch ?? r.problems);
}

// The first check at which two runs differ, or '' when they agree.
function firstDifference(a: string[], b: string[]): string {
  const i = a.findIndex((p, k) => p !== b[k]);
  return i < 0 && a.length === b.length ? '' : `${a[i] ?? 'end'} vs ${b[i] ?? 'end'}`;
}

export function check(sc: Scenario): World {
  const a = play(sc, false), b = play(sc, false), c = play(sc, true);
  expect({unsafe: a.problems, again: firstDifference(a.prints, b.prints), copied: firstDifference(a.prints, c.prints),
    replayed: a.replayed}, sc.name).toEqual({unsafe: [], again: '', copied: '', replayed: ''});
  return a.w;
}

// What players and menus send: ready presses, sponsor gifts, a room's choice screen, spare-life claims, continues, and
// (team) the second player leaving and coming back.
export function showCommands(i: number, w: World, ctx: StepContext): Command[] {
  if (w.team.ended) return i % 120 === 0 ? [{c: 'continue'}] : [];
  const out: Command[] = [], s = makeSim(w, ctx.tuning, rooms);
  for (const p of w.players) {
    if (i % 97 === p.pid) out.push({c: 'ready', pid: p.pid});
    if (p.lives <= 0 && i % 60 === 0) out.push({c: 'claimLife', pid: p.pid});
    if (w.team.gifts.length && i % 70 === p.pid) out.push({c: 'gift', pid: p.pid, index: i % 3});
    const choice = s.room?.choice?.(s, p), pick = choice?.options[(i >> 4) % Math.max(1, choice.options.length)];
    if (choice && !choice.chosen && pick && i % 45 === 0) out.push({c: 'choice', pid: p.pid, id: pick.id});
  }
  if (w.players.length > 1 && i % 1500 === 700) out.push({c: 'leave', pid: 1});
  if (w.players.length > 1 && i % 1500 === 1100) out.push({c: 'join', pid: 1, name: 'P2'});
  return out;
}

// Dev Mode's test actions through each room of the tour: enemies, vehicles, items, stat stacks, the room's own
// actions, finishing the room, then on to the next.
export const ROOM_STEPS = 700;
const SHARED_DEV = ['refill', 'gift', 'collect', 'invulnerability', 'clearAttacks', 'unlock', 'endArrivals'];
const ENEMIES = devEnemyCatalog(rooms);
// Dev Mode tuning changes during the tour (they replace the step's tuning table, outside the World).
const TUNES: readonly Command[] = [['enemy.speed', '1.4'], ['player.speed', '260'], ['enemy.speed', '1'],
  ['weapon.rocket.blast', '90'], ['player.speed', '205'], ['spawn.surge', 'false']]
  .map(([key = '', value = '']) => ({c: 'tune', key, value}));
export function tourCommands(i: number, w: World, ctx: StepContext): Command[] {
  const k = i % ROOM_STEPS, n = Math.floor(i / ROOM_STEPS), dev = (action: string, arg = ''): Command[] =>
    [{c: 'dev', action, arg}];
  if (k === 0) return dev('tourNext');
  if (k === 650) return dev('finishRoom');
  if (k === 330) return [TUNES[n % TUNES.length] as Command];
  if (k % 50 !== 25) return showCommands(i, w, ctx);
  // The room's own actions as the Dev Mode panel lists them (its choice-screen answers are commands, not tools).
  const own = (rooms.get(w.circuit.current)?.devActions ?? []).filter(a => !a.id.startsWith('choice:'));
  const j = (k - 25) / 50;
  const here = ENEMIES.filter(e => e.room === null || e.room === w.circuit.current);
  const foe = here[(n * 7 + j) % here.length]?.type ?? 'grunt';
  const plan: Command[][] = [dev('spawn', `${foe}:3:-1`), dev('board', ['jeep', 'helicopter', 'tank'][n % 3]),
    dev('pickup', ['shield', 'rocket', 'spread', 'gold', 'heart'][n % 5] ?? ''), dev('boost', `damage:${n % 4}`),
    dev(SHARED_DEV[(n + j) % SHARED_DEV.length] ?? 'refill'), dev('equip', ['laser', 'flame', 'minigun'][n % 3])];
  const a = own[(n + j) % Math.max(1, own.length)];
  return j < plan.length ? plan[j] ?? [] : a ? dev(a.id, a.id === 'phase' ? String(1 + (n % 3)) : '') : [];
}
