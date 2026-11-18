// Damage and credit: hurting enemies and the boss, splash damage, setting enemies alight, kill credit, score, the
// kill chain and its cash multiplier, and extra HP from score. What defeated enemies leave behind is in
// enemy-death.ts; boardable vehicles in sim/vehicles.
import {dist, dist2, lineRef} from '../../core/core-api.ts';
import {streakLine} from '../broadcast/broadcast.ts';
import {roomRecord} from '../circuit/circuit.ts';
import {ENEMY_SPARKS, ENEMY_SPAWN, VEHICLE_ENEMIES, ZOMBIE_ENEMIES} from '../enemies/enemies.data.ts';
import {rollClaim} from '../vehicles/vehicles.ts';
import {caption, COLORS, explodeFx, floatText, sound, spark} from '../world/fx.ts';
import {emit, tune, type Sim} from '../world/sim-context.ts';
import {EXTRA_LIFE_SCORE} from '../world/world-new.ts';
import {cardOn} from '../contestant/challenge-cards.ts';
import {CARD_RULES} from '../contestant/challenge-cards.data.ts';
import {awardTeamHealth} from '../team/team.ts';
import {feedRage} from '../perks/perk-body.ts';
import {bonusFactor} from '../rewards/rewards.ts';
import type {DamageOpts} from '../sim-types.ts';
import type {Enemy, Player} from '../world/world-types.ts';
import {COMBAT_KEYS} from './combat-tuning.ts';
import {killEnemy} from './enemy-death.ts';

export const BURN_TICK = 0.2;          // burn damage lands every 0.2 s, burnDmg / 5 each time
const HIT_FLASH = 0.08;

export const isDemo = (s: Sim): boolean => s.w.config.kind === 'demo';
export const isZombie = (type: string): boolean => (ZOMBIE_ENEMIES as readonly string[]).includes(type);
export const isVehicleType = (type: string): boolean => (VEHICLE_ENEMIES as readonly string[]).includes(type);

// Hurt an enemy. Kinds: 'normal', 'fire' (flames and burns: 1.5x on zombies), 'nuke' (wipes: reaches enemies still
// fading in), or a room's own kind. Dead enemies, boardable wrecks and enemies in their first 0.21 s are untouched.
export function damageEnemy(s: Sim, e: Enemy, dmg: number, opts: DamageOpts = {}): void {
  const kind = opts.kind ?? 'normal', owner = opts.owner ?? 0;
  if (!(dmg > 0) || !Number.isFinite(dmg) || e.dead || e.claimable) return;
  if (e.spawn > ENEMY_SPAWN.immune && kind !== 'nuke') return;
  let amount = dmg;
  if (s.room?.damageEnemy) {
    const filtered = s.room.damageEnemy(s, e, dmg, kind, owner);
    if (filtered === null) return;
    amount = filtered;
  }
  if (kind === 'fire' && isZombie(e.type)) amount *= 1.5;
  if (!(amount > 0)) return;
  emit(s, {k: 'fx', fx: 'damage', x: e.x, y: e.y, r: e.r, amount: Math.min(Math.max(0, e.hp), amount), shield: false});
  e.hp -= amount;
  e.hit = HIT_FLASH;
  e.creditPid = owner;
  sound(s, 'hit');
  // Every landed hit sparks, unless the room draws its own (neon rooms look different).
  if (!s.room?.hitFx?.(s, e)) spark(s, e.x, e.y - 5, hitColor(e.type), 3, 70);
  if (!opts.tick && kind !== 'nuke') droppedCash(s, e, owner);
  if (e.hp > 0) { rollClaim(s, e); return; }
  killEnemy(s, e, kind, owner, !!opts.noDrop);
}

// You Dropped Something: every hit shakes a little cash loose (worth more with the Prize Bonus).
function droppedCash(s: Sim, e: Enemy, owner: number): void {
  const p = s.w.players[owner];
  if (!p || !cardOn(s, 'droppedSomething')) return;
  addScore(s, Math.round(CARD_RULES.dropCash * bonusFactor(s, p, 'prize')), owner);
  spark(s, e.x, e.y - 8, COLORS.gold, 1, 40);
}

function hitColor(type: string): string {
  if (isVehicleType(type)) return ENEMY_SPARKS.hitVehicle;
  return isZombie(type) ? ENEMY_SPARKS.hitZombie : ENEMY_SPARKS.hitOther;
}

// The House (or any room's big boss) takes damage through its room, which owns phases and hit points.
export function damageBoss(s: Sim, dmg: number, owner: number): void {
  if (!Number.isFinite(dmg) || dmg <= 0) return;
  s.room?.damageBoss?.(s, dmg, owner);
}

// Set an enemy alight: it takes dps damage per second, in 0.2 s ticks, for `seconds` (so a 1 s burn deals exactly
// dps). A stronger flame takes over the burn and its credit; a burn that runs out forgets its strength, so the next
// flame starts fresh.
export function igniteEnemy(_s: Sim, e: Enemy, seconds: number, dps: number, owner: number): void {
  if (e.dead || e.claimable || e.spawn > ENEMY_SPAWN.immune || !(seconds > 0) || !(dps > 0)) return;
  if (e.burnT <= 0) e.burnTick = BURN_TICK;
  e.burnT = Math.max(e.burnT, seconds);
  if (dps >= e.burnDmg) { e.burnDmg = dps; e.burnOwner = owner; }
}

// Count a kill (or a boarded or scrapped vehicle) once: team and player counters, the chain and its multiplier,
// the killer's Adrenaline (Rip and Tear), the room's record counters, score, and a host quip every 11th kill.
export function creditEnemy(s: Sim, e: Enemy): void {
  if (e.credited) return;
  e.credited = true;
  const w = s.w, t = w.team, demo = isDemo(s);
  t.kills++;
  t.chain++;
  t.chainT = tune(s, COMBAT_KEYS.chainWindow);
  const killer = w.players[e.creditPid];
  if (killer && !e.claimable) { killer.stats.kills++; feedRage(s, killer); } // boarding scores, but is no takedown
  for (const q of w.players) if (q.connected) q.stats.bestChain = Math.max(q.stats.bestChain, t.chain);
  if (!demo) bumpRoomRecord(s, e);
  const old = t.mult;
  t.mult = Math.min(tune(s, COMBAT_KEYS.maxMultiplier), 1 + Math.floor(t.chain / tune(s, COMBAT_KEYS.chainStep)));
  if (t.mult !== old && !demo) {
    const at = killer ?? w.players[0];
    if (at) floatText(s, lineRef('combat.multiplier', {mult: t.mult}), at.x, at.y - 44, COLORS.gold, 2);
    sound(s, 'cash');
  }
  addScore(s, e.value * t.mult, e.creditPid);
  if (!demo && t.kills % 11 === 0) streakLine(s, e.type);
}

function bumpRoomRecord(s: Sim, e: Enemy): void {
  const rec = roomRecord(s);
  rec.kills++;
  rec.chain = Math.max(rec.chain, s.w.team.chain);
  if (isVehicleType(e.type)) rec.vehicles++;
  if (e.type === 'helicopter') rec.air++;
  if (isZombie(e.type) && e.killedBy === 'fire') rec.fire++;
}

// Add winnings for a player (pid -1: the team; the team shares one score). Every $250,000 ($500,000 for a Tough
// Crowd) gives every connected player 1 extra HP (a downed player is revived).
export function addScore(s: Sim, n: number, pid = 0): void {
  if (isDemo(s) || !Number.isFinite(n)) return;
  const t = s.w.team, amount = Math.round(n);
  t.score += amount;
  roomRecord(s).score += amount;
  const p = s.w.players[pid];
  if (p) p.stats.cash += amount;
  while (t.score >= t.extraAt) {
    t.extraAt += EXTRA_LIFE_SCORE * (cardOn(s, 'toughCrowd') ? CARD_RULES.extraHpScore : 1);
    extraLife(s, p);
  }
}

function extraLife(s: Sim, scorer: Player | undefined): void {
  awardTeamHealth(s, 1);
  const at = scorer && scorer.hp > 0 ? scorer : s.w.players.find(q => q.connected && q.hp > 0);
  if (at) floatText(s, lineRef('player.gain_hp', {hp: 1}), at.x, at.y - 38, COLORS.pink, 2);
  sound(s, 'power');
  caption(s, lineRef('combat.extra_health'), 4);
  emit(s, {k: 'run', what: 'extraLife', pid: at?.pid ?? 0});
}

// Area damage around (x, y) from a player's blast: every enemy within r + its radius and the boss within r + its
// radius take the full damage (no falloff). Blasts never hurt players. The room may take over.
export function splash(s: Sim, x: number, y: number, r: number, dmg: number, owner: number): void {
  if (s.room?.splash?.(s, x, y, r, dmg, owner)) return;
  explodeFx(s, x, y, r);
  const at = {x, y}, list = s.w.enemies, n = list.length;
  for (let i = 0; i < n; i++) {
    const e = list[i] as Enemy, reach = r + e.r;
    if (!e.dead && dist2(e, at) < reach * reach) damageEnemy(s, e, dmg, {owner});
  }
  const boss = s.w.boss;
  if (boss && !boss.dead && dist(boss, at) < r + boss.r) damageBoss(s, dmg, owner);
}
