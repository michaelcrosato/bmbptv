import { ARENA_FRAME, ARENA_H, ARENA_W } from '../core/constants.js';
import { $, canvas } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { STORAGE } from '../core/storage.js';
import { keyRoute } from './550-menu-input.js';
import { mouse } from '../input/keys.js';
import { startGame } from '../net/dispatch.js';
import { coopRenderPosition } from '../net/motion.js';
import { coop } from '../net/state.js';
import { screenToWorld, screenVector, view, worldToScreen, worldVector } from '../render/camera.js';
import { adaptiveLayout } from '../sim/adaptive.js';
import { SECRETS } from '../sim/secrets.js';
import { world } from '../sim/state.js';
import { coopLocal } from '../sim/team.js';
// LOCAL VIEW / LINEAR ROUTE. Camera settings never enter a network packet.
export const cameraChoices = { portrait: null, landscape: null };
export function cameraLoadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE.camera) || 'null');
    for (const axis of ['portrait', 'landscape'])
      if (['all', 'near'].includes(saved?.[axis])) cameraChoices[axis] = saved[axis];
  } catch {}
}
export function cameraAxis() {
  return view.h > view.w ? 'portrait' : 'landscape';
}
export function cameraMode() {
  const axis = cameraAxis();
  return cameraChoices[axis] || (axis === 'portrait' ? 'near' : 'all');
}
export const cameraMotion = { key: null, ready: false, from: null, start: 0, duration: 1000 };
export const cameraReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
export function cameraDepth(q) {
  return q.x * Math.sin(view.rotation) + q.y * Math.cos(view.rotation);
}
export function cameraTarget() {
  const all = cameraMode() === 'all',
    safe = all ? { l: 0, r: 0, t: 0, b: 0 } : view.safe;
  const aw = Math.max(1, view.w - safe.l - safe.r),
    ah = Math.max(1, view.h - safe.t - safe.b);
  const turn = all && cameraAxis() === 'portrait',
    rotation = turn ? Math.PI / 2 : 0,
    fit = Math.min(aw / ARENA_W, ah / ARENA_H);
  const scale = all
    ? Math.min(aw / (turn ? ARENA_FRAME.h : ARENA_FRAME.w), ah / (turn ? ARENA_FRAME.w : ARENA_FRAME.h))
    : Math.max(aw / ARENA_W, ah / ARENA_H, fit * 1.65);
  const hx = aw / scale / 2,
    hy = ah / scale / 2,
    local = coop.running ? coopLocal() : world.p;
  const focus =
    local && ['play', 'pause', 'map', 'dev', 'devStep', 'netwait', 'help', 'classChoice'].includes(world.state?.mode)
      ? coopRenderPosition(local)
      : { x: ARENA_W / 2, y: ARENA_H / 2 };
  return {
    rotation,
    scale,
    cameraX: all || hx >= ARENA_W / 2 ? ARENA_W / 2 : clamp(focus.x, hx, ARENA_W - hx),
    cameraY: all || hy >= ARENA_H / 2 ? ARENA_H / 2 : clamp(focus.y, hy, ARENA_H - hy),
    focus,
    aw,
    ah,
    left: safe.l,
    top: safe.t,
  };
}

export function cameraLayout(now = performance.now()) {
  const to = cameraTarget(),
    key = cameraAxis() + ':' + cameraMode();
  if (key !== cameraMotion.key) {
    const ready = cameraMotion.ready;
    cameraMotion.from = ready
      ? {
          rotation: view.rotation,
          scale: view.scale,
          cameraX: view.cameraX ?? ARENA_W / 2,
          cameraY: view.cameraY ?? ARENA_H / 2,
        }
      : to;
    cameraMotion.start = now;
    cameraMotion.duration = ready && world.state?.mode !== 'title' && !cameraReducedMotion.matches ? 1000 : 0;
    cameraMotion.key = key;
    cameraMotion.ready = true;
  }
  const duration = cameraReducedMotion.matches ? 0 : cameraMotion.duration;
  const t = duration ? clamp((now - cameraMotion.start) / duration, 0, 1) : 1;
  // Smooth start and stop. Repeated taps reverse from the current displayed pose.
  const blend = t * t * t * (t * (t * 6 - 15) + 10),
    from = cameraMotion.from;
  view.rotation = from.rotation + (to.rotation - from.rotation) * blend;
  view.scale = Math.exp(Math.log(from.scale) + (Math.log(to.scale) - Math.log(from.scale)) * blend);
  view.cameraX = from.cameraX + (to.cameraX - from.cameraX) * blend;
  view.cameraY = from.cameraY + (to.cameraY - from.cameraY) * blend;
  view.turnProgress = t;
  const delta = screenVector(ARENA_W / 2 - view.cameraX, ARENA_H / 2 - view.cameraY);
  view.cx = to.left + to.aw / 2 + delta.x * view.scale;
  view.cy = to.top + to.ah / 2 + delta.y * view.scale;
  // Keep the local player visible while the camera turns and recenters.
  if (t > 0 && t < 1) {
    const at = worldToScreen(to.focus.x, to.focus.y),
      margin = Math.min(24, to.aw * 0.06, to.ah * 0.06);
    const dx = clamp(at.x, view.safe.l + margin, view.w - view.safe.r - margin) - at.x;
    const dy = clamp(at.y, view.safe.t + margin, view.h - view.safe.b - margin) - at.y;
    view.cx += dx;
    view.cy += dy;
    const shift = worldVector(dx / view.scale, dy / view.scale);
    view.cameraX -= shift.x;
    view.cameraY -= shift.y;
  }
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
      m = screenToWorld(mouse.sx - r.left, mouse.sy - r.top);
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
// Playtest circuit: themes stay in practice; secrets are earned side trips.
export const CIRCUIT_MODE = 'circuit';
export const CIRCUIT_ROUTE = Object.freeze([
  'money',
  'motor',
  'dead',
  'rotor',
  'cross',
  'furnace',
  'last',
  'vault',
  'house',
]);
export function circuitMain(id) {
  return CIRCUIT_ROUTE.includes(id) ? id : CIRCUIT_ROUTE.includes(SECRETS[id]?.parent) ? SECRETS[id].parent : null;
}
export function circuitNext(id = world.circuit?.current) {
  const i = CIRCUIT_ROUTE.indexOf(id);
  return SECRETS[id]?.parent || (i < 0 ? null : CIRCUIT_ROUTE[i + 1] || 'finish');
}
export function startRoute() {
  if (coop.role !== 'solo' || coop.running) return;
  startGame();
}
export function routeLobbySync() {
  const note = $('coopRouteNote');
  if (note)
    note.textContent = '9 normal levels, one route. Secret rooms open only when your team meets their requirements.';
}

export function viewRouteSetup() {
  const zoom = document.createElement('button');
  zoom.id = 'arenaView';
  zoom.type = 'button';
  zoom.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><span>ALL</span>';
  zoom.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    toggleArenaView();
  });
  zoom.onclick = (e) => {
    if (e.detail === 0 && !e.pointerType) toggleArenaView();
  };
  zoom.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) toggleArenaView();
    }
  });
  $('screenWrap').append(zoom);
  cameraButtonSync();
  zoom.addEventListener('pointerdown', (e) => e.stopPropagation());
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
  const mode = document.createElement('div');
  mode.id = 'menuCoopRoute';
  mode.innerHTML = '<span class="coop-label">PLAYTEST CIRCUIT</span><p id="coopRouteNote"></p>';
  $('coopConnect').before(mode);
  routeLobbySync();
}
