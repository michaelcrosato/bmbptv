import { $, canvas } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { save, settings } from '../core/storage.js';
import { xSetup } from '../rooms/experiment/input.js';
import { gClassOverlaySetup, gSetup } from '../rooms/gauntlet/input.js';
import { leaveGeometryPractice } from '../rooms/geometry/dev.js';
import { hSetup } from '../rooms/halo/input.js';
import { activeRoom } from '../rooms/registry.js';
import { rSetup } from '../rooms/robotron/input.js';
import { tSetup } from '../rooms/tilt/input.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { audio } from '../audio/audio.js';
import { devSetup } from '../dev/setup.js';
import { keyRoute, keyRouterSetup, keys } from '../input/keys.js';
import { arcadeBindGesture } from '../input/pointer.js';
import { closeHow, continueGame, leaveVehicle, openHow, openMap, resumeGame, startGame } from '../net/dispatch.js';
import { arcadeAction } from '../render/room-hud.js';
import { arcadeSetupPresentation } from '../render/stage.js';
import { showPaper } from '../render/title-art.js';
import { startRoute } from '../sim/circuit.js';
import { usePerkAction } from '../sim/perks.js';
import { world } from '../sim/state.js';
import { coopClaimLife } from '../sim/team.js';
import { menuActiveOverlay, menuKeydown } from './menu-nav.js';
import {
  menuBuildHelp,
  menuBuildOtherScreens,
  menuBuildPause,
  menuBuildSettings,
  menuBuildThemes,
  menuBuildTitle,
} from './menu-screens.js';
import { menuTemplate, menuUI } from './menu.js';
import { setOverlay } from './overlays.js';
import { togglePause } from './pause.js';
import { finishPerkSelection } from './perk-choice.js';
import { syncSettings, toggleSound } from './settings.js';
import { cameraButtonSync, enterImmersive, fullscreen, toggleArenaView } from './viewport.js';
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
export function routeLobbySync() {
  const note = $('coopRouteNote');
  if (note)
    note.textContent = '9 normal levels, one route. Secret rooms open only when your team meets their requirements.';
}
export function viewRouteSetup() {
  const zoom = menuTemplate('arenaViewTemplate');
  zoom.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    toggleArenaView();
  });
  zoom.onclick = (/** @type {PointerEvent} */ e) => {
    if (e.detail === 0 && !e.pointerType) toggleArenaView();
  };
  zoom.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) toggleArenaView();
    }
  });
  $('screenWrap').append(zoom);
  cameraButtonSync();
  zoom.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => e.stopPropagation());
  keyRoute((e) => {
    if (
      e.code === 'KeyZ' &&
      !e.repeat &&
      world.state?.mode === 'play' &&
      !(e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable=true]'))
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      toggleArenaView();
    }
  });
  routeLobbySync();
}
export function menuCaptureListenersSetup() {
  keyRouterSetup();
  // First in the key route, so an open dialog owns every key.
  keyRoute(menuKeydown);
  // WebKit does not focus buttons on pointer clicks. Capture the launcher before
  // a dialog snapshots its return target, so Back restores keyboard navigation.
  window.addEventListener(
    'click',
    (e) => {
      const target =
        e.target instanceof Element
          ? /** @type {(HTMLElement & { disabled?: boolean }) | null} */ (e.target.closest('button,a[href],summary'))
          : null;
      if (target && !target.disabled && menuActiveOverlay()?.contains(target)) target.focus({ preventScroll: true });
    },
    true,
  );
}
export function menuSetup() {
  $('screenWrap').append(menuTemplate('bossHintTemplate'));
  // WHY: css/12-show.css reads the generated paper tile through this property (a url() cannot be built from var()).
  document.documentElement.style.setProperty('--show-paper-tile', `url("${showPaper()}")`);
  // WHY: no stylesheet reads menu-ui/host-show (or arcade-ui) any more; the classes stay because replay goldens hash
  // body.className.
  document.body.classList.add('menu-ui', 'host-show');
  menuBuildTitle();
  menuBuildThemes();
  menuBuildSettings();
  menuBuildHelp();
  menuBuildPause();
  menuBuildOtherScreens();

  // Navigate menus with the D-pad or left stick. The original combat controls are unchanged.

  menuUI.ready = true;
  setOverlay('titleOverlay');
  $('showEnter').focus({ preventScroll: true });
}
// Room/feature setup calls, then the menu and HUD button listeners.
export function menuButtonsSetup() {
  arcadeSetupPresentation();
  devSetup();
  gSetup();
  tSetup();
  rSetup();
  hSetup();
  xSetup();
  arcadeSetup();
  viewRouteSetup();
  gClassOverlaySetup();

  for (const id of Object.keys(STARTING_PERKS).map((code) => 'perk' + code))
    $(id).addEventListener('click', () => finishPerkSelection($(id).dataset.perk));
  $('startBtn').addEventListener('click', () => {
    menuUI.practice = null;
    startRoute();
  });
  $('resumeBtn').addEventListener('click', resumeGame);
  $('restartBtn').addEventListener('click', startGame);
  $('againBtn').addEventListener('click', startGame);
  $('continueBtn').addEventListener('click', continueGame);
  $('howBtn').addEventListener('click', openHow);
  $('pauseHowBtn').addEventListener('click', openHow);
  $('closeHowBtn').addEventListener('click', closeHow);
  $('howX').addEventListener('click', closeHow);
  $('pauseBtn').addEventListener('click', togglePause);
  $('touchPause').addEventListener('click', togglePause);
  $('soundBtn').addEventListener('click', toggleSound);
  $('crtBtn').addEventListener('click', () => {
    settings.crt = !settings.crt;
    syncSettings();
  });
  $('volume').addEventListener('input', (/** @type {Event & { target: HTMLInputElement }} */ e) => {
    settings.volume = Number(e.target.value) / 100;
    audio.setVolume();
    save();
  });
  $('musicVolume').addEventListener('input', (/** @type {Event & { target: HTMLInputElement }} */ e) => {
    settings.musicVolume = clamp(Number(e.target.value) / 100, 0, 1);
    audio.setMusicVolume();
    save();
  });
  $('announcerVolume').addEventListener('input', (/** @type {Event & { target: HTMLInputElement }} */ e) => {
    settings.announcerVolume = clamp(Number(e.target.value) / 100, 0, 1);
    audio.setAnnouncerVolume();
    save();
  });
  $('effects').addEventListener('change', (/** @type {Event & { target: HTMLInputElement }} */ e) => {
    settings.fx = e.target.checked;
    save();
  });
  $('geoGlow').addEventListener('change', (/** @type {Event & { target: HTMLInputElement }} */ e) => {
    settings.geoGlow = e.target.checked;
    save();
  });
  $('geoExitPractice').addEventListener('click', leaveGeometryPractice);
  $('touchPulse').addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
    e.preventDefault();
    e.stopPropagation();
    usePerkAction();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') return;
    if (e.target instanceof HTMLInputElement && !['Escape'].includes(e.code)) return;
    const playKeys = [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyI',
      'KeyJ',
      'KeyK',
      'KeyL',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'KeyE',
      'Space',
    ];
    if (playKeys.includes(e.code) && world.state.mode === 'play') e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      togglePause();
    } else if (e.code === 'KeyQ') {
      e.preventDefault();
      openMap();
    } else if (e.code === 'KeyM') {
      e.preventDefault();
      toggleSound();
    } else if (e.code === 'Space' && world.state.mode === 'play') {
      e.preventDefault();
      usePerkAction();
    } else if (e.code === 'KeyE' && world.state.mode === 'play') {
      e.preventDefault();
      leaveVehicle(false);
    } else if (e.code === 'KeyF') {
      e.preventDefault();
      fullscreen();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
}
