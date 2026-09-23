import { roomPlugins } from './rooms/registry.js';
import { flightListenersSetup } from './dev/flight-recorder.js';
import { devSchemaSetup } from './dev/schema.js';
import { devLoadSaved } from './dev/state.js';
import { roomBlueprintsSetup } from './editor/blueprints.js';
import { roomEditorSetup } from './editor/room-editor-ui.js';
import { setInputMode } from './input/keys.js';
import { canvasPointerListenersSetup, pointerReleaseListenersSetup } from './input/pointer.js';
import { frame, frameLoopListenersSetup } from './loop.js';
import { coopSetupUI } from './net/session.js';
import { recordSetup } from './records/screen.js';
import { cameraLoadSaved, coarseQuery } from './render/camera.js';
import { canvasSetup } from './render/canvas.js';
import { floorCanvasSetup } from './render/floor.js';
import { updateHUD } from './render/hud.js';
import { playerSpritesSetup, prizeIconsSetup, zombieSpritesSetup } from './render/sprites.js';
import { resetRun } from './sim/run.js';
import { menuTemplatesSetup } from './ui/menu.js';
import { settingsFormSetup, settingsListenersSetup, syncSettings } from './ui/settings.js';
import { menuButtonsSetup, menuCaptureListenersSetup, menuSetup } from './ui/setup.js';
import { pageLifecycleListenersSetup, syncViewport, viewportListenersSetup } from './ui/viewport.js';
// Each themed room's offscreen canvases (the geometry glow, the Gauntlet torchlight).
export function roomCanvasesSetup() {
  for (const r of roomPlugins()) r.prepareCanvases?.();
}
export const BOOT_STEPS = [
  menuTemplatesSetup,
  roomBlueprintsSetup,
  devSchemaSetup,
  canvasSetup,
  flightListenersSetup,
  settingsFormSetup,
  playerSpritesSetup,
  prizeIconsSetup,
  zombieSpritesSetup,
  floorCanvasSetup,
  roomCanvasesSetup,
  viewportListenersSetup,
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
