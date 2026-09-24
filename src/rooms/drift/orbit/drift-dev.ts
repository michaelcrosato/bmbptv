// Star Drift's Dev Mode actions: deliver salvage at once, break the Collector's shields, send in a new wreck.
import {bump} from '../../kit/kit-api.ts';
import type {Sim} from '../../../sim/sim-api.ts';
import {DRIFT_LAYOUT} from '../drift.data.ts';
import {addRock, driftState} from './drift-state.ts';

export function deliverSome(s: Sim): void {
  const st = driftState(s);
  if (st && st.stage !== 'clear') bump(st, 'delivered', 4);
}

export function breakShields(s: Sim): void {
  for (const q of driftState(s)?.shields ?? []) q.dead = true;
}

export function sendWreck(s: Sim): void {
  const st = driftState(s), R = DRIFT_LAYOUT.ring;
  if (st) addRock(st, R.x - R.rx, R.y, 40, 0, 2, -1);
}
