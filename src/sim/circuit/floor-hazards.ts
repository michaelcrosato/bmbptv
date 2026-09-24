// Floor attacks during combat: furnace blasts on the three grates (the row alternates every 5 s of room time) and
// air-strike marks near the living players. Each mark warns, then strikes once (sim/combat resolves the strike).
import {HAZARD_INTERVALS} from '../../content/content-api.ts';
import {clamp} from '../../core/core-api.ts';
import {addHazard} from '../combat/hazards.ts';
import {SPAWN_TUNING} from '../encounter/encounter-tuning.ts';
import {spawnPlanFor} from '../encounter/plan-builder.ts';
import {livingPlayers} from '../players/players.ts';
import type {Sim} from '../sim-types.ts';
import {sound} from '../world/fx.ts';
import {randInt, randRange, tune} from '../world/sim-context.ts';
import {FLOOR_ATTACKS} from './circuit.data.ts';
import {roomEntry} from './room-lookup.ts';
import {peekRecord} from './room-records.ts';
import {roomTune} from './room-tuning.ts';

export function stepFloorHazards(s: Sim): void {
  const w = s.w, c = w.circuit, id = c.current, hazard = roomEntry(s, id).hazard;
  if (w.phase !== 'combat' || !hazard || !tune(s, SPAWN_TUNING.keys.hazards)) return;
  c.hazardT -= s.dt;
  if (c.hazardT > 0) return;
  if (hazard === 'heat') heatMarks(s); else airMarks(s);
  sound(s, 'warning');
  const own = spawnPlanFor(s, id).hazardInterval || (HAZARD_INTERVALS[hazard] ?? 6.8);
  c.hazardT = roomTune(s, id, 'hazard', own);
}

function mark(s: Sim, type: string, x: number, y: number, r: number): void {
  addHazard(s, {x, y, r, fuse: FLOOR_ATTACKS.fuse, type, damage: FLOOR_ATTACKS.damage, source: 'room'});
}

function heatMarks(s: Sim): void {
  const heat = FLOOR_ATTACKS.heat, time = peekRecord(s.w).time;
  const y = heat.rows[Math.floor(time / heat.rowSeconds) % 2] ?? heat.rows[0];
  for (const x of heat.xs) mark(s, 'heat', x, y, heat.r);
}

// Each mark lands near a living player (or where a fallen one will get up), taking turns so everyone has to move.
function airMarks(s: Sim): void {
  const air = FLOOR_ATTACKS.air, up = livingPlayers(s);
  const living = up.length ? up : s.w.players.filter(p => p.connected && p.lives > 0);
  if (!living.length) return;
  const first = randInt(s, 'floor-attacks', 0, living.length - 1);
  for (let i = 0; i < air.count; i++) {
    const p = living[(first + i) % living.length];
    if (!p) continue;
    const x = clamp(p.x + randRange(s, 'floor-attacks', -air.dx, air.dx), air.minX, air.maxX);
    const y = clamp(p.y + randRange(s, 'floor-attacks', -air.dy, air.dy), air.minY, air.maxY);
    mark(s, 'mark', x, y, air.r);
  }
}
