import { $ } from '../core/dom.js';
import { torchCanvasSetup } from '../rooms/gauntlet/input.js';
import { geometryCanvasSetup } from '../rooms/geometry/input.js';
import { canvasSetup, flightListenersSetup, save, settings, settingsFormSetup } from './010-core.js';
import {
  floorCanvasSetup,
  playerSpritesSetup,
  prizeIconsSetup,
  touch,
  zombieSpritesSetup,
} from './030-font-sprites-prizes.js';
import {
  coarseQuery,
  enterImmersive,
  resetRun,
  setInputMode,
  syncViewport,
  viewportListenersSetup,
} from './080-camera-combat-a.js';
import { roomBlueprintsSetup } from './165-rooms-blueprints-b.js';
import { syncSettings, updateHUD } from './230-render-hud.js';
import { coopSetupUI } from './270-coop-net-3.js';
import { recordSetup } from './280-records.js';
import { devLoadSaved, devSchemaSetup } from './415-dev-tools-b.js';
import { cameraLoadSaved } from './480-view-route.js';
import {
  canvasPointerListenersSetup,
  menuButtonsSetup,
  menuCaptureListenersSetup,
  menuSetup,
  pageLifecycleListenersSetup,
  pointerReleaseListenersSetup,
} from './550-menu-input.js';
import { frame, frameLoopListenersSetup } from './560-frame-loop.js';
import { roomEditorSetup } from './580-room-editor-2.js';
// BOOT. Every load-time side effect runs from this one ordered list; modules only declare things, so the order in
// which modules load cannot change what runs first. Order matters: listeners registered earlier see events first.
/** @typedef {Event & { target: HTMLInputElement }} CheckboxChange A settings checkbox changed. */
export function settingsListenersSetup() {
  $('touchAuto').addEventListener('change', (/** @type {CheckboxChange} */ e) => {
    settings.touchAuto = e.target.checked;
    setInputMode(touch.used);
    save();
  });
  $('showHud').addEventListener('change', (/** @type {CheckboxChange} */ e) => {
    settings.showHud = e.target.checked;
    syncSettings();
  });
  $('autoFullscreen').addEventListener('change', (/** @type {CheckboxChange} */ e) => {
    settings.autoFullscreen = e.target.checked;
    save();
    if (settings.autoFullscreen) enterImmersive(true);
  });
}
export const BOOT_STEPS = [
  roomBlueprintsSetup,
  devSchemaSetup,
  canvasSetup,
  flightListenersSetup,
  settingsFormSetup,
  playerSpritesSetup,
  prizeIconsSetup,
  zombieSpritesSetup,
  floorCanvasSetup,
  geometryCanvasSetup,
  viewportListenersSetup,
  torchCanvasSetup,
  devLoadSaved,
  cameraLoadSaved,
  menuCaptureListenersSetup,
  menuButtonsSetup,
  canvasPointerListenersSetup,
  pointerReleaseListenersSetup,
  pageLifecycleListenersSetup,
  frameLoopListenersSetup,
  settingsListenersSetup,
  () => setInputMode(coarseQuery.matches),
  recordSetup,
  coopSetupUI,
  () => resetRun(true),
  syncViewport,
  syncSettings,
  () => updateHUD(true),
  () => requestAnimationFrame(frame),
  menuSetup,
  roomEditorSetup,
];
// Called once by src/main.js, after every module has loaded.
export function boot() {
  for (const step of BOOT_STEPS) step();
}
