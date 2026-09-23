import { BOUNDS, C } from '../core/constants.js';
import { clamp, dist } from '../core/math.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { audio } from '../audio/audio.js';
import { dv } from '../dev/state.js';
import { recordBump } from '../records/records.js';
import { updateHUD } from '../render/hud.js';
import { decal, explode, floatText, spark } from './effects.js';
import { creditEnemy } from './enemies.js';
import { hostLine } from './host.js';
import { world } from './state.js';
// Dead Air expansion. Vehicle bodies keep the existing small-tank scale.
export const VEHICLE_TYPES = ['jeep', 'helicopter', 'tank'];
/** @param {Enemy} e */
export function boardVehicle(e, pl = world.p) {
  if (e.dead || !e.claimable || pl.vehicle || pl.deadT > 0 || world.state.mode !== 'play') return false;
  e.dead = true;
  creditEnemy(e, pl);
  pl.vehicle = {
    type: e.type,
    hp: dv('vehicle.armor'),
    maxHp: dv('vehicle.armor'),
    ttl: dv('vehicle.time'),
    entryInvulnT: dv('vehicle.entryProtection'),
    entryInvulnMax: dv('vehicle.entryProtection'),
    vx: 0,
    vy: 0,
    heading: e.heading,
    aim: pl.aim,
    x: e.x,
    y: e.y,
    walk: 0,
    flash: 0,
    hit: 0,
    shootT: 1,
  };
  pl.x = clamp(e.x, BOUNDS.l, BOUNDS.r);
  pl.y = clamp(e.y, BOUNDS.t, BOUNDS.b);
  pl.r = 18;
  pl.fireT = 0;
  recordBump('vehicles', undefined, pl);
  audio.play('board');
  hostLine('boarded', true);
  spark(pl.x, pl.y, C.cyan, 25, 130);
  floatText(VEHICLE_STATS[e.type].label + ' / ' + pl.vehicle.hp + ' ARMOR', pl.x, pl.y - 45, C.cyan, 1);
  updateHUD(true);
  return true;
}
// No themed room has vehicles: a player walking into one leaves the vehicle parked in the room they came from. It
// keeps its armour and remaining time (the timer stops) until they board it again.
/** @param {string} room The room the vehicle stays in. */
export function parkVehicle(room, pl = world.p) {
  const v = pl.vehicle;
  if (!v) return;
  pl.vehicle = null;
  pl.r = 10;
  world.abandonedRides.push({
    ...v,
    x: clamp(pl.x, BOUNDS.l + 40, BOUNDS.r - 40),
    y: clamp(pl.y, BOUNDS.t + 40, BOUNDS.b - 40),
    room,
    parked: true,
    armor: v.hp,
    armorMax: v.maxHp,
    claimable: false,
    hp: 0,
    maxHp: 1,
  });
}
// Touching a parked vehicle boards it again.
export function boardParkedVehicle(pl = world.p) {
  if (pl.vehicle || pl.deadT > 0 || world.state.mode !== 'play') return false;
  const i = world.abandonedRides.findIndex(
    (v) => v.parked && v.room === world.circuit.current && dist(v, pl) < 18 + pl.r + 9,
  );
  if (i < 0) return false;
  const { room, parked, armor, armorMax, claimable, ...ride } = world.abandonedRides[i];
  world.abandonedRides.splice(i, 1);
  pl.vehicle = {
    ...ride,
    hp: armor,
    maxHp: armorMax,
    entryInvulnT: dv('vehicle.entryProtection'),
    entryInvulnMax: dv('vehicle.entryProtection'),
    flash: 0,
    hit: 0,
  };
  pl.x = ride.x;
  pl.y = ride.y;
  pl.r = 18;
  pl.fireT = 0;
  audio.play('board');
  spark(pl.x, pl.y, C.cyan, 25, 130);
  floatText(VEHICLE_STATS[ride.type].label + ' / ' + armor + ' ARMOR', pl.x, pl.y - 45, C.cyan, 1);
  updateHUD(true);
  return true;
}
export function leaveVehicleLocal(destroyed = false, pl = world.p) {
  if (!pl.vehicle || world.state.mode !== 'play') return false;
  const old = pl.vehicle;
  old.entryInvulnT = 0;
  pl.vehicle = null;
  pl.r = 10;
  pl.fireT = 0.16;
  pl.invuln = Math.max(pl.invuln, destroyed ? 2 : 1.5);
  if (destroyed) {
    decal(pl.x, pl.y, 1);
    explode(pl.x, pl.y, 46);
    hostLine('vehicleLost', true);
    floatText('EJECTED / KEEP MOVING', pl.x, pl.y - 40, C.cyan, 1);
  } else {
    world.abandonedRides.push({
      ...old,
      x: pl.x,
      y: pl.y,
      room: world.circuit.current,
      claimable: false,
      hp: 0,
      maxHp: 1,
    });
    spark(pl.x, pl.y, C.cyan, 12, 90);
    floatText('ON FOOT / TIMER RUNS', pl.x, pl.y - 32, C.cyan, 1);
    audio.play('click');
  }
  updateHUD(true);
  return true;
}
