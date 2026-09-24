// Ringfall's RoomView: the space backdrop, the platform floor and its fixtures, the props under the actors, the
// Spartan and every enemy (in screen-upright frames), the room's shots, then grenades, Phantoms, bursts and the
// motion tracker over the actors. Ringfall uses the shared rail, doors, exits, pickups and gifts.
import {THEMED_RAILS, type RoomView} from '../../../render/render-api.ts';
import type {World} from '../../../sim/sim-api.ts';
import {RING_SPECS} from '../ringfall.data.ts';
import type {RingRoom} from '../ringfall-state.ts';
import {drawRingFoe, drawRingPlayer} from './ring-actors-view.ts';
import {drawRingFloor, drawRingSurround} from './ring-arena-view.ts';
import {drawRingFx, drawRingShots, ringFxBurst, ringFxPulse, ringFxWatch} from './ring-fx-view.ts';
import {drawRingAbove, drawRingBelow} from './ring-props-view.ts';

function roomOf(w: World): RingRoom | null {
  return w.circuit.current === 'ringfall' && w.room ? w.room as RingRoom : null;
}

export const RINGFALL_VIEW: RoomView = {
  id: 'ringfall',
  rail: THEMED_RAILS.ringfall ?? null,
  surround(g, w, d) { return roomOf(w) ? drawRingSurround(g, d) : false; },
  floor(g, w, d) {
    const r = roomOf(w);
    if (!r) return false;
    ringFxWatch(w);
    drawRingFloor(g, r, d);
    return true;
  },
  below(g, w, d) { const r = roomOf(w); if (r) drawRingBelow(g, w, r, d); },
  enemy(g, e, w, d) {
    if (!roomOf(w) || !Object.hasOwn(RING_SPECS, e.type)) return false;
    drawRingFoe(g, e, w, d);
    return true;
  },
  player(g, p, w, d) {
    if (!roomOf(w) || !p.room || p.vehicle) return false;
    drawRingPlayer(g, p, w, d);
    return true;
  },
  // Ringfall's shots live in its own state; anything the shared game fired is drawn in the shared look.
  shots(g, w, d) {
    const r = roomOf(w);
    if (!r) return false;
    d.kit.shots(g, w);
    drawRingShots(g, r);
    return true;
  },
  above(g, w, d) {
    const r = roomOf(w);
    if (!r) return;
    drawRingAbove(g, r, d);
    drawRingFx(g, w, r, d);
  },
  fx(e, d) {
    if (e.name === 'burst') ringFxBurst(e.x, e.y, e.color, e.a, e.seed, d.effects);
    else if (e.name === 'ring') ringFxPulse(e.x, e.y, e.color, e.a, e.b);
  },
};
