// The perk actions besides the wipe: Two-Gun Act's throw and swap (B), Pull (C) and the Tactical Roll (H).
import {atan2, cos, dist, len, moveVector, sin} from '../../core/core-api.ts';
import {addBullet} from '../bullets/bullets.ts';
import {collect, pickupRange} from '../pickups/pickups.ts';
import {PICKUP_REACH} from '../pickups/prizes.data.ts';
import {isAlive, tellPlayer} from '../players/player-queries.ts';
import {equipReserve, playerPower, weaponColor} from '../weapons/weapons.ts';
import {COLORS, floatText, sound, spark} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';
import {PERK_KEYS} from './perks-tuning.ts';
import {PERK_TEXT, ROLL_PHASES, THROW_PHASES} from './perks.data.ts';

const THROWN_RADIUS = 10, SWAP_PAUSE = 0.12, ROLL_STICK = 0.1;

// Two-Gun Act: the equipped special flies along the aim as a heavy thrown gun, and the reserve comes out.
export function throwAndSwap(s: Sim, p: Player): boolean {
  if (!p.storedWeapon || p.vehicle || !isAlive(p) || !THROW_PHASES.includes(s.w.phase)) return false;
  const a = p.aim, speed = tune(s, PERK_KEYS.throwSpeed);
  addBullet(s, {owner: p.pid, x: p.x, y: p.y, vx: cos(a) * speed, vy: sin(a) * speed, angle: a, type: 'tossed',
    weapon: p.weapon, t: tune(s, PERK_KEYS.throwLife), r: THROWN_RADIUS,
    damage: tune(s, PERK_KEYS.throwDamage) * playerPower(s, p)});
  equipReserve(s, p);
  p.fireT = SWAP_PAUSE;
  sound(s, 'power', p.pid);
  floatText(s, PERK_TEXT.throwSwap, p.x, p.y - 33, weaponColor(p.weapon), 1.2);
  return true;
}

// How far Pull reaches: as far past this player's magnet as the tuned range (71.25) is past the plain 55-unit magnet,
// about 30% farther. So PULL RANGE gifts, the prize rooms' wider magnet and the Dev magnet grow it too, and it always
// reaches beyond what the magnet already draws in (the legacy fixed 71.25 fell behind after one tier-2 gift).
export function pullReach(s: Sim, p: Player): number {
  return tune(s, PERK_KEYS.pullRange) * pickupRange(s, p) / PICKUP_REACH.base;
}

// Pull: every item in reach is collected at once, then a cooldown.
export function pullItems(s: Sim, p: Player): boolean {
  if (p.pullCD > 0 || !isAlive(p) || s.w.phase === 'transition') return false;
  p.pullT = tune(s, PERK_KEYS.pullFlash);
  p.pullCD = tune(s, PERK_KEYS.pullCooldown);
  p.pullReadyT = 0;
  const range = pullReach(s, p);
  p.pullReach = range;
  let pulled = 0;
  for (const item of s.w.pickups) {
    if (item.collected || item.t <= 0 || (item.owner >= 0 && item.owner !== p.pid)) continue;
    if (dist(item, p) > range || s.room?.canCollect?.(s, p, item) === false) continue;
    spark(s, item.x, item.y, COLORS.cyan, 4, 70);
    item.x = p.x;
    item.y = p.y;
    collect(s, p, item);
    if (item.collected) pulled++;
  }
  sound(s, 'power', p.pid);
  floatText(s, pulled ? PERK_TEXT.pullCount + pulled : PERK_TEXT.pull, p.x, p.y - 32, COLORS.cyan, 1.05);
  tellPlayer(s, p, pulled ? pulled + (pulled === 1 ? PERK_TEXT.pulledOne : PERK_TEXT.pulledMany)
    : PERK_TEXT.pullNothing, 1.8);
  return true;
}

// Tactical Roll: along the movement stick, or the aim when standing still. Movement does the rest (sim/players).
export function startRoll(s: Sim, p: Player): boolean {
  if (p.vehicle || p.rollCD > 0 || p.rollT > 0 || !isAlive(p) || !ROLL_PHASES.includes(s.w.phase)) return false;
  const v = moveVector(p.input);
  p.rollAim = len(v.x, v.y) > ROLL_STICK ? atan2(v.y, v.x) : p.aim;
  p.rollT = tune(s, PERK_KEYS.rollTime);
  p.rollCD = tune(s, PERK_KEYS.rollCooldown);
  sound(s, 'click', p.pid);
  return true;
}
