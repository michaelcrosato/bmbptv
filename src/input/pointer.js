import { C } from '../core/constants.js';
import { canvas, ctx } from '../core/dom.js';
import { clamp, dist } from '../core/math.js';
import { activeRoom } from '../rooms/registry.js';
import { clearInputs, mouse, setInputMode, touch } from './keys.js';
import { pauseGame } from '../net/dispatch.js';
import { screenToWorld, view } from '../render/camera.js';
import { ring } from '../render/font.js';
import { updateHUD } from '../render/hud.js';
import { world } from '../sim/state.js';
import { aimFromPlayer } from '../sim/weapons.js';
import { pres } from '../ui/state.js';
/** @typedef {import('./keys.js').TouchStick} TouchStick */
// Short room starts use the existing banner and never open a modal.

/** @typedef {{ id: number; held: boolean; x: number; y: number; room: string; timer?: ReturnType<typeof setTimeout> }} GesturePress */
/** @typedef {{ clientX: number, clientY: number }} ClientPoint A pointer event, or any page position in client pixels. */
/** @typedef {'move' | 'aim'} StickSide */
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
/** @param {ClientPoint} e */
export function pointerPoint(e) {
  const r = canvas.getBoundingClientRect();
  return screenToWorld(e.clientX - r.left, e.clientY - r.top);
}
/**
 * @param {ClientPoint} e
 * @returns {Point}
 */
export function touchPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
export function stickRadius() {
  return clamp(Math.min(view.w, view.h) * 0.13, 38, 56);
}
/**
 * @param {TouchStick} t
 * @param {ClientPoint} e
 */
export function updateStick(t, e) {
  const pt = touchPoint(e),
    radius = stickRadius();
  let dx = pt.x - t.x,
    dy = pt.y - t.y,
    len = Math.hypot(dx, dy);
  // The base follows long drags. Reverse direction without crossing a large dead zone.
  if (len > radius) {
    t.x += (dx / len) * (len - radius);
    t.y += (dy / len) * (len - radius);
    dx = pt.x - t.x;
    dy = pt.y - t.y;
    len = radius;
  }
  t.px = pt.x;
  t.py = pt.y;
  const strength = clamp((len - 4) / (radius * 0.7 - 4), 0, 1);
  t.dx = len ? (dx / len) * strength : 0;
  t.dy = len ? (dy / len) * strength : 0;
  if (strength > 0.02) {
    t.screenAngle = Math.atan2(t.dy, t.dx);
    t.angle = t.screenAngle - view.rotation;
  }
}
export function canvasPointerListenersSetup() {
  canvas.addEventListener('contextmenu', (/** @type {MouseEvent} */ e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
    if (world.state.mode !== 'play') return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      setInputMode(true);
      mouse.active = false;
      const pt = touchPoint(e),
        which = pt.x < view.w / 2 ? 'move' : 'aim';
      if (!touch[which])
        touch[which] = {
          id: e.pointerId,
          x: pt.x,
          y: pt.y,
          px: pt.x,
          py: pt.y,
          dx: 0,
          dy: 0,
          screenAngle: world.p.aim + view.rotation,
          angle: world.p.aim,
        };
      pres.touchHintUntil = Math.min(pres.touchHintUntil, pres.clock + 1.4);
    } else if (e.button === 0) {
      setInputMode(false);
      const pt = pointerPoint(e);
      mouse.x = pt.x;
      mouse.y = pt.y;
      mouse.sx = e.clientX;
      mouse.sy = e.clientY;
      mouse.active = true;
      mouse.down = true;
    }
  });
  canvas.addEventListener('pointermove', (/** @type {PointerEvent} */ e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      for (const which of /** @type {StickSide[]} */ (['move', 'aim']))
        if (touch[which]?.id === e.pointerId) updateStick(touch[which], e);
    } else {
      const pt = pointerPoint(e);
      mouse.x = pt.x;
      mouse.y = pt.y;
      mouse.sx = e.clientX;
      mouse.sy = e.clientY;
      if (world.state.mode === 'play' && !touch.move && !touch.aim) {
        mouse.active = true;
      }
    }
  });
}
/** @param {PointerEvent} e */
export function pointerUp(e) {
  for (const which of /** @type {StickSide[]} */ (['move', 'aim']))
    if (touch[which]?.id === e.pointerId) touch[which] = null;
  if (e.pointerType === 'mouse') mouse.down = false;
}
export function pointerReleaseListenersSetup() {
  window.addEventListener('pointerup', pointerUp);
  window.addEventListener('pointercancel', pointerUp);
  canvas.addEventListener('lostpointercapture', pointerUp);
  // A focus change is not a hidden page. Rotation can cause a focus change.
  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearInputs();
      if (world.state?.mode === 'play') pauseGame();
    }
  });
}
/**
 * The nearest live target, or (with an aim angle) the nearest one close to that line.
 * @param {number | null} [angle]
 * @returns {Enemy | Boss | null}
 */
export function selectTouchTarget(angle = null, pl = world.p) {
  let chosen = null,
    best = Infinity;
  for (const target of world.boss && !world.boss.dead ? [...world.enemies, world.boss] : world.enemies) {
    if (target.dead || target.claimable || target.spawn > 0.34 || activeRoom()?.skipTarget?.(target, pl)) continue;
    const d = dist(pl, target);
    if (d > 760) continue;
    const a = aimFromPlayer(target.x, target.y, pl),
      diff = angle === null ? 0 : Math.atan2(Math.sin(a - angle), Math.cos(a - angle));
    if (angle !== null && Math.abs(diff) > 0.23) continue;
    const score = d + (angle === null ? 0 : Math.abs(diff) * 800);
    if (score < best) {
      best = score;
      chosen = target;
    }
  }
  return chosen;
}
export function drawTouch() {
  if (!touch.used || world.state.mode !== 'play') return;
  for (const which of /** @type {StickSide[]} */ (['move', 'aim'])) {
    const t = touch[which];
    if (!t) continue;
    const radius = stickRadius();
    ctx.globalAlpha = 0.34;
    ring(t.x, t.y, radius, '#b6d9d2', 1.5);
    ctx.globalAlpha = 0.62;
    ring(t.x + t.dx * radius * 0.6, t.y + t.dy * radius * 0.6, 13, which === 'move' ? C.cyan : C.gold, 2);
    ctx.globalAlpha = 1;
  }
}
