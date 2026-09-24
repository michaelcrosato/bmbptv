// TILT's Dev Mode test actions. The tilt-* ids are the room's own (legacy data-action names); finishRoom,
// endArrivals, clearEnemies and phase replace the shared actions of the same id in this room.
import {keepWhere} from '../../core/core-api.ts';
import {rebuildGrid, type Player, type RoomDevAction, type Sim} from '../../sim/sim-api.ts';
import {TILT_DEV_LABELS} from './tilt.data.ts';
import {jumpToPhase} from './table/tilt-engine-boss.ts';
import {finish, magnet, multiball, overheat, serve, skipToEngine} from './table/tilt-table.ts';
import {liveEngine, TILT_ENGINE, tiltOf, type TiltState} from './tilt-state.ts';

type DevId = keyof typeof TILT_DEV_LABELS;
function devAction(id: DevId, run: (s: Sim, t: TiltState, p: Player, arg: string) => void): RoomDevAction {
  return {id, label: TILT_DEV_LABELS[id], run: (s, arg = '') => {
    const t = tiltOf(s), p = s.w.players[0];
    if (t && p) run(s, t, p, arg);
  }};
}

export const TILT_DEV_ACTIONS: readonly RoomDevAction[] = [
  devAction('tilt-ball', (s, t, p) => serve(s, t, p.x, p.y - 30, p.aim, p.pid)),
  devAction('tilt-magnet', (s, _t, p) => magnet(s, p)),
  devAction('tilt-banks', (s, t) => {
    // Also ends the assaults, so multiball really starts (legacy reported success and did nothing).
    Object.assign(t.assault, {done: true, left: 0});
    for (const e of s.w.enemies) if (e.type !== TILT_ENGINE) e.dead = true;
    t.targets.fill(true); t.banks.fill(true);
    multiball(s, t);
  }),
  devAction('tilt-boss', (s, t) => skipToEngine(s, t)),
  devAction('tilt-cool', (_s, t) => { t.heat = 0; t.lockT = 0; }),
  devAction('tilt-tilt', (s, t) => overheat(s, t)),
  devAction('tilt-clearBalls', (_s, t) => { t.balls.length = 0; t.serveT = 0.5; }),
  devAction('finishRoom', (s, t) => finish(s, t)),
  devAction('endArrivals', (_s, t) => { t.spawnStopped = true; }),
  devAction('clearEnemies', s => { keepWhere(s.w.enemies, e => e.type === TILT_ENGINE && !e.dead); rebuildGrid(s); }),
  devAction('phase', (s, _t, _p, arg) => {
    const core = liveEngine(s);
    if (core) jumpToPhase(s, core, arg === '3' ? 3 : 2);
  }),
];
