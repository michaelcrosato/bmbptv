// Players: each step's input frame (aim with touch assist, movement, fire, the action, leave-vehicle and room
// presses), protection timers, perk timers, the death pause and respawn. Movement is movement.ts, hits and death
// player-damage.ts, respawn and entry placement player-placement.ts, protection protection.ts, touch aim assist
// aim-assist.ts. Every function takes the player it acts on: there is no "current player".
import type {InputFrame} from '../../core/core-api.ts';
import {inputBlocked} from '../broadcast/broadcast.ts';
import {stepPerkTimers, usePerkAction} from '../perks/perks.ts';
import {claimLife} from '../team/team.ts';
import {leaveVehicle} from '../vehicles/vehicles.ts';
import {firePlayer, tickSpecialWeapons} from '../weapons/weapons.ts';
import type {Sim} from '../world/sim-context.ts';
import type {Phase, Player} from '../world/world-types.ts';
import {assistAim} from './aim-assist.ts';
import {movePlayer} from './movement.ts';
import {respawn} from './player-placement.ts';
import {isAlive} from './player-queries.ts';
import {stepProtection} from './protection.ts';

export {clampToRoom, movePlayer, walkSpeed} from './movement.ts';
export {hitPlayer, loseLife} from './player-damage.ts';
export {entrySpot, placePlayersAtEntry, respawn, safestSpot, teamSlot} from './player-placement.ts';
export {connectedPlayers, isAlive, isTeamPlay, livingPlayers, nearestLiving, playerTag, tellPlayer}
  from './player-queries.ts';
export {grantInvulnerability, isProtected, timedProtection} from './protection.ts';
export {selectTarget} from './aim-assist.ts';

const FIRING_PHASES: readonly Phase[] = ['combat', 'boss', 'intro', 'bossIntro', 'demo'];

// The World keeps its own copy of a frame (never the caller's object, which may be frozen or shared) and never -0:
// a recorded or sent frame carries 0, and -0 steers differently (atan2). The title demo's bot makes -0 axes.
const ownFrame = (f: InputFrame): InputFrame => ({...f, mx: f.mx + 0, my: f.my + 0, aim: f.aim + 0});

// One step for every connected player. A player with no frame this step keeps its last stick and trigger, but
// presses are used once, so they never repeat.
export function stepPlayers(s: Sim, frames: readonly InputFrame[]): void {
  for (const p of s.w.players) {
    const frame = frames[p.pid];
    p.input = frame ? ownFrame(frame) : {...p.input, action: 0, exit: 0, room: 0, extra: 0};
    if (!p.connected) continue;
    stepPerkTimers(s, p);
    if (p.lives <= 0) stepOutPlayer(s, p);
    else stepPlayer(s, p, p.input);
  }
}

// An out player: the death animation finishes; the action press claims a teammate's spare life.
function stepOutPlayer(s: Sim, p: Player): void {
  p.deadT = Math.max(0, p.deadT - s.dt);
  if (p.input.action > 0) claimLife(s, p);
}

function stepPlayer(s: Sim, p: Player, input: InputFrame): void {
  stepProtection(s, p);
  tickSpecialWeapons(s, p);
  if (p.deadT > 0) {
    p.deadT -= s.dt;
    if (p.deadT <= 0) respawn(s, p);
    return;
  }
  p.stats.aliveTime += s.dt;
  const aim = assistAim(s, p, input);
  p.aim = aim.angle;
  s.room?.playerTick?.(s, p, input);
  const blocked = inputBlocked(s);   // just after a rule card or the walk-on: no firing, perks or room actions yet
  if (input.action > 0 && !blocked) usePerkAction(s, p);
  if (input.exit > 0 && p.vehicle) leaveVehicle(s, p, false);
  if (input.room > 0 && !blocked) roomAction(s, p);
  if (!isAlive(p)) return;
  p.stats.distance += movePlayer(s, p, input);
  if (aim.fire && !blocked && p.rollT <= 0 && FIRING_PHASES.includes(s.w.phase)) firePlayer(s, p, p.aim);
}

// The room action button (T): the room's own action, or leaving the vehicle where the room has none.
function roomAction(s: Sim, p: Player): void {
  if (s.room?.action) s.room.action(s, p);
  else if (p.vehicle) leaveVehicle(s, p, false);
}
