// Team rules, the same for players on one machine or online: health scaling by team size (and rescaling when someone
// joins or leaves), extra HP at each $250,000, reviving a downed teammate by standing over them, continues, and the
// run ending shortly after the whole team is down. Downed players also come back at the next room's door (entry
// placement, sim/players).
import {aimAngle, clamp, dist, dist2, lineRef, type InputFrame, type Vec} from '../../core/core-api.ts';
import {inputBlocked} from '../broadcast/broadcast.ts';
import {cardOn} from '../contestant/challenge-cards.ts';
import {CARD_RULES} from '../contestant/challenge-cards.data.ts';
import {connectedPlayers, grantInvulnerability, isAlive, playerTag, safestSpot, teamSlot} from '../players/players.ts';
import {clampToRoom, movePlayer} from '../players/movement.ts';
import {footRadius} from '../perks/perk-body.ts';
import {resetWeaponInventory} from '../weapons/weapons.ts';
import {COLORS, floatText, notice, sound, spark} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';
import {TEAM_KEYS} from './team-tuning.ts';

export const CONTINUE_SPOT: Vec = {x: 480, y: 408};
const CONTINUE_GAP = 38;
const REVIVE_GRACE = 3;              // protection for both after a revive
const REVIVE_REACH = 24;             // how close a teammate stands to count as standing over a downed one
const REJOIN_GRACE = 3;              // hit grace for a player whose connection comes back mid-run
const CONTINUE_SHIELD = 6;
const BOSS_CLEARANCE = 140;         // a continue never starts this close to the boss's edge

// Enemy and boss health scale with the number of connected players (Dev Mode can simulate a team in solo tests).
export function healthScale(s: Sim): number {
  const n = connectedPlayers(s).length;
  return n > 1 ? n : Math.max(1, tune(s, TEAM_KEYS.testHealthScale));
}

// True when nobody connected is still standing.
export function teamOut(s: Sim): boolean { return !s.w.players.some(p => p.connected && p.hp > 0); }

// Seconds a teammate stands over a downed contestant to revive them (halved by Down but Not Out).
export function reviveSeconds(s: Sim): number {
  return cardOn(s, 'downNotOut') ? CARD_RULES.reviveTime : tune(s, TEAM_KEYS.reviveTime);
}

// The HP a revived contestant comes back with: half their Health, rounded up.
export function reviveHealth(p: Player): number { return Math.max(1, Math.ceil(p.maxHp / 2)); }

// What the revive panel shows: down or not, the revive so far (0-1) and who is reviving.
export function reviveInfo(s: Sim, p: Player): {down: boolean; progress: number; helper: number} {
  const helper = p.hp <= 0 ? reviver(s, p) : null;
  return {down: p.connected && p.hp <= 0, progress: clamp(p.reviveT, 0, 1), helper: helper ? helper.pid : -1};
}

// The living teammate standing over a downed contestant (the nearest), or null.
function reviver(s: Sim, p: Player): Player | null {
  let best: Player | null = null, bestD2 = REVIVE_REACH * REVIVE_REACH;
  for (const q of s.w.players) {
    if (q === p || !isAlive(q)) continue;
    const d2 = dist2(q, p);
    if (d2 <= bestD2) { best = q; bestD2 = d2; }
  }
  return best;
}

// A downed contestant is back on their feet where they fell (a revive, or extra HP won by the team). Both the
// contestant and the teammate who revived them get a moment of protection.
export function revive(s: Sim, p: Player, helper: Player | null): void {
  p.hp = reviveHealth(p);
  p.reviveT = 0; p.outSince = -1; p.deadT = 0; p.r = footRadius(s, p);
  p.invuln = Math.max(p.invuln, REVIVE_GRACE);
  if (helper) helper.invuln = Math.max(helper.invuln, REVIVE_GRACE);
  spark(s, p.x, p.y, COLORS.gold, 22, 130);
  floatText(s, lineRef('team.revived'), p.x, p.y - 30, COLORS.gold, 1.4);
  sound(s, 'power');
  notice(s, helper ? lineRef('team.revived_by', {helper: playerTag(helper), player: playerTag(p)}) :
    lineRef('team.back', {player: playerTag(p)}));
}

// Each step: a teammate standing over a downed contestant fills their revive; nobody there drains it.
function stepRevives(s: Sim): void {
  if (s.w.phase === 'transition' || inputBlocked(s)) return;
  const rate = s.dt / reviveSeconds(s);
  for (const p of s.w.players) {
    if (!p.connected || p.hp > 0) continue;
    const helper = reviver(s, p);
    p.reviveT = helper ? p.reviveT + rate : Math.max(0, p.reviveT - rate);
    if (helper && p.reviveT >= 1 - 1e-9) revive(s, p, helper);
  }
}

// Extra HP for every connected player (at each $250,000, and the heart pickup for one player): +n HP, raising their
// Health when it is full; a downed contestant is revived instead.
export function awardTeamHealth(s: Sim, n = 1): void {
  for (const p of connectedPlayers(s)) gainHealth(s, p, n);
}
export function gainHealth(s: Sim, p: Player, n: number): void {
  if (p.hp <= 0) { revive(s, p, null); return; }
  p.hp += n;
  p.maxHp = Math.max(p.maxHp, p.hp);
}

// Healing (Healing Factor after a room): +n HP up to the contestant's Health; downed contestants wait.
export function healTeam(s: Sim, n: number): void {
  for (const p of connectedPlayers(s)) healPlayer(s, p, n);
}
export function healPlayer(s: Sim, p: Player, n: number): void {
  if (!p.connected || p.hp <= 0 || p.hp >= p.maxHp) return;
  p.hp = Math.min(p.maxHp, p.hp + n);
  floatText(s, lineRef('player.gain_hp', {hp: n}), p.x, p.y - 34, COLORS.pink, 1.2);
}

// Co-op: a player's connection came back mid-run (the join command). They play on where they stood, with a moment
// of hit grace, since enemies may have gathered around the empty spot.
export function rejoinPlayer(p: Player, name: string): void {
  p.connected = true;
  p.name = name;
  p.invuln = Math.max(p.invuln, REJOIN_GRACE);
}

// Co-op: one of a guest's frames, for movement only. A guest's prediction moves its own player with it at once, and
// the host applies it to the older frames of a catch-up step (the moves command, at the step's start; the newest frame
// is the step's own), so a guest whose frames arrive late and together loses no movement.
export function guestMove(s: Sim, p: Player, frame: InputFrame): void {
  p.aim = aimAngle(frame.aim);
  if (!isAlive(p) || s.w.phase === 'transition' || s.w.team.ended || inputBlocked(s)) return;
  p.rollT = Math.max(0, p.rollT - s.dt);   // the perk timers run just before movement
  p.stats.distance += movePlayer(s, p, frame);
}

// Runs once per step after everything else. Returns true when the run should end (the team has been down long enough).
export function stepTeam(s: Sim): boolean {
  rescaleHealth(s);
  stepRevives(s);
  stepCoherence(s);
  const t = s.w.team;
  if (!teamOut(s)) { t.deathWait = 0; return false; }
  t.deathWait += s.dt;
  return t.deathWait >= tune(s, TEAM_KEYS.outDelay) - 1e-9;
}

// Coherency: how many living teammates each living contestant has within range (the card's bonus, or its penalty
// at none).
function stepCoherence(s: Sim): void {
  if (!cardOn(s, 'coherency')) return;
  const r2 = CARD_RULES.coherenceRange * CARD_RULES.coherenceRange;
  for (const p of s.w.players) {
    p.coherence = isAlive(p) ? s.w.players.filter(q => q !== p && isAlive(q) && dist2(p, q) <= r2).length : 0;
  }
}

// When the team size changes, living enemies and the boss keep their share of health at the new scale. A unit
// without a base health works it out from its maximum and the scale it was made at.
function rescaleHealth(s: Sim): void {
  const t = s.w.team, scale = healthScale(s), old = t.healthScale;
  if (old === scale) return;
  t.healthScale = scale;
  if (old === 0) return;
  const boss = s.w.boss && !s.w.boss.dead ? [s.w.boss] : [];
  const units = [...s.w.enemies.filter(e => !e.dead && !e.claimable), ...boss];
  for (const u of units) {
    if (u.maxHp <= 0) continue;
    const base = u.baseHp > 0 ? u.baseHp : u.maxHp / (u.hpScale > 0 ? u.hpScale : old);
    const ratio = clamp(u.hp / u.maxHp, 0, 1);
    u.baseHp = base;
    u.maxHp = base * scale;
    u.hp = u.maxHp * ratio;
    u.hpScale = scale;
  }
}

// A continue for one player, slot `index` of `count` in a row at the continue spot (or the safest spot when the boss
// looms over it): full Health, 6 s of gold-star protection, a shield and a fresh spread gun; Deep Pockets keeps its
// stored Bingos. The room may move or rescue the player too (safeSpot and continueRun hooks).
export function continuePlayer(s: Sim, p: Player, index: number, count: number): void {
  if (!p.connected) return;
  p.hp = p.maxHp;
  p.reviveT = 0;
  if (!p.perks.includes('deepPockets')) p.wipes = 0;
  p.wipeCD = 0;
  p.vehicle = null;
  p.r = footRadius(s, p);
  p.deadT = 0;
  p.outSince = -1;
  grantInvulnerability(s, p);
  p.invuln = REVIVE_GRACE;
  p.shield = CONTINUE_SHIELD;
  resetWeaponInventory(s, p, 'spread');
  const b = s.w.boss, base = b && !b.dead && dist(b, CONTINUE_SPOT) < b.r + BOSS_CLEARANCE ? safestSpot(s)
    : CONTINUE_SPOT;
  const spot = teamSlot(base.x, base.y, index, count, CONTINUE_GAP);
  const safe = s.room?.safeSpot?.(s, p, spot) ?? spot;
  p.x = safe.x; p.y = safe.y;
  clampToRoom(p);
  s.room?.continueRun?.(s, p);
}

// A continue for the whole connected team, spread in a row (never on top of each other). Returns where each stands,
// so the caller can clear enemies around them.
export function continueTeam(s: Sim): Vec[] {
  const group = connectedPlayers(s);
  group.forEach((p, i) => continuePlayer(s, p, i, group.length));
  return group.map(p => ({x: p.x, y: p.y}));
}
