// Player firing and the weapon inventory: shot patterns per gun, special-weapon timers, the Specialist levels and
// the Triple Threat slots. The perks that change the inventory live in sim/perks; bullets fly in sim/bullets.
// OWNER: wave-1 agent "players-weapons". The bodies below are the walking skeleton.
import {cos, sin} from '../../core/core-api.ts';
import {addBullet} from '../bullets/bullets.ts';
import {sound} from '../world/fx.ts';
import type {Sim} from '../world/sim-context.ts';
import type {Player, SpecialWeaponId, WeaponId} from '../world/world-types.ts';
import {BASE_WEAPON_SECONDS, WEAPON_TABLE} from './weapons.data.ts';

export function weaponName(id: WeaponId): string { return WEAPON_TABLE[id].name; }
export function weaponColor(id: WeaponId): string { return WEAPON_TABLE[id].color; }

// Seconds a special weapon lasts for this player.
export function weaponSeconds(_s: Sim, _p: Player, _type: WeaponId): number { return BASE_WEAPON_SECONDS; }

// Fire the player's current gun (or vehicle gun) toward `angle`, if its cooldown allows.
export function firePlayer(s: Sim, p: Player, angle: number): void {
  if (p.fireT > 0) return;
  if (s.room?.fire?.(s, p, angle)) return;
  const gun = WEAPON_TABLE[p.weapon];
  p.fireT = gun.rate;
  const speed = 680;
  addBullet(s, {owner: p.pid, x: p.x, y: p.y, vx: cos(angle) * speed, vy: sin(angle) * speed, angle,
    type: 'normal', weapon: p.weapon, t: 1.7, r: 4, damage: gun.damage});
  p.stats.shots++;
  sound(s, 'shot');
}

export function resetWeaponInventory(s: Sim, p: Player, type: WeaponId = 'blaster'): void {
  p.weapon = type;
  p.weaponLevel = 1;
  p.weaponMax = weaponSeconds(s, p, type);
  p.weaponT = type === 'blaster' ? 0 : p.weaponMax;
  p.fireT = 0;
  p.storedWeapon = null; p.storedWeaponT = 0; p.storedWeaponMax = 0;
  p.weaponSlots = [];
}

// Collect a special weapon. Returns the floating label.
export function pickupSpecialWeapon(s: Sim, p: Player, type: SpecialWeaponId): string {
  resetWeaponInventory(s, p, type);
  return weaponName(type);
}

// Count down special weapons while fighting; fall back to the blaster when they run out.
export function tickSpecialWeapons(s: Sim, p: Player): void {
  if (p.weaponT <= 0 || p.vehicle || !['combat', 'boss', 'demo'].includes(s.w.phase)) return;
  p.weaponT = Math.max(0, p.weaponT - s.dt);
  if (p.weaponT === 0) resetWeaponInventory(s, p);
}

// The HUD's weapon text, e.g. "SPREAD SHOT 5s".
export function weaponLabel(s: Sim, p: Player): string {
  const room = s.room?.weaponLabel?.(s, p);
  if (room) return room;
  return p.weapon === 'blaster' ? 'BLASTER' : `${weaponName(p.weapon)} ${Math.ceil(p.weaponT)}s`;
}
