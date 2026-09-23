import { ARENA_H, ARENA_W, TAU } from '../../core/constants.js';
import { ctx } from '../../core/dom.js';
import { clamp, dist, norm, rnd } from '../../core/math.js';
import { simRandom } from '../../core/random.js';
import { settings } from '../../core/storage.js';
import { H_GUNS } from './data.js';
import { hGun } from './player.js';
import { H_MARINE_HEALTH, hIsCloaked, hLiving, hRectRay, hState } from './room.js';
import { doors } from '../../content/doors.js';
import { audio } from '../../audio/audio.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { mouse, touch } from '../../input/keys.js';
import { coopEvent } from '../../net/link.js';
import { COOP_COLORS, coop } from '../../net/state.js';
import { upright, view } from '../../render/camera.js';
import {
  drawEffects,
  drawPerkEffects,
  drawPickup,
  drawSponsorGift,
  drawTacticalRoll,
  drawTimedProtection,
} from '../../render/effects.js';
import { drawExtendedFloor } from '../../render/floor.js';
import { ellipse, line, rect } from '../../render/font.js';
import { AX, AY, adaptiveExitPoint } from '../../sim/adaptive.js';
import { portalList } from '../../sim/doors.js';
import { world } from '../../sim/state.js';
import { pres } from '../../ui/state.js';
/** @typedef {import('./player.js').HaloGunId} HaloGunId */
/** @typedef {{ x: number, y: number, vx: number, vy: number, t: number, max: number, color: string, size: number, a: number, spin: number }} HaloSpark */
/** @typedef {{ x: number, y: number, color: string, r: number, t: number, max: number }} HaloRing An expanding ring (hRing). */
/** @typedef {{ target: Point, path: Point[], until: number }} HaloPath A remembered route around the cover (hRoute). */
/**
 * @typedef {object} HaloLocal This browser's RINGFALL effects and caches (not part of the simulation snapshot).
 * @property {HaloSpark[]} fx
 * @property {HaloRing[]} rings
 * @property {Map<number, HaloPath>} paths Routes by enemy id (marines use negative ids).
 * @property {Record<number, boolean>} pad Controller buttons held last poll, by button index.
 * @property {Player[]} [living] The living players this sim step (hLivingCached).
 * @property {number} [livingStep]
 */
/** @type {Record<string, string>} */
export const H_COLORS = {
  hGrunt: '#d89757',
  hElite: '#658df2',
  hJackal: '#a4c99e',
  hSniper: '#de97f7',
  hHunter: '#4e85d9',
  hStalker: '#a8bdce',
  hZealot: '#e7bc69',
};
/** @type {HaloLocal} */
export const hLocal = { fx: [], rings: [], paths: new Map(), pad: {} };
/**
 * @param {string} id
 * @param {boolean} [send]
 */
export function hSound(id, send = true) {
  if (send) coopEvent('hSound', { sound: id });
  if (!audio.ctx || settings.muted || world.state.mode === 'title') return;
  const t = audio.ctx.currentTime;
  switch (id) {
    case 'assault':
    case 'battle':
      audio.hiss(0.045, 0.1, 2200);
      audio.tone(105, 0.065, 'sawtooth', 0.09, 48);
      break;
    case 'magnum':
      audio.hiss(0.06, 0.13, 3300);
      audio.tone(190, 0.12, 'triangle', 0.13, 45);
      break;
    case 'needler':
      audio.tone(1500, 0.09, 'triangle', 0.09, 520);
      audio.tone(2650, 0.04, 'sine', 0.04, 1300);
      break;
    case 'plasmaPistol':
    case 'plasmaRifle':
      audio.tone(560, 0.14, 'sawtooth', 0.07, 190);
      audio.tone(980, 0.1, 'sine', 0.08, 390);
      break;
    case 'overcharge':
      audio.tone(320, 0.35, 'sawtooth', 0.1, 55);
      audio.tone(1500, 0.22, 'sine', 0.09, 180);
      audio.hiss(0.18, 0.09, 1800);
      break;
    case 'shotgun':
      audio.hiss(0.2, 0.2, 2200);
      audio.tone(90, 0.23, 'sawtooth', 0.14, 26);
      break;
    case 'sniper':
      audio.hiss(0.1, 0.13, 4900);
      audio.tone(240, 0.18, 'triangle', 0.12, 40);
      break;
    case 'rocket':
      audio.play('rocket');
      break;
    case 'sword':
    case 'melee':
      audio.hiss(0.15, 0.09, 3300);
      audio.tone(id === 'sword' ? 950 : 150, 0.18, 'triangle', 0.12, id === 'sword' ? 220 : 60);
      break;
    case 'reload':
      audio.hiss(0.035, 0.08, 2800);
      audio.tone(220, 0.05, 'square', 0.04, 120);
      audio.hiss(0.05, 0.07, 1300, t + 0.13);
      break;
  }
}
/**
 * @param {number} x
 * @param {number} y
 * @param {string} color
 * @param {number} [r]
 * @param {number} [life]
 */
export function hRing(x, y, color, r = 50, life = 0.4) {
  hLocal.rings.push({ x, y, color, r, t: life, max: life });
  if (hLocal.rings.length > 28) hLocal.rings.shift();
}
/**
 * @param {number} x
 * @param {number} y
 * @param {string} color
 * @param {number} [power]
 * @param {boolean} [send]
 */
export function hBurst(x, y, color, power = 1, send = true) {
  const count = Math.round((settings.fx ? 19 : 5) * power * dv('halo.particles') * dv('fx.particles'));
  for (let i = 0; i < count; i++) {
    const a = simRandom() * TAU,
      s = rnd(40, 180) * Math.sqrt(power),
      t = rnd(0.18, 0.6);
    hLocal.fx.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      t,
      max: t,
      color,
      size: rnd(0.8, 2.5),
      a,
      spin: rnd(-8, 8),
    });
  }
  const cap = Math.min(900, dv('halo.particleCap'));
  if (hLocal.fx.length > cap) hLocal.fx.splice(0, hLocal.fx.length - cap);
  if (send && power >= 0.7) coopEvent('hBurst', { x, y, color, power });
}
/** @param {number} dt */
export function hFX(dt) {
  for (const f of hLocal.fx) {
    f.t -= dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vx *= Math.exp(-3 * dt);
    f.vy *= Math.exp(-3 * dt);
    f.a += f.spin * dt;
  }
  hLocal.fx = hLocal.fx.filter((f) => f.t > 0);
  for (const r of hLocal.rings) r.t -= dt;
  hLocal.rings = hLocal.rings.filter((r) => r.t > 0);
}
/**
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {number} [size]
 * @param {string} [color]
 * @param {CanvasTextAlign} [align]
 */
export function hText(text, x, y, size = 10, color = '#cde4cc', align = 'center') {
  upright(x, y, () => {
    ctx.save();
    ctx.font = 'bold ' + Math.max(size, 8 / Math.max(0.25, view.scale)) + 'px "Courier New",monospace';
    ctx.textAlign = align;
    ctx.fillStyle = '#030b0a';
    ctx.fillText(text, x + 1, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  });
}
/**
 * @param {number[][]} points [x, y] corners.
 * @param {string | null} fill
 * @param {string | null} [stroke]
 * @param {number} [width]
 */
export function hPoly(points, fill, stroke = null, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {string} color
 * @param {number} [width]
 */
export function hCircle(x, y, r, color, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
/**
 * @param {HaloGunId} id
 * @param {number} x
 * @param {number} y
 * @param {number} [a]
 * @param {number} [scale]
 */
export function hDrawGun(id, x, y, a = 0, scale = 1) {
  const w = H_GUNS[id] || H_GUNS.assault;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(scale, scale);
  if (id === 'sword') {
    ctx.shadowColor = '#83dfff';
    ctx.shadowBlur = settings.fx ? 8 : 0;
    hPoly(
      [
        [2, 0],
        [11, -4],
        [42, -5],
        [22, 0],
        [42, 5],
        [11, 4],
      ],
      '#bcefff',
      '#4cc9ff',
    );
    rect(-4, -3, 11, 6, '#364e5d');
  } else if (id === 'needler') {
    hPoly(
      [
        [-12, 4],
        [-9, -6],
        [4, -7],
        [13, -2],
        [9, 5],
      ],
      '#593c79',
      '#d29bf0',
    );
    for (let i = 0; i < 5; i++)
      hPoly(
        [
          [-8 + i * 4, -5],
          [-10 + i * 4, -15 + Math.abs(i - 2) * 2],
          [-4 + i * 4, -6],
        ],
        '#f4a8ec',
      );
  } else if (id === 'plasmaPistol' || id === 'plasmaRifle') {
    hPoly(
      [
        [-9, 4],
        [-12, -3],
        [-5, -8],
        [9, -5],
        [16, 0],
        [10, 5],
      ],
      id === 'plasmaRifle' ? '#5793b5' : '#5b658f',
      '#a3dae5',
    );
    rect(8, -2, 10, 4, w.color);
  } else if (id === 'rocket') {
    rect(-13, -8, 31, 15, '#576b48');
    rect(-13, -8, 31, 3, '#a4b787');
    rect(8, -9, 14, 4, '#343e3f');
    rect(8, 6, 14, 4, '#343e3f');
    rect(-5, -2, 15, 4, '#1c2929');
  } else {
    const long = id === 'sniper' ? 43 : id === 'shotgun' ? 32 : 25;
    hPoly(
      [
        [-12, -4],
        [12, -4],
        [12, -2],
        [long, -2],
        [long, 2],
        [10, 2],
        [7, 6],
        [-12, 5],
      ],
      '#718075',
      '#c3cec0',
    );
    rect(-4, -3, 11, 5, '#293534');
    if (id === 'sniper' || id === 'battle') {
      rect(-2, -7, 13, 4, '#172e30');
      rect(6, -7, 4, 2, '#85dcd2');
    }
    if (id === 'magnum') {
      rect(-8, 4, 6, 6, '#47534d');
    }
  }
  ctx.restore();
}
/**
 * @param {Thing} e An enemy, a player (player) or a marine (marine).
 * @param {boolean} [player]
 * @param {boolean} [marine]
 */
export function hDrawActor(e, player = false, marine = false) {
  if (player && drawTacticalRoll(ctx, /** @type {Player} */ (e))) return;
  const type = player ? 'player' : marine ? 'marine' : e.type,
    a = e.aim || 0,
    cloak = !player && !marine && hIsCloaked(/** @type {Enemy} */ (e));
  ctx.save();
  ctx.translate(e.x, e.y);
  ellipse(0, 5, e.r || 12, (e.r || 12) * 0.45, '#01060695');
  if (cloak) ctx.globalAlpha = 0.18 + 0.07 * Math.sin(pres.clock * 19 + e.id);
  if (!player && !marine && e.spawn > 0) {
    ctx.globalAlpha = 0.4;
    hCircle(0, 0, e.r + 9, '#aaceed', 1.5);
    ctx.restore();
    hText('DROP', e.x, e.y - 24, 8, '#a2bbd5');
    return;
  }
  if (player && e.invuln > 0 && Math.floor(pres.clock * 10) % 2) ctx.globalAlpha = 0.55;
  ctx.rotate(a);
  const c = player ? '#809661' : marine ? '#a6ae82' : H_COLORS[type] || '#9abda1',
    dark = player ? '#344c35' : marine ? '#424c35' : type === 'hGrunt' ? '#695337' : '#293f58',
    size = player ? 1 : marine ? 0.78 : type === 'hHunter' ? 1.7 : type === 'hZealot' ? 1.35 : 1;
  ctx.scale(size, size);
  if (type === 'hGrunt') {
    ellipse(-4, 0, 10, 12, '#1d3032');
    hPoly(
      [
        [-11, -5],
        [-12, -11],
        [2, -9],
        [7, -5],
        [7, 6],
        [-3, 10],
        [-10, 5],
      ],
      '#cd8b4c',
      '#ecc18a',
    );
    rect(-17, -4, 9, 8, '#75939b');
    rect(-16, -2, 3, 4, '#8adee8');
    ellipse(5, 0, 6, 6, '#657878');
    rect(6, -3, 4, 6, '#d1d8c2');
    rect(10, -2, 3, 4, '#15272c');
    rect(-6, -15, 10, 4, dark);
    rect(-6, 11, 10, 4, dark);
    hDrawGun('plasmaPistol', 7, 10, 0, 0.6);
  } else {
    // Feet, articulated shoulder plates, chest, helmet, and visor.
    const stride = Math.sin(e.walk ?? pres.clock * 5) * 2;
    hPoly(
      [
        [-12, -9],
        [-18 - stride, -10],
        [-18, -4],
        [-7, -3],
      ],
      dark,
    );
    hPoly(
      [
        [-12, 9],
        [-18 + stride, 10],
        [-18, 4],
        [-7, 3],
      ],
      dark,
    );
    hPoly(
      [
        [-11, -8],
        [-2, -11],
        [8, -7],
        [10, 0],
        [7, 8],
        [-2, 11],
        [-12, 7],
      ],
      c,
      '#c7d7bb',
      0.8,
    );
    hPoly(
      [
        [-6, -15],
        [3, -16],
        [8, -10],
        [-2, -7],
        [-8, -10],
      ],
      c,
    );
    hPoly(
      [
        [-6, 15],
        [3, 16],
        [8, 10],
        [-2, 7],
        [-8, 10],
      ],
      c,
    );
    hPoly(
      [
        [0, -5],
        [7, -6],
        [13, -3],
        [13, 3],
        [7, 6],
        [0, 5],
      ],
      dark,
    );
    hPoly(
      [
        [7, -4],
        [14, -3],
        [14, 3],
        [7, 4],
      ],
      player ? '#ecc773' : type === 'hZealot' ? '#f8dfba' : '#abe4f0',
    );
    rect(-7, -4, 5, 8, dark);
    if (type === 'hHunter') {
      for (let i = -2; i <= 2; i++) ellipse(-12, i * 3.3, 2.6, 2.2, '#ffb164');
      hPoly(
        [
          [5, -20],
          [18, -17],
          [23, -6],
          [18, 4],
          [8, 0],
        ],
        '#456db1',
        '#9fc5ec',
        1.2,
      );
      hPoly(
        [
          [3, 13],
          [20, 11],
          [25, 17],
          [18, 23],
          [2, 20],
        ],
        '#344f73',
        '#80a7c6',
      );
      ellipse(23, 16, 5, 5, '#a0f884');
      for (let i = 0; i < 3; i++)
        hPoly(
          [
            [-9, -6 + i * 6],
            [-20, -7 + i * 6],
            [-12, -3 + i * 6],
          ],
          '#6e86a9',
        );
    } else if (type === 'hJackal') {
      hDrawGun('plasmaPistol', 8, 9, 0, 0.7);
      if (e.hShield > 0) {
        ctx.save();
        ctx.globalAlpha *= 0.65;
        ctx.fillStyle = '#3abbdd35';
        ctx.beginPath();
        ctx.arc(9, 0, 23, -Math.PI * 0.46, Math.PI * 0.46);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = e.hit > 0 ? '#efffff' : '#7de8ff';
        ctx.lineWidth = 3;
        ctx.stroke();
        for (let i = -2; i <= 2; i++) line(20, -15 + i * 7, 28, -10 + i * 5, '#a4f9ff44', 1);
        ctx.restore();
      }
    } else if (type === 'hStalker' || (type === 'hZealot' && e.hPhase >= 2)) hDrawGun('sword', 5, 12, -0.04, 0.95);
    else
      hDrawGun(
        player
          ? hGun(/** @type {Player} */ (e))?.id || 'assault'
          : marine
            ? 'assault'
            : type === 'hSniper'
              ? 'sniper'
              : 'plasmaRifle',
        7,
        10,
        0,
        0.67,
      );
  }
  ctx.restore();
  if (!player && !marine) {
    if (e.hShield > 0 && e.type !== 'hJackal' && !cloak) {
      ctx.save();
      ctx.globalAlpha = e.hit > 0 ? 0.9 : 0.22;
      hCircle(e.x, e.y, e.r + 6, '#95c8ff', e.hit > 0 ? 2.5 : 1);
      ctx.restore();
    }
    if (e.hNails > 0) {
      for (let i = 0; i < e.hNails; i++) {
        const n = (i * TAU) / 7;
        line(
          e.x + Math.cos(n) * (e.r + 2),
          e.y + Math.sin(n) * (e.r + 2),
          e.x + Math.cos(n) * (e.r + 9),
          e.y + Math.sin(n) * (e.r + 9),
          '#ff99e7',
          2,
        );
      }
    }
    if ((e.hit > 0 || e.hAction === 'retreat' || e.hFear > 0 || dv('halo.enemyBars')) && !cloak) {
      upright(e.x, e.y, () => {
        rect(e.x - 16, e.y - e.r - 14, 32, 3, '#102c2e');
        rect(e.x - 16, e.y - e.r - 14, (32 * e.hp) / e.maxHp, 3, e.hFear > 0 ? '#e9c279' : '#b1bf80');
        if (e.hShieldMax) {
          rect(e.x - 16, e.y - e.r - 19, 32, 2, '#1d344c');
          rect(e.x - 16, e.y - e.r - 19, (32 * e.hShield) / e.hShieldMax, 2, '#91d4f5');
        }
      });
    }
  } else if (player) {
    if (coop.running) {
      hCircle(e.x, e.y, 24, COOP_COLORS[e.pid] || '#bbdf9c', 1.5);
      hText(
        'P' + (e.pid + 1) + (e.pid === coop.myId ? ' / YOU' : ''),
        e.x,
        e.y + 34,
        8,
        COOP_COLORS[e.pid] || '#bbdf9c',
      );
    }
    drawTimedProtection(ctx, /** @type {Player} */ (e));
    if (e.hShield > 0) {
      ctx.save();
      ctx.globalAlpha = e.hFlash > 0.1 ? 0.8 : 0.17;
      hCircle(e.x, e.y, 21, '#91deec', e.hFlash > 0.1 ? 3 : 1);
      ctx.restore();
    }
    if (e.hSwing > 0) {
      ctx.save();
      ctx.strokeStyle = hGun(/** @type {Player} */ (e))?.id === 'sword' ? '#c6f2ff' : '#dfe4b4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 46, e.hSwingAim - 0.8, e.hSwingAim + 0.8);
      ctx.stroke();
      ctx.restore();
    }
  }
}
export function hSurround() {
  const w = view.w,
    h = view.h;
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#071c20');
  bg.addColorStop(0.55, '#071319');
  bg.addColorStop(1, '#12231e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  let seed = 913;
  for (let i = 0; i < 110; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = ((seed % 10000) / 10000) * w;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const y = ((seed % 10000) / 10000) * h;
    ctx.globalAlpha = 0.15 + (i % 4) * 0.1;
    rect(x, y, i % 13 === 0 ? 2 : 1, 1, '#cee9d9');
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(w * 0.58, h * 0.3);
  ctx.rotate(-0.52);
  ctx.scale(1, 0.3);
  const radius = Math.max(w, h) * 0.65;
  ctx.strokeStyle = '#84938916';
  ctx.lineWidth = 58;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#b2d1b92c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 25, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#456c6c55';
  ctx.lineWidth = 1;
  for (let i = 0; i < 65; i++) {
    const a = (i * TAU) / 65;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (radius - 27), Math.sin(a) * (radius - 27));
    ctx.lineTo(Math.cos(a) * (radius + 28), Math.sin(a) * (radius + 28));
    ctx.stroke();
  }
  ctx.restore();
}
export function hDrawWorld() {
  const h = hState();
  if (!h) return;
  ctx.save();
  // The landing platform follows the screen shape. Cover and actors retain their sizes.
  hPoly(
    [
      [24, 14],
      [ARENA_W - 36, 14],
      [ARENA_W - 14, 36],
      [ARENA_W - 14, ARENA_H - 36],
      [ARENA_W - 36, ARENA_H - 14],
      [36, ARENA_H - 14],
      [14, ARENA_H - 36],
      [14, 36],
    ],
    '#182d29',
    '#435b4d',
    2,
  );
  const g = ctx.createLinearGradient(24, 24, ARENA_W - 24, ARENA_H - 24);
  g.addColorStop(0, '#263831');
  g.addColorStop(0.5, '#30433a');
  g.addColorStop(1, '#182f32');
  ctx.fillStyle = g;
  ctx.fillRect(28, 28, ARENA_W - 56, ARENA_H - 56);
  let seed = 3221;
  for (let i = 0; i < Math.min(450, (ARENA_W * ARENA_H) / 2400); i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = 32 + ((seed % 10000) / 10000) * (ARENA_W - 64);
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const y = 32 + ((seed % 10000) / 10000) * (ARENA_H - 64);
    rect(x, y, (seed % 5) + 1, (seed % 3) + 1, '#62715825');
  }
  for (let x = 34; x < ARENA_W - 28; x += 52) line(x, 28, x, ARENA_H - 28, '#94a99710', 1);
  for (let y = 34; y < ARENA_H - 28; y += 42) line(28, y, ARENA_W - 28, y, '#bed2b50d', 1);
  drawExtendedFloor();
  hPoly(
    [
      [353, 72],
      [608, 72],
      [651, 101],
      [621, 373],
      [585, 461],
      [374, 461],
      [336, 373],
      [310, 101],
    ].map(([x, y]) => [AX(x), AY(y)]),
    '#41534c44',
    '#7b928240',
    1,
  );
  for (const sx of [-1, 1]) {
    line(AX(480 + sx * 134), AY(83), AX(480 + sx * 94), AY(455), '#7b999052', 2);
    line(AX(480 + sx * 123), AY(87), AX(480 + sx * 86), AY(452), '#1d32328a', 5);
  }
  const pad = h.stage === 'extract',
    r = pad ? dv('halo.evacRadius') : 61;
  ctx.save();
  ctx.translate(AX(480), AY(300));
  for (let n = 0; n < 3; n++) {
    const rad = r + n * 7,
      points = Array.from({ length: 6 }, (_, i) => [Math.cos((i * TAU) / 6) * rad, Math.sin((i * TAU) / 6) * rad]);
    hPoly(points, n === 0 ? '#1b3031aa' : null, pad ? '#a9de99' : '#607b6e', n === 0 ? 2 : 1);
  }
  if (pad) {
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#b8f09d';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#d4fac5';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 2, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(h.extraction / dv('halo.evacSeconds'), 0, 1));
    ctx.stroke();
  }
  ctx.restore();
  if (pad) hText('EXTRACTION', AX(480), AY(300), 11, '#d3f4b8');
  else {
    line(AX(480) - 15, AY(300), AX(480) + 15, AY(300), '#748c7666');
    line(AX(480), AY(300) - 15, AX(480), AY(300) + 15, '#748c7666');
  }
  for (let i = 0; i < 4; i++) {
    const d = doors[i],
      port = portalList().find((q) => q.side === i);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.a);
    rect(-42, -12, 84, 18, '#142529');
    rect(-35, -6, 70, 5, port ? (port.kind === 'secret' ? '#c2a3ed' : '#bad6a0') : '#506b68');
    ctx.restore();
    if (port) {
      const pos = adaptiveExitPoint(i);
      hText(port.label, pos.x, pos.y, 10, port.kind === 'secret' ? '#d7bef3' : '#c2e5a6');
    }
  }
  for (const b of h.cover) {
    rect(b.x - b.w / 2 - 3, b.y - b.h / 2 + 8, b.w + 6, b.h + 5, '#081d2480');
    hPoly(
      [
        [b.x - b.w / 2, b.y - b.h / 2],
        [b.x + b.w / 2 - 7, b.y - b.h / 2],
        [b.x + b.w / 2, b.y - b.h / 2 + 7],
        [b.x + b.w / 2, b.y + b.h / 2],
        [b.x - b.w / 2 + 7, b.y + b.h / 2],
        [b.x - b.w / 2, b.y + b.h / 2 - 7],
      ],
      '#435856',
      '#95a9a0',
      1.2,
    );
    rect(b.x - b.w / 2 + 5, b.y - b.h / 2 + 4, b.w - 10, 3, '#c1ccc155');
    rect(b.x - b.w / 2 + 6, b.y + b.h / 2 - 6, b.w - 12, 3, '#142e33');
    line(b.x - 5, b.y - 6, b.x + 5, b.y + 6, '#84dfdc', 1.5);
    line(b.x - 5, b.y + 6, b.x + 5, b.y - 6, '#84dfdc', 1.5);
  }
  for (const relay of h.relays) {
    const col = relay.captured ? '#b1e28c' : relay.contested ? '#e6bc84' : '#80d4ea';
    ctx.save();
    ctx.globalAlpha = relay.captured ? 0.16 : 0.08;
    ellipse(relay.x, relay.y, 43, 43, col);
    ctx.globalAlpha = 1;
    hCircle(relay.x, relay.y, 43, col, 1);
    hCircle(relay.x, relay.y, 34, col + '55', 1);
    if (relay.progress > 0) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(relay.x, relay.y, 43, -Math.PI / 2, -Math.PI / 2 + relay.progress * TAU);
      ctx.stroke();
    }
    ctx.translate(relay.x, relay.y);
    hPoly(
      [
        [-12, -10],
        [8, -14],
        [14, 2],
        [7, 14],
        [-13, 10],
      ],
      '#172d36',
      '#9dafaa',
    );
    rect(-7, -7, 13, 5, col);
    line(-7, 3, 6, 3, '#577c80', 2);
    line(-4, 7, 4, 7, '#577c80', 1);
    ctx.restore();
    hText(relay.name + (relay.captured ? ' / ONLINE' : ''), relay.x, relay.y - 52, 9, col);
    if (!relay.captured) hText(relay.contested ? 'CLEAR GUARDS' : 'STAND HERE', relay.x, relay.y + 61, 8, '#bfc5ad');
  }
  for (const rack of h.racks) {
    ctx.save();
    ctx.translate(rack.x, rack.y);
    ellipse(0, 5, 22, 12, '#09202ac0');
    ctx.setLineDash([3, 3]);
    hCircle(0, 0, 22, rack.locked ? '#506b65' : '#a3b9a8', 1);
    ctx.setLineDash([]);
    hDrawGun(rack.gun, 0, 0, -0.2, 0.72);
    ctx.restore();
    if (!rack.dropped || dist(world.p, rack) < 100)
      hText(
        rack.locked ? 'LOCKED' : H_GUNS[rack.gun].short,
        rack.x,
        rack.y + 28,
        8,
        rack.locked ? '#8b9c86' : '#d2dac4',
      );
  }
  for (const c of h.corpses) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.32, c.t / 8);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.aim);
    hPoly(
      [
        [-9, -7],
        [8, -4],
        [13, 4],
        [-4, 7],
      ],
      H_COLORS[c.type],
    );
    rect(-15, -4, 7, 6, '#708582');
    ctx.restore();
  }
  drawPerkEffects();
  for (const item of world.pickups)
    upright(item.x, item.y, () => {
      if (item.type === 'hMed') {
        rect(item.x - 10, item.y - 8, 20, 17, '#e5ded0');
        rect(item.x - 2, item.y - 5, 4, 11, '#a76e53');
        rect(item.x - 6, item.y - 1, 12, 3, '#a76e53');
      } else drawPickup(item);
    });
  for (const e of world.enemies) {
    if (e.dead || e.spawn > 0) continue;
    if (['snipe', 'fuel', 'lunge'].includes(e.hAction) && e.hTimer > 0) {
      const length = e.hAction === 'snipe' ? 850 : e.hAction === 'lunge' ? 250 : 440,
        n = { x: Math.cos(e.hAim), y: Math.sin(e.hAim) };
      let reach = length;
      for (const box of h.cover) {
        const d = hRectRay(e.x, e.y, n.x, n.y, box);
        if (d !== null) reach = Math.min(reach, d);
      }
      ctx.save();
      ctx.globalAlpha = 0.32 + 0.22 * Math.sin(pres.clock * 14) ** 2;
      ctx.setLineDash(e.hAction === 'snipe' ? [] : [9, 6]);
      line(
        e.x,
        e.y,
        e.x + n.x * reach,
        e.y + n.y * reach,
        e.hAction === 'snipe' ? '#ff9acc' : e.hAction === 'fuel' ? '#c6ff91' : '#fac291',
        e.hAction === 'lunge' ? e.r * 1.1 : 2,
      );
      ctx.restore();
      hText(
        e.hAction === 'snipe' ? 'BEAM LOCK' : e.hAction === 'fuel' ? 'FUEL ROD' : 'DASH',
        e.x,
        e.y - e.r - 13,
        8,
        '#ffd4b5',
      );
    }
  }
  for (const m of h.marines) {
    if (m.dead) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      hDrawActor({ ...m, walk: 0 }, false, true);
      ctx.restore();
      hText('M' + (m.id + 1) + ' / DOWN', m.x, m.y - 22, 8, '#e5a39d');
      continue;
    }
    ctx.save();
    if (m.hitT > 0) ctx.globalAlpha = 0.45;
    if (!m.saved) hCircle(m.x, m.y, 18, '#dddea0', 1);
    hDrawActor({ ...m, aim: m.saved ? m.aim : -1, walk: m.saved ? pres.clock * 7 : 0 }, false, true);
    ctx.restore();
    const color = m.hp <= H_MARINE_HEALTH * 0.3 ? '#ff9b94' : m.hp < H_MARINE_HEALTH * 0.8 ? '#edc980' : '#cbe4a3';
    hText((m.saved ? 'M' + (m.id + 1) : 'RALLY') + ' / ' + m.hp + '/' + H_MARINE_HEALTH, m.x, m.y - 28, 8, color);
    upright(m.x, m.y - 20, () => {
      rect(m.x - 15, m.y - 22, 30, 3, '#142525');
      rect(m.x - 15, m.y - 22, (30 * m.hp) / H_MARINE_HEALTH, 3, color);
    });
  }
  for (const e of world.enemies) if (!e.dead) hDrawActor(e);
  for (const q of hLiving()) hDrawActor(q, true);
  for (const drop of h.drops) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.setLineDash([7, 5]);
    hCircle(drop.x, drop.y, 54, '#b6b5fc', 2);
    ctx.setLineDash([]);
    const lift = 50 + drop.t * 19;
    ctx.translate(drop.x, drop.y - lift);
    hPoly(
      [
        [-72, 12],
        [-54, -4],
        [-26, -9],
        [-16, -22],
        [21, -20],
        [35, -7],
        [61, -3],
        [78, 10],
        [30, 6],
        [18, 21],
        [-15, 20],
        [-29, 6],
      ],
      '#323653',
      '#9388bb',
      1.5,
    );
    ellipse(-38, 7, 9, 3, '#a5c2ee');
    ellipse(43, 7, 9, 3, '#a5c2ee');
    ctx.restore();
    hText('PHANTOM / DROP ZONE', drop.x, drop.y + 64, 9, '#d0c5eb');
  }
  for (const shot of [...world.bullets, ...world.enemyBullets]) {
    const col =
        shot.type === 'hEnemy'
          ? shot.hKind === 'needle'
            ? '#f68fde'
            : shot.hKind === 'fuel'
              ? '#b8f06e'
              : shot.hKind === 'beam'
                ? '#ff9dce'
                : '#6de4ff'
          : H_GUNS[shot.hWeapon]?.color || '#cce3b2',
      n = norm(shot.vx, shot.vy),
      len = shot.hKind === 'beam' ? 65 : shot.hWeapon === 'sniper' ? 80 : shot.hKind === 'needle' ? 16 : 18;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    line(shot.x - n.x * len, shot.y - n.y * len, shot.x, shot.y, col + '55', shot.hKind === 'fuel' ? 9 : 4);
    line(shot.x - n.x * len * 0.65, shot.y - n.y * len * 0.65, shot.x, shot.y, col, shot.r || 2);
    if (shot.hKind === 'overcharge' || shot.hKind === 'fuel') {
      ellipse(shot.x, shot.y, shot.r + 2, shot.r + 2, col + '66');
      ellipse(shot.x, shot.y, shot.r * 0.6, shot.r * 0.6, '#efffc7');
    }
    ctx.restore();
  }
  for (const gr of h.grenades) {
    const col = gr.hostile ? '#ff9d8b' : gr.kind === 'sticky' ? '#9ad6ff' : '#e7d7a6';
    ctx.save();
    ctx.globalAlpha = 0.2 + 0.23 * (1 - gr.t / 2);
    ctx.fillStyle = col + '20';
    ctx.beginPath();
    ctx.arc(gr.x, gr.y, gr.r, 0, TAU);
    ctx.fill();
    ctx.setLineDash([5, 6]);
    hCircle(gr.x, gr.y, gr.r, col, 1);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const lift = gr.attach ? 0 : Math.sin(Math.min(1, gr.age / 0.8) * Math.PI) * 18;
    ellipse(gr.x, gr.y, 7, 4, '#07120ddd');
    ellipse(gr.x, gr.y - lift, 4, 5, col);
    ctx.restore();
    if (gr.hostile) hText(gr.attach ? 'STUCK' : 'GRENADE', gr.x, gr.y + gr.r + 10, 8, '#ffb39b');
  }
  for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  for (const f of hLocal.fx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.t / f.max);
    ctx.globalCompositeOperation = 'lighter';
    line(f.x, f.y, f.x - Math.cos(f.a) * f.size * 4, f.y - Math.sin(f.a) * f.size * 4, f.color, f.size);
    ctx.restore();
  }
  for (const r of hLocal.rings) {
    ctx.save();
    ctx.globalAlpha = (r.t / r.max) * 0.65;
    hCircle(r.x, r.y, r.r * (1 - r.t / r.max), r.color, 2);
    ctx.restore();
  }
  drawEffects();
  // A short radar sweep reveals active camouflage without a full-screen flash.
  if (dv('halo.radar')) {
    const sweep = h.time % 2.8;
    if (sweep < 0.5) {
      ctx.save();
      ctx.globalAlpha = (1 - sweep / 0.5) * 0.11;
      hCircle(world.p.x, world.p.y, sweep * 1000, '#b9edac', 1.3);
      ctx.restore();
    }
  }
  if (mouse.active && !touch.used && world.state.mode === 'play') {
    const col = H_GUNS[hGun()?.id]?.color || '#dfedbe';
    hCircle(mouse.x, mouse.y, 9, col, 1);
    line(mouse.x - 14, mouse.y, mouse.x - 6, mouse.y, col);
    line(mouse.x + 6, mouse.y, mouse.x + 14, mouse.y, col);
    line(mouse.x, mouse.y - 14, mouse.x, mouse.y - 6, col);
  }
  ctx.restore();
}
