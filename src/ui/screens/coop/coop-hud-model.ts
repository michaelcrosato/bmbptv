// What the co-op HUD shows, worked out from the World the player sees: the team strip (each connected player's lives,
// or OUT, and the round trip to a guest), the line over it (who stands in which open exit, who is holding the doors,
// or that the friends have gone), and the revive panel for a local player who is out or on the way back.
import {money} from '../../../core/core-api.ts';
import {lifeClaimInfo, portalAt, type Player, type Sim} from '../../../sim/sim-api.ts';

export interface CoopMate { pid: number; tag: string; lives: number; out: boolean; you: boolean; ping: string }

export interface CoopRevive {
  title: string;
  info: string;
  timer: string;                 // empty while returning
  button: string;                // empty while returning: no button
  canClaim: boolean;
}

export interface CoopHudModel { mates: CoopMate[]; line: string; revive: CoopRevive | null }

export const COOP_HUD_TEXT = {
  alone: 'FRIENDS DISCONNECTED / 1× ENEMY HP',
  sameDoor: 'ALL SURVIVORS USE THE SAME DOOR',
  holding: 'THE DOORS WAIT FOR THE WHOLE TEAM',
  returning: 'You get 6 seconds of protection when you return.',
  waitDonor: 'Waiting for a living teammate with 2 or more lives.',
  claimAny: 'CLAIM A SPARE LIFE · SPACE',
} as const;

const SIDES = ['NORTH', 'EAST', 'SOUTH', 'WEST'];
const tag = (pid: number): string => `P${pid + 1}`;

// Pings by pid (round trip in ms, from the lobby's seats); the host's own seat has none.
function mates(s: Sim, me: number, pings: ReadonlyMap<number, number>): CoopMate[] {
  return s.w.players.filter(p => p.connected).map(p => {
    const ping = pings.get(p.pid) ?? -1;
    return {pid: p.pid, tag: tag(p.pid), lives: Math.max(0, p.lives), out: p.lives <= 0, you: p.pid === me,
      ping: ping >= 0 ? `${ping}ms` : ''};
  });
}

// The busiest open exit and how many of the living team stand in it; a teammate on the way back holds the doors.
function doorLine(s: Sim): string {
  if (!s.w.circuit.portals.length || s.w.phase === 'transition') return '';
  const team = s.w.players.filter(p => p.connected && p.lives > 0), at = new Map<number, number>();
  for (const p of team) {
    const door = p.deadT > 0 ? null : portalAt(s, p);
    if (door) at.set(door.side, (at.get(door.side) ?? 0) + 1);
  }
  if (!at.size) return '';
  const back = team.find(p => p.deadT > 0);
  if (back) return `${tag(back.pid)} IS ON THE WAY BACK / ${COOP_HUD_TEXT.holding}`;
  const [side, n] = [...at].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] as [number, number];
  return `${n}/${team.length} AT THE ${SIDES[side]} EXIT / ${COOP_HUD_TEXT.sameDoor}`;
}

function revive(s: Sim, p: Player): CoopRevive | null {
  if (!p.connected) return null;
  if (p.lives > 0) {
    if (p.deadT <= 0) return null;
    return {title: `RETURNING IN ${p.deadT.toFixed(1)}s`, info: COOP_HUD_TEXT.returning, timer: '', button: '',
      canClaim: false};
  }
  const c = lifeClaimInfo(s, p), ready = c.wait <= 1e-7, donor = c.donor >= 0;
  const timer = !ready ? `Spare-life claim unlocks in ${Math.ceil(c.wait)}s of play. A teammate must have 2 or more ` +
    'lives.' : donor ? `${tag(c.donor)} has ${c.donorLives} lives. Claim one; they always keep at least one.` :
    COOP_HUD_TEXT.waitDonor;
  return {title: 'OUT OF LIVES', timer,
    info: `You revive when the team enters the next room or reaches ${money(s.w.team.extraAt)} for an extra life.`,
    button: ready && donor ? `CLAIM ${tag(c.donor)}'S SPARE LIFE · SPACE` : COOP_HUD_TEXT.claimAny,
    canClaim: ready && donor && p.outSince >= 0 && !s.w.team.ended && s.w.phase !== 'transition'};
}

// The HUD for a co-op run (null for any other run).
export function coopHudModel(s: Sim, me: number, pings: ReadonlyMap<number, number>): CoopHudModel | null {
  if (!s.w.config.online) return null;
  const list = mates(s, me, pings), local = s.w.players[me];
  const alone = list.length === 1 && !(local && local.lives <= 0) ? COOP_HUD_TEXT.alone : '';
  return {mates: list, line: doorLine(s) || alone, revive: local ? revive(s, local) : null};
}
