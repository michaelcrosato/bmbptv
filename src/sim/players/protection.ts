// Protection: the short hit grace (invuln), pickup invulnerability, vehicle entry protection and the shield. One
// question, isProtected, answers "can this player be hurt now?" for every source of damage.
import {lineRef} from '../../core/core-api.ts';
import {a11y, COLORS, floatText, sound} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';
import {PLAYER_KEYS, PROTECTION_KEYS} from './players-tuning.ts';

const SNAP = 1e-7;

// The longer of pickup invulnerability and vehicle entry protection.
export function timedProtection(p: Player): number {
  return Math.max(p.invulnerabilityT, p.vehicle?.entryInvulnT ?? 0);
}

// True while nothing can hurt the player: rolling, hit grace, timed protection or Dev Mode's god switch.
export function isProtected(s: Sim, p: Player): boolean {
  return p.rollT > 0 || p.invuln > 0 || timedProtection(p) > 0 || tune(s, PLAYER_KEYS.god) || watching(s);
}

// An editor test in "Watch spawns" or "Inspect start" mode: the player only watches and can't be hurt.
function watching(s: Sim): boolean {
  const room = s.w.config.editorRoom as {watch?: unknown} | null;
  return s.w.config.kind === 'editor' && room?.watch === true;
}

// Gold-star protection (pickup, continue, the door's revive). A second grant resets the time; it never adds.
export function grantInvulnerability(s: Sim, p: Player, seconds?: number): void {
  const duration = seconds ?? tune(s, PROTECTION_KEYS.invulnerabilitySeconds);
  p.invulnerabilityT = Math.max(p.invulnerabilityT, duration);
  p.invulnerabilityMax = Math.max(p.invulnerabilityT, duration, 0.001);
}

// Every protection timer counts down once per step (the first thing a player's step does).
export function stepProtection(s: Sim, p: Player): void {
  const dt = s.dt, before = p.invulnerabilityT, left = before - dt;
  p.invulnerabilityT = left > SNAP ? left : 0;
  if (p.vehicle) {
    const entry = p.vehicle.entryInvulnT - dt;
    p.vehicle.entryInvulnT = entry > SNAP ? entry : 0;
  }
  p.fireT = Math.max(0, p.fireT - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.shield = Math.max(0, p.shield - dt);
  if (before > 0 && p.invulnerabilityT === 0 && p.hp > 0) {
    floatText(s, lineRef('player.invulnerability_ended'), p.x, p.y - 42, COLORS.gold, 1);
    sound(s, 'shield', p.pid);
    a11y(s, lineRef('player.invulnerability_ended_a11y'), p.pid);
  }
}
