import { xPollPad } from '../rooms/experiment/input.js';
import { xLocal } from '../rooms/experiment/render.js';
import { gChoicePad } from '../rooms/gauntlet/input.js';
import { gRuntime } from '../rooms/gauntlet/room.js';
import { hPollPad } from '../rooms/halo/input.js';
import { activeRoom, roomPlugins } from '../rooms/registry.js';
import { rLocal } from '../rooms/robotron/render.js';
import { tLocal } from '../rooms/tilt/render.js';
import { devClose, devOpen } from '../dev/tools.js';
import { closeMap, leaveVehicle, openMap, pauseGame } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { world } from '../sim/state.js';
import { coopClaimLife } from '../sim/team.js';
import { menuActiveOverlay, menuBack, menuDefaultAction, menuFocusStep } from '../ui/menu-nav.js';
import { menuUI } from '../ui/menu.js';
import { togglePause } from '../ui/pause.js';
import { arcadeDismissRules } from '../ui/rules-card.js';
import { pres } from '../ui/state.js';
// Navigate menus with the D-pad or left stick. The original combat controls are unchanged.
export function pollPadMenu() {
  const overlay = menuActiveOverlay();
  /** @type {Gamepad | null | undefined} */
  let pad;
  try {
    pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
  } catch {}
  const pressed = (/** @type {number} */ i) => !!pad?.buttons?.[i]?.pressed;
  if (world.state.mode === 'play' && world.state.roomBriefing) {
    if (pressed(9) && !menuUI.pad.start) pauseGame();
    else if ((pressed(0) && !menuUI.pad.confirm) || (pressed(3) && !pres.padPrevious.roomAction)) arcadeDismissRules();
    xLocal.pad = pressed(3);
    rLocal.pad = tLocal.pad = gRuntime.potionPad = pressed(3);
    pres.padPrevious.roomAction = pressed(3);
    pres.padPrevious.wipe = pressed(6);
    pres.padPrevious.confirm = pressed(0);
    pres.padPrevious.start = pressed(9);
    menuUI.pad = { direction: null, confirm: pressed(0), back: pressed(1), start: pressed(9) };
    return;
  }
  if (!overlay || ['dev', 'devStep', 'classChoice'].includes(world.state.mode)) {
    pollPadGameplay();
    // Keep held-button state across play/menu transitions. One Start press must
    // pause once, not resume again on the next animation frame.
    menuUI.pad = { direction: null, confirm: pressed(0), back: pressed(1), start: pressed(9) };
    return;
  }
  if (!pad) return;
  const now = performance.now(),
    axes = pad.axes || [];
  const direction =
    pressed(12) || axes[1] < -0.6
      ? 'up'
      : pressed(13) || axes[1] > 0.6
        ? 'down'
        : pressed(14) || axes[0] < -0.6
          ? 'left'
          : pressed(15) || axes[0] > 0.6
            ? 'right'
            : null;
  if (direction && (menuUI.pad.direction !== direction || now - menuUI.padAt > 210)) {
    menuFocusStep(direction);
    menuUI.padAt = now;
  }
  if (pressed(0) && !menuUI.pad.confirm) {
    // WHY: activeElement is null only when nothing is focused, and overlay.contains(null) is false.
    const focus = /** @type {HTMLElement & { disabled?: boolean }} */ (document.activeElement);
    if (overlay.contains(focus)) {
      if (focus.matches('button,summary,a,input[type=checkbox],input[type=radio]') && !focus.disabled) focus.click();
    } else menuDefaultAction();
  }
  if (pressed(1) && !menuUI.pad.back) menuBack();
  if (pressed(9) && !menuUI.pad.start) menuDefaultAction();
  if (pressed(8) && !pres.padPrevious.map && world.state.mode === 'map') closeMap();
  menuUI.pad = { direction, confirm: pressed(0), back: pressed(1), start: pressed(9), map: pressed(8) };
  pres.padPrevious.confirm = pressed(0);
  pres.padPrevious.back = pressed(1);
  pres.padPrevious.start = pressed(9);
  pres.padPrevious.map = pressed(8);
}
export function pollPadGameplay() {
  if (gChoicePad()) return;
  hPollPad();
  xPollPad();
  let gp;
  try {
    gp = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected);
  } catch {}
  // The controller's Y button is the room action; each room keeps its own "held last frame" flag.
  const padRoom = world.state.mode === 'play' ? activeRoom() : null,
    yPressed = !!gp?.buttons[3]?.pressed;
  for (const room of roomPlugins()) room.padAction?.(room === padRoom && yPressed);
  // WHY: a rules card is dismissed by a fresh Y press, whichever room the player walked in from.
  pres.padPrevious.roomAction = yPressed;

  /** @type {(Gamepad | null)[]} */
  let pads = [];
  try {
    pads = navigator.getGamepads ? navigator.getGamepads() : [];
  } catch {}
  for (const pad of pads) {
    if (!pad) continue;
    const map = !!pad.buttons[8]?.pressed,
      start = !!pad.buttons[9]?.pressed,
      confirm = !!pad.buttons[0]?.pressed,
      back = !!pad.buttons[1]?.pressed;
    // Out players skip movement updates; still poll their perk trigger to revive.
    if (coop.running && world.state.mode === 'play' && world.p.lives <= 0) {
      const pressed = !!(
        pad.buttons[6]?.pressed ||
        (!activeRoom()?.padShouldersBusy && (pad.buttons[4]?.pressed || pad.buttons[5]?.pressed))
      );
      if (pressed && !pres.padPrevious.wipe) coopClaimLife();
      pres.padPrevious.wipe = pressed;
    }
    if (world.state.mode === 'dev' || world.state.mode === 'devStep') {
      if (back && !pres.padPrevious.back) {
        if (world.state.mode === 'dev') devClose();
        else devOpen();
      }
      pres.padPrevious = { map, start, confirm, back };
      break;
    }
    if (map && !pres.padPrevious.map) openMap();
    pres.padPrevious.map = map;
    if (start && !pres.padPrevious.start) togglePause();
    if (back && !pres.padPrevious.back && world.state.mode === 'play' && world.p.vehicle) leaveVehicle(false);
    pres.padPrevious.start = start;
    pres.padPrevious.confirm = confirm;
    pres.padPrevious.back = back;
    break;
  }
}
