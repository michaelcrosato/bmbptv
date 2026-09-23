import { TAU } from '../../core/constants.js';
import { rnd } from '../../core/math.js';
import { settings } from '../../core/storage.js';
import { geoParticle } from './render.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { world } from '../../sim/state.js';
/** @typedef {number[][]} GeoOutline A shape's corner points ([x, y] pairs, unit size). */
/**
 * @typedef {{ x: number, y: number, px: number, py: number, vx: number, vy: number, c: string, t: number, max: number,
 *   size: number, kind: number, angle: number, spin: number }} GeoParticle A spark (kind 0), a shape edge (1) or an orbital mote (2).
 */
/** @typedef {{ x: number, y: number, c: string, t: number, max: number, r: number }} GeoWave An expanding ring after a burst. */
/** @typedef {{ points: number[][], x: number, y: number, t: number }} GeoTrail The fading trail behind an enemy or player. */
/** @typedef {{ bx: number, by: number, x: number, y: number, vx: number, vy: number, edge: boolean }} GeoGridPoint */
export const geo = {
  time: 0,
  particles: /** @type {GeoParticle[]} */ ([]),
  waves: /** @type {GeoWave[]} */ ([]),
  trails: /** @type {Map<string, GeoTrail>} */ (new Map()),
  grid: /** @type {GeoGridPoint[]} */ ([]),
  cols: 0,
  rows: 0,
  active: false,
  light: document.createElement('canvas'),
  bloom: document.createElement('canvas'),
};
export function isGeoRoom() {
  return world.room === 'geometry';
}
/** @param {number} seed */
export function geoRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function resetGeometry(active = false) {
  geo.time = 0;
  geo.particles.length = 0;
  geo.waves.length = 0;
  geo.trails.clear();
  geo.grid = [];
  geo.active = active;
  document.body.classList.toggle('geometry-room', active);
  if (!active) return;
  geo.cols = 37;
  geo.rows = 20;
  for (let y = 0; y < geo.rows; y++)
    for (let x = 0; x < geo.cols; x++)
      geo.grid.push({
        bx: 56 + (x * 848) / (geo.cols - 1),
        by: 62 + (y * 431) / (geo.rows - 1),
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        edge: !x || !y || x === geo.cols - 1 || y === geo.rows - 1,
      });
}
/**
 * @param {number} x
 * @param {number} y
 */
export function geoImpulse(x, y, strength = 200, radius = 130) {
  if (!settings.fx || !isGeoRoom()) return;
  strength *= dv('fx.grid');
  for (const q of geo.grid) {
    if (q.edge) continue;
    const dx = q.bx - x,
      dy = q.by - y,
      d = Math.hypot(dx, dy);
    if (d > 1 && d < radius) {
      const f = (1 - d / radius) * strength;
      q.vx += (dx / d) * f;
      q.vy += (dy / d) * f;
    }
  }
}
export const GEO_SHAPES = /** @type {Record<string, GeoOutline>} */ ({
    geoDiamond: [
      [0, -1.2],
      [0.83, 0],
      [0, 1.2],
      [-0.83, 0],
    ],
    geoWeaver: [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    geoSpinner: [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    geoShard: [
      [0, -1.15],
      [0.95, 0.75],
      [-0.95, 0.75],
    ],
    geoSnake: [
      [1.1, 0],
      [-0.8, -0.7],
      [-0.35, 0],
      [-0.8, 0.7],
    ],
    geoRepulsor: [
      [1, 0],
      [-0.75, -0.95],
      [-0.2, 0],
      [-0.75, 0.95],
    ],
    geoWander: [
      [0, -1.2],
      [0.3, -0.3],
      [1.2, 0],
      [0.3, 0.3],
      [0, 1.2],
      [-0.3, 0.3],
      [-1.2, 0],
      [-0.3, -0.3],
    ],
  }),
  GEO_OCTAGON = Array.from({ length: 8 }, (_, i) => [Math.cos((i * TAU) / 8), Math.sin((i * TAU) / 8)]),
  GEO_SHIP_BODY = [
    [13, 0],
    [9, -5],
    [3, -8],
    [-3, -8],
    [-9, -5],
    [-12, 0],
    [-9, 5],
    [-3, 8],
    [3, 8],
    [9, 5],
  ];
export const PICKUP_WEAPON_LABELS = /** @type {Record<string, string>} */ ({
    blaster: 'BLASTER',
    spread: 'SPREAD',
    rapid: 'RAPID',
    rocket: 'ROCKET',
    laser: 'LASER',
    minigun: 'MINIGUN',
    flame: 'FLAME',
  }),
  PICKUP_ITEM_LABELS = /** @type {Record<string, string>} */ ({ nuke: 'WIPE', shield: 'SHIELD', heart: 'LIFE' });
/**
 * @param {string} type
 * @returns {GeoOutline}
 */
export function geoShape(type) {
  return GEO_SHAPES[type] || GEO_OCTAGON;
}
/**
 * @param {Enemy} e
 * @returns {number}
 */
export function geoAngle(e) {
  return e.type === 'geoSnake' || e.type === 'geoRepulsor'
    ? e.heading
    : e.type === 'geoDiamond'
      ? Math.sin(geo.time * 1.8 + e.seed) * 0.12
      : (e.geoAge || 0) * (e.type === 'geoWander' ? 1.8 : e.type === 'geoWeaver' ? 0.8 : 2.4) + e.seed;
}
/** @param {Thing} b */
export function geoTailBlocks(b) {
  if (!isGeoRoom() || b.type === 'rocket') return false;
  for (const e of world.enemies) {
    if (e.dead || e.type !== 'geoSnake' || e.spawn > 0 || !e.geoTail) continue;
    // The first links overlap the head. Leave a clear head hit box.
    for (let i = 3; i < e.geoTail.length; i++) {
      const q = e.geoTail[i];
      if (Math.hypot(b.x - q[0], b.y - q[1]) < b.r + 4) {
        for (let k = 0; k < 3; k++) geoParticle(b.x, b.y, rnd(-70, 70), rnd(-70, 70), '#ffcf4a', 0.18, 1);
        b.dead = true;
        return true;
      }
    }
  }
  return false;
}
/**
 * @param {CanvasRenderingContext2D} g
 * @param {string} color
 */
export function geoStroke(g, color, width = 1.6, core = true) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
  if (core) {
    g.strokeStyle = '#f0ffff';
    g.lineWidth = 0.48;
    g.globalAlpha *= 0.62;
    g.stroke();
    g.globalAlpha /= 0.62;
  }
}
export const geoLight = /** @type {CanvasRenderingContext2D} */ (geo.light.getContext('2d')),
  geoBloom = /** @type {CanvasRenderingContext2D} */ (geo.bloom.getContext('2d'));
