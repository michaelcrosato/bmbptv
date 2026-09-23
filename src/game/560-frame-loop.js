import { STEP } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { coop } from './010-core.js';
import { pres, setMode, world } from './018-state.js';
import { audio } from './020-audio.js';
import { setOverlay } from './080-camera-combat-a.js';
import { selectMapRoom } from './180-circuit-travel.js';
import { update } from './210-update.js';
import { updateHUD } from './230-render-hud.js';
import { coopLocal } from './240-coop-base.js';
import { coopRenderPosition } from './255-coop-motion.js';
import { coopFrame } from './265-coop-net-b.js';
import { closeMap, openMap } from './290-coop-sim.js';
import { dv } from './415-dev-tools-b.js';
import { renderFrame } from './450-dev-wrap.js';
import { adaptiveLayout } from './460-adaptive-geometry.js';
import { pollPadMenu } from './550-menu-input.js';
import { flightAfterStep, flightRecordPads } from './985-flight-recorder.js';
// Every themed renderer and the near camera see the same presentation pose.
// Restore simulation coordinates immediately; drawing cannot affect host reconciliation.

export function render() {
  if (coop.role !== 'client' || !coop.running) return renderFrame();
  const q = coopLocal(),
    shown = coopRenderPosition(q),
    saved = { x: q.x, y: q.y, vehicle: q.vehicle };
  q.x = shown.x;
  q.y = shown.y;
  if (q.vehicle) q.vehicle = { ...q.vehicle, x: q.x, y: q.y };
  coop.rendering = true;
  try {
    return renderFrame();
  } finally {
    q.x = saved.x;
    q.y = saved.y;
    q.vehicle = saved.vehicle;
    coop.rendering = false;
  }
}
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
