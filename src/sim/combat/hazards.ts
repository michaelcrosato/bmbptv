// Floor hazards that hurt players: air-strike marks, furnace blasts, boss marks. Each warns, then strikes once.
// OWNER: wave-1 agent "enemies-combat". The body below is the walking skeleton.
import {dist, keepWhere} from '../../core/core-api.ts';
import {hitPlayer, livingPlayers} from '../players/players.ts';
import {decal, explodeFx} from '../world/fx.ts';
import type {Sim} from '../world/sim-context.ts';

export function stepHazards(s: Sim): void {
  for (const h of s.w.hazards) {
    h.t -= s.dt;
    if (h.t > 0) continue;
    explodeFx(s, h.x, h.y, h.r, '#fc99a1');
    decal(s, h.x, h.y, 1);
    for (const p of livingPlayers(s)) if (dist(p, h) < h.r && p.vehicle?.type !== 'helicopter') hitPlayer(s, p);
  }
  keepWhere(s.w.hazards, h => h.t > 0);
}
