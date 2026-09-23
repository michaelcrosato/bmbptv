// Every themed renderer and the near camera see the same presentation pose.
// Restore simulation coordinates immediately; drawing cannot affect host reconciliation.

function render() {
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
function frame(timestamp) {
  try {
    const elapsed = (timestamp - (lastFrame || timestamp)) / 1000,
      dt = Math.min(0.085, elapsed);
    lastFrame = timestamp;
    clock += dt;
    adaptiveLayout();
    coopFrame(dt, elapsed);
    flightRecordPads();
    pollPadMenu();
    const simSpeed = state.mode === 'play' ? dv('sim.speed') : 1;
    accumulator = Math.min(0.3, accumulator + dt * simSpeed);
    while (accumulator >= STEP) {
      // Publish this step's wall-clock boundary before update, which may send a snapshot.
      coop._poseAt = timestamp - ((accumulator - STEP) * 1000) / simSpeed;
      update(STEP);
      flightAfterStep();
      accumulator -= STEP;
    }
    render();
    audio.pumpVoice();
    audio.music(state.mode === 'play');
    hudClock += dt;
    if (hudClock > 0.08) {
      updateHUD();
      hudClock = 0;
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

function frameLoopListenersSetup() {
  $('hudBonuses').addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') e.stopPropagation();
  });
  $('pauseMap').addEventListener('click', openMap);
  $('openMap').addEventListener('click', openMap);
  $('titleMap').addEventListener('click', openMap);
  $('mapClose').addEventListener('click', closeMap);
  $('circuitSvg').addEventListener('click', (e) => {
    const node = e.target.closest('[data-room]');
    if (node) selectMapRoom(node.dataset.room);
  });
  $('circuitSvg').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const node = e.target.closest('[data-room]');
      if (node) {
        e.preventDefault();
        selectMapRoom(node.dataset.room);
        $('circuitSvg')
          .querySelector('[data-room="' + node.dataset.room + '"]')
          .focus({ preventScroll: true });
      }
    }
  });
}
