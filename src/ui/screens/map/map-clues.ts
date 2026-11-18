// The circuit map's words, worked out from the room records: each level's status, its secret's label, the line
// under the map, and where each level sits on the board. Pure (records are only read), so it is unit tested. The
// secret status line itself comes from the simulation (secretStatus).
import {CIRCUIT_ROUTE} from '../../../content/content-api.ts';
import {t, upper} from '../../../lang/lang-api.ts';
import type {RoomRecord} from '../../../sim/sim-api.ts';

export const ROUTE: readonly string[] = CIRCUIT_ROUTE;

export function secretLabel(r: RoomRecord | undefined, clue: string): string {
  if (r?.secretVisited) return upper(t('map.secret.visited'));
  if (r?.secretUnlocked) return upper(t('map.secret.open'));
  return upper(t(clue === t('circuit.secret.missed') ? 'map.secret.missed' : 'map.secret.locked'));
}

// A route level's status on the map.
export function levelStatus(index: number, r: RoomRecord | undefined, here: boolean, inSecret: boolean): string {
  if (here) return upper(t(inSecret ? 'map.status.inside_secret' : 'map.status.here'));
  if (r?.cleared) return upper(t('map.status.cleared'));
  if (r?.visited) return upper(t('map.status.visited'));
  return upper(t('map.status.level', {level: index + 1}));
}

// The line under the map.
export function trailLine(records: Readonly<Record<string, RoomRecord>> | null, current: string | null,
  secrets: readonly (string | null)[]): string {
  if (!records || !current) return upper(t('map.trail.start'));
  const cleared = ROUTE.filter(id => records[id]?.cleared).length;
  const visited = secrets.filter(id => id && records[id]?.visited).length;
  const level = Math.max(1, ROUTE.indexOf(current) + 1);
  return upper(t('map.trail.secrets', {trail: t('map.trail.level', {level, cleared}), count: visited}));
}

// Where a level sits on the serpentine board (cols 3 or 2), in board units (cell wide, 96 tall).
export function boardSpot(i: number, cols: number): {x: number; y: number; w: number; h: number} {
  const cell = cols === 2 ? 180 : 220, row = Math.floor(i / cols);
  const col = row % 2 ? cols - 1 - (i % cols) : i % cols;
  return {x: cell * (col + 0.5), y: 40 + row * 96, w: cell * cols, h: Math.ceil(9 / cols) * 96 - 16};
}
