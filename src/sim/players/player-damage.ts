// A player getting hit. Protection first (roll, hit grace, timed protection, god mode), then the real hit counts
// against the room's no-hit secret, then vehicle armour, then the shield, then the room's own absorb hook (hit
// points, vitality), and only then a lost life: the death blast, the chain reset and the hit freeze.
import {dist} from '../../core/core-api.ts';
import {inputBlocked, say} from '../broadcast/broadcast.ts';
import {roomRecord} from '../circuit/circuit.ts';
import {damageEnemy} from '../combat/combat.ts';
import {leaveVehicle} from '../vehicles/vehicles.ts';
import {resetWeaponInventory} from '../weapons/weapons.ts';
import {caption, COLORS, explodeFx, flash, floatText, notice, shake, sound, spark} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {Phase, Player} from '../world/world-types.ts';
import {isAlive, isTeamPlay, playerTag} from './player-queries.ts';
import {PLAYER_KEYS} from './players-tuning.ts';
import {isProtected} from './protection.ts';

const HIT_PHASES: readonly Phase[] = ['combat', 'boss', 'intro', 'bossIntro'];
export const DEATH_PAUSE = 0.85;     // seconds of death animation before the respawn
const HIT_FREEZE = 0.12;             // the whole show pauses this long when a life is lost
const VEHICLE_GRACE = 0.6, SHIELD_GRACE = 1.2;
const SHIELD_BLAST = {r: 65, damage: 3}, DEATH_BLAST = {r: 90, damage: 20}, DEATH_CLEAR = 155;

// A hit on a player (amount matters to rooms with hit points). Ignored when protected or outside fighting phases.
export function hitPlayer(s: Sim, p: Player, amount = 25): void {
  if (!isAlive(p) || amount <= 0 || s.w.config.kind === 'demo' || !HIT_PHASES.includes(s.w.phase)) return;
  if (isProtected(s, p) || inputBlocked(s)) return;
  const rec = roomRecord(s);
  if (!rec.cleared) rec.damageHits++;
  if (p.vehicle) { hitVehicle(s, p); return; }
  if (p.shield > 0) { breakShield(s, p); return; }
  if (s.room?.hitPlayer?.(s, p, amount)) return;
  loseLife(s, p);
}

function hitVehicle(s: Sim, p: Player): void {
  const car = p.vehicle;
  if (!car) return;
  sound(s, 'hit');
  car.hit = 0.08;
  shake(s, 4);
  spark(s, p.x, p.y, COLORS.gold, 12, 150);
  car.hp--;
  if (car.hp > 0) { p.invuln = VEHICLE_GRACE; return; }
  leaveVehicle(s, p, true);
}

// The shield takes the hit and pushes back: nearby enemies take a little damage (they drop nothing).
function breakShield(s: Sim, p: Player): void {
  p.shield = 0;
  p.invuln = SHIELD_GRACE;
  explodeFx(s, p.x, p.y, 48, COLORS.cyan, true);
  sound(s, 'shield');
  floatText(s, 'SHIELD BROKEN', p.x, p.y - 28, COLORS.cyan, 1);
  for (const e of s.w.enemies) {
    if (!e.dead && dist(e, p) < SHIELD_BLAST.r) damageEnemy(s, e, SHIELD_BLAST.damage, {noDrop: true, owner: p.pid});
  }
}

// A life lost: everything a death resets, the blast that clears space, and the show's reaction.
export function loseLife(s: Sim, p: Player): void {
  const t = s.w.team;
  p.lives--;
  p.rollT = 0;
  p.savedInventory = null;     // dying in a perks-off room forfeits the inventory put aside at its door
  p.invulnerabilityT = 0;
  p.deadT = DEATH_PAUSE;
  p.invuln = tune(s, PLAYER_KEYS.respawnInvuln);
  p.stats.deaths++;
  t.deathTotal++;
  roomRecord(s).deaths++;
  resetWeaponInventory(s, p);
  t.chain = 0; t.mult = 1; t.chainT = 0;
  t.freeze = HIT_FREEZE;
  deathShow(s, p);
  deathBlast(s, p);
  s.room?.playerDeath?.(s, p);
  if (p.lives <= 0) {
    p.outSince = s.w.t;
    p.vehicle = null;
    p.r = 10;
  }
}

function deathShow(s: Sim, p: Player): void {
  flash(s, 0.13);
  shake(s, 8);
  explodeFx(s, p.x, p.y, 45, '#a9f5cf', true);
  sound(s, 'death');
  say(s, 'death', true);
  floatText(s, 'CONTESTANT DOWN', p.x, p.y - 25, COLORS.pink, 2);
  if (isTeamPlay(s)) {
    notice(s, `${playerTag(p)} DOWN / ${p.lives} ${p.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`);
  } else {
    caption(s, p.lives > 0 ? 'Walk it off. Your contract is not done yet.' : 'A brief pause for a new contestant.', 4);
  }
}

// Enemies close by take a heavy hit (no drops) and enemy shots near the player vanish.
function deathBlast(s: Sim, p: Player): void {
  for (const e of s.w.enemies) {
    if (!e.dead && dist(e, p) < DEATH_BLAST.r) damageEnemy(s, e, DEATH_BLAST.damage, {noDrop: true, owner: p.pid});
  }
  for (const shot of s.w.shots) if (dist(shot, p) <= DEATH_CLEAR) shot.dead = true;
}
