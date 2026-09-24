// A run from start to finish: creating the World for a run config, the contestants' entrance, ending the run,
// continues, and the title-screen demo's bot.
// OWNER: wave-1 agent "circuit-run". The bodies below are the walking skeleton.
import {atan2, dist2, minBy, NEUTRAL_INPUT, quantizeAim, sin, type InputFrame} from '../../core/core-api.ts';
import {enterRoom} from '../circuit/circuit.ts';
import {spawnEnemy} from '../enemies/enemies.ts';
import {emit, rand, randInt, type Sim} from '../world/sim-context.ts';
import {createWorld} from '../world/world-new.ts';
import type {World} from '../world/world-types.ts';
import type {RunConfig} from './run-config.ts';

export function newRunWorld(config: RunConfig, seed: number): World { return createWorld(config, seed); }

// The first step of a run: enter the start room (the route begins with the contestants' entrance).
export function beginRun(s: Sim): void {
  const w = s.w;
  if (w.config.kind === 'demo') {
    for (let i = 0; i < 24; i++) spawnEnemy(s, i % 7 === 0 ? 'gunner' : i % 5 === 0 ? 'runner' : 'grunt', i % 4);
    for (const e of w.enemies) { e.x = 105 + rand(s, 'demo') * 750; e.y = 100 + rand(s, 'demo') * 350; e.spawn = 0; }
    return;
  }
  enterRoom(s, w.config.startRoom, w.config.entry);
}

export function endRun(s: Sim, won: boolean): void {
  if (s.w.team.ended) return;
  s.w.team.ended = true;
  s.w.team.win = won;
  emit(s, {k: 'run', what: 'ended', won});
}

export function continueRun(_s: Sim): void { /* skeleton */ }

// The title demo: a wander-and-shoot bot among up to 24 enemies. It plays silently.
export function demoInput(s: Sim): InputFrame {
  const w = s.w, p = w.players[0];
  if (!p) return NEUTRAL_INPUT;
  if (w.enemies.length < 24 && rand(s, 'demo') < s.dt * 5) {
    spawnEnemy(s, rand(s, 'demo') < 0.15 ? 'runner' : 'grunt', randInt(s, 'demo', 0, 3));
  }
  const target = minBy(w.enemies.filter(e => !e.dead), e => dist2(e, p));
  const tx = 480 + sin(w.t * 0.65) * 250, ty = 287 + sin(w.t * 0.97) * 118;
  const axis = (d: number) => Math.max(-127, Math.min(127, Math.round(d * 3)));
  const aim = target ? quantizeAim(atan2(target.y - p.y, target.x - p.x)) : 0;
  return {...NEUTRAL_INPUT, mx: axis(tx - p.x), my: axis(ty - p.y), aim, fire: !!target};
}
