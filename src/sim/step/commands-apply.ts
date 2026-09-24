// Applying one checked command at the start of a step (step order, stage 1).
import {chooseGift} from '../rewards/rewards.ts';
import {claimLife} from '../team/team.ts';
import {continueRun} from '../run/run.ts';
import type {Command} from '../commands.ts';
import type {Sim} from '../world/sim-context.ts';
import {applyDevCommand} from './dev-commands.ts';

export function applyCommand(s: Sim, c: Command): void {
  const p = 'pid' in c ? s.w.players[c.pid] : undefined;
  switch (c.c) {
    case 'continue': continueRun(s); return;
    case 'claimLife': if (p) claimLife(s, p); return;
    case 'gift': if (p) chooseGift(s, p, c.index); return;
    case 'choice': if (p) s.room?.devActions.find(a => a.id === `choice:${c.id}`)?.run(s); return;
    case 'join': if (p) { p.connected = true; p.name = c.name; } return;
    case 'leave': if (p) p.connected = false; return;
    case 'dev': if (s.w.config.kind === 'dev') applyDevCommand(s, c.action, c.arg); return;
    case 'tune': return; // handled by the step: it replaces the tuning table
  }
}
