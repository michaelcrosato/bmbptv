// The circuit: which room the show is in, entering rooms (first visits start by room kind or through a plug-in
// room's enter hook; cleared rooms reopen their exits), finishing rooms, and the circuit's part of each step (room
// clock, floor attacks, the room's step hook, secrets, doors and reminders).
import {pushCapped} from '../../core/core-api.ts';
import {announce, clearHolds, showRuleCard} from '../broadcast/broadcast.ts';
import {startWave, setPhase} from '../phases/phases.ts';
import {startSecretPrizes, startVault} from '../phases/prize-rooms.ts';
import {giantsHeal} from '../perks/perk-body.ts';
import {switchRoomPerks} from '../perks/perks.ts';
import {placePlayersAtEntry} from '../players/players.ts';
import {carryVehiclesIn, rollOut} from '../vehicles/vehicles.ts';
import {cardOn} from '../contestant/challenge-cards.ts';
import {healTeam} from '../team/team.ts';
import {endRun} from '../run/run.ts';
import type {Sim} from '../sim-types.ts';
import {emit} from '../world/sim-context.ts';
import {LIMITS} from '../world/limits.ts';
import type {Phase, RoomId, Side} from '../world/world-types.ts';
import {CIRCUIT_TIMES, RETURN_TEXT} from './circuit.data.ts';
import {stepDoors} from './doors.ts';
import {stepExitReminder} from './exit-reminder.ts';
import {stepFloorHazards} from './floor-hazards.ts';
import {circuitNext, roomEntry, roomTier, showLevel} from './room-lookup.ts';
import {roomRecord} from './room-records.ts';
import {checkSecret} from './secrets.ts';

export {circuitMain, circuitNext, roomEntry, testRoomOf} from './room-lookup.ts';
export {peekRecord, roomRecord} from './room-records.ts';
export {secretStatus, secretProgress} from './secrets.ts';
export {offerThemedRoute} from './themed-route.ts';
export {portalList} from './doors.ts';

// Travel ends here: enter a room (or cash out), then start it.
export function enterRoom(s: Sim, id: RoomId, entry: Side): void {
  if (id === 'finish') { endRun(s, true); return; }
  arriveInRoom(s, id, entry, false);
  startRoom(s);
}

// Everything that happens on arrival, before the room starts: the room becomes current, the arena empties, the
// room's own state is created and the team stands at the entry door.
export function arriveInRoom(s: Sim, id: RoomId, entry: Side, first: boolean): void {
  const w = s.w, c = w.circuit, from = first ? null : c.current;
  clearHolds(s);
  if (!first) s.room?.leave?.(s);
  c.current = id; c.entry = entry; c.hazardT = CIRCUIT_TIMES.firstAttack; c.travel = null; c.started = false;
  s.room = s.rooms.get(id) ?? null;
  switchRoomPerks(s, from);
  if (!first) pushCapped(c.path, id, LIMITS.path);
  const e = roomEntry(s, id), rec = roomRecord(s, id);
  if (e.parent) roomRecord(s, e.parent).secretVisited = true;
  rec.visited = true;
  w.phaseT = 0; w.encounter = null; w.boss = null;
  w.team.round = roomTier(s, id) - 1;
  w.enemies.length = 0; w.bullets.length = 0; w.shots.length = 0; w.pickups.length = 0; w.hazards.length = 0;
  w.blasts.length = 0; w.team.gifts.length = 0;
  s.cache.grid = null;
  w.room = s.room ? s.room.initRoom(s, rec.cleared) : null;
  for (const p of w.players) p.room = s.room?.initPlayer?.(s, p) ?? null;
  placePlayersAtEntry(s, entry);
  if (!first) carryVehiclesIn(s);
  for (const d of w.doors) { d.open = 0; d.timer = 0; d.warn = 0; }
  c.portals.length = 0;
  emit(s, {k: 'run', what: 'roomEntered', room: id});
}

// Start the current room: a cleared room reopens its exits; a first visit starts by kind (or the room's own hook).
// On a return the room's hook runs first (it restores its floor), then the shared reopening sets the exit phase, so
// the doors are always open whatever phase the hook chose.
export function startRoom(s: Sim): void {
  const w = s.w, id = w.circuit.current, e = roomEntry(s, id), returning = roomRecord(s, id).cleared;
  w.circuit.started = true;
  if (returning) {
    s.room?.enter?.(s, w.circuit.entry, true);
    reopenRoom(s);
    return;
  }
  if (s.room?.enter) s.room.enter(s, w.circuit.entry, false);
  else if (e.kind === 'bonus') startVault(s);
  else if (e.kind === 'secretBonus' || e.kind === 'lounge') startSecretPrizes(s);
  else startWave(s, w.team.round);
  rollOut(s);
  // Rule cards belong to the themed rooms and their secret rooms, on either route; the show's levels and secrets (the
  // Winner's Lounge included) start without one.
  if (!showLevel(s, id)) showRuleCard(s, id);
}

const RETURN_PHASE: Readonly<Record<string, Phase>> = {boss: 'victoryExit', bonus: 'bonusEnd'};

// Coming back to a cleared room: its exits open at once, and the banner says what the north door does (continue,
// cash out, or end a themed room's test, whose north door leads off the route; Dev Mode's tour only goes north).
function reopenRoom(s: Sim): void {
  const w = s.w, id = w.circuit.current, e = roomEntry(s, id), next = circuitNext(s, id);
  w.team.giftChosen = roomRecord(s, id).gift;
  setPhase(s, RETURN_PHASE[e.kind] ?? (e.parent ? 'secretExit' : 'exit'));
  const [text, sub] = w.config.tour ? [RETURN_TEXT.north, RETURN_TEXT.sub] :
    e.parent ? [RETURN_TEXT.south, RETURN_TEXT.southSub] :
      next === 'finish' ? [RETURN_TEXT.cashOut, RETURN_TEXT.cashOutSub] :
        next === null ? [RETURN_TEXT.endTest, RETURN_TEXT.endTestSub] : [RETURN_TEXT.north, RETURN_TEXT.sub];
  announce(s, RETURN_TEXT.title + e.short, text, '', 2, sub);
}

// A room is finished once: cleared, counted, and its secret judged. Healing Factor heals the team 1 HP, Gigantaur
// its wearer 3.
export function finishRoom(s: Sim): void {
  const rec = roomRecord(s);
  if (rec.cleared) return;
  rec.cleared = true;
  s.w.circuit.roomsCleared++;
  if (cardOn(s, 'healingFactor')) healTeam(s, 1);
  giantsHeal(s);
  emit(s, {k: 'run', what: 'roomCleared', room: s.w.circuit.current});
  checkSecret(s);
}

// The circuit's part of each step.
export function stepCircuit(s: Sim): void {
  const w = s.w, rec = roomRecord(s);
  if (!rec.cleared && (w.phase === 'combat' || w.phase === 'boss') && (s.room?.clockRunning?.(s) ?? true)) {
    rec.time += s.dt;
  }
  stepFloorHazards(s);
  s.room?.step?.(s);
  checkSecret(s);
  stepDoors(s);
  stepExitReminder(s);
}
