import { ARENA_H, ARENA_W } from '../core/constants.js';
import { T_BUMPERS, T_TARGETS } from '../rooms/tilt/data.js';
import { tLocal } from '../rooms/tilt/render.js';
import { doors } from '../content/doors.js';
import { coop } from './010-core.js';
import { world } from './018-state.js';
import { view } from './080-camera-combat-a.js';
import { cameraButtonSync, cameraLayout } from './480-view-route.js';
// RESPONSIVE ROOM GEOMETRY
// Anchors can move. World distances, speeds, collision radii and timers do not change.
// Only Ringfall, Robotron and TILT use this coordinate space. Older rooms keep their rules.
/** @typedef {{ x: number; y: number; w: number; h: number; mode: string; portrait: boolean }} AdaptiveFrame */
/** @type {{ kind: string | null; frame: AdaptiveFrame | null; key: string; busy: boolean }} */
export const adaptive = { kind: null, frame: null, key: '', busy: false };
/**
 * @template {object} T
 * @param {T} q
 */
export function AP(q) {
  return { ...q };
}
export const ADAPTIVE_DOORS = doors.map((d) => ({ x: d.x, y: d.y, sx: d.sx, sy: d.sy, a: d.a }));
export const ADAPTIVE_BUMPERS = T_BUMPERS.map((q) => ({ ...q })),
  ADAPTIVE_TARGETS = T_TARGETS.map((q) => ({ ...q }));
export function adaptiveTheme(theme = world.room) {
  return ['halo', 'robotron', 'tilt'].includes(theme);
}
/** @param {number} x */
export function AX(x) {
  return x;
}
/** @param {number} y */
export function AY(y) {
  return y;
}
export function adaptiveReset() {
  adaptive.kind = null;
  adaptive.key = '';
  adaptive.frame = null;
  doors.forEach((d, i) => Object.assign(d, ADAPTIVE_DOORS[i]));
  T_BUMPERS.forEach((q, i) => Object.assign(q, ADAPTIVE_BUMPERS[i]));
  T_TARGETS.forEach((q, i) => Object.assign(q, ADAPTIVE_TARGETS[i]));
  tLocal.canvas = null;
  document.body.classList.remove('adaptive-room');
  delete document.body.dataset.arenaLayout;
  delete document.body.dataset.arenaTight;
  if (typeof view !== 'undefined') view.portrait = view.h > view.w;
}
/** @param {number} side */
export function adaptiveExitPoint(side) {
  const d = doors[side];
  return { x: d.x - [0, 1, 0, -1][side] * 40, y: d.y - [-1, 0, 1, 0][side] * 40 };
}
/** @returns {AdaptiveFrame} */
export function adaptiveFrame() {
  return { x: 0, y: 0, w: view.w, h: view.h, mode: view.h > view.w ? 'portrait' : 'wide', portrait: view.h > view.w };
}
/** @param {string} theme */
export function adaptivePrepare(theme) {
  if (adaptive.busy) return;
  adaptive.busy = true;
  try {
    // All themes use identical world dimensions, zoom rules, and screen controls.
    const key = theme + ':' + view.w + ':' + view.h;
    if (adaptive.key !== key) {
      adaptive.key = key;
      adaptive.kind = adaptiveTheme(theme) ? theme : null;
      doors.forEach((d, i) => Object.assign(d, ADAPTIVE_DOORS[i]));
      const f = adaptiveFrame();
      adaptive.frame = f;
      view.portrait = f.portrait;
      document.body.classList.toggle('portrait-room', view.portrait);
      document.body.classList.toggle('adaptive-room', !!adaptive.kind);
      document.body.dataset.arenaLayout = f.mode;
      delete document.body.dataset.arenaTight;
    }
    cameraLayout();
    cameraButtonSync();
    if (
      world.state &&
      !(coop.running && coop.role === 'client') &&
      (world.state.arenaSize?.kind !== 'shared' ||
        world.state.arenaSize.w !== ARENA_W ||
        world.state.arenaSize.h !== ARENA_H)
    )
      world.state.arenaSize = { kind: 'shared', w: ARENA_W, h: ARENA_H };
  } finally {
    adaptive.busy = false;
  }
}
export function adaptiveLayout() {
  adaptivePrepare(world.room);
}
