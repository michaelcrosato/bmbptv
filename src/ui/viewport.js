import { $, canvas, ctx } from '../core/dom.js';
import { settings } from '../core/storage.js';
import { audio } from '../audio/audio.js';
import { clearInputs, setInputMode } from '../input/keys.js';
import { coarseQuery, view } from '../render/camera.js';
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
