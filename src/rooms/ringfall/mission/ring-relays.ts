// The three relays (legacy 6136-6146) and the extraction pad. A relay fills while a player stands in it and no
// enemy is near (progress never drains); each capture pays $2,000, restores shields, adds grenades, grants its
// perk and calls a dropship. The pad fills while a player holds it; enemies on the pad pause it (new, tunable).
import {dist} from '../../../core/core-api.ts';
import {addScore, announce, livingPlayers, tune, type Sim} from '../../../sim/sim-api.ts';
import {RING_PAD, RING_RELAYS} from '../ringfall.data.ts';
import {ringRoom, type RingRelay, type RingSquad} from '../ringfall-state.ts';
import {RING_TUNE} from '../ringfall-tuning.ts';
import {ringBurst, ringPulse} from '../field/ring-fx.ts';
import {ringPlayerOf} from '../armory/ring-armor.ts';
import {ringRefillGun} from '../armory/ring-guns.ts';
import {ringDrop} from '../squads/ring-spawn.ts';

export function ringStepRelays(s: Sim): void {
  const r = ringRoom(s), living = livingPlayers(s);
  for (const relay of r.relays) {
    if (relay.captured) continue;
    const reach = tune(s, RING_TUNE.contestRadius);
    relay.contested = s.w.enemies.some(e => !e.dead && e.spawn <= 0 && dist(e, relay) < reach);
    const holder = living.find(q => dist(q, relay) < tune(s, RING_TUNE.captureRadius));
    if (!holder || relay.contested) continue;
    relay.progress = Math.min(1, relay.progress + s.dt / tune(s, RING_TUNE.captureSeconds));
    if (relay.progress >= 1) ringCapture(s, relay, holder.pid);
  }
}

export function ringCapture(s: Sim, relay: RingRelay, pid: number): void {
  const r = ringRoom(s), row = RING_RELAYS.find(x => x.id === relay.id);
  relay.captured = true; relay.progress = 1;
  r.stats.relays++;
  addScore(s, 2000, pid);
  ringPulse(s, relay.x, relay.y, '#c0f5a7', 100, 0.6);
  ringBurst(s, relay.x, relay.y, '#c0f5a7', 1.5);
  for (const q of livingPlayers(s)) {
    const rp = ringPlayerOf(s, q);
    rp.shield = tune(s, RING_TUNE.shield);
    rp.grenades = [Math.min(4, rp.grenades[0] + 1), Math.min(4, rp.grenades[1] + 1)];
    if (relay.id === 'armory') for (const gun of rp.guns) ringRefillGun(s, q, gun);
  }
  if (relay.id === 'armory') for (const k of r.racks) k.locked = false;
  if (!row) return;
  announce(s, row.title, `${row.name} relay online.`, '', 2.2, row.sub);
  ringDrop(s, relay.x, 125, row.drop as RingSquad);
}

// Shield relay perk: +12 HP/s within 65 of it while not recently hit.
export function ringStepHealing(s: Sim): void {
  const field = ringRoom(s).relays.find(x => x.id === 'shield' && x.captured);
  if (!field) return;
  for (const q of livingPlayers(s)) {
    const rp = ringPlayerOf(s, q);
    if (dist(q, field) < 65 && rp.hitT <= 0) rp.hp = Math.min(tune(s, RING_TUNE.health), rp.hp + 12 * s.dt);
  }
}

// Returns true when the hold is complete.
export function ringStepPad(s: Sim): boolean {
  const r = ringRoom(s), rad = tune(s, RING_TUNE.evacRadius);
  const held = livingPlayers(s).some(q => dist(q, RING_PAD) < rad);
  r.contested = tune(s, RING_TUNE.evacContest) && s.w.enemies.some(e => !e.dead && e.spawn <= 0 &&
    dist(e, RING_PAD) < rad + e.r);
  if (held && !r.contested) r.extraction += s.dt;
  return r.extraction >= tune(s, RING_TUNE.evacSeconds);
}
