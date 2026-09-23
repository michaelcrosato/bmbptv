import { STEP } from './core/constants.js';
import { $ } from './core/dom.js';
import { audio } from './audio/audio.js';
import { flightAfterStep, flightRecordPads } from './dev/flight-recorder.js';
import { dv } from './game/415-dev-tools-b.js';
import { pollPadMenu } from './game/550-menu-input.js';
import { closeMap, openMap } from './net/dispatch.js';
import { coopFrame } from './net/snapshot.js';
import { coop } from './net/state.js';
import { updateHUD } from './render/hud.js';
import { render } from './render/scene.js';
import { adaptiveLayout } from './sim/adaptive.js';
import { setMode, world } from './sim/state.js';
import { update } from './sim/step.js';
import { selectMapRoom } from './ui/map.js';
import { setOverlay } from './ui/overlays.js';
import { pres } from './ui/state.js';
/** @param {number} timestamp */
export function frame(timestamp) {
  try {
    const elapsed = (timestamp - (pres.lastFrame || timestamp)) / 1000,
      dt = Math.min(0.085, elapsed);
    pres.lastFrame = timestamp;
    pres.clock += dt;
    adaptiveLayout();
    coopFrame(dt, elapsed);
    flightRecordPads();
    pollPadMenu();
    const simSpeed = world.state.mode === 'play' ? dv('sim.speed') : 1;
    pres.accumulator = Math.min(0.3, pres.accumulator + dt * simSpeed);
    while (pres.accumulator >= STEP) {
      // Publish this step's wall-clock boundary before update, which may send a snapshot.
      coop._poseAt = timestamp - ((pres.accumulator - STEP) * 1000) / simSpeed;
      update(STEP);
      flightAfterStep();
      pres.accumulator -= STEP;
    }
    render();
    audio.pumpVoice();
    audio.music(world.state.mode === 'play');
    pres.hudClock += dt;
    if (pres.hudClock > 0.08) {
      updateHUD();
      pres.hudClock = 0;
    }
  } catch (error) {
    console.error('Game loop error:', error);
    setMode('pause');
    setOverlay('pauseOverlay');
    $('pauseHeading').textContent = 'BROADCAST INTERRUPTED';
    $('pauseNote').textContent = 'Restart the show to try again.';
  }
  requestAnimationFrame(frame);
}
/**
 * An event inside the circuit map (an SVG): its target is always an element.
 * @template {Event} E
 * @typedef {E & { target: Element }} MapEvent
 */
export function frameLoopListenersSetup() {
  $('hudBonuses').addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.key === ' ' || e.key === 'Enter') e.stopPropagation();
  });
  $('pauseMap').addEventListener('click', openMap);
  $('openMap').addEventListener('click', openMap);
  $('titleMap').addEventListener('click', openMap);
  $('mapClose').addEventListener('click', closeMap);
  $('circuitSvg').addEventListener('click', (/** @type {MapEvent<MouseEvent>} */ e) => {
    const node = /** @type {SVGElement | null} */ (e.target.closest('[data-room]'));
    if (node) selectMapRoom(/** @type {string} */ (node.dataset.room));
  });
  $('circuitSvg').addEventListener('keydown', (/** @type {MapEvent<KeyboardEvent>} */ e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const node = /** @type {SVGElement | null} */ (e.target.closest('[data-room]'));
      if (node) {
        e.preventDefault();
        selectMapRoom(/** @type {string} */ (node.dataset.room));
        $('circuitSvg')
          .querySelector('[data-room="' + node.dataset.room + '"]')
          .focus({ preventScroll: true });
      }
    }
  });
}
