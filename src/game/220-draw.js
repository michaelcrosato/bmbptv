import { C, TAU } from '../core/constants.js';
import { ctx } from '../core/dom.js';
import { activeRoom } from '../rooms/registry.js';
import { BOOSTS } from '../content/boosts.js';
import { doors } from '../content/doors.js';
import { WEAPONS } from '../content/weapons.js';
import { clamp, coop, norm } from './010-core.js';
import { pres, world } from './018-state.js';
import { ICONS, PRIZES, ellipse, line, pxText, rect, ring, spriteCache, textWidth } from './030-font-sprites-prizes.js';
import { HOUSE_PHASES, bonusText, currentPerk } from './040-weapons-perks.js';
import { BONUS_TIERS } from './070-vehicles-sponsors-host.js';
import { upright, view } from './080-camera-combat-a.js';
import { drawInvulnerabilityPickup, drawTimedProtection, timedProtection } from './090-pickups-damage.js';
import { hasOpenDoor } from './170-rooms-blueprints-2.js';
import { houseChargeEnd } from './200-player-enemies.js';
import { drawGun, drawVehicle } from './210-update.js';
import { coopLocal } from './240-coop-base.js';
import { dv } from './415-dev-tools-b.js';
export function drawPlayerVehicle(pl = world.p) {
  if (!pl.vehicle || pl.deadT > 0) return;
  const v = pl.vehicle;
  v.x = pl.x;
  v.y = pl.y;
  v.aim = pl.aim;
  v.walk = pl.walk;
  drawTimedProtection(ctx, pl);
  ctx.save();
  if (pl.invuln > 0 && timedProtection(pl) <= 0 && Math.floor(pres.clock * 15) % 2 === 0) ctx.globalAlpha = 0.7;
  drawVehicle(v, true);
  ctx.restore();
}
/**
 * @param {Thing} u
 * @param {string} kind
 */
export function drawZombie(u, kind, pl = world.p) {
  const x = Math.round(u.x),
    y = Math.round(u.y),
    big = kind === 'zbrute',
    size = big ? 1.15 : 1,
    frame = Math.floor(u.walk) % 2;
  ellipse(x, y + 12, big ? 19 : 16, 6, '#07151b8c');
  const bob = Math.sin(u.walk * 1.5) > 0 ? 1 : 0,
    sprite = u.hit > 0 ? spriteCache[kind + 'White'] : spriteCache[kind][frame];
  ctx.drawImage(sprite, x - 16 * size, y - 22 * size - bob, 32 * size, 36 * size);
  const a = (u.aim || Math.atan2(pl.y - u.y, pl.x - u.x)) + view.rotation;
  for (const side of [-1, 1]) {
    const sx = x + side * 13 * size,
      sy = y - 9 * size;
    line(sx, sy, sx + Math.cos(a) * 10, sy + Math.sin(a) * 10, '#25372b', 6);
    line(sx, sy, sx + Math.cos(a) * 10, sy + Math.sin(a) * 10, big ? '#acb27a' : '#929e6c', 4);
    rect(sx + Math.cos(a) * 11 - 2, sy + Math.sin(a) * 11 - 2, 4, 4, '#c1c78e');
  }
  rect(x - 3, y - 17 * size, 2, 2, '#ffe09a');
  rect(x + 5, y - 17 * size, 2, 2, '#ffe09a');
  rect(x - 1, y - 12 * size, 6, 2, '#45392f');
  if (big) {
    rect(x - 15, y - 9, 5, 12, '#85966b');
    rect(x + 12, y - 9, 5, 12, '#85966b');
    rect(x - 6, y + 2, 12, 4, '#463f32');
  }
  if (u.hp < u.maxHp && u.maxHp > 2) {
    rect(x - 14, y - 32, 28, 3, '#101c21');
    rect(x - 14, y - 32, (28 * u.hp) / u.maxHp, 3, '#b4d877');
  }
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
/** @param {Boss} b */
export function drawBoss(b) {
  const x = Math.round(b.x),
    y = Math.round(b.y),
    rage = b.phase >= 2,
    wreck = b.phase === 3;
  const info = HOUSE_PHASES[b.phase - 1] || HOUSE_PHASES[0];
  const body = b.hit > 0 ? '#dcc597' : wreck ? '#584b4a' : rage ? '#976954' : '#af9862',
    edge = wreck ? '#ac8270' : rage ? '#df9e75' : '#efcf88';
  ellipse(x, y + 48, 81, 22, '#030c1499');
  if (b.dead && Math.floor(pres.clock * 16) % 3 === 0) return;
  for (const side of [-1, 1]) {
    const tx = x + side * 58 - 13;
    rect(tx - 3, y - 48, 30, 106, '#08121c');
    rect(tx, y - 48, 24, 103, wreck ? '#3b464b' : '#5b6869');
    for (let n = 0; n < 13; n++) {
      const yy = y - 44 + n * 7 + (Math.floor(b.t * (wreck ? 31 : 24)) % 7);
      if (wreck && side === 1 && n > 5 && n < 10) {
        rect(tx + 8, yy, 8, 4, '#141c25');
        continue;
      }
      rect(tx + 1, yy, 22, 3, wreck ? '#877969' : '#a7ada0');
      rect(tx + 2, yy + 3, 20, 2, '#293a40');
    }
    rect(tx + 5, y - 46, 3, 98, '#22373c');
    rect(tx + 18, y - 46, 2, 98, '#d6c9a055');
  }
  rect(x - 55, y - 49, 110, 102, '#0a1821');
  rect(x - 53, y - 47, 106, 94, body);
  rect(x - 49, y - 51, 98, 9, edge);
  rect(x - 53, y - 39, 7, 71, edge);
  rect(x + 47, y - 39, 6, 70, '#5f524a');
  rect(x - 47, y + 39, 94, 10, '#5a4c43');
  rect(x - 42, y - 43, 84, 61, '#243435');
  rect(x - 38, y - 39, 76, 53, '#060f17');
  rect(x - 36, y - 37, 72, 49, rage ? '#402936' : '#253d3a');
  rect(x - 34, y - 35, 68, 45, rage ? '#623742' : '#355047');
  if (!wreck) {
    // The intact face becomes a broken, angry display in phase two.
    const ey = rage ? C.pink : '#baf2b1';
    rect(x - 26, y - 23, 20, 4, ey);
    rect(x + 6, y - 23, 20, 4, ey);
    rect(x - 22, y - 18, 14, 10, ey);
    rect(x + 8, y - 18, 14, 10, ey);
    rect(x - 15, y - 17, 5, 7, '#18282c');
    rect(x + 10, y - 17, 5, 7, '#18282c');
    rect(x - 29, y - 28, 15, 4, '#182d30');
    rect(x - 16, y - 25, 11, 4, '#182d30');
    rect(x + 5, y - 25, 11, 4, '#182d30');
    rect(x + 15, y - 28, 14, 4, '#182d30');
    rect(x - 22, y, 44, 3, '#071821');
    rect(x - 18, y + 3, 36, 5, '#d1d6a3');
    for (let i = 0; i < 6; i++) rect(x - 16 + i * 6, y + 3, 2, 5, '#486456');
    for (let yy = y - 34; yy < y + 10; yy += 4) rect(x - 33, yy, 66, 1, '#071b232a');
  }
  rect(x - 30, y + 22, 60, 13, wreck ? '#281f27' : '#283a3d');
  upright(x, y + 25, () => pxText(wreck ? 'CORE' : rage ? 'BREACH' : 'HOUSE', x, y + 25, 1, edge, 'center'));
  for (const side of [-1, 1]) {
    rect(x + side * 39 - 4, y + 20, 8, 14, '#57483c');
    rect(x + side * 39 - 3, y + 22, 6, 3, rage ? C.pink : C.gold);
    if (b.phase === 1) {
      const target = { x: world.p.x - b.x, y: world.p.y - b.y };
      const angle = Math.atan2(target.y - 14, target.x - side * 51);
      drawGun(x + side * 51, y + 14, angle, edge, b.volleyTell > 0.01 && b.volleyTell < 0.15, true);
    } else {
      // Broken cannon mounts make the weapon change visible.
      rect(x + side * 51 - 10, y + 9, 20, 13, '#14212a');
      rect(x + side * 51 - 8, y + 10, 16, 5, '#887666');
      line(x + side * 58, y + 17, x + side * 65, y + 30, '#40282b', 3);
      if (!wreck) {
        ring(x + side * 48, y + 14, 10, '#e89070', 3);
        for (let i = 0; i < 3; i++) {
          const a = b.sweepAngle + (i * TAU) / 3;
          rect(x + side * 48 + Math.cos(a) * 8 - 2, y + 14 + Math.sin(a) * 8 - 2, 4, 4, '#ffd1a0');
        }
      }
    }
  }
  for (const xx of [-48, 45])
    for (const yy of [-42, 35]) {
      if (wreck && xx > 0 && yy < 0) continue;
      rect(x + xx, y + yy, 4, 4, '#f2dbaa');
      rect(x + xx + 1, y + yy + 1, 2, 2, '#6e715e');
    }
  if (rage) {
    // Cracked glass, removed armor, and exposed wires remain for the rest of the fight.
    line(x + 12, y - 37, x + 3, y - 24, '#101b23', 4);
    line(x + 3, y - 24, x + 12, y - 11, '#101b23', 4);
    line(x + 3, y - 24, x - 10, y - 20, '#ecaf8a', 1);
    line(x + 12, y - 11, x + 5, y + 9, '#ecaf8a', 2);
    line(x - 34, y + 6, x - 20, y - 4, '#111820', 4);
    line(x - 20, y - 4, x - 9, y + 8, '#111820', 2);
    rect(x - 50, y - 24, 10, 20, '#19242b');
    rect(x - 48, y - 20, 4, 12, '#724138');
    line(x - 48, y - 6, x - 42, y + 8, '#f29169', 2);
    line(x - 42, y + 8, x - 49, y + 16, '#6c7381', 2);
    rect(x + 27, y + 33, 16, 7, '#342a2a');
    rect(x - 30, y - 48, 12, 4, '#413330');
    rect(x - 36, y + 38, 14, 6, '#352b2b');
  }
  if (wreck) {
    // The screen is gone. A hot core, broken tracks, and missing plates change the silhouette.
    rect(x - 35, y - 36, 70, 48, '#101820');
    rect(x - 29, y - 30, 57, 37, '#352630');
    const pulse = (Math.sin(b.t * 9) + 1) / 2,
      coreY = y - 10;
    ring(x, coreY, 21, '#963d45', 5);
    ring(x, coreY, 15, '#f47961', 4);
    ellipse(x, coreY, 10 + pulse * 2, 10 + pulse * 2, '#ffbe75');
    rect(x - 6, coreY - 7, 12, 14, '#fff0b1');
    rect(x - 3, coreY - 10, 6, 20, '#fff9d7');
    line(x - 33, y - 35, x - 19, y - 28, '#9bb5b0', 3);
    line(x + 33, y - 34, x + 24, y - 24, '#718c91', 4);
    line(x - 31, y + 10, x - 24, y + 2, '#9bb5b0', 3);
    line(x + 32, y + 10, x + 19, y + 7, '#718c91', 3);
    rect(x + 38, y - 44, 15, 25, '#101a23');
    rect(x + 43, y - 41, 11, 6, '#6c6b67');
    line(x + 43, y - 32, x + 50, y - 18, '#f09065', 2);
    line(x + 50, y - 18, x + 42, y - 7, '#765346', 3);
    rect(x + 65, y + 7, 8, 18, '#111c24');
    line(x + 70, y + 17, x + 80, y + 36, '#696453', 5);
    line(x + 80, y + 36, x + 70, y + 46, '#4a4946', 5);
    for (const side of [-1, 1]) {
      const h = 9 + Math.round((Math.sin(b.t * 15 + side) + 1) * 5),
        fx = x + side * 40;
      rect(fx - 4, y - 48 - h, 8, h, '#cc5743');
      rect(fx - 2, y - 47 - h * 0.72, 4, h * 0.72, '#ffb966');
      rect(fx - 1, y - 49 - h * 0.45, 2, h * 0.45, '#fff0a7');
    }
  }
  if (rage) {
    // Visual smoke only: drawing does not create objects or change the simulation.
    for (let i = 0; i < (wreck ? 5 : 3); i++) {
      const f = (b.t * (wreck ? 0.72 : 0.4) + i * 0.23) % 1,
        sx = x + (wreck ? 37 : -39) + Math.sin(i * 2 + f * 4) * 8,
        sy = y - 45 - f * 38;
      ctx.globalAlpha = (1 - f) * (wreck ? 0.32 : 0.2);
      ellipse(sx, sy, 5 + f * 8, 5 + f * 6, wreck ? '#8d7b77' : '#8c8d86');
    }
    ctx.globalAlpha = 1;
  }
  if (b.transitionT > 0) {
    const r = 84 + Math.sin(b.t * 20) * 3;
    ctx.globalAlpha = 0.55;
    ring(x, y, r, info.color, 2);
    ctx.globalAlpha = 1;
    upright(x, y + 68, () => pxText('PHASE ' + b.phase, x, y + 68, 1, info.color, 'center'));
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
export function drawSurround() {
  const room = activeRoom();
  if (room?.drawSurround) {
    room.drawSurround();
    return;
  }
  if (room?.surround) {
    rect(0, 0, view.w, view.h, room.surround);
    return;
  }
  // Continue the studio floor to the edge on very wide or square screens.
  rect(0, 0, view.w, view.h, '#10212c');
  const tile = Math.max(24, Math.round(32 * view.scale));
  for (let y = 0; y < view.h; y += tile)
    for (let x = 0; x < view.w; x += tile) {
      rect(x, y, tile - 1, tile - 1, (Math.floor(x / tile) + Math.floor(y / tile)) % 2 ? '#162832' : '#142630');
      rect(x + 3, y + 3, 2, 2, '#304750');
    }
}
/**
 * @param {string} label
 * @param {number} x
 * @param {number} y
 * @param {number} maxWidth
 */
export function fittedText(label, x, y, maxWidth, size = 2, color = C.white, align = 'center') {
  const z = Math.min(size, maxWidth / Math.max(1, textWidth(String(label), 1)));
  pxText(label, x, y, z, color, align);
}
// ARENA REFINEMENT / 13. The simulation is identical on every device.
// The floor beyond the arena walls: the room plugin's colours and grid (extendedFloor), or the studio defaults.
export function drawExtendedFloor() {
  const floor = activeRoom()?.extendedFloor ?? /** @type {NonNullable<RoomPlugin['extendedFloor']>} */ ({}),
    palette = floor.palette ?? (world.room === 'vault' ? ['#343a32', '#aa9958'] : ['#2c3e43', '#557b7b']);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-960, -560, 2880, 1680);
  ctx.rect(72, 82, 816, 395);
  ctx.clip('evenodd');
  ctx.fillStyle = palette[0];
  ctx.fillRect(-960, -560, 2880, 1680);
  if (floor.grid !== false) {
    ctx.globalAlpha = floor.gridAlpha ?? 0.18;
    ctx.strokeStyle = palette[1];
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    const cell = floor.gridCell ?? 40;
    for (let x = 0; x <= 960; x += cell) {
      ctx.moveTo(x, 10);
      ctx.lineTo(x, 550);
    }
    for (let y = 10; y <= 550; y += cell) {
      ctx.moveTo(0, y);
      ctx.lineTo(960, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = palette[1];
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 13, 954, 534);
  // A narrow rail, not unused cabinet space. Gate centers match collision checks.
  for (let i = 0; i < 4; i++) {
    const d = doors[i],
      open = hasOpenDoor(i);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.a);
    ctx.fillStyle = palette[0];
    ctx.fillRect(-32, -7, 64, 15);
    ctx.fillStyle = open ? '#7cf4c5' : palette[1];
    ctx.fillRect(-28, -2, 56, 4);
    if (open) {
      ctx.globalAlpha = 0.2;
      ctx.fillRect(-30, 2, 60, 14);
    }
    ctx.restore();
  }
  ctx.restore();
}
