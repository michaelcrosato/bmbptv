// Dev test helpers for kit rooms: a practice run of one room, a simple bot (circle, aim at the nearest enemy, fire,
// press the room action now and then) and stepping helpers. Used by room tests and Dev Mode smoke runs.
import {aimFromVector, cos, dist2, NEUTRAL_INPUT, sin, type InputFrame} from '../../../core/core-api.ts';
import {
  makeRoomRegistry, makeSim, newRunWorld, practiceConfig, step, type AnyRoomSim, type Command, type Sim,
  type StepContext, type World,
} from '../../../sim/sim-api.ts';
import {buildTuningTable} from '../../../tuning/tuning-api.ts';
import type {KitRun} from '../kit-types.ts';

// A practice run of `room`, stepped once so the room is entered.
export function kitPracticeRun(room: AnyRoomSim, seed = 7, overrides: Record<string, unknown> = {}): KitRun {
  const ctx: StepContext = {tuning: buildTuningTable(room.tuning, overrides), rooms: makeRoomRegistry([room])};
  const run: KitRun = {w: newRunWorld(practiceConfig(room.id, 'P1'), seed), ctx, events: []};
  kitSteps(run, 1, () => NEUTRAL_INPUT);
  return run;
}

// Step the run `n` times with inputs from `input(i)`, keeping the events. Stops early when the run ends.
export function kitSteps(run: KitRun, n: number, input: (i: number) => InputFrame,
  commands: (i: number) => readonly Command[] = () => []): void {
  for (let i = 0; i < n && !run.w.team.ended; i++) {
    const events = step(run.w, [input(i)], commands(i), run.ctx);
    for (const e of events) if (run.events.length < 20000) run.events.push(e);
  }
}

const BOT_PATH = {x: 480, y: 300, rx: 250, ry: 140};

// A Sim over the run's World, for calling room functions directly in tests.
export function kitSim(run: KitRun): Sim { return makeSim(run.w, run.ctx.tuning, run.ctx.rooms); }

// The bot: walks an ellipse (by default around the arena centre), aims at the nearest arrived enemy and fires;
// presses the room action every `actionEvery` steps (0: never).
export function kitBot(w: World, i: number, actionEvery = 0, path = BOT_PATH): InputFrame {
  const p = w.players[0];
  if (!p) return NEUTRAL_INPUT;
  let target = null, best = Infinity;
  for (const e of w.enemies) {
    const d = dist2(e, p);
    if (!e.dead && e.spawn <= 0 && d < best) { best = d; target = e; }
  }
  const a = i * 0.015, tx = path.x + cos(a) * path.rx, ty = path.y + sin(a) * path.ry;
  const axis = (d: number) => Math.max(-127, Math.min(127, Math.round(d * 2)));
  return {...NEUTRAL_INPUT, mx: axis(tx - p.x), my: axis(ty - p.y), fire: !!target,
    aim: target ? aimFromVector(target.x - p.x, target.y - p.y) : 0,
    room: actionEvery > 0 && i % actionEvery === 0 ? 1 : 0};
}
