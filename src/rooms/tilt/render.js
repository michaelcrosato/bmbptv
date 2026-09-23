import { ARENA_H, ARENA_W, BOUNDS, TAU } from '../../core/constants.js';
import { ctx } from '../../core/dom.js';
import { T_BUMPERS, T_TARGETS } from './data.js';
import { isTEnemy, tBossWarning } from './enemies.js';
import { tAim } from './player.js';
import { tMetal, tState } from './room.js';
import { doors } from '../../content/doors.js';
import { WEAPONS } from '../../content/weapons.js';
import { clamp, coop, rnd, settings } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { ellipse, line, mouse, rect, ring, touch } from '../../game/030-font-sprites-prizes.js';
import { upright, view } from '../../game/080-camera-combat-a.js';
import { hasOpenDoor } from '../../game/170-rooms-blueprints-2.js';
import { drawCircuitWorld } from '../../game/180-circuit-travel.js';
import { drawDoor, drawUnit } from '../../game/210-update.js';
import {
  drawEffects,
  drawExpansionEffects,
  drawExtendedFloor,
  drawPerkEffects,
  drawPickup,
  drawSponsorGift,
} from '../../game/220-draw.js';
import { coopEvent } from '../../game/250-coop-net-1.js';
import { coopDrawPlayer } from '../../game/265-coop-net-b.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { AX, AY } from '../../game/460-adaptive-geometry.js';
/** @typedef {import('./room.js').TiltCircle} TiltCircle */
/** @typedef {import('./room.js').TiltState} TiltState */
/**
 * One spark of a table burst (tBurst).
 * @typedef {{ x: number, y: number, vx: number, vy: number, t: number, max: number, a: number, spin: number, size: number, color: string }} TiltSpark
 */
/**
 * This browser's TILT presentation state (not in the co-op snapshot).
 * @typedef {object} TiltLocal
 * @property {TiltSpark[]} fx
 * @property {Map<number, number[][]>} trails Each steel ball's recent [x, y] points, by ball id.
 * @property {boolean} pad Whether the controller's room-action button was down last frame.
 * @property {HTMLCanvasElement | null} canvas The cached painted playfield (tFloor).
 * @property {number[]} bumperFlash
 * @property {number} hitHint
 * @property {number} [coreStep] The sim step `core` was looked up on (tPushFromBumpers).
 * @property {Enemy | null} [core] The Tilt Engine while it can push players and enemies.
 */
export const T_COLORS = ['#f3b857', '#78ead3', '#ec8b94'];
/** @type {TiltLocal} */
export const tLocal = { fx: [], trails: new Map(), pad: false, canvas: null, bumperFlash: [0, 0, 0], hitHint: 0 };
/**
 * @param {number} x
 * @param {number} y
 */
export function tBurst(x, y, color = '#f3b857', power = 1, send = true) {
  const count = Math.round((settings.fx ? 20 : 6) * power * dv('tilt.particles'));
  for (let i = 0; i < count; i++) {
    const a = rnd(0, TAU),
      v = rnd(35, 220) * Math.sqrt(power);
    tLocal.fx.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      t: rnd(0.25, 0.7),
      max: 0.7,
      a: rnd(0, TAU),
      spin: rnd(-9, 9),
      size: rnd(1, 3),
      color,
    });
  }
  if (tLocal.fx.length > 400) tLocal.fx.splice(0, tLocal.fx.length - 400);
  if (send) coopEvent('tBurst', { x, y, color, power });
}
/** @param {number} dt */
export function tFXStep(dt) {
  for (const f of tLocal.fx) {
    f.t -= dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 65 * dt;
    f.vx *= 0.985;
    f.a += f.spin * dt;
  }
  tLocal.fx = tLocal.fx.filter((f) => f.t > 0);
  tLocal.bumperFlash = tLocal.bumperFlash.map((v) => Math.max(0, v - dt));
  /** @type {TiltState | null} */
  const t = tState();
  if (!t) return;
  const ids = new Set();
  for (const b of t.balls) {
    ids.add(b.id);
    let trail = tLocal.trails.get(b.id);
    if (!trail) tLocal.trails.set(b.id, (trail = []));
    trail.push([b.x, b.y]);
    if (trail.length > 12) trail.shift();
  }
  for (const id of tLocal.trails.keys()) if (!ids.has(id)) tLocal.trails.delete(id);
}
// Art. The playfield uses a cached painted surface, not an image or network asset.
/**
 * @param {number[][]} points [x, y] pairs.
 * @param {string} color
 */
export function tPath(points, color, width = 1, close = false, fill = false) {
  ctx.beginPath();
  points.forEach((s, i) => (i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1])));
  if (close) ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (fill) {
    ctx.fillStyle = color;
    ctx.fill();
  } else ctx.stroke();
}
/**
 * @param {string} s
 * @param {number} x
 * @param {number} y
 * @param {number} [size]
 * @param {string} [color]
 * @param {CanvasTextAlign} [align]
 */
export function tText(s, x, y, size = 10, color = '#e8d7ad', align = 'center') {
  ctx.save();
  ctx.font = 'bold ' + size + 'px "Courier New",monospace';
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
  ctx.restore();
}
export function tFloor() {
  if (!tLocal.canvas || tLocal.canvas.width !== Math.ceil(ARENA_W) || tLocal.canvas.height !== Math.ceil(ARENA_H)) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(ARENA_W);
    c.height = Math.ceil(ARENA_H);
    tLocal.canvas = c;
    const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
    const base = g.createLinearGradient(0, 0, 0, ARENA_H);
    base.addColorStop(0, '#142b31');
    base.addColorStop(0.55, '#153b39');
    base.addColorStop(1, '#0c242e');
    g.fillStyle = base;
    g.fillRect(0, 0, ARENA_W, ARENA_H);
    g.fillStyle = '#311e23';
    g.fillRect(3, 3, ARENA_W - 6, ARENA_H - 6);
    g.strokeStyle = '#bc9360';
    g.lineWidth = 2;
    g.strokeRect(8, 8, ARENA_W - 16, ARENA_H - 16);
    const l = BOUNDS.l,
      r = BOUNDS.r,
      t = BOUNDS.t,
      b = BOUNDS.b;
    g.fillStyle = base;
    g.fillRect(l - 9, t - 9, r - l + 18, b - t + 18);
    g.strokeStyle = '#aebfb2';
    g.lineWidth = 4;
    g.strokeRect(l - 7, t - 7, r - l + 14, b - t + 14);
    g.strokeStyle = '#07141e';
    g.lineWidth = 5;
    g.strokeRect(l, t, r - l, b - t);
    g.save();
    g.beginPath();
    g.rect(l + 4, t + 4, r - l - 8, b - t - 8);
    g.clip();
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = i % 2 ? '#bdd9bb08' : '#ddb2740c';
      g.lineWidth = i % 2 ? 1 : 13;
      g.beginPath();
      g.moveTo(AX(480), AY(181));
      g.lineTo(-ARENA_W * 0.2 + (i * ARENA_W) / 18, ARENA_H + 40);
      g.stroke();
    }
    g.font = '900 ' + Math.min(116, ARENA_W * 0.18) + 'px Impact,sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#8bc7b60c';
    g.fillText('TILT', ARENA_W / 2, AY(389));
    for (let i = 0; i < 1600; i++) {
      const x = l + ((Math.sin(i * 123.45) + 1) * (r - l)) / 2,
        y = t + ((Math.sin(i * 85.54) + 1) * (b - t)) / 2;
      g.fillStyle = i % 2 ? '#c3d8c405' : '#030d1309';
      g.fillRect(x, y, 2, 1);
    }
    for (const side of [-1, 1]) {
      /** @param {number} v */
      const x = (v) => AX(480 + side * v);
      g.strokeStyle = '#111923';
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(x(318), AY(392));
      g.bezierCurveTo(x(290), AY(323), x(204), AY(343), x(214), AY(189));
      g.bezierCurveTo(x(230), AY(83), x(83), AY(123), x(85), AY(219));
      g.stroke();
      g.strokeStyle = '#b9c4b1';
      g.lineWidth = 3;
      g.stroke();
    }
    g.restore();
    for (const x of [AX(213), AX(747)]) {
      g.strokeStyle = '#b1d4bd33';
      g.lineWidth = 2;
      for (let y = AY(332); y < AY(402); y += 24) {
        g.beginPath();
        g.moveTo(x - 9, y);
        g.lineTo(x, y + 7);
        g.lineTo(x + 9, y);
        g.stroke();
      }
    }
  }
  ctx.drawImage(tLocal.canvas, 0, 0);
}
/**
 * @param {TiltCircle} s
 * @param {number} i
 */
export function tDrawBumper(s, i) {
  /** @type {TiltState} */
  const t = tState(),
    lit = tLocal.bumperFlash[i] > 0,
    color = T_COLORS[i];
  ellipse(s.x + 3, s.y + 8, 36, 31, '#020c15aa');
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = settings.fx && lit ? 26 : 0;
  ellipse(s.x, s.y, s.r + 5, s.r + 5, '#a9b6a5');
  ellipse(s.x, s.y, s.r + 2, s.r + 2, '#253e44');
  ellipse(s.x, s.y, s.r - 1, s.r - 1, lit ? '#fff4c7' : t.lockT > 0 ? '#53544d' : color);
  ctx.restore();
  ellipse(s.x, s.y, s.r - 7, s.r - 7, '#19353b');
  ring(s.x, s.y, s.r - 10, color, 1);
  upright(s.x, s.y, () => {
    tText(['100', '200', '300'][i], s.x, s.y + 4, 11, lit ? '#ffffff' : color);
  });
  if (lit) {
    ctx.globalAlpha = tLocal.bumperFlash[i] * 4;
    ring(s.x, s.y, s.r + 8 + (1 - tLocal.bumperFlash[i] / 0.2) * 20, color, 2);
    ctx.globalAlpha = 1;
  }
}
/** @param {Enemy} e */
export function tDrawEnemy(e) {
  const x = e.x,
    y = e.y;
  if (e.spawn > 0) ctx.globalAlpha = clamp(1 - e.spawn / 1.1, 0.25, 1);
  if (e.type === 'tEngine') {
    ellipse(x, y + 15, 66, 44, '#020c15aa');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(e.tPhase === 3 && settings.fx ? Math.sin(world.state.t * 8) * 0.025 : 0);
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 12);
      rect(39, -7, 14, 14, '#97835f');
      rect(45, -6, 8, 2, '#d2bc8a');
      ctx.restore();
    }
    ellipse(0, 0, 47, 47, '#5e6155');
    ellipse(0, 0, 40, 40, '#091e26');
    ring(0, 0, 43, '#d0ba84', 2);
    if (e.tOpen) {
      ctx.save();
      ctx.shadowColor = '#91ead9';
      ctx.shadowBlur = settings.fx ? 22 : 0;
      ellipse(0, 0, 25, 25, '#81f0d1');
      ctx.restore();
      ellipse(0, 0, 15, 15, '#f8f1c6');
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + e.tAge);
        rect(16, -3, 8, 6, '#163f42');
        ctx.restore();
      }
    } else {
      for (let i = -2; i <= 2; i++) {
        rect(-31, i * 10 - 4, 62, 9, '#6f7665');
        rect(-29, i * 10 - 4, 58, 2, '#b6b499');
      }
      rect(-25, -5, 18, 6, '#ed7874');
      rect(7, -5, 18, 6, '#ed7874');
    }
    ctx.restore();
    upright(x, y + 66, () =>
      tText(
        e.tPause > 0 ? 'PHASE BREAK' : e.tOpen ? 'CORE OPEN / HIT WITH BALL' : 'ARMORED / WAIT FOR GREEN',
        x,
        y + 66,
        8,
        e.tOpen ? '#88f2d5' : '#efa593',
      ),
    );
  } else {
    ellipse(x, y + 8, 16, 9, '#03111999');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(e.tAge * (e.type === 'tMite' ? 1.9 : 0.6));
    const color =
      e.hit > 0 ? '#ffffff' : e.type === 'tThief' ? '#c294e3' : e.type === 'tSentry' ? '#e69686' : '#e3bf78';
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 6);
      rect(9, -2, 8, 4, '#b1b6a0');
      ctx.restore();
    }
    ellipse(0, 0, e.r, e.r, '#3e4e4e');
    ring(0, 0, e.r - 2, color, 2);
    rect(-7, -4, 14, 8, color);
    rect(-5, -2, 3, 3, '#10222a');
    rect(2, -2, 3, 3, '#10222a');
    ctx.restore();
    if (e.tCarry) tMetal(x, y - 20, 7);
    if (e.tTell > 0) {
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([5, 7]);
      line(x, y, x + Math.cos(e.aim) * 200, y + Math.sin(e.aim) * 200, '#f39392', 1);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
  ctx.globalAlpha = 1;
}
// Reserve a header and an action strip. The full table stays visible on a phone.
export function tDrawWorld() {
  /** @type {TiltState | null} */
  const t = tState();
  if (!t) return;
  tFloor();
  drawExtendedFloor();
  tBossWarning();
  const active = t.stage !== 'clear';
  for (let x = 24, i = 0; x < ARENA_W - 20; x += 21, i++) {
    const lit = !settings.fx || (Math.floor(t.time * 5) + i) % 5 < 3;
    for (const y of [14, ARENA_H - 14]) {
      ellipse(x, y, 3.2, 3.2, lit ? '#f2d39b' : '#684333');
    }
  }
  if (!view.portrait) {
    tText('T I L T !', ARENA_W * 0.23, 31, 18, '#e6c28d');
    tText('BMBP / TABLE 01', ARENA_W * 0.78, 31, 11, '#d6b885');
  }
  for (let i = 0; i < T_TARGETS.length; i++) {
    const s = T_TARGETS[i],
      down = t.targets[i],
      color = T_COLORS[s.bank];
    ellipse(s.x, s.y + 5, 22, 18, '#03131e66');
    rect(s.x - 17, s.y - 17, 34, 34, down ? '#13292c' : '#9a926e');
    rect(s.x - 14, s.y - 15, 28, 29, down ? '#1e433e' : color);
    upright(s.x, s.y, () => {
      tText(down ? '✓' : s.l, s.x, s.y + 6, 18, down ? '#6aab94' : '#1b3237');
    });
    if (down) ring(s.x, s.y, 20, color, 1);
  }
  upright(AX(151), AY(315), () => tText('POWER', AX(151), AY(315), 9, T_COLORS[0]));
  upright(AX(810), AY(315), () => tText('AIM', AX(810), AY(315), 9, T_COLORS[2]));
  for (let i = 0; i < 3; i++) tDrawBumper(T_BUMPERS[i], i);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(AX(480) + side * 163, BOUNDS.b - 42);
    ctx.rotate(side * (t.flipper > 0 ? 0.5 : -0.1));
    tPath(
      [
        [0, -12],
        [-side * 102, -7],
        [-side * 119, 0],
        [-side * 102, 7],
        [0, 12],
      ],
      '#142229',
      1,
      true,
      true,
    );
    tPath(
      [
        [0, -9],
        [-side * 99, -5],
        [-side * 111, 0],
        [-side * 99, 5],
        [0, 9],
      ],
      t.lockT > 0 ? '#73675d' : '#d4d4b4',
      1,
      true,
      true,
    );
    line(0, -5, -side * 99, -2, '#f2bf7a', 2);
    tMetal(0, 0, 7);
    ctx.restore();
  }
  rect(AX(480) - 51, BOUNDS.b - 4, 102, 17, '#050d16');
  for (let i = 0; i < 9; i++)
    line(AX(480) - 46 + i * 11, BOUNDS.b - 4 + 2, AX(480) - 46 + i * 11, BOUNDS.b - 4 + 14, '#435359');
  tText('BALL RETURN / PLAYERS ARE SAFE', AX(480), ARENA_H - 29, 7, '#adbea9');
  if (active) {
    ctx.globalAlpha = 0.35;
    ring(AX(480), AY(412), 17, '#9ad9ca', 1);
    ctx.globalAlpha = 1;
  }
  drawPerkEffects();
  for (const h of world.hazards) {
    const f = 1 - h.t / h.max;
    ctx.globalAlpha = 0.18;
    ellipse(h.x, h.y, h.r, h.r, '#fa8b90');
    ctx.globalAlpha = 0.8;
    ring(h.x, h.y, h.r, '#f79d91', 2);
    ring(h.x, h.y, Math.max(2, h.r * (1 - f)), '#fff0c2', 1);
    ctx.globalAlpha = 1;
  }
  for (const item of world.pickups) if (!item.collected) upright(item.x, item.y, () => drawPickup(item));
  for (const e of world.enemies)
    if (!e.dead) upright(e.x, e.y, () => (isTEnemy(e) ? tDrawEnemy(e) : drawUnit(e, e.type)));
  for (const q of coop.running ? coop.players : [world.p])
    if (q.deadT <= 0 && (coop.running ? q.lives > 0 : world.p.lives > 0))
      upright(q.x, q.y, () => (coop.running ? coopDrawPlayer(q) : drawUnit(q, 'player')));
  for (const b of world.bullets) {
    line(
      b.px ?? b.x - b.vx * 0.014,
      b.py ?? b.y - b.vy * 0.014,
      b.x,
      b.y,
      b.tBounces ? '#f7d67f' : WEAPONS[b.type]?.color || '#b6f6da',
      2,
    );
  }
  for (const b of world.enemyBullets) {
    ellipse(b.x, b.y, b.r + 2, b.r + 2, '#703841');
    ellipse(b.x, b.y, b.r, b.r, '#ff969e');
  }
  for (const b of t.balls) {
    const trail = tLocal.trails.get(b.id) || [];
    if (settings.fx && dv('tilt.trails') && b.held < 0)
      for (let i = 1; i < trail.length; i++) {
        ctx.globalAlpha = (i / trail.length) * 0.33;
        line(
          trail[i - 1][0],
          trail[i - 1][1],
          trail[i][0],
          trail[i][1],
          b.charge >= 1 ? '#fbe1a7' : '#8be7d6',
          b.r * (i / trail.length) * 1.2,
        );
      }
    ctx.globalAlpha = 1;
    ellipse(b.x + 3, b.y + 7, 12, 8, '#03101a88');
    if (b.charge >= 1) {
      ctx.globalAlpha = 0.25;
      ring(b.x, b.y, 15, '#f5d88b', 2);
      ctx.globalAlpha = 1;
    }
    tMetal(b.x, b.y, b.r);
    if (b.held >= 0) {
      const q = (coop.running ? coop.players : [world.p]).find((q) => (q.pid ?? 0) === b.held);
      if (q) {
        const a = tAim(q, b);
        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.globalAlpha = 0.6;
        line(b.x, b.y, b.x + Math.cos(a) * 105, b.y + Math.sin(a) * 105, '#a1f7d9', 1.5);
        ctx.restore();
        upright(b.x, b.y - 19, () => tText('LAUNCH', b.x, b.y - 19, 7, '#baf5db'));
      }
    }
  }
  for (const f of tLocal.fx) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.a);
    ctx.globalAlpha = clamp(f.t / f.max, 0, 1);
    rect(-f.size, -1, f.size * 3, 2, f.color);
    ctx.restore();
  }
  drawExpansionEffects();
  drawEffects();
  for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  for (let i = 0; i < 4; i++) if (hasOpenDoor(i)) drawDoor(doors[i], i);
  drawCircuitWorld();
  if (mouse.active && world.state.mode === 'play' && !touch.used) {
    ring(mouse.x, mouse.y, 7, '#a8f4dc', 1);
    line(mouse.x - 11, mouse.y, mouse.x + 11, mouse.y, '#a8f4dc', 1);
    line(mouse.x, mouse.y - 11, mouse.x, mouse.y + 11, '#a8f4dc', 1);
  }
}
