// The weapon inventory: special-weapon time and its countdown, Specialist levels (perk F), Triple Threat slots
// (perk E), the Two-Gun Act reserve (perk B), Forever Armed (perk D), gift top-ups, the inventory put aside in
// perks-off rooms, and the HUD label. Firing is weapon-fire.ts; the minigun ray and the flame cone weapon-hitscan.ts.
import {clamp} from '../../core/core-api.ts';
import {hasPerk} from '../perks/perks.ts';
import {tellPlayer} from '../players/player-queries.ts';
import {PLAYER_KEYS} from '../players/players-tuning.ts';
import {bonusValue} from '../rewards/rewards.ts';
import {VEHICLE_STATS} from '../vehicles/vehicles.ts';
import {COLORS, floatText} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {BaseGunId, Phase, Player, SavedInventory, SpecialWeaponId, WeaponId} from '../world/world-types.ts';
import {homeGun, isBaseGun} from './weapon-carry.ts';
import {GUN_TIME_TUNING, WEAPON_KEYS} from './weapons-tuning.ts';
import {BASE_WEAPON_SECONDS, WEAPON_TABLE, WEAPON_TEXT} from './weapons.data.ts';

export {firePlayer, fireInterval, playerPower, rocketBlast, weaponPower} from './weapon-fire.ts';
export {rayCircle, rayWallDistance} from './weapon-hitscan.ts';
export {carryIntoRoom, gunAllowed, homeGun, isBaseGun, switchGun} from './weapon-carry.ts';
export {clearJam} from './weapon-jam.ts';

// Special-weapon time only runs while fighting (and in the title demo); never in a vehicle.
const TIMED_PHASES: readonly Phase[] = ['combat', 'boss', 'demo'];
const MAX_LEVEL = 3, MAX_SLOTS = 3, MIN_SECONDS = 1;

export function weaponName(id: WeaponId): string { return WEAPON_TABLE[id].name; }
export function weaponColor(id: WeaponId): string { return WEAPON_TABLE[id].color; }

// The gun a player fires now: the vehicle's gun while driving.
export function activeGun(p: Player): WeaponId { return p.vehicle ? VEHICLE_STATS[p.vehicle.type].gun : p.weapon; }

// Seconds one pickup lasts: tuned time plus the GUN TIME bonus (a penalty can shorten it, to 1 s at least), halved
// by Triple Threat, and the minigun also stretched by the SPECIALIST bonus. The optional values let gift top-ups ask
// "before this gift".
export function weaponSeconds(s: Sim, p: Player, type: WeaponId, triple = hasPerk(s, p, 'E'),
  ammo = bonusValue(s, p, 'ammo'), spec = bonusValue(s, p, 'specialization')): number {
  if (isBaseGun(type)) return BASE_WEAPON_SECONDS;
  const base = tune(s, GUN_TIME_TUNING[type].keys.seconds) * tune(s, WEAPON_KEYS.durationScale);
  const time = (base + ammo) * (triple ? 0.5 : 1) * (type === 'minigun' ? Math.max(0.1, 1 + spec) : 1);
  return Math.max(MIN_SECONDS, time);
}

// Specialist level 1-3: only with perk F, on foot, for the equipped special (never a contestant's own gun).
export function specialistLevel(s: Sim, p: Player, type: WeaponId = p.weapon): number {
  const upgraded = hasPerk(s, p, 'F') && !p.vehicle && !isBaseGun(type) && type === p.weapon;
  return upgraded ? clamp(p.weaponLevel, 1, MAX_LEVEL) : 1;
}

// Triple Threat: the equipped gun, its time and the fire cooldown follow the slots (slot 0 leads the HUD).
export function syncTriple(p: Player, home: BaseGunId = p.guns[0] ?? 'blaster'): void {
  const first = p.weaponSlots[0];
  p.weapon = first?.type ?? home;
  p.weaponT = first?.t ?? 0;
  p.weaponMax = first?.max ?? BASE_WEAPON_SECONDS;
  if (p.weaponSlots.length && !p.vehicle) p.fireT = Math.min(...p.weaponSlots.map(slot => slot.fireT));
}

// A fresh inventory holding one gun at full time (going down: the contestant's own gun the room allows; the House
// and continues: the spread).
export function resetWeaponInventory(s: Sim, p: Player, type: WeaponId = homeGun(s, p)): void {
  p.weapon = type;
  p.weaponLevel = 1;
  p.weaponMax = weaponSeconds(s, p, type);
  p.weaponT = isBaseGun(type) ? 0 : p.weaponMax;
  p.fireT = 0;
  p.storedWeapon = null; p.storedWeaponT = 0; p.storedWeaponMax = 0;
  p.weaponSlots = [];
  if (hasPerk(s, p, 'E') && !isBaseGun(type)) {
    p.weaponSlots.push({type, t: p.weaponT, max: p.weaponMax, fireT: 0});
  }
}

// Collect a special weapon. Returns the floating label; the caption goes to that player. Two-Gun Act stores a
// different special in the empty reserve; the gun already in hand is refreshed instead (legacy stored a duplicate),
// and so is the reserve when the pickup matches it (legacy threw away the gun in hand for a second copy).
export function pickupSpecialWeapon(s: Sim, p: Player, type: SpecialWeaponId): string {
  const max = weaponSeconds(s, p, type), name = weaponName(type), specialist = hasPerk(s, p, 'F');
  if (hasPerk(s, p, 'E')) return pickupTriple(s, p, type, max);
  if (hasPerk(s, p, 'B') && !isBaseGun(p.weapon) && p.weapon !== type && (!p.storedWeapon || p.storedWeapon === type)) {
    const refresh = p.storedWeapon === type;
    p.storedWeapon = type; p.storedWeaponT = max; p.storedWeaponMax = max;
    tellPlayer(s, p, name + (refresh ? WEAPON_TEXT.reserveCaption : WEAPON_TEXT.storedCaption), 4);
    return name + (refresh ? WEAPON_TEXT.reserve : WEAPON_TEXT.stored);
  }
  const level = specialist && p.weapon === type && p.weaponT > 0 ? Math.min(MAX_LEVEL, p.weaponLevel + 1) : 1;
  p.weapon = type; p.weaponLevel = level; p.weaponMax = max; p.weaponT = max; p.fireT = 0;
  const label = name + (specialist ? WEAPON_TEXT.level + level : '');
  const time = `${label} / ${max.toFixed(1)}${WEAPON_TEXT.seconds}`;
  tellPlayer(s, p, hasPerk(s, p, 'D') ? label + WEAPON_TEXT.noLimit
    : specialist ? `${time} ${level === MAX_LEVEL ? WEAPON_TEXT.maxLevel : WEAPON_TEXT.upgrade}` : time, 4);
  return label;
}

// Triple Threat: a duplicate refreshes its slot; a fourth distinct gun replaces the oldest.
function pickupTriple(s: Sim, p: Player, type: SpecialWeaponId, max: number): string {
  const slots = p.weaponSlots, slot = slots.find(q => q.type === type);
  if (slot) { slot.t = max; slot.max = max; } else {
    if (slots.length >= MAX_SLOTS) slots.shift();
    slots.push({type, t: max, max, fireT: 0});
  }
  syncTriple(p, homeGun(s, p));
  const name = weaponName(type);
  tellPlayer(s, p, `${name} / ${slots.length}${WEAPON_TEXT.tripleCaption}${max.toFixed(1)}${WEAPON_TEXT.seconds}`, 4);
  return name + (slot ? WEAPON_TEXT.refreshed : WEAPON_TEXT.added);
}

// Count special-weapon time down; when it runs out, the reserve (perk B) or the contestant's own gun takes over.
export function tickSpecialWeapons(s: Sim, p: Player): void {
  const active = !p.vehicle && TIMED_PHASES.includes(s.w.phase);
  const infinite = hasPerk(s, p, 'D') || tune(s, PLAYER_KEYS.infiniteWeapon);
  if (hasPerk(s, p, 'E')) { tickTriple(s, p, active && !infinite); return; }
  if (p.weaponT <= 0 || !active || infinite) return;
  p.weaponT = Math.max(0, p.weaponT - s.dt);
  if (p.weaponT > 0) return;
  if (hasPerk(s, p, 'B') && p.storedWeapon) {
    const next = p.storedWeapon;
    equipReserve(s, p);
    floatText(s, weaponName(next), p.x, p.y - 30, weaponColor(next), 1.2);
    tellPlayer(s, p, weaponName(next) + WEAPON_TEXT.movedIn, 2.5);
    return;
  }
  resetWeaponInventory(s, p);
  floatText(s, weaponLabel(s, p), p.x, p.y - 30, COLORS.cyan, 1); // the room's name for it (Paint: SPLATTERSHOT)
}

function tickTriple(s: Sim, p: Player, counting: boolean): void {
  const before = p.weaponSlots.length;
  for (const slot of p.weaponSlots) {
    slot.fireT = Math.max(0, slot.fireT - s.dt);
    if (counting) slot.t = Math.max(0, slot.t - s.dt);
  }
  p.weaponSlots = p.weaponSlots.filter(slot => slot.t > 0);
  syncTriple(p, homeGun(s, p));
  if (before && !p.weaponSlots.length) {
    p.fireT = 0;
    floatText(s, weaponLabel(s, p), p.x, p.y - 30, COLORS.cyan, 1);
  }
}

// Two-Gun Act: the reserve becomes the equipped gun with the time it had left.
export function equipReserve(s: Sim, p: Player): void {
  const next = p.storedWeapon;
  if (!next) return;
  const t = p.storedWeaponT, max = p.storedWeaponMax || weaponSeconds(s, p, next);
  resetWeaponInventory(s, p, next);
  p.weaponT = t;
  p.weaponMax = max;
  if (p.weaponSlots[0]) { p.weaponSlots[0].t = t; p.weaponSlots[0].max = max; }
}

// A GUN TIME or SPECIALIST gift was just taken (the bonus already includes `delta`): every special the player holds,
// the reserve and any inventory put aside gain the extra seconds the gift adds.
export function extendWeaponGift(s: Sim, p: Player, bonus: 'ammo' | 'specialization', delta: number): void {
  if (p.savedInventory) extendInventory(s, p, p.savedInventory, p.perks.includes('E'), bonus, delta);
  extendInventory(s, p, p, hasPerk(s, p, 'E'), bonus, delta);
}

function extendInventory(s: Sim, p: Player, inv: SavedInventory, triple: boolean, bonus: 'ammo' |
  'specialization', delta: number): void {
  const ammo = bonusValue(s, p, 'ammo'), spec = bonusValue(s, p, 'specialization');
  const oldAmmo = bonus === 'ammo' ? ammo - delta : ammo;
  const oldSpec = bonus === 'specialization' ? spec - delta : spec;
  const now = (t: WeaponId) => weaponSeconds(s, p, t, triple, ammo, spec);
  const extra = (t: WeaponId) => now(t) - weaponSeconds(s, p, t, triple, oldAmmo, oldSpec);
  if (triple && inv.weaponSlots.length) {
    for (const slot of inv.weaponSlots) { slot.t += extra(slot.type); slot.max = now(slot.type); }
    const first = inv.weaponSlots[0];
    if (first) { inv.weaponT = first.t; inv.weaponMax = first.max; }
  } else if (inv.weaponT > 0 && !isBaseGun(inv.weapon)) {
    inv.weaponT += extra(inv.weapon);
    inv.weaponMax = now(inv.weapon);
  }
  if (inv.storedWeapon) {
    inv.storedWeaponT += extra(inv.storedWeapon);
    inv.storedWeaponMax = now(inv.storedWeapon);
  }
}

// A copy of an inventory (slots copied, so later changes do not leak into it). A Player is an inventory too.
export function copyInventory(inv: SavedInventory): SavedInventory {
  return {weapon: inv.weapon, weaponT: inv.weaponT, weaponMax: inv.weaponMax, weaponLevel: inv.weaponLevel,
    weaponSlots: inv.weaponSlots.map(slot => ({...slot})), storedWeapon: inv.storedWeapon,
    storedWeaponT: inv.storedWeaponT, storedWeaponMax: inv.storedWeaponMax};
}

export function restoreInventory(p: Player, saved: SavedInventory): void {
  Object.assign(p, copyInventory(saved));
  p.fireT = 0;
}

// The HUD's weapon text, e.g. "SPREAD SHOT 5s", "ROCKETS LV 2 4s", "MINIGUN 4s + FLAME 2s", "JEEP / 42s".
export function weaponLabel(s: Sim, p: Player): string {
  const room = s.room?.weaponLabel?.(s, p);
  if (room) return room;
  if (p.vehicle) return `${VEHICLE_STATS[p.vehicle.type].label} / ${Math.ceil(p.vehicle.ttl)}s`;
  if (p.jam > 0) return `${weaponName(p.weapon)}${WEAPON_TEXT.jammed}${p.jam}`;
  if (hasPerk(s, p, 'E') && p.weaponSlots.length) {
    return p.weaponSlots.map(slot => `${WEAPON_TABLE[slot.type].short} ${Math.ceil(slot.t)}s`).join(' + ');
  }
  if (isBaseGun(p.weapon)) return weaponName(p.weapon);
  const level = hasPerk(s, p, 'F') ? ` LV ${specialistLevel(s, p)}` : '';
  const time = hasPerk(s, p, 'D') ? WEAPON_TEXT.infinite : p.weaponT > 0 ? ` ${Math.ceil(p.weaponT)}s` : '';
  const stored = hasPerk(s, p, 'B') && p.storedWeapon ? ` / STORED ${weaponName(p.storedWeapon)}` : '';
  return weaponName(p.weapon) + level + time + stored;
}
