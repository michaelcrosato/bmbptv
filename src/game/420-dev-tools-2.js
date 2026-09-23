function devPersist() {
  try {
    // WHY: only changed values are saved, so a later change to a default still reaches Dev Mode.
    const values = Object.fromEntries(
      Object.values(DEV_SCHEMA)
        .filter((f) => dev.values[f.key] !== f.value)
        .map((f) => [f.key, dev.values[f.key]]),
    );
    localStorage.setItem(STORAGE.dev, JSON.stringify({ version: 2, values, presets: dev.presets }));
    dev.storageOK = true;
  } catch {
    dev.storageOK = false;
  }
}
function devStatus(text) {
  dev.lastStatus = text;
  const el = $('devStatus');
  if (el) el.textContent = text;
}
function devChanged() {
  return Object.values(DEV_SCHEMA).filter((f) => dev.values[f.key] !== f.value).length;
}
function devSessionAllowed() {
  return coop.role === 'solo' && !coop.running && !coop.starting;
}
function devActivate() {
  if (!devSessionAllowed()) return false;
  if (!dev.active) {
    recordCheckpoint();
    records.run = null;
    if (p) p.record = null;
    dev.active = true;
    geoPractice = false;
    $('geoExitPractice').hidden = true;
  }
  if (state) state.devTest = true;
  return true;
}
function devDisable() {
  dev.active = false;
  dev.tour = null;
  floaters = floaters.filter((f) => !f.damage);
  records.run = null;
  if (p) p.record = null;
  for (const id of ['devDock', 'devBadge', 'devInspectBar', 'devDiagnostics']) $(id)?.setAttribute('hidden', '');
}
function devProfile(id) {
  const b = roomSpawnProfile(id);
  if (!dev.active) return b;
  const cap = dv('room.' + id + '.cap', b.cap),
    low = Math.min(cap, dv('room.' + id + '.low', b.target[0])),
    high = Math.min(cap, dv('room.' + id + '.high', b.target[1]));
  return {
    seconds: dv('room.' + id + '.seconds', b.seconds),
    target: [low, Math.max(low, high)],
    cap,
    burst: Math.min(cap, dv('room.' + id + '.burst', b.burst)),
    interval: dv('room.' + id + '.interval', b.interval) / dv('spawn.rate'),
  };
}
function devEnemyTune(e) {
  if (!dev.active) return;
  if (!e.devBase)
    e.devBase = {
      hp: e.baseHp,
      speed: e.speed,
      r: e.r,
      value: e.value,
      // The spawn's random speed offset, kept on top of the dev panel's base speed.
      jitter: e.speed - (ENEMY_SPECS[e.type]?.[1] ?? e.speed),
    };
  const fraction = e.maxHp ? clamp(e.hp / e.maxHp, 0, 1) : 1,
    base = e.devBase,
    k = 'enemy.' + e.type + '.';
  e.baseHp =
    dv(k + 'hp', base.hp) *
    dv('enemy.hp') *
    (e.type === 'hZealot' ? dv('halo.bossHP', H_SPECS.hZealot[0]) / H_SPECS.hZealot[0] : 1);
  e.hpScale = dev.values['test.healthScale'];
  e.maxHp = e.baseHp * e.hpScale;
  e.hp = Math.max(0.001, e.maxHp * fraction);
  e.speed = Math.max(0, dv(k + 'speed', base.speed - base.jitter) + base.jitter) * dv('enemy.speed');
  e.r = dv(k + 'radius', base.r);
  e.value = dv(k + 'value', base.value);
}
function devBossTune() {
  if (!boss || !dev.active) return;
  const ratio = boss.hp / boss.maxHp;
  boss.baseHp = dev.values['boss.hp'];
  boss.hpScale = dev.values['test.healthScale'];
  boss.maxHp = boss.baseHp * boss.hpScale;
  boss.hp = Math.max(0.001, boss.maxHp * ratio);
}
function devWeaponTime(type = p?.weapon, q = p) {
  return weaponDurationValue(type, q);
}
function devApplyLive(key) {
  if (key === 'inspect.damageNumbers' && !dev.values[key]) floaters = floaters.filter((f) => !f.damage);
  if (!dev.active) return;
  if (key === 'fx.cap') geo.particles.splice(0, Math.max(0, geo.particles.length - dev.values[key]));
  if (key?.startsWith('boost.')) state.boosts[key.slice(6)] = dev.values[key];
  state.nukes = Math.min(state.nukes, wipeCapacity());
  if (key === 'enemy.fire' && !dev.values[key]) {
    for (const e of enemies) {
      e.lock = false;
      e.tell = 0;
    }
  }
  updateHUD(true);
  devReadouts();
  devUpdateBadge();
}
function devLoadout() {
  if (!dev.active) return;
  p.vehicle = null;
  p.r = 10;
  p.deadT = 0;
  state.deathWait = 0;
  state.lives = dev.values['test.lives'];
  p.shield = dev.values['test.shield'];
  p.invulnerabilityT = 0;
  p.invulnerabilityMax = TUNING['pickup.invulnerabilitySeconds'];
  p.invuln = dev.values['test.skipIntro'] ? 0 : 2.5;
  state.perk = dev.values['test.perk'];
  state.nukes = currentPerk() === 'A' ? wipeCapacity() : 0;
  state.nukeCD = 0;
  state.pullCD = 0;
  state.pullT = 0;
  for (const k of Object.keys(BOOSTS)) state.boosts[k] = dev.values['boost.' + k];
  devEquip(dev.values['test.weapon']);
  if (currentPerk() === 'E')
    for (const key of ['test.stored', 'test.third'])
      if (dev.values[key] !== 'none') pickupSpecialWeapon(dev.values[key]);
  if (currentPerk() === 'F') p.weaponLevel = Math.round(dev.values['test.weaponLevel']);
  p.storedWeapon = currentPerk() === 'B' && dev.values['test.stored'] !== 'none' ? dev.values['test.stored'] : null;
  p.storedWeaponMax = p.storedWeapon ? devWeaponTime(p.storedWeapon) : 0;
  p.storedWeaponT = p.storedWeaponMax;
  if (isGauntlet()) {
    gSetHero(p, dev.values['gnt.hero'], true);
    p.gPotions = Math.min(dev.values['gnt.startPotions'], dev.values['gnt.potionCap']);
    p.gPotionCD = 0;
  }
  if (isHalo()) {
    hPlayerInit(p, true);
    if (currentPerk() === 'F') for (const gun of p.hGuns) gun.level = Math.round(dev.values['test.weaponLevel']);
  }
  updateHUD(true);
}
function devEquip(type) {
  if (!dev.active || !WEAPONS[type]) return;
  resetWeaponInventory(type);
  updateHUD(true);
}
function devSetBossPhase(phase) {
  if (!dev.active || !boss || boss.dead) return false;
  phase = clamp(Math.round(phase), 1, 3);
  const b = boss;
  b.phase = phase;
  b.hp = (b.maxHp * (4 - phase)) / 3;
  b.y = 178;
  b.x = 480;
  b.t = 0;
  b.phaseT = 0;
  b.combatT = 0;
  b.transitionT = 0;
  b.tell = b.charge = b.recovery = b.volleyTell = b.coreTell = 0;
  b.shotT = 0.8;
  b.ringT = 1.5;
  b.mortarT = 2.8;
  b.chargeT = 3.8;
  b.addsT = 9;
  b.aimLocks = [];
  b.sweepAngle = 0;
  b.damageFxT = 0;
  setPhase('boss');
  state.phaseT = 0;
  state.banner = null;
  enemyBullets = [];
  hazards = [];
  return true;
}
function devEnterRoom(id, clean = true) {
  if (!dev.active || !Object.hasOwn(devRoomChoices, id)) return;
  if (clean) {
    delete circuit.records[id];
    if (SECRETS[id]) {
      roomRecord(SECRETS[id].parent).cleared = true;
      roomRecord(SECRETS[id].parent).gift = true;
      roomRecord(SECRETS[id].parent).secretUnlocked = true;
    }
  }
  circuit.travel = null;
  state.transitionTo = null;
  state.win = false;
  state.deathWait = 0;
  state.freeze = 0;
  state.exitIdle = null;
  enterCircuitRoom(id, Number(dev.values['test.entry']));
  if (id === 'house') {
    devBossTune();
    if (dev.values['test.skipIntro'] || dev.values['boss.startPhase'] !== '1')
      devSetBossPhase(Number(dev.values['boss.startPhase']));
  }
  if (dev.values['test.skipIntro']) {
    state.banner = null;
    if (PRIZE_PHASES.includes(state.phase)) state.phaseT = 2;
  }
  dev.room = id;
  devUpdateBadge();
}
function devStart(...args) {
  if (state.mode === 'dev' || state.mode === 'devStep') menuUI.practice = null;
  devStartRoom(...args);
  if (state.mode === 'play') enterImmersive();
  if (state.gClassChoice?.active) {
    setMode('classChoice');
    setOverlay('gClassOverlay');
    gChoiceUI();
  }
}
function devStartRoom(id = dev.values['test.room'], phase = null, all = false) {
  if (!devSessionAllowed()) {
    devStatus('Leave online co-op before you start a local test.');
    return;
  }
  if (!Object.hasOwn(devRoomChoices, id)) return;
  roomEditorEndSession();
  dev.tour = null;
  if (all) menuUI.practice = null;
  if (phase !== null) dev.values['boss.startPhase'] = String(phase);
  dev.values['test.room'] = id;
  devPersist();
  devActivate();
  clearInterval(perkTimer);
  perkTimer = 0;
  audio.init();
  audio.resetVoice();
  flightStart('dev', { id, all });
  resetRun(false);
  state.devTest = true;
  setMode('play');
  state.perk = dev.values['test.perk'];
  if (all) dev.tour = { active: true, index: 0, wait: null, finished: false };
  devEnterRoom(id);
  circuit.path = [id];
  circuit.edges = [];
  devLoadout();
  audio.stopVoice();
  dev.returnMode = 'play';
  setOverlay(null);
  $('devDock').hidden = true;
  clearInputs();
  canvas.focus({ preventScroll: true });
  touchHintUntil = clock + 4;
  updateHUD(true);
  devUpdateBadge();
}
function devStartAll() {
  devStart(DEV_TOUR_ROUTE[0], null, true);
}
function devTourNextId() {
  return DEV_TOUR_ROUTE[(dev.tour?.index ?? -1) + 1] || 'finish';
}
function devTourEntered(id) {
  const index = DEV_TOUR_ROUTE.indexOf(id);
  if (index < 0) return;
  dev.tour.index = index;
  dev.tour.wait = null;
  if (dev.values['tour.refill']) devLoadout();
}
function devTourNext() {
  if (!dev.active || !dev.tour?.active || !devSessionAllowed() || !['play', 'devStep'].includes(state.mode)) return;
  const next = devTourNextId();
  if (next === 'finish') {
    dev.tour.active = false;
    dev.tour.finished = true;
    endRun(true);
    return;
  }
  devEnterRoom(next);
  clearInputs();
  devReadouts();
  devUpdateBadge();
}
function devTourStep(dt) {
  if (
    !dev.active ||
    !dev.tour?.active ||
    !devSessionAllowed() ||
    state.mode !== 'play' ||
    dev.stepBusy ||
    arcadeInputBlocked() ||
    state.gClassChoice?.active ||
    p.deadT > 0 ||
    state.lives <= 0 ||
    state.deathWait > 0
  )
    return;
  if (!EXIT_PHASES.includes(state.phase)) {
    dev.tour.wait = null;
    return;
  }
  if (dev.tour.wait === null) dev.tour.wait = dev.values['tour.delay'];
  dev.tour.wait = Math.max(0, dev.tour.wait - dt);
  if (dev.tour.wait === 0) devTourNext();
}
function devTourLabel() {
  if (!dev.tour) return 'Single room';
  const next = devTourNextId();
  return (
    (dev.tour.finished ? 'Tour finished' : 'Map ' + (dev.tour.index + 1) + ' / ' + DEV_TOUR_ROUTE.length) +
    ' · ' +
    roomDef().short +
    (dev.tour.wait !== null ? ' · next in ' + dev.tour.wait.toFixed(1) + ' s' : '') +
    (dev.tour.active ? ' · ' + (next === 'finish' ? 'Finish next' : 'Next: ' + roomDef(next).short) : '')
  );
}
function devResume() {
  if (!dev.active) return;
  if (state.mode === 'end' || dev.returnMode === 'end' || state.lives <= 0) {
    devStatus('Start a new test to continue.');
    return;
  }
  setMode('play');
  setOverlay(null);
  $('devDock').hidden = true;
  clearInputs();
  audio.init();
  canvas.focus({ preventScroll: true });
  devUpdateBadge();
}
function devExit() {
  if (!devSessionAllowed()) return;
  roomEditorEndSession();
  devDisable();
  geoPractice = false;
  clearInterval(perkTimer);
  perkTimer = 0;
  audio.stopVoice();
  resetRun(true);
  setOverlay('titleOverlay');
  $('startBtn').focus({ preventScroll: true });
  updateHUD(true);
  devUpdateBadge();
}
function devOpen() {
  if (!state || !['title', 'play', 'pause', 'end', 'devStep', 'dev'].includes(state.mode)) return;
  if (state.mode === 'dev') {
    devClose();
    return;
  }
  dev.returnMode = state.mode;
  dev.focus = document.activeElement;
  setMode('dev');
  clearInputs();
  audio.stopVoice();
  setOverlay('devOverlay');
  $('devDock').hidden = true;
  devSyncUI();
  devSelectTab(dev.tab);
  $('devClose').focus({ preventScroll: true });
}
function devClose() {
  if (state.mode !== 'dev') return;
  setMode(dev.returnMode);
  setOverlay({ title: 'titleOverlay', pause: 'pauseOverlay', end: 'endOverlay', devStep: null }[state.mode] || null);
  $('devDock').hidden = state.mode !== 'devStep';
  clearInputs();
  (dev.focus?.isConnected ? dev.focus : canvas).focus({ preventScroll: true });
  updateHUD(true);
  devUpdateBadge();
}
function devInspect() {
  if (!dev.active) {
    devStatus('Start a test first.');
    return;
  }
  if (state.mode === 'end' || dev.returnMode === 'end' || state.lives <= 0) {
    devStatus('Start a new test to inspect it.');
    return;
  }
  setMode('devStep');
  dev.returnMode = 'devStep';
  setOverlay(null);
  $('devDock').hidden = false;
  clearInputs();
  audio.stopVoice();
  $('devStepOne').focus({ preventScroll: true });
  devUpdateBadge();
}
function devAdvance(frames) {
  if (!dev.active || dev.stepBusy || !['dev', 'devStep'].includes(state.mode)) return;
  dev.stepBusy = true;
  const back = state.mode;
  setMode('play');
  clearInputs();
  try {
    for (let i = 0; i < frames && state.mode === 'play'; i++) update(STEP);
    if (state.mode === 'play') setMode(back);
    else dev.returnMode = state.mode;
  } finally {
    dev.stepBusy = false;
    setOverlay(state.mode === 'dev' ? 'devOverlay' : state.mode === 'end' ? 'endOverlay' : null);
    $('devDock').hidden = state.mode !== 'devStep';
    updateHUD(true);
    devReadouts();
  }
}
