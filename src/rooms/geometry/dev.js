import { canvas } from '../../core/dom.js';
import { audio } from '../../audio/audio.js';
import { flightStart } from '../../dev/flight-recorder.js';
import { recordCheckpoint } from '../../game/280-records.js';
import { dev } from '../../game/415-dev-tools-b.js';
import { devDisable } from '../../game/420-dev-tools-2.js';
import { coop } from '../../net/state.js';
import { updateHUD } from '../../render/hud.js';
import { enterCircuitRoom } from '../../sim/circuit.js';
import { resetRun } from '../../sim/run.js';
import { setMode, world } from '../../sim/state.js';
import { setOverlay } from '../../ui/overlays.js';
import { pres } from '../../ui/state.js';
import { enterImmersive } from '../../ui/viewport.js';
export function beginGeometryPractice() {
  if (coop.running || coop.role !== 'solo') return;
  if (dev.active) devDisable();
  recordCheckpoint();
  world.geoPractice = true;
  flightStart('geometry');
  resetRun(false);
  setMode('play');
  enterCircuitRoom('geometry', 2);
  world.circuit.path = ['geometry'];
  world.circuit.edges = [];
  setOverlay(null);
  enterImmersive();
  canvas.focus({ preventScroll: true });
  updateHUD(true);
}
export function leaveGeometryPractice() {
  if (!world.geoPractice) return;
  clearInterval(pres.perkTimer);
  pres.perkTimer = 0;
  world.geoPractice = false;
  audio.stopVoice();
  resetRun(true);
  setOverlay('titleOverlay');
  updateHUD(true);
}
