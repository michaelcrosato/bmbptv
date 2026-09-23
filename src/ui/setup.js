import { $, canvas } from '../core/dom.js';
import { activeRoom } from '../rooms/registry.js';
import { arcadeBindGesture } from '../input/pointer.js';
import { arcadeAction } from '../render/room-hud.js';
import { usePerkAction } from '../sim/perks.js';
import { world } from '../sim/state.js';
import { coopClaimLife } from '../sim/team.js';
import { enterImmersive } from './viewport.js';
export function arcadeSetup() {
  document.body.classList.add('arcade-ui');
  // Native fullscreen needs a local gesture. Keep the viewport layout if unsupported.
  $('coopReady').addEventListener('click', () => enterImmersive());
  canvas.addEventListener(
    'pointerdown',
    () => {
      if (world.state.mode === 'play') enterImmersive();
    },
    { passive: true },
  );
  $('touchPulse').style.removeProperty('display');
  $('coopClaimLife').addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => e.stopPropagation());
  $('coopClaimLife').addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.code === 'Enter' || e.code === 'Space') e.stopPropagation();
  });
  $('coopClaimLife').addEventListener('click', () => {
    if (coopClaimLife()) canvas.focus({ preventScroll: true });
  });
  $('perkA').querySelector('span').textContent = 'Store one screen wipe. Use your perk to clear threats.';
  $('perkB').querySelector('span').textContent = 'Carry two special guns. Use your perk to throw and swap.';
  $('perkC').querySelector('span').textContent = 'Use your perk to pull nearby items. Recharges in 10 seconds.';
  // Test shortcuts enter at once. Detailed tuning stays in Dev Mode.
  arcadeBindGesture(
    $('exitVehicle'),
    () => arcadeAction(false),
    () => arcadeAction(!!activeRoom()?.holdAction),
  );
  arcadeBindGesture(
    $('compactWeapon'),
    () => activeRoom()?.weaponTap?.(),
    () => activeRoom()?.weaponHold?.(),
  );
  $('compactWeapon').addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    const room = activeRoom();
    if (room?.weaponTap && world.state.mode === 'play' && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) room.weaponTap();
    }
  });
  $('touchPulse').addEventListener('click', (/** @type {MouseEvent} */ e) => {
    if (e.detail === 0 && world.state.mode === 'play' && !$('touchPulse').disabled) {
      e.preventDefault();
      usePerkAction();
    }
  });
}
