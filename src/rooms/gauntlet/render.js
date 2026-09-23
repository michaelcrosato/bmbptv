import { ARENA_H, ARENA_W, TAU } from '../../core/constants.js';
import { ctx } from '../../core/dom.js';
import { G_HEROES } from './data.js';
import { isGEnemy } from './enemies.js';
import { gHero } from './player.js';
import { G_GATES, G_SOURCES, G_TELEPORTS, G_TORCHES, gRune, gRuntime, gState, gStone, gTrap, gWalls } from './room.js';
import { geoRandom } from '../geometry/room.js';
import { doors } from '../../content/doors.js';
import { WEAPONS } from '../../content/weapons.js';
import { coop, rnd, settings, simRandom } from '../../game/010-core.js';
import { pres, world } from '../../game/018-state.js';
import { ellipse, floorCanvas, line, mouse, pxText, rect, ring, touch } from '../../game/030-font-sprites-prizes.js';
import { screenVector, upright } from '../../game/080-camera-combat-a.js';
import { drawTacticalRoll } from '../../game/085-camera-combat-b.js';
import { drawTimedProtection } from '../../game/090-pickups-damage.js';
import { hasOpenDoor } from '../../game/170-rooms-blueprints-2.js';
import { drawCircuitWorld } from '../../game/180-circuit-travel.js';
import { GAUNTLET_PICKUPS } from '../../game/200-player-enemies.js';
import { drawUnit } from '../../game/210-update.js';
import {
  drawEffects,
  drawExpansionEffects,
  drawExtendedFloor,
  drawPerkEffects,
  drawPickup,
  drawPlayerVehicle,
  drawSponsorGift,
} from '../../game/220-draw.js';
import { coopEvent } from '../../game/250-coop-net-1.js';
import { coopDrawPlayer } from '../../game/265-coop-net-b.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { cameraDepth } from '../../game/480-view-route.js';
/**
 * @param {number} x
 * @param {number} y
 */
export function gBurst(x, y, color = '#d5b06b', power = 1, send = true) {
  const count = Math.round((settings.fx ? 24 : 8) * power * dv('gnt.particles'));
  for (let i = 0; i < count; i++) {
    const a = simRandom() * TAU,
      v = rnd(30, 180) * Math.sqrt(power);
    gRuntime.fx.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: rnd(0.3, 0.85),
      max: 0.85,
      color,
      spin: rnd(-8, 8),
      angle: rnd(0, TAU),
      size: rnd(1.5, 4.5),
      kind: i % 4,
    });
  }
  gRuntime.fx.push({ x, y, life: 0.5, max: 0.5, color, kind: 4, size: 36 * power });
  if (gRuntime.fx.length > dv('gnt.particleCap')) gRuntime.fx.splice(0, gRuntime.fx.length - dv('gnt.particleCap'));
  if (send && coop.running && coop.role === 'host') coopEvent('gBurst', { x, y, color, power });
}
/** @param {number} dt */
export function gUpdateFX(dt) {
  for (const q of gRuntime.fx) {
    q.life -= dt;
    if (q.kind === 4) continue;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vx *= Math.exp(-3 * dt);
    q.vy *= Math.exp(-3 * dt);
    q.angle += q.spin * dt;
  }
  gRuntime.fx = gRuntime.fx.filter((q) => q.life > 0);
}
// Draw the keep with local canvas shapes. No remote textures or copied sprites.
export const gTorch = document.createElement('canvas');
/**
 * @param {number[][]} points
 * @param {string | null} fill
 * @param {string | null} [stroke]
 * @param {number} [width]
 * @param {CanvasRenderingContext2D} [c]
 */
export function gPath(points, fill, stroke = null, width = 1, c = ctx) {
  c.beginPath();
  points.forEach((pt, i) => (i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1])));
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}
export function gPaintFloor() {
  const c = /** @type {CanvasRenderingContext2D} */ (floorCanvas.getContext('2d')),
    rand = geoRandom(19585);
  c.clearRect(0, 0, ARENA_W, ARENA_H);
  c.fillStyle = '#141717';
  c.fillRect(0, 0, ARENA_W, ARENA_H);
  for (let y = 64; y < 492; y += 32)
    for (let x = 56; x < 904; x += 32) {
      const v = rand(),
        col = v < 0.2 ? '#343a36' : v < 0.65 ? '#3b4039' : '#414439';
      c.fillStyle = '#171e1d';
      c.fillRect(x, y, 32, 32);
      c.fillStyle = col;
      c.fillRect(x + 1, y + 1, 30, 30);
      c.fillStyle = '#565b492c';
      c.fillRect(x + 2, y + 2, 28, 2);
      c.fillStyle = '#1c252446';
      c.fillRect(x + 2, y + 29, 29, 2);
      if (rand() < 0.18) {
        c.strokeStyle = '#252d29';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x + 9, y + 2);
        c.lineTo(x + 13, y + 11);
        c.lineTo(x + 8, y + 17);
        c.stroke();
      }
      if (rand() < 0.25) {
        c.fillStyle = '#73785328';
        c.fillRect(x + rand() * 22 + 3, y + rand() * 22 + 3, 3, 2);
      }
    }
  // Worn ceremonial carpet and inlaid rings.
  c.fillStyle = '#471f2c';
  c.fillRect(378, 122, 204, 137);
  c.strokeStyle = '#ae855533';
  c.lineWidth = 4;
  c.strokeRect(383, 127, 194, 127);
  c.fillStyle = '#782e393d';
  for (let y = 129; y < 249; y += 9) c.fillRect(386, y, 188, 3);
  gRune(480, 192, 51, '#d3b16d66', 0, c);
  gRune(480, 392, 43, '#81987e36', 0, c);
  for (const s of G_SOURCES) {
    c.fillStyle = '#10191860';
    c.beginPath();
    c.ellipse(s.x, s.y + 8, 55, 31, 0, 0, TAU);
    c.fill();
    gRune(s.x, s.y, 37, '#62958044', 0, c);
  }
  for (let i = 0; i < 90; i++) {
    const x = 70 + rand() * 815,
      y = 87 + rand() * 386;
    if (x > 330 && x < 630 && y < 300) continue;
    if (rand() < 0.5) {
      c.fillStyle = '#54634355';
      c.fillRect(x, y, rand() * 8 + 2, 2);
      c.fillRect(x + 2, y - 2, 2, 5);
    } else {
      c.fillStyle = '#77736455';
      c.fillRect(x, y, 3, 2);
    }
  }
  c.save();
  c.globalAlpha = 0.34;
  for (const [x, y] of [
    [98, 362],
    [856, 155],
    [248, 113],
    [691, 469],
  ]) {
    c.fillStyle = '#bdaf8a';
    c.fillRect(x - 3, y - 3, 6, 6);
    c.fillStyle = '#252820';
    c.fillRect(x - 2, y - 1, 1, 2);
    c.fillRect(x + 1, y - 1, 1, 2);
    c.fillStyle = '#aaa388';
    c.fillRect(x - 10, y + 8, 14, 2);
  }
  c.restore();
}
/**
 * @param {import('./room.js').GWall} w
 * @param {boolean} open
 */
export function gDrawGate(w, open) {
  if (open) return;
  const t = gState()?.time || 0,
    color = w.key === 'gate' ? '#d4ae59' : w.key === 'crown' ? '#a4acc0' : '#8c75b2';
  rect(w.x + 4, w.y + 5, w.w, w.h, '#081210b0');
  rect(w.x, w.y, w.w, w.h, '#212525');
  if (w.w > w.h) {
    for (let x = w.x + 4; x < w.x + w.w; x += 9) {
      rect(x, w.y, 3, w.h, color);
      rect(x + 1, w.y, 1, w.h, '#e8d7a27d');
    }
    rect(w.x, w.y + 7, w.w, 4, '#6f5a39');
    rect(w.x, w.y + 23, w.w, 4, '#6f5a39');
  } else {
    for (let y = w.y + 3; y < w.y + w.h; y += 9) {
      rect(w.x, y, w.w, 3, color);
    }
    rect(w.x + 5, w.y, 3, w.h, color);
    rect(w.x + 23, w.y, 3, w.h, color);
  }
  if (w.key === 'gate')
    upright(480, 288, () => {
      rect(469, 277, 22, 22, '#302719');
      ring(480, 284, 4, '#f2d386', 2);
      rect(478, 287, 4, 7, '#f2d386');
    });
  else {
    ctx.globalAlpha = 0.5;
    gRune(w.x + w.w / 2, w.y + w.h / 2, 11, color, settings.fx ? t * 0.35 : 0);
    ctx.globalAlpha = 1;
  }
}
export function gDrawTeleports() {
  const g = gState();
  for (const [i, q] of G_TELEPORTS.entries()) {
    ctx.globalAlpha = 0.12;
    ellipse(q.x, q.y, 31, 25, '#b9a2ff');
    ctx.globalAlpha = 0.8;
    gRune(q.x, q.y, 23, '#b7a1e2', settings.fx ? g.time * 0.25 : 0);
    ctx.globalAlpha = 1;
    upright(q.x, q.y, () => {
      pxText(i ? 'II' : 'I', q.x, q.y - 5, 1, '#e6d2ff', 'center');
    });
  }
}
/** @param {number} i */
export function gDrawTrap(i) {
  const t = gTrap(i);
  rect(t.x, t.y, t.w, t.h, '#242b25');
  for (let y = t.y + 6; y < t.y + t.h; y += 10)
    for (let x = t.x + 7; x < t.x + t.w; x += 12) {
      ellipse(x, y, 3, 2, '#090f10');
      if (t.active)
        gPath(
          [
            [x - 4, y + 2],
            [x, y - 8],
            [x + 3, y + 2],
          ],
          '#c2c3ab',
          '#ede2c0',
          0.6,
        );
    }
  if (t.warn) {
    ctx.globalAlpha = t.active ? 0.25 : 0.16 + 0.1 * Math.sin(pres.clock * 12);
    rect(t.x, t.y, t.w, t.h, t.active ? '#f28856' : '#efbe69');
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#e4b668';
    ctx.lineWidth = 1;
    ctx.strokeRect(t.x, t.y, t.w, t.h);
  }
}
/** @param {number} side */
export function gDrawArch(side) {
  const d = doors[side],
    open = hasOpenDoor(side),
    color = open ? '#addca1' : '#796f54';
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.a);
  rect(-37, -18, 74, 38, '#131c1a');
  rect(-41, -18, 8, 43, '#646951');
  rect(33, -18, 8, 43, '#646951');
  rect(-41, -18, 82, 8, '#939078');
  for (let x = -29; x <= 29; x += 10) {
    if (!open) rect(x, -8, 4, 28, '#565c47');
  }
  line(-32, 18, 32, 18, color, 3);
  if (open) {
    ctx.globalAlpha = 0.2;
    rect(-32, -10, 64, 33, '#92f0a5');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
/** @param {Player} q */
export function gDrawHero(q) {
  if (drawTacticalRoll(ctx, q)) return;
  if (q.vehicle) {
    if (coop.running) coopDrawPlayer(q);
    else drawPlayerVehicle();
    return;
  }
  drawTimedProtection(ctx, q);
  const h = gHero(q),
    x = q.x,
    y = q.y,
    step = q.moving ? Math.sin(q.walk) * 2 : 0,
    screen = screenVector(Math.cos(q.aim), Math.sin(q.aim));
  if (q.invuln > 0 && Math.floor(pres.clock * 12) % 2 === 0) ctx.globalAlpha = 0.58;
  ellipse(x, y + 14, 13, 6, '#07100cc0');
  gPath(
    [
      [x - 9, y - 4],
      [x + 9, y - 4],
      [x + 12, y + 13 + step],
      [x, y + 9],
      [x - 11, y + 14 - step],
    ],
    h.color,
    '#182a22',
    1.5,
  );
  rect(x - 6, y + 6, 4, 12 + step, '#302c26');
  rect(x + 3, y + 6, 4, 12 - step, '#302c26');
  rect(x - 7, y + 15 + step, 6, 3, '#aca58c');
  rect(x + 2, y + 15 - step, 6, 3, '#aca58c');
  if (q.gHero === 'wizard') {
    gPath(
      [
        [x - 9, y - 3],
        [x + 9, y - 3],
        [x + 10, y + 10],
        [x - 10, y + 10],
      ],
      '#726696',
    );
    rect(x - 5, y - 13, 10, 9, '#dfba90');
    gPath(
      [
        [x - 12, y - 11],
        [x + 10, y - 11],
        [x + 3, y - 28],
        [x - 3, y - 19],
      ],
      '#8c7ab8',
      '#c7b3ed',
      1,
    );
    rect(x - 7, y - 2, 14, 3, '#b8a25c');
  } else if (q.gHero === 'elf') {
    rect(x - 5, y - 13, 10, 10, '#dfb68a');
    gPath(
      [
        [x - 9, y - 11],
        [x + 8, y - 11],
        [x + 11, y - 23],
        [x - 4, y - 18],
      ],
      '#72915e',
      '#aec989',
      1,
    );
    line(x + 4, y - 16, x + 14, y - 25, '#d4c2a2', 2);
    rect(x - 7, y - 3, 14, 11, '#658053');
    rect(x - 7, y + 6, 14, 3, '#a98a51');
  } else {
    rect(x - 8, y - 6, 16, 15, q.gHero === 'valkyrie' ? '#85a6a4' : '#ac9a75');
    rect(x - 5, y - 15, 11, 11, '#d9c9a7');
    rect(x - 7, y - 18, 14, 6, '#a8aea0');
    rect(x - 1, y - 17, 3, 12, '#657b74');
    if (q.gHero === 'warrior') {
      gPath(
        [
          [x - 7, y - 17],
          [x - 13, y - 22],
          [x - 11, y - 12],
          [x - 7, y - 10],
        ],
        '#bda67b',
      );
      gPath(
        [
          [x + 7, y - 17],
          [x + 13, y - 22],
          [x + 11, y - 12],
          [x + 7, y - 10],
        ],
        '#bda67b',
      );
    } else {
      gPath(
        [
          [x - 5, y - 19],
          [x - 2, y - 28],
          [x + 3, y - 26],
          [x + 6, y - 18],
        ],
        '#e8dfba',
      );
    }
    rect(x - 9, y - 5, 4, 5, '#d6d4b0');
    rect(x + 5, y - 5, 4, 5, '#d6d4b0');
    rect(x - 8, y + 5, 16, 3, '#8c673f');
    rect(x - 2, y + 5, 4, 3, '#e7c781');
  }
  ctx.save();
  ctx.translate(x + screen.x * 8, y + screen.y * 8);
  ctx.rotate(Math.atan2(screen.y, screen.x));
  rect(0, -2, 16, 4, '#896241');
  if (q.weapon !== 'blaster') {
    rect(9, -4, 14, 8, WEAPONS[q.weapon]?.color || h.color);
    rect(21, -2, 8, 4, '#ded8b2');
  } else if (q.gHero === 'warrior') {
    gPath(
      [
        [12, -3],
        [19, -9],
        [24, -7],
        [22, 7],
        [17, 8],
        [12, 3],
      ],
      '#c6c8b9',
      '#f3e0bb',
      1,
    );
  } else if (q.gHero === 'valkyrie') {
    gPath(
      [
        [17, -4],
        [29, 0],
        [17, 4],
      ],
      '#d8e9db',
    );
  } else if (q.gHero === 'wizard') {
    ellipse(16, 0, 5, 5, '#b09bea');
    ellipse(16, 0, 2, 2, '#f5eaff');
  } else {
    ctx.strokeStyle = '#d1b780';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(7, 0, 11, -1.1, 1.1);
    ctx.stroke();
    line(12, -10, 12, 10, '#d6ceb4', 1);
  }
  ctx.restore();
  if (q.shield > 0) {
    ctx.globalAlpha = 0.4;
    ring(x, y, 21, '#a0e1dd', 1.5);
    ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 1;
  if (coop.running) {
    pxText(
      q.name || 'P' + /** @type {number} */ (/** @type {number} */ (q.pid) + 1),
      x,
      y - 33,
      0.8,
      q.color || h.color,
      'center',
    );
  }
}
/**
 * A Gauntlet monster to draw: a live enemy, or the Hollow King's statue shown before he wakes.
 * @typedef {Pick<Enemy, 'type' | 'x' | 'y' | 'r' | 'hp' | 'maxHp'> & Record<string, any>} GMonster
 */
/** @param {GMonster} e */
export function gDrawMonster(e) {
  const x = e.x,
    y = e.y,
    t = gState()?.time || pres.clock,
    step = Math.sin(e.walk) * 2,
    col = e.hit > 0 ? '#fff3ce' : null;
  if (e.spawn > 0) {
    ctx.globalAlpha = 0.5;
    gRune(x, y, 25, '#90c99b', t);
    ctx.globalAlpha = 0.5 + 0.35 * Math.sin(e.spawn * 25);
  }
  ellipse(x, y + 13, e.r * 1.2, e.r * 0.45, '#08110dd0');
  if (e.type === 'gGenerator') {
    const glow =
      e.gKind === 'gGhost'
        ? '#a2e6db'
        : e.gKind === 'gDemon'
          ? '#eeaa71'
          : e.gKind === 'gLobber'
            ? '#cea3ef'
            : '#b2d784';
    ctx.globalAlpha *= 0.3;
    ellipse(x, y, 28, 33, glow);
    ctx.globalAlpha = e.spawn > 0 ? 0.7 : 1;
    rect(x - 22, y + 7, 44, 10, '#252e28');
    rect(x - 19, y - 27, 38, 38, col || '#646c55');
    rect(x - 15, y - 24, 30, 3, '#a2a185');
    rect(x - 13, y - 19, 26, 30, '#142923');
    gPath(
      [
        [x - 13, y - 7],
        [x - 8, y - 18],
        [x + 8, y - 18],
        [x + 13, y - 7],
        [x + 13, y + 11],
        [x - 13, y + 11],
      ],
      '#142423',
    );
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 12, y - 19, 24, 29);
    ctx.clip();
    ctx.globalAlpha = 0.32 + 0.18 * Math.sin(t * 3 + e.id);
    gRune(x, y - 3, 15, glow, -t * 0.8);
    ctx.globalAlpha = 1;
    ctx.restore();
    for (const sx of [-19, 15]) {
      rect(x + sx, y - 25, 4, 38, '#858a68');
      for (let dy = -18; dy < 13; dy += 9) rect(x + sx, y + dy, 4, 1, '#444f3f');
    }
    gPath(
      [
        [x - 23, y - 24],
        [x, y - 36],
        [x + 23, y - 24],
      ],
      '#6e765b',
      '#92977a',
      1,
    );
    ellipse(x, y - 25, 4, 4, glow);
    line(x - 6, y - 25, x + 6, y - 25, '#eaf2bb', 1);
    rect(x - 23, y + 23, 46, 4, '#0d1a17');
    rect(x - 22, y + 24, 44 * Math.max(0, e.hp / e.maxHp), 2, glow);
    pxText(e.gSource !== undefined ? 'SEAL ' + (e.gSource + 1) : 'SPAWNER', x, y + 32, 0.7, glow, 'center');
  } else if (e.type === 'gGhost' || e.type === 'gDeath') {
    const death = e.type === 'gDeath';
    ctx.globalAlpha *= death ? 0.95 : 0.68;
    gPath(
      [
        [x - 12, y + 12],
        [x - 10, y - 10],
        [x - 5, y - 18],
        [x + 5, y - 18],
        [x + 11, y - 10],
        [x + 13, y + 12],
        [x + 6, y + 9 + step],
        [x, y + 15],
        [x - 6, y + 10 - step],
      ],
      col || (death ? '#4d3d69' : '#a4d7c9'),
      death ? '#a388c3' : '#d6f2cf',
      1,
    );
    ellipse(x, y - 8, 6, 7, death ? '#b6adb5' : '#385a55');
    rect(x - 4, y - 10, 2, 3, death ? '#543566' : '#e5ffff');
    rect(x + 2, y - 10, 2, 3, death ? '#543566' : '#e5ffff');
    if (death) {
      rect(x - 3, y - 4, 6, 3, '#504152');
      line(x + 14, y - 18, x + 14, y + 18, '#97846c', 3);
      gPath(
        [
          [x + 14, y - 19],
          [x + 4, y - 24],
          [x - 2, y - 21],
          [x + 4, y - 28],
          [x + 18, y - 23],
        ],
        '#c8bacf',
      );
    }
  } else if (e.type === 'gWarden') {
    const color = e.gPhase === 3 ? '#c15e67' : e.gPhase === 2 ? '#926fb7' : '#976044';
    gPath(
      [
        [x - 22, y - 12],
        [x + 22, y - 12],
        [x + 30, y + 25],
        [x + 11, y + 20],
        [x, y + 29],
        [x - 12, y + 20],
        [x - 30, y + 25],
      ],
      '#512d41',
      '#9c5b65',
      1.5,
    );
    rect(x - 17, y + 8, 12, 19 + step, '#363c40');
    rect(x + 5, y + 8, 12, 19 - step, '#363c40');
    rect(x - 22, y + 24 + step, 18, 6, '#a4a898');
    rect(x + 5, y + 24 - step, 18, 6, '#a4a898');
    gPath(
      [
        [x - 23, y - 14],
        [x + 23, y - 14],
        [x + 18, y + 14],
        [x - 17, y + 14],
      ],
      col || '#737e76',
      '#bdbda1',
      2,
    );
    for (const sx of [-29, 17]) {
      rect(x + sx, y - 17, 13, 13, '#b1b29a');
      gPath(
        [
          [x + sx, y - 17],
          [x + sx + 3, y - 29],
          [x + sx + 8, y - 18],
        ],
        '#ded6ac',
      );
    }
    gRune(x, y, 11, color, t * 0.3);
    rect(x - 18, y + 10, 36, 5, '#a18350');
    rect(x - 4, y + 9, 8, 8, '#ebc786');
    rect(x - 11, y - 32, 22, 21, col || '#c2b79d');
    rect(x - 7, y - 26, 5, 5, '#392337');
    rect(x + 3, y - 26, 5, 5, '#392337');
    rect(x - 6, y - 24, 3, 2, '#ffa37f');
    rect(x + 4, y - 24, 3, 2, '#ffa37f');
    rect(x - 5, y - 16, 10, 3, '#565140');
    gPath(
      [
        [x - 14, y - 32],
        [x - 16, y - 44],
        [x - 6, y - 38],
        [x, y - 48],
        [x + 6, y - 38],
        [x + 16, y - 44],
        [x + 14, y - 32],
      ],
      '#bda05d',
      '#f3d595',
      1.5,
    );
    line(x + 36, y - 21, x + 33, y + 28, '#afa177', 4);
    gPath(
      [
        [x + 28, y - 23],
        [x + 35, y - 34],
        [x + 41, y - 23],
        [x + 35, y - 17],
      ],
      '#b497d3',
      '#e5ceff',
      1.5,
    );
    if (e.gPause > 0) {
      gRune(x, y, 41, '#d5b8e8', t);
    }
  } else {
    const robe = e.type === 'gSorcerer',
      demon = e.type === 'gDemon',
      lob = e.type === 'gLobber',
      skin = col || (demon ? '#b95c46' : lob ? '#b0a387' : robe ? '#b2a3b4' : '#8d9b65');
    rect(x - 7, y + 5, 5, 10 + step, '#322f25');
    rect(x + 2, y + 5, 5, 10 - step, '#322f25');
    rect(x - 9, y + 13 + step, 7, 3, '#9b8b65');
    rect(x + 2, y + 13 - step, 7, 3, '#9b8b65');
    if (robe) {
      gPath(
        [
          [x - 10, y - 8],
          [x + 9, y - 8],
          [x + 14, y + 15],
          [x, y + 11],
          [x - 12, y + 15],
        ],
        col || '#795a92',
        '#b390b2',
        1,
      );
      gPath(
        [
          [x - 9, y - 6],
          [x - 8, y - 17],
          [x, y - 24],
          [x + 8, y - 17],
          [x + 9, y - 6],
        ],
        '#52445f',
        '#977cad',
        1,
      );
      rect(x - 4, y - 13, 8, 5, '#1d2529');
      rect(x - 3, y - 12, 2, 2, '#c8edba');
      rect(x + 2, y - 12, 2, 2, '#c8edba');
      line(x + 14, y - 15, x + 13, y + 14, '#baa371', 2);
      ellipse(x + 14, y - 16, 4, 4, '#c2a0db');
    } else {
      rect(x - 10, y - 7, 20, 16, demon ? '#853e31' : lob ? '#564942' : '#645941');
      rect(x - 8, y - 7, 16, 7, skin);
      rect(x - 7, y - 17, 14, 13, skin);
      rect(x - 4, y - 12, 2, 2, '#111e16');
      rect(x + 3, y - 12, 2, 2, '#111e16');
      rect(x - 2, y - 7, 5, 2, '#ead9a9');
      rect(x - 10, y + 5, 20, 3, '#292e25');
      if (demon) {
        gPath(
          [
            [x - 6, y - 16],
            [x - 12, y - 23],
            [x - 11, y - 11],
          ],
          '#c4b382',
        );
        gPath(
          [
            [x + 6, y - 16],
            [x + 12, y - 23],
            [x + 11, y - 11],
          ],
          '#c4b382',
        );
        gPath(
          [
            [x - 10, y - 5],
            [x - 20, y - 12],
            [x - 19, y + 6],
            [x - 11, y + 4],
          ],
          '#95473b',
        );
        gPath(
          [
            [x + 10, y - 5],
            [x + 20, y - 12],
            [x + 19, y + 6],
            [x + 11, y + 4],
          ],
          '#95473b',
        );
      } else {
        line(x + 11, y - 4, x + 15, y + 8, '#9d8056', 3);
        if (lob) ellipse(x + 13, y - 6, 5, 5, '#c2b7a0');
        else {
          rect(x + 11, y - 15, 8, 13, '#ac9570');
          rect(x + 10, y - 12, 10, 3, '#d4b27e');
        }
      }
    }
  }
  if (e.tell > 0) {
    ellipse(x, y - 25, 4, 4, '#ffc28d');
  }
  ctx.globalAlpha = 1;
  if (!['gGenerator', 'gWarden'].includes(e.type) && e.hp < e.maxHp) {
    rect(x - 13, y - 29, 26, 3, '#131b18');
    rect(x - 12, y - 28, (24 * e.hp) / e.maxHp, 1, '#d4cb91');
  }
}
/** @param {Thing} i */
export function gDrawPickup(i) {
  if (!GAUNTLET_PICKUPS.has(i.type)) {
    drawPickup(i);
    return;
  }
  const x = i.x,
    y = i.y + (settings.fx ? Math.sin(pres.clock * 3 + i.bob) * 2 : 0);
  ellipse(x, i.y + 10, 13, 4, '#0c161ac0');
  if (i.type === 'gKey') {
    ring(x - 3, y - 6, 6, '#f2cb75', 3);
    line(x + 1, y - 1, x + 9, y + 8, '#e9bd62', 3);
    line(x + 5, y + 5, x + 9, y + 1, '#e9bd62', 3);
    line(x + 8, y + 8, x + 12, y + 4, '#e9bd62', 3);
  }
  if (i.type === 'gFood') {
    ellipse(x, y + 4, 15, 7, '#96876a');
    ellipse(x, y + 3, 12, 5, '#d6c8a0');
    ellipse(x - 2, y, 9, 6, '#a9673d');
    ellipse(x - 4, y - 2, 6, 4, '#d9a258');
    line(x + 3, y + 1, x + 12, y - 6, '#ede2ba', 3);
    ellipse(x + 12, y - 6, 3, 3, '#f1e9cc');
  }
  if (i.type === 'gPotion') {
    ctx.globalAlpha = 0.16;
    ellipse(x, y, 20, 20, '#b793ef');
    ctx.globalAlpha = 1;
    rect(x - 4, y - 14, 8, 7, '#bea278');
    gPath(
      [
        [x - 4, y - 8],
        [x + 4, y - 8],
        [x + 4, y - 3],
        [x + 10, y + 4],
        [x + 8, y + 12],
        [x - 8, y + 12],
        [x - 10, y + 4],
        [x - 4, y - 3],
      ],
      '#a58ad6',
      '#ddd4e8',
      1.2,
    );
    rect(x - 5, y + 3, 3, 7, '#e6d5ff');
  }
  if (i.type === 'gChest') {
    rect(x - 14, y - 5, 28, 19, '#774f2e');
    gPath(
      [
        [x - 14, y - 5],
        [x - 10, y - 12],
        [x + 10, y - 12],
        [x + 14, y - 5],
      ],
      '#b28348',
      '#ccaa68',
      1,
    );
    rect(x - 13, y - 5, 26, 3, '#d4b271');
    rect(x - 10, y - 10, 3, 23, '#c6a05a');
    rect(x + 7, y - 10, 3, 23, '#c6a05a');
    rect(x - 3, y - 3, 6, 8, '#ead086');
    rect(x - 1, y - 1, 2, 3, '#5a4126');
  }
  pxText(
    /** @type {Record<string, string>} */ ({ gKey: 'KEY', gFood: 'FOOD', gPotion: 'POTION', gChest: 'TREASURE' })[
      i.type
    ],
    x,
    y + 21,
    0.8,
    i.type === 'gPotion' ? '#c8b5ee' : i.type === 'gFood' ? '#bdd1a4' : '#e4c88a',
    'center',
  );
}
export function gDrawShots() {
  for (const b of world.bullets) {
    const h = b.gHero ? G_HEROES[b.gHero] : null,
      col = h?.color || WEAPONS[b.type]?.color || '#ebd6a0';
    if (!h) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.atan2(b.vy, b.vx));
      rect(-10, -2, 14, 4, col);
      rect(-4, -1, 10, 2, '#fff5d1');
      ctx.restore();
      continue;
    }
    line(b.x - b.vx * 0.014, b.y - b.vy * 0.014, b.x, b.y, col, 2);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.gHero === 'warrior' ? pres.clock * 18 : Math.atan2(b.vy, b.vx));
    if (b.gHero === 'warrior') {
      rect(-8, -1, 16, 3, '#bf9c68');
      gPath(
        [
          [1, -1],
          [3, -8],
          [9, -7],
          [9, 7],
          [3, 6],
        ],
        '#d9d9c0',
        '#eee3bb',
        1,
      );
    } else if (b.gHero === 'wizard') {
      ellipse(0, 0, 6, 6, '#b097ec');
      ellipse(0, 0, 3, 3, '#fcf2ff');
    } else {
      line(-12, 0, 6, 0, '#e8d9a6', 2);
      gPath(
        [
          [5, -3],
          [12, 0],
          [5, 3],
        ],
        col,
      );
      line(-8, -3, -5, 0, col, 1);
      line(-8, 3, -5, 0, col, 1);
    }
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of world.enemyBullets) {
    const col = b.type === 'arcane' ? '#aa8ce0' : b.type === 'royal' ? '#edc87e' : '#f49256';
    line(b.x - b.vx * 0.03, b.y - b.vy * 0.03, b.x, b.y, col, b.r || 4);
    ellipse(b.x, b.y, b.r || 4, b.r || 4, '#ffe0b2');
  }
  ctx.restore();
  for (const q of world.shotLines) {
    ctx.globalAlpha = Math.min(1, q.t / q.max);
    line(q.x, q.y, q.ex, q.ey, q.color, 2);
  }
  ctx.globalAlpha = 1;
}
export function gDrawFX() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const q of gRuntime.fx) {
    ctx.globalAlpha = Math.min(1, q.life / (q.max * 0.45));
    if (q.kind === 4) {
      ring(q.x, q.y, q.size * (1 - q.life / q.max), q.color, 1 + (2 * q.life) / q.max);
      continue;
    }
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(q.angle);
    if (q.kind === 0)
      gPath(
        [
          [0, -q.size],
          [q.size, 0],
          [0, q.size],
          [-q.size, 0],
        ],
        q.color,
      );
    else rect(-q.size / 2, -1, q.size + q.life * 3, 2, q.color);
    ctx.restore();
  }
  ctx.restore();
}
export function gDrawWorld() {
  const g = gState();
  if (!g) return;
  ctx.drawImage(floorCanvas, 0, 0);
  drawExtendedFloor();
  gDrawTeleports();
  for (let i = 0; i < 3; i++) gDrawTrap(i);
  if (!g.bossDead && g.stage === 'seals') {
    const fake = { type: 'gWarden', x: 480, y: 181, r: 27, walk: 0, gPhase: 1, gPause: 1, hp: 1, maxHp: 1 };
    ctx.globalAlpha = 0.48;
    upright(480, 181, () => gDrawMonster(fake));
    ctx.globalAlpha = 1;
    ctx.globalAlpha = 0.22;
    gRune(480, 181, 56, '#bc99d5', settings.fx ? g.time * 0.12 : 0);
    ctx.globalAlpha = 1;
    upright(480, 236, () => pxText('WARDED / ' + (4 - g.destroyed) + ' SEALS', 480, 236, 0.8, '#cab5ce', 'center'));
  }
  if (!world.p.gChosen && world.state.phase === 'combat') {
    let index = 0;
    for (const h of Object.values(G_HEROES)) {
      const x = 384 + index++ * 64;
      ctx.globalAlpha = 0.65;
      gRune(x, 440, 20, h.color, 0);
      ctx.globalAlpha = 1;
      upright(x, 440, () => {
        pxText(h.name[0], x, 435, 1.2, h.color, 'center');
        pxText(h.name, x, 466, 0.55, h.color, 'center');
      });
    }
  }
  for (const i of world.pickups) if (!i.collected) upright(i.x, i.y, () => gDrawPickup(i));
  for (const w of gWalls()) if (!w.key) gStone(w);
  for (const gate of G_GATES) gDrawGate(gate, g[gate.key]);
  // Outer stonework replaces the studio wall and audience.
  for (const w of [
    { x: 24, y: 24, w: 912, h: 40 },
    { x: 24, y: 494, w: 912, h: 40 },
    { x: 24, y: 64, w: 32, h: 430 },
    { x: 904, y: 64, w: 32, h: 430 },
  ])
    gStone(w, true);
  for (let i = 0; i < 4; i++) gDrawArch(i);
  for (const [x, y] of G_TORCHES) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = settings.fx ? 0.7 + 0.08 * Math.sin(g.time * 8 + x) : 0.65;
    ctx.drawImage(gTorch, x - 96, y - 93);
    ctx.restore();
    upright(x, y, () => {
      rect(x - 3, y - 3, 6, 13, '#211e19');
      rect(x - 5, y - 3, 10, 4, '#87795d');
      const flick = settings.fx ? Math.sin(g.time * 15 + x) * 2 : 0;
      gPath(
        [
          [x - 6, y - 4],
          [x - 5, y - 12],
          [x, y - 22 - flick],
          [x + 2, y - 11],
          [x + 6, y - 5],
          [x + 1, y - 1],
        ],
        '#e48e46',
      );
      gPath(
        [
          [x - 3, y - 5],
          [x, y - 15 - flick],
          [x + 3, y - 5],
        ],
        '#ffe1a0',
      );
    });
  }
  drawPerkEffects();
  for (const h of world.hazards) {
    const f = 1 - h.t / h.max;
    ctx.globalAlpha = 0.15;
    ellipse(h.x, h.y, h.r, h.r, '#dbaeef');
    ctx.globalAlpha = 0.8;
    gRune(h.x, h.y, h.r, '#d9a6e4', settings.fx ? g.time : 0);
    ring(h.x, h.y, Math.max(2, h.r * (1 - f)), '#fff0c2', 2);
    ctx.globalAlpha = 1;
  }
  for (const e of world.enemies)
    if (e.type === 'gWarden' && e.gAction === 'charge' && e.gWindup > 0) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      line(e.x, e.y, e.x + e.gVX * 0.65, e.y + e.gVY * 0.65, '#f49e83', e.r * 2);
      ctx.globalAlpha = 0.8;
      ctx.setLineDash([8, 8]);
      line(e.x, e.y, e.x + e.gVX * 0.65, e.y + e.gVY * 0.65, '#efc991', 2);
      ctx.restore();
    }
  /** @type {({ q: Enemy, player: false } | { q: Player, player: true })[]} */
  const units = world.enemies.filter((e) => !e.dead).map((q) => ({ q, player: false }));
  for (const q of coop.running ? coop.players : [world.p])
    if (q.deadT <= 0 && (coop.running ? q.lives > 0 : world.p.lives > 0)) units.push({ q, player: true });
  units.sort((a, b) => cameraDepth(a.q) - cameraDepth(b.q));
  for (const { q, player } of units)
    upright(q.x, q.y, () => (player ? gDrawHero(q) : isGEnemy(q) ? gDrawMonster(q) : drawUnit(q, q.type)));
  for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  drawCircuitWorld();
  gDrawShots();
  drawExpansionEffects();
  drawEffects();
  gDrawFX();
  if (mouse.active && world.state.mode === 'play' && !touch.used) {
    ring(mouse.x, mouse.y, 6, gHero().color, 1);
    line(mouse.x - 10, mouse.y, mouse.x + 10, mouse.y, gHero().color, 1);
    line(mouse.x, mouse.y - 10, mouse.x, mouse.y + 10, gHero().color, 1);
  }
}
