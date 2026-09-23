function renderScene() {
  adaptiveLayout();
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.globalAlpha = 1;
  drawSurround();
  if (world.state.entrance?.active) {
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
  if (settings.fx && world.state.shake > 0)
    ctx.translate(
      Math.round(fxRnd(-world.state.shake, world.state.shake) * dv('fx.shake')),
      Math.round(fxRnd(-world.state.shake, world.state.shake) * dv('fx.shake')),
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
    for (const d of world.decals) {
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
    for (const item of world.pickups) upright(item.x, item.y, () => drawPickup(item));
    for (const gift of world.sponsorGifts) upright(gift.x, gift.y, () => drawSponsorGift(gift));
    const drawables = world.enemies.filter((e) => !e.dead).map((e) => ({ kind: e.type, unit: e }));
    if (world.boss) drawables.push({ kind: 'boss', unit: world.boss });
    if (coop.running) {
      for (const q of coop.players)
        if (q.connected && q.lives > 0 && q.deadT <= 0) drawables.push({ kind: 'player', unit: q });
    } else if (world.p.deadT <= 0 || world.state.mode === 'title') drawables.push({ kind: 'player', unit: world.p });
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
    if (mouse.active && world.state.mode === 'play' && !touch.used && world.p.deadT <= 0) {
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
  if (world.geoPractice && world.state.mode === 'play') {
    ctx.save();
    ctx.fillStyle = '#83a6c0';
    ctx.font = 'bold 9px "Courier New",monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ROOM TEST / SCORES NOT SAVED', view.cx, view.h - view.safe.b - 14);
    ctx.restore();
  }
  if (settings.fx && world.state.flash > 0) {
    ctx.globalAlpha = Math.min(0.28, world.state.flash * 1.4) * dv('fx.flash');
    rect(0, 0, view.w, view.h, '#dfffe6');
    ctx.globalAlpha = 1;
  }
}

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
function updateHUDLocal(force = false, pl = world.p) {
  refreshBonusHUD(pl);
  arcadeHUD(pl);
  hHUD();
  rHUD();
  tHUD();
  gHUD();
  document.body.classList.toggle('theme-perks-off', !startingPerksEnabled());
  document.body.dataset.mode = world.state.mode;
  document.body.classList.toggle('show-touch-hint', pres.clock < pres.touchHintUntil && world.state.mode === 'play');
  hudText('compactScore', money(world.state.score) + (world.state.mult > 1 ? ' ×' + world.state.mult : ''));
  const protection = $('compactProtection'),
    power = pl.invulnerabilityT || 0,
    entry = pl.vehicle?.entryInvulnT || 0;
  hudHidden(protection, pl.lives <= 0 || pl.deadT > 0 || Math.max(power, entry) <= 0);
  protection.dataset.kind = power > 0 ? 'pickup' : 'vehicle';
  hudText(
    protection,
    (power > 0 ? 'INVULNERABLE' : 'VEHICLE SAFE') +
      ' / ' +
      (Math.ceil((power > 0 ? power : entry) * 10 - 1e-6) / 10).toFixed(1) +
      's',
  );
  hudText('compactLives', pl.lives);
  $('compactLives').setAttribute('aria-label', pl.lives + ' lives');
  const storedText =
    currentPerk(pl) === 'B' && pl.storedWeapon
      ? ' / STORED ' + (isPaint() ? inkWeaponName(pl.storedWeapon) : WEAPONS[pl.storedWeapon].name)
      : '';
  if (!isHalo() || !pl.hGuns || pl.vehicle)
    hudText(
      'compactWeapon',
      pl.vehicle
        ? VEHICLE_STATS[pl.vehicle.type].label + ' / ' + Math.ceil(pl.vehicle.ttl) + 's'
        : specialWeaponLabel(pl) + storedText,
    );
  $('exitVehicle').hidden = !pl.vehicle;
  $('compactWeapon').style.color = pl.vehicle ? C.cyan : WEAPONS[pl.weapon].color;
  $('touchPulse').disabled = !canUsePerkAction(pl);
  $('touchPulse').setAttribute(
    'aria-label',
    !startingPerksEnabled()
      ? 'Starting perks are disabled in themed rooms'
      : currentPerk(pl) === 'A'
        ? 'Use stored screen wipe'
        : currentPerk(pl) === 'B'
          ? 'Throw equipped weapon and equip stored weapon'
          : currentPerk(pl) === 'C'
            ? 'Instantly pull in items inside the flash range'
            : STARTING_PERKS[pl.perk]?.hint || 'Perk action',
  );
  const demo = world.state.mode === 'title' || (world.state.mode === 'help' && pres.howReturn === 'title'),
    score = demo ? 0 : world.state.score,
    lives = demo ? 3 : pl.lives;
  if (force || pres.previousLives !== lives) {
    pres.previousLives = lives;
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
  hudText('multiLabel', !demo && world.state.mult > 1 ? '×' + world.state.mult + ' CASH' : '');
  const w = demo ? WEAPONS.blaster : WEAPONS[pl.weapon];
  if (!isPaint()) {
    hudText('weapon', w.name);
    $('weapon').style.color = w.color;
  }
  hudText('ammo', !demo && pl.weapon !== 'blaster' && currentPerk(pl) !== 'D' ? Math.ceil(pl.weaponT) + 's' : '∞');
  $('ammo').style.color = w.color;
  $('weaponMeter').style.width =
    (demo || pl.weapon === 'blaster' || currentPerk(pl) === 'D'
      ? 100
      : (Math.max(0, pl.weaponT) / (pl.weaponMax || BASE_WEAPON_SECONDS)) * 100) + '%';
  $('weaponMeter').style.background = w.color;
  const perkStatus = !startingPerksEnabled()
    ? 'STARTING PERKS OFF'
    : currentPerk(pl) === 'A'
      ? 'WIPE ' + pl.nukes + '/' + wipeCapacity(pl)
      : currentPerk(pl) === 'B'
        ? pl.storedWeapon
          ? 'STORED: ' + (isPaint() ? inkWeaponName(pl.storedWeapon) : WEAPONS[pl.storedWeapon].name)
          : 'STORED: EMPTY'
        : currentPerk(pl) === 'C'
          ? pl.pullCD > 0
            ? 'PULL: ' + pl.pullCD.toFixed(1) + 's'
            : 'PULL: READY'
          : currentPerk(pl) === 'D'
            ? 'NO TIME LIMIT'
            : currentPerk(pl) === 'E'
              ? 'SPECIALS ' + (pl.weaponSlots?.length || 0) + '/3'
              : currentPerk(pl) === 'F'
                ? 'SPECIALIST / LV ' + specialistLevel(pl)
                : currentPerk(pl) === 'G'
                  ? 'GIFTS ×2'
                  : currentPerk(pl) === 'H'
                    ? pl.rollT > 0
                      ? 'ROLL / INVULNERABLE'
                      : pl.rollCD > 0
                        ? 'ROLL: ' + pl.rollCD.toFixed(1) + 's'
                        : 'ROLL: READY'
                    : 'CHOOSE A PERK';
  hudText('bombsLabel', perkStatus);
  hudText(
    'touchPulse',
    !startingPerksEnabled()
      ? 'PERKS OFF'
      : currentPerk(pl) === 'A'
        ? 'USE WIPE'
        : currentPerk(pl) === 'B'
          ? 'THROW + SWAP'
          : currentPerk(pl) === 'C'
            ? pl.pullCD > 0
              ? Math.ceil(pl.pullCD) + 's'
              : 'PULL'
            : currentPerk(pl) === 'D'
              ? 'INFINITE'
              : currentPerk(pl) === 'E'
                ? 'TRIPLE'
                : currentPerk(pl) === 'F'
                  ? 'SPECIALIST'
                  : currentPerk(pl) === 'G'
                    ? 'GIFTS ×2'
                    : currentPerk(pl) === 'H'
                      ? pl.rollCD > 0
                        ? pl.rollCD.toFixed(1) + 's'
                        : 'ROLL'
                      : 'PERK',
  );
  if (world.room === 'vault') {
    hudText('roundLabel', 'BONUS');
    hudText('round', Math.ceil(world.state.bonusT) + 's');
  } else if (world.room === 'boss') {
    hudText('roundLabel', 'GRAND PRIZE');
    hudText('round', 'FINAL');
  } else {
    hudText('roundLabel', 'ROUND');
    hudHTML('round', '0' + (world.state.round + 1) + '<span style="font-size:11px;color:#77909b"> / MAP</span>');
  }
  $('routePit').className = 'route-segment ' + (world.room === 'pit' || world.room === 'zombie' ? 'active' : 'done');
  $('routeVault').className =
    'route-segment ' + (world.room === 'vault' ? 'active' : world.room === 'boss' ? 'done' : '');
  $('routeBoss').className = 'route-segment ' + (world.room === 'boss' ? (world.state.win ? 'done' : 'active') : '');
  hudText('timer', timeString(demo ? 0 : world.state.t));
  hudText('titleBest', money(settings.best));
  hudText(
    'airLabel',
    world.state.mode === 'pause' || world.state.mode === 'help'
      ? 'PAUSED'
      : world.state.mode === 'end'
        ? 'OFF AIR'
        : 'ON AIR',
  );
  let caption = world.state.caption;
  if (world.state.captionT <= 0) {
    caption =
      world.state.phase === 'bonus'
        ? 'Grab the cash. Your time is running out.'
        : world.state.phase === 'boss'
          ? 'Watch the red marks. Grab the guns. Beat the House.'
          : world.state.phase === 'exit'
            ? 'The green door leads to the vault.'
            : world.state.phase === 'combat'
              ? 'Keep moving. Collect prizes. Do not get cornered.'
              : world.state.mode === 'title'
                ? 'The cameras are rolling. Make it worth watching.'
                : world.state.win
                  ? 'All prizes are fictional. The glory is real.'
                  : 'Stay tuned. The next prize could be yours.';
  }
  hudText('caption', caption);
  $('pauseBtn').disabled = !['play', 'pause'].includes(world.state.mode);
  if (isPaint()) inkHUD(pl);
}
// Every HUD refresh: the base HUD, co-op team strip, the arcade action button, the Gauntlet class picker,
// the boss hint, and (once roomEditorSetup has run) the room editor bar.
function updateHUD(force = false, pl = world.p) {
  updateHUDLocal(force, pl);
  coopUpdateTeam(pl);
  arcadeActionHUD(pl);
  gChoiceUI(pl);
  syncBossHint(pl);
  if (pres.roomEditorOverlayEl) roomEditorHUD();
}
function syncSettings() {
  $('geoGlow').checked = settings.geoGlow;
  document.body.classList.toggle('hide-hud', !settings.showHud);
  $('showHud').checked = settings.showHud;
  $('touchAuto').checked = settings.touchAuto;
  $('autoFullscreen').checked = settings.autoFullscreen;
  document.body.classList.toggle('no-crt', !settings.crt);
  $('crtBtn').setAttribute('aria-pressed', String(settings.crt));
  $('soundBtn').setAttribute('aria-pressed', String(!settings.muted));
  $('soundText').textContent = settings.muted ? 'SOUND OFF' : 'SOUND ON';
  audio.setVolume();
  save();
}
function toggleSound() {
  audio.init();
  settings.muted = !settings.muted;
  syncSettings();
  if (settings.muted) audio.stopVoice();
}
function pauseGameLocal() {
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
function resumeGameLocal() {
  if (world.state.mode !== 'pause') return;
  setMode('play');
  clearInputs();
  audio.init();
  setOverlay(null);
  canvas.focus({ preventScroll: true });
  updateHUD(true);
}
function togglePause() {
  if (world.state.mode === 'play') pauseGame();
  else if (world.state.mode === 'pause') resumeGame();
  else if (world.state.mode === 'map') closeMap();
}
function openHowLocal() {
  pres.howReturn = world.state.mode;
  pres.focusedBeforeModal = document.activeElement;
  if (world.state.mode === 'play') clearInputs();
  setMode('help');
  audio.stopVoice();
  setOverlay('howOverlay');
  $('closeHowBtn').focus({ preventScroll: true });
  updateHUD(true);
}
function closeHowLocal() {
  setMode(pres.howReturn);
  setOverlay(pres.howReturn === 'title' ? 'titleOverlay' : pres.howReturn === 'pause' ? 'pauseOverlay' : null);
  if (pres.focusedBeforeModal) pres.focusedBeforeModal.focus({ preventScroll: true });
  updateHUD(true);
}
