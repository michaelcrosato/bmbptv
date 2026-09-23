// BOOT. Every load-time side effect runs from this one ordered list; the other fragments only declare things
// (and the test hook). So moving code between fragments cannot change what runs first. Order matters: listeners registered earlier see events first.
function settingsListenersSetup() {
  $('touchAuto').addEventListener('change', (e) => {
    settings.touchAuto = e.target.checked;
    setInputMode(touch.used);
    save();
  });
  $('showHud').addEventListener('change', (e) => {
    settings.showHud = e.target.checked;
    syncSettings();
  });
  $('autoFullscreen').addEventListener('change', (e) => {
    settings.autoFullscreen = e.target.checked;
    save();
    if (settings.autoFullscreen) enterImmersive(true);
  });
}
const BOOT_STEPS = [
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
for (const step of BOOT_STEPS) step();
