// Shared pointer handlers for the existing action slot are installed in arcadeSetup().
$('touchAuto').addEventListener('change', (e) => {
  touchAuto = e.target.checked;
  setInputMode(touch.used);
  save();
});
$('showHud').addEventListener('change', (e) => {
  showHud = e.target.checked;
  syncSettings();
});
$('autoFullscreen').addEventListener('change', (e) => {
  autoFullscreen = e.target.checked;
  save();
  if (autoFullscreen) enterImmersive(true);
});
setInputMode(coarseQuery.matches);
recordSetup();
coopSetupUI();
resetRun(true);
syncViewport();
syncSettings();
updateHUD(true);
requestAnimationFrame(frame);
menuSetup();
roomEditorSetup();
/*TEST_HOOK*/
