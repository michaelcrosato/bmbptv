// Screen wipes (Bingos): Deep Pockets stores a Bingo pickup while its pocket is empty (Space sets it off), otherwise a
// pickup goes off at once. A wipe clears enemy shots and floor hazards, hits every enemy hard enough to defeat any
// ordinary one (the damage scales with the team, so co-op and solo agree), dents the House, and drops nothing.
// Retribution sets off a smaller one around its wearer whenever they lose HP.
import {dist, lineRef} from '../../core/core-api.ts';
import {say} from '../broadcast/broadcast.ts';
import {roomRecord} from '../circuit/circuit.ts';
import {damageBoss, damageEnemy} from '../combat/combat.ts';
import {isAlive, tellPlayer} from '../players/player-queries.ts';
import {healthScale} from '../team/team.ts';
import {caption, COLORS, explodeFx, flash, floatText, shake, sound} from '../world/fx.ts';
import {emit, tune, type Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';
import {bingoReach, hasPerk} from './perks.ts';
import {PERK_KEYS} from './perks-tuning.ts';
import {WIPE_RECORD_PHASES} from './perks.data.ts';

// How many Bingos this player can hold (0 without Deep Pockets in effect).
export function wipeCapacity(s: Sim, p: Player): number {
  return hasPerk(s, p, 'deepPockets') ? tune(s, PERK_KEYS.wipeCapacity) : 0;
}

// A wipe from the action press (the pocket) or from a Bingo pickup. Returns whether anything happened.
export function useWipe(s: Sim, p: Player, fromPickup: boolean): boolean {
  if (!isAlive(p) || s.w.phase === 'transition') return false;
  if (fromPickup) {
    const capacity = wipeCapacity(s, p);
    if (capacity > 0 && p.wipes < capacity) {
      p.wipes++;
      sound(s, 'power', p.pid);
      floatText(s, lineRef('perk.fx.wipe_stored'), p.x, p.y - 35, COLORS.cyan, 1.4);
      tellPlayer(s, p, lineRef('perk.fx.wipe_stored_caption'), 3);
      return true;
    }
    return detonateWipe(s, p);
  }
  if (!hasPerk(s, p, 'deepPockets') || p.wipes <= 0 || p.wipeCD > 0 || p.rollT > 0) return false;
  p.wipes--;
  return detonateWipe(s, p);
}

// The wipe itself, set off by this player.
export function detonateWipe(s: Sim, p: Player): boolean {
  const w = s.w;
  if (!isAlive(p) || w.phase === 'transition') return false;
  if (WIPE_RECORD_PHASES.includes(w.phase)) roomRecord(s).wipes++;
  p.stats.wipes++;
  p.wipeCD = tune(s, PERK_KEYS.wipeCooldown);
  for (const shot of w.shots) shot.dead = true;
  w.hazards.length = 0;
  emit(s, {k: 'fx', fx: 'wipe', x: p.x, y: p.y, color: COLORS.cyan});
  const damage = tune(s, PERK_KEYS.wipeDamage) * healthScale(s), list = w.enemies;
  for (let i = 0; i < list.length; i++) { // by index: enemies a wipe splits off are hit too
    const e = list[i];
    if (!e || e.dead) continue;
    e.spawn = 0;
    damageEnemy(s, e, damage, {noDrop: true, kind: 'nuke', owner: p.pid});
  }
  if (w.boss && !w.boss.dead && w.phase === 'boss') damageBoss(s, tune(s, PERK_KEYS.wipeBossDamage), p.pid);
  s.room?.wipe?.(s, p);
  p.invuln = Math.max(p.invuln, tune(s, PERK_KEYS.wipeProtection));
  flash(s, 0.2);
  shake(s, 10);
  sound(s, 'nuke');
  say(s, 'nuke', true);
  caption(s, lineRef('perk.fx.wipe_caption'), 3);
  floatText(s, lineRef('perk.fx.wipe'), p.x, p.y - 35, COLORS.cyan, 2);
  return true;
}

// How far Retribution's blast reaches: the tuned radius grown by Bingo Radius.
export function blastRadius(s: Sim, p: Player): number {
  return tune(s, PERK_KEYS.blastRadius) * bingoReach(s, p);
}

// Retribution: a Bingo around the player who just lost HP. Enemy shots and hazards inside it vanish, enemies inside
// take a Bingo's damage (no drops), the House a Bingo's dent. It is not a used wipe (no-wipe secrets still count).
export function retributionBlast(s: Sim, p: Player): void {
  const w = s.w, r = blastRadius(s, p), damage = tune(s, PERK_KEYS.wipeDamage) * healthScale(s);
  for (const shot of w.shots) if (dist(shot, p) <= r) shot.dead = true;
  // Marked done, not removed: a floor strike may be what hurt the player, mid-way through the hazards' own step.
  for (const h of w.hazards) if (dist(h, p) <= r + h.r) h.hit = true;
  const list = w.enemies;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!e || e.dead || dist(e, p) > r + e.r) continue;
    e.spawn = 0;
    damageEnemy(s, e, damage, {noDrop: true, kind: 'nuke', owner: p.pid});
  }
  const b = w.boss;
  if (b && !b.dead && w.phase === 'boss' && dist(b, p) <= r + b.r) {
    damageBoss(s, tune(s, PERK_KEYS.wipeBossDamage), p.pid);
  }
  explodeFx(s, p.x, p.y, r, COLORS.cyan, true);
  shake(s, 7);
  sound(s, 'nuke');
  floatText(s, lineRef('perk.fx.retribution'), p.x, p.y - 42, COLORS.cyan, 1.4);
}
