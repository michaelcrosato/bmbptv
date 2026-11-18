// The room's phase machine: starting and clearing combat rooms, combat pacing, travel between rooms, prize-room
// timers, the jackpot's hand-off to the fans' gift, and the contestants' entrance hand-off to the first room. Boss
// rooms own their phases through the room's phaseStep hook.
import {clamp, keepWhere, lineRef, type LineRef, type Vec} from '../../core/core-api.ts';
import {announce, giftLine, roomStartVoice} from '../broadcast/broadcast.ts';
import {finishRoom, enterRoom, startRoom} from '../circuit/circuit.ts';
import {CIRCUIT_TIMES} from '../circuit/circuit.data.ts';
import {refreshPortals} from '../circuit/doors.ts';
import {resetIdle} from '../circuit/exit-reminder.ts';
import {roomChallenge, roomClue, roomEntry, roomName, roomSpawn, roomTier} from '../circuit/room-lookup.ts';
import {roomRecord} from '../circuit/room-records.ts';
import {roomTune} from '../circuit/room-tuning.ts';
import {secretDoorLine} from '../circuit/secrets.ts';
import {addScore} from '../combat/combat.ts';
import {startEncounter, stepEncounter} from '../encounter/encounter.ts';
import {arrivalDoors, spawnPlanFor} from '../encounter/plan-builder.ts';
import {stepWaveSupplies} from '../encounter/supplies.ts';
import {hostileCount, spawnEnemy} from '../enemies/enemies.ts';
import {spawnPickup} from '../pickups/pickups.ts';
import {livingPlayers, placePlayersAtEntry} from '../players/players.ts';
import {offerFansGift, offerSponsorGifts} from '../rewards/rewards.ts';
import {REWARD_TUNING} from '../rewards/rewards-tuning.ts';
import type {Sim} from '../sim-types.ts';
import {sound} from '../world/fx.ts';
import {randRange, tune} from '../world/sim-context.ts';
import type {Phase, RoomId} from '../world/world-types.ts';
import {CLEAR_DROPS, DROP_ZONES, JACKPOT_SECONDS, WAVE_TIMES} from './phases.data.ts';
import {stepPrizeTimer} from './prize-rooms.ts';

export function setPhase(s: Sim, phase: Phase): void {
  s.w.phase = phase;
  s.w.phaseT = 0;
  resetIdle(s);
}

// Where drops land: beside the first living player (or the room centre when nobody is up).
export function anchorPlayers(s: Sim): Vec[] {
  const living = livingPlayers(s);
  return living.length ? living : [{x: 480, y: 350}];
}

// A combat room starts: arrivals, the room's gun beside the team, the doors light up.
export function startWave(s: Sim, n: number): void {
  const w = s.w, t = w.team, id = w.circuit.current, e = roomEntry(s, id), plan = spawnPlanFor(s, id);
  t.gifts.length = 0; t.giftChosen = false;
  setPhase(s, 'combat');
  t.round = n;
  startEncounter(s);
  t.supplyT = WAVE_TIMES.firstSupply; t.waveDrop = false; t.lastCount = 4; t.chain = 0; t.chainT = 0; t.mult = 1;
  keepWhere(w.enemies, en => !en.dead && !en.claimable);
  announce(s, roomName(e), roomChallenge(e), roomStartVoice(id), 3, waveSub(s, id));
  dropRoomGun(s, id);
  sound(s, 'go');
  const doors = arrivalDoors(s, id, plan), lit = plan.mode === 'adaptive';
  w.doors.forEach((d, i) => { d.warn = lit && doors.includes(i as 0 | 1 | 2 | 3) ? WAVE_TIMES.doorWarning : 0; });
  placeInitialEnemies(s);
}

// The banner's lower third: a secret room's attackers, or the clue to a room's own secret.
function waveSub(s: Sim, id: RoomId): LineRef | null {
  const e = roomEntry(s, id), spawn = roomSpawn(e), clue = e.secret ? roomClue(e) : null;
  if (e.parent) return spawn && lineRef('wave.sub.secret', {spawn});
  return clue && lineRef('wave.sub.clue', {clue});
}

// The room's weapon (Dev Mode can change it), dropped beside the team; '' for none.
export function roomGun(s: Sim, id: RoomId): string {
  return roomTune(s, id, 'gun', roomEntry(s, id).gun ?? '');
}

function dropRoomGun(s: Sim, id: RoomId): void {
  const gun = roomGun(s, id), z = DROP_ZONES.gun, p = anchorPlayers(s)[0];
  if (!gun || !p) return;
  spawnPickup(s, gun, clamp(p.x + z.dx, z.minX, z.maxX), clamp(p.y + z.dy, z.minY, z.maxY), WAVE_TIMES.gunTtl);
}

// Enemies placed in the room editor appear at once, in place.
function placeInitialEnemies(s: Sim): void {
  const enc = s.w.encounter;
  if (!enc) return;
  for (const placed of spawnPlanFor(s, enc.room).initialEnemies) {
    spawnEnemy(s, placed.type, 0, {x: placed.x, y: placed.y, facing: placed.facing});
    enc.spawned++;
    enc.initialCount++;
  }
}

// Every enemy is down: bonus by tier, the room is finished, prizes drop and the sponsors offer gifts.
export function clearWave(s: Sim): void {
  const w = s.w;
  if (roomRecord(s).cleared) return;
  setPhase(s, 'intermission');
  w.shots.length = 0; w.bullets.length = 0; w.hazards.length = 0;
  const bonus = roomTier(s, w.circuit.current) * tune(s, REWARD_TUNING.keys.clearBonus);
  addScore(s, bonus, -1);
  finishRoom(s);
  w.team.giftChosen = false;
  announce(s, lineRef('wave.clear.title', {bonus: Math.floor(bonus)}), lineRef('wave.clear.caption'), '', 3,
    secretDoorLine(s) ?? lineRef('wave.clear.sub'));
  giftLine(s);
  sound(s, 'clear');
  dropClearPrizes(s);
  offerSponsorGifts(s);
}

// The clear prizes scatter around the living players, taking turns.
function dropClearPrizes(s: Sim): void {
  const z = DROP_ZONES.clear, around = anchorPlayers(s);
  CLEAR_DROPS.forEach((type, i) => {
    const p = around[i % around.length] as Vec;
    const x = clamp(p.x + randRange(s, 'clear-drops', -z.dx, z.dx), z.minX, z.maxX);
    const y = clamp(p.y + randRange(s, 'clear-drops', -z.dy, z.dy), z.minY, z.maxY);
    spawnPickup(s, type, x, y, WAVE_TIMES.dropTtl);
  });
}

export function stepPhase(s: Sim): void {
  if (!s.room?.phaseStep?.(s)) runPhase(s);
  refreshPortals(s);
}

function runPhase(s: Sim): void {
  const w = s.w;
  switch (w.phase) {
    case 'intro':
      if (!w.broadcast.entrance && !w.circuit.started) { placePlayersAtEntry(s, w.circuit.entry); startRoom(s); }
      return;
    case 'combat': stepCombat(s); return;
    case 'transition': stepTravel(s); return;
    case 'bonus': case 'secretBonus': stepPrizeTimer(s); return;
    case 'jackpot': if (w.phaseT > JACKPOT_SECONDS) offerFansGift(s); return;
    default: return;
  }
}

function stepCombat(s: Sim): void {
  if (s.room?.flags.ownsCombat) return;
  stepEncounter(s);
  stepWaveSupplies(s);
  const w = s.w;
  if (w.encounter?.closed && hostileCount(s) === 0 && w.players.some(p => p.connected && p.hp > 0)) clearWave(s);
}

function stepTravel(s: Sim): void {
  const w = s.w, travel = w.circuit.travel;
  if (!travel || w.phaseT <= CIRCUIT_TIMES.travel) return;
  w.circuit.travel = null;
  enterRoom(s, travel.to, travel.entry);
}
