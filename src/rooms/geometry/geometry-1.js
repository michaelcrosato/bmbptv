import { ARENA_H, ARENA_W, BOUNDS, TAU } from '../../core/constants.js';
import { GEO_SPECS } from './data.js';
import { doors } from '../../content/doors.js';
import { clamp, coop, dist, norm, rnd, settings, simRandom } from '../../game/010-core.js';
import { pres, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { touch } from '../../game/030-font-sprites-prizes.js';
import { bonusValue } from '../../game/040-weapons-perks.js';
import { randomGun } from '../../game/070-vehicles-sponsors-host.js';
import { spawnEnemy } from '../../game/085-camera-combat-b.js';
import { damageEnemy, hurtPlayer, spawnPickup } from '../../game/090-pickups-damage.js';
import { hostileCount } from '../../game/100-circuit.js';
import { portalList } from '../../game/170-rooms-blueprints-2.js';
import { nearby } from '../../game/200-player-enemies.js';
import { coopHealthScale, coopLiving } from '../../game/240-coop-base.js';
import { coopEvent } from '../../game/250-coop-net-1.js';
import { recordPlayer } from '../../game/280-records.js';
import { hitPlayer } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { devProfile } from '../../game/420-dev-tools-2.js';
export const GEO_COLORS = {
  geoDiamond: '#39bfff',
  geoWander: '#bb72ff',
  geoWeaver: '#68ff4d',
  geoSpinner: '#ff57d5',
  geoShard: '#ff83e5',
  geoSnake: '#ffcf4a',
  geoRepulsor: '#ff4c70',
  geoBlackhole: '#ff653b',
};
export const geo = {
  time: 0,
  particles: [],
  waves: [],
  trails: new Map(),
  grid: [],
  cols: 0,
  rows: 0,
  active: false,
  light: document.createElement('canvas'),
  bloom: document.createElement('canvas'),
};
export function geometryCanvasSetup() {
  geo.light.width = ARENA_W;
  geo.light.height = ARENA_H;
  geo.bloom.width = 320;
  geo.bloom.height = 187;
}
export const geoLight = geo.light.getContext('2d'),
  geoBloom = geo.bloom.getContext('2d');
export function isGeoRoom() {
  return world.room === 'geometry';
}
export function isGeoEnemy(e) {
  return !!GEO_SPECS[e.type];
}
export function geoRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function resetGeometry(active = false) {
  geo.time = 0;
  geo.particles.length = 0;
  geo.waves.length = 0;
  geo.trails.clear();
  geo.grid = [];
  geo.active = active;
  document.body.classList.toggle('geometry-room', active);
  if (!active) return;
  geo.cols = 37;
  geo.rows = 20;
  for (let y = 0; y < geo.rows; y++)
    for (let x = 0; x < geo.cols; x++)
      geo.grid.push({
        bx: 56 + (x * 848) / (geo.cols - 1),
        by: 62 + (y * 431) / (geo.rows - 1),
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        edge: !x || !y || x === geo.cols - 1 || y === geo.rows - 1,
      });
}
export function geoParticleCap() {
  const cap = dv('fx.cap');
  return Math.min(cap, settings.fx ? (touch.used ? 1100 : cap) : 420);
}
export function geoParticle(x, y, vx, vy, color, life = 0.6, size = 1, kind = 0, angle = 0, spin = 0) {
  const cap = geoParticleCap();
  if (geo.particles.length >= cap) return;
  life *= dv('fx.life');
  geo.particles.push({ x, y, px: x, py: y, vx, vy, c: color, t: life, max: life, size, kind, angle, spin });
}
export function geoImpulse(x, y, strength = 200, radius = 130) {
  if (!settings.fx || !isGeoRoom()) return;
  strength *= dv('fx.grid');
  for (const q of geo.grid) {
    if (q.edge) continue;
    const dx = q.bx - x,
      dy = q.by - y,
      d = Math.hypot(dx, dy);
    if (d > 1 && d < radius) {
      const f = (1 - d / radius) * strength;
      q.vx += (dx / d) * f;
      q.vy += (dy / d) * f;
    }
  }
}
export function geoBurst(
  x,
  y,
  color,
  radius = 24,
  shape = 'geoDiamond',
  angle = 0,
  seed = (simRandom() * 4294967295) >>> 0,
  send = true,
) {
  if (!isGeoRoom()) return;
  const random = geoRandom(seed),
    large = radius >= 65,
    count = Math.round((settings.fx ? (large ? 170 : touch.used ? 60 : 78) : large ? 34 : 14) * dv('fx.particles'));
  // Make room for the new impact without letting a wipe allocate unbounded particles.
  const cap = geoParticleCap();
  if (geo.particles.length + count + 20 > cap) geo.particles.splice(0, Math.min(geo.particles.length, count + 20));
  for (let i = 0; i < count; i++) {
    const a = random() * TAU,
      speed = (45 + random() * 255) * (large ? 1.6 : 1),
      life = 0.3 + random() * (large ? 1.05 : 0.8);
    const c = i % 9 === 0 ? '#e8fbff' : i % 7 === 0 ? '#52e7ff' : color;
    geoParticle(
      x + (random() - 0.5) * 5,
      y + (random() - 0.5) * 5,
      Math.cos(a) * speed,
      Math.sin(a) * speed,
      c,
      life,
      0.7 + random() * 1.4,
      0,
    );
  }
  const outline = geoShape(shape),
    r = GEO_SPECS[shape]?.[2] || 12;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length],
      mx = (a[0] + b[0]) * 0.5 * r,
      my = (a[1] + b[1]) * 0.5 * r;
    const rx = Math.cos(angle) * mx - Math.sin(angle) * my,
      ry = Math.sin(angle) * mx + Math.cos(angle) * my,
      dir = Math.atan2(ry, rx),
      v = 80 + random() * 120;
    geoParticle(
      x + rx,
      y + ry,
      Math.cos(dir) * v,
      Math.sin(dir) * v,
      color,
      0.48 + random() * 0.5,
      Math.hypot(b[0] - a[0], b[1] - a[1]) * r * 0.5,
      1,
      Math.atan2(b[1] - a[1], b[0] - a[0]) + angle,
      (random() - 0.5) * 11,
    );
  }
  if (geo.waves.length >= 22) geo.waves.shift();
  geo.waves.push({ x, y, c: color, t: 0, max: large ? 1.05 : 0.65, r: radius * (large ? 3 : 3.4) });
  geoImpulse(x, y, large ? 360 : 170, large ? 270 : 110);
  if (settings.fx) world.state.shake = Math.max(world.state.shake, large ? 3.5 : 0.65);
  if (send) coopEvent('geoBurst', { x, y, color, radius, shape, angle, seed });
}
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
export const GEO_SHAPES = {
    geoDiamond: [
      [0, -1.2],
      [0.83, 0],
      [0, 1.2],
      [-0.83, 0],
    ],
    geoWeaver: [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    geoSpinner: [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    geoShard: [
      [0, -1.15],
      [0.95, 0.75],
      [-0.95, 0.75],
    ],
    geoSnake: [
      [1.1, 0],
      [-0.8, -0.7],
      [-0.35, 0],
      [-0.8, 0.7],
    ],
    geoRepulsor: [
      [1, 0],
      [-0.75, -0.95],
      [-0.2, 0],
      [-0.75, 0.95],
    ],
    geoWander: [
      [0, -1.2],
      [0.3, -0.3],
      [1.2, 0],
      [0.3, 0.3],
      [0, 1.2],
      [-0.3, 0.3],
      [-1.2, 0],
      [-0.3, -0.3],
    ],
  },
  GEO_OCTAGON = Array.from({ length: 8 }, (_, i) => [Math.cos((i * TAU) / 8), Math.sin((i * TAU) / 8)]),
  GEO_SHIP_BODY = [
    [13, 0],
    [9, -5],
    [3, -8],
    [-3, -8],
    [-9, -5],
    [-12, 0],
    [-9, 5],
    [-3, 8],
    [3, 8],
    [9, 5],
  ];
export const PICKUP_WEAPON_LABELS = {
    blaster: 'BLASTER',
    spread: 'SPREAD',
    rapid: 'RAPID',
    rocket: 'ROCKET',
    laser: 'LASER',
    minigun: 'MINIGUN',
    flame: 'FLAME',
  },
  PICKUP_ITEM_LABELS = { nuke: 'WIPE', shield: 'SHIELD', heart: 'LIFE' };
export function geoShape(type) {
  return GEO_SHAPES[type] || GEO_OCTAGON;
}
export function geoAngle(e) {
  return e.type === 'geoSnake' || e.type === 'geoRepulsor'
    ? e.heading
    : e.type === 'geoDiamond'
      ? Math.sin(geo.time * 1.8 + e.seed) * 0.12
      : (e.geoAge || 0) * (e.type === 'geoWander' ? 1.8 : e.type === 'geoWeaver' ? 0.8 : 2.4) + e.seed;
}
export function initGeoEnemy(e, side, pl = world.p) {
  const party = coop.running ? coopLiving(pl) : [pl];
  let x, y;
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
  const testContact = (q) => {
    if (q.deadT > 0 || q.vehicle?.type === 'helicopter' || e.dead) return;
    const bodyHit = dist(e, q) < e.r + q.r - 1,
      tailHit = e.geoTail?.some((t) => Math.hypot(q.x - t[0], q.y - t[1]) < q.r + 4);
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
export function geoTailBlocks(b) {
  if (!isGeoRoom() || b.type === 'rocket') return false;
  for (const e of world.enemies) {
    if (e.dead || e.type !== 'geoSnake' || e.spawn > 0 || !e.geoTail) continue;
    // The first links overlap the head. Leave a clear head hit box.
    for (let i = 3; i < e.geoTail.length; i++) {
      const q = e.geoTail[i];
      if (Math.hypot(b.x - q[0], b.y - q[1]) < b.r + 4) {
        for (let k = 0; k < 3; k++) geoParticle(b.x, b.y, rnd(-70, 70), rnd(-70, 70), '#ffcf4a', 0.18, 1);
        b.dead = true;
        return true;
      }
    }
  }
  return false;
}
export function updateGeometryVisual(dt) {
  if (!isGeoRoom()) return;
  geo.time += dt;
  if (!settings.fx && geo.particles.length > 420) geo.particles.splice(0, geo.particles.length - 420);
  for (const q of geo.particles) {
    q.t -= dt;
    q.px = q.x;
    q.py = q.y;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    const drag = Math.exp(-dt * (q.kind === 1 ? 1.6 : 2.05));
    q.vx *= drag;
    q.vy *= drag;
    q.angle += q.spin * dt;
  }
  geo.particles = geo.particles.filter((q) => q.t > 0);
  for (const q of geo.waves) q.t += dt;
  geo.waves = geo.waves.filter((q) => q.t < q.max);
  const units = world.enemies.filter((q) => !q.dead),
    party = coop.running
      ? coop.players.filter((q) => q.connected && q.lives > 0 && q.deadT <= 0)
      : world.p.deadT <= 0
        ? [world.p]
        : [];
  const ids = new Set();
  for (const q of [...units, ...party]) {
    const id = q.type ? 'e' + q.id : 'p' + (q.pid ?? 0);
    ids.add(id);
    let tr = geo.trails.get(id);
    if (!tr) {
      tr = { points: [], x: q.x, y: q.y, t: 0 };
      geo.trails.set(id, tr);
    }
    const dx = q.x - tr.x,
      dy = q.y - tr.y,
      speed = Math.hypot(dx, dy) / Math.max(dt, 0.001);
    tr.t += dt;
    if (tr.t > 0.025) {
      tr.t = 0;
      tr.points.unshift([q.x, q.y]);
      if (tr.points.length > (q.type ? 5 : 14)) tr.points.pop();
    }
    if (!q.type && speed > 10) {
      const a = Math.atan2(dy, dx) + Math.PI;
      for (let i = 0; i < (settings.fx ? 2 : 1); i++) {
        const spread = a + rnd(-0.22, 0.22),
          v = rnd(35, 100);
        geoParticle(
          q.x - Math.cos(a) * -8,
          q.y - Math.sin(a) * -8,
          Math.cos(spread) * v,
          Math.sin(spread) * v,
          i ? '#428aff' : '#7cf5ff',
          rnd(0.16, 0.42),
          0.9,
        );
      }
      if (settings.fx) geoImpulse(q.x, q.y, 10, 44);
    }
    tr.x = q.x;
    tr.y = q.y;
  }
  for (const id of geo.trails.keys()) if (!ids.has(id)) geo.trails.delete(id);
  for (const e of units)
    if (e.type === 'geoBlackhole' && e.geoActive && e.spawn <= 0) {
      // Orbital motes are local. They never occupy the network particle budget.
      if (simRandom() < dt * (settings.fx ? 65 : 12)) {
        const a = rnd(0, TAU),
          r = rnd(26, 94),
          s = rnd(50, 95);
        geoParticle(
          e.x + Math.cos(a) * r,
          e.y + Math.sin(a) * r,
          -Math.cos(a) * s - Math.sin(a) * 55,
          -Math.sin(a) * s + Math.cos(a) * 55,
          GEO_COLORS.geoBlackhole,
          0.55,
          1,
          2,
        );
      }
      if (settings.fx) geoImpulse(e.x, e.y, -16, 150);
    }
  for (let i = 0; i < world.bullets.length; i += Math.max(1, Math.ceil(world.bullets.length / 8))) {
    const b = world.bullets[i];
    if (settings.fx) geoImpulse(b.x, b.y, 9, 26);
  }
  // Elastic grid. The outer edge is fixed; all motion is cosmetic.
  const grid = geo.grid,
    cols = geo.cols,
    rows = geo.rows;
  for (let y = 1; y < rows - 1; y++)
    for (let x = 1; x < cols - 1; x++) {
      const i = y * cols + x,
        q = grid[i],
        l = grid[i - 1],
        r = grid[i + 1],
        t = grid[i - cols],
        b = grid[i + cols];
      if (!settings.fx) {
        q.x = q.y = q.vx = q.vy = 0;
        continue;
      }
      q.vx += (-28 * q.x + 12 * (l.x + r.x + t.x + b.x - 4 * q.x)) * dt;
      q.vy += (-28 * q.y + 12 * (l.y + r.y + t.y + b.y - 4 * q.y)) * dt;
    }
  const damp = Math.exp(-4.5 * dt);
  for (const q of grid) {
    if (q.edge) continue;
    q.vx = clamp(q.vx * damp, -280, 280);
    q.vy = clamp(q.vy * damp, -280, 280);
    q.x = clamp(q.x + q.vx * dt, -30, 30);
    q.y = clamp(q.y + q.vy * dt, -30, 30);
  }
}
export function geoPath(g, points, x = 0, y = 0, r = 1, angle = 0, close = true) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  g.beginPath();
  points.forEach((p, i) => {
    const px = x + (p[0] * c - p[1] * s) * r,
      py = y + (p[0] * s + p[1] * c) * r;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  });
  if (close) g.closePath();
}
export function geoStroke(g, color, width = 1.6, core = true) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
  if (core) {
    g.strokeStyle = '#f0ffff';
    g.lineWidth = 0.48;
    g.globalAlpha *= 0.62;
    g.stroke();
    g.globalAlpha /= 0.62;
  }
}
export function geoCircle(g, x, y, r, color, width = 1.2) {
  g.beginPath();
  g.arc(x, y, Math.max(0.01, r), 0, TAU);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}
export function geoBackdrop(g) {
  if (!pres.geoBackdropCache) {
    pres.geoBackdropCache = g.createRadialGradient(480, 280, 50, 480, 280, 520);
    pres.geoBackdropCache.addColorStop(0, '#071322');
    pres.geoBackdropCache.addColorStop(1, '#02040c');
  }
  return pres.geoBackdropCache;
}
export function drawGeoGrid(g) {
  g.fillStyle = '#02040d';
  g.fillRect(0, 0, ARENA_W, ARENA_H);
  g.fillStyle = geoBackdrop(g);
  g.fillRect(56, 62, 848, 431);
  const grid = geo.grid;
  g.save();
  g.beginPath();
  g.rect(56, 62, 848, 431);
  g.clip();
  g.lineWidth = 0.7;
  g.strokeStyle = '#205272';
  g.globalAlpha = 0.5;
  g.beginPath();
  for (let y = 0; y < geo.rows; y++)
    for (let x = 0; x < geo.cols; x++) {
      const q = grid[y * geo.cols + x];
      x ? g.lineTo(q.bx + q.x, q.by + q.y) : g.moveTo(q.bx + q.x, q.by + q.y);
    }
  for (let x = 0; x < geo.cols; x++)
    for (let y = 0; y < geo.rows; y++) {
      const q = grid[y * geo.cols + x];
      y ? g.lineTo(q.bx + q.x, q.by + q.y) : g.moveTo(q.bx + q.x, q.by + q.y);
    }
  g.stroke();
  g.globalAlpha = 0.24;
  g.strokeStyle = '#4994b6';
  g.lineWidth = 0.65;
  g.beginPath();
  for (let y = 0; y < geo.rows; y += 4)
    for (let x = 0; x < geo.cols; x++) {
      const q = grid[y * geo.cols + x];
      x ? g.lineTo(q.bx + q.x, q.by + q.y) : g.moveTo(q.bx + q.x, q.by + q.y);
    }
  for (let x = 0; x < geo.cols; x += 4)
    for (let y = 0; y < geo.rows; y++) {
      const q = grid[y * geo.cols + x];
      y ? g.lineTo(q.bx + q.x, q.by + q.y) : g.moveTo(q.bx + q.x, q.by + q.y);
    }
  g.stroke();
  g.restore();
}
export function drawGeoDoors(g) {
  const ports = portalList();
  for (let i = 0; i < 4; i++) {
    const d = doors[i],
      port = ports.find((q) => q.side === i),
      col = port ? '#72ffc8' : d.warn > 0 ? '#ff54ce' : '#3873a2';
    g.save();
    g.translate(d.x, d.y);
    g.rotate(d.a);
    g.globalAlpha = port ? 1 : 0.85;
    geoPath(
      g,
      [
        [-44, 15],
        [-44, -15],
        [44, -15],
        [44, 15],
      ],
      0,
      0,
      1,
      0,
      false,
    );
    geoStroke(g, col, 1.4, false);
    if (!port) {
      g.globalAlpha = 0.5;
      g.beginPath();
      g.moveTo(-40 + 36 * d.open, 3);
      g.lineTo(40 - 36 * d.open, 3);
      g.strokeStyle = col;
      g.lineWidth = 1.2;
      g.stroke();
    } else {
      g.globalAlpha = 0.9;
      geoPath(
        g,
        [
          [-8, 10],
          [0, 0],
          [8, 10],
        ],
        0,
        0,
        1,
        0,
        false,
      );
      geoStroke(g, col, 2, false);
    }
    g.restore();
  }
  // A thin double border, with a gap at each door.
  for (const inset of [0, 4]) {
    g.globalAlpha = inset ? 0.26 : 0.75;
    g.strokeStyle = '#499dcd';
    g.lineWidth = inset ? 0.7 : 1.3;
    g.beginPath();
    g.moveTo(437, 62 + inset);
    g.lineTo(56 + inset, 62 + inset);
    g.lineTo(56 + inset, 237);
    g.moveTo(56 + inset, 323);
    g.lineTo(56 + inset, 493 - inset);
    g.lineTo(437, 493 - inset);
    g.moveTo(523, 493 - inset);
    g.lineTo(904 - inset, 493 - inset);
    g.lineTo(904 - inset, 323);
    g.moveTo(904 - inset, 237);
    g.lineTo(904 - inset, 62 + inset);
    g.lineTo(523, 62 + inset);
    g.stroke();
  }
  g.globalAlpha = 1;
}
export function drawGeoEnemy(g, e) {
  const col = GEO_COLORS[e.type] || '#ff6ddf',
    a = geoAngle(e),
    alpha = e.spawn > 0 ? clamp(1 - e.spawn / 0.95, 0.1, 1) : 1;
  if (e.spawn > 0) {
    g.globalAlpha = 0.6;
    geoCircle(g, e.x, e.y, 12 + e.spawn * 35, col, 1);
    g.globalAlpha = 0.35;
    geoCircle(g, e.x, e.y, 8 + e.spawn * 20, col, 0.7);
  }
  g.globalAlpha = alpha;
  if (e.type === 'geoBlackhole') {
    const active = e.geoActive,
      r = e.r;
    g.globalAlpha = active ? 0.95 : 0.48;
    geoCircle(g, e.x, e.y, r + 5, col, 2);
    for (let i = 0; i < 3; i++) {
      g.save();
      g.translate(e.x, e.y);
      g.rotate(geo.time * (active ? 2.4 : 0.65) + (i * TAU) / 3);
      g.beginPath();
      g.ellipse(0, 0, r + 10, r * 0.72, 0.35, 0.1, Math.PI * 1.4);
      g.strokeStyle = active ? '#ffb263' : col;
      g.lineWidth = 1.1;
      g.stroke();
      g.restore();
    }
    if (active) {
      g.globalAlpha = 0.35;
      geoCircle(g, e.x, e.y, r + 18 + Math.sin(geo.time * 5) * 3, '#ff436f', 1);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#01020a';
    g.beginPath();
    g.arc(e.x, e.y, r * 0.83, 0, TAU);
    g.fill();
    geoCircle(g, e.x, e.y, r * 0.88, '#ffd1a0', 0.7);
  } else {
    const tr = geo.trails.get('e' + e.id);
    if (tr?.points.length > 1 && e.type !== 'geoSnake') {
      g.globalAlpha = alpha * 0.23;
      geoPath(g, tr.points, 0, 0, 1, 0, false);
      g.strokeStyle = col;
      g.lineWidth = 1.5;
      g.stroke();
    }
    if (e.geoTail) {
      const chain = [[e.x, e.y], ...e.geoTail];
      g.globalAlpha = alpha * 0.35;
      geoPath(g, chain, 0, 0, 1, 0, false);
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.stroke();
      for (let i = 0; i < e.geoTail.length; i++) {
        const q = e.geoTail[i],
          prev = i ? e.geoTail[i - 1] : [e.x, e.y],
          angle = Math.atan2(prev[1] - q[1], prev[0] - q[0]),
          r = Math.max(0.6, 4.6 - i * 0.2);
        g.globalAlpha = alpha * Math.max(0.1, 1 - i * 0.047);
        geoPath(
          g,
          [
            [1, 0],
            [0, -1],
            [-1, 0],
            [0, 1],
          ],
          q[0],
          q[1],
          r,
          angle,
        );
        geoStroke(g, col, 1.2, false);
      }
    }
    g.globalAlpha = alpha;
    geoPath(g, geoShape(e.type), e.x, e.y, e.r, a);
    g.fillStyle = col;
    g.globalAlpha *= 0.045;
    g.fill();
    g.globalAlpha = alpha;
    geoStroke(g, e.hit > 0 ? '#ffffff' : col, 1.85);
    if (e.type === 'geoSpinner') {
      g.globalAlpha = alpha * 0.7;
      geoPath(g, geoShape(e.type), e.x, e.y, e.r * 0.53, -a);
      geoStroke(g, col, 1, false);
    }
    if (e.type === 'geoRepulsor') {
      if (e.tell <= 0 && e.geoDash <= 0) {
        g.beginPath();
        g.arc(e.x, e.y, e.r + 4, a - 0.95, a + 0.95);
        g.strokeStyle = col;
        g.lineWidth = 2;
        g.stroke();
      }
      geoPath(g, geoShape(e.type), e.x - Math.cos(a) * 7, e.y - Math.sin(a) * 7, e.r * 0.77, a);
      geoStroke(g, col, 1.4, false);
      if (e.tell > 0) {
        g.globalAlpha = 0.35;
        g.setLineDash([5, 8]);
        g.beginPath();
        g.moveTo(e.x, e.y);
        g.lineTo(e.x + Math.cos(a) * 140, e.y + Math.sin(a) * 140);
        g.stroke();
        g.setLineDash([]);
      }
    }
    if (e.type === 'geoWeaver') {
      g.globalAlpha = alpha * 0.65;
      for (const off of [-1, 1]) {
        g.beginPath();
        g.moveTo(e.x + off * e.r * 0.6, e.y - e.r * 0.55);
        g.lineTo(e.x + off * e.r * 0.6, e.y + e.r * 0.55);
        g.strokeStyle = col;
        g.lineWidth = 0.6;
        g.stroke();
      }
    }
  }
  if (e.hp < e.maxHp && e.type === 'geoBlackhole') {
    g.globalAlpha = 0.8;
    g.beginPath();
    g.arc(e.x, e.y, e.r + 27, -Math.PI / 2, -Math.PI / 2 + (TAU * e.hp) / e.maxHp);
    g.strokeStyle = '#ffe1a1';
    g.lineWidth = 1.2;
    g.stroke();
  }
  g.globalAlpha = 1;
}
