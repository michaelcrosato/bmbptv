import { C } from '../core/constants.js';
import { $, canvas, ctx } from '../core/dom.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { clamp, coop, dist, save, settings } from './010-core.js';
import { pres, world } from './018-state.js';
import { audio } from './020-audio.js';
import { keys, mouse, ring, touch } from './030-font-sprites-prizes.js';
import { aimFromPlayer } from './040-weapons-perks.js';
import { beginGeometryPractice, leaveGeometryPractice } from './060-geometry-room-2.js';
import {
  clearInputs,
  finishPerkSelection,
  fullscreen,
  screenToWorld,
  setInputMode,
  setOverlay,
  view,
  worldVector,
} from './080-camera-combat-a.js';
import { usePerkAction } from './085-camera-combat-b.js';
import { arcadeDismissRules, arcadeSetupPresentation } from './110-secrets-arcade-stage.js';
import { xLocal } from './120-x-rooms-1.js';
import { xPollPad, xSetup } from './140-x-rooms-3.js';
import { syncSettings, togglePause, toggleSound } from './230-render-hud.js';
import { coopClaimLife, coopInputFor } from './240-coop-base.js';
import {
  closeHow,
  closeMap,
  continueGame,
  leaveVehicle,
  openHow,
  openMap,
  pauseGame,
  resumeGame,
  startGame,
} from './290-coop-sim.js';
import { gPotion, gRuntime, gVisible, isGauntlet } from './300-gauntlet-1.js';
import { gSetup } from './320-gauntlet-3.js';
import { isTilt, tLocal, tMagnet } from './330-tilt-1.js';
import { tSetup } from './340-tilt-2.js';
import { isRobotron, rEMP, rLocal } from './350-robotron-1.js';
import { hBlock, isHalo, rSetup } from './370-halo-1.js';
import { hIsCloaked } from './390-halo-3.js';
import { hPollPad, hSetup } from './400-halo-4.js';
import { devClose, devOpen } from './420-dev-tools-2.js';
import { devSetup } from './440-dev-tools-4.js';
import { arcadeSetup } from './470-arcade-presentation.js';
import { startRoute, viewRouteSetup } from './480-view-route.js';
import { gChoicePad, refineSetup } from './500-gauntlet-class-choice.js';
import { showPaper } from './510-title-art.js';
import { menuEl, menuUI } from './520-menu.js';
import {
  menuBuildHelp,
  menuBuildOtherScreens,
  menuBuildPause,
  menuBuildSettings,
  menuBuildThemes,
  menuBuildTitle,
} from './530-contestant-pass-1.js';
import { menuActiveOverlay, menuBack, menuDefaultAction, menuFocusStep, menuKeydown } from './540-contestant-pass-2.js';
import { flight, flightRecordInput, flightReplayInput } from './985-flight-recorder.js';
// KEYBOARD ROUTING. One capture listener runs every key handler in the order it was added with keyRoute():
// dialogs and menus first, then the room briefing, dev tools, each room's action keys, the camera key, the
// Gauntlet class picker and the records screen. A handler that calls e.stopImmediatePropagation() ends the key
// there, so later handlers and the play controls (the bubble listener in menuButtonsSetup) never see it.
export const KEY_ROUTE = [];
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
export function menuCaptureListenersSetup() {
  keyRouterSetup();
  // First in the key route, so an open dialog owns every key.
  keyRoute(menuKeydown);
  // WebKit does not focus buttons on pointer clicks. Capture the launcher before
  // a dialog snapshots its return target, so Back restores keyboard navigation.
  window.addEventListener(
    'click',
    (e) => {
      const target = e.target instanceof Element ? e.target.closest('button,a[href],summary') : null;
      if (target && !target.disabled && menuActiveOverlay()?.contains(target)) target.focus({ preventScroll: true });
    },
    true,
  );
}
// Navigate menus with the D-pad or left stick. The original combat controls are unchanged.
export function pollPadMenu() {
  const overlay = menuActiveOverlay();
  let pad;
  try {
    pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
  } catch {}
  const pressed = (i) => !!pad?.buttons?.[i]?.pressed;
  if (world.state.mode === 'play' && world.state.roomBriefing) {
    if (pressed(9) && !menuUI.pad.start) pauseGame();
    else if ((pressed(0) && !menuUI.pad.confirm) || (pressed(3) && !xLocal.pad)) arcadeDismissRules();
    xLocal.pad = pressed(3);
    rLocal.pad = tLocal.pad = gRuntime.potionPad = pressed(3);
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
    const focus = document.activeElement;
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
export function menuSetup() {
  const hint = menuEl('p', 'boss-hint');
  hint.id = 'bossHint';
  hint.hidden = true;
  hint.setAttribute('role', 'status');
  $('screenWrap').append(hint);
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
  refineSetup();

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
  $('volume').addEventListener('input', (e) => {
    settings.volume = Number(e.target.value) / 100;
    audio.setVolume();
    save();
  });
  $('musicVolume').addEventListener('input', (e) => {
    settings.musicVolume = clamp(Number(e.target.value) / 100, 0, 1);
    audio.setMusicVolume();
    save();
  });
  $('announcerVolume').addEventListener('input', (e) => {
    settings.announcerVolume = clamp(Number(e.target.value) / 100, 0, 1);
    audio.setAnnouncerVolume();
    save();
  });
  $('effects').addEventListener('change', (e) => {
    settings.fx = e.target.checked;
    save();
  });
  $('geoGlow').addEventListener('change', (e) => {
    settings.geoGlow = e.target.checked;
    save();
  });
  $('geoPracticeBtn').addEventListener('click', beginGeometryPractice);
  $('geoExitPractice').addEventListener('click', leaveGeometryPractice);
  $('touchPulse').addEventListener('pointerdown', (e) => {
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
export function pointerPoint(e) {
  const r = canvas.getBoundingClientRect();
  return screenToWorld(e.clientX - r.left, e.clientY - r.top);
}
export function touchPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
export function stickRadius() {
  return clamp(Math.min(view.w, view.h) * 0.13, 38, 56);
}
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
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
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
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      for (const which of ['move', 'aim']) if (touch[which]?.id === e.pointerId) updateStick(touch[which], e);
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
export function pointerUp(e) {
  for (const which of ['move', 'aim']) if (touch[which]?.id === e.pointerId) touch[which] = null;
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
export function selectTouchTarget(angle = null, pl = world.p) {
  let chosen = null,
    best = Infinity;
  for (const target of world.boss && !world.boss.dead ? [...world.enemies, world.boss] : world.enemies) {
    if (
      target.dead ||
      target.claimable ||
      target.spawn > 0.34 ||
      (isHalo() && (hIsCloaked(target) || hBlock(pl, target, 2))) ||
      (isRobotron() && target.type === 'rHulk') ||
      (isGauntlet() && (!gVisible(pl, target, 1) || (target.type === 'gDeath' && pl.gPotions > 0)))
    )
      continue;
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
// Movement, aim and fire for this step. The flight recorder keeps every result (and replays them in order).
export function inputVector(allowPerk = true, pl = world.p) {
  if (coop.running && coop.role === 'host' && pl.pid !== 0) return coopInputFor(pl);
  if (flight.replaying) return flightReplayInput(allowPerk, pl);
  const perkBefore = pres.padPrevious.wipe;
  const v = inputVectorLive(allowPerk, pl);
  flightRecordInput(v, allowPerk && pres.padPrevious.wipe && !perkBefore);
  return v;
}
export function inputVectorLive(allowPerk, pl = world.p) {
  if (mouse.active && Number.isFinite(mouse.sx) && Number.isFinite(mouse.sy)) {
    const pos = pointerPoint({ clientX: mouse.sx, clientY: mouse.sy });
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
    const wipe = (isHalo() ? false : pad.buttons[4]?.pressed || pad.buttons[5]?.pressed) || pad.buttons[6]?.pressed;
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
export function drawTouch() {
  if (!touch.used || world.state.mode !== 'play') return;
  for (const which of ['move', 'aim']) {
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

export function pageLifecycleListenersSetup() {
  window.addEventListener('pagehide', () => {
    audio.stopVoice();
    audio.music(false);
  });
  window.addEventListener('gamepadconnected', () => {
    $('inputHint').textContent = 'GAMEPAD READY · LEFT STICK: MOVE · RIGHT STICK: FIRE';
  });
  window.addEventListener('gamepaddisconnected', () => {
    $('inputHint').textContent = 'KEYBOARD · MOUSE · GAMEPAD · TOUCH';
    pres.padPrevious = {};
  });
}
export function pollPadGameplay() {
  if (gChoicePad()) return;
  hPollPad();
  xPollPad();
  let gp;
  try {
    gp = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected);
  } catch {}
  if (isRobotron() && world.state.mode === 'play') {
    const pressed = !!gp?.buttons[3]?.pressed;
    if (pressed && !rLocal.pad) rEMP();
    rLocal.pad = pressed;
  } else rLocal.pad = false;
  if (isTilt() && world.state.mode === 'play') {
    const pressed = !!gp?.buttons[3]?.pressed;
    if (pressed && !tLocal.pad) tMagnet();
    tLocal.pad = pressed;
  } else tLocal.pad = false;
  if (isGauntlet() && world.state.mode === 'play') {
    const pressed = !!gp?.buttons[3]?.pressed;
    if (pressed && !gRuntime.potionPad) gPotion();
    gRuntime.potionPad = pressed;
  } else gRuntime.potionPad = false;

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
        (!isHalo() && (pad.buttons[4]?.pressed || pad.buttons[5]?.pressed))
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
