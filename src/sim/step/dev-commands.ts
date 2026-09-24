// Dev Mode actions as recorded commands (heal, clear enemies, finish the room, set the boss phase...). Shared actions
// live here; each room adds its own through its devActions list, run by id.
import type {Sim} from '../world/sim-context.ts';

export function applyDevCommand(s: Sim, action: string, _arg: string): void {
  const room = s.room?.devActions.find(a => a.id === action);
  if (room) { room.run(s); return; }
  switch (action) {
    case 'clearEnemies': for (const e of s.w.enemies) e.dead = true; return;
    case 'heal': for (const p of s.w.players) p.lives = Math.max(p.lives, 3); return;
    default: return;
  }
}
