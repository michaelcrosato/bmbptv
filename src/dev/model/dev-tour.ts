// The map tour as Dev Mode shows and drives it: progress text for the bar and diagnostics, and when to move on (a few
// seconds after a room is done and its exits open, unless something holds the show).
import type {RoomRegistry, World} from '../../sim/sim-api.ts';
import {TOOL_TEXT} from '../dev-text.data.ts';
import {devRoomOptions, devTourList} from './dev-options.ts';

const EXIT_PHASES: readonly string[] = ['exit', 'bonusEnd', 'secretExit', 'victoryExit'];

export interface TourView { text: string; finishNext: boolean }

// "Map 3 / 31 · MOTOR POOL · next in 1.4 s · Next: SPARE PARTS", or '' outside a tour.
export function tourView(w: World | null, rooms: RoomRegistry, delay: number): TourView {
  if (!w?.config.tour) return {text: '', finishNext: false};
  const list = devTourList(rooms), names = devRoomOptions(rooms), here = w.circuit.current;
  const i = list.indexOf(here), next = list[i + 1];
  const name = (id: string) => (names[id] ?? id).replace(TOOL_TEXT.secret, '');
  const wait = EXIT_PHASES.includes(w.phase) ? Math.max(0, delay - w.phaseT) : -1;
  if (w.team.ended) return {text: `Tour finished · ${name(here)}`, finishNext: false};
  const text = `Map ${i + 1} / ${list.length} · ${name(here)}` + (wait >= 0 ? ` · next in ${wait.toFixed(1)} s` : '') +
    ` · ${next ? TOOL_TEXT.next + name(next) : TOOL_TEXT.finishNext}`;
  return {text, finishNext: !next};
}

// Whether the tour should move on now: the room is done, its exits have been open for the delay, the contestant is
// up, and no rule card or walk-on holds the show.
export function tourDue(w: World, delay: number): boolean {
  const p = w.players[0];
  if (!w.config.tour || w.team.ended || !EXIT_PHASES.includes(w.phase) || !p || p.lives <= 0 || p.deadT > 0) {
    return false;
  }
  return !w.broadcast.briefing && !w.broadcast.entrance && w.phaseT >= delay;
}
