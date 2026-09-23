import { clamp, rayCircle } from '../../core/math.js';
import { GEO_SPECS } from './data.js';
import { geoEnemyDeath, geoFrontShield, initGeoEnemy, isGeoEnemy, updateGeoEnemy } from './enemies.js';
import { geoHit } from './player.js';
import { GEO_COLORS, drawGeometryWorld, geoBurst } from './render.js';
import { geoTailBlocks, resetGeometry } from './room.js';
import { world } from '../../sim/state.js';
// WARS OF GEOMETRY: what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
/** @type {RoomPlugin} */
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
  ownsEnemy: (type) => isGeoEnemy({ type }),
  devNeedsRoom: 'Geometry enemies need the Geometry room. Select its shortcut in Quick Test.',
  devNoBoarding: 'Vehicles cannot be boarded in the Geometry room.',
  devAction(action, enemy) {
    if (action === 'burst') {
      geoBurst(
        480,
        280,
        GEO_COLORS[/** @type {string} */ (enemy)] || '#58dfff',
        24,
        isGeoEnemy({ type: /** @type {string} */ (enemy) }) ? enemy : 'geoDiamond',
      );
      return true;
    }
    if (action === 'bigBurst') {
      geoBurst(480, 280, '#ff653b', 80, 'geoBlackhole');
      return true;
    }
    return false;
  },
  // A co-op guest replays the host's room events.
  netEvent(e) {
    if (
      e.type !== 'geoBurst' ||
      !Number.isFinite(e.x) ||
      !Number.isFinite(e.y) ||
      !Number.isFinite(e.radius) ||
      !GEO_SPECS[e.shape]
    )
      return false;
    geoBurst(
      e.x,
      e.y,
      GEO_COLORS[e.shape],
      clamp(e.radius, 10, 100),
      e.shape,
      Number.isFinite(e.angle) ? e.angle : 0,
      e.seed >>> 0,
      false,
    );
    return true;
  },
  drawWorld: () => drawGeometryWorld(),
  ownFloor: true,
  surround: '#02040d',
  extendedFloor: { palette: ['#020815', '#17657c'], gridAlpha: 0.5 },
  // Geometry enemies, wherever they are.
  initEnemy: (e, door, pl) => initGeoEnemy(e, door, pl),
  shieldBlocks: (e, dmg, kind, owner, pl) => geoFrontShield(e, dmg, kind, owner, pl),
  onEnemyHit: (e, owner, pl) => geoHit(e, owner, pl),
  enemyKilled(e, noDrop, kind, owner, pl) {
    geoEnemyDeath(e, noDrop, kind, owner, pl);
    return true;
  },
  updateOwnEnemy(e, dt, demo, pl) {
    updateGeoEnemy(e, dt, demo, pl);
    return true;
  },
  // Every room entry turns the geometry effects on or off.
  circuitEnter: (cfg) => resetGeometry(cfg.theme === 'geometry'),
  newRun: () => resetGeometry(false),
  bulletContact: (b) => geoTailBlocks(b),
};
