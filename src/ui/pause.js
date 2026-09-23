import { $, canvas } from '../core/dom.js';
import { audio } from '../audio/audio.js';
import { clearInputs } from '../input/keys.js';
import { closeMap, pauseGame, resumeGame } from '../net/dispatch.js';
import { refreshBoostPanel, updateHUD } from '../render/hud.js';
import { roomDef } from '../sim/circuit.js';
import { incomingSeconds } from '../sim/encounters.js';
import { setMode, world } from '../sim/state.js';
import { setOverlay } from './overlays.js';
import { pres } from './state.js';
export function pauseGameLocal() {
  if (world.state.mode !== 'play') return;
  refreshBoostPanel();
  $('pauseHeading').textContent = 'BROADCAST PAUSED';
  $('pauseNote').textContent =
    roomDef().name +
    ' · ' +
    (world.state.phase === 'combat' && world.state.encounter
      ? (world.state.encounter.closed
          ? 'Clear the remaining enemies.'
          : incomingSeconds() + ' seconds of arrivals left.') + ' · '
      : '') +
    (roomDef().clue ? 'Secret: ' + roomDef().clue : roomDef().challenge);
  setMode('pause');
  clearInputs();
  audio.stopVoice();
  setOverlay('pauseOverlay');
  $('resumeBtn').focus({ preventScroll: true });
  updateHUD(true);
}
export function resumeGameLocal() {
  if (world.state.mode !== 'pause') return;
  setMode('play');
  clearInputs();
  audio.init();
  setOverlay(null);
  canvas.focus({ preventScroll: true });
  updateHUD(true);
}
export function togglePause() {
  if (world.state.mode === 'play') pauseGame();
  else if (world.state.mode === 'pause') resumeGame();
  else if (world.state.mode === 'map') closeMap();
}
export function openHowLocal() {
  pres.howReturn = world.state.mode;
  pres.focusedBeforeModal = /** @type {HTMLElement | null} */ (document.activeElement);
  if (world.state.mode === 'play') clearInputs();
  setMode('help');
  audio.stopVoice();
  setOverlay('howOverlay');
  $('closeHowBtn').focus({ preventScroll: true });
  updateHUD(true);
}
export function closeHowLocal() {
  setMode(pres.howReturn);
  setOverlay(pres.howReturn === 'title' ? 'titleOverlay' : pres.howReturn === 'pause' ? 'pauseOverlay' : null);
  if (pres.focusedBeforeModal) pres.focusedBeforeModal.focus({ preventScroll: true });
  updateHUD(true);
}
