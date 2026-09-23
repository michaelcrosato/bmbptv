import { $, canvas } from '../core/dom.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { audio } from '../audio/audio.js';
import { flight, flightRecordAction, flightStart } from '../dev/flight-recorder.js';
import { updateHUD } from '../render/hud.js';
import { arcadeBeginEntrance } from '../sim/arcade.js';
import { enterCircuitRoom } from '../sim/circuit.js';
import { announce } from '../sim/host.js';
import { cleanStartingPerk } from '../sim/perks.js';
import { resetRun } from '../sim/run.js';
import { setMode, world } from '../sim/state.js';
import { setOverlay } from './overlays.js';
import { pres } from './state.js';
import { enterImmersive } from './viewport.js';
export function finishPerkSelection(code = 'A') {
  if (world.state.mode !== 'perk') return;
  clearInterval(pres.perkTimer);
  pres.perkTimer = 0;
  code = cleanStartingPerk(code);
  world.p.perk = code;
  world.p.pullCD = 0;
  world.p.pullT = 0;
  world.p.pullReadyT = 0;
  world.p.nukes = code === 'A' ? 1 : 0;
  setMode('play');
  pres.touchHintUntil = pres.clock + 6;
  $('pauseNote').textContent = 'The doors can wait.';
  setOverlay(null);
  $('startBtn').blur();
  canvas.focus({ preventScroll: true });
  updateHUD(true);
  enterImmersive();
  announce('PERK ' + code + ' LOCKED', STARTING_PERKS[code].hint, 'intro', 3.2);
  if (world.geoPractice) {
    enterCircuitRoom('geometry', 2);
    world.circuit.path = ['geometry'];
    world.circuit.edges = [];
    announce(
      'WARS OF GEOMETRY',
      'Room test. Scores and records are not saved.',
      '',
      3,
      '75 SECONDS / MOVE + SHOOT / STARTING PERKS OFF',
    );
  } else arcadeBeginEntrance();
}
export function updatePerkCountdown() {
  if (world.state.mode !== 'perk') return;
  const left = Math.max(0, (pres.perkDeadline - performance.now()) / 1000);
  $('perkCountdown').textContent = 'AUTO SELECT A IN ' + left.toFixed(1) + 's';
  if (left <= 0 && !flight.replaying) {
    flightRecordAction('autoPerk');
    finishPerkSelection('A');
  }
}
export function beginPerkSelection() {
  flightStart('normal');
  $('againBtn').textContent = 'PLAY AGAIN';
  $('geoExitPractice').hidden = !world.geoPractice;
  audio.init();
  audio.resetVoice();
  resetRun(false);
  audio.stopVoice();
  world.state.banner = null;
  setMode('perk');
  pres.perkDeadline = performance.now() + 10000;
  clearInterval(pres.perkTimer);
  pres.perkTimer = setInterval(updatePerkCountdown, 100);
  updatePerkCountdown();
  setOverlay('perkOverlay');
  $('perkA').focus({ preventScroll: true });
  updateHUD(true);
  enterImmersive();
}
