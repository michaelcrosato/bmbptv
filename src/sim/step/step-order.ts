// One 1/60-second step, in order. This file is the step order: every system runs here and nowhere else, and rooms
// join only through their hooks. A step receives the World, each player's input frame and the commands, the tuning
// table and the room registry, and returns its events. Nothing else: no clock, page, sound or storage.
import type {InputFrame} from '../../core/core-api.ts';
import {withTuning} from '../../tuning/tuning-api.ts';
import {holdsStep, pumpVoice, stepBroadcast, stepHold} from '../broadcast/broadcast.ts';
import {flyBullets, stepBullets, stepShots} from '../bullets/bullets.ts';
import {stepCircuit} from '../circuit/circuit.ts';
import type {Command} from '../commands.ts';
import {stepEnemies} from '../enemies/enemies.ts';
import type {SimEvent} from '../events.ts';
import {stepHazards} from '../combat/hazards.ts';
import {stepPhase} from '../phases/phases.ts';
import {stepPickups} from '../pickups/pickups.ts';
import {beginMoment, judgeMoment} from '../moments/moments.ts';
import {guestFire, stepPlayers} from '../players/players.ts';
import {stepGifts} from '../rewards/rewards.ts';
import {beginRun, demoInput, endRun} from '../run/run.ts';
import {guestMove, stepTeam} from '../team/team.ts';
import {stepVehicles} from '../vehicles/vehicles.ts';
import type {Sim, StepContext} from '../sim-types.ts';
import {makeSim} from '../world/sim-context.ts';
import type {Phase, World} from '../world/world-types.ts';
import {applyCommand} from './commands-apply.ts';

// Enemies, the boss and shots move in these phases (travel, prize rooms and the House's fall freeze them).
const FIGHT_PHASES: readonly Phase[] = ['combat', 'boss', 'intro', 'bossIntro', 'intermission', 'exit', 'secretExit',
  'victoryExit'];
const NO_ITEM_PHASES: readonly Phase[] = ['transition', 'intro', 'bonusEnd'];

export function step(w: World, frames: readonly InputFrame[], commands: readonly Command[],
  ctx: StepContext): SimEvent[] {
  const s = makeSim(w, ctx.tuning, ctx.rooms);
  if (w.tick === 0 && !w.team.ended) beginRun(s);
  // Commands first: a continue must reach a run that has ended. Seat changes (join, leave) go before the rest, so a
  // continue or a claim in the same step acts on the team as it is now: a guest who came back while the host sat on
  // the results screen (the host takes no steps there) is continued with everyone else.
  for (const c of [...commands.filter(isSeatChange), ...commands.filter(c => !isSeatChange(c))]) {
    if (c.c === 'tune') {
      if (w.config.kind === 'dev') ctx.tuning = withTuning(ctx.tuning, c.key, parseTune(c.value));
      continue;
    }
    applyCommand(s, c);
  }
  if (w.team.ended) return s.events;
  if (w.config.kind === 'demo') { stepDemo(s); return s.events; }
  // A moment's first step only sets it up: it waits, still, for 52in1's start.
  if (w.config.kind === 'moment' && w.tick === 0) { beginMoment(s); w.tick++; return s.events; }
  w.tick++;
  if (holdsStep(s)) { stepHold(s, frames); pumpVoice(s); return s.events; }
  if (s.room?.holdStep?.(s)) { pumpVoice(s); return s.events; }
  if (w.team.freeze > 0) { w.team.freeze = Math.max(0, w.team.freeze - s.dt); pumpVoice(s); return s.events; }
  w.t += s.dt;
  w.phaseT += s.dt;
  stepTimers(s);
  if (w.phase !== 'transition') stepPlayers(s, frames);
  if (FIGHT_PHASES.includes(w.phase)) { stepEnemies(s); stepBullets(s); stepShots(s); }
  else if (w.phase === 'jackpot' || w.phase === 'bossDeath') stepBullets(s);
  if (!NO_ITEM_PHASES.includes(w.phase)) stepPickups(s);
  stepHazards(s);
  stepVehicles(s);
  stepGifts(s);
  if (stepTeam(s)) { endRun(s, false); return s.events; }
  stepCircuit(s);
  stepPhase(s);
  stepBroadcast(s);
  if (w.config.kind === 'moment') judgeMoment(s);
  return s.events;
}

// Co-op: a guest's prediction of one step of its own, on its own copy of the World (net/guest): its movement, its gun
// and the flight of every player shot (touching nothing), in this file's order, so the guest sees and hears its own
// shots at once. Hits, enemies and everything else wait for the host's snapshot. Returns the step's events.
export function predictStep(w: World, pid: number, frame: InputFrame, ctx: StepContext): SimEvent[] {
  const s = makeSim(w, ctx.tuning, ctx.rooms), p = w.players[pid];
  if (!p || w.team.ended || w.config.kind === 'demo') return s.events;
  w.tick++;
  if (holdsStep(s) || s.room?.holdStep?.(s)) return s.events;
  guestMove(s, p, frame);
  guestFire(s, p, frame);
  if (FIGHT_PHASES.includes(w.phase) || w.phase === 'jackpot' || w.phase === 'bossDeath') flyBullets(s);
  return s.events;
}

function stepTimers(s: Sim): void {
  const t = s.w.team;
  if (t.chainT > 0) {
    t.chainT -= s.dt;
    if (t.chainT <= 0) { t.chain = 0; t.mult = 1; }
  }
}

function stepDemo(s: Sim): void {
  const w = s.w;
  w.tick++;
  w.t += s.dt;
  stepPlayers(s, [demoInput(s)]);
  stepEnemies(s);
  stepBullets(s);
  stepPickups(s);
  for (const p of w.players) p.invuln = 999;
}

const isSeatChange = (c: Command): boolean => c.c === 'join' || c.c === 'leave';

function parseTune(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}
