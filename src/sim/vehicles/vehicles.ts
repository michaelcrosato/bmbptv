// Vehicles: jeeps, Hueys and tanks. A damaged enemy vehicle may roll "keys inside" and wait to be boarded. Players
// drive it and fire its gun (sim/players, sim/weapons), lose it to hits (players' hitPlayer) or its life timer, or park
// it (E, or the room action where the room has none). A parked ride stays in its room with its timer running and can
// be boarded again by walking onto it until the timer ends. Perks: a Pilot's vehicle never runs out of time and takes
// one more hit, and enemy vehicles a Pilot damages leave the keys inside more often; Time, What Is Time? adds seconds;
// Gigantaur and Tiny Tim cannot ride.
import {clamp, dist2, keepWhere, lineRef, pushRolling} from '../../core/core-api.ts';
import {hostLine} from '../broadcast/broadcast.ts';
import {creditEnemy, damageEnemy, isDemo, isVehicleType} from '../combat/combat.ts';
import {canRide} from '../perks/perk-body.ts';
import {PERK_KEYS} from '../perks/perks-tuning.ts';
import {extraSeconds, hasPerk} from '../perks/perks.ts';
import {hitPlayer, isAlive} from '../players/players.ts';
import {bonusFactor} from '../rewards/rewards.ts';
import {decal, explodeFx, floatText, sound, spark} from '../world/fx.ts';
import {LIMITS} from '../world/limits.ts';
import {nextId, rand, tune, type Sim} from '../world/sim-context.ts';
import {BOUNDS} from '../world/world-new.ts';
import type {Enemy, Player, PlayerVehicle, Ride, SpecialWeaponId, VehicleType} from '../world/world-types.ts';
import {VEHICLE_COLORS as COL, VEHICLE_RULES as RULES, VEHICLE_STATS} from './vehicles.data.ts';
import {vehicleName} from './vehicle-names.ts';
import {VEHICLE_KEYS as K} from './vehicles-tuning.ts';

export {VEHICLE_STATS} from './vehicles.data.ts';
export {carryVehiclesIn, rollOut, vehicleAllowed} from './vehicle-carry.ts';
export {vehicleName} from './vehicle-names.ts';

export function vehicleGun(type: VehicleType): SpecialWeaponId { return VEHICLE_STATS[type].gun; }

// --- Keys inside: a damaged enemy vehicle becoming boardable ---

// Called when a vehicle survives a hit: the first time its health is in the boarding band it rolls once (better
// odds when the hit came from a Pilot).
export function rollClaim(s: Sim, e: Enemy): void {
  if (!isVehicleType(e.type) || e.claimRolled || e.hp > tune(s, K.band)) return;
  e.claimRolled = true;
  const hitter = s.w.players[e.creditPid], pilot = hitter && hasPerk(s, hitter, 'pilot');
  const chance = tune(s, K.chance) + (pilot ? tune(s, PERK_KEYS.pilotChance) : 0);
  if (isDemo(s) || rand(s, 'vehicles') >= chance) return;
  makeClaimable(s, e);
}

export function makeClaimable(s: Sim, e: Enemy): void {
  Object.assign(e, {claimable: true, claimT: tune(s, K.claimTime), lock: false, tell: 0, burnT: 0, burnDmg: 0,
    burnTick: 0, hp: Math.max(1, Math.ceil(e.hp))});
  hostLine(s, 'boardReady', true);
  floatText(s, lineRef('vehicle.keys_inside'), e.x, e.y - 44, COL.cyan, 1);
  sound(s, 'power');
}

// A boardable wreck's step (instead of its AI): the nearest living player on foot who touches it gets in; when the
// window closes it is scrapped (still credited as a kill).
export function stepClaimable(s: Sim, e: Enemy): void {
  e.claimT -= s.dt;
  const rider = nearestOnFoot(s, e.x, e.y, e.r);
  if (rider) { boardVehicle(s, rider, e); return; }
  if (e.claimT > 0) return;
  e.dead = true;
  creditEnemy(s, e);
  decal(s, e.x, e.y, 1);
  spark(s, e.x, e.y, COL.scrap, 8, 50);
}

function nearestOnFoot(s: Sim, x: number, y: number, r: number): Player | null {
  let best: Player | null = null, bestD2 = Infinity;
  for (const q of s.w.players) {
    if (!isAlive(q) || q.vehicle || !canRide(s, q)) continue;
    const reach = r + q.r + RULES.boardReach, d2 = dist2(q, {x, y});
    if (d2 < reach * reach && d2 < bestD2) { best = q; bestD2 = d2; }
  }
  return best;
}

// --- Getting in ---

// A fresh vehicle for this driver: a Pilot's takes more hits, Time adds seconds.
function newVehicle(s: Sim, p: Player, type: VehicleType, heading: number): PlayerVehicle {
  const armor = tune(s, K.armor) + (hasPerk(s, p, 'pilot') ? tune(s, PERK_KEYS.pilotArmor) : 0);
  const protect = tune(s, K.entryProtection), ttl = tune(s, K.time) + extraSeconds(s, p);
  return {type, hp: armor, maxHp: armor, vx: 0, vy: 0, heading, aim: p.aim, walk: 0, hit: 0, flash: 0, ttl,
    entryInvulnT: protect, entryInvulnMax: protect, shootT: 1};
}

function mount(s: Sim, p: Player, v: PlayerVehicle, x: number, y: number): void {
  p.vehicle = v;
  p.x = clamp(x, BOUNDS.l, BOUNDS.r);
  p.y = clamp(y, BOUNDS.t, BOUNDS.b);
  p.r = RULES.driveRadius;
  p.fireT = 0;
  sound(s, 'board');
  spark(s, p.x, p.y, COL.cyan, 25, 130);
  floatText(s, lineRef('vehicle.armor', {vehicle: vehicleName(v.type), hp: v.hp}), p.x, p.y - 45, COL.cyan, 1);
}

// Board a boardable wreck: it counts as a kill (score at the current multiplier) and the player drives it.
export function boardVehicle(s: Sim, p: Player, e: Enemy): boolean {
  if (e.dead || !e.claimable || p.vehicle || !isAlive(p) || isDemo(s) || !isVehicleType(e.type)) return false;
  e.dead = true;
  e.creditPid = p.pid;
  creditEnemy(s, e);
  mount(s, p, newVehicle(s, p, e.type as VehicleType, e.heading), e.x, e.y);
  p.stats.vehicles++;
  hostLine(s, 'boarded', true);
  return true;
}

// Put a player straight into a fresh vehicle (Dev Mode, tests).
export function giveVehicle(s: Sim, p: Player, type: VehicleType): boolean {
  if (p.vehicle || !isAlive(p) || !canRide(s, p)) return false;
  mount(s, p, newVehicle(s, p, type, p.aim), p.x, p.y);
  return true;
}

// --- Getting out ---

// Leave the vehicle: destroyed (a hit with no armor left, or its timer ran out) ejects the driver with a blast;
// otherwise the ride is parked where it stands, keeping its armor and remaining time.
export function leaveVehicle(s: Sim, p: Player, destroyed = false): boolean {
  const v = p.vehicle;
  if (!v) return false;
  p.vehicle = null;
  p.r = RULES.footRadius;
  p.fireT = RULES.leaveFire;
  p.invuln = Math.max(p.invuln, destroyed ? RULES.ejectGrace : RULES.leaveGrace);
  if (destroyed) {
    decal(s, p.x, p.y, 1);
    explodeFx(s, p.x, p.y, RULES.crashRadius);
    hostLine(s, 'vehicleLost', true);
    floatText(s, lineRef('vehicle.ejected'), p.x, p.y - 40, COL.cyan, 1);
    return true;
  }
  parkRide(s, p, v);
  spark(s, p.x, p.y, COL.cyan, 12, 90);
  // Say how to get it back: re-boarding a parked ride is new (legacy rides only waited to explode).
  floatText(s, lineRef('vehicle.parked'), p.x, p.y - 32, COL.cyan, 1);
  sound(s, 'click');
  return true;
}

function parkRide(s: Sim, p: Player, v: PlayerVehicle): void {
  if (v.ttl <= 0) return;
  const ride: Ride = {id: nextId(s), room: s.w.circuit.current, type: v.type, hp: v.hp, maxHp: v.maxHp, ttl: v.ttl,
    x: p.x, y: p.y, heading: v.heading, ready: false, owner: -1};
  pushRolling(s.w.rides, ride, LIMITS.rides);
}

// A ground enemy touching a driven jeep or tank is rammed (each enemy at most every 0.25 s). If it survives (and
// did not just become boardable) the vehicle takes the hit.
export function ramEnemy(s: Sim, p: Player, e: Enemy): void {
  if (e.ramT > 0 || !p.vehicle) return;
  e.ramT = RULES.ramCooldown;
  damageEnemy(s, e, tune(s, K.ramDamage) * bonusFactor(s, p, 'damage'), {owner: p.pid});
  if (!e.dead && !e.claimable) hitPlayer(s, p);
}

// --- Every step: timers for driven vehicles and parked rides ---

export function stepVehicles(s: Sim): void {
  const frozen = tune(s, K.freezeTimer);
  for (const p of s.w.players) if (p.vehicle) stepDriven(s, p, p.vehicle, frozen);
  const here = s.w.circuit.current;
  for (const ride of s.w.rides) {
    if (!frozen) ride.ttl = Math.max(0, ride.ttl - s.dt);
    if (ride.ttl <= 0) {
      if (ride.room === here) { explodeFx(s, ride.x, ride.y, RULES.crashRadius); decal(s, ride.x, ride.y, 1); }
      continue;
    }
    if (ride.room === here && s.w.phase !== 'transition' && !isDemo(s)) stepRide(s, ride);
  }
  keepWhere(s.w.rides, r => r.ttl > 0);
}

// Every driver's vehicle, including other co-op players' (its hit flash, muzzle flash and life timer). Entry
// protection counts down with the player's other protection (sim/players).
function stepDriven(s: Sim, p: Player, v: PlayerVehicle, frozen: boolean): void {
  // A player who left the game leaves the ride behind in the room.
  if (!p.connected) { parkRide(s, p, v); p.vehicle = null; p.r = RULES.footRadius; return; }
  v.flash = Math.max(0, v.flash - s.dt);
  v.hit = Math.max(0, v.hit - s.dt);
  if (!frozen && !hasPerk(s, p, 'pilot')) {
    const before = v.ttl;
    v.ttl = Math.max(0, v.ttl - s.dt);
    if (before > RULES.warnAt && v.ttl <= RULES.warnAt) {
      const warning = lineRef('vehicle.warning', {vehicle: vehicleName(v.type), count: RULES.warnAt});
      floatText(s, warning, p.x, p.y - 45, COL.gold, 1);
      sound(s, 'warning', p.pid);
    }
  }
  if (v.ttl <= 0) leaveVehicle(s, p, true);
}

// A parked ride can be boarded by walking onto it, once everyone has stepped off it after it was parked. A ride kept
// for one contestant waits for them (anyone may take it once they have left the game).
function stepRide(s: Sim, ride: Ride): void {
  let rider: Player | null = null, bestD2 = Infinity, anyone = false;
  const keeper = ride.owner >= 0 && s.w.players[ride.owner]?.connected ? ride.owner : -1;
  for (const q of s.w.players) {
    if (!isAlive(q) || (keeper >= 0 && q.pid !== keeper)) continue;
    const reach = RULES.rideRadius + q.r + RULES.boardReach, d2 = dist2(q, ride);
    if (d2 < (reach + 4) * (reach + 4)) anyone = true;
    if (!q.vehicle && canRide(s, q) && d2 < reach * reach && d2 < bestD2) { rider = q; bestD2 = d2; }
  }
  if (!ride.ready) { ride.ready = !anyone; return; }
  if (!rider) return;
  const v = newVehicle(s, rider, ride.type, ride.heading);
  Object.assign(v, {hp: ride.hp, maxHp: ride.maxHp, ttl: ride.ttl});
  mount(s, rider, v, ride.x, ride.y);
  hostLine(s, 'boarded');
  ride.ttl = 0;
}
