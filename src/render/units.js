import { C, TAU } from '../core/constants.js';
import { ctx } from '../core/dom.js';
import { WEAPONS } from '../content/weapons.js';
import { COOP_COLORS, coop } from '../net/state.js';
import { upright, view } from './camera.js';
import { drawMine, drawTacticalRoll, drawTimedProtection } from './effects.js';
import { ellipse, line, pxText, rect, ring } from './font.js';
import { spriteCache } from './sprites.js';
import { HOUSE_PHASES } from '../sim/boss.js';
import { hasOpenDoor, portalList } from '../sim/doors.js';
import { bonusValue, specializationScale } from '../sim/perks.js';
import { timedProtection } from '../sim/player.js';
import { world } from '../sim/state.js';
import { VEHICLE_TYPES } from '../sim/vehicles.js';
import { pres } from '../ui/state.js';
/** @typedef {import('../content/doors.js').Door} Door */
/**
 * @param {Door} d
 * @param {number} index
 */
export function drawDoor(d, index) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.a);
  const exit = hasOpenDoor(index);
  const col = exit
    ? portalList().find((q) => q.side === index)?.kind === 'secret'
      ? '#d2a2ef'
      : C.cyan
    : d.timer > 0 || d.warn > 0
      ? C.pink
      : '#d3b355';
  rect(-51, -25, 102, 51, '#0a1720');
  rect(-49, -23, 98, 47, '#50646a');
  rect(-44, -20, 88, 39, '#071017');
  ctx.save();
  ctx.beginPath();
  ctx.rect(-44, -20, 88, 39);
  ctx.clip();
  for (const side of [-1, 1]) {
    const x = side === -1 ? -43 - 42 * d.open : 42 * d.open;
    rect(x, -19, 43, 37, '#3b4c58');
    rect(x + 2, -17, 39, 2, '#83928a');
    for (let y = -11; y < 15; y += 7) {
      rect(x + 1, y, 41, 3, '#223743');
      rect(x + 1, y + 3, 41, 1, '#687c7c');
    }
    rect(side === -1 ? x + 38 : x + 1, -19, 3, 37, col);
  }
  ctx.restore();
  for (let i = 0; i < 12; i++) {
    rect(-48 + i * 8, 20, 7, 5, i % 2 ? '#15242c' : '#b7a45a');
    rect(-48 + i * 8, -25, 7, 4, i % 2 ? '#16242d' : '#b7a45a');
  }
  rect(-49, -15, 3, 28, col);
  rect(46, -15, 3, 28, col);
  if (d.open > 0.3) {
    ctx.globalAlpha = 0.15;
    rect(-43, 24, 86, 17, exit ? C.cyan : C.pink);
    ctx.globalAlpha = 1;
  }
  for (const x of [-50, 47]) {
    rect(x, -22, 3, 3, '#bbbea4');
    rect(x, 18, 3, 3, '#c2c2a5');
  }
  ctx.restore();
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {string} color
 */
export function drawGun(x, y, a, color, muzzle = false, long = false) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(a);
  rect(-5, -5, long ? 34 : 28, 10, '#08131c');
  rect(0, -4, long ? 24 : 20, 7, '#798e8d');
  rect(2, -4, long ? 22 : 16, 2, '#ced8be');
  rect(1, 1, 10, 3, '#405760');
  rect(3, -3, 6, 4, color);
  rect(long ? 23 : 19, -3, 5, 6, '#1a2a35');
  rect(-1, 3, 5, 6, '#182a35');
  if (muzzle) {
    rect(long ? 28 : 24, -4, 6, 8, C.gold);
    rect(long ? 34 : 30, -2, 5, 4, '#fff6ca');
  }
  ctx.restore();
}
/** @param {Enemy | Player | Boss} u An enemy, a player (drawn as pl) or the boss. */
export function drawUnit(u, kind = 'grunt', pl = world.p) {
  if (kind === 'player' && drawTacticalRoll(ctx, /** @type {Player} */ (u))) return;
  if (kind === 'player' && pl.vehicle) {
    drawPlayerVehicle(pl);
    return;
  }
  const x = Math.round(u.x),
    y = Math.round(u.y),
    isPlayer = kind === 'player';
  ellipse(x, y + 12, isPlayer ? 17 : 16, 6, '#08151d78');
  if (isPlayer) {
    drawTimedProtection(ctx, pl);
    ctx.strokeStyle = pl.shield > 0 ? C.cyan : '#62d4c177';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 11, 19, 8, 0, 0, TAU);
    ctx.stroke();
    if (pl.deadT > 0) return;
    if (pl.shield > 0) {
      ctx.globalAlpha = 0.16;
      ellipse(x, y - 3, 25, 29, C.cyan);
      ctx.globalAlpha = 1;
      ring(x, y - 3, 27, '#82ffe677', 2);
      for (let i = 0; i < 3; i++) {
        const a = pres.clock * 2.7 + (i * TAU) / 3;
        rect(x + Math.cos(a) * 27 - 2, y - 3 + Math.sin(a) * 27 - 2, 4, 4, '#b9fff0');
      }
    }
    if (pl.invuln > 0 && timedProtection(pl) <= 0 && Math.floor(pres.clock * 18) % 2 === 0) return;
  }
  if (VEHICLE_TYPES.includes(kind)) {
    drawVehicle(u);
    return;
  }
  if (kind.startsWith('z')) {
    drawZombie(u, kind, pl);
    return;
  }
  if (kind === 'mine') {
    drawMine(u);
    return;
  }
  const aiming = (isPlayer ? pl.aim : u.aim || 0) + view.rotation;
  const bob = (isPlayer ? pl.moving : true) ? (Math.sin(u.walk * 1.9) > 0.2 ? 1 : 0) : 0;
  const moving = isPlayer ? pl.moving : true;
  const frame = moving ? Math.floor(u.walk) % 2 : 0;
  if ((isPlayer || kind === 'gunner') && Math.sin(aiming) < 0)
    drawActorGun(
      isPlayer,
      x + Math.cos(aiming) * 8,
      y - 2 + Math.sin(aiming) * 8,
      aiming,
      isPlayer ? WEAPONS[pl.weapon].color : '#bd87de',
      isPlayer &&
        pl.fireT > WEAPONS[pl.weapon].rate / (1 + bonusValue('rate', pl)) / specializationScale(pl.weapon, pl) - 0.03,
      pl,
    );
  const sprite = u.hit > 0 ? spriteCache[kind + 'White'] : spriteCache[kind][frame];
  ctx.drawImage(sprite, x - 16, y - 22 - bob, 32, 36);
  if (kind === 'grunt') {
    ctx.save();
    ctx.translate(x + 15, y - 1);
    ctx.rotate(-0.32 + Math.sin(u.walk) * 0.26);
    rect(-2, -17, 6, 22, '#09191e');
    rect(-1, -16, 4, 18, '#846d48');
    rect(-2, -17, 6, 7, '#aaa085');
    rect(-1, -18, 4, 2, '#e0c39a');
    ctx.restore();
  } else if (kind === 'runner') {
    rect(x - 17, y - 4, 4, 6, '#9e3d4c');
    rect(x + 13, y - 4, 4, 6, '#c06959');
  }
  if ((isPlayer || kind === 'gunner') && Math.sin(aiming) >= 0)
    drawActorGun(
      isPlayer,
      x + Math.cos(aiming) * 8,
      y - 2 + Math.sin(aiming) * 8,
      aiming,
      isPlayer ? WEAPONS[pl.weapon].color : '#bd87de',
      isPlayer &&
        pl.fireT > WEAPONS[pl.weapon].rate / (1 + bonusValue('rate', pl)) / specializationScale(pl.weapon, pl) - 0.03,
      pl,
    );
  if (isPlayer) {
    rect(x - 2, y - 33, 4, 3, C.cyan);
    rect(x - 1, y - 30, 2, 2, C.cyan);
    if (!coop.running && (world.state.t < 8 || world.state.phase === 'demo'))
      pxText('P1', x, y - 44, 1, C.cyan, 'center');
  } else if (u.maxHp > 1 && u.hp < u.maxHp) {
    rect(x - 13, y - 30, 26, 3, '#111b26');
    rect(x - 13, y - 30, (26 * u.hp) / u.maxHp, 3, C.pink);
  }
}
/** @param {Thing} u */
export function drawTank(u) {
  const x = Math.round(u.x),
    y = Math.round(u.y),
    s = (Math.floor(u.walk) % 2) * 3;
  for (const side of [-1, 1]) {
    const tx = x + side * 20 - 6;
    rect(tx - 2, y - 22, 16, 44, '#081821');
    rect(tx, y - 21, 12, 42, '#46535a');
    for (let n = 0; n < 7; n++) {
      rect(tx, y - 19 + n * 6 + s, 12, 2, '#9eaa9d');
      rect(tx + 2, y - 17 + n * 6 + s, 8, 2, '#243842');
    }
  }
  rect(x - 19, y - 21, 38, 41, '#664936');
  rect(x - 17, y - 20, 34, 35, u.hit > 0 ? '#ffffd4' : '#a67544');
  rect(x - 15, y - 19, 30, 4, '#e5b46e');
  rect(x - 13, y + 9, 26, 7, '#4d4140');
  rect(x - 13, y - 10, 26, 21, '#c89755');
  rect(x - 10, y - 10, 20, 3, '#f5d296');
  rect(x - 9, y - 5, 18, 10, '#3b484b');
  rect(x - 6, y - 3, 12, 3, '#faac65');
  drawGun(x, y - 1, u.aim + view.rotation, C.gold, u.shootT < 0.08, true);
  for (const xx of [-14, 12]) rect(x + xx, y + 15, 3, 3, C.pink);
  if (u.hp < u.maxHp) {
    rect(x - 23, y - 29, 46, 4, '#0c1720');
    rect(x - 23, y - 29, (46 * u.hp) / u.maxHp, 4, C.gold);
  }
}
/**
 * @param {boolean} isPlayer
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {string} color
 * @param {boolean} muzzle
 */
export function drawActorGun(isPlayer, x, y, a, color, muzzle, pl = world.p) {
  if (!isPlayer || !['minigun', 'flame'].includes(pl.weapon)) {
    drawGun(x, y, a, color, muzzle);
    return;
  }
  drawHeavyGun(x, y, a, pl.weapon, muzzle);
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {string} type
 */
export function drawHeavyGun(x, y, a, type, flash = false) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(a);
  if (type === 'minigun') {
    rect(-9, -8, 17, 16, '#07151d');
    rect(-7, -6, 13, 12, '#667b75');
    rect(-6, -5, 10, 3, '#b1c2a1');
    rect(4, -7, 28, 14, '#0a1720');
    const spin = Math.floor(pres.clock * 35) % 3;
    for (let i = 0; i < 3; i++) {
      rect(5, -5 + i * 4, 25, 3, i === spin ? '#e6dcab' : '#82968c');
      rect(6, -5 + i * 4, 23, 1, '#f0e8bf');
    }
    rect(23, -8, 4, 16, '#495d5b');
    rect(24, -7, 2, 14, '#c4c9a6');
    rect(30, -6, 4, 12, '#293e43');
    rect(-4, 7, 7, 7, '#34474c');
    rect(-13, -5, 5, 10, '#ccab65');
    if (flash) {
      rect(35, -6, 6, 12, '#ffc76c');
      rect(39, -3, 11, 6, '#fff1bd');
      rect(46, -1, 5, 2, '#ffffff');
    }
  } else {
    rect(-10, -9, 17, 18, '#081620');
    rect(-8, -7, 12, 14, '#9c613e');
    rect(-7, -6, 4, 12, '#d6a066');
    rect(-8, -3, 12, 3, '#354c4f');
    rect(4, -5, 23, 10, '#152a32');
    rect(5, -4, 20, 3, '#c0b38b');
    rect(21, -7, 8, 14, '#805a3a');
    rect(23, -5, 4, 10, '#e2ba7b');
    line(-5, 9, 11, 13, '#080f17', 4);
    line(11, 13, 20, 6, '#0c1921', 4);
    rect(27, -2, 5, 4, '#dca55b');
    rect(32, -1, 3, 2, '#ffbd61');
    if (flash) {
      rect(32, -4, 9, 8, '#ff8c41');
      rect(34, -2, 12, 4, '#ffe7a1');
    }
  }
  ctx.restore();
}
/** @param {Thing} u An enemy vehicle, a player's vehicle or an abandoned ride. */
export function drawVehicle(u, friendly = false) {
  if (u.type === 'tank') drawTank(u);
  else if (u.type === 'jeep') drawJeep(u, friendly);
  else drawHelicopter(u, friendly);
  const x = u.x,
    y = u.y;
  if (!friendly && u.claimable) {
    ctx.globalAlpha = 0.16;
    ellipse(x, y + 13, 33, 16, C.cyan);
    ctx.globalAlpha = 1;
    ring(x, y, 29 + Math.sin(pres.clock * 5) * 2, C.cyan, 2);
    rect(x - 24, y - 47, 48, 13, '#07211fed');
    pxText('BOARD', x, y - 44, 1, C.cyan, 'center');
    pxText(Math.ceil(u.claimT) + 'S', x, y + 38, 1, '#b6ffdb', 'center');
  } else if (!friendly && u.type !== 'tank' && u.hp < u.maxHp) {
    rect(x - 22, y - 42, 44, 3, '#0b1822');
    rect(x - 22, y - 42, (44 * u.hp) / u.maxHp, 3, C.gold);
  }
  if (friendly) {
    ring(x, y + 8, 28, '#72ebca99', 2);
    if (!coop.running) pxText('P1', x, y - 44, 1, C.cyan, 'center');
    rect(x - 5, y + 33, 10, 5, '#18382f');
    if (u.hp > 0) rect(x - 4, y + 34, 8, 3, C.cyan);
  }
}
/** @param {Thing} u */
export function drawJeep(u, friendly = false) {
  const x = Math.round(u.x),
    y = Math.round(u.y),
    angle = (u.heading || 0) + view.rotation + Math.PI / 2;
  ellipse(x, y + 14, 28, 9, '#050f188c');
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const base = u.hit > 0 ? '#fff6c2' : friendly ? '#549277' : '#77754c',
    light = friendly ? '#a6d5a3' : '#b6b176';
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      rect(sx * 18 - 5, sy * 14 - 7, 10, 15, '#08141c');
      rect(sx * 18 - 3, sy * 14 - 5, 6, 11, '#38454a');
      rect(sx * 18 - 3, sy * 14 - 4, 6, 2, '#7c887d');
      rect(sx * 18 - 3, sy * 14 + 3, 6, 2, '#7c887d');
    }
  rect(-17, -25, 34, 49, '#101b21');
  rect(-15, -23, 30, 44, base);
  rect(-14, -22, 28, 3, light);
  rect(-14, -21, 4, 16, light);
  rect(10, -21, 4, 16, '#555e47');
  rect(-9, -20, 18, 12, base);
  rect(-12, -8, 24, 4, '#172c31');
  rect(-11, -7, 9, 2, '#9bc1b5');
  rect(2, -7, 9, 2, '#78aca8');
  rect(-11, -3, 22, 19, '#1d3030');
  rect(-9, 6, 7, 8, '#535d47');
  rect(2, 6, 7, 8, '#535d47');
  rect(-12, -2, 3, 21, light);
  rect(9, -2, 3, 21, light);
  rect(-10, 17, 20, 3, base);
  // Roll bar, open cabin, spare tire, and a visible driver.
  rect(-14, 2, 28, 3, '#142829');
  rect(-13, 2, 26, 1, light);
  rect(-10, -1, 6, 5, '#bb9e76');
  rect(-6, 20, 12, 7, '#0c171d');
  rect(-4, 21, 8, 5, '#59604c');
  rect(-2, 22, 4, 3, '#a9ac83');
  rect(-18, -27, 36, 3, '#2a3b3f');
  rect(-13, -24, 5, 3, '#fff0ad');
  rect(8, -24, 5, 3, '#fff0ad');
  for (let i = 0; i < 5; i++) rect(-6 + i * 3, -25, 1, 4, '#18292b');
  rect(-13, 20, 4, 2, friendly ? C.cyan : C.pink);
  rect(9, 20, 4, 2, friendly ? C.cyan : C.pink);
  ctx.restore();
  // The turret aims independently of the body, like the twin-stick player.
  drawGun(x, y - 2, u.aim + view.rotation, C.pink, friendly ? u.flash > 0 : u.shootT < 0.08, true);
}
/** @param {Thing} u */
export function drawHelicopter(u, friendly = false) {
  const x = Math.round(u.x),
    y = Math.round(u.y),
    angle = (u.heading || 0) + view.rotation;
  const bob = Math.sin(pres.clock * 5 + (u.seed || 0)) * 2,
    base = u.hit > 0 ? '#fff6c2' : friendly ? '#5b9b78' : '#737a4e',
    light = friendly ? '#bad8a1' : '#b8bc84';
  ellipse(x, y + 17, 31, 10, '#050e1766');
  ctx.save();
  ctx.translate(x, y - 7 + bob);
  ctx.rotate(angle);
  // Long tail boom, bubble cockpit, twin skids, and one two-blade main rotor.
  rect(-35, -3, 24, 6, '#0a1921');
  rect(-34, -2, 22, 4, base);
  rect(-34, -2, 18, 1, light);
  rect(-33, -7, 4, 14, base);
  rect(-34, -8, 6, 3, light);
  line(-34, -9, -34, 9, '#d3dbc08c', 2);
  line(-39, 0, -29, 0, '#e2ddc18c', 2);
  rect(-14, -12, 30, 25, '#0b1b22');
  rect(-15, -8, 37, 17, '#0a1720');
  rect(-13, -10, 28, 21, base);
  rect(-13, -9, 23, 3, light);
  rect(-14, -5, 35, 11, base);
  rect(12, -8, 9, 16, '#273d40');
  rect(15, -6, 7, 12, '#5c9b9c');
  rect(17, -5, 4, 6, '#b4e6cc');
  rect(10, -8, 2, 16, '#a9b381');
  rect(-8, -8, 12, 15, '#1d3a35');
  rect(-7, -7, 10, 13, '#3c6754');
  rect(-7, -6, 5, 10, '#8b9e65');
  rect(-3, -5, 4, 5, '#c2ac83');
  rect(2, -7, 3, 13, '#c0bc7c');
  rect(-15, -6, 4, 12, '#4e6142');
  rect(-12, 7, 23, 3, '#455942');
  for (const side of [-1, 1]) {
    line(-7, side * 9, -8, side * 16, '#344b47', 2);
    line(10, side * 8, 11, side * 16, '#344b47', 2);
    rect(-15, side * 16 - 1, 38, 3, '#10232b');
    rect(-13, side * 16 - 1, 33, 1, '#b7c3a1');
  }
  rect(-12, -14, 16, 4, '#4d5b41');
  rect(-11, -14, 13, 1, '#c3c48c');
  rect(-6, -4, 5, 8, '#162a2f');
  // Blade motion is bounded to the normal vehicle sprite footprint.
  ctx.save();
  ctx.translate(-4, 0);
  ctx.rotate(pres.clock * 39);
  ctx.globalAlpha = 0.25;
  rect(-30, -3, 60, 6, '#d5ddc0');
  ctx.globalAlpha = 0.85;
  rect(-29, -1, 58, 2, '#a8b5a2');
  rect(-28, -1, 7, 2, '#f4e8a7');
  rect(22, -1, 6, 2, '#f4e8a7');
  ctx.globalAlpha = 1;
  ctx.restore();
  rect(-7, -3, 6, 6, '#152830');
  rect(-6, -2, 4, 4, '#d1d2ab');
  rect(-14, 8, 3, 2, friendly ? C.cyan : C.pink);
  rect(9, -12, 3, 2, C.gold);
  ctx.restore();
  if (friendly ? u.flash > 0 : u.shootT < 0.08) {
    const a = u.aim + view.rotation;
    ctx.save();
    ctx.translate(x + Math.cos(a) * 25, y + Math.sin(a) * 25 - 5);
    ctx.rotate(a);
    rect(0, -3, 9, 6, C.gold);
    rect(4, -1, 10, 2, '#fff1bb');
    ctx.restore();
  }
}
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
/** @param {Player} q */
export function coopDrawPlayer(q) {
  const oldColor = C.cyan;
  C.cyan = COOP_COLORS[/** @type {number} */ (q.pid)] || oldColor;
  ctx.save();
  try {
    drawUnit(q, 'player', q);
  } finally {
    ctx.restore();
    C.cyan = oldColor;
  }
  const color = COOP_COLORS[/** @type {number} */ (q.pid)],
    x = Math.round(q.x),
    y = Math.round(q.y),
    // prettier-ignore
    label = 'P' + (/** @type {number} */ (q.pid) + 1) + (q.pid === coop.myId ? ' / YOU' : '');
  ring(x, y + 12, 20, color, 1.5);
  pxText(label, x, y - (q.vehicle ? 51 : 43), 1, color, 'center');
}
