function devPersist() {
  try {
    localStorage.setItem(DEV_KEY, JSON.stringify({ version: 1, values: dev.values, presets: dev.presets }));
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
    interval: dv('room.' + id + '.interval', b.interval) / dv('spawn.rate', 1),
  };
}
function devEnemyTune(e) {
  if (!dev.active) return;
  if (!e.devBase) e.devBase = { hp: e.baseHp, speed: e.speed, r: e.r, value: e.value };
  const fraction = e.maxHp ? clamp(e.hp / e.maxHp, 0, 1) : 1,
    base = e.devBase,
    k = 'enemy.' + e.type + '.';
  e.baseHp =
    dv(k + 'hp', base.hp) *
    dv('enemy.hp', 1) *
    (e.type === 'hZealot' ? dv('halo.bossHP', H_SPECS.hZealot[0]) / H_SPECS.hZealot[0] : 1);
  e.hpScale = dev.values['test.healthScale'];
  e.maxHp = e.baseHp * e.hpScale;
  e.hp = Math.max(0.001, e.maxHp * fraction);
  e.speed = dv(k + 'speed', base.speed) * dv('enemy.speed', 1);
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
  p.invulnerabilityMax = INVULNERABILITY_SECONDS;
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
  state.phase = 'boss';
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
    if (['bonus', 'secretBonus'].includes(state.phase)) state.phaseT = 2;
  }
  dev.room = id;
  devUpdateBadge();
}
function devStart(...args) {
  if (state.mode === 'dev' || state.mode === 'devStep') menuUI.practice = null;
  devStartRoom(...args);
  if (state.mode === 'play') enterImmersive();
  if (state.gClassChoice?.active) {
    state.mode = 'classChoice';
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
  resetRun(false);
  state.devTest = true;
  state.mode = 'play';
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
  if (!['exit', 'bonusEnd', 'secretExit', 'victoryExit'].includes(state.phase)) {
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
  state.mode = 'play';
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
  state.mode = 'dev';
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
  state.mode = dev.returnMode;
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
  state.mode = 'devStep';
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
  state.mode = 'play';
  clearInputs();
  try {
    for (let i = 0; i < frames && state.mode === 'play'; i++) update(STEP);
    if (state.mode === 'play') state.mode = back;
    else dev.returnMode = state.mode;
  } finally {
    dev.stepBusy = false;
    setOverlay(state.mode === 'dev' ? 'devOverlay' : state.mode === 'end' ? 'endOverlay' : null);
    $('devDock').hidden = state.mode !== 'devStep';
    updateHUD(true);
    devReadouts();
  }
}
function devAction(action) {
  if (!devSessionAllowed()) {
    devStatus('Dev tools are local only. Leave the online game first.');
    return;
  }
  if (action === 'tourStart') {
    devStartAll();
    return;
  }
  if (action.startsWith('halo-')) {
    hDev(action.slice(5));
    return;
  }
  if (action.startsWith('rob-')) {
    rDev(action.slice(4));
    return;
  }
  if (action.startsWith('tilt-')) {
    tDev(action.slice(5));
    return;
  }
  if (action === 'enable') {
    if (['title', 'end'].includes(dev.returnMode)) {
      devStatus('Choose a room and select Start test.');
      return;
    }
    devActivate();
    devUpdateBadge();
    devStatus('Current run is now a test. No further player records will be saved.');
    devSyncUI();
    return;
  }
  if (!dev.active) {
    devStatus('Start a test, or select Enable on this run first.');
    return;
  }
  const back = state.mode;
  state.mode = 'play';
  try {
    switch (action) {
      case 'loadout':
        devLoadout();
        break;
      case 'restart':
        devEnterRoom(circuit.current);
        devLoadout();
        break;
      case 'jump':
        devEnterRoom(dev.values['test.room']);
        break;
      case 'roomJump':
        devEnterRoom(dev.room);
        break;
      case 'heal':
        state.lives = dev.values['test.lives'];
        state.deathWait = 0;
        p.deadT = 0;
        p.invuln = 2.5;
        p.shield = dev.values['test.shield'];
        break;
      case 'refill':
        if (currentPerk() === 'E') {
          for (const slot of p.weaponSlots || []) slot.t = slot.max = weaponTime(slot.type);
          syncTripleLoadout();
        }
        if (isHalo()) hDev('refill');
        state.nukes = wipeCapacity();
        state.nukeCD = 0;
        state.pullCD = 0;
        p.weaponT = p.weapon === 'blaster' ? 0 : devWeaponTime(p.weapon);
        p.weaponMax = devWeaponTime(p.weapon);
        if (p.storedWeapon) p.storedWeaponT = p.storedWeaponMax = devWeaponTime(p.storedWeapon);
        break;
      case 'clearAttacks':
        enemyBullets = [];
        hazards = [];
        if (isHalo()) hState().grenades = [];
        break;
      case 'clearEnemies':
        enemies = isX()
          ? enemies.filter((e) => X_BOSSES.includes(e.type))
          : isTilt()
            ? enemies.filter((e) => e.type === 'tEngine')
            : isGauntlet()
              ? enemies.filter((e) => ['gGenerator', 'gWarden'].includes(e.type))
              : [];
        buildGrid();
        break;
      case 'endArrivals':
        if (isX()) xData().spawnStopped = true;
        if (isHalo()) {
          hState().spawnStopped = true;
          hState().drops = [];
        }
        if (isRobotron()) rState().spawnStopped = true;
        if (isTilt()) tState().spawnStopped = true;
        if (isGauntlet()) gDev('seals');
        if (state.encounter) {
          state.encounter.closed = true;
          state.encounter.elapsed = state.encounter.duration;
          state.encounter.pending = [];
        }
        break;
      case 'finishRoom':
        if (isX()) {
          xFinish();
          break;
        }
        if (isHalo()) {
          hFinish();
          break;
        }
        if (isRobotron()) {
          rFinish();
          break;
        }
        if (isTilt()) {
          tFinish();
          break;
        }
        if (isGauntlet()) {
          const g = gState();
          g.stage = 'clear';
          g.gate = g.flanks = g.crown = g.bossDead = true;
          enemies = [];
          enemyBullets = [];
          hazards = [];
          clearWave();
          break;
        }
        if (['bonus', 'secretBonus'].includes(state.phase)) finishPrizeRoom();
        else if (circuit.current === 'house' && boss && !boss.dead) {
          const held = dev.values['boss.hold'];
          dev.values['boss.hold'] = false;
          state.phase = 'boss';
          try {
            for (let i = 0; i < 3 && !boss.dead; i++) {
              boss.transitionT = 0;
              damageBoss(boss.maxHp + 1);
            }
          } finally {
            dev.values['boss.hold'] = held;
          }
        } else if (state.phase === 'combat' || state.phase === 'intro') {
          enemies = [];
          if (state.encounter) {
            state.encounter.closed = true;
            state.encounter.pending = [];
          }
          clearWave();
        }
        break;
      case 'unlock': {
        if (!roomDef().secret) {
          devStatus('This room has no secret door.');
          return;
        }
        const r = roomRecord();
        r.secretUnlocked = true;
        state.caption = 'DEV: secret door unlocked.';
        break;
      }
      case 'gift': {
        if (sponsorGifts.length) {
          sponsorGifts[0].lock = 0;
          chooseSponsorGift(sponsorGifts[0]);
        }
        break;
      }
      case 'equip':
        devEquip(dev.weapon);
        break;
      case 'applyEnemies':
        for (const e of enemies) if (!e.dead) devEnemyTune(e);
        buildGrid();
        break;
      case 'applyBoss':
        devBossTune();
        break;
      case 'phase':
        devSetBossPhase(Number(dev.values['boss.startPhase']));
        break;
      case 'spawn': {
        if (isXEnemy({ type: dev.enemy }) && X_ENEMY_THEME[dev.enemy] !== circuit.current) {
          devStatus(X_NAMES[dev.enemy] + ' requires ' + ROOMS[X_ENEMY_THEME[dev.enemy]].name + '.');
          return;
        }
        if (isX() && X_BOSSES.includes(dev.enemy)) {
          xData().ready = 0;
          xAwaken();
          devStatus('Finale selected. Restart the room first if it is already clear.');
          return;
        }
        if (isHEnemy({ type: dev.enemy }) && !isHalo()) {
          devStatus('Halo enemies require RINGFALL.');
          return;
        }
        if (isREnemy({ type: dev.enemy }) && !isRobotron()) {
          devStatus('Robotron enemies require the Robotron room.');
          return;
        }
        if (isTEnemy({ type: dev.enemy }) && !isTilt()) {
          devStatus('Pinball enemies require the TILT room.');
          return;
        }
        if (isGEnemy({ type: dev.enemy }) && !isGauntlet()) {
          devStatus('Dungeon enemies require the Gauntlet room.');
          return;
        }
        if (isGeoEnemy({ type: dev.enemy }) && !isGeoRoom()) {
          devStatus('Geometry enemies need the Geometry room. Select its shortcut in Quick Test.');
          return;
        }
        const count = clamp(Number($('devSpawnCount').value) || 1, 1, 50),
          side = Number($('devSpawnDoor').value);
        let added = 0,
          live = hostileCount();
        for (let i = 0; i < count && live < 200; i++) {
          spawnEnemy(dev.enemy, side < 0 ? i % 4 : side);
          added++;
          live++;
        }
        buildGrid();
        devStatus('Spawned ' + added + ' ' + DEV_NAMES[dev.enemy] + '. Limit: 200 active enemies.');
        return;
      }
      case 'pickup': {
        const type = $('devPickup').value;
        if (
          Object.hasOwn(devGunChoices, type) ||
          [
            'shield',
            'invulnerability',
            'nuke',
            'heart',
            'cash',
            'gold',
            'geom',
            'gFood',
            'gPotion',
            'gKey',
            'gChest',
          ].includes(type)
        )
          spawnPickup(type, clamp(p.x + 70, AX(115), AX(840)), clamp(p.y - 20, AY(125), AY(440)), 120);
        break;
      }
      case 'invulnerability': {
        if (p.deadT > 0 || state.lives <= 0 || state.phase === 'transition') {
          devStatus('Restore the player or finish the transition first.');
          return;
        }
        collect(spawnPickup('invulnerability', p.x, p.y));
        pickups = pickups.filter((i) => !i.collected);
        break;
      }
      case 'clearProtection':
        p.invulnerabilityT = 0;
        p.invuln = 0;
        if (p.vehicle) p.vehicle.entryInvulnT = 0;
        break;
      case 'collect':
        for (const i of pickups.slice()) collect(i);
        pickups = pickups.filter((i) => !i.collected);
        break;
      case 'board': {
        if (isX()) {
          devStatus('These theme rooms use their own movement and room actions.');
          return;
        }
        if (isGeoRoom()) {
          devStatus('Vehicles cannot be boarded in the Geometry room.');
          return;
        }
        const e = spawnEnemy($('devVehicle').value, 0);
        e.x = p.x;
        e.y = p.y;
        e.spawn = 0;
        e.claimable = true;
        boardVehicle(e);
        break;
      }
      case 'burst':
        if (!isGeoRoom()) {
          devStatus('Open the Geometry room to test a neon burst.');
          return;
        }
        geoBurst(
          480,
          280,
          GEO_COLORS[dev.enemy] || '#58dfff',
          24,
          isGeoEnemy({ type: dev.enemy }) ? dev.enemy : 'geoDiamond',
        );
        break;
      case 'bigBurst':
        if (isGeoRoom()) geoBurst(480, 280, '#ff653b', 80, 'geoBlackhole');
        else explode(480, 280, 80);
        break;
      case 'clearEffects':
        tLocal.fx = [];
        tLocal.trails.clear();
        particles = [];
        floaters = [];
        explosions = [];
        decals = [];
        flames = [];
        shotLines = [];
        geo.particles = [];
        geo.waves = [];
        break;
    }
    if (
      dev.returnMode === 'end' &&
      state.lives > 0 &&
      !state.win &&
      ['restart', 'jump', 'roomJump', 'heal', 'loadout'].includes(action)
    )
      dev.returnMode = 'play';
    devStatus('Applied: ' + (DEV_ACTION_NAMES[action] || action) + '.');
  } finally {
    if (state.mode === 'play') state.mode = back;
    devSyncUI();
    devUpdateBadge();
    updateHUD(true);
  }
}
const DEV_ACTION_NAMES = {
  loadout: 'selected loadout',
  restart: 'restart room',
  jump: 'jump to selected room',
  roomJump: 'open room',
  heal: 'restore lives and shield',
  refill: 'refill weapons and abilities',
  clearAttacks: 'clear hostile attacks',
  clearEnemies: 'remove enemies',
  endArrivals: 'end arrivals',
  finishRoom: 'complete room',
  unlock: 'unlock secret door',
  gift: 'take first gift',
  equip: 'equip weapon',
  applyEnemies: 'apply enemy values',
  applyBoss: 'apply boss health',
  phase: 'set boss phase',
  pickup: 'place pickup',
  invulnerability: 'invulnerability pickup',
  clearProtection: 'clear timed protection',
  collect: 'collect all pickups',
  board: 'board vehicle',
  burst: 'neon burst',
  bigBurst: 'large burst',
  clearEffects: 'clear effects',
};
function devFieldHTML(f) {
  const id = 'dev-' + f.key.replaceAll('.', '-'),
    v = dev.values[f.key],
    label = escapeHTML(f.label),
    help = f.help ? '<span class="dev-help">' + escapeHTML(f.help) + '</span>' : '';
  let input =
    f.type === 'check'
      ? '<input type="checkbox" id="' + id + '" data-dev="' + f.key + '" ' + (v ? 'checked' : '') + '>'
      : f.type === 'select'
        ? '<select id="' + id + '" data-dev="' + f.key + '">' + devOptions(f.options, v) + '</select>'
        : '<span class="dev-number"><input id="' +
          id +
          '" data-dev="' +
          f.key +
          '" type="number" inputmode="decimal" min="' +
          f.min +
          '" max="' +
          f.max +
          '" step="any" value="' +
          v +
          '"><span>' +
          escapeHTML(f.unit) +
          '</span></span>';
  return (
    '<div class="dev-field ' +
    (f.type === 'check' ? 'dev-check ' : '') +
    '" data-field="' +
    f.key +
    '"><label for="' +
    id +
    '">' +
    label +
    '<small>' +
    f.when +
    '</small></label>' +
    input +
    help +
    '</div>'
  );
}
function devOptions(options, value) {
  return Object.entries(options)
    .map(
      ([k, v]) =>
        '<option value="' +
        escapeHTML(k) +
        '" ' +
        (k === String(value) ? 'selected' : '') +
        '>' +
        escapeHTML(v) +
        '</option>',
    )
    .join('');
}
function devButton(action, title, cls = '') {
  return '<button class="dev-button ' + cls + '" data-action="' + action + '">' + title + '</button>';
}
function devResetGroup(id) {
  const g = DEV_GROUPS.find((g) => g.id === id);
  if (!g) return;
  for (const f of g.fields) {
    dev.values[f.key] = f.value;
    devApplyLive(f.key);
  }
  devPersist();
  devSyncUI();
  devStatus(g.title + ' settings reset.');
}
function devSelectTab(tab) {
  dev.tab = DEV_TABS[tab] ? tab : 'quick';
  for (const el of document.querySelectorAll('[data-dev-tab]')) {
    const selected = el.dataset.devTab === dev.tab;
    el.setAttribute('aria-selected', String(selected));
    el.tabIndex = selected ? 0 : -1;
  }
  devFilter();
  $('devBody').scrollTop = 0;
  menuDevSync();
}
function devFilter() {
  const query = dev.query.toLowerCase().trim();
  let found = 0;
  for (const section of document.querySelectorAll('[data-dev-panel]'))
    section.hidden = !query && section.dataset.devPanel !== dev.tab;
  for (const g of DEV_GROUPS) {
    const el = $('dev-group-' + g.id);
    let count = 0;
    for (const f of g.fields) {
      const match =
        !query || [f.label, f.key, f.help, g.title, DEV_TABS[g.tab]].join(' ').toLowerCase().includes(query);
      el.querySelector('[data-field="' + f.key + '"]').hidden = !match;
      if (match) count++;
    }
    const entityVisible =
      !g.entity ||
      (g.tab === 'weapons'
        ? g.entity === dev.weapon
        : g.tab === 'enemies'
          ? g.entity === dev.enemy
          : g.entity === dev.room);
    el.hidden = query ? count === 0 : !entityVisible;
    if (query && count) el.open = true;
    if (query || g.tab === dev.tab) found += count;
  }
  for (const el of document.querySelectorAll('.dev-custom')) el.hidden = !!query;
  $('devSearchNote').hidden = !query;
  $('devSearchNote').textContent = found + ' matching settings. Clear the search to show actions.';
}
function devSyncUI() {
  if (!$('devOverlay')) return;
  for (const f of Object.values(DEV_SCHEMA)) {
    const input = $('dev-' + f.key.replaceAll('.', '-'));
    if (f.type === 'check') input.checked = dev.values[f.key];
    else input.value = dev.values[f.key];
    input.closest('.dev-field').classList.toggle('dev-changed', dev.values[f.key] !== f.value);
  }
  $('devEnabled').textContent = dev.active ? 'TEST ACTIVE · RECORDS OFF' : 'TOOLS OFF · NORMAL PLAY IS UNCHANGED';
  $('devChangeCount').textContent = devChanged() + ' changed settings';
  $('devStart').textContent =
    dev.values['test.mode'] === 'all' ? 'PLAY ALL ' + DEV_TOUR_ROUTE.length + ' MAPS' : 'START TEST';
  $('devTourStatus').textContent = devTourLabel();
  const allowed = devSessionAllowed();
  $('devNetworkNote').hidden = allowed;
  $('devNetworkNote').textContent = 'Dev Mode is for local tests only. Leave online co-op to use these controls.';
  for (const el of document.querySelectorAll(
    '#devOverlay [data-action],#devOverlay [data-start],#devOverlay [data-gauntlet],#devOverlay [data-gnt-start],#devStart,#devResume,#devInspect,#devExit',
  ))
    el.disabled =
      !allowed ||
      (!dev.active && ['devResume', 'devInspect', 'devExit'].includes(el.id)) ||
      (dev.returnMode === 'end' && ['devResume', 'devInspect'].includes(el.id));
  for (const el of document.querySelectorAll('#devOverlay [data-dev]')) el.disabled = !allowed;
  $('devEnable').disabled = !allowed || dev.active || ['title', 'end'].includes(dev.returnMode);
  $('devPresetList').innerHTML = devOptions(
    { none: 'Choose a saved preset', ...Object.fromEntries(Object.keys(dev.presets).map((n) => [n, n])) },
    'none',
  );
  devStatus(dev.lastStatus || 'Choose a room. Select Start test.');
  devFilter();
  devReadouts();
  menuDevSync();
}
function devSavePreset() {
  const name = $('devPresetName').value.trim().slice(0, 40);
  if (!name) {
    devStatus('Enter a preset name.');
    return;
  }
  if (!Object.hasOwn(dev.presets, name) && Object.keys(dev.presets).length >= 20) {
    devStatus('The limit is 20 presets. Delete one first.');
    return;
  }
  Object.defineProperty(dev.presets, name, {
    value: { ...dev.values },
    enumerable: true,
    writable: true,
    configurable: true,
  });
  devPersist();
  devSyncUI();
  $('devPresetList').value = name;
  devStatus(
    dev.storageOK
      ? 'Preset saved: ' + name + '.'
      : 'Preset saved for this page only. Browser storage is not available.',
  );
}
function devLoadValues(values, name) {
  dev.values = devClean(values, true);
  devApplyLive('inspect.damageNumbers');
  for (const k of Object.keys(BOOSTS)) devApplyLive('boost.' + k);
  devPersist();
  devSyncUI();
  devStatus(name + ' loaded. Restart a test to apply all values.');
}
function devBuiltIn(id) {
  const next = Object.fromEntries(Object.values(DEV_SCHEMA).map((f) => [f.key, f.value]));
  if (id === 'gauntlet')
    Object.assign(next, {
      'test.room': 'gauntlet',
      'test.weapon': 'blaster',
      'test.lives': 5,
      'gnt.hero': 'warrior',
      'gnt.startStage': 'dungeon',
      'player.god': false,
      'player.infiniteWeapon': false,
    });
  if (id === 'geometry')
    Object.assign(next, {
      'test.room': 'geometry',
      'test.weapon': 'spread',
      'player.god': true,
      'player.infiniteWeapon': true,
    });
  if (id === 'boss')
    Object.assign(next, {
      'test.room': 'house',
      'test.weapon': 'blaster',
      'player.god': true,
      'boss.hold': true,
      'boss.adds': false,
    });
  if (id === 'weapon')
    Object.assign(next, {
      'test.room': 'cross',
      'test.weapon': 'minigun',
      'player.god': true,
      'player.infiniteWeapon': true,
      'spawn.stop': true,
      'enemy.fire': false,
      'inspect.stats': true,
      'inspect.health': true,
    });
  if (id === 'stress')
    Object.assign(next, {
      'test.room': 'geometry',
      'player.god': true,
      'player.infiniteWeapon': true,
      'spawn.freezeClock': true,
      'spawn.rate': 3,
      'room.geometry.cap': 150,
      'room.geometry.low': 100,
      'room.geometry.high': 150,
      'room.geometry.burst': 12,
    });
  devLoadValues(
    next,
    {
      gauntlet: 'Gauntlet dungeon preset',
      geometry: 'Wars of Geometry effects preset',
      boss: 'Boss patterns preset',
      weapon: 'Weapon test preset',
      stress: 'Busy arena preset',
    }[id] || 'Default settings',
  );
}
function devDownload(name, value) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
