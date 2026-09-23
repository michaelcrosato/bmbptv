import { BOUNDS, C } from '../core/constants.js';
import { clamp } from '../core/math.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { audio } from '../audio/audio.js';
import { recordBump } from '../game/280-records.js';
import { dv } from '../game/415-dev-tools-b.js';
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
