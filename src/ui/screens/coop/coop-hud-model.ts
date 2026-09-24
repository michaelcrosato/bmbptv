// What the co-op HUD shows, worked out from the World the player sees: the team strip (each connected player's HP,
// or DOWN, and the round trip to a guest), the line over it (who stands in which open exit, or that the friends have
// gone), and the revive panel for a local player who is down.
import {money} from '../../../core/core-api.ts';
import {portalAt, reviveInfo, reviveSeconds, type Player, type Sim} from '../../../sim/sim-api.ts';

export interface CoopMate { pid: number; tag: string; hp: number; out: boolean; you: boolean; ping: string }

export interface CoopRevive {
  title: string;
  info: string;
  timer: string;                 // the revive so far, or who can help
}

export interface CoopHudModel { mates: CoopMate[]; line: string; revive: CoopRevive | null }

export const COOP_HUD_TEXT = {
  alone: 'FRIENDS DISCONNECTED / 1× ENEMY HP',
  sameDoor: 'ALL SURVIVORS USE THE SAME DOOR',
  waiting: 'Waiting for a teammate to stand over you.',
} as const;

const SIDES = ['NORTH', 'EAST', 'SOUTH', 'WEST'];
const tag = (pid: number): string => `P${pid + 1}`;

// Pings by pid (round trip in ms, from the lobby's seats); the host's own seat has none.
function mates(s: Sim, me: number, pings: ReadonlyMap<number, number>): CoopMate[] {
  return s.w.players.filter(p => p.connected).map(p => {
    const ping = pings.get(p.pid) ?? -1;
    return {pid: p.pid, tag: tag(p.pid), hp: Math.max(0, p.hp), out: p.hp <= 0, you: p.pid === me,
      ping: ping >= 0 ? `${ping}ms` : ''};
  });
}

// The busiest open exit and how many of the living team stand in it.
function doorLine(s: Sim): string {
  if (!s.w.circuit.portals.length || s.w.phase === 'transition') return '';
  const team = s.w.players.filter(p => p.connected && p.hp > 0), at = new Map<number, number>();
  for (const p of team) {
    const door = portalAt(s, p);
    if (door) at.set(door.side, (at.get(door.side) ?? 0) + 1);
  }
  if (!at.size) return '';
  const [side, n] = [...at].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] as [number, number];
  return `${n}/${team.length} AT THE ${SIDES[side]} EXIT / ${COOP_HUD_TEXT.sameDoor}`;
}

// A downed local player: who is reviving them and how far along, and the other ways back.
function revive(s: Sim, p: Player): CoopRevive | null {
  const r = reviveInfo(s, p);
  if (!r.down) return null;
  const timer = r.helper >= 0 ? `${tag(r.helper)} IS REVIVING YOU: ${Math.floor(r.progress * 100)}%` :
    r.progress > 0 ? `REVIVE ${Math.floor(r.progress * 100)}% (FADING)` : COOP_HUD_TEXT.waiting;
  return {title: 'YOU ARE DOWN', timer,
    info: `A teammate who stands over you for ${reviveSeconds(s)} s revives you. You also come back at the next ` +
      `room's door, or when the team reaches ${money(s.w.team.extraAt)} for extra HP.`};
}

// The HUD for a co-op run (null for any other run).
export function coopHudModel(s: Sim, me: number, pings: ReadonlyMap<number, number>): CoopHudModel | null {
  if (!s.w.config.online) return null;
  const list = mates(s, me, pings), local = s.w.players[me];
  const alone = list.length === 1 && !(local && local.hp <= 0) ? COOP_HUD_TEXT.alone : '';
  return {mates: list, line: doorLine(s) || alone, revive: local ? revive(s, local) : null};
}
