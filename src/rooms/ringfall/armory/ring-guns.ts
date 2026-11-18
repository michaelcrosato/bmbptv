// The ten guns' numbers and bookkeeping: tuned values, magazines (grown by the Gun Time gift), fire intervals
// (quickened by the Fire Rate gift), new guns, reloads and the HUD's status word. Every function takes its player.
import {lineRef, type LineRef} from '../../../core/core-api.ts';
import {bonusFactor, bonusValue, sound, tune, type Player, type Sim} from '../../../sim/sim-api.ts';
import {RING_GUNS} from '../ringfall.data.ts';
import {ringActiveGun, type RingGun, type RingGunId, type RingPlayer} from '../ringfall-state.ts';
import {RING_GUN_KEYS, RING_SHARED, RING_TUNE, type RingGunField} from '../ringfall-tuning.ts';

export const RING_GUN_IDS = Object.keys(RING_GUNS) as readonly RingGunId[];

export function ringIsGun(id: string): id is RingGunId { return Object.hasOwn(RING_GUNS, id); }
export function ringGunValue(s: Sim, id: RingGunId, field: RingGunField): number {
  return tune(s, RING_GUN_KEYS[id][field]);
}
// The Gun Time gift (weapon seconds) grows magazines, as it lengthens special weapons elsewhere (7 s base).
export function ringMagazine(s: Sim, p: Player, id: RingGunId): number {
  return Math.max(1, Math.round(ringGunValue(s, id, 'mag') * (1 + bonusValue(s, p, 'ammo') / 7)));
}
export function ringInterval(s: Sim, p: Player, seconds: number): number {
  return seconds / bonusFactor(s, p, 'rate') / Math.max(0.05, tune(s, RING_SHARED.fireRate));
}
export function ringDamageScale(s: Sim, p: Player): number {
  return bonusFactor(s, p, 'damage') * tune(s, RING_SHARED.damage);
}
export function ringInfinite(s: Sim): boolean { return tune(s, RING_SHARED.infiniteAmmo); }

// A gun with a full magazine, or with `ammo` rounds (a field weapon someone left behind).
export function ringNewGun(s: Sim, p: Player, id: RingGunId, ammo = -1): RingGun {
  return {id, fireT: 0, ammo: ammo < 0 ? ringMagazine(s, p, id) : ammo, reload: 0, reloadMax: 0, heat: 0, lock: 0,
    charge: 0, burst: 0, burstT: 0};
}
export function ringRefillGun(s: Sim, p: Player, gun: RingGun): void {
  Object.assign(gun, {ammo: ringMagazine(s, p, gun.id), reload: 0, heat: 0, lock: 0, burst: 0, charge: 0, fireT: 0});
}

// Start a reload (also vents a hot plasma gun with a full cell). Plasma guns and the sword lock while they reload.
export function ringReload(s: Sim, p: Player, rp: RingPlayer, gun: RingGun = ringActiveGun(rp)): boolean {
  if (gun.reload > 0 || rp.swapCD > 0 || (ringInfinite(s) && gun.heat <= 0)) return false;
  if (gun.ammo >= ringMagazine(s, p, gun.id) && gun.heat <= 0) return false;
  gun.charge = 0; gun.burst = 0;
  gun.reload = gun.reloadMax = ringGunValue(s, gun.id, 'reload') * tune(s, RING_TUNE.reloadScale);
  const locks = gun.id === 'plasmaPistol' || gun.id === 'plasmaRifle' || gun.id === 'sword';
  if (locks) gun.lock = Math.max(gun.lock, gun.reload);
  sound(s, 'halo.reload');
  return true;
}

// Spend rounds unless ammo is infinite (Dev Mode).
export function ringSpend(s: Sim, gun: RingGun, n: number): void {
  if (!ringInfinite(s)) gun.ammo = Math.max(0, gun.ammo - n);
}

// The HUD's status word: RELOAD, COOLING, CHARGING, ∞ or the rounds left.
export function ringGunStatus(s: Sim, gun: RingGun): LineRef {
  if (gun.reload > 0) return lineRef('room.ringfall.status.reload');
  if (gun.lock > 0) return lineRef('room.ringfall.status.cooling');
  if (gun.charge > 0) return lineRef('room.ringfall.status.charging');
  return ringInfinite(s) ? lineRef('rooms.hud.symbols', {symbols: '∞'}) : lineRef('rooms.hud.count', {n: gun.ammo});
}
