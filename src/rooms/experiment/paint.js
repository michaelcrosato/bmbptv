import { BOUNDS, TAU } from '../../core/constants.js';
import { $ } from '../../core/dom.js';
import { clamp, dist, rayCircle, rnd } from '../../core/math.js';
import { settings } from '../../core/storage.js';
import { xPlayers } from './player.js';
import { xLocal } from './render.js';
import { xCellCenter, xData, xRaySurface, xVisible } from './room.js';
import { audio } from '../../audio/audio.js';
import { recordBump } from '../../game/280-records.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { coop } from '../../net/state.js';
import { hudText } from '../../render/hud.js';
import { damageEnemy } from '../../sim/enemies.js';
import { bonusValue } from '../../sim/perks.js';
import { hurtPlayer } from '../../sim/player.js';
import { ENTITY_CAPS, world } from '../../sim/state.js';
import { emitBullet, playerMuzzle, resetWeaponInventory, specialistLevel } from '../../sim/weapons.js';
/** @typedef {import('../../dev/flight-recorder.js').InputVector} InputVector */
/**
 * One of the Paint room's ink guns (it replaces the shared weapon of the same slot).
 * @typedef {{ name: string, kind: string, rate: number, damage: number, color: string }} InkWeapon
 */
/** @typedef {[number, number][]} InkPoints A drawing's corner points ([x, y] pairs). */
// Paint's inventory slots retain the shared perk/transport format, but every
// slot has its own ink weapon, firing model, artwork and effects in this room.
/** @type {Record<string, InkWeapon>} */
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
/** @param {Player} q */
export function inkEnter(q) {
  if (!q.inkOriginal) {
    q.inkOriginal = Object.fromEntries(
      INK_INVENTORY_FIELDS.map((k) => [
        k,
        k === 'weaponSlots' ? /** @type {object[]} */ (q[k] || []).map((s) => ({ ...s })) : q[k],
      ]),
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
/** @param {string} type */
export function inkWeaponName(type) {
  return INK_WEAPONS[type]?.name || INK_WEAPONS.blaster.name;
}
/**
 * @param {string} type
 * @param {number} level
 */
export function inkHitDamage(type, level, charge = 0) {
  const w = INK_WEAPONS[type] || INK_WEAPONS.blaster;
  return w.damage + (w.kind === 'charger' ? 8 * clamp(charge / 0.72, 0, 1) + 3 * (level - 1) : 0);
}
/** @param {string} kind */
export function inkSound(kind) {
  if (!audio.ctx || settings.muted) return;
  audio.tone(kind === 'charger' ? 670 : kind === 'roller' ? 180 : 320, 0.1, 'sine', 0.06, 110);
  audio.hiss(0.06, 0.035, 700);
}
/**
 * @param {number} x
 * @param {number} y
 */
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
/** @param {number} a */
export function inkFire(a, demo = false, release = false, pl = world.p) {
  if (pl.deadT > 0 || pl.xDashT > 0 || world.state.phase !== 'combat' || xData().ready > 0) return;
  inkSingle(a, demo, release, pl);
}
/** @param {number} a */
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
  /** @param {number} angle */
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
/**
 * @param {number} dt
 * @param {InputVector} v
 */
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
/** @param {Enemy} e */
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
/**
 * Paints the grid cells within `r` of (px, py) for `team` (1 the players' teal, 2 the house's pink).
 * @param {number} px
 * @param {number} py
 * @param {number} r
 * @param {number} team
 */
export function xPaintDisk(px, py, r, team) {
  const x = xData();
  if (x?.id !== 'paint') return;
  const left = Math.max(0, Math.floor((px - r - x.left) / x.cell)),
    right = Math.min(x.cols - 1, Math.floor((px + r - x.left) / x.cell)),
    top = Math.max(0, Math.floor((py - r - x.top) / x.cell)),
    bottom = Math.min(x.rows - 1, Math.floor((py + r - x.top) / x.cell));
  let changed = false;
  for (let row = top; row <= bottom; row++)
    for (let col = left; col <= right; col++) {
      const i = row * x.cols + col,
        q = xCellCenter(i);
      if (Math.hypot(q.x - px, q.y - py) < r + x.cell * 0.5 && x.paint[i] !== team) {
        x.paint[i] = team;
        changed = true;
      }
    }
  if (changed) x.paintVersion++;
}
/**
 * @param {Point} a
 * @param {Point} b
 * @param {number} team
 */
export function xPaintLine(a, b, team, r = 17) {
  const d = dist(a, b),
    steps = Math.max(1, Math.ceil(d / 24));
  for (let i = 0; i <= steps; i++)
    xPaintDisk(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps, r, team);
}
export function xPaintShare() {
  const x = xData();
  return x.paint.filter((v) => v === 1).length / Math.max(1, x.paint.length);
}
export function xPaintShareSafe() {
  return xData()?.id === 'paint' ? xPaintShare() : 0;
}
