// Robotron's RoomView: the black arena with its red frame and chase lights, humans and capture links, the robots and
// the room's contestant, enemy shots and pulse bolts, pixel bursts and rings, and on screen the notice strip and the
// rescue-window panel. Enemies and players arrive in an upright frame the renderer has already set.
import type {RoomView} from '../../../render/render-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {drawRobHuman, drawRobPlayer, drawRobRobot} from './robotron-actors-view.ts';
import {
  drawRobArena, drawRobLinks, drawRobNotice, drawRobRescuePanel, drawRobSurround,
} from './robotron-arena-view.ts';
import {
  robBurstFx, robDrawBolts, robDrawFx, robDrawShots, robFxFrame, robFxSettings, robRingFx,
} from './robotron-fx-view.ts';
import {ROB_SHOTS, ROB_SPECS} from '../robotron.data.ts';
import type {RobotronState} from '../play/robotron-state.ts';

function roomOf(w: World): RobotronState | null {
  return w.circuit.current === 'robotron' && w.room ? w.room as RobotronState : null;
}

export const ROBOTRON_VIEW: RoomView = {
  id: 'robotron',
  rail: {fill: '#000208', line: '#ff524c', gridAlpha: 0, cell: 40},
  unmarked: ['rHulk', 'rElectrode'],
  surround(g, w, d) { return roomOf(w) ? drawRobSurround(g, d) : false; },
  floor(g, w, d) {
    const r = roomOf(w);
    if (!r) return false;
    robFxFrame(w, d.dt);
    robFxSettings(r);
    drawRobArena(g, r, d);
    return true;
  },
  below(g, w, d) {
    const r = roomOf(w);
    if (!r) return;
    drawRobLinks(g, w, r);
    for (const h of r.humans) if (h.status === 'alive') d.upright(g, h.x, h.y, () => drawRobHuman(g, h));
  },
  enemy(g, e, w, d) {
    const r = roomOf(w);
    if (!r || !Object.hasOwn(ROB_SPECS, e.type)) return false;
    drawRobRobot(g, e, r, d);
    return true;
  },
  player(g, p, w, d) {
    if (!roomOf(w) || p.vehicle) return false;
    drawRobPlayer(g, p, d);
    return true;
  },
  // The room's own shots in its look; everything else (supply guns, foreign shots) in the shared look.
  shots(g, w, d) {
    const r = roomOf(w);
    if (!r) return false;
    d.kit.shots(g, {...w, bullets: w.bullets.filter(b => b.type !== 'pulse'),
      shots: w.shots.filter(s => !Object.hasOwn(ROB_SHOTS, s.type))});
    robDrawBolts(g, w, r.overdrive > 0);
    robDrawShots(g, w, r.time);
    return true;
  },
  above(g, w) { if (roomOf(w)) robDrawFx(g); },
  overlay(g, w, d) {
    const r = roomOf(w);
    if (!r) return;
    if (r.stage === 'rescue') drawRobRescuePanel(g, r, d);
    if (r.noticeT > 0 && r.notice) drawRobNotice(g, r, d);
  },
  fx(e, d) {
    if (e.name === 'burst') robBurstFx(e.x, e.y, e.color, e.a, e.b, e.seed, d.effects);
    else if (e.name === 'ring') robRingFx(e.x, e.y, e.color, e.a, e.b);
  },
};
