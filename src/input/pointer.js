import { updateHUD } from '../render/hud.js';
import { world } from '../sim/state.js';
// Short room starts use the existing banner and never open a modal.

/** @typedef {{ id: number; held: boolean; x: number; y: number; room: string; timer?: ReturnType<typeof setTimeout> }} GesturePress */
/**
 * @param {HTMLElement & { disabled?: boolean }} el A button, or the weapon label (a span, never disabled).
 * @param {() => void} tap
 * @param {() => void} [hold]
 */
export function arcadeBindGesture(el, tap, hold) {
  /** @type {GesturePress | null} */
  let press = null;
  const stop = () => {
    if (press) {
      clearTimeout(press.timer);
      press = null;
    }
  };
  el.addEventListener('pointerdown', (e) => {
    if (el.disabled || world.state.mode !== 'play' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    e.stopPropagation();
    stop();
    /** @type {GesturePress} */
    const current = { id: e.pointerId, held: false, x: e.clientX, y: e.clientY, room: world.circuit.current };
    press = current;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    if (hold)
      current.timer = setTimeout(() => {
        if (press === current && world.state.mode === 'play' && world.circuit.current === current.room) {
          current.held = true;
          hold();
          updateHUD(true);
        }
      }, 450);
  });
  el.addEventListener('pointermove', (e) => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 22) stop();
  });
  el.addEventListener('pointerup', (e) => {
    if (!press || press.id !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const current = press;
    stop();
    if (!current.held && world.state.mode === 'play' && world.circuit.current === current.room) tap();
    updateHUD(true);
  });
  el.addEventListener('pointercancel', stop);
  el.addEventListener('lostpointercapture', stop);
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  el.addEventListener('click', (e) => {
    if (e.detail === 0 && world.state.mode === 'play' && !el.disabled) {
      e.preventDefault();
      tap();
    }
  });
}
