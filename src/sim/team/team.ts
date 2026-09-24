// Team rules, the same for players on one machine or online: health scaling by team size (and rescaling when someone
// joins or leaves), team extra lives, claiming a teammate's spare life after 30 seconds of play, out players coming
// back when a life reaches them, continues, and the run ending shortly after the whole team is out. The revive at
// the next room's door is part of entry placement (sim/players).
import {aimAngle, clamp, dist, type InputFrame, type Vec} from '../../core/core-api.ts';
import {inputBlocked} from '../broadcast/broadcast.ts';
import {connectedPlayers, grantInvulnerability, isAlive, playerTag, safestSpot, teamSlot} from '../players/players.ts';
import {clampToRoom, movePlayer} from '../players/movement.ts';
import {DEATH_PAUSE} from '../players/player-damage.ts';
import {resetWeaponInventory} from '../weapons/weapons.ts';
import {notice, sound} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';
import {TEAM_KEYS} from './team-tuning.ts';

export const CONTINUE_SPOT: Vec = {x: 480, y: 408};
const CONTINUE_GAP = 38;
const RETURN_GRACE = 4;              // hit grace when a life comes back (claimed, won or continued)
const REJOIN_GRACE = 3;              // hit grace for a player whose connection comes back mid-run
const CONTINUE_SHIELD = 6;
const BOSS_CLEARANCE = 140;         // a continue never starts this close to the boss's edge

// Enemy and boss health scale with the number of connected players (Dev Mode can simulate a team in solo tests).
export function healthScale(s: Sim): number {
  const n = connectedPlayers(s).length;
  return n > 1 ? n : Math.max(1, tune(s, TEAM_KEYS.testHealthScale));
}

// True when nobody connected has a life left.
export function teamOut(s: Sim): boolean { return !s.w.players.some(p => p.connected && p.lives > 0); }

// The teammate a spare life comes from: alive with 2 or more lives, the most lives first, then the lowest slot.
export function lifeDonor(s: Sim, p: Player): Player | null {
  let donor: Player | null = null;
  for (const q of s.w.players) {
    if (q === p || !isAlive(q) || q.lives < 2) continue;
    if (!donor || q.lives > donor.lives) donor = q;
  }
  return donor;
}

// Seconds of play an out player still waits before claiming a spare life.
export function claimWait(s: Sim, p: Player): number {
  return p.outSince < 0 ? 0 : Math.max(0, tune(s, TEAM_KEYS.claimWait) - (s.w.t - p.outSince));
}

export function canClaimLife(s: Sim, p: Player): boolean {
  return !s.w.team.ended && s.w.phase !== 'transition' && p.connected && p.lives <= 0 && p.outSince >= 0 &&
    claimWait(s, p) <= 1e-7 && !!lifeDonor(s, p);
}

// What the revive panel shows: the wait, and who would give the life (-1 for nobody yet).
export function lifeClaimInfo(s: Sim, p: Player): {out: boolean; wait: number; donor: number; donorLives: number} {
  const donor = lifeDonor(s, p);
  return {out: p.connected && p.lives <= 0, wait: claimWait(s, p), donor: donor ? donor.pid : -1,
    donorLives: donor ? donor.lives : 0};
}

// An out player takes one life from the teammate with the most (the claimLife command, or the action press).
export function claimLife(s: Sim, p: Player): boolean {
  if (!canClaimLife(s, p)) return false;
  const donor = lifeDonor(s, p) as Player;
  donor.lives--;
  p.lives = 1;
  bringBack(p);
  notice(s, `${playerTag(p)} CLAIMED A SPARE LIFE FROM ${playerTag(donor)} / ${donor.lives} LEFT`);
  sound(s, 'power');
  return true;
}

// Every connected player gains lives (the team extra life at each $250,000). Out players start their return at once,
// so none of them stands for a step at the spot where they went down.
export function awardTeamLife(s: Sim, n = 1): void {
  for (const p of connectedPlayers(s)) {
    const wasOut = p.lives <= 0;
    p.lives += n;
    if (wasOut && p.lives > 0) bringBack(p);
  }
}

// A player who was out has a life again: a short return pause, then the usual respawn at the safest spot.
function bringBack(p: Player): void {
  p.outSince = -1;
  p.deadT = DEATH_PAUSE;
  p.invuln = Math.max(p.invuln, RETURN_GRACE);
  p.vehicle = null;
  p.r = 10;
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

// Runs once per step after everything else. Returns true when the run should end (the team has been out long enough).
export function stepTeam(s: Sim): boolean {
  rescaleHealth(s);
  for (const p of s.w.players) if (p.connected && p.lives > 0 && p.outSince >= 0) bringBack(p);
  const t = s.w.team;
  if (!teamOut(s)) { t.deathWait = 0; return false; }
  t.deathWait += s.dt;
  return t.deathWait >= tune(s, TEAM_KEYS.outDelay) - 1e-9;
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
// looms over it): full lives, 6 s of gold-star protection, a shield and a fresh spread gun; perk A keeps its stored
// wipes. The room may move or rescue the player too (safeSpot and continueRun hooks).
export function continuePlayer(s: Sim, p: Player, index: number, count: number): void {
  if (!p.connected) return;
  p.lives = s.w.config.lives;
  if (p.perk !== 'A') p.wipes = 0;
  p.wipeCD = 0;
  p.vehicle = null;
  p.r = 10;
  p.deadT = 0;
  p.outSince = -1;
  grantInvulnerability(s, p);
  p.invuln = RETURN_GRACE;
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
