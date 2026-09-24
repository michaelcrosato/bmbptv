// Applying one checked command at the start of a step (step order, stage 1).
import {chooseGift} from '../rewards/rewards.ts';
import {claimLife, guestMove, rejoinPlayer} from '../team/team.ts';
import {continueRun} from '../run/run.ts';
import type {Command} from '../commands.ts';
import type {Sim} from '../world/sim-context.ts';
import {applyDevCommand} from './dev-commands.ts';
import {showReady} from '../broadcast/broadcast.ts';

export function applyCommand(s: Sim, c: Command): void {
  const p = 'pid' in c ? s.w.players[c.pid] : undefined;
  switch (c.c) {
    case 'continue': continueRun(s); return;
    case 'claimLife': if (p) claimLife(s, p); return;
    case 'gift': if (p) chooseGift(s, p, c.index); return;
    case 'choice': if (p) s.room?.choose?.(s, p, c.id); return;
    case 'ready': if (p) showReady(s, p); return;
    case 'join': if (p) rejoinPlayer(p, c.name); return;
    case 'leave': if (p) p.connected = false; return;
    // The hit freeze holds the whole step, these frames too (the step's own frame does not move either).
    case 'moves': if (p?.connected && s.w.team.freeze <= 0) for (const f of c.frames) guestMove(s, p, f); return;
    case 'dev': if (s.w.config.kind === 'dev') applyDevCommand(s, c.action, c.arg); return;
    case 'tune': return; // handled by the step: it replaces the tuning table
  }
}
