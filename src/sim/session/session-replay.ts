// Replaying a session: rebuild the World from the seed and config, feed every step its recorded frames and commands,
// and compare the fingerprints. Runs in Node (tests, tools) and in the browser. Sessions from files are checked first.
import {arr, bool, num, obj, oneOf, opt, parse, plain, record, str, type Schema} from '../../core/core-api.ts';
import {buildTuningTable, type TuningDecl, type TuningValue} from '../../tuning/tuning-api.ts';
import {checkCommand, type Command} from '../commands.ts';
import type {RoomRegistry} from '../rooms/room-contract.ts';
import {newRunWorld} from '../run/run.ts';
import type {RunConfig} from '../run/run-config.ts';
import {checkBuild, checkCards} from '../contestant/contestant-build.ts';
import {LIMITS} from '../world/limits.ts';
import {PERK_IDS} from '../perks/perks.data.ts';
import type {PerkId} from '../world/world-types.ts';
import {makeDevRun} from '../step/dev-commands.ts';
import {step} from '../step/step-order.ts';
import {GAMEPLAY_VERSION, sessionFingerprint, SESSION_MAX_STEPS, unpackFrame} from './session-recorder.ts';
import type {ReplayReport, Session, SessionStep} from './recording-types.ts';

// A step can carry every tuning change at once (a preset loaded during a test), so its command list is long.
const MAX_ENTRIES = 250_000, MAX_PRINTS = SESSION_MAX_STEPS / 60 + 1, MAX_STEP_COMMANDS = 2048;
const frame = str({max: 64, pattern: /^-?\d+(,-?\d+){8}$/});
const tuningValue: Schema<TuningValue> = {kind: 'tuningValue', check: (v, path, errors) => {
  if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' &&
    v.length <= 80)) return v;
  if (errors.length < 5) errors.push(`${path}: not a setting value`);
  return undefined;
}};
const command: Schema<Command> = {kind: 'command', check: (v, path, errors) => {
  const c = checkCommand(v);
  if (!c && errors.length < 5) errors.push(`${path}: not a command`);
  return c ?? undefined;
}};
const SESSION_SCHEMA = obj({
  kind: oneOf('bmbp-session'), version: oneOf(1), build: str({max: 80}), gameplay: num({min: 0, max: 1e6, int: true}),
  seed: num({min: 0, max: 4294967295, int: true}),
  config: plain({maxDepth: 8, maxItems: 256, maxString: 200}), // an editor room holds up to 200 starting enemies
  tuning: obj({hash: str({max: 32}), values: record(tuningValue, {max: 5000, key: /^[\w.-]{1,60}$/})}),
  testFrom: num({min: -1, max: SESSION_MAX_STEPS, int: true}), count: num({min: 0, max: SESSION_MAX_STEPS, int: true}),
  truncated: bool(),
  steps: arr(obj({n: num({min: 1, max: SESSION_MAX_STEPS, int: true}), f: arr(frame, {max: 4}),
    c: opt(arr(command, {max: MAX_STEP_COMMANDS}))}), {max: MAX_ENTRIES}),
  prints: arr(obj({step: num({min: 1, max: SESSION_MAX_STEPS, int: true}), hash: str({max: 32})}), {max: MAX_PRINTS}),
});

// A session read from a file or the network: the checked copy, or the first problems.
export function checkSession(raw: unknown): {ok: true; session: Session} | {ok: false; errors: string[]} {
  const got = parse(SESSION_SCHEMA, raw);
  if (!got.ok) return got;
  const v = got.value, config = v.config as RunConfig;
  if (!config || typeof config !== 'object' || !Array.isArray(config.players) || typeof config.kind !== 'string') {
    return {ok: false, errors: ['config: not a run config']};
  }
  const steps = v.steps.map(e => (e.c ? {n: e.n, f: e.f, c: e.c} : {n: e.n, f: e.f}) as SessionStep);
  return {ok: true, session: {...v, config: upgradeConfig(config), steps} as Session};
}

// Sessions recorded before the owner's perk list name the first perks by letter: each reads as the perk it grew into
// (Two-Gun Act, Pull and Double Deal have none).
const LETTERED: Readonly<Record<string, PerkId>> = {A: 'deepPockets', D: 'weaponHog', E: 'ripleys', F: 'particular',
  H: 'samus'};
const perkOf = (id: unknown): PerkId[] => {
  if (typeof id !== 'string') return [];
  const perk = Object.hasOwn(LETTERED, id) ? LETTERED[id] : id;
  return perk && (PERK_IDS as readonly string[]).includes(perk) ? [perk as PerkId] : [];
};

// A config made safe to start a World from: contestants' perks and builds checked, a session recorded before
// health points and contestants (lives and one perk) read the way it was meant, and one from before moments with none.
function upgradeConfig(c: RunConfig): RunConfig {
  const o = c as unknown as Record<string, unknown>;
  const players = (c.players as unknown[]).slice(0, LIMITS.players).map(raw => {
    const q = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
    const perks = (Array.isArray(q.perks) ? q.perks : [q.perk]).flatMap(perkOf)
      .filter((id, i, all) => all.indexOf(id) === i);
    return {name: typeof q.name === 'string' ? q.name : 'P1', perks, build: q.build ? checkBuild(q.build) : null};
  });
  const health = typeof o.health === 'number' ? o.health : typeof o.lives === 'number' ? o.lives : 3;
  return {...c, players, health: Math.max(1, Math.min(99, Math.round(health))), cards: checkCards(o.cards,
    LIMITS.players), moment: typeof o.moment === 'string' ? o.moment.slice(0, 24) : ''};
}

// Play a session again and compare its fingerprints. rooms and decls must be this build's (the app's).
export function replaySession(session: Session, decls: readonly TuningDecl[], rooms: RoomRegistry): ReplayReport {
  const report: ReplayReport = {ok: false, steps: 0, checked: 0, mismatch: null, problems: []};
  if (session.gameplay !== GAMEPLAY_VERSION) {
    report.problems.push(`Recorded with gameplay version ${session.gameplay}; this build is ${GAMEPLAY_VERSION}.`);
  }
  const tuning = buildTuningTable(decls, session.tuning.values);
  if (tuning.hash !== session.tuning.hash) report.problems.push('Some recorded settings do not apply to this build.');
  try {
    const w = newRunWorld(session.config, session.seed), ctx = {tuning, rooms};
    let print = 0, lastGood = 0;
    for (const entry of session.steps) {
      const frames = entry.f.map(unpackFrame);
      for (let k = 0; k < entry.n; k++) {
        if (report.steps === session.testFrom) makeDevRun(w);
        step(w, frames, k === 0 ? entry.c ?? [] : [], ctx);
        report.steps++;
        const p = session.prints[print];
        if (!p || p.step !== report.steps) continue;
        const actual = sessionFingerprint(w);
        report.checked++;
        print++;
        if (actual !== p.hash) {
          report.mismatch = {step: p.step, lastGood, expected: p.hash, actual};
          return report;
        }
        lastGood = p.step;
      }
    }
  } catch (error) {
    report.problems.push(`The replay stopped at step ${report.steps}: ${String(error)}`);
    return report;
  }
  report.ok = report.steps === session.count;
  if (!report.ok) report.problems.push(`The session lists ${session.count} steps but holds ${report.steps}.`);
  return report;
}
