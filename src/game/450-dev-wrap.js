// Wrap the existing local/co-op boundary. Dev controls never change online simulation.

function updateDev(dt) {
  if (dev.active && world.state.mode === 'play') {
    if (dev.values['player.infiniteAbility']) {
      world.state.nukes = wipeCapacity();
      world.state.nukeCD = 0;
      world.state.pullCD = 0;
    }
    if (dev.values['player.infiniteWeapon'] && world.p.weapon !== 'blaster')
      world.p.weaponT = Math.max(world.p.weaponT, dt + 0.01);
  }
  const result = updateCoop(dt);
  devTourStep(dt);
  return result;
}

function renderFrame() {
  renderScene();
  devDrawDebug();
  dev.frames++;
  const now = performance.now(),
    delta = now - dev.perfAt;
  if (delta >= 500) {
    dev.fps = (dev.frames * 1000) / delta;
    dev.frames = 0;
    dev.perfAt = now;
  }
}

function startBoss() {
  startBossCoop();
  if (dev.active) {
    devBossTune();
    if (dev.values['test.skipIntro'] || dev.values['boss.startPhase'] !== '1')
      devSetBossPhase(Number(dev.values['boss.startPhase']));
  }
}

function endRunDev(won) {
  endRunCoop(won);
  if (dev.active) {
    if (won && dev.tour) {
      dev.tour.active = false;
      dev.tour.finished = true;
      dev.tour.wait = null;
    }
    $('endEyebrow').textContent = dev.tour?.finished ? 'MAP TOUR COMPLETE' : 'DEV TEST COMPLETE';
    $('endNote').textContent =
      'No test scores or player records were saved. ' +
      (dev.tour
        ? 'Restart to tour all ' + DEV_TOUR_ROUTE.length + ' maps again.'
        : 'Open Dev Mode to test another room.');
    $('endRankLabel').textContent = 'LOCAL TEST';
    $('endRank').textContent = 'RECORDS OFF';
  }
  devUpdateBadge();
}
// The room editor (once set up) refreshes its HUD after every end of run.
function endRun(won) {
  endRunDev(won);
  roomEditorHUD();
}
