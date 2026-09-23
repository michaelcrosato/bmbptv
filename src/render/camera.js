import { ARENA_H, ARENA_W } from '../core/constants.js';
import { ctx } from '../core/dom.js';
// The room uses the long axis of the screen. Actors and controls stay upright.
// This keeps all four doors visible in portrait, without shrinking or cropping combat.
/**
 * @typedef {object} View The screen and camera.
 * @property {number} w
 * @property {number} h
 * @property {number} dpr
 * @property {number} scale
 * @property {number} rotation
 * @property {boolean} portrait
 * @property {number} cx
 * @property {number} cy
 * @property {{ t: number, r: number, b: number, l: number }} safe
 * @property {number} cameraX Set by cameraLayout (480-view-route.js) on every frame from the first, before anything reads it.
 * @property {number} cameraY Set with cameraX.
 * @property {number} turnProgress Set with cameraX.
 */
/** @typedef {Document & { webkitFullscreenElement?: Element | null, webkitExitFullscreen?: () => Promise<void> }} WebkitDocument */
/** @typedef {HTMLElement & { webkitRequestFullscreen?: (options?: FullscreenOptions) => Promise<void> }} WebkitElement */
export const view = /** @type {View} */ ({
  w: 960,
  h: 560,
  dpr: 1,
  scale: 1,
  rotation: 0,
  portrait: false,
  cx: 480,
  cy: 280,
  safe: { t: 0, r: 0, b: 0, l: 0 },
});
export const coarseQuery = matchMedia('(pointer: coarse)');
// Inverse camera rotation. All input uses this transform, including mid-turn input.
/**
 * @param {number} x
 * @param {number} y
 */
export function worldVector(x, y) {
  const c = Math.cos(view.rotation),
    s = Math.sin(view.rotation);
  return { x: c * x + s * y, y: -s * x + c * y };
}
/**
 * @param {number} x
 * @param {number} y
 */
export function screenVector(x, y) {
  const c = Math.cos(view.rotation),
    s = Math.sin(view.rotation);
  return { x: c * x - s * y, y: s * x + c * y };
}
/**
 * @param {number} x
 * @param {number} y
 */
export function worldToScreen(x, y) {
  const v = screenVector(x - ARENA_W / 2, y - ARENA_H / 2);
  return { x: view.cx + v.x * view.scale, y: view.cy + v.y * view.scale };
}
/**
 * @param {number} x
 * @param {number} y
 */
export function screenToWorld(x, y) {
  const v = worldVector((x - view.cx) / view.scale, (y - view.cy) / view.scale);
  return { x: ARENA_W / 2 + v.x, y: ARENA_H / 2 + v.y };
}
/**
 * @param {number} x
 * @param {number} y
 * @param {() => void} paint
 */
export function upright(x, y, paint) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-view.rotation);
  ctx.translate(-x, -y);
  paint();
  ctx.restore();
}
/**
 * @param {Point} unit
 * @param {number} x
 * @param {number} y
 */
export function bodyPoint(unit, x, y) {
  return { x: unit.x + x, y: unit.y + y };
}
