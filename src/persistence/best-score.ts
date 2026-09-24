// The device's best route score (the title screen's "Best"). Practice, Dev Mode and editor tests never set it.
import type {SaveKey} from './persistence-types.ts';

// A saved best score: finite, then floored, never negative (the legacy `best` rule), capped like records.
export function savedBest(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(9e12, Math.floor(v))) : 0;
}

export const bestScoreKey: SaveKey<number> = {
  name: 'bmbp2-best', version: 1, maxBytes: 200, defaults: () => 0,
  read: raw => (typeof raw === 'number' && Number.isFinite(raw) ? savedBest(raw) : undefined),
};
