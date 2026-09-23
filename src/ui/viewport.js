import { $, canvas, ctx } from '../core/dom.js';
import { STORAGE, settings } from '../core/storage.js';
import { audio } from '../audio/audio.js';
import { clearInputs, mouse, setInputMode } from '../input/keys.js';
import { cameraAxis, cameraChoices, cameraMode, coarseQuery, screenToWorld, view } from '../render/camera.js';
import { adaptiveLayout } from '../sim/adaptive.js';
import { world } from '../sim/state.js';
import { pres } from './state.js';
/** @typedef {import('../render/camera.js').WebkitDocument} WebkitDocument */
/** @typedef {import('../render/camera.js').WebkitElement} WebkitElement */
export function syncViewport() {
  pres.viewportFrame = 0;
  const vv = window.visualViewport,
    w = Math.max(1, Math.round(vv?.width || innerWidth)),
    h = Math.max(1, Math.round(vv?.height || innerHeight));
  const root = document.documentElement;
  root.style.setProperty('--app-w', w + 'px');
  root.style.setProperty('--app-h', h + 'px');
  root.style.setProperty('--app-x', (vv?.offsetLeft || 0) + 'px');
  root.style.setProperty('--app-y', (vv?.offsetTop || 0) + 'px');
  const changed = w !== view.w || h !== view.h;
  view.w = w;
  view.h = h;
  view.portrait = h > w;
  const padding = getComputedStyle($('safeProbe'));
  view.safe = {
    t: parseFloat(padding.paddingTop) || 0,
    r: parseFloat(padding.paddingRight) || 0,
    b: parseFloat(padding.paddingBottom) || 0,
    l: parseFloat(padding.paddingLeft) || 0,
  };
  // The shared camera sets scale, center and angle. A resize cannot reset its turn.
  view.dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2000000 / (w * h)));
  const bw = Math.max(1, Math.round(w * view.dpr)),
    bh = Math.max(1, Math.round(h * view.dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
    ctx.imageSmoothingEnabled = false;
  }
  document.body.classList.toggle('portrait-room', view.portrait);
  if (changed && world.state) clearInputs(); // Screen changes reset stale touch input, not the game.
  adaptiveLayout();
}
export function scheduleViewport() {
  if (!pres.viewportFrame) pres.viewportFrame = requestAnimationFrame(syncViewport);
}
export function isNativeFullscreen() {
  return Boolean(document.fullscreenElement || /** @type {WebkitDocument} */ (document).webkitFullscreenElement);
}
export function enterImmersive(force = false) {
  if ((!settings.autoFullscreen && !force) || isNativeFullscreen() || (!force && pres.immersiveTried)) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  const el = /** @type {WebkitElement} */ (document.documentElement),
    request = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!request) return;
  pres.immersiveTried = true;
  try {
    const result = request.call(el, { navigationUI: 'hide' });
    if (result?.catch) result.catch(() => {});
  } catch {}
}
export async function fullscreen() {
  audio.init();
  try {
    if (isNativeFullscreen()) {
      const exit = document.exitFullscreen || /** @type {WebkitDocument} */ (document).webkitExitFullscreen;
      await exit?.call(document);
    } else enterImmersive(true);
  } catch {}
}
export function nativeFullscreenChanged() {
  scheduleViewport();
}
export function viewportListenersSetup() {
  window.addEventListener('resize', scheduleViewport);
  window.visualViewport?.addEventListener('resize', scheduleViewport);
  window.visualViewport?.addEventListener('scroll', scheduleViewport);
  window.addEventListener('orientationchange', () => {
    clearInputs();
    scheduleViewport();
    setTimeout(scheduleViewport, 150);
  });
  screen.orientation?.addEventListener?.('change', () => {
    clearInputs();
    scheduleViewport();
  });
  document.addEventListener('fullscreenchange', nativeFullscreenChanged);
  document.addEventListener('webkitfullscreenchange', nativeFullscreenChanged);
  coarseQuery.addEventListener?.('change', (e) => {
    clearInputs();
    setInputMode(e.matches);
  });
}
// The page's layout classes for the arena (the CSS places the HUD by them).
export function clearArenaLayoutClasses() {
  document.body.classList.remove('adaptive-room');
  delete document.body.dataset.arenaLayout;
  delete document.body.dataset.arenaTight;
}
/**
 * @param {boolean} portrait
 * @param {boolean} adaptiveRoom
 * @param {string} mode
 */
export function setArenaLayoutClasses(portrait, adaptiveRoom, mode) {
  document.body.classList.toggle('portrait-room', portrait);
  document.body.classList.toggle('adaptive-room', adaptiveRoom);
  document.body.dataset.arenaLayout = mode;
  delete document.body.dataset.arenaTight;
}
// WHY: the "keep moving" nudge in a cleared room waits while the tab is hidden, so it only counts time the player saw.
export function pageHidden() {
  return document.hidden;
}
export function cameraButtonSync() {
  const el = $('arenaView');
  if (!el) return;
  const all = cameraMode() === 'all',
    action = all ? 'NEAR' : 'ALL';
  if (el.dataset.view === cameraMode()) return;
  el.dataset.view = cameraMode();
  el.setAttribute('aria-pressed', String(all));
  el.setAttribute('aria-label', all ? 'Full arena view. Switch to close view.' : 'Close view. Show the full arena.');
  el.title = all ? 'Close view (Z)' : 'Full arena (Z)';
  el.querySelector('span').textContent = action;
  el.querySelector('path').setAttribute(
    'd',
    all ? 'M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5' : 'M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5',
  );
}
export function toggleArenaView() {
  if (world.state?.mode !== 'play') return;
  cameraChoices[cameraAxis()] = cameraMode() === 'all' ? 'near' : 'all';
  try {
    localStorage.setItem(STORAGE.camera, JSON.stringify(cameraChoices));
  } catch {}
  adaptiveLayout();
  cameraButtonSync();
  // Input is projected through the current camera on every frame of the turn.
  if (mouse.active && Number.isFinite(mouse.sx) && Number.isFinite(mouse.sy)) {
    const r = canvas.getBoundingClientRect(),
      m = screenToWorld(/** @type {number} */ (mouse.sx) - r.left, /** @type {number} */ (mouse.sy) - r.top);
    mouse.x = m.x;
    mouse.y = m.y;
  }
  $('a11yStatus').textContent =
    cameraMode() === 'all'
      ? cameraAxis() === 'portrait'
        ? 'Full portrait arena. Controls follow the screen.'
        : 'Full arena view.'
      : 'Close view follows your player.';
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
