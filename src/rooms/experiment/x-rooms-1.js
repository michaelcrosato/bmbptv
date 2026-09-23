import { BOUNDS, TAU } from '../../core/constants.js';
import { $, ctx } from '../../core/dom.js';
import { X_SPECS } from './data.js';
import { xBoxes, xCellAt, xCellCenter, xPaintDisk, xPaintLine, xRaySurface, xVisible } from './x-rooms-2.js';
import { xDrawPlayer, xFloor, xText } from './x-rooms-3.js';
import { COOP_COLORS, clamp, coop, dist, rnd, settings } from '../../game/010-core.js';
import { ENTITY_CAPS, pres, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { PRIZES, mouse, touch } from '../../game/030-font-sprites-prizes.js';
import { bonusValue, playerMuzzle, resetWeaponInventory, specialistLevel } from '../../game/040-weapons-perks.js';
import { upright, view } from '../../game/080-camera-combat-a.js';
import { spawnEnemy } from '../../game/085-camera-combat-b.js';
import { damageEnemy, drawProtectionStar, hurtPlayer, timedProtection } from '../../game/090-pickups-damage.js';
import { drawCircuitWorld } from '../../game/180-circuit-travel.js';
import { emitBullet, rayCircle } from '../../game/190-combat-systems.js';
import { drawPerkEffects, drawSponsorGift } from '../../game/220-draw.js';
import { hudText } from '../../game/230-render-hud.js';
import { coopLiving } from '../../game/240-coop-base.js';
import { recordBump } from '../../game/280-records.js';
import { dv } from '../../game/415-dev-tools-b.js';
// EXPERIMENTAL THEME ROOMS BEGIN
// Five experimental broadcasts. World state is plain data for host snapshots.
export const X_IDS = ['powder', 'haunted', 'paint', 'drift', 'train'];
export const X_BOSSES = ['xForeman', 'xPorter', 'xDirector', 'xCollector', 'xEngine'],
  X_GHOSTS = ['xWisp', 'xBellhop', 'xPorter'];
export const X_ENEMY_THEME = Object.fromEntries(
  Object.keys(X_SPECS).map((type, i) => [type, X_IDS[Math.floor(i / 3)]]),
);
export const X_COLORS = { powder: '#ffba68', haunted: '#9ff7da', paint: '#46cde1', drift: '#ffc08b', train: '#ffd178' };
export const xLocal = { floor: null, key: '', paint: null, pad: false };
// Paint's inventory slots retain the shared perk/transport format, but every
// slot has its own ink weapon, firing model, artwork and effects in this room.
export const INK_WEAPONS = {
  blaster: { name: 'SPLATTERSHOT', kind: 'shooter', rate: 0.15, damage: 1.4, color: '#23dac9' },
  rapid: { name: 'SPLAT DUALIES', kind: 'dualies', rate: 0.17, damage: 0.9, color: '#23dac9' },
  spread: { name: 'SLOSHER', kind: 'slosher', rate: 0.65, damage: 3.2, color: '#ffc93c' },
  laser: { name: 'SPLAT CHARGER', kind: 'charger', rate: 0.18, damage: 2, color: '#69e7dc' },
  rocket: { name: 'SPLAT ROLLER', kind: 'roller', rate: 0.65, damage: 8, color: '#ffc93c' },
  minigun: { name: 'INKBRUSH', kind: 'brush', rate: 0.19, damage: 2.3, color: '#ee50a4' },
  flame: { name: 'SPLAT BRELLA', kind: 'brella', rate: 0.62, damage: 0.72, color: '#ee50a4' },
};
export const INK_DROPS = ['rocket', 'spread', 'laser', 'rapid', 'minigun', 'flame'];
export const INK_INVENTORY_FIELDS = [
  'weapon',
  'weaponT',
  'weaponMax',
  'weaponLevel',
  'weaponSlots',
  'storedWeapon',
  'storedWeaponT',
  'storedWeaponMax',
  'fireT',
];
export function isPaint() {
  return world.circuit?.current === 'paint' && world.state.experiment?.id === 'paint';
}
export function inkEnter(q) {
  if (!q.inkOriginal) {
    q.inkOriginal = Object.fromEntries(
      INK_INVENTORY_FIELDS.map((k) => [k, k === 'weaponSlots' ? (q[k] || []).map((s) => ({ ...s })) : q[k]]),
    );
  }
  resetWeaponInventory('blaster', q);
  q.inkCharge = 0;
  q.inkGuardT = 0;
  xPaintDisk(q.x, q.y, 56, 1);
}
export function inkLeave() {
  for (const q of coop.running ? coop.players : [world.p]) {
    if (q.inkOriginal) Object.assign(q, q.inkOriginal);
    q.inkOriginal = null;
    q.inkCharge = 0;
    q.inkGuardT = 0;
  }
  xLocal.paint = null;
}
export function inkWeaponName(type) {
  return INK_WEAPONS[type]?.name || INK_WEAPONS.blaster.name;
}
export function inkHitDamage(type, level, charge = 0) {
  const w = INK_WEAPONS[type] || INK_WEAPONS.blaster;
  return w.damage + (w.kind === 'charger' ? 8 * clamp(charge / 0.72, 0, 1) + 3 * (level - 1) : 0);
}
export function inkSound(kind) {
  if (!audio.ctx || settings.muted) return;
  audio.tone(kind === 'charger' ? 670 : kind === 'roller' ? 180 : 320, 0.1, 'sine', 0.06, 110);
  audio.hiss(0.06, 0.035, 700);
}
export function inkBurst(x, y, color = '#27d7c6', count = 10) {
  for (let i = 0; i < count; i++) {
    const a = ((i * 0.6180339) % 1) * TAU,
      v = 55 + (i % 4) * 28;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      t: 0.28 + (i % 3) * 0.08,
      max: 0.44,
      c: color,
      size: 3 + (i % 4),
      gravity: 0,
    });
  }
  if (world.particles.length > 650) world.particles.splice(0, world.particles.length - 650);
}
export function inkFire(a, demo = false, release = false, pl = world.p) {
  if (pl.deadT > 0 || pl.xDashT > 0 || world.state.phase !== 'combat' || xData().ready > 0) return;
  inkSingle(a, demo, release, pl);
}
export function inkSingle(a, demo = false, release = false, pl = world.p) {
  if (pl.fireT > 0) return;
  const type = pl.weapon,
    w = INK_WEAPONS[type] || INK_WEAPONS.blaster,
    level = specialistLevel(pl, type),
    power = (1 + bonusValue('damage', pl)) * dv('player.damage'),
    origin = playerMuzzle(pl),
    hitDamage = inkHitDamage(type, level, pl.inkCharge || 0);
  if (w.kind === 'charger' && (!release || !(pl.inkCharge > 0))) return;
  pl.aim = a;
  pl.fireT = w.rate / (1 + bonusValue('rate', pl));
  const shot = (angle, side = 0, damage = 1, r = 5, life = 0.48, speed = 480, kind = w.kind) => {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    world.bullets.push({
      x: origin.x + c * 16 - s * side,
      y: origin.y + s * 16 + c * side,
      px: origin.x,
      py: origin.y,
      vx: c * speed,
      vy: s * speed,
      angle,
      type: 'inkShot',
      inkKind: kind,
      t: life,
      r,
      damage: damage * power,
      owner: pl.pid ?? 0,
      dead: false,
      hitIds: new Set(),
    });
  };
  if (w.kind === 'charger') {
    const charge = clamp(pl.inkCharge / 0.72, 0, 1);
    pl.inkCharge = 0;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    const reach = Math.min(
      160 + 490 * charge,
      dx > 1e-6 ? (BOUNDS.r - origin.x) / dx : dx < -1e-6 ? (BOUNDS.l - origin.x) / dx : Infinity,
      dy > 1e-6 ? (BOUNDS.b - origin.y) / dy : dy < -1e-6 ? (BOUNDS.t - origin.y) / dy : Infinity,
    );
    const surface = xRaySurface(origin.x, origin.y, dx, dy, Math.max(0, reach), 3),
      end = { x: origin.x + dx * surface.t, y: origin.y + dy * surface.t };
    for (const e of world.enemies)
      if (!e.dead && e.spawn <= 0.34) {
        const t = rayCircle(origin.x, origin.y, dx, dy, e.x, e.y, e.r + 4);
        if (t !== null && t <= surface.t) {
          damageEnemy(e, hitDamage * power, false, 'ink', pl.pid ?? 0, pl);
          world.state.hits++;
          inkBurst(e.x, e.y);
        }
      }
    xPaintLine(origin, end, 1, 19 + level * 2);
    xPaintDisk(end.x, end.y, 36, 1);
    world.shotLines.push({ x: origin.x, y: origin.y, ex: end.x, ey: end.y, t: 0.18, max: 0.18, color: '#2ee3d0' });
  } else if (w.kind === 'roller' || w.kind === 'brush') {
    const roller = w.kind === 'roller',
      reach = (roller ? 112 : 98) + 10 * (level - 1),
      spread = roller ? 0.67 : 0.85,
      tip = { x: origin.x + Math.cos(a) * reach, y: origin.y + Math.sin(a) * reach };
    const strokes = [];
    for (let i = -3; i <= 3; i++) {
      const angle = a + (i * spread) / 3,
        surface = xRaySurface(origin.x, origin.y, Math.cos(angle), Math.sin(angle), reach, 2);
      strokes.push({ x: origin.x + Math.cos(angle) * surface.t, y: origin.y + Math.sin(angle) * surface.t });
    }
    for (const e of world.enemies)
      if (!e.dead && e.spawn <= 0.34 && dist(e, origin) < reach + e.r && xVisible(origin, e)) {
        const off = Math.abs(
          Math.atan2(
            Math.sin(Math.atan2(e.y - origin.y, e.x - origin.x) - a),
            Math.cos(Math.atan2(e.y - origin.y, e.x - origin.x) - a),
          ),
        );
        if (off < spread + 0.12) {
          damageEnemy(e, hitDamage * power, false, 'ink', pl.pid ?? 0, pl);
          world.state.hits++;
        }
      }
    for (const end of strokes) xPaintLine(origin, end, 1, roller ? 25 : 18);
    inkBurst(tip.x, tip.y, '#29d7c4', roller ? 15 : 8);
  } else if (w.kind === 'slosher') {
    for (let i = -1; i <= 1; i++) shot(a + i * 0.16, 0, hitDamage, 10 + level, 0.72, 335, 'slosher');
  } else if (w.kind === 'dualies') {
    shot(a - 0.018, -8, hitDamage, 5, 0.5);
    shot(a + 0.018, 8, hitDamage, 5, 0.5);
    if (level >= 2) shot(a - 0.06, 0, 0.65, 4, 0.5);
    if (level >= 3) shot(a + 0.06, 0, 0.65, 4, 0.5);
  } else if (w.kind === 'brella') {
    for (let i = 0; i < 5 + level; i++) shot(a + (i - (4 + level) / 2) * 0.09, 0, hitDamage, 4, 0.4, 450);
    pl.inkGuardT = 0.42;
  } else shot(a + rnd(-0.04, 0.04), 0, hitDamage, 5, 0.55, 500);
  if (!demo) {
    world.state.shots++;
    recordBump('shots', undefined, pl);
  }
  inkSound(w.kind);
  if (world.bullets.length > ENTITY_CAPS.bullets) world.bullets.splice(0, world.bullets.length - ENTITY_CAPS.bullets);
}
export function inkPlayerTick(dt, v, pl = world.p) {
  pl.inkGuardT = Math.max(0, (pl.inkGuardT || 0) - dt);
  const charging = pl.weapon === 'laser';
  if (charging && !pl.rollT && !pl.xDashT) {
    if (v.firing) pl.inkCharge = Math.min(0.72, (pl.inkCharge || 0) + dt);
    else {
      if (pl.inkCharge > 0) inkFire(v.angle, false, true, pl);
      pl.inkCharge = 0;
    }
  } else pl.inkCharge = 0;
  if (
    v.firing &&
    !pl.rollT &&
    !pl.xDashT &&
    pl.weapon === 'rocket' &&
    world.state.phase === 'combat' &&
    xData().ready <= 0
  ) {
    const a = pl.aim;
    xPaintDisk(pl.x + Math.cos(a) * 24, pl.y + Math.sin(a) * 24, 33, 1);
  }
}
export function inkHUD() {
  const w = INK_WEAPONS[world.p.weapon] || INK_WEAPONS.blaster;
  hudText(
    'compactWeapon',
    w.name + (world.p.weapon === 'laser' ? ' / ' + Math.round(((world.p.inkCharge || 0) / 0.72) * 100) + '%' : ''),
  );
  hudText('weapon', w.name);
  $('weapon').style.color = w.color;
  $('compactWeapon').style.color = w.color;
}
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
  if (coop.running) xText('P' + (q.pid + 1), q.x, q.y - 48, 12, COOP_COLORS[q.pid]);
}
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
export function inkContours(team) {
  const x = xData(),
    segments = [],
    links = new Map();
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
          links.get(key).push(index);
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
      const next = links.get(p.join(',')).find((k) => !used.has(k));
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
    const g = xLocal.paint.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, 960, 560);
    g.save();
    g.beginPath();
    g.roundRect(32, 48, 896, 464, 14);
    g.clip();
    for (const team of [1, 2]) {
      g.beginPath();
      for (const points of inkContours(team)) {
        const end = points.at(-1);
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
export function inkEnemyAttack(e, pl = world.p) {
  if (!dv('enemy.fire') || xData().stage === 'clear') return;
  const chief = e.type === 'xDirector',
    roller = e.type === 'xRoller' || (chief && e.xPhase === 2),
    a = e.heading;
  if (roller) {
    for (let i = -3; i <= 3; i++) {
      const angle = a + i * 0.2,
        end = { x: e.x + Math.cos(angle) * 138, y: e.y + Math.sin(angle) * 138 };
      if (xVisible(e, end)) xPaintLine(e, end, 2, 26);
    }
    for (const q of xPlayers(pl)) {
      const off = Math.abs(
        Math.atan2(Math.sin(Math.atan2(q.y - e.y, q.x - e.x) - a), Math.cos(Math.atan2(q.y - e.y, q.x - e.x) - a)),
      );
      if (dist(q, e) < 155 && off < 0.85 && xVisible(e, q)) {
        hurtPlayer(q, pl);
      }
    }
    inkBurst(e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 100, '#ef43a0', 14);
    return;
  }
  const slosh = chief && e.xPhase === 1,
    count = chief ? (slosh ? 3 : 7) : 2;
  for (let i = 0; i < count; i++) {
    const before = world.enemyBullets.length;
    emitBullet(e.x, e.y, a + (i - (count - 1) / 2) * (slosh ? 0.19 : 0.12), slosh ? 185 : 215, 'paint', e.type);
    const b = world.enemyBullets.length > before ? world.enemyBullets.at(-1) : null;
    if (b) {
      b.inkKind = slosh ? 'slosher' : chief ? 'brella' : 'shooter';
      b.r = slosh ? 9 : 5;
      b.t = slosh ? 1.3 : 1.8;
    }
  }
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
export function isX() {
  return X_IDS.includes(world.circuit?.current);
}
export function isXEnemy(e) {
  return Object.hasOwn(X_SPECS, e.type);
}
export function xData() {
  return world.state.experiment;
}
export function xPlayers(pl = world.p) {
  return coop.running ? coopLiving(pl) : pl.lives > 0 && pl.deadT <= 0 ? [pl] : [];
}
export function xBoss() {
  return world.enemies.find((e) => !e.dead && X_BOSSES.includes(e.type));
}
export function xInitEnemy(e) {
  Object.assign(e, {
    xAge: 0,
    xPhase: 1,
    xPause: 0,
    xWeak: 0,
    xHeld: -1,
    xCapture: 0,
    xHitCD: 0,
    xCar: -1,
    xOpen: 0,
    xWindup: 0,
    xVX: 0,
    xVY: 0,
  });
}
export function xSpawn(type, x, y, pl = world.p) {
  const e = spawnEnemy(type, 0, undefined, undefined, pl);
  e.x = x;
  e.y = y;
  e.spawn = 0.65;
  return e;
}
export function xNotice(text, pl = world.p) {
  world.state.caption = text;
  world.state.captionT = 5;
  if (!coop.running || pl.pid === coop.myId) $('a11yStatus').textContent = text;
}
