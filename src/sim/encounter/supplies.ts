// Timed weapon supplies in shared-wave rooms: the first 2.5 s after the wave starts, then every 11.5 s (twice as
// often with Toys R Us; none with Harsh Language). The room's own gun already lands beside the team at the start, so
// the first supply is a different gun; later ones are random.
import {roomEntry} from '../circuit/room-lookup.ts';
import {roomTune, tunedOr} from '../circuit/room-tuning.ts';
import {randomGunDrop, supplyDrop} from '../pickups/pickups.ts';
import type {Sim} from '../sim-types.ts';
import {randPick} from '../world/sim-context.ts';
import {spawnFactor} from '../contestant/challenge-cards.ts';
import {GUN_DROPS} from '../weapons/weapons.data.ts';
import {SPAWN_TUNING} from './encounter-tuning.ts';
import {spawnPlanFor} from './plan-builder.ts';

export function stepWaveSupplies(s: Sim): void {
  const w = s.w, t = w.team, id = w.circuit.current, plan = spawnPlanFor(s, id);
  if (!tunedOr(s, SPAWN_TUNING.keys.supplies, plan.supplies)) return;
  t.supplyT -= s.dt;
  if (t.supplyT > 0) return;
  supplyDrop(s, t.waveDrop ? randomGunDrop(s, 'supply') : firstSupply(s, id));
  t.waveDrop = true;
  t.supplyT = roomTune(s, id, 'supply', plan.supplyInterval) / Math.max(1, spawnFactor(s, 'gun'));
}

function firstSupply(s: Sim, id: string): string {
  const own = roomTune(s, id, 'gun', roomEntry(s, id).gun ?? '');
  const others = GUN_DROPS.filter(g => g !== own);
  return others.length ? randPick(s, 'supply', others) : randomGunDrop(s, 'supply');
}
