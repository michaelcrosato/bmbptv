// A defeated enemy: kill credit, the gold-star roll every enemy gets, then (unless its room takes over) the classic
// death: scorch mark, explosion or sparks, and what it drops.
import {ENEMY_SPARKS, MINE_RULES} from '../enemies/enemies.data.ts';
import {pickPrize, randomGunDrop, spawnPickup} from '../pickups/pickups.ts';
import {ENEMY_DROPS} from '../pickups/prizes.data.ts';
import {MONEY_KEYS, PICKUP_KEYS} from '../pickups/pickups-tuning.ts';
import {VEHICLE_RULES, VEHICLE_STATS} from '../vehicles/vehicles.data.ts';
import {decal, explodeFx, spark} from '../world/fx.ts';
import {rand, tune, type Sim} from '../world/sim-context.ts';
import {spawnFactor} from '../contestant/challenge-cards.ts';
import type {Enemy, VehicleType} from '../world/world-types.ts';
import {creditEnemy, isDemo, isVehicleType, isZombie} from './combat.ts';

export function killEnemy(s: Sim, e: Enemy, kind: string, owner: number, noDrop: boolean): void {
  e.dead = true;
  e.killedBy = kind;
  e.creditPid = owner;
  creditEnemy(s, e);
  // Enemies worth nothing (static hazards such as electrodes) never drop.
  const drops = !noDrop && !isDemo(s) && e.value > 0;
  const star = tune(s, PICKUP_KEYS.invulnerabilityDrop) * spawnFactor(s, 'invulnerability');
  if (drops && rand(s, 'drops') < star) spawnPickup(s, 'invulnerability', e.x, e.y);
  if (s.room?.enemyDeath?.(s, e, noDrop, kind, owner)) return;
  classicDeath(s, e);
  if (drops) dropLoot(s, e);
}

function classicDeath(s: Sim, e: Enemy): void {
  const vehicle = isVehicleType(e.type);
  decal(s, e.x, e.y, vehicle || e.type === 'mine' ? 1 : 0);
  if (vehicle) { explodeFx(s, e.x, e.y, VEHICLE_STATS[e.type as VehicleType].blast); return; }
  if (e.type === 'mine') { explodeFx(s, e.x, e.y, MINE_RULES.shotRadius, MINE_RULES.shotColor, true); return; }
  spark(s, e.x, e.y, deathColor(e.type), 8, 130);
  if (e.type === 'zbrute') spark(s, e.x, e.y, ENEMY_SPARKS.brute, 14, 150);
}

function deathColor(type: string): string {
  if (isZombie(type)) return ENEMY_SPARKS.deathZombie;
  if (type === 'runner') return ENEMY_SPARKS.deathRunner;
  return type === 'gunner' ? ENEMY_SPARKS.deathGunner : ENEMY_SPARKS.deathOther;
}

// Vehicles drop their gun (45%) or gold; everything else rolls the drop table once. Challenge Cards double the gun
// and Bingo shares of the table, or take them out (and a vehicle's gun turns to gold).
function dropLoot(s: Sim, e: Enemy): void {
  if (isVehicleType(e.type)) {
    const gun = VEHICLE_STATS[e.type as VehicleType].drop;
    const chance = VEHICLE_RULES.gunDropChance * spawnFactor(s, 'gun');
    spawnPickup(s, rand(s, 'drops') < chance ? gun : 'gold', e.x, e.y);
    return;
  }
  const roll = rand(s, 'drops');
  const row = dropTable(s).find(([cutoff]) => roll < cutoff);
  if (!row) return;
  const what = row[1];
  const type = what === 'gun' ? randomGunDrop(s) : what === 'prize' ? pickPrize(s) : what;
  spawnPickup(s, type, e.x, e.y);
}

// The drop table's cutoffs. Cash, gold and prizes use the Money tab values; guns and Bingos still use cards.
function dropTable(s: Sim): (readonly [number, string])[] {
  let before = 0, total = 0;
  return ENEMY_DROPS.map(([cutoff, what]) => {
    const base = cutoff - before;
    const share = what === 'cash' ? tune(s, MONEY_KEYS.cashDrop) :
      what === 'gold' ? tune(s, MONEY_KEYS.goldDrop) :
      what === 'prize' ? tune(s, MONEY_KEYS.prizeDrop) :
      base * (what === 'gun' ? spawnFactor(s, 'gun') : what === 'nuke' ? spawnFactor(s, 'nuke') : 1);
    before = cutoff;
    total += share;
    return [total, what] as const;
  });
}
