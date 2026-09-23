import { canvas } from '../../core/dom.js';
import { coop } from '../../game/010-core.js';
import { pres, setMode, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { enterImmersive, resetRun, setOverlay } from '../../game/080-camera-combat-a.js';
import { enterCircuitRoom } from '../../game/180-circuit-travel.js';
import { updateHUD } from '../../game/230-render-hud.js';
import { recordCheckpoint } from '../../game/280-records.js';
import { dev } from '../../game/415-dev-tools-b.js';
import { devDisable } from '../../game/420-dev-tools-2.js';
import { flightStart } from '../../game/985-flight-recorder.js';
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
