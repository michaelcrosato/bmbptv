import { TAU } from '../../core/constants.js';
import { rnd } from '../../core/math.js';
import { settings } from '../../core/storage.js';
import { GEO_COLORS, geoParticle } from './render.js';
import { geoImpulse } from './room.js';
import { world } from '../../sim/state.js';
/**
 * @param {Enemy} e
 * @param {number} [owner] the player who hit it (default: pl)
 */
export function geoHit(e, owner, pl = world.p) {
  if (owner === undefined) owner = pl.pid ?? 0;
  const col = GEO_COLORS[e.type];
  for (let i = 0; i < (settings.fx ? 5 : 2); i++) {
    const a = rnd(0, TAU),
      s = rnd(35, 110);
    geoParticle(e.x, e.y, Math.cos(a) * s, Math.sin(a) * s, col, rnd(0.1, 0.26), 1);
  }
  geoImpulse(e.x, e.y, 35, 45);
  if (e.type === 'geoBlackhole' && !e.geoActive) {
    e.geoActive = true;
    e.geoOwner = owner;
    geoImpulse(e.x, e.y, -150, 190);
  }
}
