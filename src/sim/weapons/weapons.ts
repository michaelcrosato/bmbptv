// The weapon inventory: special-weapon time and its countdown, the perks that change it (Weapon Hog's endless
// specials, Ripley's specials fired together, Particular's upgrades, the per-gun perks' extra seconds), gift top-ups,
// the inventory put aside in perks-off rooms, and the HUD label. Firing is weapon-fire.ts; the minigun ray and the
// flame cone weapon-hitscan.ts.
import {clamp, lineRef, type LineRef} from '../../core/core-api.ts';
import {gunSeconds, hasPerk} from '../perks/perks.ts';
import {PERK_KEYS} from '../perks/perks-tuning.ts';
import {tellPlayer} from '../players/player-queries.ts';
import {PLAYER_KEYS} from '../players/players-tuning.ts';
import {bonusValue} from '../rewards/rewards.ts';
import {VEHICLE_STATS, vehicleName} from '../vehicles/vehicles.ts';
import {COLORS, floatText} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {BaseGunId, Phase, Player, SavedInventory, SpecialWeaponId, WeaponId} from '../world/world-types.ts';
import {homeGun, isBaseGun} from './weapon-carry.ts';
import {weaponName, weaponShort} from './weapon-names.ts';
import {GUN_TIME_TUNING, WEAPON_KEYS} from './weapons-tuning.ts';
import {BASE_WEAPON_SECONDS, GUN_DROPS, WEAPON_TABLE} from './weapons.data.ts';

export {firePlayer, fireInterval, playerPower, rocketBlast, weaponPower} from './weapon-fire.ts';
export {rayCircle, rayWallDistance} from './weapon-hitscan.ts';
export {carryIntoRoom, gunAllowed, homeGun, isBaseGun, switchGun} from './weapon-carry.ts';
export {clearJam} from './weapon-jam.ts';

// Special-weapon time only runs while fighting (and in the title demo); never in a vehicle.
const TIMED_PHASES: readonly Phase[] = ['combat', 'boss', 'demo'];
export const MAX_LEVEL = 4;               // Particular: level 1 and three upgrades
const MIN_SECONDS = 1;

export {weaponName, weaponShort} from './weapon-names.ts';
export function weaponColor(id: WeaponId): string { return WEAPON_TABLE[id].color; }

// The gun a player fires now: the vehicle's gun while driving.
export function activeGun(p: Player): WeaponId { return p.vehicle ? VEHICLE_STATS[p.vehicle.type].gun : p.weapon; }

// Seconds one pickup lasts: tuned time plus the WEAPON DURATION bonus (a penalty can shorten it, to 1 s at least) and
// the perk for that gun, and the minigun also stretched by the SPECIALIST bonus. The optional values let gift top-ups
// ask "before this gift".
export function weaponSeconds(s: Sim, p: Player, type: WeaponId, ammo = bonusValue(s, p, 'ammo'),
  spec = bonusValue(s, p, 'specialization')): number {
  if (isBaseGun(type)) return BASE_WEAPON_SECONDS;
  const base = tune(s, GUN_TIME_TUNING[type].keys.seconds) * tune(s, WEAPON_KEYS.durationScale);
  const time = (base + ammo + gunSeconds(s, p, type)) * (type === 'minigun' ? Math.max(0.1, 1 + spec) : 1);
  return Math.max(MIN_SECONDS, time);
}

// A special's level 1-4: only with Particular, on foot, for a special in hand (never a contestant's own gun). With
// Ripley's each special keeps its own level.
export function gunLevel(s: Sim, p: Player, type: WeaponId = p.weapon): number {
  if (!hasPerk(s, p, 'particular') || p.vehicle || isBaseGun(type)) return 1;
  const slot = p.weaponSlots.find(q => q.type === type);
  if (slot) return clamp(slot.level, 1, MAX_LEVEL);
  return type === p.weapon ? clamp(p.weaponLevel, 1, MAX_LEVEL) : 1;
}

// Ripley's: the equipped gun, its time and level, and the fire cooldown follow the slots (slot 0 leads the HUD).
export function syncSlots(p: Player, home: BaseGunId = p.guns[0] ?? 'blaster'): void {
  const first = p.weaponSlots[0];
  p.weapon = first?.type ?? home;
  p.weaponT = first?.t ?? 0;
  p.weaponMax = first?.max ?? BASE_WEAPON_SECONDS;
  p.weaponLevel = first?.level ?? 1;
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
  p.weaponSlots = [];
  if (hasPerk(s, p, 'ripleys') && !isBaseGun(type)) {
    p.weaponSlots.push({type, t: p.weaponT, max: p.weaponMax, fireT: 0, level: 1});
  }
}

// Particular: the special picked up again while it still runs refills with extra seconds and goes up a level.
// Returns [seconds, level] for a pickup of `type` over `t` seconds left at `level`.
function refill(s: Sim, p: Player, type: SpecialWeaponId, t: number, level: number): [number, number] {
  const max = weaponSeconds(s, p, type);
  if (!hasPerk(s, p, 'particular') || t <= 0) return [max, 1];
  return [max + tune(s, PERK_KEYS.particularSeconds), Math.min(MAX_LEVEL, level + 1)];
}

// A picked-up gun's name, with its level under Particular ("ROCKETS / LV 2").
function pickupName(s: Sim, p: Player, type: SpecialWeaponId, level: number): LineRef {
  return hasPerk(s, p, 'particular') ? lineRef('weapon.leveled', {gun: weaponName(type), level}) : weaponName(type);
}
// Seconds as a caption says them, to a tenth.
const tenths = (t: number): number => Math.round(t * 10) / 10;

// Collect a special weapon. Returns the floating label; the caption goes to that player.
export function pickupSpecialWeapon(s: Sim, p: Player, type: SpecialWeaponId): LineRef {
  if (hasPerk(s, p, 'ripleys')) return pickupSlot(s, p, type);
  const same = p.weapon === type;
  const [time, level] = refill(s, p, type, same ? p.weaponT : 0, same ? p.weaponLevel : 0);
  Object.assign(p, {weapon: type, weaponLevel: level, weaponMax: time, weaponT: time, fireT: 0});
  const label = pickupName(s, p, type, level);
  tellPlayer(s, p, pickupCaption(s, p, label, time, level), 4);
  return label;
}

function pickupCaption(s: Sim, p: Player, gun: LineRef, time: number, level: number): LineRef {
  if (hasPerk(s, p, 'weaponHog')) return lineRef('weapon.caption.no_limit', {gun});
  const id = !hasPerk(s, p, 'particular') ? 'timed' : level === MAX_LEVEL ? 'max_level' : 'upgrade';
  return lineRef(`weapon.caption.${id}`, {gun, seconds: tenths(time)});
}

// Ripley's: a new special joins the ones in hand; one already held refills (and with Particular, upgrades).
function pickupSlot(s: Sim, p: Player, type: SpecialWeaponId): LineRef {
  const slots = p.weaponSlots, slot = slots.find(q => q.type === type);
  const [time, level] = refill(s, p, type, slot?.t ?? 0, slot?.level ?? 0);
  if (slot) Object.assign(slot, {t: time, max: time, level});
  else if (slots.length < GUN_DROPS.length) slots.push({type, t: time, max: time, fireT: 0, level});
  syncSlots(p, homeGun(s, p));
  const gun = pickupName(s, p, type, level);
  tellPlayer(s, p, lineRef('weapon.caption.slots', {gun, count: slots.length, seconds: tenths(time)}), 4);
  return lineRef(slot ? 'weapon.float.refreshed' : 'weapon.float.added', {gun});
}

// Count special-weapon time down; when it runs out, the contestant's own gun takes over. Weapon Hog's specials never
// run out.
export function tickSpecialWeapons(s: Sim, p: Player): void {
  const active = !p.vehicle && TIMED_PHASES.includes(s.w.phase);
  const infinite = hasPerk(s, p, 'weaponHog') || tune(s, PLAYER_KEYS.infiniteWeapon);
  if (hasPerk(s, p, 'ripleys')) { tickSlots(s, p, active && !infinite); return; }
  if (p.weaponT <= 0 || !active || infinite) return;
  p.weaponT = Math.max(0, p.weaponT - s.dt);
  if (p.weaponT > 0) return;
  resetWeaponInventory(s, p);
  floatText(s, weaponLabel(s, p), p.x, p.y - 30, COLORS.cyan, 1); // the room's name for it (Paint: SPLATTERSHOT)
}

function tickSlots(s: Sim, p: Player, counting: boolean): void {
  const before = p.weaponSlots.length;
  for (const slot of p.weaponSlots) {
    slot.fireT = Math.max(0, slot.fireT - s.dt);
    if (counting) slot.t = Math.max(0, slot.t - s.dt);
  }
  p.weaponSlots = p.weaponSlots.filter(slot => slot.t > 0);
  syncSlots(p, homeGun(s, p));
  if (before && !p.weaponSlots.length) {
    p.fireT = 0;
    floatText(s, weaponLabel(s, p), p.x, p.y - 30, COLORS.cyan, 1);
  }
}

// A WEAPON DURATION or SPECIALIST gift was just taken (the bonus already includes `delta`): every special the player
// holds, and any inventory put aside, gain the extra seconds the gift adds.
export function extendWeaponGift(s: Sim, p: Player, bonus: 'ammo' | 'specialization', delta: number): void {
  if (p.savedInventory) extendInventory(s, p, p.savedInventory, bonus, delta);
  extendInventory(s, p, p, bonus, delta);
}

function extendInventory(s: Sim, p: Player, inv: SavedInventory, bonus: 'ammo' | 'specialization',
  delta: number): void {
  const ammo = bonusValue(s, p, 'ammo'), spec = bonusValue(s, p, 'specialization');
  const oldAmmo = bonus === 'ammo' ? ammo - delta : ammo;
  const oldSpec = bonus === 'specialization' ? spec - delta : spec;
  const now = (t: WeaponId) => weaponSeconds(s, p, t, ammo, spec);
  const extra = (t: WeaponId) => now(t) - weaponSeconds(s, p, t, oldAmmo, oldSpec);
  if (inv.weaponSlots.length) {
    for (const slot of inv.weaponSlots) { slot.t += extra(slot.type); slot.max = Math.max(slot.max, now(slot.type)); }
    const first = inv.weaponSlots[0];
    if (first) { inv.weaponT = first.t; inv.weaponMax = first.max; }
  } else if (inv.weaponT > 0 && !isBaseGun(inv.weapon)) {
    inv.weaponT += extra(inv.weapon);
    inv.weaponMax = Math.max(inv.weaponMax, now(inv.weapon));
  }
}

// A copy of an inventory (slots copied, so later changes do not leak into it). A Player is an inventory too.
export function copyInventory(inv: SavedInventory): SavedInventory {
  return {weapon: inv.weapon, weaponT: inv.weaponT, weaponMax: inv.weaponMax, weaponLevel: inv.weaponLevel,
    weaponSlots: inv.weaponSlots.map(slot => ({...slot}))};
}

// The HUD's weapon text, e.g. "SPREAD SHOT 5s", "ROCKETS LV 2 4s", "MINIGUN 4s + FLAME 2s", "JEEP / 42s", as a line.
export function weaponLabel(s: Sim, p: Player): LineRef {
  const room = s.room?.weaponLabel?.(s, p);
  if (room) return room;
  if (p.vehicle) {
    const vehicle = vehicleName(p.vehicle.type);
    return hasPerk(s, p, 'pilot') ? lineRef('weapon.hud.vehicle_endless', {vehicle}) :
      lineRef('weapon.hud.vehicle', {vehicle, seconds: Math.ceil(p.vehicle.ttl)});
  }
  if (p.jam > 0) return lineRef('weapon.hud.jammed', {gun: weaponName(p.weapon), presses: p.jam});
  if (hasPerk(s, p, 'ripleys') && p.weaponSlots.length) {
    return p.weaponSlots.map(slot => specialLabel(s, p, weaponShort(slot.type), slot.type, slot.t))
      .reduce((first, next) => lineRef('weapon.hud.and', {first, next}));
  }
  if (isBaseGun(p.weapon)) {
    return hasPerk(s, p, 'dualWield') ? lineRef('weapon.hud.dual', {gun: weaponName(p.weapon)}) : weaponName(p.weapon);
  }
  return specialLabel(s, p, weaponName(p.weapon), p.weapon, p.weaponT);
}

// A special in the HUD: its name, its level under Particular, and its time ("∞" under Weapon Hog; none at 0).
function specialLabel(s: Sim, p: Player, name: LineRef, type: WeaponId, t: number): LineRef {
  const gun = hasPerk(s, p, 'particular') ? lineRef('weapon.hud.level', {gun: name, level: gunLevel(s, p, type)})
    : name;
  if (hasPerk(s, p, 'weaponHog')) return lineRef('weapon.hud.endless', {gun});
  return t > 0 ? lineRef('weapon.hud.timed', {gun, seconds: Math.ceil(t)}) : gun;
}
