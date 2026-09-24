// The contestant's own guns and the rooms they are in: which guns a room allows (a plug-in room may draw the blaster
// as its own weapon, and allow only some shared guns), the own gun a player falls back to here, switching own guns
// (E on foot), and carrying weapons through a door: what the new room allows stays, the rest becomes its default.
import {floatText, sound} from '../world/fx.ts';
import type {Sim} from '../world/sim-context.ts';
import type {BaseGunId, Player, SavedInventory, WeaponId} from '../world/world-types.ts';
import {BASE_GUNS, BASE_WEAPON_SECONDS, WEAPON_TABLE} from './weapons.data.ts';

const SWITCH_DELAY = 0.18;           // seconds before the next gun fires

export function isBaseGun(id: WeaponId): id is BaseGunId { return (BASE_GUNS as readonly string[]).includes(id); }

// Whether the active room lets this gun fire as itself. Data rooms allow every gun; the blaster (the room's default
// gun) is allowed everywhere.
export function gunAllowed(s: Sim, id: WeaponId): boolean {
  const arms = s.room?.arms;
  return id === 'blaster' || !arms || arms.guns.includes(id);
}

// The own gun a player holds here: the first of theirs the room allows (the handgun always is).
export function homeGun(s: Sim, p: Player): BaseGunId {
  return p.guns.find(g => gunAllowed(s, g)) ?? 'blaster';
}

// Whether E would switch guns now: on foot, not jammed, an own gun in hand and another one this room allows.
export function canSwitchGun(s: Sim, p: Player): boolean {
  return !p.vehicle && p.jam <= 0 && isBaseGun(p.weapon) && p.guns.filter(g => gunAllowed(s, g)).length > 1;
}

// E on foot with an own gun in hand: the next own gun this room allows. The list turns so the gun in hand leads it
// (a special that runs out falls back to it). Returns whether the gun changed.
export function switchGun(s: Sim, p: Player): boolean {
  const n = p.guns.length, at = Math.max(0, p.guns.indexOf(p.weapon as BaseGunId));
  if (!canSwitchGun(s, p)) return false;
  for (let step = 1; step < n; step++) {
    const k = (at + step) % n, next = p.guns[k] as BaseGunId;
    if (!gunAllowed(s, next)) continue;
    p.guns = [...p.guns.slice(k), ...p.guns.slice(0, k)];
    Object.assign(p, {weapon: next, weaponT: 0, weaponMax: BASE_WEAPON_SECONDS, weaponLevel: 1});
    p.fireT = Math.max(p.fireT, SWITCH_DELAY);
    floatText(s, WEAPON_TABLE[next].name, p.x, p.y - 30, WEAPON_TABLE[next].color, 1);
    sound(s, 'click', p.pid);
    return true;
  }
  return false;
}

// Through a door: the gun in hand stays where the new room allows it, else it becomes the room's default gun (the
// player's own gun allowed there). The perks' extra guns (Triple Threat slots, the Two-Gun reserve) and any put
// aside go the same way. A jam clears.
export function carryIntoRoom(s: Sim, p: Player): void {
  p.jam = 0;
  keepAllowed(s, p);
  if (p.savedInventory) keepAllowed(s, p.savedInventory);
  if (gunAllowed(s, p.weapon)) return;
  const home = homeGun(s, p);
  Object.assign(p, {weapon: home, weaponT: 0, weaponMax: BASE_WEAPON_SECONDS, weaponLevel: 1, fireT: 0});
}

function keepAllowed(s: Sim, inv: SavedInventory): void {
  inv.weaponSlots = inv.weaponSlots.filter(slot => gunAllowed(s, slot.type));
  if (inv.storedWeapon && !gunAllowed(s, inv.storedWeapon)) {
    inv.storedWeapon = null; inv.storedWeaponT = 0; inv.storedWeaponMax = 0;
  }
}
