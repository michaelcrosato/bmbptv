import { ARENA_H, ARENA_W, BOUNDS, TAU } from '../../core/constants.js';
import { ctx } from '../../core/dom.js';
import { isREnemy } from './enemies.js';
import { R_ART, rState } from './room.js';
import { doors } from '../../content/doors.js';
import { WEAPONS } from '../../content/weapons.js';
import { COOP_COLORS, clamp, coop, irnd, norm, rnd, settings } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { line, makeSprite, mouse, rect, touch } from '../../game/030-font-sprites-prizes.js';
import { upright, view } from '../../game/080-camera-combat-a.js';
import { drawTacticalRoll } from '../../game/085-camera-combat-b.js';
import { drawTimedProtection } from '../../game/090-pickups-damage.js';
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
  drawWarnings,
} from '../../game/220-draw.js';
import { coopEvent } from '../../game/250-coop-net-1.js';
import { coopDrawPlayer } from '../../game/265-coop-net-b.js';
import { dv } from '../../game/415-dev-tools-b.js';
/** @type {Record<string, string>} */
export const R_COLORS = {
  rGrunt: '#ff493e',
  rHulk: '#53ff76',
  rSphere: '#ff71ed',
  rEnforcer: '#ffbe50',
  rBrain: '#d880ff',
  rProg: '#ff738f',
  rQuark: '#77e4ff',
  rTank: '#688fff',
  rElectrode: '#ee5662',
};
/** @typedef {{ x: number, y: number, vx: number, vy: number, t: number, max: number, size: number, color: string }} RobotronBit */
/** @typedef {{ x: number, y: number, color: string, radius: number, t: number, max: number }} RobotronRing */
export const rLocal = {
  bits: /** @type {RobotronBit[]} */ ([]),
  rings: /** @type {RobotronRing[]} */ ([]),
  pad: false,
  sprites: /** @type {Map<string, HTMLCanvasElement>} */ (new Map()),
};
/**
 * @param {number} x
 * @param {number} y
 * @param {string} color
 */
export function rRing(x, y, color, radius = 80, life = 0.4, send = true) {
  rLocal.rings.push({ x, y, color, radius, t: life, max: life });
  if (rLocal.rings.length > 24) rLocal.rings.shift();
  if (send) coopEvent('rRing', { x, y, color, radius, life });
}
/**
 * @param {number} x
 * @param {number} y
 * @param {string} color
 */
export function rBurst(x, y, color, power = 1, send = true) {
  const count = Math.round((settings.fx ? 20 : 5) * power * dv('rob.particles'));
  for (let i = 0; i < count; i++) {
    const angle = rnd(0, TAU),
      v = rnd(38, 210) * Math.sqrt(power),
      life = rnd(0.22, 0.58);
    rLocal.bits.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      t: life,
      max: life,
      size: irnd(1, 3),
      color,
    });
  }
  const cap = dv('rob.particleCap');
  if (rLocal.bits.length > cap) rLocal.bits.splice(0, rLocal.bits.length - cap);
  if (power >= 1.1) rRing(x, y, color, 25 + power * 13, 0.22 + power * 0.1, false);
  if (send) coopEvent('rBurst', { x, y, color, power });
}
/** @param {number} dt */
export function rFX(dt) {
  for (const b of rLocal.bits) {
    b.t -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= 0.975;
    b.vy *= 0.975;
  }
  rLocal.bits = rLocal.bits.filter((b) => b.t > 0);
  for (const b of rLocal.rings) b.t -= dt;
  rLocal.rings = rLocal.rings.filter((b) => b.t > 0);
}
/** @param {string} type */
export function rSprite(type) {
  let s = rLocal.sprites.get(type);
  if (s) return s;
  const pal = {
    y: '#ffd477',
    k: '#08090f',
    r: '#ff5048',
    R: '#e82d35',
    w: '#fff6d7',
    g: '#3cff68',
    G: '#c2ff88',
    f: '#e6e5c0',
    p: '#a548e4',
    P: '#e4a6ff',
    b: '#477cef',
    B: '#99bcff',
  };
  s = makeSprite(R_ART[type] || R_ART.rGrunt, pal);
  rLocal.sprites.set(type, s);
  return s;
}
/**
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {CanvasTextAlign} [align]
 */
export function rText(text, x, y, size = 10, color = '#e9f5ef', align = 'center') {
  ctx.save();
  ctx.font = 'bold ' + size + 'px "Courier New",monospace';
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
/** @param {import('./room.js').RobotronHuman} h */
export function rDrawHuman(h) {
  const color = ['#66e6ff', '#ffb4da', '#ffe36a'][h.style % 3],
    walk = Math.sin(h.walk) > 0 ? 1 : -1;
  ctx.save();
  ctx.translate(Math.round(h.x), Math.round(h.y));
  ctx.scale(h.style === 2 ? 1.7 : 1.9, h.style === 2 ? 1.7 : 1.9);
  ctx.globalAlpha = 0.14;
  rect(-9, -11, 18, 26, color);
  ctx.globalAlpha = 1;
  rect(-2, -9, 5, 4, '#fff0c5');
  rect(-3, -10, 6, 2, h.style === 1 ? '#f6de83' : '#ab6c3e');
  rect(1, -8, 1, 1, '#142633');
  rect(-3, -4, 7, 7, color);
  rect(-5, -3, 2, 5, '#ffecc5');
  rect(4, -3, 2, 5, '#ffecc5');
  if (h.style === 1) {
    rect(-4, 1, 9, 3, color);
  }
  rect(-3, 3, 2, 4 + walk, '#faf1dc');
  rect(2, 3, 2, 4 - walk, '#faf1dc');
  rect(-4, 7 + walk, 3, 1, '#93dce6');
  rect(2, 7 - walk, 3, 1, '#93dce6');
  ctx.restore();
  const captive = h.progress > 0;
  ctx.save();
  ctx.setLineDash(captive ? [] : [2, 4]);
  ctx.strokeStyle = captive ? '#f19fff' : color;
  ctx.lineWidth = 1;
  ctx.strokeRect(h.x - 15, h.y - 22, 30, 41);
  ctx.restore();
  if (captive) {
    rect(h.x - 15, h.y - 29, 30, 4, '#352642');
    rect(h.x - 15, h.y - 29, 30 * h.progress, 4, '#e791ff');
    rText('HELP!', h.x, h.y - 34, 7, '#ffc6ff');
  } else {
    line(h.x - 4, h.y - 28, h.x, h.y - 24, color, 1);
    line(h.x, h.y - 24, h.x + 4, h.y - 28, color, 1);
  }
}
/** @param {Enemy} e */
export function rDrawEnemy(e) {
  const color = R_COLORS[e.type] || '#eee';
  ctx.save();
  ctx.translate(Math.round(e.x), Math.round(e.y));
  if (e.spawn > 0) {
    const f = clamp(e.spawn / dv('rob.spawnWarning'), 0, 1);
    ctx.globalAlpha = 0.25;
    rect(-e.r - 6, -e.r - 6, (e.r + 6) * 2, (e.r + 6) * 2, color);
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(-e.r - 5 - f * 10, -e.r - 5 - f * 10, (e.r + 5 + f * 10) * 2, (e.r + 5 + f * 10) * 2);
    ctx.globalAlpha = 0.35;
  }
  if (e.type === 'rElectrode') {
    rect(-8, -6, 16, 12, '#671d3a');
    rect(-7, -5, 14, 10, '#fa4b64');
    rect(-4, -9, 8, 18, '#fa4b64');
    rect(-2, -7, 4, 14, '#ffe582');
    rect(-6, -2, 12, 4, '#ffb468');
  } else if (e.type === 'rSphere') {
    const pulse = settings.fx ? Math.sin((e.rAge || 0) * 5) * 2 : 0;
    for (let i = 0; i < 4; i++) {
      const rad = 17 - i * 4;
      ctx.strokeStyle = i % 2 ? '#ffcdfa' : color;
      ctx.lineWidth = 2;
      ctx.strokeRect(-rad, -rad, rad * 2, rad * 2);
    }
    rect(-4, -4, 8, 8, '#fff0fd');
    rect(-20, -2 + pulse, 40, 3, '#ff71ed');
  } else if (e.type === 'rQuark') {
    ctx.rotate((e.rAge || 0) * 0.6);
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 4);
      const rad = 14 - i * 3;
      ctx.strokeStyle = i % 2 ? '#bdfaff' : color;
      ctx.lineWidth = 2;
      ctx.strokeRect(-rad, -rad, rad * 2, rad * 2);
    }
    rect(-3, -3, 6, 6, '#e9ffff');
  } else {
    const art = rSprite(e.type),
      scale = e.type === 'rHulk' ? 2.35 : e.type === 'rBrain' ? 2.15 : e.type === 'rTank' ? 2.5 : 1.9,
      bob =
        e.type === 'rEnforcer'
          ? Math.sin(e.walk) * 2
          : e.type === 'rGrunt' || e.type === 'rProg'
            ? Math.floor(Math.sin(e.walk) * 1.2)
            : 0;
    if (dv('rob.glow') && settings.fx) {
      ctx.globalAlpha *= 0.13;
      rect(-e.r - 5, -e.r - 7, (e.r + 5) * 2, (e.r + 7) * 2, color);
      ctx.globalAlpha /= 0.13;
    }
    ctx.drawImage(
      art,
      (-art.width * scale) / 2,
      (-art.height * scale) / 2 + bob,
      art.width * scale,
      art.height * scale,
    );
    if (e.type === 'rTank') {
      ctx.save();
      ctx.rotate((e.aim || 0) + view.rotation);
      rect(0, -3, 24, 6, '#aacaff');
      rect(18, -3, 6, 6, '#e4f9ff');
      ctx.restore();
    }
  }
  if (e.hit > 0) {
    ctx.globalAlpha = 0.5;
    rect(-e.r, -e.r, 2 * e.r, 2 * e.r, '#eaffff');
    ctx.globalAlpha = 1;
  }
  if (e.rStun > 0) {
    rText('STOP', 0, -e.r - 10, 7, '#a9ffff');
    ctx.strokeStyle = '#a9ffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(-e.r - 3, -e.r - 3, (e.r + 3) * 2, (e.r + 3) * 2);
  }
  if (e.tell > 0) {
    rect(-2, -e.r - 10, 4, 6, '#fff5ad');
    rect(-2, -e.r - 2, 4, 2, '#fff5ad');
  }
  if (e.type === 'rHulk') rText('PUSH', 0, e.r + 14, 6, '#9af5ad');
  if (e.type === 'rSphere' || e.type === 'rQuark') {
    for (let i = 0; i < Math.min(8, dv('rob.factoryLimit')); i++)
      rect(-13 + i * 7, 24, 4, 3, i < e.rMade ? '#523859' : color);
  }
  ctx.restore();
}
/** @param {Player} q */
export function rDrawPlayer(q) {
  if (drawTacticalRoll(ctx, q)) return;
  if (q.vehicle) {
    if (coop.running) coopDrawPlayer(q);
    else drawUnit(q, 'player');
    return;
  }
  ctx.save();
  ctx.translate(Math.round(q.x), Math.round(q.y));
  const color = coop.running ? COOP_COLORS[/** @type {number} */ (q.pid)] : '#9efff2',
    walk = q.moving ? (Math.sin(q.walk) > 0 ? 3 : -3) : 0;
  if (q.invuln > 0 || q.shield > 0) {
    ctx.strokeStyle = q.shield > 0 ? '#6ffff0' : '#c4fff8';
    ctx.lineWidth = 1;
    ctx.strokeRect(-21, -25, 42, 48);
  }
  rect(-5, -18, 10, 8, '#fff9df');
  rect(-6, -19, 12, 3, color);
  rect(1, -15, 4, 2, '#10262e');
  rect(-8, -8, 16, 15, '#f8fbec');
  rect(-5, -5, 10, 7, color);
  rect(-2, -5, 4, 7, '#114250');
  rect(-12, -6, 4, 13, '#fff9df');
  rect(8, -6, 4, 13, '#fff9df');
  rect(-11, 3, 3, 7, '#f1676c');
  rect(8, 3, 3, 7, '#f1676c');
  rect(-7, 7, 5, 11 + walk, '#97f4e8');
  rect(2, 7, 5, 11 - walk, '#97f4e8');
  rect(-9, 17 + walk, 7, 3, '#f7f8db');
  rect(2, 17 - walk, 7, 3, '#f7f8db');
  const a = q.aim + view.rotation;
  ctx.rotate(a);
  rect(6, -3, 17, 6, '#ffdf97');
  rect(20, -2, 5, 4, '#fafff5');
  if (q.fireT > 0.055) rect(26, -2, 8, 4, '#e5fff9');
  ctx.restore();
  drawTimedProtection(ctx, q, true);
  // WHY: prettier would move the cast off q.pid and onto the whole sum.
  // prettier-ignore
  if (coop.running) rText('P' + (/** @type {number} */ (q.pid) + 1), q.x, q.y + 31, 7, color);
}
export function rDrawWorld() {
  const r = rState();
  if (!r) return;
  rect(0, 0, ARENA_W, ARENA_H, '#070a13');
  rect(24, 24, ARENA_W - 48, ARENA_H - 48, '#000208');
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ff524c';
  ctx.strokeRect(26, 27, ARENA_W - 52, ARENA_H - 54);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#562d4a';
  ctx.strokeRect(18, 18, ARENA_W - 36, ARENA_H - 36);
  for (const y of [12, ARENA_H - 12])
    for (let x = 24; x < ARENA_W - 24; x += 18)
      rect(x, y, 9, 2, (x / 18 + Math.floor(r.time)) % 9 < 3 ? '#ff7261' : '#54223f');
  for (const x of [12, ARENA_W - 12]) for (let y = 30; y < ARENA_H - 24; y += 20) rect(x, y, 2, 9, '#652c54');
  for (const [x, y] of [
    [BOUNDS.l, BOUNDS.t],
    [BOUNDS.r, BOUNDS.t],
    [BOUNDS.l, BOUNDS.b],
    [BOUNDS.r, BOUNDS.b],
  ]) {
    line(x - 6, y, x + 6, y, '#783044', 1);
    line(x, y - 6, x, y + 6, '#783044', 1);
  }
  drawExtendedFloor();
  drawPerkEffects();
  drawWarnings();
  for (const h of r.humans)
    if (h.status === 'alive' && h.captor) {
      const e = world.enemies.find((e) => e.id === h.captor && !e.dead);
      if (e) {
        ctx.save();
        ctx.globalAlpha = 0.45 + h.progress * 0.4;
        ctx.setLineDash([4, 7]);
        line(e.x, e.y, h.x, h.y, '#db84ff', 2);
        ctx.restore();
      }
    }
  for (const h of r.humans) if (h.status === 'alive') upright(h.x, h.y, () => rDrawHuman(h));
  for (const item of world.pickups) if (!item.collected) upright(item.x, item.y, () => drawPickup(item));
  for (const e of world.enemies)
    if (!e.dead) upright(e.x, e.y, () => (isREnemy(e) ? rDrawEnemy(e) : drawUnit(e, e.type)));
  for (const q of coop.running ? coop.players : [world.p])
    if (q.deadT <= 0 && (coop.running ? q.lives > 0 : world.p.lives > 0)) upright(q.x, q.y, () => rDrawPlayer(q));
  for (const b of world.bullets) {
    line(
      b.px ?? b.x - b.vx * 0.013,
      b.py ?? b.y - b.vy * 0.013,
      b.x,
      b.y,
      r.overdrive > 0 ? '#ffd967' : WEAPONS[b.type]?.color || '#bafff5',
      3,
    );
    rect(b.x - 2, b.y - 2, 4, 4, '#fcfff1');
  }
  for (const b of world.enemyBullets) {
    if (b.dead) continue;
    const col = b.type === 'rShell' ? '#94baff' : b.type === 'rCruise' ? '#ffa2ff' : '#ffda72';
    ctx.save();
    ctx.translate(b.x, b.y);
    if (b.type === 'rCruise') {
      const n = norm(b.vx, b.vy);
      line(-n.x * 13, -n.y * 13, 0, 0, col, 2);
      rect(-3, -3, 6, 6, '#ffe9ff');
    } else if (b.type === 'rShell') {
      ctx.rotate(r.time * 3);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.strokeRect(-5, -5, 10, 10);
      rect(-2, -2, 4, 4, '#f0f4ff');
    } else {
      rect(-6, -1, 12, 2, col);
      rect(-1, -6, 2, 12, col);
      rect(-2, -2, 4, 4, '#fffae2');
    }
    ctx.restore();
  }
  for (const b of rLocal.bits) {
    ctx.globalAlpha = clamp(b.t / b.max, 0, 1);
    rect(b.x, b.y, b.size * 2, b.size * 2, b.color);
  }
  ctx.globalAlpha = 1;
  for (const b of rLocal.rings) {
    const f = 1 - b.t / b.max;
    ctx.save();
    ctx.globalAlpha = (1 - f) * 0.65;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = f < 0.15 ? 3 : 1;
    const size = b.radius * f;
    ctx.strokeRect(b.x - size, b.y - size, size * 2, size * 2);
    ctx.restore();
  }
  drawExpansionEffects();
  drawEffects();
  for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
  for (let i = 0; i < 4; i++) if (hasOpenDoor(i)) drawDoor(doors[i], i);
  drawCircuitWorld();
  if (r.stage === 'rescue')
    upright(ARENA_W / 2, ARENA_H / 2, () => {
      rect(ARENA_W / 2 - 103, ARENA_H / 2 - 29, 206, 43, '#041915dc');
      rText('RESCUE WINDOW', ARENA_W / 2, ARENA_H / 2 - 11, 14, '#b0fff0');
      rText(Math.ceil(r.breakT) + 's / TOUCH THE HUMANS', ARENA_W / 2, ARENA_H / 2 + 6, 9, '#7edaac');
    });
  if (mouse.active && world.state.mode === 'play' && !touch.used) {
    ctx.strokeStyle = '#d4fff5';
    ctx.lineWidth = 1;
    ctx.strokeRect(mouse.x - 6, mouse.y - 6, 12, 12);
    line(mouse.x - 10, mouse.y, mouse.x + 10, mouse.y, '#d4fff5');
  }
}
