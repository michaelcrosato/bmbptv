// Vehicles and the rooms they go into. A room may allow only some vehicles (its arms); a vehicle driven into a room
// that doesn't allow it, or where its driver cannot ride (Gigantaur and Tiny Tim, whose perks work again there), is
// parked outside, its timer waiting, and is brought back for its driver at the door of the next room that allows it.
// Contestants! Roll Out! (a Challenge Card) parks a vehicle beside every contestant at the start of each new room.
import {pushRolling} from '../../core/core-api.ts';
import {cardOn} from '../contestant/challenge-cards.ts';
import {CARD_RULES} from '../contestant/challenge-cards.data.ts';
import {canRide, footRadius} from '../perks/perk-body.ts';
import {PERK_KEYS} from '../perks/perks-tuning.ts';
import {extraSeconds, hasPerk} from '../perks/perks.ts';
import {isAlive, tellPlayer} from '../players/player-queries.ts';
import {COLORS, floatText, sound} from '../world/fx.ts';
import {LIMITS} from '../world/limits.ts';
import {nextId, randPick, tune, type Sim} from '../world/sim-context.ts';
import {ARENA, BOUNDS} from '../world/world-new.ts';
import type {ParkedVehicle, Player, VehicleType} from '../world/world-types.ts';
import {VEHICLE_RULES as RULES, VEHICLE_STATS} from './vehicles.data.ts';
import {VEHICLE_KEYS} from './vehicles-tuning.ts';

const TYPES: readonly VehicleType[] = ['jeep', 'tank', 'helicopter'];
const DOOR_GAP = 60;                 // a ride waiting for its driver stands this far into the room from them
const PARKED_TEXT = {room: 'It waits for the next room that allows it.',
  size: 'Gigantaur and Tiny Tim cannot ride here; it waits for a room where you can.'};

// Whether the active room allows this vehicle (data rooms allow all three).
export function vehicleAllowed(s: Sim, type: VehicleType): boolean {
  const arms = s.room?.arms;
  return !arms || arms.vehicles.includes(type);
}

// After the team stands at a new room's door: vehicles this room doesn't allow wait outside; one waiting outside
// that this room allows is parked beside its driver.
export function carryVehiclesIn(s: Sim): void {
  for (const p of s.w.players) {
    if (!p.connected) continue;
    const v = p.vehicle, rides = canRide(s, p);
    if (v && (!vehicleAllowed(s, v.type) || !rides)) {
      p.parked = {type: v.type, hp: v.hp, maxHp: v.maxHp, ttl: v.ttl};
      p.vehicle = null; p.r = footRadius(s, p); p.fireT = RULES.leaveFire;
      const why = rides ? PARKED_TEXT.room : PARKED_TEXT.size;
      tellPlayer(s, p, `${VEHICLE_STATS[v.type].label} PARKED OUTSIDE. ${why}`, 4);
    } else if (p.parked && rides && vehicleAllowed(s, p.parked.type)) {
      parkFor(s, p, p.parked);
      tellPlayer(s, p, `Your ${VEHICLE_STATS[p.parked.type].label} is waiting by the door.`, 3);
      p.parked = null;
    }
  }
}

// Contestants! Roll Out!: a vehicle this room allows beside every standing contestant who can ride (at a new room's
// start), with a Pilot's extra armor and Time's extra seconds.
export function rollOut(s: Sim): void {
  if (!cardOn(s, 'rollOut')) return;
  const types = TYPES.filter(t => vehicleAllowed(s, t));
  if (!types.length) return;
  for (const p of s.w.players) {
    if (!isAlive(p) || !canRide(s, p)) continue;
    const type = randPick(s, 'vehicles', types);
    const armor = tune(s, VEHICLE_KEYS.armor) + (hasPerk(s, p, 'pilot') ? tune(s, PERK_KEYS.pilotArmor) : 0);
    parkFor(s, p, {type, hp: armor, maxHp: armor, ttl: tune(s, VEHICLE_KEYS.time) + extraSeconds(s, p)},
      CARD_RULES.rollOutGap);
  }
  sound(s, 'board');
}

// A ride kept for this player, a little way into the room from where they stand.
function parkFor(s: Sim, p: Player, v: ParkedVehicle, gap = DOOR_GAP): void {
  const dx = ARENA.w / 2 - p.x, dy = ARENA.h / 2 - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
  const x = Math.min(BOUNDS.r - 30, Math.max(BOUNDS.l + 30, p.x + dx / d * gap));
  const y = Math.min(BOUNDS.b - 30, Math.max(BOUNDS.t + 30, p.y + dy / d * gap));
  pushRolling(s.w.rides, {id: nextId(s), room: s.w.circuit.current, type: v.type, hp: v.hp, maxHp: v.maxHp,
    ttl: v.ttl, x, y, heading: 0, ready: false, owner: p.pid}, LIMITS.rides);
  floatText(s, `${VEHICLE_STATS[v.type].label} / P${p.pid + 1}`, x, y - 30, COLORS.cyan, 1);
}
