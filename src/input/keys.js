import { $ } from '../core/dom.js';
import { settings } from '../core/storage.js';
/**
 * @typedef {{ id: number, x: number, y: number, px: number, py: number, dx: number, dy: number, screenAngle: number, angle: number }} TouchStick
 *   A virtual stick held by one finger (pointerdown in 550-menu-input.js).
 */
/** @typedef {{ x: number, y: number, down: boolean, active: boolean, sx?: number, sy?: number }} Mouse sx, sy: last client position */
/** @typedef {{ move: TouchStick | null, aim: TouchStick | null, used: boolean }} TouchSticks */
export const keys = /** @type {Set<string>} */ (new Set()),
  mouse = /** @type {Mouse} */ ({ x: 660, y: 280, down: false, active: false }),
  touch = /** @type {TouchSticks} */ ({ move: null, aim: null, used: false });
/** @param {boolean} isTouch */
export function setInputMode(isTouch) {
  touch.used = isTouch;
  document.body.classList.toggle('touch-mode', isTouch);
  $('touchHint').textContent = settings.touchAuto
    ? 'LEFT: MOVE + AUTO-FIRE   ·   RIGHT: MANUAL AIM'
    : 'LEFT: MOVE   ·   RIGHT: AIM + FIRE';
}
export function clearInputs() {
  keys.clear();
  mouse.down = false;
  touch.move = null;
  touch.aim = null;
}
