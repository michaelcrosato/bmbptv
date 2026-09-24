// The cloak rule, shared by the simulation (targeting, Marines) and the view (drawing). Types only: safe for both.
import type {Enemy, World} from '../../../sim/sim-api.ts';
import type {RingFoe, RingRoom} from '../ringfall-state.ts';

// Active camouflage (legacy hIsCloaked): Stalkers, and the Zealot from phase 2, fade out between radar sweeps
// unless revealed by a hit, an attack, a dodge or a throw. Capturing COMMS unmasks Stalkers (not the Zealot) and
// widens the sweep. With the radar off, only reveals show them.
export function ringCloaked(w: World, e: Enemy): boolean {
  const r = w.room as RingRoom | null, f = e.room as RingFoe | null;
  if (!r || !f || f.reveal > 0 || f.action === 'dash') return false;
  if (e.type !== 'rfStalker' && !(e.type === 'rfZealot' && f.phase >= 2)) return false;
  const comms = r.relays.some(x => x.id === 'comms' && x.captured);
  if (comms && e.type !== 'rfZealot') return false;
  return !r.radar || r.time % 2.8 > (comms ? 0.9 : 0.45);
}
