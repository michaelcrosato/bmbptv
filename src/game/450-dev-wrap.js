import { $ } from '../core/dom.js';
import { world } from './018-state.js';
import { wipeCapacity } from './085-camera-combat-b.js';
import { renderScene } from './230-render-hud.js';
import { endRunCoop, startBossCoop, updateCoop } from './290-coop-sim.js';
import { DEV_TOUR_ROUTE } from './410-dev-tools-1.js';
import { dev } from './415-dev-tools-b.js';
import { devBossTune, devSetBossPhase, devTourStep } from './420-dev-tools-2.js';
import { devDrawDebug, devUpdateBadge } from './430-dev-tools-3.js';
import { roomEditorHUD } from './570-room-editor-1.js';
// Wrap the existing local/co-op boundary. Dev controls never change online simulation.

export function updateDev(dt) {
  if (dev.active && world.state.mode === 'play') {
    if (dev.values['player.infiniteAbility']) {
      world.p.nukes = wipeCapacity();
      world.p.nukeCD = 0;
      world.p.pullCD = 0;
    }
    if (dev.values['player.infiniteWeapon'] && world.p.weapon !== 'blaster')
      world.p.weaponT = Math.max(world.p.weaponT, dt + 0.01);
  }
  const result = updateCoop(dt);
  devTourStep(dt);
  return result;
}

export function renderFrame() {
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

export function startBoss() {
  startBossCoop();
  if (dev.active) {
    devBossTune();
    if (dev.values['test.skipIntro'] || dev.values['boss.startPhase'] !== '1')
      devSetBossPhase(Number(dev.values['boss.startPhase']));
  }
}

export function endRunDev(won) {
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
export function endRun(won) {
  endRunDev(won);
  roomEditorHUD();
}
