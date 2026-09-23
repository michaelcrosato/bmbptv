import { xLocal } from './render.js';
import { isX, xAction } from './room.js';
import { world } from '../../game/018-state.js';
import { keyRoute } from '../../game/550-menu-input.js';
export function xPollPad() {
  if (!isX() || world.state.mode !== 'play') {
    xLocal.pad = false;
    return;
  }
  let pad;
  try {
    pad = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected);
  } catch {}
  const down = !!pad?.buttons[3]?.pressed;
  if (down && !xLocal.pad) xAction();
  xLocal.pad = down;
}
export function xSetup() {
  keyRoute((/** @type {KeyboardEvent} */ e) => {
    if (
      isX() &&
      world.state.mode === 'play' &&
      e.code === 'KeyT' &&
      !e.repeat &&
      !(/** @type {Element} */ (e.target).closest?.('input,select,textarea'))
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      xAction();
    }
  });
}
