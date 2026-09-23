import { $ } from '../core/dom.js';
import { settings } from '../core/storage.js';
import { activeRoom } from '../rooms/registry.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { flight, flightRecordInput, flightReplayInput } from '../dev/flight-recorder.js';
import { pointerPoint, selectTouchTarget } from './pointer.js';
import { coop } from '../net/state.js';
import { view, worldVector } from '../render/camera.js';
import { usePerkAction } from '../sim/perks.js';
import { world } from '../sim/state.js';
import { coopInputFor } from '../sim/team.js';
import { aimFromPlayer } from '../sim/weapons.js';
import { pres } from '../ui/state.js';
/** @typedef {import('./pointer.js').ClientPoint} ClientPoint */
/** @typedef {import('../dev/flight-recorder.js').InputVector} InputVector */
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
  // WHY: phones have no F10 key, so the pause menu offers the replay save instead.
  $('pauseSaveReplay').hidden = !isTouch;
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
// KEYBOARD ROUTING. One capture listener runs every key handler in the order it was added with keyRoute():
// dialogs and menus first, then the room briefing, dev tools, each room's action keys, the camera key, the
// Gauntlet class picker and the records screen. A handler that calls e.stopImmediatePropagation() ends the key
// there, so later handlers and the play controls (the bubble listener in menuButtonsSetup) never see it.
/** @typedef {(e: KeyboardEvent) => void} KeyHandler */
/** @type {KeyHandler[]} */
export const KEY_ROUTE = [];
/** @param {KeyHandler} handler */
export function keyRoute(handler) {
  KEY_ROUTE.push(handler);
}
export function keyRouterSetup() {
  window.addEventListener(
    'keydown',
    (e) => {
      for (const handler of KEY_ROUTE) {
        handler(e);
        if (e.cancelBubble) return;
      }
    },
    true,
  );
}
// Movement, aim and fire for this step. The flight recorder keeps every result (and replays them in order).
/** @returns {InputVector} */
export function inputVector(allowPerk = true, pl = world.p) {
  if (coop.running && coop.role === 'host' && pl.pid !== 0) return coopInputFor(pl);
  if (flight.replaying) return flightReplayInput(allowPerk, pl);
  const perkBefore = pres.padPrevious.wipe;
  const v = inputVectorLive(allowPerk, pl);
  flightRecordInput(v, allowPerk && pres.padPrevious.wipe && !perkBefore);
  return v;
}
/**
 * @param {boolean} allowPerk
 * @returns {InputVector}
 */
export function inputVectorLive(allowPerk, pl = world.p) {
  if (mouse.active && Number.isFinite(mouse.sx) && Number.isFinite(mouse.sy)) {
    // WHY: the cast states what Number.isFinite just checked (it is not a type guard).
    const pos = pointerPoint(/** @type {ClientPoint} */ ({ clientX: mouse.sx, clientY: mouse.sy }));
    mouse.x = pos.x;
    mouse.y = pos.y;
  }
  let mx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
    my = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
  let ax = (keys.has('ArrowRight') || keys.has('KeyL') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyJ') ? 1 : 0),
    ay = (keys.has('ArrowDown') || keys.has('KeyK') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyI') ? 1 : 0);
  let firing = !!(ax || ay),
    angle = firing ? Math.atan2(ay, ax) - view.rotation : pl.aim;
  if (touch.move) {
    mx = touch.move.dx;
    my = touch.move.dy;
  }
  if (touch.aim) {
    touch.aim.screenAngle ??= touch.aim.angle + view.rotation;
    angle = touch.aim.screenAngle - view.rotation;
    touch.aim.angle = angle;
    firing = true;
    if (settings.touchAuto) {
      const target = selectTouchTarget(angle, pl);
      if (target) {
        const wanted = aimFromPlayer(target.x, target.y, pl);
        const gun = pl.vehicle ? VEHICLE_STATS[pl.vehicle.type].gun : pl.weapon;
        angle += Math.atan2(Math.sin(wanted - angle), Math.cos(wanted - angle)) * (gun === 'minigun' ? 1 : 0.65);
      }
    }
  } else if (settings.touchAuto && touch.move) {
    const target = selectTouchTarget(undefined, pl);
    if (target) {
      angle = aimFromPlayer(target.x, target.y, pl);
      firing = true;
    }
  }
  if (mouse.active && !firing) {
    angle = aimFromPlayer(mouse.x, mouse.y, pl);
    firing = mouse.down;
  }
  /** @type {(Gamepad | null)[]} */
  let pads = [];
  try {
    pads = navigator.getGamepads ? navigator.getGamepads() : [];
  } catch {}
  for (const pad of pads) {
    if (!pad || !pad.connected) continue;
    const lx = pad.axes[0] || 0,
      ly = pad.axes[1] || 0,
      rx = pad.axes[2] || 0,
      ry = pad.axes[3] || 0;
    if (Math.hypot(lx, ly) > 0.2) {
      mx = lx;
      my = ly;
    }
    if (Math.hypot(rx, ry) > 0.26) {
      angle = Math.atan2(ry, rx) - view.rotation;
      firing = true;
    } else if (pad.buttons[7]?.pressed && !firing) firing = true;
    const wipe =
      (activeRoom()?.padShouldersBusy ? false : pad.buttons[4]?.pressed || pad.buttons[5]?.pressed) ||
      pad.buttons[6]?.pressed;
    if (allowPerk && wipe && !pres.padPrevious.wipe) usePerkAction(pl);
    pres.padPrevious.wipe = !!wipe;
    break;
  }
  const length = Math.hypot(mx, my);
  if (length > 1) {
    mx /= length;
    my /= length;
  }
  const movement = worldVector(mx, my);
  return { mx: movement.x, my: movement.y, angle, firing };
}
