import { world } from '../../game/018-state.js';
import { rayCircle } from '../../game/190-combat-systems.js';
// WARS OF GEOMETRY: what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
export const geometryRoom = {
  id: 'geometry',
  // Snake tails stop the minigun ray.
  rayTargets(origin, dx, dy, nearest, target) {
    for (const e of world.enemies) {
      if (e.dead || e.type !== 'geoSnake' || e.spawn > 0 || !e.geoTail) continue;
      for (let i = 3; i < e.geoTail.length; i++) {
        const q = e.geoTail[i],
          t = rayCircle(origin.x, origin.y, dx, dy, q[0], q[1], 5);
        if (t !== null && t < nearest) {
          nearest = t;
          target = null;
        }
      }
    }
    return { nearest, target };
  },
};
