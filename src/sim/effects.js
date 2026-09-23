import { C, TAU } from '../core/constants.js';
import { dist, irnd, rnd } from '../core/math.js';
import { updateGeometryVisual } from '../rooms/geometry/render.js';
import { activeRoom } from '../rooms/registry.js';
import { doors } from '../content/doors.js';
import { audio } from '../audio/audio.js';
import { dev, dv } from '../game/415-dev-tools-b.js';
import { devSessionAllowed } from '../game/420-dev-tools-2.js';
import { hitPlayer } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { hasOpenDoor } from './doors.js';
import { ENTITY_CAPS, world } from './state.js';
import { coopAreaHit } from './team.js';
/**
 * @param {string} s
 * @param {number} x
 * @param {number} y
 * @param {string} [color]
 * @param {number} [size]
 */
export function floatText(s, x, y, color = C.gold, size = 1) {
  world.floaters.push({ text: s, x, y, vy: -28, t: 1.05, max: 1.05, color, size });
  if (world.floaters.length > 35) {
    const i = world.floaters.findIndex((f) => f.damage);
    world.floaters.splice(i < 0 ? 0 : i, 1);
  }
}
/**
 * @param {Thing} target Whatever was hit (an enemy, the boss, a player).
 * @param {number} amount
 */
export function floatDamage(target, amount, shield = false) {
  if (
    !(dev.active && dv('inspect.damageNumbers')) ||
    !devSessionAllowed() ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    world.state.mode === 'title'
  )
    return;
  const hits = world.floaters.filter((f) => f.damage),
    near = hits.filter((f) => Math.hypot(f.x - target.x, f.y - target.y) < 40),
    last = near.at(-1),
    lane = !last ? 0 : last.lane === 0 ? -1 : last.lane === -1 ? 1 : 0;
  // Separate rapid hits into columns and lift older numbers before reusing a column.
  for (const f of near) if (f.lane === lane) f.stack++;
  if (hits.length >= 20 || world.floaters.length >= ENTITY_CAPS.floaters) {
    if (!hits.length) return;
    world.floaters.splice(world.floaters.indexOf(hits[0]), 1);
  }
  world.floaters.push({
    damage: true,
    text: amount < 0.01 ? '<0.01' : String(Number(amount.toFixed(2))),
    x: target.x,
    y: target.y,
    vy: 0,
    t: 0.85,
    max: 0.85,
    color: shield ? '#83e7ff' : '#ffe6a1',
    offset: Math.max(12, target.r || 0) + 14,
    lane,
    stack: 0,
  });
}
/**
 * @param {number} x
 * @param {number} y
 * @param {string} color
 */
export function spark(x, y, color, count = 7, speed = 90) {
  count = Math.round(count * dv('fx.particles'));
  for (let i = 0; i < count; i++) {
    const a = rnd(0, TAU),
      v = rnd(speed * 0.3, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - rnd(0, 15),
      t: rnd(0.16, 0.45),
      max: 0.5,
      c: color,
      size: irnd(2, 4),
      gravity: 100,
    });
  }
  if (world.particles.length > 650) world.particles.splice(0, world.particles.length - 650);
}
/**
 * @param {number} x
 * @param {number} y
 */
export function explode(x, y, r = 40, color = '#ffb157', quiet = false) {
  world.explosions.push({ x, y, r, t: 0, max: 0.48, color });
  spark(x, y, color, Math.ceil(r * 0.45), r * 3);
  spark(x, y, '#f7e5a2', Math.ceil(r * 0.14), r * 2);
  world.state.shake = Math.max(world.state.shake, Math.min(8, r / 14));
  if (!quiet) audio.play('boom');
}
/**
 * @param {number} x
 * @param {number} y
 */
export function decal(x, y, type = 0) {
  world.decals.push({ x, y, type, rot: rnd(0, TAU), size: rnd(5, 11) });
  if (world.decals.length > ENTITY_CAPS.decals) world.decals.shift();
}
/** @param {number} dt */
export function updateEffects(dt) {
  updateGeometryVisual(dt);
  activeRoom()?.fx?.(dt);
  for (const q of world.particles) {
    q.t -= dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vy += q.gravity * dt;
    q.vx *= 0.985;
  }
  world.particles = world.particles.filter((q) => q.t > 0);
  for (const f of world.floaters) {
    f.t -= dt;
    f.y += f.vy * dt;
  }
  world.floaters = world.floaters.filter((f) => f.t > 0);
  for (const e of world.explosions) e.t += dt;
  world.explosions = world.explosions.filter((e) => e.t < e.max);
  for (const h of world.hazards) {
    h.t -= dt;
    if (h.t <= 0) {
      h.dead = true;
      explode(h.x, h.y, h.r, '#fc99a1');
      decal(h.x, h.y, 1);
      if (coop.running) coopAreaHit(h, h.r, true);
      else if (dist(h, world.p) < h.r && world.p.vehicle?.type !== 'helicopter') hitPlayer();
    }
  }
  world.hazards = world.hazards.filter((h) => !h.dead);
  world.state.shake = Math.max(0, world.state.shake - dt * 20);
  world.state.flash = Math.max(0, world.state.flash - dt);
  if (world.state.banner) {
    world.state.banner.time -= dt;
    if (world.state.banner.time <= 0) world.state.banner = null;
  }
  world.state.captionT -= dt;
  for (const d of doors) {
    d.timer = Math.max(0, d.timer - dt);
    d.warn = Math.max(0, d.warn - dt);
    const exit = hasOpenDoor(doors.indexOf(d));
    const target = d.timer > 0 || exit ? 1 : 0;
    d.open += (target - d.open) * Math.min(1, dt * 9);
  }
}
