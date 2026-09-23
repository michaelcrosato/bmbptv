import { $ } from '../../core/dom.js';
import { clamp, rayCircle, rnd } from '../../core/math.js';
import { GEO_SPECS } from './data.js';
import { beginGeometryPractice, leaveGeometryPractice } from './dev.js';
import { chooseGeoEnemy, geoEnemyDeath, geoFrontShield, initGeoEnemy, isGeoEnemy, updateGeoEnemy } from './enemies.js';
import { geometryCanvasSetup } from './input.js';
import { geoHit } from './player.js';
import { GEO_COLORS, drawGeometryWorld, geoBurst, geoParticle, updateGeometryVisual } from './render.js';
import { geo, geoTailBlocks, resetGeometry } from './room.js';
import { dev } from '../../dev/state.js';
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
  circuitEnter: (id, cfg) => resetGeometry(cfg.theme === 'geometry'),
  newRun: () => resetGeometry(false),
  bulletContact: (b) => geoTailBlocks(b),
  prepareCanvases: () => geometryCanvasSetup(),
  setup() {
    $('geoExitPractice').addEventListener('click', leaveGeometryPractice);
  },
  practice: () => beginGeometryPractice(),
  // The neon grid is on only while its floor is.
  floorChange(which) {
    if ((which === 'geometry') !== geo.active) resetGeometry(which === 'geometry');
  },
  combatPrompt: () => 'HIT SNAKE HEADS · FLANK RED SHIELDS',
  defaultEnemy: (index) => chooseGeoEnemy(index),
  visualStep: (dt) => updateGeometryVisual(dt),
  ownsPickup: (type) => type === 'geom',
  pickupBurst(item, col) {
    for (let i = 0; i < 3; i++) geoParticle(item.x, item.y, rnd(-30, 30), rnd(-30, 30), col, 0.2, 0.8);
  },
  devClearEffects() {
    geo.particles = [];
    geo.waves = [];
  },
  particleCount: () => geo.particles.length,
  devApplyLive(key) {
    if (key === 'fx.cap') geo.particles.splice(0, Math.max(0, geo.particles.length - dev.values[key]));
  },
  spawnRoom: (type) => (GEO_SPECS[type] ? 'geometry' : undefined),
};
