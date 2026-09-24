// A run from start to finish: creating the World for a run config, the first step (the show opens with the
// contestants' walk-on; practice, Dev Mode and editor tests go straight into their room), ending the run, continues,
// and the title-screen demo.
import {dist2, keepWhere, type Vec} from '../../core/core-api.ts';
import {announce, endShowVoice, showCaption, startEntrance, stopVoice} from '../broadcast/broadcast.ts';
import {arriveInRoom, offerThemedRoute, startRoom} from '../circuit/circuit.ts';
import {roomEntry, testRoomOf} from '../circuit/room-lookup.ts';
import {roomRecord} from '../circuit/room-records.ts';
import {setPhase} from '../phases/phases.ts';
import type {Sim} from '../sim-types.ts';
import {continueTeam} from '../team/team.ts';
import {emit} from '../world/sim-context.ts';
import {createWorld} from '../world/world-new.ts';
import type {RoomId, World} from '../world/world-types.ts';
import {beginDemo} from './demo.ts';
import type {RunConfig} from './run-config.ts';
import {CONTINUE_CLEAR_RADIUS, RUN_TEXT} from './run.data.ts';

export {demoInput} from './demo.ts';

export function newRunWorld(config: RunConfig, seed: number): World { return createWorld(config, seed); }

// The first step of a run.
export function beginRun(s: Sim): void {
  const w = s.w, cfg = w.config;
  if (cfg.kind === 'demo') { beginDemo(s); return; }
  const test = testRoomOf(s);
  const start = test?.entry.id ?? cfg.startRoom, side = test?.side ?? cfg.entry;
  w.circuit.path.length = 0;
  w.circuit.path.push(start);
  if (cfg.kind === 'route') {
    offerThemedRoute(s);
    arriveInRoom(s, start, side, true);
    setPhase(s, 'intro');
    startEntrance(s, stageName(roomEntry(s, start).name));
    return;
  }
  prepareTestStart(s, start);
  arriveInRoom(s, start, side, true);
  startRoom(s);
  if (cfg.skipIntro) skipIntroductions(s);
}

// "THE MONEY PIT" -> "the Money Pit", for the stage caption ("...through the right door to the Money Pit.").
function stageName(name: string): string {
  return name.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/^The /, 'the ');
}

// A test that starts in a secret room: its parent counts as cleared, with its gift taken and its secret door open.
function prepareTestStart(s: Sim, id: RoomId): void {
  const parent = roomEntry(s, id).parent;
  if (!parent) return;
  const r = roomRecord(s, parent);
  r.cleared = true; r.gift = true; r.secretUnlocked = true;
}

// Dev Mode's "skip introductions" (at the start and on every room a test enters): no banner, and a prize room's timer
// starts at once. The banner's event goes too, or the screen would still show the room's title for its full time.
export function skipIntroductions(s: Sim): void {
  const w = s.w;
  w.broadcast.banner = null;
  for (let i = s.events.length - 1; i >= 0; i--) if (s.events[i]?.k === 'banner') s.events.splice(i, 1);
  if (w.phase === 'bonus' || w.phase === 'secretBonus') w.phaseT = 2;
}

// The show ends: cashing out wins; a team with no lives left loses (a continue may bring it back).
export function endRun(s: Sim, won: boolean): void {
  const t = s.w.team;
  if (t.ended) return;
  t.ended = true;
  t.win = won;
  t.deathWait = 0;
  endShowVoice(s, won);
  const text = won ? (s.w.config.kind === 'route' ? RUN_TEXT.won : RUN_TEXT.testDone) :
    t.continues > 0 ? RUN_TEXT.lost : RUN_TEXT.out;
  showCaption(s, text, 999);
  emit(s, {k: 'run', what: 'ended', won});
}

// A free credit after a loss: the whole team comes back in this room (full lives, protection, a spread gun) and the
// enemies around them leave. The room, its phase and timers, the boss and the score carry on; this room's secret is
// lost.
export function continueRun(s: Sim): void {
  const w = s.w, t = w.team;
  if (!t.ended || t.win || t.continues <= 0) return;
  stopVoice(s);
  t.continues--;
  t.usedContinues++;
  roomRecord(s).continues++;
  t.ended = false;
  t.deathWait = 0;
  t.freeze = 0;
  const spots = continueTeam(s);
  clearAround(s, spots);
  w.shots.length = 0;
  w.hazards.length = 0;
  announce(s, RUN_TEXT.continueTitle, RUN_TEXT.continueCaption, RUN_TEXT.continueVoice, 2);
  emit(s, {k: 'run', what: 'continued', pid: w.players.find(p => p.connected)?.pid ?? 0});
}

function clearAround(s: Sim, spots: readonly Vec[]): void {
  const r2 = CONTINUE_CLEAR_RADIUS * CONTINUE_CLEAR_RADIUS;
  keepWhere(s.w.enemies, e => !!s.room?.keepOnContinue?.(s, e) || !spots.some(p => dist2(e, p) <= r2));
  s.cache.grid = null;
}
