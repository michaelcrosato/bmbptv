import { C, TAU } from '../core/constants.js';
import { ctx } from '../core/dom.js';
import { clamp, norm } from '../core/math.js';
import { settings } from '../core/storage.js';
import { activeRoom } from '../rooms/registry.js';
import { BOOSTS } from '../content/boosts.js';
import { WEAPONS } from '../content/weapons.js';
import { dev, dv } from '../game/415-dev-tools-b.js';
import { devSessionAllowed } from '../game/420-dev-tools-2.js';
import { COOP_COLORS, coop } from '../net/state.js';
import { upright, view } from './camera.js';
import { ellipse, line, pxText, rect, ring } from './font.js';
import { ICONS } from './sprites.js';
import { houseChargeEnd } from '../sim/boss.js';
import { BONUS_TIERS, bonusText } from '../sim/gifts.js';
import { TACTICAL_ROLL_SECONDS, currentPerk } from '../sim/perks.js';
import { PRIZES } from '../sim/pickups.js';
import { world } from '../sim/state.js';
import { coopLocal } from '../sim/team.js';
import { TUNING } from '../sim/tuning.js';
import { pres } from '../ui/state.js';
export function drawDamageNumbers() {
  if (!(dev.active && dv('inspect.damageNumbers')) || !devSessionAllowed()) return;
  const size = Math.max(12, 11 / view.scale);
  ctx.save();
  ctx.font = 'bold ' + size + 'px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#071321';
  ctx.lineJoin = 'round';
  for (const f of world.floaters)
    if (f.damage) {
      ctx.globalAlpha = clamp(f.t / 0.22, 0, 1);
      ctx.fillStyle = f.color;
      upright(f.x, f.y, () => {
        const x = f.x + f.lane * size * 4.5,
          y = f.y - f.offset - (f.max - f.t) * 38 - f.stack * size * 1.35 - Math.abs(f.lane) * 6;
        ctx.strokeText(f.text, x, y);
        ctx.fillText(f.text, x, y);
      });
    }
  ctx.restore();
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {Player} q
 */
export function drawTacticalRoll(g, q) {
  if (!(q.rollT > 0) || q.deadT > 0) return false;
  const color = activeRoom()?.rollColor?.() ?? (coop.running ? COOP_COLORS[/** @type {number} */ (q.pid)] : '#ffcf32');
  g.save();
  g.translate(q.x, q.y);
  g.rotate(q.rollAim || 0);
  for (let i = 3; i > 0; i--) {
    g.globalAlpha = 0.12 * (4 - i);
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(-i * 10, 0, 13, 10, 0, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  g.rotate((1 - q.rollT / TACTICAL_ROLL_SECONDS) * TAU * 1.5);
  g.strokeStyle = '#11172b';
  g.lineWidth = 3;
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(0, 0, 14, 11, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffe2a8';
  g.beginPath();
  g.arc(5, -5, 6, 0, TAU);
  g.fill();
  g.stroke();
  g.strokeStyle = '#fff8cf';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, 19, 0.2, 4.8);
  g.stroke();
  g.restore();
  return true;
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {string} [color]
 */
export function drawProtectionStar(g, x, y, r, color = C.gold) {
  g.save();
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      rr = i % 2 ? r * 0.44 : r;
    const px = x + Math.cos(a) * rr,
      py = y + Math.sin(a) * rr;
    if (i) g.lineTo(px, py);
    else g.moveTo(px, py);
  }
  g.closePath();
  g.fillStyle = color;
  g.globalAlpha *= 0.2;
  g.fill();
  g.globalAlpha = Math.min(1, g.globalAlpha * 5);
  g.strokeStyle = color;
  g.lineWidth = 1.7;
  g.lineJoin = 'round';
  g.stroke();
  g.restore();
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {Player} q
 */
export function drawTimedProtection(g, q, neon = false) {
  if (q.deadT > 0) return;
  const pickup = q.invulnerabilityT || 0,
    entry = q.vehicle?.entryInvulnT || 0;
  if (pickup <= 0 && entry <= 0) return;
  const x = q.x,
    y = q.y + (neon ? 0 : q.vehicle ? -5 : -3),
    r = q.vehicle ? (q.vehicle.type === 'helicopter' ? 44 : 37) : neon ? 25 : 29;
  g.save();
  g.globalCompositeOperation = neon ? 'lighter' : 'source-over';
  const drawArc = /** @param {number} seconds @param {number} max @param {number} radius @param {string} color */ (
    seconds,
    max,
    radius,
    color,
  ) => {
    const fraction = clamp(seconds / Math.max(max, 0.001), 0, 1);
    g.globalAlpha = 0.07;
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, radius, 0, TAU);
    g.fill();
    g.globalAlpha = 0.28;
    g.strokeStyle = color;
    g.lineWidth = 1;
    g.stroke();
    g.globalAlpha = 0.95;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + TAU * fraction);
    g.stroke();
  };
  if (entry > 0)
    drawArc(entry, q.vehicle.entryInvulnMax || TUNING['vehicle.entryProtection'], r + (pickup > 0 ? 5 : 0), C.cyan);
  if (pickup > 0) {
    drawArc(pickup, q.invulnerabilityMax || TUNING['pickup.invulnerabilitySeconds'], r, C.gold);
    const turn = settings.fx ? pres.clock * 0.9 : 0;
    for (let i = 0; i < 4; i++) {
      const a = turn + (i * TAU) / 4;
      drawProtectionStar(g, x + Math.cos(a) * r, y + Math.sin(a) * r, 3.4, '#ffe9a8');
    }
  }
  g.restore();
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 */
export function drawInvulnerabilityPickup(g, x, y) {
  g.save();
  g.globalAlpha = 0.13;
  g.fillStyle = C.gold;
  g.beginPath();
  g.arc(x, y, 25, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = '#17252e';
  g.fillRect(x - 17, y - 17, 34, 34);
  g.strokeStyle = C.gold;
  g.lineWidth = 2;
  g.strokeRect(x - 16, y - 16, 32, 32);
  drawProtectionStar(g, x, y, 11);
  pxText('INVULN', x, y + 23, 1, C.gold, 'center');
  g.restore();
}
/** @param {Thing} gift */
export function drawSponsorGift(gift) {
  if (gift.owner !== ((coop.running ? coopLocal() : world.p).pid ?? 0)) return;
  const spec = { ...BOOSTS[gift.type], color: BONUS_TIERS[gift.tier - 1].color },
    x = Math.round(gift.x),
    y = Math.round(gift.y + Math.sin(pres.clock * 3 + gift.bob) * 5 - 10);
  ellipse(x, gift.y + 21, 25, 7, '#07151ca3');
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  ctx.moveTo(x - 25, y + 21);
  ctx.lineTo(x - 13, y - 63);
  ctx.lineTo(x + 13, y - 63);
  ctx.lineTo(x + 25, y + 21);
  ctx.fill();
  ctx.globalAlpha = 1;
  ring(x, gift.y + 17, 25, spec.color + '66', 1);
  rect(x - 21, y - 21, 42, 42, '#07141ef0');
  rect(x - 19, y - 19, 38, 38, spec.color);
  rect(x - 17, y - 17, 34, 34, '#263d3b');
  rect(x - 16, y - 16, 32, 4, spec.color + 'bb');
  rect(x - 16, y + 12, 32, 4, '#111f28');
  rect(x - 22, y - 9, 44, 5, spec.color);
  rect(x - 3, y - 20, 6, 39, spec.color);
  rect(x - 11, y - 26, 9, 6, spec.color);
  rect(x + 2, y - 26, 9, 6, spec.color);
  rect(x - 12, y - 11, 24, 22, '#142b31');
  pxText(spec.icon, x, y - 7, spec.icon.length > 1 ? 1 : 2, spec.color, 'center');
  for (const side of [-1, 1]) {
    rect(x + side * 29, y - 6 + Math.sin(pres.clock * 3 + side) * 12, 2, 2, spec.color);
  }
  const font = Math.max(1, 1.5 / view.scale),
    row = Math.max(13, 15 / view.scale),
    half = Math.max(72, 34 * font);
  rect(x - half, y + 29, half * 2, 2 * row + 7 * font + 8, '#0c1924e6');
  pxText('TIER ' + gift.tier, x, y + 33, font, spec.color, 'center');
  pxText(spec.name, x, y + 33 + row, font, spec.color, 'center');
  pxText(
    bonusText(gift.type, BOOSTS[gift.type].tiers[gift.tier - 1] * (currentPerk() === 'G' ? 2 : 1)),
    x,
    y + 33 + row * 2,
    font,
    spec.color,
    'center',
  );
}
export function drawExpansionEffects() {
  for (const q of world.shotLines) {
    ctx.globalAlpha = Math.min(0.45, (q.t / q.max) * 0.45);
    line(q.x, q.y, q.ex, q.ey, q.color, 1);
    ctx.globalAlpha = 1;
  }
  for (const q of world.flames) {
    const f = 1 - q.t / q.max,
      size = q.size * (0.7 + f * 2.2);
    ctx.globalAlpha = Math.min(0.78, q.t / 0.08);
    rect(q.x - size * 0.55, q.y - size * 0.55, size * 1.1, size * 1.1, f > 0.7 ? '#a94327' : '#ff773c');
    rect(q.x - size * 0.35, q.y - size * 0.35, size * 0.7, size * 0.7, f > 0.65 ? '#ed7b36' : '#ffc163');
    if (f < 0.55) rect(q.x - size * 0.18, q.y - size * 0.18, size * 0.36, size * 0.36, '#fff0b2');
    ctx.globalAlpha = 1;
  }
  for (const e of world.enemies) {
    if (e.dead || e.claimable || e.burnT <= 0) continue;
    upright(e.x, e.y, () => {
      for (let i = 0; i < 2; i++) {
        const x = e.x + (i ? 8 : -7),
          y = e.y - 8 - Math.sin(pres.clock * 17 + e.id + i) * 7;
        rect(x - 3, y - 4, 6, 10, '#f0803b');
        rect(x - 1, y - 6, 3, 9, '#ffd27b');
      }
    });
  }
}
/** @param {Thing} u */
export function drawMine(u) {
  const x = Math.round(u.x),
    y = Math.round(u.y),
    blink = Math.floor(pres.clock * (u.mineT >= 0 ? 14 : 4)) % 2;
  rect(x - 7, y - 12, 14, 25, '#252633');
  rect(x - 12, y - 7, 24, 14, '#252633');
  rect(x - 9, y - 9, 18, 18, '#9a5b82');
  rect(x - 7, y - 7, 14, 14, '#554457');
  rect(x - 3, y - 3, 6, 6, blink ? C.pink : '#f5cca3');
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    rect(x + Math.cos(a) * 13 - 2, y + Math.sin(a) * 13 - 2, 4, 4, '#c4b6b6');
  }
  if (u.mineT >= 0) {
    ring(x, y, 60, '#f57a9c88', 2);
    pxText('!', x, y - 25, 2, C.pink, 'center');
  }
}
/** @param {Thing} item */
export function drawPickup(item) {
  const x = Math.round(item.x),
    bob = Math.round(Math.sin(pres.clock * 4 + item.bob) * 3),
    y = Math.round(item.y + bob);
  if (item.t < 3 && Math.floor(pres.clock * 9) % 2 === 0) return;
  const type = item.type;
  if (type === 'invulnerability') {
    drawInvulnerabilityPickup(ctx, x, y);
    return;
  }
  const weapon = WEAPONS[type];
  let color = weapon
    ? weapon.color
    : type === 'shield' || type === 'nuke'
      ? C.cyan
      : type === 'heart'
        ? C.pink
        : C.gold;
  ellipse(x, item.y + 11, 15, 5, '#0c1c2499');
  if (weapon || type === 'shield' || type === 'nuke') {
    ctx.globalAlpha = 0.14;
    ellipse(x, y, 23, 23, color);
    ctx.globalAlpha = 1;
    rect(x - 17, y - 17, 34, 34, '#0a1924');
    rect(x - 16, y - 16, 32, 2, color);
    rect(x - 16, y + 14, 32, 2, color);
    rect(x - 16, y - 14, 2, 28, color);
    rect(x + 14, y - 14, 2, 28, color);
    rect(x - 13, y - 13, 26, 26, '#1e3441');
    if (weapon) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.42);
      rect(-12, -3, 23, 6, color);
      rect(-7, 2, 5, 8, '#a0bcae');
      rect(-10, -5, 12, 3, '#d4eac4');
      if (type === 'spread') {
        rect(6, -7, 5, 3, color);
        rect(6, 5, 5, 3, color);
      }
      if (type === 'rocket') {
        rect(5, -4, 9, 8, '#efae68');
        rect(11, -2, 5, 4, '#eddfb7');
      }
      if (type === 'laser') {
        rect(-4, -2, 19, 3, '#ebffe9');
        rect(-7, -4, 5, 8, '#53cedd');
      }
      if (type === 'minigun') {
        for (const sy of [-5, -1, 3]) rect(0, sy, 16, 2, '#fff0b0');
        rect(-10, -6, 10, 12, '#8f967d');
        rect(11, -6, 3, 12, '#d6cfa2');
      }
      if (type === 'flame') {
        rect(-11, -8, 8, 15, '#b47047');
        rect(5, -4, 7, 8, '#ffbf76');
        rect(13, -2, 5, 4, '#ffe6a0');
      }
      ctx.restore();
    } else if (type === 'shield') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 9);
      ctx.lineTo(x + 9, y - 9);
      ctx.lineTo(x + 8, y + 3);
      ctx.lineTo(x, y + 11);
      ctx.lineTo(x - 8, y + 3);
      ctx.closePath();
      ctx.stroke();
      rect(x - 1, y - 5, 2, 10, '#c6fce1');
    } else {
      ring(x, y, 9, color, 2);
      pxText('X', x, y - 4, 1, color, 'center', false);
    }
    pxText(
      weapon
        ? type === 'rocket'
          ? 'ROCKET'
          : type === 'flame'
            ? 'FLAME'
            : type.toUpperCase()
        : type === 'shield'
          ? 'SHIELD'
          : 'WIPE',
      x,
      y + 22,
      1,
      color,
      'center',
    );
  } else {
    const img = ICONS[type] || ICONS.cash;
    ctx.drawImage(img, x - img.width, y - img.height, img.width * 2, img.height * 2);
    if (PRIZES[type] || type === 'gold') {
      const shine = Math.sin(pres.clock * 4 + item.bob);
      if (shine > 0.7) {
        line(x + 15, y - 18, x + 15, y - 10, '#fff4b5', 1);
        line(x + 11, y - 14, x + 19, y - 14, '#fff4b5', 1);
      }
    }
  }
}
export function drawWarnings() {
  for (const h of world.hazards) {
    const f = 1 - h.t / h.max;
    ctx.globalAlpha = 0.12 + f * 0.15;
    ellipse(h.x, h.y, h.r, h.r, C.pink);
    ctx.globalAlpha = 1;
    ring(h.x, h.y, h.r, '#ff819f', 2);
    ring(h.x, h.y, Math.max(3, h.r * (1 - f)), '#ffb4ba', 1);
    line(h.x - 10, h.y, h.x + 10, h.y, C.pink, 2);
    line(h.x, h.y - 10, h.x, h.y + 10, C.pink, 2);
    if (h.bossMark) upright(h.x, h.y, () => pxText('!', h.x, h.y - 5, 1, C.gold, 'center'));
  }
  for (const e of world.enemies)
    if (e.tell > 0.02) {
      ctx.globalAlpha = 0.4;
      ctx.setLineDash([6, 7]);
      line(e.x, e.y, e.x + Math.cos(e.aim) * 260, e.y + Math.sin(e.aim) * 260, C.pink, 2);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  if (!world.boss || world.boss.dead || world.state.phase !== 'boss' || world.boss.transitionT > 0) return;
  const b = world.boss;
  if (b.phase === 1 && b.volleyTell > 0) {
    ctx.globalAlpha = 0.48;
    ctx.setLineDash([5, 8]);
    for (const lock of b.aimLocks)
      line(lock.x, lock.y, lock.x + Math.cos(lock.angle) * 430, lock.y + Math.sin(lock.angle) * 430, '#edba73', 2);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  if (b.phase === 2) {
    ctx.globalAlpha = 0.42;
    for (const off of [0, Math.PI]) {
      const a = b.sweepAngle + off;
      line(
        b.x + Math.cos(a) * 68,
        b.y + Math.sin(a) * 68,
        b.x + Math.cos(a) * 105,
        b.y + Math.sin(a) * 105,
        '#f69b8b',
        3,
      );
    }
    ctx.globalAlpha = 1;
  }
  if (b.tell > 0) {
    const end = b.chargeEnd || houseChargeEnd(b),
      ex = end.x,
      ey = end.y;
    ctx.globalAlpha = 0.18;
    line(b.x, b.y, ex, ey, C.pink, 104);
    ctx.globalAlpha = 0.85;
    ctx.setLineDash([12, 9]);
    line(b.x, b.y, ex, ey, C.pink, 2);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    upright(ex, ey, () => pxText('RAM', ex, ey - 5, 1, C.pink, 'center'));
  }
  if (b.coreTell > 0) {
    const radius = 83 + Math.sin(pres.clock * 13) * 3,
      halfGap = (TAU / 18) * 1.5;
    ctx.globalAlpha = 0.8;
    for (const off of [0, Math.PI]) {
      const a = b.gapAngle + off;
      ctx.strokeStyle = '#ff819f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, radius, a + halfGap, a + Math.PI - halfGap);
      ctx.stroke();
      line(
        b.x + Math.cos(a) * (radius - 6),
        b.y + Math.sin(a) * (radius - 6),
        b.x + Math.cos(a) * (radius + 35),
        b.y + Math.sin(a) * (radius + 35),
        C.cyan,
        3,
      );
    }
    ctx.globalAlpha = 1;
    upright(b.x, b.y, () => pxText('PULSE', b.x, b.y + 76, 1, C.pink, 'center'));
  }
}
export function drawShots() {
  for (const b of world.bullets) {
    const len = b.type === 'laser' ? 29 : b.type === 'rocket' ? 14 : 12,
      unit = norm(b.vx, b.vy);
    if (b.type === 'tossed') {
      ctx.save();
      ctx.translate(Math.round(b.x), Math.round(b.y));
      ctx.rotate(b.angle + pres.clock * 12);
      const tc = WEAPONS[b.weaponKind]?.color || C.gold;
      rect(-11, -4, 22, 8, tc);
      rect(-6, 4, 7, 5, '#b7c9bc');
      ctx.restore();
    } else if (b.type === 'laser') {
      line(b.x - unit.x * len, b.y - unit.y * len, b.x, b.y, '#61ccef55', (8 * (b.r || 3)) / 3);
      line(b.x - unit.x * len, b.y - unit.y * len, b.x, b.y, '#74ebf1', (4 * (b.r || 3)) / 3);
      line(b.x - unit.x * len, b.y - unit.y * len, b.x, b.y, '#eaffec', (2 * (b.r || 3)) / 3);
    } else if (b.type === 'rocket') {
      ctx.save();
      ctx.translate(Math.round(b.x), Math.round(b.y));
      ctx.rotate(b.angle);
      rect(-12, -3, 17, 6, '#0e1a24');
      rect(-10, -2, 12, 4, '#e3dab2');
      rect(1, -2, 4, 4, '#e0834f');
      rect(-17, -2, 7, 4, C.gold);
      rect(-20, -1, 4, 2, '#ffefb3');
      ctx.restore();
    } else {
      line(b.x - unit.x * len, b.y - unit.y * len, b.x, b.y, '#1c2a31', 6);
      line(b.x - unit.x * len, b.y - unit.y * len, b.x, b.y, b.type === 'rapid' ? '#ff9caf' : '#f8d17b', 4);
      rect(b.x - 2, b.y - 2, 4, 4, '#ffffd4');
    }
  }
  for (const b of world.enemyBullets) {
    const color = b.type === 'core' ? '#ffbd70' : b.type === 'spiral' ? '#f29acc' : C.pink;
    ellipse(b.x, b.y, b.r + 3, b.r + 3, '#0a1527');
    rect(b.x - b.r, b.y - b.r + 2, b.r * 2, b.r * 2 - 4, color);
    rect(b.x - b.r + 2, b.y - b.r, b.r * 2 - 4, b.r * 2, color);
    rect(b.x - 2, b.y - 2, 4, 4, '#fff0c0');
  }
}
export function drawPerkEffects() {
  if (world.state.mode !== 'play' || currentPerk() !== 'C' || world.p.deadT > 0) return;
  if (world.p.pullT > 0) {
    const f = clamp(world.p.pullT / dv('ability.pullFlash'), 0, 1);
    ctx.save();
    ctx.globalAlpha = 0.18 * f;
    ellipse(world.p.x, world.p.y, dv('ability.pullRange'), dv('ability.pullRange'), '#69e3d1');
    ctx.globalAlpha = 0.95 * f;
    ring(world.p.x, world.p.y, dv('ability.pullRange'), '#dfffe6', 4);
    ctx.globalAlpha = 0.65 * f;
    ring(world.p.x, world.p.y, Math.max(8, dv('ability.pullRange') - 5), C.cyan, 2);
    ctx.restore();
  }
  if (world.p.pullReadyT > 0) {
    const f = clamp(world.p.pullReadyT / 2.2, 0, 1),
      r = 24 + (1 - f) * 34 + Math.sin(pres.clock * 10) * 3;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.35 * f;
    ring(world.p.x, world.p.y, r, C.cyan, 3);
    ring(world.p.x, world.p.y, r + 9, '#dfffe6', 1);
    ctx.restore();
  }
}
export function drawEffects() {
  for (const e of world.explosions) {
    const f = e.t / e.max;
    if (e.shock) {
      ctx.globalAlpha = (1 - f) * 0.7;
      ring(e.x, e.y, Math.max(8, e.r * f), e.color, Math.max(2, 14 * (1 - f)));
      ctx.globalAlpha = 1;
      continue;
    }
    const r = e.r * (0.3 + f * 0.9);
    ctx.globalAlpha = 1 - f;
    ring(e.x, e.y, r, '#f5ac62', Math.max(2, 9 * (1 - f)));
    if (f < 0.6) {
      ctx.globalAlpha = (1 - f) * 0.9;
      ellipse(e.x, e.y, r * 0.8, r * 0.8, e.color);
      ellipse(e.x - 3, e.y - 3, r * 0.48, r * 0.48, '#fff1b4');
    }
    ctx.globalAlpha = 1;
  }
  for (const q of world.particles) {
    ctx.globalAlpha = Math.min(1, q.t / 0.13);
    rect(q.x, q.y, q.size, q.size, q.c);
  }
  ctx.globalAlpha = 1;
  for (const f of world.floaters)
    if (!f.damage) {
      ctx.globalAlpha = clamp(f.t / 0.25, 0, 1);
      upright(f.x, f.y, () => pxText(f.text, f.x, f.y, f.size, f.color, 'center'));
    }
  ctx.globalAlpha = 1;
}
