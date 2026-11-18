// "Use a door" reminders: when the room is clear and the team has stood still (and collected nothing) for 8 seconds,
// the announcer says "Go!" while the caption says what to do; again every 12 seconds while nobody moves. A busy
// announcer is asked again each second, so reminders never pile up.
import {lineRef, type LineRef} from '../../core/core-api.ts';
import {dropCue, remindExit} from '../broadcast/broadcast.ts';
import {hostileCount} from '../enemies/enemies.ts';
import {livingPlayers} from '../players/players.ts';
import type {Sim} from '../sim-types.ts';
import type {Phase} from '../world/world-types.ts';
import {IDLE_REMINDER} from './circuit.data.ts';

const IDLE_PHASES: readonly Phase[] = ['intermission', 'exit', 'secretExit', 'victoryExit', 'bonusEnd'];

export function exitIdleAllowed(s: Sim): boolean {
  return IDLE_PHASES.includes(s.w.phase) && hostileCount(s) === 0 && livingPlayers(s).length > 0;
}

export function exitIdlePrompt(s: Sim): LineRef {
  const t = s.w.team;
  return lineRef(s.w.phase === 'intermission' && !t.giftChosen ? 'circuit.idle.gift' : 'circuit.idle.exit');
}

export function resetIdle(s: Sim): void {
  const c = s.w.circuit;
  c.exitIdle = 0;
  c.idleNext = IDLE_REMINDER.first;
  c.idlePrizes = s.w.team.prizes;
}

export function stepExitReminder(s: Sim): void {
  const c = s.w.circuit;
  if (!exitIdleAllowed(s) || livingPlayers(s).some(p => p.moving) || s.w.team.prizes !== c.idlePrizes) {
    if (c.exitIdle > 0) dropCue(s, 'idleGo');
    resetIdle(s);
    return;
  }
  c.exitIdle += s.dt;
  if (c.exitIdle < c.idleNext) return;
  c.idleNext = c.exitIdle + (remindExit(s, exitIdlePrompt(s)) ? IDLE_REMINDER.repeat : IDLE_REMINDER.retry);
}
