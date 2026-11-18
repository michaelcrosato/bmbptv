// The perks that change the contestant's body: Gigantaur and Tiny Tim (size and hitbox; neither rides vehicles),
// Sneaky (unseen after standing still without shooting; a shield while unseen; shooting shows you again) and Rip and
// Tear (chained kills fill Adrenaline, which drains between kills; full, it absorbs a hit and empties).
import {lineRef, type LineRef} from '../../core/core-api.ts';
import {isAlive} from '../players/player-queries.ts';
import {healPlayer} from '../team/team.ts';
import {a11y, COLORS, explodeFx, floatText, sound} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';
import {hasPerk} from './perks.ts';
import {PERK_KEYS} from './perks-tuning.ts';

const FOOT_RADIUS = 10;               // a contestant on foot (vehicles.data footRadius)
const ABSORB_GRACE = 1.2;             // protection after a perk takes a hit, as after a shield breaks

// How big the contestant is on foot: Gigantaur 4 times, Tiny Tim a quarter (where perks work).
export function sizeScale(s: Sim, p: Player): number {
  if (hasPerk(s, p, 'gigantaur')) return tune(s, PERK_KEYS.giantScale);
  return hasPerk(s, p, 'tinyTim') ? tune(s, PERK_KEYS.tinyScale) : 1;
}
export function footRadius(s: Sim, p: Player): number { return FOOT_RADIUS * sizeScale(s, p); }

// Whether this contestant may get into a vehicle (the size perks cannot).
export function canRide(s: Sim, p: Player): boolean {
  return !hasPerk(s, p, 'gigantaur') && !hasPerk(s, p, 'tinyTim');
}

// Each step where perks work, before the player moves: Sneaky's stillness and Adrenaline's drain.
export function stepBody(s: Sim, p: Player): void {
  stepSneak(s, p);
  stepRage(s, p);
}

// Gigantaur: its wearer heals after every room cleared (up to their Health; a downed one waits).
export function giantsHeal(s: Sim): void {
  for (const p of s.w.players) if (hasPerk(s, p, 'gigantaur')) healPlayer(s, p, tune(s, PERK_KEYS.giantHeal));
}

// --- Sneaky ---

// Standing still (and not shooting) long enough hides the player, with a one-hit shield. Riding shows them.
function stepSneak(s: Sim, p: Player): void {
  if (!hasPerk(s, p, 'sneaky') || !isAlive(p) || p.vehicle) { showPlayer(s, p, false); return; }
  if (p.hidden) return;
  p.stillT = p.moving ? 0 : p.stillT + s.dt;
  if (p.stillT + 1e-9 < tune(s, PERK_KEYS.sneakStill)) return;
  p.hidden = true;
  p.hideGuard = true;
  floatText(s, lineRef('perk.fx.hidden'), p.x, p.y - 34, COLORS.cyan, 1);
  sound(s, 'shield', p.pid);
}

// Seen again (a shot, a ride, the perk off here): the unseen shield goes too. `loud`: say so.
export function showPlayer(s: Sim, p: Player, loud = true): void {
  p.stillT = 0;
  if (!p.hidden && !p.hideGuard) return;
  p.hidden = false;
  p.hideGuard = false;
  if (loud) floatText(s, lineRef('perk.fx.seen'), p.x, p.y - 34, COLORS.pink, 1);
}

// --- Rip and Tear ---

function stepRage(s: Sim, p: Player): void {
  if (!hasPerk(s, p, 'ripAndTear')) { p.adrenaline = 0; return; }
  p.adrenalineT += s.dt;
  if (p.adrenaline <= 0 || p.adrenalineT < tune(s, PERK_KEYS.rageGrace)) return;
  p.adrenaline = Math.max(0, p.adrenaline - tune(s, PERK_KEYS.rageDrain) * s.dt);
}

export function rageFull(s: Sim, p: Player): boolean {
  return hasPerk(s, p, 'ripAndTear') && p.adrenaline >= tune(s, PERK_KEYS.rageMax) - 1e-9;
}

// A kill credited to this player feeds their Adrenaline and restarts the drain's wait.
export function feedRage(s: Sim, p: Player): void {
  if (!hasPerk(s, p, 'ripAndTear')) return;
  const was = rageFull(s, p);
  p.adrenaline = Math.min(tune(s, PERK_KEYS.rageMax), p.adrenaline + tune(s, PERK_KEYS.rageKill));
  p.adrenalineT = 0;
  if (was || !rageFull(s, p) || !isAlive(p)) return;
  floatText(s, lineRef('perk.fx.rage'), p.x, p.y - 40, COLORS.pink, 1.2);
  a11y(s, lineRef('perk.fx.rage_a11y'), p.pid);
}

// --- Taking a hit ---

// A hit a perk takes instead of the contestant: Sneaky's shield while unseen (they stay unseen), then full Adrenaline.
// Returns whether the hit was absorbed.
export function perkAbsorbs(s: Sim, p: Player): boolean {
  if (p.hidden && p.hideGuard && hasPerk(s, p, 'sneaky')) {
    p.hideGuard = false;
    absorbed(s, p, lineRef('perk.fx.guard'), COLORS.cyan);
    return true;
  }
  if (!rageFull(s, p)) return false;
  p.adrenaline = 0;
  absorbed(s, p, lineRef('perk.fx.rage_spent'), COLORS.pink);
  return true;
}

function absorbed(s: Sim, p: Player, text: LineRef, color: string): void {
  p.invuln = Math.max(p.invuln, ABSORB_GRACE);
  explodeFx(s, p.x, p.y, 40 * Math.max(1, sizeScale(s, p)), color, true);
  sound(s, 'shield');
  floatText(s, text, p.x, p.y - 28, color, 1);
}
