// The room's phase machine: the countdown, combat pacing and clearing, travel between rooms, prize-room timers and
// the exits. Boss rooms own their phases through the room's phaseStep hook.
// OWNER: wave-1 agent "circuit-run". The bodies below are the walking skeleton.
import {announce} from '../broadcast/broadcast.ts';
import {finishRoom, roomEntry} from '../circuit/circuit.ts';
import {startEncounter, stepEncounter} from '../encounter/encounter.ts';
import {hostileCount} from '../enemies/enemies.ts';
import {sound} from '../world/fx.ts';
import type {Sim} from '../world/sim-context.ts';
import type {Phase} from '../world/world-types.ts';

export function setPhase(s: Sim, phase: Phase): void { s.w.phase = phase; s.w.phaseT = 0; }

export function startWave(s: Sim, n: number): void {
  const entry = roomEntry(s, s.w.circuit.current);
  setPhase(s, 'combat');
  s.w.team.round = n;
  s.w.team.chain = 0; s.w.team.chainT = 0; s.w.team.mult = 1;
  startEncounter(s);
  announce(s, entry.name, entry.challenge, 'wave', 3);
  sound(s, 'go');
}

export function clearWave(s: Sim): void {
  setPhase(s, 'intermission');
  s.w.shots.length = 0; s.w.bullets.length = 0; s.w.hazards.length = 0;
  finishRoom(s);
  announce(s, 'ROOM CLEAR', 'Choose one floating gift. Then leave through an open door.');
  sound(s, 'clear');
}

export function stepPhase(s: Sim): void {
  if (s.room?.phaseStep?.(s)) return;
  const w = s.w;
  if (w.phase === 'intro' && w.phaseT >= 3.2) startWave(s, 0);
  else if (w.phase === 'combat' && !s.room?.flags.ownsCombat) {
    stepEncounter(s);
    if (w.encounter?.closed && hostileCount(s) === 0) clearWave(s);
  }
}
