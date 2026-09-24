// Team rules, the same for players on one machine or online: health scaling by team size, claiming a teammate's
// spare life after 30 seconds, the team-out timer, revives at the next room, and continues.
// OWNER: wave-1 agent "players-weapons". The bodies below are the walking skeleton.
import type {Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';

// Enemy and boss health scale with the number of connected players.
export function healthScale(s: Sim): number {
  return Math.max(1, s.w.players.filter(p => p.connected).length);
}

// True when nobody connected has lives left.
export function teamOut(s: Sim): boolean { return !s.w.players.some(p => p.connected && p.lives > 0); }

export function claimLife(_s: Sim, _p: Player): boolean { return false; }

// Runs once per step after everyone else: ends the run 1.1 s after the whole team is out.
export function stepTeam(s: Sim): boolean {
  const t = s.w.team;
  if (!teamOut(s)) { t.deathWait = 0; return false; }
  t.deathWait += s.dt;
  return t.deathWait >= 1.1;
}
