import { BOUNDS, TAU } from '../../core/constants.js';
import { clamp, dist, norm, rnd } from '../../core/math.js';
import { simRandom } from '../../core/random.js';
import { settings } from '../../core/storage.js';
import { GEO_SPECS } from './data.js';
import { GEO_COLORS, geoBurst, geoParticle } from './render.js';
import { geoAngle } from './room.js';
import { doors } from '../../content/doors.js';
import { audio } from '../../audio/audio.js';
import { recordPlayer } from '../../game/280-records.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { devProfile } from '../../game/420-dev-tools-2.js';
import { hitPlayer } from '../../net/dispatch.js';
import { coop } from '../../net/state.js';
import { hostileCount } from '../../sim/encounters.js';
import { damageEnemy, spawnEnemy } from '../../sim/enemies.js';
import { nearby } from '../../sim/grid.js';
import { bonusValue } from '../../sim/perks.js';
import { spawnPickup } from '../../sim/pickups.js';
import { hurtPlayer } from '../../sim/player.js';
import { world } from '../../sim/state.js';
import { coopHealthScale, coopLiving } from '../../sim/team.js';
import { randomGun } from '../../sim/weapons.js';
/** @param {{ type: string }} e */
export function isGeoEnemy(e) {
  return !!GEO_SPECS[e.type];
}
/**
 * @param {Enemy} e
 * @param {number} [side] the door it comes through (0 top, 1 right, 2 bottom, 3 left; anything else: anywhere)
 */
export function initGeoEnemy(e, side, pl = world.p) {
  const party = coop.running ? coopLiving(pl) : [pl];
  // WHY: typed any because the first pass of the loop always sets them, which TypeScript cannot see.
  let /** @type {any} */ x, /** @type {any} */ y;
  for (let i = 0; i < 24; i++) {
    x = side === 3 ? 94 : side === 1 ? 866 : rnd(112, 848);
    y = side === 0 ? 102 : side === 2 ? 457 : rnd(118, 443);
    if (
      party.every((q) => Math.hypot(x - q.x, y - q.y) > 145) &&
      world.enemies.every((q) => q.dead || q.type !== 'geoBlackhole' || Math.hypot(x - q.x, y - q.y) > 125)
    )
      break;
  }
  e.x = x;
  e.y = y;
  e.spawn = 0.85;
  e.geoAge = 0;
  e.gvx = 0;
  e.gvy = 0;
  e.geoDash = 0;
  e.geoTurn = rnd(2.2, 3.3);
  e.heading = Math.atan2(280 - y, 480 - x);
  e.aim = e.heading;
  e.geoActive = false;
  e.geoEat = 0;
  if (e.type === 'geoBlackhole') {
    e.speed = 0;
    e.x = clamp(x, 130, 830);
    e.y = clamp(y, 132, 426);
  }
  if (e.type === 'geoSnake') e.geoTail = Array.from({ length: dv('geo.tail') }, () => [e.x, e.y]);
}
/**
 * @param {number} index
 * @returns {string}
 */
export function chooseGeoEnemy(index) {
  const t = world.state.encounter?.elapsed || 0,
    n = simRandom();
  if (t > 24 && index % 37 === 19 && world.enemies.filter((e) => e.type === 'geoBlackhole' && !e.dead).length < 2)
    return 'geoBlackhole';
  if (t > 29 && index % 13 === 7) return 'geoSnake';
  if (t > 43 && index % 17 === 5) return 'geoRepulsor';
  if (t > 18 && n < 0.2) return 'geoSpinner';
  if (t > 9 && n < 0.46) return 'geoWeaver';
  return n < 0.22 ? 'geoWander' : 'geoDiamond';
}
/**
 * @param {Enemy} e
 * @param {boolean} noDrop
 * @param {string} kind
 * @param {number} owner
 */
export function geoEnemyDeath(e, noDrop, kind, owner, pl = world.p) {
  const col = GEO_COLORS[e.type],
    hole = e.type === 'geoBlackhole';
  geoBurst(e.x, e.y, col, hole ? 80 : kind === 'gravity' ? 14 : e.type === 'geoSpinner' ? 30 : 24, e.type, geoAngle(e));
  if (e.type === 'geoSnake' && e.geoTail)
    for (let i = 1; i < e.geoTail.length; i += 2) {
      const q = e.geoTail[i];
      for (let j = 0; j < (settings.fx ? 6 : 2); j++) {
        const a = rnd(0, TAU);
        geoParticle(q[0], q[1], Math.cos(a) * rnd(40, 150), Math.sin(a) * rnd(40, 150), col, rnd(0.25, 0.75), 1.2);
      }
    }
  if (e.type === 'geoSpinner' && !noDrop && kind !== 'gravity') {
    const cap = devProfile('geometry').cap;
    for (let i = 0; i < dv('geo.children') && hostileCount() < cap; i++) {
      const a = e.seed + (i * TAU) / Math.max(1, dv('geo.children')),
        door = doors[i % 4],
        doorTimer = door.timer,
        doorWarn = door.warn,
        child = spawnEnemy('geoShard', i % 4, undefined, undefined, pl);
      door.timer = doorTimer;
      door.warn = doorWarn;
      child.x = clamp(e.x + Math.cos(a) * 15, BOUNDS.l + 7, BOUNDS.r - 7);
      child.y = clamp(e.y + Math.sin(a) * 15, BOUNDS.t + 7, BOUNDS.b - 7);
      child.gvx = Math.cos(a) * 180;
      child.gvy = Math.sin(a) * 180;
      child.spawn = 0.42;
    }
  }
  if (hole) {
    audio.play('boom');
    // The hole is already dead. A chain reaction cannot recurse into the same hole.
    if (kind !== 'nuke')
      for (const q of world.enemies.slice())
        if (!q.dead && q !== e && dist(q, e) < dv('geo.blast') + Math.min(e.geoEat || 0, 10) * 7)
          damageEnemy(q, 20 * coopHealthScale(), true, 'gravity', owner, pl);
  }
  if (!noDrop && world.state.mode === 'play') {
    const n = simRandom();
    if (n < 0.034) spawnPickup(randomGun(), e.x, e.y);
    else if (n < 0.051) spawnPickup('shield', e.x, e.y);
    else if (n < 0.067) spawnPickup('nuke', e.x, e.y);
    if (world.pickups.length < 140) {
      const gem = spawnPickup('geom', e.x + rnd(-7, 7), e.y + rnd(-7, 7), 10);
      gem.bob = e.seed;
    }
  }
}
/**
 * @param {Enemy} e
 * @param {number} dt
 */
export function updateGeoEnemy(e, dt, demo = false, pl = world.p) {
  if (e.spawn > 0) return;
  e.geoAge = (e.geoAge || 0) + dt;
  if (e.type === 'geoBlackhole') {
    if (!e.geoActive) return;
    const reach = dv('geo.range') + Math.min(e.geoEat, 10) * 5;
    for (const q of world.enemies) {
      if (q.dead || q === e || q.type === 'geoBlackhole' || q.spawn > 0) continue;
      const dx = e.x - q.x,
        dy = e.y - q.y,
        d = Math.hypot(dx, dy) || 1;
      if (d < e.r + q.r * 0.5 + 3) {
        // Do not swallow an invulnerable arrival or count it more than once.
        damageEnemy(q, 9999, true, 'gravity', e.geoOwner ?? 0, pl);
        e.geoEat = Math.min(15, (e.geoEat || 0) + 1);
        continue;
      }
      if (d < reach) {
        const f = (1 - d / reach) * 165 * dv('geo.pull');
        q.x += (dx / d) * f * dt;
        q.y += (dy / d) * f * dt;
      }
    }
    for (const q of coop.running ? coopLiving(pl) : [pl]) {
      if (q.deadT > 0) continue;
      const dx = e.x - q.x,
        dy = e.y - q.y,
        d = Math.hypot(dx, dy) || 1;
      if (d < reach) {
        const f = (1 - d / reach) * 70 * dv('geo.pull');
        q.x = clamp(q.x + (dx / d) * f * dt, BOUNDS.l, BOUNDS.r);
        q.y = clamp(q.y + (dy / d) * f * dt, BOUNDS.t, BOUNDS.b);
      }
      if (!demo && d < e.r + q.r - 1) {
        hurtPlayer(q, pl);
      }
    }
    e.r = dv('enemy.geoBlackhole.radius') + Math.min(e.geoEat, 10) * 0.45;
    if (e.geoEat >= dv('geo.eat')) damageEnemy(e, 9999, false, 'gravity', e.geoOwner ?? 0, pl);
    return;
  }
  const dx = pl.x - e.x,
    dy = pl.y - e.y,
    d = Math.hypot(dx, dy) || 1;
  let vx = dx / d,
    vy = dy / d,
    speed = e.speed;
  if (e.type === 'geoWander') {
    e.heading += Math.sin(e.geoAge * 0.8 + e.seed) * dt * 0.75;
    if ((e.x < BOUNDS.l + 12 && Math.cos(e.heading) < 0) || (e.x > BOUNDS.r - 12 && Math.cos(e.heading) > 0))
      e.heading = Math.PI - e.heading;
    if ((e.y < BOUNDS.t + 12 && Math.sin(e.heading) < 0) || (e.y > BOUNDS.b - 12 && Math.sin(e.heading) > 0))
      e.heading = -e.heading;
    vx = Math.cos(e.heading);
    vy = Math.sin(e.heading);
  } else if (e.type === 'geoWeaver') {
    // Move across the shot line instead of simply running away from the player.
    let danger = null,
      nearest = Infinity;
    for (const b of world.bullets) {
      if (b.dead) continue;
      const rx = e.x - b.x,
        ry = e.y - b.y,
        v2 = b.vx * b.vx + b.vy * b.vy;
      if (!v2) continue;
      const ahead = (rx * b.vx + ry * b.vy) / v2;
      if (ahead < 0 || ahead > 0.25) continue;
      const miss = Math.hypot(rx - b.vx * ahead, ry - b.vy * ahead);
      if (miss < 38 && ahead < nearest) {
        nearest = ahead;
        danger = b;
      }
    }
    if (danger) {
      const n = norm(danger.vx, danger.vy),
        cross = n.x * (e.y - danger.y) - n.y * (e.x - danger.x),
        sign = cross === 0 ? (Math.sin(e.seed) >= 0 ? 1 : -1) : Math.sign(cross);
      vx = vx * 0.28 - n.y * sign * 1.7;
      vy = vy * 0.28 + n.x * sign * 1.7;
      speed *= 1.15;
    } else {
      const s = Math.sin(e.geoAge * 4 + e.seed) * 0.2;
      vx -= (dy / d) * s;
      vy += (dx / d) * s;
    }
  } else if (e.type === 'geoSnake') {
    const target = Math.atan2(dy, dx) + Math.sin(e.geoAge * 4.2 + e.seed) * 0.48;
    e.heading += Math.atan2(Math.sin(target - e.heading), Math.cos(target - e.heading)) * Math.min(1, dt * 2.7);
    vx = Math.cos(e.heading);
    vy = Math.sin(e.heading);
  } else if (e.type === 'geoRepulsor') {
    e.geoTurn -= dt;
    if (e.geoDash > 0) {
      e.geoDash = Math.max(0, e.geoDash - dt);
      vx = Math.cos(e.heading);
      vy = Math.sin(e.heading);
      speed = dv('geo.dash') * dv('enemy.speed');
    } else if (e.tell > 0) {
      e.tell = Math.max(0, e.tell - dt);
      speed = 5;
      if (e.tell === 0) {
        e.geoDash = 0.55;
        e.geoTurn = dv('geo.dashGap');
      }
    } else if (e.geoTurn <= 0) {
      e.tell = 0.6;
      e.heading = Math.atan2(dy, dx);
      speed = 5;
    } else e.heading = Math.atan2(dy, dx);
  }
  const nv = norm(vx, vy);
  vx = nv.x * speed;
  vy = nv.y * speed;
  let sx = 0,
    sy = 0;
  for (const other of nearby(e.x, e.y)) {
    if (other === e || other.dead || other.type === 'geoBlackhole') continue;
    const ox = e.x - other.x,
      oy = e.y - other.y,
      len = Math.hypot(ox, oy),
      r = e.r + other.r + 2;
    if (len > 0 && len < r) {
      const k = ((r - len) / r) * 65;
      sx += (ox / len) * k;
      sy += (oy / len) * k;
    }
  }
  const ease = 1 - Math.exp(-dt * (e.type === 'geoWeaver' ? 12 : 7));
  e.gvx = (e.gvx || 0) + (vx - (e.gvx || 0)) * ease;
  e.gvy = (e.gvy || 0) + (vy - (e.gvy || 0)) * ease;
  e.x = clamp(e.x + (e.gvx + sx) * dt, BOUNDS.l + 3, BOUNDS.r - 3);
  e.y = clamp(e.y + (e.gvy + sy) * dt, BOUNDS.t + 3, BOUNDS.b - 3);
  if (e.geoTail) {
    let x = e.x,
      y = e.y;
    for (const q of e.geoTail) {
      const tx = q[0] - x,
        ty = q[1] - y,
        len = Math.hypot(tx, ty) || 1;
      if (len > 9) {
        q[0] = x + (tx / len) * 9;
        q[1] = y + (ty / len) * 9;
      }
      x = q[0];
      y = q[1];
    }
  }
  if (demo) return;
  /** @param {Player} q */
  const testContact = (q) => {
    if (q.deadT > 0 || q.vehicle?.type === 'helicopter' || e.dead) return;
    const bodyHit = dist(e, q) < e.r + q.r - 1,
      tailHit = e.geoTail?.some((/** @type {number[]} */ t) => Math.hypot(q.x - t[0], q.y - t[1]) < q.r + 4);
    if (bodyHit || tailHit) {
      if (q.vehicle && e.ramT <= 0) {
        e.ramT = 0.25;
        damageEnemy(e, 2.5 * (1 + bonusValue('damage', q)), undefined, undefined, undefined, q);
        if (!e.dead) hitPlayer(undefined, q);
      } else if (!q.vehicle) hitPlayer(undefined, q);
    }
  };
  if (coop.running) {
    for (const q of coopLiving(pl)) testContact(q);
  } else testContact(pl);
}
/**
 * @param {Enemy} e
 * @param {number} damage
 * @param {string} kind
 * @param {number} owner
 */
export function geoFrontShield(e, damage, kind, owner, pl = world.p) {
  if (!dv('geo.shield') || e.type !== 'geoRepulsor' || kind !== 'normal' || damage >= 4 || e.tell > 0 || e.geoDash > 0)
    return false;
  const q = recordPlayer(owner, pl),
    dx = q.x - e.x,
    dy = q.y - e.y,
    d = Math.hypot(dx, dy) || 1;
  if ((dx * Math.cos(e.heading) + dy * Math.sin(e.heading)) / d < 0.38) return false;
  for (let i = 0; i < (settings.fx ? 7 : 2); i++) {
    const a = e.heading + rnd(-0.8, 0.8);
    geoParticle(
      e.x + Math.cos(e.heading) * 16,
      e.y + Math.sin(e.heading) * 16,
      Math.cos(a) * rnd(80, 160),
      Math.sin(a) * rnd(80, 160),
      '#ff7892',
      0.26,
      1,
    );
  }
  return true;
}
