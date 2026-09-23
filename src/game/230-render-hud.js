function renderScene() {
  adaptiveLayout();
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.globalAlpha = 1;
  drawSurround();
  if (state.entrance?.active) {
    arcadeDrawEntrance();
    arcadeHUD();
    return;
  }
  ctx.save();
  if (adaptive.kind && adaptive.frame) {
    const f = adaptive.frame;
    ctx.beginPath();
    ctx.rect(f.x, f.y, f.w, f.h);
    ctx.clip();
  }
  ctx.translate(view.cx, view.cy);
  ctx.rotate(view.rotation);
  ctx.scale(view.scale, view.scale);
  ctx.translate(-ARENA_W / 2, -ARENA_H / 2);
  if (fx && state.shake > 0)
    ctx.translate(
      Math.round(fxRnd(-state.shake, state.shake) * dv('fx.shake')),
      Math.round(fxRnd(-state.shake, state.shake) * dv('fx.shake')),
    );
  if (isX()) {
    xDrawWorld();
  } else if (isHalo()) {
    hDrawWorld();
  } else if (isRobotron()) {
    rDrawWorld();
  } else if (isTilt()) {
    tDrawWorld();
  } else if (isGauntlet()) {
    gDrawWorld();
  } else if (isGeoRoom()) {
    drawGeometryWorld();
  } else {
    ctx.drawImage(floorCanvas, 0, 0);
    drawExtendedFloor();
    for (let i = 0; i < doors.length; i++) drawDoor(doors[i], i);
    for (const d of decals) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ellipse(0, 0, d.size, d.size * 0.55, d.type ? '#14232bbc' : '#1c302e90');
      rect(-6, -1, 4, 3, '#374d46');
      rect(4, 3, 3, 3, '#697665');
      rect(1, -7, 2, 3, '#738779');
      ctx.restore();
    }
    drawCircuitWorld();
    drawPerkEffects();
    drawWarnings();
    for (const item of pickups) upright(item.x, item.y, () => drawPickup(item));
    for (const gift of sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
    const drawables = enemies.filter((e) => !e.dead).map((e) => ({ kind: e.type, unit: e }));
    if (boss) drawables.push({ kind: 'boss', unit: boss });
    if (coop.running) {
      for (const q of coop.players)
        if (q.connected && q.lives > 0 && q.deadT <= 0) drawables.push({ kind: 'player', unit: q });
    } else if (p.deadT <= 0 || state.mode === 'title') drawables.push({ kind: 'player', unit: p });
    drawables.sort((a, b) => cameraDepth(a.unit) - cameraDepth(b.unit));
    for (const d of drawables) {
      if (d.kind === 'boss') {
        drawBoss(d.unit);
        continue;
      }
      upright(d.unit.x, d.unit.y, () => {
        if (d.kind === 'player' && coop.running) coopDrawPlayer(d.unit);
        else drawUnit(d.unit, d.kind);
      });
    }
    drawShots();
    drawExpansionEffects();
    drawEffects();
    if (mouse.active && state.mode === 'play' && !touch.used && p.deadT <= 0) {
      const x = mouse.x,
        y = mouse.y;
      if (x > BOUNDS.l && x < BOUNDS.r && y > BOUNDS.t && y < BOUNDS.b) {
        ctx.globalAlpha = 0.75;
        line(x - 8, y, x - 3, y, C.cyan, 1);
        line(x + 3, y, x + 8, y, C.cyan, 1);
        line(x, y - 8, x, y - 3, C.cyan, 1);
        line(x, y + 3, x, y + 8, C.cyan, 1);
        rect(x - 1, y - 1, 2, 2, '#e8ffe6');
        ctx.globalAlpha = 1;
      }
    }
  }
  drawDamageNumbers();
  ctx.restore();
  adaptiveMarkers();
  drawArenaHUD();
  drawExpansionHUD();
  drawCircuitHUD();
  drawTouch();
  arcadeHUD();
  if (geoPractice && state.mode === 'play') {
    ctx.save();
    ctx.fillStyle = '#83a6c0';
    ctx.font = 'bold 9px "Courier New",monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ROOM TEST / SCORES NOT SAVED', view.cx, view.h - view.safe.b - 14);
    ctx.restore();
  }
  if (fx && state.flash > 0) {
    ctx.globalAlpha = Math.min(0.28, state.flash * 1.4) * dv('fx.flash');
    rect(0, 0, view.w, view.h, '#dfffe6');
    ctx.globalAlpha = 1;
  }
}

let previousLives = -1;
// Keep unchanged HUD values from replacing text nodes on every refresh.
const hudMarkupCache = new WeakMap();
function hudText(target, text) {
  const el = typeof target === 'string' ? $(target) : target,
    value = String(text);
  if (el.textContent !== value) {
    el.textContent = value;
    hudMarkupCache.delete(el);
  }
}
function hudHTML(id, html) {
  const el = $(id);
  if (hudMarkupCache.get(el) !== html) {
    el.innerHTML = html;
    hudMarkupCache.set(el, html);
  }
}
function hudHidden(target, hidden) {
  const el = typeof target === 'string' ? $(target) : target;
  if (el.hidden !== hidden) el.hidden = hidden;
}
function updateHUDLocal(force = false) {
  refreshBonusHUD();
  arcadeHUD();
  hHUD();
  rHUD();
  tHUD();
  gHUD();
  document.body.classList.toggle('theme-perks-off', !startingPerksEnabled());
  document.body.dataset.mode = state.mode;
  document.body.classList.toggle('show-touch-hint', clock < touchHintUntil && state.mode === 'play');
  hudText('compactScore', money(state.score) + (state.mult > 1 ? ' ×' + state.mult : ''));
  const protection = $('compactProtection'),
    power = p.invulnerabilityT || 0,
    entry = p.vehicle?.entryInvulnT || 0;
  hudHidden(protection, state.lives <= 0 || p.deadT > 0 || Math.max(power, entry) <= 0);
  protection.dataset.kind = power > 0 ? 'pickup' : 'vehicle';
  hudText(
    protection,
    (power > 0 ? 'INVULNERABLE' : 'VEHICLE SAFE') +
      ' / ' +
      (Math.ceil((power > 0 ? power : entry) * 10 - 1e-6) / 10).toFixed(1) +
      's',
  );
  hudText('compactLives', state.lives);
  $('compactLives').setAttribute('aria-label', state.lives + ' lives');
  const storedText =
    currentPerk() === 'B' && p.storedWeapon
      ? ' / STORED ' + (isPaint() ? inkWeaponName(p.storedWeapon) : WEAPONS[p.storedWeapon].name)
      : '';
  if (!isHalo() || !p.hGuns || p.vehicle)
    hudText(
      'compactWeapon',
      p.vehicle
        ? VEHICLE_STATS[p.vehicle.type].label + ' / ' + Math.ceil(p.vehicle.ttl) + 's'
        : specialWeaponLabel() + storedText,
    );
  $('exitVehicle').hidden = !p.vehicle;
  $('compactWeapon').style.color = p.vehicle ? C.cyan : WEAPONS[p.weapon].color;
  $('touchPulse').disabled = !canUsePerkAction();
  $('touchPulse').setAttribute(
    'aria-label',
    !startingPerksEnabled()
      ? 'Starting perks are disabled in themed rooms'
      : currentPerk() === 'A'
        ? 'Use stored screen wipe'
        : currentPerk() === 'B'
          ? 'Throw equipped weapon and equip stored weapon'
          : currentPerk() === 'C'
            ? 'Instantly pull in items inside the flash range'
            : STARTING_PERKS[state.perk]?.hint || 'Perk action',
  );
  const demo = state.mode === 'title' || (state.mode === 'help' && howReturn === 'title'),
    score = demo ? 0 : state.score,
    lives = demo ? 3 : state.lives;
  if (force || previousLives !== lives) {
    previousLives = lives;
    $('lives').innerHTML =
      Array.from(
        { length: Math.min(5, Math.max(3, lives)) },
        (_, i) => '<span class="life' + (i >= lives ? ' spent' : '') + '" aria-hidden="true"></span>',
      ).join('') + (lives > 5 ? '<span class="life-extra">+' + (lives - 5) + '</span>' : '');
    hudText('lifeLabel', lives + ' ' + (lives === 1 ? 'LIFE' : 'LIVES'));
  }
  hudText(
    'score',
    '$' +
      String(score)
        .padStart(6, '0')
        .replace(/\B(?=(\d{3})+(?!\d))/g, ','),
  );
  hudText('multiLabel', !demo && state.mult > 1 ? '×' + state.mult + ' CASH' : '');
  const w = demo ? WEAPONS.blaster : WEAPONS[p.weapon];
  if (!isPaint()) {
    hudText('weapon', w.name);
    $('weapon').style.color = w.color;
  }
  hudText('ammo', !demo && p.weapon !== 'blaster' && currentPerk() !== 'D' ? Math.ceil(p.weaponT) + 's' : '∞');
  $('ammo').style.color = w.color;
  $('weaponMeter').style.width =
    (demo || p.weapon === 'blaster' || currentPerk() === 'D'
      ? 100
      : (Math.max(0, p.weaponT) / (p.weaponMax || BASE_WEAPON_SECONDS)) * 100) + '%';
  $('weaponMeter').style.background = w.color;
  const perkStatus = !startingPerksEnabled()
    ? 'STARTING PERKS OFF'
    : currentPerk() === 'A'
      ? 'WIPE ' + state.nukes + '/' + wipeCapacity()
      : currentPerk() === 'B'
        ? p.storedWeapon
          ? 'STORED: ' + (isPaint() ? inkWeaponName(p.storedWeapon) : WEAPONS[p.storedWeapon].name)
          : 'STORED: EMPTY'
        : currentPerk() === 'C'
          ? state.pullCD > 0
            ? 'PULL: ' + state.pullCD.toFixed(1) + 's'
            : 'PULL: READY'
          : currentPerk() === 'D'
            ? 'NO TIME LIMIT'
            : currentPerk() === 'E'
              ? 'SPECIALS ' + (p.weaponSlots?.length || 0) + '/3'
              : currentPerk() === 'F'
                ? 'SPECIALIST / LV ' + specialistLevel()
                : currentPerk() === 'G'
                  ? 'GIFTS ×2'
                  : currentPerk() === 'H'
                    ? p.rollT > 0
                      ? 'ROLL / INVULNERABLE'
                      : p.rollCD > 0
                        ? 'ROLL: ' + p.rollCD.toFixed(1) + 's'
                        : 'ROLL: READY'
                    : 'CHOOSE A PERK';
  hudText('bombsLabel', perkStatus);
  hudText(
    'touchPulse',
    !startingPerksEnabled()
      ? 'PERKS OFF'
      : currentPerk() === 'A'
        ? 'USE WIPE'
        : currentPerk() === 'B'
          ? 'THROW + SWAP'
          : currentPerk() === 'C'
            ? state.pullCD > 0
              ? Math.ceil(state.pullCD) + 's'
              : 'PULL'
            : currentPerk() === 'D'
              ? 'INFINITE'
              : currentPerk() === 'E'
                ? 'TRIPLE'
                : currentPerk() === 'F'
                  ? 'SPECIALIST'
                  : currentPerk() === 'G'
                    ? 'GIFTS ×2'
                    : currentPerk() === 'H'
                      ? p.rollCD > 0
                        ? p.rollCD.toFixed(1) + 's'
                        : 'ROLL'
                      : 'PERK',
  );
  if (room === 'vault') {
    hudText('roundLabel', 'BONUS');
    hudText('round', Math.ceil(state.bonusT) + 's');
  } else if (room === 'boss') {
    hudText('roundLabel', 'GRAND PRIZE');
    hudText('round', 'FINAL');
  } else {
    hudText('roundLabel', 'ROUND');
    hudHTML('round', '0' + (state.round + 1) + '<span style="font-size:11px;color:#77909b"> / MAP</span>');
  }
  $('routePit').className = 'route-segment ' + (room === 'pit' || room === 'zombie' ? 'active' : 'done');
  $('routeVault').className = 'route-segment ' + (room === 'vault' ? 'active' : room === 'boss' ? 'done' : '');
  $('routeBoss').className = 'route-segment ' + (room === 'boss' ? (state.win ? 'done' : 'active') : '');
  hudText('timer', timeString(demo ? 0 : state.t));
  hudText('titleBest', money(best));
  hudText(
    'airLabel',
    state.mode === 'pause' || state.mode === 'help' ? 'PAUSED' : state.mode === 'end' ? 'OFF AIR' : 'ON AIR',
  );
  let caption = state.caption;
  if (state.captionT <= 0) {
    caption =
      state.phase === 'bonus'
        ? 'Grab the cash. Your time is running out.'
        : state.phase === 'boss'
          ? 'Watch the red marks. Grab the guns. Beat the House.'
          : state.phase === 'exit'
            ? 'The green door leads to the vault.'
            : state.phase === 'combat'
              ? 'Keep moving. Collect prizes. Do not get cornered.'
              : state.mode === 'title'
                ? 'The cameras are rolling. Make it worth watching.'
                : state.win
                  ? 'All prizes are fictional. The glory is real.'
                  : 'Stay tuned. The next prize could be yours.';
  }
  hudText('caption', caption);
  $('pauseBtn').disabled = !['play', 'pause'].includes(state.mode);
  if (isPaint()) inkHUD();
}
// Every HUD refresh: the base HUD, co-op team strip, the arcade action button, the Gauntlet class picker,
// the boss hint, and (once roomEditorSetup has run) the room editor bar.
function updateHUD(force = false) {
  updateHUDLocal(force);
  coopUpdateTeam();
  arcadeActionHUD();
  gChoiceUI();
  syncBossHint();
  if (roomEditorOverlayEl) roomEditorHUD();
}
function syncSettings() {
  $('geoGlow').checked = geoGlow;
  document.body.classList.toggle('hide-hud', !showHud);
  $('showHud').checked = showHud;
  $('touchAuto').checked = touchAuto;
  $('autoFullscreen').checked = autoFullscreen;
  document.body.classList.toggle('no-crt', !crt);
  $('crtBtn').setAttribute('aria-pressed', String(crt));
  $('soundBtn').setAttribute('aria-pressed', String(!muted));
  $('soundText').textContent = muted ? 'SOUND OFF' : 'SOUND ON';
  audio.setVolume();
  save();
}
function toggleSound() {
  audio.init();
  muted = !muted;
  syncSettings();
  if (muted) audio.stopVoice();
}
function pauseGameLocal() {
  if (state.mode !== 'play') return;
  refreshBoostPanel();
  $('pauseHeading').textContent = 'BROADCAST PAUSED';
  $('pauseNote').textContent =
    roomDef().name +
    ' · ' +
    (state.phase === 'combat' && state.encounter
      ? (state.encounter.closed ? 'Clear the remaining enemies.' : incomingSeconds() + ' seconds of arrivals left.') +
        ' · '
      : '') +
    (roomDef().clue ? 'Secret: ' + roomDef().clue : roomDef().challenge);
  setMode('pause');
  clearInputs();
  audio.stopVoice();
  setOverlay('pauseOverlay');
  $('resumeBtn').focus({ preventScroll: true });
  updateHUD(true);
}
function resumeGameLocal() {
  if (state.mode !== 'pause') return;
  setMode('play');
  clearInputs();
  audio.init();
  setOverlay(null);
  canvas.focus({ preventScroll: true });
  updateHUD(true);
}
function togglePause() {
  if (state.mode === 'play') pauseGame();
  else if (state.mode === 'pause') resumeGame();
  else if (state.mode === 'map') closeMap();
}
function openHowLocal() {
  howReturn = state.mode;
  focusedBeforeModal = document.activeElement;
  if (state.mode === 'play') clearInputs();
  setMode('help');
  audio.stopVoice();
  setOverlay('howOverlay');
  $('closeHowBtn').focus({ preventScroll: true });
  updateHUD(true);
}
function closeHowLocal() {
  setMode(howReturn);
  setOverlay(howReturn === 'title' ? 'titleOverlay' : howReturn === 'pause' ? 'pauseOverlay' : null);
  if (focusedBeforeModal) focusedBeforeModal.focus({ preventScroll: true });
  updateHUD(true);
}
