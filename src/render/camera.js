import { ARENA_FRAME, ARENA_H, ARENA_W } from '../core/constants.js';
import { ctx } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { STORAGE } from '../core/storage.js';
import { coopRenderPosition } from '../net/motion.js';
import { coop } from '../net/state.js';
import { world } from '../sim/state.js';
import { coopLocal } from '../sim/team.js';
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
// LOCAL VIEW / LINEAR ROUTE. Camera settings never enter a network packet.
/** @typedef {'portrait' | 'landscape'} CameraAxis */
/** @typedef {'all' | 'near'} CameraMode all: the whole room fits the screen; near: the camera follows the player. */
/** @typedef {{ rotation: number, scale: number, cameraX: number, cameraY: number }} CameraPose */
/** @typedef {CameraPose & { focus: Point, aw: number, ah: number, left: number, top: number }} CameraTarget */
/** @type {Record<CameraAxis, CameraMode | null>} The player's saved choice per screen orientation (null: the default). */
export const cameraChoices = { portrait: null, landscape: null };
export function cameraLoadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE.camera) || 'null');
    for (const axis of /** @type {CameraAxis[]} */ (['portrait', 'landscape']))
      if (['all', 'near'].includes(saved?.[axis])) cameraChoices[axis] = saved[axis];
  } catch {}
}
/** @returns {CameraAxis} */
export function cameraAxis() {
  return view.h > view.w ? 'portrait' : 'landscape';
}
/** @returns {CameraMode} */
export function cameraMode() {
  const axis = cameraAxis();
  return cameraChoices[axis] || (axis === 'portrait' ? 'near' : 'all');
}
/**
 * @typedef {object} CameraMotion The camera's turn between view modes (cameraLayout).
 * @property {string | null} key Axis and mode the camera is heading for ('portrait:near'); null before the first frame.
 * @property {boolean} ready
 * @property {CameraPose | null} from The pose the turn started from; set with key on the first frame.
 * @property {number} start
 * @property {number} duration
 */
/** @type {CameraMotion} */
export const cameraMotion = { key: null, ready: false, from: null, start: 0, duration: 1000 };
export const cameraReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
/** @param {Point} q */
export function cameraDepth(q) {
  return q.x * Math.sin(view.rotation) + q.y * Math.cos(view.rotation);
}
/** @returns {CameraTarget} */
export function cameraTarget() {
  const all = cameraMode() === 'all',
    safe = all ? { l: 0, r: 0, t: 0, b: 0 } : view.safe;
  const aw = Math.max(1, view.w - safe.l - safe.r),
    ah = Math.max(1, view.h - safe.t - safe.b);
  const turn = all && cameraAxis() === 'portrait',
    rotation = turn ? Math.PI / 2 : 0,
    fit = Math.min(aw / ARENA_W, ah / ARENA_H);
  const scale = all
    ? Math.min(aw / (turn ? ARENA_FRAME.h : ARENA_FRAME.w), ah / (turn ? ARENA_FRAME.w : ARENA_FRAME.h))
    : Math.max(aw / ARENA_W, ah / ARENA_H, fit * 1.65);
  const hx = aw / scale / 2,
    hy = ah / scale / 2,
    local = coop.running ? coopLocal() : world.p;
  const focus =
    local && ['play', 'pause', 'map', 'dev', 'devStep', 'netwait', 'help', 'classChoice'].includes(world.state?.mode)
      ? coopRenderPosition(local)
      : { x: ARENA_W / 2, y: ARENA_H / 2 };
  return {
    rotation,
    scale,
    cameraX: all || hx >= ARENA_W / 2 ? ARENA_W / 2 : clamp(focus.x, hx, ARENA_W - hx),
    cameraY: all || hy >= ARENA_H / 2 ? ARENA_H / 2 : clamp(focus.y, hy, ARENA_H - hy),
    focus,
    aw,
    ah,
    left: safe.l,
    top: safe.t,
  };
}
export function cameraLayout(now = performance.now()) {
  const to = cameraTarget(),
    key = cameraAxis() + ':' + cameraMode();
  if (key !== cameraMotion.key) {
    const ready = cameraMotion.ready;
    cameraMotion.from = ready
      ? {
          rotation: view.rotation,
          scale: view.scale,
          cameraX: view.cameraX ?? ARENA_W / 2,
          cameraY: view.cameraY ?? ARENA_H / 2,
        }
      : to;
    cameraMotion.start = now;
    cameraMotion.duration = ready && world.state?.mode !== 'title' && !cameraReducedMotion.matches ? 1000 : 0;
    cameraMotion.key = key;
    cameraMotion.ready = true;
  }
  const duration = cameraReducedMotion.matches ? 0 : cameraMotion.duration;
  const t = duration ? clamp((now - cameraMotion.start) / duration, 0, 1) : 1;
  // Smooth start and stop. Repeated taps reverse from the current displayed pose.
  const blend = t * t * t * (t * (t * 6 - 15) + 10),
    from = /** @type {CameraPose} */ (cameraMotion.from);
  view.rotation = from.rotation + (to.rotation - from.rotation) * blend;
  view.scale = Math.exp(Math.log(from.scale) + (Math.log(to.scale) - Math.log(from.scale)) * blend);
  view.cameraX = from.cameraX + (to.cameraX - from.cameraX) * blend;
  view.cameraY = from.cameraY + (to.cameraY - from.cameraY) * blend;
  view.turnProgress = t;
  const delta = screenVector(ARENA_W / 2 - view.cameraX, ARENA_H / 2 - view.cameraY);
  view.cx = to.left + to.aw / 2 + delta.x * view.scale;
  view.cy = to.top + to.ah / 2 + delta.y * view.scale;
  // Keep the local player visible while the camera turns and recenters.
  if (t > 0 && t < 1) {
    const at = worldToScreen(to.focus.x, to.focus.y),
      margin = Math.min(24, to.aw * 0.06, to.ah * 0.06);
    const dx = clamp(at.x, view.safe.l + margin, view.w - view.safe.r - margin) - at.x;
    const dy = clamp(at.y, view.safe.t + margin, view.h - view.safe.b - margin) - at.y;
    view.cx += dx;
    view.cy += dy;
    const shift = worldVector(dx / view.scale, dy / view.scale);
    view.cameraX -= shift.x;
    view.cameraY -= shift.y;
  }
}
