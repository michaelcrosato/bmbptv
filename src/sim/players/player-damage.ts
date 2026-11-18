// A player getting hit. Protection first (roll, hit grace, timed protection, god mode), then the real hit counts
// against the room's no-hit secret, then vehicle armour, then the shield, then the perks that take a hit (Sneaky's
// shield, full Adrenaline), then the room's own absorb hook (hit points, vitality), and only then Health: a hit costs
// 1 HP (2 in a Volatile Environment) and gives 3 seconds of protection (Retribution answers with a Bingo); at 0 HP the
// contestant goes down where they stand (the death blast, the chain reset and the hit freeze) until a teammate
// revives them.
import {dist, lineRef} from '../../core/core-api.ts';
import {inputBlocked, say} from '../broadcast/broadcast.ts';
import {roomRecord} from '../circuit/circuit.ts';
import {damageEnemy} from '../combat/combat.ts';
import {cardOn} from '../contestant/challenge-cards.ts';
import {CARD_RULES} from '../contestant/challenge-cards.data.ts';
import {footRadius, perkAbsorbs, showPlayer} from '../perks/perk-body.ts';
import {hasPerk, retributionBlast} from '../perks/perks.ts';
import {leaveVehicle} from '../vehicles/vehicles.ts';
import {resetWeaponInventory} from '../weapons/weapons.ts';
import {a11y, caption, COLORS, explodeFx, flash, floatText, notice, shake, sound, spark} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {Phase, Player} from '../world/world-types.ts';
import {isAlive, isTeamPlay, playerTag} from './player-queries.ts';
import {PLAYER_KEYS} from './players-tuning.ts';
import {isProtected} from './protection.ts';

const HIT_PHASES: readonly Phase[] = ['combat', 'boss', 'intro', 'bossIntro'];
export const DEATH_PAUSE = 0.85;     // seconds of the fall when a contestant goes down
const HIT_FREEZE = 0.12;             // the whole show pauses this long when a contestant goes down
const VEHICLE_GRACE = 0.6, SHIELD_GRACE = 1.2;
const SHIELD_BLAST = {r: 65, damage: 3}, DEATH_BLAST = {r: 90, damage: 20}, DEATH_CLEAR = 155;

// What a hit costs: 1 HP (vehicle armour too), doubled in a Volatile Environment.
export function hitCost(s: Sim): number { return cardOn(s, 'volatile') ? CARD_RULES.volatileDamage : 1; }

// A hit on a player (amount matters to rooms with hit points). Ignored when protected or outside fighting phases.
export function hitPlayer(s: Sim, p: Player, amount = 25): void {
  if (!isAlive(p) || amount <= 0 || s.w.config.kind === 'demo' || !HIT_PHASES.includes(s.w.phase)) return;
  if (isProtected(s, p) || inputBlocked(s)) return;
  const rec = roomRecord(s);
  if (!rec.cleared) rec.damageHits++;
  if (p.vehicle) { hitVehicle(s, p); return; }
  if (p.shield > 0) { breakShield(s, p); return; }
  if (perkAbsorbs(s, p)) return;
  if (s.room?.hitPlayer?.(s, p, amount * hitCost(s))) return;
  loseHealth(s, p, hitCost(s));
}

function hitVehicle(s: Sim, p: Player): void {
  const car = p.vehicle;
  if (!car) return;
  sound(s, 'hit');
  car.hit = 0.08;
  shake(s, 4);
  spark(s, p.x, p.y, COLORS.gold, 12, 150);
  car.hp -= hitCost(s);
  if (car.hp > 0) { p.invuln = VEHICLE_GRACE; return; }
  leaveVehicle(s, p, true);
}

// The shield takes the hit and pushes back: nearby enemies take a little damage (they drop nothing).
function breakShield(s: Sim, p: Player): void {
  p.shield = 0;
  p.invuln = SHIELD_GRACE;
  explodeFx(s, p.x, p.y, 48, COLORS.cyan, true);
  sound(s, 'shield');
  floatText(s, lineRef('player.shield_broken'), p.x, p.y - 28, COLORS.cyan, 1);
  for (const e of s.w.enemies) {
    if (!e.dead && dist(e, p) < SHIELD_BLAST.r) damageEnemy(s, e, SHIELD_BLAST.damage, {noDrop: true, owner: p.pid});
  }
}

// HP lost: the chain resets and the room reacts (its own armour refills, a rescue chain breaks); then either a
// moment of protection, or the contestant goes down.
export function loseHealth(s: Sim, p: Player, n: number): void {
  const t = s.w.team;
  p.hp = Math.max(0, p.hp - n);
  p.rollT = 0;
  t.chain = 0; t.mult = 1; t.chainT = 0;
  roomRecord(s).deaths++;      // HP lost here: the room's "no HP lost" secrets fail, as a lost life did
  s.room?.playerDeath?.(s, p);
  if (hasPerk(s, p, 'retribution')) retributionBlast(s, p);
  if (p.hp > 0) hurt(s, p, n);
  else goDown(s, p);
}

function hurt(s: Sim, p: Player, n: number): void {
  p.invuln = Math.max(p.invuln, tune(s, PLAYER_KEYS.hitInvuln));
  flash(s, 0.08);
  shake(s, 6);
  sound(s, 'hit');
  spark(s, p.x, p.y, COLORS.pink, 14, 140);
  floatText(s, lineRef('player.lose_hp', {hp: n}), p.x, p.y - 25, COLORS.pink, 1.4);
  a11y(s, lineRef('player.hit_a11y', {count: p.hp}), p.pid);
}

// Down at 0 HP: the body stays where it fell until a teammate revives it (sim/team), or the next room's door.
function goDown(s: Sim, p: Player): void {
  const t = s.w.team;
  p.savedInventory = null;     // going down in a perks-off room forfeits the extras put aside at its door
  p.invulnerabilityT = 0;
  p.reviveT = 0;
  p.deadT = DEATH_PAUSE;
  p.outSince = s.w.t;
  p.stats.deaths++;
  t.deathTotal++;
  resetWeaponInventory(s, p);
  p.vehicle = null;
  p.r = footRadius(s, p);
  showPlayer(s, p, false);
  t.freeze = HIT_FREEZE;
  deathShow(s, p);
  deathBlast(s, p);
}

function deathShow(s: Sim, p: Player): void {
  flash(s, 0.13);
  shake(s, 8);
  explodeFx(s, p.x, p.y, 45, '#a9f5cf', true);
  sound(s, 'death');
  say(s, 'death', true);
  floatText(s, lineRef('player.down'), p.x, p.y - 25, COLORS.pink, 2);
  if (isTeamPlay(s)) notice(s, lineRef('player.down_notice', {player: playerTag(p)}));
  else caption(s, lineRef('player.down_caption'), 4);
}

// Enemies close by take a heavy hit (no drops) and enemy shots near the player vanish.
function deathBlast(s: Sim, p: Player): void {
  for (const e of s.w.enemies) {
    if (!e.dead && dist(e, p) < DEATH_BLAST.r) damageEnemy(s, e, DEATH_BLAST.damage, {noDrop: true, owner: p.pid});
  }
  for (const shot of s.w.shots) if (dist(shot, p) <= DEATH_CLEAR) shot.dead = true;
}
