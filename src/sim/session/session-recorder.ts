// Recording a session: the app attaches a recorder when a run starts and hands it each step's frames and commands.
// Identical steps without commands are stored once with a count, so idle stretches cost almost nothing. Every 60
// steps the recorder stores a fingerprint: a hash of a versioned list of gameplay values (sessionFingerprint).
import {hashValue, type InputFrame} from '../../core/core-api.ts';
import type {TuningTable} from '../../tuning/tuning-api.ts';
import type {Command} from '../commands.ts';
import type {RunConfig} from '../run/run-config.ts';
import type {World} from '../world/world-types.ts';
import type {Session, SessionStep} from './recording-types.ts';

// Bump when a gameplay change is meant to change how recorded runs play (old sessions then report a difference).
// 2: health points, contestants and Challenge Cards; 3: the perk list; 4: words as lines (themed rooms keep LineRefs
// in their state, which fingerprints cover)
export const GAMEPLAY_VERSION = 4;
export const FINGERPRINT_EVERY = 60;
export const SESSION_MAX_STEPS = 60 * 60 * 60;   // one hour of play; the recording stops there (truncated)
const FINGERPRINT_LIST = 2;                       // version of the value list below (2: HP for lives)

// The gameplay values a fingerprint covers. Presentation lives outside the World, so everything here matters.
export function sessionFingerprint(w: World): string {
  const xy = (o: {id: number; x: number; y: number}) => [o.id, o.x, o.y];
  return hashValue([FINGERPRINT_LIST, w.tick, w.t, w.phase, w.phaseT, w.nextId, w.config.kind, w.circuit.current,
    w.circuit.roomsCleared, [w.team.score, w.team.kills, w.team.chain, w.team.mult, w.team.ended, w.team.win],
    w.players.map(p => [p.x, p.y, p.aim, p.hp, p.deadT, p.invuln, p.invulnerabilityT, p.shield, p.weapon,
      p.weaponT, p.weaponLevel, p.wipes]),
    w.enemies.map(e => [e.id, e.type, e.x, e.y, e.hp, e.dead]), w.bullets.map(xy), w.shots.map(xy),
    w.pickups.map(i => [i.id, i.type, i.x, i.y]), w.hazards.map(h => [h.id, h.x, h.y, h.t]),
    w.boss ? [w.boss.hp, w.boss.phase, w.boss.x, w.boss.y] : null, w.rng, w.room]);
}

// An input frame as text: mx,my,aim,fire,action,exit,room,extra,auto (fire and auto as 1 or 0). Text keeps long
// recordings small in memory and in files.
export function packFrame(f: InputFrame): string {
  return `${f.mx},${f.my},${f.aim},${f.fire ? 1 : 0},${f.action},${f.exit},${f.room},${f.extra},${f.auto ? 1 : 0}`;
}
export function unpackFrame(text: string): InputFrame {
  const a = text.split(','), n = (i: number) => Number(a[i]) || 0;
  return {mx: n(0), my: n(1), aim: n(2), fire: n(3) === 1, action: n(4), exit: n(5), room: n(6), extra: n(7),
    auto: n(8) === 1};
}

const sameFrames = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((f, i) => f === b[i]);

export interface RecorderStart { build: string; seed: number; config: RunConfig; tuning: TuningTable }

export class SessionRecorder {
  private readonly s: Session;
  private last: SessionStep | null = null;

  constructor(start: RecorderStart) {
    this.s = {kind: 'bmbp-session', version: 1, build: start.build, gameplay: GAMEPLAY_VERSION, seed: start.seed >>> 0,
      config: JSON.parse(JSON.stringify(start.config)) as RunConfig,
      tuning: {hash: start.tuning.hash, values: {...start.tuning.values}}, testFrom: -1, count: 0, truncated: false,
      steps: [], prints: []};
  }

  get count(): number { return this.s.count; }

  // One step: the frames and commands it was given, and the World after it.
  record(frames: readonly InputFrame[], commands: readonly Command[], w: World): void {
    const s = this.s;
    if (s.truncated) return;
    if (s.count >= SESSION_MAX_STEPS) { s.truncated = true; return; }
    const f = frames.map(packFrame);
    if (!commands.length && this.last && !this.last.c && sameFrames(this.last.f, f)) this.last.n++;
    else {
      this.last = commands.length ? {n: 1, f, c: JSON.parse(JSON.stringify(commands)) as Command[]} : {n: 1, f};
      s.steps.push(this.last);
    }
    s.count++;
    if (s.count % FINGERPRINT_EVERY === 0) s.prints.push({step: s.count, hash: sessionFingerprint(w)});
  }

  // The run became a Dev Mode test just before the next step (replays do the same there).
  markTest(): void { if (this.s.testFrom < 0) this.s.testFrom = this.s.count; }

  // A copy of the recording so far, safe to serialize and keep.
  session(): Session { return JSON.parse(JSON.stringify(this.s)) as Session; }
}
