// Small questions about players that every slice asks, and telling one player something.
import {minBy} from '../../core/core-api.ts';
import {caption, notice} from '../world/fx.ts';
import type {Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';

// Connected, with a life left, and not in the death pause.
export function isAlive(p: Player): boolean { return p.connected && p.lives > 0 && p.deadT <= 0; }
export function livingPlayers(s: Sim): Player[] { return s.w.players.filter(isAlive); }
export function connectedPlayers(s: Sim): Player[] { return s.w.players.filter(p => p.connected); }
export function nearestLiving(s: Sim, x: number, y: number): Player | undefined {
  return minBy(livingPlayers(s), p => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y));
}

// More than one contestant is connected: personal messages go to that player instead of the shared caption.
export function isTeamPlay(s: Sim): boolean { return connectedPlayers(s).length > 1; }

// A message meant for one player: the caption when playing alone, that player's notice in a team.
export function tellPlayer(s: Sim, p: Player, text: string, duration = 3): void {
  if (isTeamPlay(s)) notice(s, text, p.pid);
  else caption(s, text, duration);
}

// "P2" for pid 1.
export function playerTag(p: Player): string { return `P${p.pid + 1}`; }
