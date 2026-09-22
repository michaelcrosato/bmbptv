// Wrap the existing local/co-op boundary. Dev controls never change online simulation.
const devBaseUpdate = update;
update = function (dt) {
  if (dev.active && state.mode === 'play') {
    if (dev.values['player.infiniteAbility']) {
      state.nukes = wipeCapacity();
      state.nukeCD = 0;
      state.pullCD = 0;
    }
    if (dev.values['player.infiniteWeapon'] && p.weapon !== 'blaster') p.weaponT = Math.max(p.weaponT, dt + 0.01);
  }
  const result = devBaseUpdate(dt);
  devTourStep(dt);
  return result;
};
const devBaseRender = render;
render = function () {
  devBaseRender();
  devDrawDebug();
  dev.frames++;
  const now = performance.now(),
    delta = now - dev.perfAt;
  if (delta >= 500) {
    dev.fps = (dev.frames * 1000) / delta;
    dev.frames = 0;
    dev.perfAt = now;
  }
};
const devBaseBossStart = startBoss;
startBoss = function () {
  devBaseBossStart();
  if (dev.active) {
    devBossTune();
    if (dev.values['test.skipIntro'] || dev.values['boss.startPhase'] !== '1')
      devSetBossPhase(Number(dev.values['boss.startPhase']));
  }
};
const devBaseEnd = endRun;
endRun = function (won) {
  devBaseEnd(won);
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
};
