import { TAU } from '../../core/constants.js';
import { ctx } from '../../core/dom.js';
import { INK_WEAPONS, inkWeaponName } from './paint.js';
import { xPlayers } from './player.js';
import { xDrawPlayer, xFloor, xLocal, xText } from './render.js';
import { xBoxes, xCellAt, xCellCenter, xData } from './room.js';
import { mouse, touch } from '../../input/keys.js';
import { COOP_COLORS, coop } from '../../net/state.js';
import { upright, view } from '../../render/camera.js';
import { drawPerkEffects, drawProtectionStar, drawSponsorGift } from '../../render/effects.js';
import { drawCircuitWorld } from '../../render/floor.js';
import { PRIZES } from '../../sim/pickups.js';
import { timedProtection } from '../../sim/player.js';
import { world } from '../../sim/state.js';
import { pres } from '../../ui/state.js';
/** @typedef {import('./paint.js').InkPoints} InkPoints */
/**
 * @param {CanvasRenderingContext2D} g
 * @param {InkPoints} points
 * @param {string} fill
 * @param {string | null} [stroke] null: no outline
 */
export function inkPath(g, points, fill, stroke = '#11182d', width = 3) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.stroke();
  }
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} rx
 * @param {number} ry
 * @param {string} fill
 * @param {string | null} [stroke] null: no outline
 */
export function inkEllipse(g, x, y, rx, ry, fill, stroke = '#11182d', width = 2.5) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke();
  }
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 * @param {string} fill
 * @param {string | null} [stroke] null: no outline
 */
export function inkRound(g, x, y, w, h, r, fill, stroke = '#11182d', width = 3) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke();
  }
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {string} type
 * @param {number} x
 * @param {number} y
 */
export function inkDrawWeapon(g, type, x, y, a = 0, scale = 1, color = '#24d7c4') {
  const kind = INK_WEAPONS[type]?.kind || 'shooter';
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(scale, scale);
  g.lineJoin = 'round';
  if (kind === 'roller') {
    inkPath(
      g,
      [
        [0, -2],
        [21, -2],
        [21, -23],
        [28, -23],
        [28, 23],
        [21, 23],
        [21, 3],
        [0, 3],
      ],
      '#fff0c0',
    );
    inkRound(g, 22, -27, 15, 54, 6, color);
    inkRound(g, 26, -25, 9, 46, 4, '#64f3d8', null);
  } else if (kind === 'brush') {
    inkRound(g, 0, -3, 29, 6, 3, '#eab56a');
    inkPath(
      g,
      [
        [27, -11],
        [41, -15],
        [46, -9],
        [43, 0],
        [47, 9],
        [40, 15],
        [27, 10],
      ],
      color,
    );
    inkPath(
      g,
      [
        [27, -10],
        [34, -12],
        [34, 12],
        [27, 10],
      ],
      '#f8f4d2',
    );
  } else if (kind === 'slosher') {
    inkPath(
      g,
      [
        [7, -14],
        [34, -11],
        [30, 15],
        [10, 15],
      ],
      '#ffe242',
    );
    inkEllipse(g, 20, -12, 14, 6, '#26d9c8');
    g.strokeStyle = '#11182d';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(15, 0, 17, 1.7, 4.6);
    g.stroke();
  } else if (kind === 'brella') {
    inkRound(g, 0, -3, 29, 6, 3, '#e6d4ae');
    inkPath(
      g,
      [
        [27, -26],
        [40, -15],
        [44, 0],
        [40, 15],
        [27, 26],
        [31, 0],
      ],
      color,
    );
    g.strokeStyle = '#fff0c1';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(29, -22);
    g.lineTo(36, 0);
    g.lineTo(29, 22);
    g.stroke();
  } else if (kind === 'charger') {
    inkRound(g, 0, -7, 39, 13, 4, '#f3d244');
    inkRound(g, 27, -4, 28, 7, 3, '#eff6d5');
    inkRound(g, 7, -13, 17, 9, 3, color);
    inkRound(g, 5, 4, 8, 13, 3, '#161d31');
  } else {
    for (const side of kind === 'dualies' ? [-9, 9] : [0]) {
      inkRound(g, 1, side - 7, 30, 14, 5, '#ffcc32');
      inkRound(g, 6, side - 12, 17, 9, 4, color);
      inkRound(g, 25, side - 4, 13, 8, 3, '#fff4d7');
      inkRound(g, 3, side + 5, 9, 11, 3, '#254351');
    }
  }
  g.restore();
}
/**
 * An ink contestant at the origin (the caller translates): a player, or an enemy with the gun it carries.
 * @param {Player | Enemy} q
 * @param {string} color
 */
export function inkDrawContestant(q, color, enemy = false, stage = false) {
  const g = ctx,
    stride = q.moving ? Math.sin(q.walk || 0) * 4 : 0,
    aim = (q.aim || 0) + (stage ? 0 : view.rotation);
  inkEllipse(g, 2, 13, 17, 7, '#11182d55', null);
  inkRound(g, -11, 9 + stride, 10, 11, 4, '#fff2c6');
  inkRound(g, 2, 9 - stride, 12, 11, 4, '#fff2c6');
  inkRound(g, -12, -11, 23, 24, 6, color);
  inkPath(
    g,
    [
      [-10, 2],
      [10, 5],
      [10, 12],
      [-8, 12],
    ],
    enemy ? '#b2197e' : '#168d93',
    null,
  );
  inkRound(g, -17, -10, 8, 22, 4, '#ffe16a');
  inkRound(g, -16, -7, 6, 10, 3, color, null);
  inkEllipse(g, 0, -19, 13, 13, '#ffdab3');
  inkPath(
    g,
    [
      [-13, -24],
      [-10, -35],
      [1, -38],
      [12, -32],
      [17, -23],
      [10, -24],
      [11, -7],
      [4, -12],
      [3, -25],
      [-2, -23],
      [-7, -25],
      [-9, -7],
      [-16, -10],
    ],
    color,
  );
  inkPath(
    g,
    [
      [-8, -32],
      [1, -35],
      [9, -31],
      [0, -31],
    ],
    '#a2fff0',
    null,
  );
  inkRound(g, -9, -22, 18, 8, 4, '#172033', null);
  inkEllipse(g, -4, -18, 3, 4, '#fff8dc', null);
  inkEllipse(g, 5, -18, 3, 4, '#fff8dc', null);
  inkEllipse(g, -3, -18, 1.4, 2.7, '#141b30', null);
  inkEllipse(g, 6, -18, 1.4, 2.7, '#141b30', null);
  if (!stage) {
    inkDrawWeapon(g, q.weapon || 'blaster', 5, 0, aim, 0.66, color);
    inkEllipse(g, 10 * Math.cos(aim), 2 + 10 * Math.sin(aim), 4, 4, '#ffdbb1');
  }
}
/** @param {Player} q */
export function inkDrawPlayer(q) {
  if (q.deadT > 0) return;
  if (timedProtection(q) > 0 || q.shield > 0) {
    ctx.save();
    inkEllipse(ctx, q.x, q.y - 9, 30, 39, '#31e7ce26', '#73ffe2', 3);
    ctx.strokeStyle = '#ecfff4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(q.x - 5, q.y - 17, 16, 24, -0.3, 3.4, 4.6);
    ctx.stroke();
    ctx.restore();
  }
  upright(q.x, q.y, () => {
    ctx.save();
    ctx.translate(q.x, q.y);
    if (q.xDashT > 0) {
      ctx.rotate(q.xDashAim + view.rotation);
      inkPath(
        ctx,
        [
          [23, 0],
          [6, -15],
          [-11, -13],
          [-19, -6],
          [-10, 0],
          [-19, 6],
          [-11, 13],
          [6, 15],
        ],
        '#2ce1ce',
      );
      inkEllipse(ctx, 9, -5, 5, 4, '#fff7dd');
      inkEllipse(ctx, 9, 5, 5, 4, '#fff7dd');
    } else {
      if (q.invuln > 0 && Math.floor(pres.clock * 14) % 2 === 0) ctx.globalAlpha = 0.68;
      inkDrawContestant(q, '#25d6c3');
    }
    ctx.restore();
  });
  if (q.inkGuardT > 0) {
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(q.aim);
    ctx.strokeStyle = '#bcffed';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 39, -0.9, 0.9);
    ctx.stroke();
    ctx.strokeStyle = '#16c8b5';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }
  if (q.inkCharge > 0) {
    ctx.save();
    ctx.strokeStyle = '#23f7d0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(q.x, q.y, 25, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, q.inkCharge / 0.72));
    ctx.stroke();
    ctx.restore();
  }
  // prettier-ignore
  if (coop.running) xText('P' + (/** @type {number} */ (q.pid) + 1), q.x, q.y - 48, 12, COOP_COLORS[/** @type {number} */ (q.pid)]);
}
/** @param {Enemy} e */
export function inkDrawEnemy(e) {
  const chief = e.type === 'xDirector';
  upright(e.x, e.y, () => {
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.spawn > 0) ctx.globalAlpha = 0.55;
    ctx.scale(chief ? 2.05 : e.type === 'xRoller' ? 1.22 : 1, chief ? 2.05 : e.type === 'xRoller' ? 1.22 : 1);
    const type = chief
      ? e.xPhase === 1
        ? 'spread'
        : e.xPhase === 2
          ? 'rocket'
          : 'flame'
      : e.type === 'xRoller'
        ? 'rocket'
        : 'blaster';
    inkDrawContestant({ ...e, weapon: type, moving: true }, e.hit > 0 ? '#fff9d0' : '#ef3c9c', true);
    if (chief) {
      inkPath(
        ctx,
        [
          [-14, -32],
          [-17, -46],
          [-5, -40],
          [0, -50],
          [7, -40],
          [18, -45],
          [14, -31],
        ],
        '#ffdc38',
      );
    }
    ctx.restore();
  });
  if (e.xWindup > 0) {
    ctx.save();
    ctx.strokeStyle = '#ff73c0';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(e.heading) * 115, e.y + Math.sin(e.heading) * 115);
    ctx.stroke();
    ctx.restore();
  }
}
/** @param {CanvasRenderingContext2D} g */
export function inkFloor(g) {
  g.fillStyle = '#141b32';
  g.fillRect(0, 0, 960, 560);
  inkRound(g, 22, 33, 916, 493, 20, '#fff0c7', '#11182d', 5);
  inkPath(
    g,
    [
      [31, 315],
      [360, 55],
      [595, 55],
      [30, 504],
    ],
    '#e0dccb',
    null,
  );
  inkPath(
    g,
    [
      [465, 512],
      [928, 142],
      [928, 322],
      [694, 512],
    ],
    '#e0dccb',
    null,
  );
  for (const x of [34, 908]) {
    inkRound(g, x, 62, 18, 423, 6, '#ffda31');
    for (let y = 80; y < 475; y += 34)
      inkPath(
        g,
        [
          [x, y],
          [x + 18, y - 12],
          [x + 18, y + 3],
          [x, y + 15],
        ],
        '#151e36',
        null,
      );
  }
  for (let i = 0; i < 12; i++) {
    inkRound(g, 70 + i * 70, 38, 36, 7, 3, i % 2 ? '#f438a6' : '#26d6cb', null);
    inkRound(g, 70 + i * 70, 515, 36, 7, 3, i % 2 ? '#26d6cb' : '#f438a6', null);
  }
  g.font = '22px Showtime,Impact,sans-serif';
  g.textAlign = 'center';
  g.fillStyle = '#fff2cd';
  g.fillText('PAINT THE TOWN', 480, 27);
}
/**
 * The outlines of the floor painted by `team` (marching squares over the paint grid), as closed paths of points.
 * @param {number} team
 */
export function inkContours(team) {
  const x = xData(),
    segments = [],
    links = /** @type {Map<string, number[]>} */ (new Map());
  /** @type {Record<number, number[][]>} */
  const cases = {
    1: [[3, 0]],
    2: [[0, 1]],
    3: [[3, 1]],
    4: [[1, 2]],
    5: [
      [3, 0],
      [1, 2],
    ],
    6: [[0, 2]],
    7: [[3, 2]],
    8: [[2, 3]],
    9: [[0, 2]],
    10: [
      [0, 1],
      [2, 3],
    ],
    11: [[1, 2]],
    12: [[1, 3]],
    13: [[0, 1]],
    14: [[3, 0]],
  };
  /**
   * @param {number} c
   * @param {number} r
   */
  const on = (c, r) => c >= 0 && r >= 0 && c < x.cols && r < x.rows && x.paint[r * x.cols + c] === team;
  for (let r = -1; r < x.rows; r++)
    for (let c = -1; c < x.cols; c++) {
      const mask = (on(c, r) ? 1 : 0) | (on(c + 1, r) ? 2 : 0) | (on(c + 1, r + 1) ? 4 : 0) | (on(c, r + 1) ? 8 : 0);
      if (!cases[mask]) continue;
      const points = [
        [c + 0.5, r],
        [c + 1, r + 0.5],
        [c + 0.5, r + 1],
        [c, r + 0.5],
      ].map(([cx, cy]) => [x.left + (cx + 0.5) * 32, x.top + (cy + 0.5) * 32]);
      for (const [a, b] of cases[mask]) {
        const index = segments.length;
        segments.push([points[a], points[b]]);
        for (const p of [points[a], points[b]]) {
          const key = p.join(',');
          if (!links.has(key)) links.set(key, []);
          /** @type {number[]} */ (links.get(key)).push(index);
        }
      }
    }
  const used = new Set(),
    paths = [];
  for (let start = 0; start < segments.length; start++) {
    if (used.has(start)) continue;
    const points = [segments[start][0]];
    let i = start,
      p = segments[start][0];
    while (!used.has(i)) {
      used.add(i);
      const edge = segments[i];
      p = edge[0][0] === p[0] && edge[0][1] === p[1] ? edge[1] : edge[0];
      points.push(p);
      const next = /** @type {number[]} */ (links.get(p.join(','))).find((k) => !used.has(k));
      if (next === undefined) break;
      i = next;
    }
    if (points.length > 3) {
      points.pop();
      paths.push(points);
    }
  }
  return paths;
}
export function inkPaintLayer() {
  const x = xData();
  if (!xLocal.paint) {
    xLocal.paint = document.createElement('canvas');
    xLocal.paint.width = 1920;
    xLocal.paint.height = 1120;
    xLocal.inkVersion = -1;
  }
  if (xLocal.paintWorld !== x) {
    if (!xLocal.paintWorld || x.time < xLocal.paintWorld.time) xLocal.inkVersion = -1;
    xLocal.paintWorld = x;
  }
  if (xLocal.inkVersion !== x.paintVersion) {
    const g = /** @type {CanvasRenderingContext2D} */ (xLocal.paint.getContext('2d'));
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, 960, 560);
    g.save();
    g.beginPath();
    g.roundRect(32, 48, 896, 464, 14);
    g.clip();
    for (const team of [1, 2]) {
      g.beginPath();
      for (const points of inkContours(team)) {
        const end = /** @type {number[]} */ (points.at(-1));
        g.moveTo((end[0] + points[0][0]) / 2, (end[1] + points[0][1]) / 2);
        for (let i = 0; i < points.length; i++) {
          const p = points[i],
            n = points[(i + 1) % points.length];
          g.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2);
        }
        g.closePath();
      }
      g.fillStyle = team === 1 ? '#24cdb9' : '#ed3da0';
      g.fill('evenodd');
      g.strokeStyle = team === 1 ? '#167d88' : '#992275';
      g.lineWidth = 2.5;
      g.stroke();
    }
    for (let i = 0; i < x.paint.length; i++) {
      const team = x.paint[i];
      if (!team || i % 11) continue;
      const q = xCellCenter(i);
      g.fillStyle = team === 1 ? '#96fbe0' : '#ffa1d3';
      g.beginPath();
      g.ellipse(q.x - 3, q.y - 5, 7, 2.2, -0.35, 0, TAU);
      g.fill();
    }
    g.restore();
    xLocal.inkVersion = x.paintVersion;
  }
  ctx.drawImage(xLocal.paint, 0, 0, 960, 560);
}
export function inkDrawArena() {
  const x = xData();
  inkPaintLayer();
  if (x.stage === 'intro' || x.stage === 'objective') {
    inkRound(ctx, 364, 53, 232, 32, 8, '#203edb');
    xText('TEAL CREW / ON AIR', 480, 76, 17, '#fff0ca');
  }
  for (const b of xBoxes()) {
    inkRound(ctx, b.x - b.w / 2 + 4, b.y - b.h / 2 + 7, b.w, b.h, 7, '#141b3244', null);
    inkRound(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 6, '#244cda');
    inkPath(
      ctx,
      [
        [b.x - b.w / 2, b.y - b.h / 2],
        [b.x + b.w / 2, b.y - b.h / 2],
        [b.x + b.w / 2 - 8, b.y - b.h / 2 + 15],
        [b.x - b.w / 2 + 7, b.y - b.h / 2 + 15],
      ],
      '#708aff',
    );
    inkRound(ctx, b.x - 16, b.y - 12, 32, 28, 4, '#ffdc35');
    xText('INK', b.x, b.y + 6, 18, '#15223a');
  }
  for (const [i, pad] of x.pads.entries()) {
    inkEllipse(ctx, pad.x + 4, pad.y + 8, 49, 40, '#13193040', null);
    inkEllipse(ctx, pad.x, pad.y, 47, 43, pad.done ? '#fff19f' : '#f7f1d9', '#151a31', 5);
    inkEllipse(ctx, pad.x, pad.y, 36, 32, pad.done ? '#28d7bd' : '#e736a0', '#141a32', 3);
    ctx.strokeStyle = '#ffdb39';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, 43, -Math.PI / 2, -Math.PI / 2 + (TAU * pad.progress) / 4);
    ctx.stroke();
    xText(pad.done ? 'OK' : String(i + 1).padStart(2, '0'), pad.x, pad.y + 9, 25, '#fff6d2');
    xText(pad.done ? 'CLAIMED' : 'INK + HOLD 4s', pad.x, pad.y + 61, 13, '#1c2740');
  }
  for (const [i, s] of x.stencils.entries()) {
    const n = xCellAt(s.x, s.y),
      done = [n, n - 1, n + 1, n - x.cols, n + x.cols].every((j) => j < 0 || j >= x.paint.length || x.paint[j] === 1);
    ctx.save();
    ctx.globalAlpha = done ? 1 : 0.35;
    drawProtectionStar(ctx, s.x, s.y, 15, done ? '#fff6b2' : '#273956');
    ctx.restore();
    if (done) xText('MURAL ' + (i + 1), s.x, s.y + 26, 10, '#1d3450');
  }
}
/** @param {Thing} item */
export function inkDrawPickup(item) {
  const bob = Math.sin(pres.clock * 4 + item.bob) * 3,
    x = item.x,
    y = item.y + bob;
  if (INK_WEAPONS[item.type]) {
    inkEllipse(ctx, x, y + 16, 29, 10, '#11172d44', null);
    inkRound(ctx, x - 29, y - 26, 58, 49, 9, '#fff2cd', '#151a32', 3);
    inkDrawWeapon(ctx, item.type, x - 17, y - 2, -0.28, 0.8);
    xText(inkWeaponName(item.type), x, y + 37, 12, '#15213c');
    return;
  }
  const label =
    item.type === 'shield'
      ? 'BUBBLER'
      : item.type === 'invulnerability'
        ? 'INK ARMOR'
        : item.type === 'bomb'
          ? 'SPLASHDOWN'
          : item.type === 'cash'
            ? '$'
            : item.type === 'gold'
              ? '$$'
              : PRIZES[item.type]?.name?.toUpperCase() || item.type.toUpperCase();
  inkRound(ctx, x - 15, y - 14, 30, 28, 7, item.type === 'shield' ? '#5cf0d7' : '#ffdb3c');
  xText(label.length < 5 ? label : '+', x, y + 6, 16, '#151a32');
  if (label.length >= 5) xText(label, x, y + 30, 10, '#25334f');
}
export function inkDrawEffects() {
  let inkShotIndex = 0;
  for (const b of [...world.bullets, ...world.enemyBullets]) {
    const hostile = inkShotIndex++ >= world.bullets.length;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx));
    if (b.type === 'tossed') {
      inkDrawWeapon(ctx, b.weaponKind, -10, 0, pres.clock * 8, 0.8);
      ctx.restore();
      continue;
    }
    inkEllipse(
      ctx,
      0,
      0,
      b.inkKind === 'slosher' ? 13 : Math.max(8, b.r * 1.6),
      b.inkKind === 'slosher' ? 9 : Math.max(4, b.r),
      hostile ? '#f048a7' : '#26debf',
      '#172038',
      1.5,
    );
    inkEllipse(ctx, 2, -2, 3, 1.6, hostile ? '#ffb4db' : '#b5ffdf', null);
    ctx.restore();
  }
  for (const l of world.shotLines) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, l.t / (l.max || 0.18));
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#173645';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(l.ex, l.ey);
    ctx.stroke();
    ctx.strokeStyle = '#39eaca';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
  }
  for (const q of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, q.t / 0.2);
    inkEllipse(ctx, q.x, q.y, q.size, q.size * 0.7, q.c, null);
    ctx.restore();
  }
  for (const e of world.explosions) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - e.t / e.max);
    const r = Math.min(560, e.r) * Math.min(1, e.t / e.max + 0.15);
    ctx.strokeStyle = '#32e0c6';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#cdffe3';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  for (const f of world.floaters) if (!f.damage) xText(f.text, f.x, f.y, 12 * f.size, f.color);
}
export function inkDrawWorld() {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(xFloor(), 0, 0, 960, 560);
  inkDrawArena();
  drawCircuitWorld();
  drawPerkEffects();
  for (const item of world.pickups) if (!item.collected) upright(item.x, item.y, () => inkDrawPickup(item));
  for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  for (const e of world.enemies) if (!e.dead) inkDrawEnemy(e);
  for (const q of xPlayers()) xDrawPlayer(q);
  inkDrawEffects();
  if (mouse.active && world.state.mode === 'play' && !touch.used) {
    ctx.strokeStyle = '#111b36';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 9, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#ebfff0';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}
