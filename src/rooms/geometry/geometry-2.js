import { ARENA_H, ARENA_W, C, TAU } from '../../core/constants.js';
import { canvas, ctx } from '../../core/dom.js';
import {
  GEO_SHIP_BODY,
  PICKUP_ITEM_LABELS,
  PICKUP_WEAPON_LABELS,
  drawGeoDoors,
  drawGeoEnemy,
  drawGeoGrid,
  geo,
  geoBloom,
  geoCircle,
  geoLight,
  geoPath,
  geoStroke,
  isGeoEnemy,
  resetGeometry,
} from './geometry-1.js';
import { drawExtendedFloor } from '../tilt/assault.js';
import { WEAPONS } from '../../content/weapons.js';
import { COOP_COLORS, clamp, coop, norm, settings } from '../../game/010-core.js';
import { pres, setMode, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { mouse, pxText, touch } from '../../game/030-font-sprites-prizes.js';
import { enterImmersive, resetRun, setOverlay, upright, view } from '../../game/080-camera-combat-a.js';
import { drawTacticalRoll } from '../../game/085-camera-combat-b.js';
import { drawProtectionStar, drawTimedProtection } from '../../game/090-pickups-damage.js';
import { drawCircuitWorld, enterCircuitRoom } from '../../game/180-circuit-travel.js';
import { drawUnit } from '../../game/210-update.js';
import { drawPerkEffects, drawSponsorGift } from '../../game/220-draw.js';
import { updateHUD } from '../../game/230-render-hud.js';
import { recordCheckpoint } from '../../game/280-records.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { devDisable } from '../../game/420-dev-tools-2.js';
import { flightStart } from '../../game/985-flight-recorder.js';
export function drawGeoPlayer(g, q) {
  if (drawTacticalRoll(g, q)) return;
  if (q.deadT > 0) return;
  drawTimedProtection(g, q, true);
  const col = COOP_COLORS[q.pid ?? 0] || '#80f9ff',
    a = q.aim;
  const tr = geo.trails.get('p' + (q.pid ?? 0));
  if (tr?.points.length > 1) {
    g.globalAlpha = 0.4;
    geoPath(g, tr.points, 0, 0, 1, 0, false);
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
export function beginGeometryPractice() {
  if (coop.running || coop.role !== 'solo') return;
  if (dev.active) devDisable();
  recordCheckpoint();
  world.geoPractice = true;
  flightStart('geometry');
  resetRun(false);
  setMode('play');
  enterCircuitRoom('geometry', 2);
  world.circuit.path = ['geometry'];
  world.circuit.edges = [];
  setOverlay(null);
  enterImmersive();
  canvas.focus({ preventScroll: true });
  updateHUD(true);
}
export function leaveGeometryPractice() {
  if (!world.geoPractice) return;
  clearInterval(pres.perkTimer);
  pres.perkTimer = 0;
  world.geoPractice = false;
  audio.stopVoice();
  resetRun(true);
  setOverlay('titleOverlay');
  updateHUD(true);
}
