// Players: each step's input frame (aim with touch assist, movement, fire, the action, leave-vehicle or switch-gun
// and room presses), protection timers, perk timers and a jammed gun. Movement is movement.ts, hits and going down
// player-damage.ts, entry placement player-placement.ts, protection protection.ts, touch aim assist aim-assist.ts.
// Every function takes the player it acts on: there is no "current player".
import type {InputFrame} from '../../core/core-api.ts';
import {inputBlocked} from '../broadcast/broadcast.ts';
import {stepPerkTimers, usePerkAction} from '../perks/perks.ts';
import {leaveVehicle} from '../vehicles/vehicles.ts';
import {clearJam, firePlayer, switchGun, tickSpecialWeapons} from '../weapons/weapons.ts';
import type {Sim} from '../world/sim-context.ts';
import type {Phase, Player} from '../world/world-types.ts';
import {assistAim} from './aim-assist.ts';
import {movePlayer} from './movement.ts';
import {isAlive} from './player-queries.ts';
import {stepProtection} from './protection.ts';

export {clampToRoom, movePlayer, walkSpeed} from './movement.ts';
export {hitCost, hitPlayer, loseHealth} from './player-damage.ts';
export {entrySpot, placePlayersAtEntry, safestSpot, teamSlot} from './player-placement.ts';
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
    const frame = frames[p.pid], last = p.input;
    p.input = frame ? ownFrame(frame) : {...p.input, action: 0, exit: 0, room: 0, extra: 0};
    if (!p.connected) continue;
    stepPerkTimers(s, p);
    if (p.hp <= 0) p.deadT = Math.max(0, p.deadT - s.dt);   // down: the fall finishes; a teammate revives
    else stepPlayer(s, p, p.input, last);
  }
}

function stepPlayer(s: Sim, p: Player, input: InputFrame, last: InputFrame): void {
  stepProtection(s, p);
  tickSpecialWeapons(s, p);
  p.stats.aliveTime += s.dt;
  const aim = assistAim(s, p, input);
  p.aim = aim.angle;
  s.room?.playerTick?.(s, p, input);
  const blocked = inputBlocked(s);   // just after a rule card or the walk-on: no firing, perks or room actions yet
  // A jammed gun (Garage Sale Weapons) takes the presses on foot, whatever the button, until it clears.
  const jammed = p.jam > 0 && !p.vehicle;
  if (jammed) clearJam(s, p, input, last);
  else pressButtons(s, p, input, blocked);
  if (!isAlive(p)) return;
  if (aim.fire) p.stillT = 0;        // Sneaky: a held trigger counts as shooting, even while the gun reloads
  p.stats.distance += movePlayer(s, p, input);
  if (aim.fire && !jammed && !blocked && p.rollT <= 0 && FIRING_PHASES.includes(s.w.phase)) firePlayer(s, p, p.aim);
}

// Co-op: the gun's part of a guest's own step, for the guest's prediction on its own copy of the World (guestMove is
// the movement, and runs first): the protection and weapon timers, aim assist and the trigger, as stepPlayer runs
// them. Buttons, perks and room ticks are left to the host.
export function guestFire(s: Sim, p: Player, input: InputFrame): void {
  if (!p.connected || !isAlive(p) || s.w.phase === 'transition' || s.w.team.ended) return;
  stepProtection(s, p);
  tickSpecialWeapons(s, p);
  const aim = assistAim(s, p, input), jammed = p.jam > 0 && !p.vehicle;
  p.aim = aim.angle;
  if (aim.fire && !jammed && !inputBlocked(s) && p.rollT <= 0 && FIRING_PHASES.includes(s.w.phase)) {
    firePlayer(s, p, p.aim);
  }
}

// The action (perks), E (leave the vehicle, or on foot switch to the next own gun) and the room action (T).
function pressButtons(s: Sim, p: Player, input: InputFrame, blocked: boolean): void {
  if (input.action > 0 && !blocked) usePerkAction(s, p);
  if (input.exit > 0) { if (p.vehicle) leaveVehicle(s, p, false); else if (!blocked) switchGun(s, p); }
  if (input.room > 0 && !blocked) roomAction(s, p);
}

// The room action button (T): the room's own action, or leaving the vehicle where the room has none.
function roomAction(s: Sim, p: Player): void {
  if (s.room?.action) s.room.action(s, p);
  else if (p.vehicle) leaveVehicle(s, p, false);
}
