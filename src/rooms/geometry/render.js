import { ARENA_H, ARENA_W, C, TAU } from '../../core/constants.js';
import { ctx } from '../../core/dom.js';
import { clamp, norm, rnd } from '../../core/math.js';
import { simRandom } from '../../core/random.js';
import { settings } from '../../core/storage.js';
import { GEO_SPECS } from './data.js';
import { isGeoEnemy } from './enemies.js';
import {
  GEO_SHIP_BODY,
  PICKUP_ITEM_LABELS,
  PICKUP_WEAPON_LABELS,
  geo,
  geoAngle,
  geoBloom,
  geoImpulse,
  geoLight,
  geoRandom,
  geoShape,
  geoStroke,
  isGeoRoom,
  resetGeometry,
} from './room.js';
import { doors } from '../../content/doors.js';
import { WEAPONS } from '../../content/weapons.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { mouse, touch } from '../../input/keys.js';
import { coopEvent } from '../../net/link.js';
import { COOP_COLORS, coop } from '../../net/state.js';
import { upright, view } from '../../render/camera.js';
import {
  drawPerkEffects,
  drawProtectionStar,
  drawSponsorGift,
  drawTacticalRoll,
  drawTimedProtection,
} from '../../render/effects.js';
import { drawCircuitWorld, drawExtendedFloor } from '../../render/floor.js';
import { pxText } from '../../render/font.js';
import { drawUnit } from '../../render/units.js';
import { portalList } from '../../sim/doors.js';
import { world } from '../../sim/state.js';
import { pres } from '../../ui/state.js';
/** @typedef {import('./room.js').GeoTrail} GeoTrail */

/** @type {Record<string, string>} */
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
export function geoParticleCap() {
  const cap = dv('fx.cap');
  return Math.min(cap, settings.fx ? (touch.used ? 1100 : cap) : 420);
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} vx
 * @param {number} vy
 * @param {string} color
 */
export function geoParticle(x, y, vx, vy, color, life = 0.6, size = 1, kind = 0, angle = 0, spin = 0) {
  const cap = geoParticleCap();
  if (geo.particles.length >= cap) return;
  life *= dv('fx.life');
  geo.particles.push({ x, y, px: x, py: y, vx, vy, c: color, t: life, max: life, size, kind, angle, spin });
}
/**
 * @param {number} x
 * @param {number} y
 * @param {string} color
 */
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
/** @param {number} dt */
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
/**
 * @param {CanvasRenderingContext2D} g
 * @param {number[][]} points
 */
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
/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {string} color
 */
export function geoCircle(g, x, y, r, color, width = 1.2) {
  g.beginPath();
  g.arc(x, y, Math.max(0.01, r), 0, TAU);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}
/** @param {CanvasRenderingContext2D} g */
export function geoBackdrop(g) {
  if (!pres.geoBackdropCache) {
    pres.geoBackdropCache = g.createRadialGradient(480, 280, 50, 480, 280, 520);
    pres.geoBackdropCache.addColorStop(0, '#071322');
    pres.geoBackdropCache.addColorStop(1, '#02040c');
  }
  return pres.geoBackdropCache;
}
/** @param {CanvasRenderingContext2D} g */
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
/** @param {CanvasRenderingContext2D} g */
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
/**
 * @param {CanvasRenderingContext2D} g
 * @param {Enemy} e
 */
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
    if (/** @type {number} */ (tr?.points.length) > 1 && e.type !== 'geoSnake') {
      g.globalAlpha = alpha * 0.23;
      geoPath(g, /** @type {GeoTrail} */ (tr).points, 0, 0, 1, 0, false);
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
/**
 * @param {CanvasRenderingContext2D} g
 * @param {Player} q
 */
export function drawGeoPlayer(g, q) {
  if (drawTacticalRoll(g, q)) return;
  if (q.deadT > 0) return;
  drawTimedProtection(g, q, true);
  const col = COOP_COLORS[q.pid ?? 0] || '#80f9ff',
    a = q.aim;
  const tr = geo.trails.get('p' + (q.pid ?? 0));
  if (/** @type {number} */ (tr?.points.length) > 1) {
    g.globalAlpha = 0.4;
    geoPath(g, /** @type {GeoTrail} */ (tr).points, 0, 0, 1, 0, false);
    g.strokeStyle = '#64deff';
    g.lineWidth = 2.4;
    g.stroke();
  }
  const pulse = 0.86 + 0.14 * Math.sin(geo.time * 6.2),
    outline = q.hit > 0 ? '#ffffff' : col,
    core = '#081d31';
  if (q.invuln > 0 || q.shield > 0) {
    g.globalAlpha = 0.25 + 0.13 * Math.sin(geo.time * 5);
    geoCircle(g, q.x, q.y, 24, col, 1.2);
    if (q.shield > 0) geoCircle(g, q.x, q.y, 28, '#b2fff0', 1);
  }
  g.globalAlpha = 1;
  g.save();
  g.translate(q.x, q.y);
  g.rotate(a);
  const body = GEO_SHIP_BODY;
  g.beginPath();
  body.forEach((pt, i) => {
    const x = pt[0],
      y = pt[1];
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  });
  g.closePath();
  g.fillStyle = core;
  g.fill();
  g.strokeStyle = outline;
  g.lineWidth = 2.2;
  g.stroke();
  g.beginPath();
  g.arc(-3.5, 0, 4.3, 0, TAU);
  g.fillStyle = '#103451';
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(-7.5, -4.5);
  g.lineTo(-11.5, -9.5);
  g.lineTo(-4.5, -7);
  g.moveTo(-7.5, 4.5);
  g.lineTo(-11.5, 9.5);
  g.lineTo(-4.5, 7);
  g.moveTo(0, -7.5);
  g.lineTo(4.2, -12);
  g.lineTo(6.4, -6.6);
  g.moveTo(0, 7.5);
  g.lineTo(4.2, 12);
  g.lineTo(6.4, 6.6);
  g.strokeStyle = outline;
  g.lineWidth = 1.4;
  g.stroke();
  g.beginPath();
  g.moveTo(5.5, -2.2);
  g.lineTo(14.5, -2.2);
  g.lineTo(16.8, -0.7);
  g.lineTo(16.8, 0.7);
  g.lineTo(14.5, 2.2);
  g.lineTo(5.5, 2.2);
  g.closePath();
  g.fillStyle = '#0d2740';
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(13.5, -1.5);
  g.lineTo(19.5, -1.5);
  g.lineTo(20.8, 0);
  g.lineTo(19.5, 1.5);
  g.lineTo(13.5, 1.5);
  g.closePath();
  g.fillStyle = '#9eefff';
  g.globalAlpha = 0.45 * pulse;
  g.fill();
  g.globalAlpha = 1;
  g.stroke();
  g.beginPath();
  g.moveTo(9.5, 0);
  g.lineTo(21.5, 0);
  g.strokeStyle = '#b7f9ff';
  g.lineWidth = 1.1;
  g.globalAlpha = 0.55 + 0.2 * Math.sin(geo.time * 8.5);
  g.stroke();
  g.globalAlpha = 1;
  g.beginPath();
  g.moveTo(-10.5, 0);
  g.lineTo(-18.5, -4.5);
  g.lineTo(-16.2, 0);
  g.lineTo(-18.5, 4.5);
  g.closePath();
  g.fillStyle = '#0a2033';
  g.fill();
  g.strokeStyle = outline;
  g.lineWidth = 1.4;
  g.stroke();
  g.beginPath();
  g.moveTo(-17.2, 0);
  g.lineTo(-21.5, 0);
  g.strokeStyle = '#7fe8ff';
  g.lineWidth = 1.2;
  g.globalAlpha = 0.6 + 0.24 * Math.sin(geo.time * 10 + (q.pid ?? 0));
  g.stroke();
  g.globalAlpha = 1;
  g.restore();
  g.globalAlpha = 0.24;
  geoPath(
    g,
    [
      [1, 0],
      [0, -1],
      [-1, 0],
      [0, 1],
    ],
    q.x,
    q.y,
    16.5,
    0.78539816339 + a,
  );
  g.fillStyle = outline;
  g.fill();
  g.globalAlpha = 1;
  if (q.vehicle) {
    g.globalAlpha = 0.6;
    geoPath(
      g,
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ],
      q.x,
      q.y,
      22,
      a,
    );
    geoStroke(g, col, 1, false);
    g.globalAlpha = 1;
  }
  if (coop.running) {
    g.save();
    g.translate(q.x, q.y);
    g.rotate(-view.rotation);
    g.font = 'bold 8px "Courier New",monospace';
    g.textAlign = 'center';
    g.fillStyle = col;
    g.fillText('P' + ((q.pid ?? 0) + 1), 0, -29);
    g.restore();
  }
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {Thing} item
 */
export function drawGeoPickup(g, item) {
  if (item.collected || (item.t < 1.5 && Math.floor(geo.time * 6) % 2)) return;
  const isGem = item.type === 'geom',
    weapon = WEAPONS[item.type],
    col = isGem
      ? '#8dff65'
      : weapon?.color || (item.type === 'nuke' ? '#ff76df' : item.type === 'shield' ? '#69ffef' : '#ffe08a');
  const y = item.y + Math.sin(geo.time * 3 + item.bob) * (isGem ? 1.5 : 3),
    r = isGem ? 3.3 : 10;
  g.globalAlpha = isGem ? 0.9 : 0.82;
  geoPath(
    g,
    [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ],
    item.x,
    y,
    r,
  );
  geoStroke(g, col, isGem ? 1.2 : 1.5, false);
  if (isGem) {
    g.globalAlpha = 0.65;
    g.fillStyle = col;
    g.fill();
  } else {
    g.save();
    g.translate(item.x, y);
    g.rotate(-view.rotation);
    g.textAlign = 'center';
    g.fillStyle = col;
    g.font = 'bold 8px "Courier New",monospace';
    if (item.type === 'invulnerability') {
      drawProtectionStar(g, 0, 0, 8, C.gold);
      g.fillText('INVULN', 0, -19);
      g.restore();
      g.globalAlpha = 1;
      return;
    }
    const label = weapon ? PICKUP_WEAPON_LABELS[item.type] : PICKUP_ITEM_LABELS[item.type] || 'PRIZE';
    g.fillText(label, 0, -15);
    g.fillText(weapon ? '+' : item.type === 'nuke' ? 'B' : item.type === 'shield' ? 'S' : '$', 0, 3);
    g.restore();
  }
  g.globalAlpha = 1;
}
/** @param {CanvasRenderingContext2D} g */
export function drawGeoShots(g) {
  for (const b of world.bullets) {
    const n = norm(b.vx, b.vy),
      color = WEAPONS[b.type]?.color || '#9bfeff',
      len = b.type === 'laser' ? 32 : b.type === 'rocket' ? 20 : 16,
      width = b.type === 'laser' ? (b.r || 3) / 3 : 1;
    g.globalAlpha = 0.22;
    g.strokeStyle = color;
    g.lineWidth = 5 * width;
    g.beginPath();
    g.moveTo(b.x - n.x * len, b.y - n.y * len);
    g.lineTo(b.x, b.y);
    g.stroke();
    g.globalAlpha = 1;
    g.lineWidth = 1.3 * width;
    g.strokeStyle = b.type === 'blaster' ? '#9cfcff' : color;
    g.beginPath();
    for (const sign of [-1, 1]) {
      const ox = -n.y * 2 * sign * width,
        oy = n.x * 2 * sign * width;
      g.moveTo(b.x - n.x * len + ox, b.y - n.y * len + oy);
      g.lineTo(b.x + ox, b.y + oy);
    }
    g.stroke();
    g.fillStyle = '#ecffff';
    g.fillRect(b.x - 1, b.y - 1, 2, 2);
  }
  for (const q of world.shotLines) {
    g.globalAlpha = clamp(q.t / q.max, 0, 1);
    g.beginPath();
    g.moveTo(q.x, q.y);
    g.lineTo(q.ex, q.ey);
    geoStroke(g, q.color, 1.25);
  }
  for (const f of world.flames) {
    g.globalAlpha = clamp(f.t / f.max, 0, 0.75);
    geoCircle(g, f.x, f.y, f.size * (1 - f.t / f.max + 0.4), '#ffb84f', 1.8);
  }
  for (const b of world.enemyBullets) {
    g.globalAlpha = 1;
    geoCircle(g, b.x, b.y, b.r, '#ff698e', 1.8);
  }
  g.globalAlpha = 1;
}
/** @param {CanvasRenderingContext2D} g */
export function drawGeoParticles(g) {
  // One path per colour and opacity band, not one shadow blur per particle.
  const batches = new Map();
  for (const p of geo.particles) {
    const level = Math.min(3, Math.floor((p.t / p.max) * 4)),
      key = p.c + '|' + level;
    let bucket = batches.get(key);
    if (!bucket) {
      bucket = { color: p.c, level, items: [] };
      batches.set(key, bucket);
    }
    bucket.items.push(p);
  }
  for (const b of batches.values()) {
    g.globalAlpha = (b.level + 1) * 0.24;
    g.strokeStyle = b.color;
    g.lineWidth = 1.1;
    g.beginPath();
    for (const p of b.items) {
      if (p.kind === 1) {
        const x = Math.cos(p.angle) * p.size,
          y = Math.sin(p.angle) * p.size;
        g.moveTo(p.x - x, p.y - y);
        g.lineTo(p.x + x, p.y + y);
      } else {
        const len = Math.hypot(p.vx, p.vy),
          trail = Math.min(22, 2 + len * 0.042);
        g.moveTo(p.x - (p.vx / (len || 1)) * trail, p.y - (p.vy / (len || 1)) * trail);
        g.lineTo(p.x, p.y);
      }
    }
    g.stroke();
  }
  for (const e of geo.waves) {
    const f = e.t / e.max;
    if (settings.fx) {
      g.globalAlpha = (1 - f) * (e.r > 200 ? 0.7 : 0.5);
      geoCircle(g, e.x, e.y, 4 + e.r * (1 - Math.pow(1 - f, 2)), e.c, Math.max(0.45, 2.4 * (1 - f)));
    }
    if (f < 0.14) {
      g.globalAlpha = (1 - f / 0.14) * 0.6;
      geoCircle(g, e.x, e.y, 4 + f * 20, '#ffffff', 2);
    }
  }
  // Convert legacy muzzle, wipe, and pickup particles to light streaks in this room.
  for (const p of world.particles) {
    g.globalAlpha = Math.min(0.6, p.t / 0.2);
    g.strokeStyle = p.c;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x - p.vx * 0.018, p.y - p.vy * 0.018);
    g.stroke();
  }
  for (const e of world.explosions) {
    const f = e.t / e.max;
    g.globalAlpha = (1 - f) * 0.7;
    geoCircle(g, e.x, e.y, Math.max(3, e.r * (e.shock ? f : 0.3 + f)), e.color, 2);
  }
  g.globalAlpha = 1;
}
export function drawGeometryWorld() {
  if (!geo.active) resetGeometry(true);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  drawGeoGrid(ctx);
  drawExtendedFloor();
  const g = geoLight;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, ARENA_W, ARENA_H);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  drawGeoDoors(g);
  for (const item of world.pickups) drawGeoPickup(g, item);
  for (const e of world.enemies) if (!e.dead && isGeoEnemy(e)) drawGeoEnemy(g, e);
  for (const q of coop.running ? coop.players.filter((q) => q.connected && q.lives > 0) : [world.p])
    drawGeoPlayer(g, q);
  drawGeoShots(g);
  drawGeoParticles(g);
  // Downsample before blur. The bloom costs the same for ten sparks or a thousand.
  if (settings.geoGlow) {
    geoBloom.setTransform(1, 0, 0, 1, 0, 0);
    geoBloom.clearRect(0, 0, 320, 187);
    geoBloom.imageSmoothingEnabled = true;
    geoBloom.drawImage(geo.light, 0, 0, 320, 187);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.filter = 'blur(7px)';
    ctx.globalAlpha = Math.min(1, (settings.fx ? 0.72 : 0.42) * dv('fx.glow'));
    ctx.drawImage(geo.bloom, 0, 0, ARENA_W, ARENA_H);
    ctx.filter = 'blur(2px)';
    ctx.globalAlpha = Math.min(1, 0.65 * dv('fx.glow'));
    ctx.drawImage(geo.bloom, 0, 0, ARENA_W, ARENA_H);
    ctx.restore();
  }
  ctx.drawImage(geo.light, 0, 0);
  for (const e of world.enemies) if (!e.dead && !isGeoEnemy(e)) upright(e.x, e.y, () => drawUnit(e, e.type));
  drawCircuitWorld();
  drawPerkEffects();
  for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  for (const f of world.floaters)
    if (!f.damage) {
      ctx.globalAlpha = clamp(f.t / 0.25, 0, 1) * 0.85;
      upright(f.x, f.y, () => pxText(f.text, f.x, f.y, Math.min(f.size, 1.15), f.color, 'center'));
    }
  ctx.globalAlpha = 1;
  if (mouse.active && world.state.mode === 'play' && !touch.used) {
    const x = mouse.x,
      y = mouse.y;
    ctx.strokeStyle = '#a6eeff';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x - 3, y);
    ctx.moveTo(x + 3, y);
    ctx.lineTo(x + 7, y);
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x, y - 3);
    ctx.moveTo(x, y + 3);
    ctx.lineTo(x, y + 7);
    ctx.stroke();
  }
  ctx.restore();
}
