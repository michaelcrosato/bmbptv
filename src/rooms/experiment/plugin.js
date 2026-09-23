import { X_NAMES } from './data.js';
import { X_BOSSES, inkFire, isPaint, xBoss } from './x-rooms-1.js';
import { xAction, xControls, xPlayerDeath, xRayImpact, xRescuePlayer, xVisible, xWeaponFire } from './x-rooms-2.js';
import { xActionLabel, xObjective } from './x-rooms-3.js';
// EXPERIMENT ROOMS (Powder Keg, Haunted, Paint, Drift, Train): what the shared game asks of them (hooks:
// src/rooms/AGENTS.md). Each hook dispatches on the room inside (world.state.experiment.id).
export const experimentRoom = {
  id: 'experiment',
  action: () => xAction(),
  actionButton: () => ({ label: xActionLabel(), aria: xControls() }),
  objective: () => xObjective(),
  boss() {
    const q = xBoss();
    return q ? { q, name: X_NAMES[q.type] } : null;
  },
  playerDeath: (pl) => xPlayerDeath(pl),
  keepOnRespawn: (e) => X_BOSSES.includes(e.type),
  respawnPlayer: (q) => xRescuePlayer(q),
  // The Paint room's ink guns replace normal firing entirely.
  fireAll(a, demo, pl) {
    if (!isPaint()) return false;
    inkFire(a, demo, undefined, pl);
    return true;
  },
  weaponFired: (type, a, pl) => xWeaponFire(type, a, pl),
  rayImpact: (origin, end, damage, pl) => xRayImpact(origin, end, damage, undefined, pl),
  visible: (from, to) => xVisible(from, to),
};
