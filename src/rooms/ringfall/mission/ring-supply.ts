// Supplies: medkits (+40 HP and a grenade of each kind) dropped by the fallen and delivered every 20 s beside a
// random living player (legacy always chose player 1), field weapons that shared weapon pickups turn into here,
// and the timers of racks, corpses and medkits.
import {clamp, dist, keepWhere, lineRef, pushCapped} from '../../../core/core-api.ts';
import {floatText, livingPlayers, nextId, randPick, sound, tune, type Sim} from '../../../sim/sim-api.ts';
import {RING_FLOATS, RING_PICKUP_GUNS} from '../ringfall.data.ts';
import {RING_CAPS, ringRoom, type RingGunId} from '../ringfall-state.ts';
import {RING_SHARED, RING_TUNE} from '../ringfall-tuning.ts';
import {ringBlocked, ringSafe} from '../field/ring-geometry.ts';
import {ringPlayerOf} from '../armory/ring-armor.ts';

export function ringAddMed(s: Sim, x: number, y: number, ttl: number): void {
  const at = ringSafe(clamp(x, 100, 861), clamp(y, 103, 454), 10);
  pushCapped(ringRoom(s).meds, {id: nextId(s), x: at.x, y: at.y, t: ttl}, RING_CAPS.meds);
}

// The spawnPickup hook: a shared weapon pickup becomes a dropped field weapon. True: handled here.
export function ringPickupToRack(s: Sim, type: string, x: number, y: number): boolean {
  const gun = RING_PICKUP_GUNS[type] as RingGunId | undefined, r = ringRoom(s);
  if (!gun) return false;
  if (r.racks.length < RING_CAPS.racks) {
    r.racks.push({id: nextId(s), x: clamp(x, 100, 861), y: clamp(y, 103, 454), gun, ammo: -1, t: 35, cool: 0,
      locked: false, dropped: true});
  }
  return true;
}

// Timers that run whenever the room is up: corpses fade, dropped weapons and medkits expire, racks recharge.
export function ringStepTimers(s: Sim): void {
  const r = ringRoom(s), dt = s.dt;
  for (const c of r.corpses) c.t -= dt;
  keepWhere(r.corpses, c => c.t > 0);
  for (const k of r.racks) { k.cool = Math.max(0, k.cool - dt); if (k.dropped) k.t -= dt; }
  keepWhere(r.racks, k => !k.dropped || k.t > 0);
  for (const m of r.meds) m.t -= dt;
  keepWhere(r.meds, m => m.t > 0);
  keepWhere(r.paths, p => p.until > r.time - 1);
}

// Walking onto a medkit in sight takes it.
export function ringCollectMeds(s: Sim): void {
  const r = ringRoom(s);
  for (const m of r.meds) {
    const q = livingPlayers(s).find(p => dist(p, m) < p.r + 14 && !ringBlocked(p, m));
    if (!q || m.t <= 0) continue;
    const rp = ringPlayerOf(s, q);
    rp.hp = Math.min(tune(s, RING_TUNE.health), rp.hp + 40);
    rp.grenades = [Math.min(4, rp.grenades[0] + 1), Math.min(4, rp.grenades[1] + 1)];
    floatText(s, lineRef('room.ringfall.float.med'), q.x, q.y - 24, RING_FLOATS.med, 1);
    sound(s, 'power', q.pid);
    m.t = 0;
  }
  keepWhere(r.meds, m => m.t > 0);
}

// The supply drop every supplyGap seconds of fighting (the first after 14 s).
export function ringStepSupplies(s: Sim): void {
  const r = ringRoom(s), living = livingPlayers(s);
  if (!tune(s, RING_SHARED.supplies) || !living.length) return;
  r.supplyT -= s.dt;
  if (r.supplyT > 0) return;
  const q = randPick(s, 'ringfall-loot', living);
  ringAddMed(s, q.x + 35, q.y + 20, 30);
  r.supplyT = tune(s, RING_TUNE.supplyGap);
}
