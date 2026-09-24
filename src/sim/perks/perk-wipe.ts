// Screen wipes: perk A's stored wipes (Space uses one) and wipe pickups, which are stored while the pocket has room and
// go off at once otherwise. A wipe clears enemy shots and floor hazards, hits every enemy hard enough to defeat any
// ordinary one (the damage scales with the team, so co-op and solo agree), dents the House, and drops nothing.
import {say} from '../broadcast/broadcast.ts';
import {roomRecord} from '../circuit/circuit.ts';
import {damageBoss, damageEnemy} from '../combat/combat.ts';
import {isAlive, tellPlayer} from '../players/player-queries.ts';
import {healthScale} from '../team/team.ts';
import {caption, COLORS, flash, floatText, shake, sound} from '../world/fx.ts';
import {emit, tune, type Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';
import {currentPerk} from './perks.ts';
import {PERK_KEYS} from './perks-tuning.ts';
import {PERK_TEXT, WIPE_RECORD_PHASES} from './perks.data.ts';

// How many wipes this player can hold (0 without perk A in effect).
export function wipeCapacity(s: Sim, p: Player): number {
  return currentPerk(s, p) === 'A' ? tune(s, PERK_KEYS.wipeCapacity) : 0;
}

// A wipe from the action press (perk A's pocket) or from a wipe pickup. Returns whether anything happened.
export function useWipe(s: Sim, p: Player, fromPickup: boolean): boolean {
  if (!isAlive(p) || s.w.phase === 'transition') return false;
  if (fromPickup) {
    const capacity = wipeCapacity(s, p);
    if (capacity > 0 && p.wipes < capacity) {
      p.wipes++;
      sound(s, 'power', p.pid);
      floatText(s, PERK_TEXT.wipeStored, p.x, p.y - 35, COLORS.cyan, 1.4);
      tellPlayer(s, p, PERK_TEXT.wipeStoredCaption, 3);
      return true;
    }
    return detonateWipe(s, p);
  }
  if (currentPerk(s, p) !== 'A' || p.wipes <= 0 || p.wipeCD > 0 || p.rollT > 0) return false;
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
  caption(s, PERK_TEXT.wipeCaption, 3);
  floatText(s, PERK_TEXT.wipe, p.x, p.y - 35, COLORS.cyan, 2);
  return true;
}
