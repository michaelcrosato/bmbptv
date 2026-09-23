import { torchCanvasSetup } from './rooms/gauntlet/input.js';
import { geometryCanvasSetup } from './rooms/geometry/input.js';
import { flightListenersSetup } from './dev/flight-recorder.js';
import { roomBlueprintsSetup } from './editor/blueprints.js';
import { recordSetup } from './game/280-records.js';
import { devLoadSaved, devSchemaSetup } from './game/415-dev-tools-b.js';
import { cameraLoadSaved } from './game/480-view-route.js';
import { menuTemplatesSetup } from './game/520-menu.js';
import {
  canvasPointerListenersSetup,
  menuButtonsSetup,
  menuCaptureListenersSetup,
  menuSetup,
  pageLifecycleListenersSetup,
  pointerReleaseListenersSetup,
} from './game/550-menu-input.js';
import { roomEditorSetup } from './game/580-room-editor-2.js';
import { setInputMode } from './input/keys.js';
import { frame, frameLoopListenersSetup } from './loop.js';
import { coopSetupUI } from './net/session.js';
import { coarseQuery } from './render/camera.js';
import { canvasSetup } from './render/canvas.js';
import { floorCanvasSetup } from './render/floor.js';
import { updateHUD } from './render/hud.js';
import { playerSpritesSetup, prizeIconsSetup, zombieSpritesSetup } from './render/sprites.js';
import { resetRun } from './sim/run.js';
import { settingsFormSetup, settingsListenersSetup, syncSettings } from './ui/settings.js';
import { syncViewport, viewportListenersSetup } from './ui/viewport.js';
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
