function spawnEnemy(type = 'grunt', door = 0, demo = false, placement = null) {
  const d = doors[door],
    offset = rnd(-25, 25),
    vertical = door % 2 === 0;
  const specs = ENEMY_SPECS;
  const [baseHp, speed, r, value] = specs[type] || specs.grunt,
    hpScale = demo ? 1 : coopHealthScale(),
    hp = baseHp * hpScale;
  const e = {
    baseHp,
    hpScale,
    id: ++uid,
    type,
    x: d.sx + (vertical ? offset : 0),
    y: d.sy + (vertical ? 0 : offset),
    hp,
    maxHp: hp,
    speed: speed + rnd(-6, 6),
    r,
    value,
    walk: rnd(0, 10),
    hit: 0,
    shootT: rnd(1.2, 2.1),
    tell: 0,
    aim: 0,
    heading: 0,
    dead: false,
    spawn: 0.55,
    seed: rnd(0, TAU),
    mineT: -1,
    burnT: 0,
    burnTick: 0,
    burnDmg: 0,
    claimRolled: false,
    claimable: false,
    claimT: 0,
    credited: false,
    ramT: 0,
  };
  if (placement) {
    e.x = placement.x;
    e.y = placement.y;
    e.spawn = 0;
  }
  if (isXEnemy(e)) xInitEnemy(e);
  e.heading = placement ? (placement.facing * Math.PI) / 180 : Math.atan2(AY(280) - e.y, AX(480) - e.x);
  e.aim = e.heading;
  if (isGeoEnemy(e)) initGeoEnemy(e, door);
  if (isGEnemy(e)) gInitEnemy(e);
  if (isTEnemy(e)) tInitEnemy(e);
  if (isREnemy(e)) rInitEnemy(e);
  if (isHEnemy(e)) hInitEnemy(e);
  if (demo) {
    e.x = rnd(105, 855);
    e.y = rnd(100, 450);
    if (Math.hypot(e.x - p.x, e.y - p.y) < 90) e.y = 130;
  }
  enemies.push(e);
  if (!placement) {
    d.timer = 0.8;
    d.warn = 0.35;
  }
  if (!demo && state.mode === 'play' && VEHICLE_TYPES.includes(type) && !state.introduced[type]) {
    state.introduced[type] = true;
    const voice = type === 'tank' ? 'tankline' : type;
    hostLine(voice, true);
  }
  devEnemyTune(e);
  roomEditorTrace(e, placement ? null : door);
  return e;
}
function startWave(n) {
  const cfg = roomDef(),
    plan = roomSpawnPlan();
  sponsorGifts = [];
  state.giftChosen = false;
  state.phase = 'combat';
  state.phaseT = 0;
  state.round = n;
  state.spawned = 0;
  startEncounter(circuit.current);
  state.supplyT = 2.5;
  state.waveDrop = false;
  state.lastCount = 4;
  state.chain = 0;
  state.chainT = 0;
  state.mult = 1;
  enemies = enemies.filter((e) => !e.dead && !e.claimable);
  makeFloor(cfg.theme);
  paintRoomFloor();
  const voice = ['dead', 'coldstore', 'coldfeed'].includes(circuit.current) ? 'deadAir' : 'wave';
  announce(
    cfg.name,
    cfg.challenge,
    voice,
    3,
    SECRETS[circuit.current]
      ? 'SECRET ROOM / ' + cfg.spawn.toUpperCase()
      : cfg.secret
        ? 'SECRET: ' + cfg.clue.toUpperCase()
        : 'NEON GRID / 75 SECONDS / Q FOR MAP',
  );
  if (cfg.gun) {
    spawnPickup(cfg.gun, clamp(p.x + 65, 140, 820), clamp(p.y - 45, 125, 430), 45);
  }
  audio.play('go');
  doors.forEach((d, i) => {
    d.warn = plan?.mode !== 'schedule' && (cfg.pattern || []).includes(i) ? 1.5 : 0;
  });
  if (plan?.initialEnemies?.length) {
    for (const placed of plan.initialEnemies) {
      spawnEnemy(placed.type, 0, false, placed);
      state.spawned++;
    }
    state.encounter.initialCount = plan.initialEnemies.length;
  }
  if (plan?.mode === 'layout')
    doors.forEach((d) => {
      d.warn = 0;
    });
}
function clearWave() {
  const rec = roomRecord();
  if (rec.cleared) return;
  state.phase = 'intermission';
  state.phaseT = 0;
  enemyBullets = [];
  bullets = [];
  flames = [];
  shotLines = [];
  hazards = [];
  const cfg = roomDef(),
    bonus = (cfg.tier || ROOMS[cfg.parent].tier) * 2500;
  addScore(bonus);
  finishRoom();
  state.giftChosen = false;
  announce(
    'ROOM CLEAR / ' + money(bonus),
    'Choose one floating gift. Then leave through an open door.',
    '',
    3,
    'PICK ONE / WALK TO AN EXIT',
  );
  hostLine(pickHost('gifts'), true);
  audio.play('clear');
  for (let i = 0; i < 4; i++)
    spawnPickup(
      i === 0 ? 'tv' : i % 2 ? 'cash' : 'gold',
      clamp(p.x + rnd(-100, 100), AX(140), AX(820)),
      clamp(p.y + rnd(-70, 70), AY(125), AY(425)),
      45,
    );
  offerSponsorGifts();
}
function transition(to, side) {
  // No timed room advance or map teleport. A live portal must be crossed.
  const valid = portalList().find((q) => q.side === side && q.to === to);
  if (!valid || !doorReached(side) || state.mode !== 'play') return false;
  circuit.travel = { to, entry: SECRETS[circuit.current] && to === roomDef().parent ? 3 : (side + 2) % 4 };
  audio.stopVoice();
  sponsorGifts = [];
  flames = [];
  shotLines = [];
  state.phase = 'transition';
  state.phaseT = 0;
  state.transitionTo = to;
  enemyBullets = [];
  bullets = [];
  enemies = [];
  hazards = [];
  clearInputs();
  audio.play('clear');
  return true;
}
function startVault() {
  makeFloor('vault');
  paintRoomFloor();
  enemies = [];
  bullets = [];
  enemyBullets = [];
  pickups = [];
  particles = [];
  decals = [];
  hazards = [];
  boss = null;
  state.phase = 'bonus';
  state.phaseT = 0;
  state.bonusT = dv('room.vault.bonus', 18);
  state.bonusValue = 0;
  state.lastCount = 4;
  state.tenSecondCalled = false;
  p.invuln = Math.max(p.invuln, 2);
  doors.forEach((d) => {
    d.open = 0;
    d.timer = 0;
  });
  // Keep 230 distinct positions, cash, gold, and five gifts; vary merchandise.
  const prizes = [];
  for (let group = 0; group < 5; group++) {
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 9; col++)
        prizes.push((col + row) % 7 === 0 ? 'tv' : (col + row) % 4 === 0 ? 'gold' : 'cash');
    prizes.push('gift');
  }
  // A fixed shuffle spreads the types without changing the combat random stream.
  let seed = 271828;
  for (let i = prizes.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [prizes[i], prizes[j]] = [prizes[j], prizes[i]];
  }
  // Put the five large gifts in separate parts of the room.
  const giftSpots = [25, 43, 103, 185, 205];
  for (let i = 0; i < prizes.length; i++)
    if (prizes[i] === 'gift' && !giftSpots.includes(i)) {
      const dest = giftSpots.find((k) => prizes[k] !== 'gift');
      if (dest !== undefined) [prizes[i], prizes[dest]] = [prizes[dest], prizes[i]];
    }
  for (let i = 0; i < prizes.length; i++) {
    const row = Math.floor(i / 23),
      col = i % 23;
    const type =
      prizes[i] === 'tv'
        ? pickPrize(() => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
          })
        : prizes[i];
    spawnPickup(type, 110 + (col + (row % 2) * 0.5) * (740 / 22.5), 112 + row * (338 / 9), 9999);
  }
  announce(
    'PRIZE RUSH / 230 PRIZES',
    'Eighteen seconds. The prizes cover the room. Use a door when time ends.',
    'bonus',
    2.8,
    'SECRET: ALL 230 PRIZES / FINISH WITH 3s LEFT',
  );
  audio.crowd();
}
function startBossLocal() {
  makeFloor('boss');
  paintRoomFloor();
  enemies = [];
  bullets = [];
  enemyBullets = [];
  pickups = [];
  particles = [];
  decals = [];
  hazards = [];
  state.phase = 'bossIntro';
  state.phaseT = 0;
  state.supplyT = 9;
  placeAtEntry(circuit.entry);
  p.invuln = 5;
  p.shield = Math.max(p.shield, 5);
  p.deadT = 0;
  resetWeaponInventory('spread');
  state.nukes = currentPerk() === 'A' ? Math.min(state.nukes, wipeCapacity()) : 0;
  boss = {
    baseHp: 850,
    hpScale: coopHealthScale(),
    x: 480,
    y: 71,
    hp: 850 * coopHealthScale(),
    maxHp: 850 * coopHealthScale(),
    r: 56,
    t: 0,
    combatT: 0,
    hit: 0,
    shotT: 1.8,
    ringT: 5,
    addsT: 9,
    chargeT: 8,
    charge: 0,
    tell: 0,
    chargeDir: { x: 0, y: 1 },
    phase: 1,
    phaseT: 0,
    transitionT: 0,
    volleyTell: 0,
    aimLocks: [],
    sweepAngle: 0,
    mortarT: 2.5,
    coreTell: 0,
    gapAngle: 0,
    recovery: 0,
    damageFxT: 0,
    dead: false,
    deathT: 0,
    deathBoom: 0,
  };
  doors[0].timer = 4;
  announce(
    'MEET THE HOUSE',
    'The grand prize has a very large security system.',
    'boss',
    3.6,
    'THREE PHASES / GRAND PRIZE $50,000',
  );
  audio.play('warning');
  spawnPickup(dv('room.house.gun', 'rocket'), 225, 326, 30);
  spawnPickup('laser', 735, 326, 30);
  spawnPickup('shield', 480, 446, 30);
}
function wipeCapacity() {
  return currentPerk() === 'A' ? dv('ability.wipeCapacity', 1) : 0;
}
function detonateWipe() {
  if (state.mode !== 'play' || state.lives <= 0 || p.deadT > 0 || state.phase === 'transition') return false;
  if (isHalo()) hState().grenades = [];
  if (circuit && ['combat', 'boss', 'bossIntro'].includes(state.phase)) roomRecord().wipes++;
  recordBump('wipes');
  state.nukeCD = dv('ability.wipeCooldown', 0.8);
  enemyBullets = [];
  hazards = [];
  explosions.push({ x: p.x, y: p.y, r: 1000, t: 0, max: 0.8, color: C.cyan, shock: true });
  for (const e of enemies) {
    e.spawn = 0;
    damageEnemy(
      e,
      isGauntlet() && e.type === 'gWarden'
        ? dv('ability.wipeBossDamage', 95)
        : coop.running
          ? Math.max(30, e.hp + 1)
          : dv('ability.wipeDamage', 30),
      true,
      'nuke',
    );
  }
  enemies = enemies.filter((e) => !e.dead);
  if (boss && !boss.dead && state.phase === 'boss') damageBoss(dv('ability.wipeBossDamage', 95));
  p.invuln = Math.max(p.invuln, dv('ability.wipeProtection', 1.1));
  state.flash = 0.2;
  state.shake = 10;
  audio.play('nuke');
  audio.say('nuke', true);
  state.caption = 'Bingo! Screen cleared.';
  state.captionT = 3;
  floatText('SCREEN WIPE!', p.x, p.y - 35, C.cyan, 2);
  updateHUD(true);
  return true;
}
function useNukeLocal(fromPickup = false) {
  if (!fromPickup && (arcadeInputBlocked() || p.rollT > 0)) return false;
  if (
    state.mode !== 'play' ||
    state.lives <= 0 ||
    p.deadT > 0 ||
    state.phase === 'transition' ||
    (!fromPickup && state.nukeCD > 0)
  )
    return false;
  if (fromPickup === true) {
    if (wipeCapacity() > 0 && state.nukes < wipeCapacity()) {
      state.nukes++;
      audio.play('power');
      floatText('WIPE STORED', p.x, p.y - 35, C.cyan, 1.4);
      state.caption = 'Wipe stored. Press Space to use it.';
      state.captionT = 3;
      updateHUD(true);
      return true;
    }
    return detonateWipe();
  }
  if (currentPerk() !== 'A' || state.nukes <= 0) return false;
  state.nukes--;
  return detonateWipe();
}
function throwEquippedWeapon() {
  if (currentPerk() !== 'B' || !p.storedWeapon || p.vehicle || p.deadT > 0 || state.mode !== 'play') return false;
  const thrown = p.weapon,
    stored = p.storedWeapon,
    storedT = p.storedWeaponT,
    storedMax = p.storedWeaponMax || weaponTime(),
    a = p.aim ?? -Math.PI / 2,
    m = playerMuzzle(),
    speed = dv('ability.throwSpeed', 520);
  bullets.push({
    owner: p.pid ?? 0,
    x: m.x,
    y: m.y,
    px: m.x,
    py: m.y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    angle: a,
    type: 'tossed',
    weaponKind: thrown,
    t: dv('ability.throwLife', 0.95),
    r: 10,
    damage: dv('ability.throwDamage', 9) * (1 + bonusValue('damage')),
    dead: false,
    hitIds: new Set(),
  });
  p.weapon = stored;
  p.weaponT = storedT;
  p.weaponMax = storedMax;
  p.storedWeapon = null;
  p.storedWeaponT = 0;
  p.storedWeaponMax = 0;
  p.fireT = 0.12;
  audio.play('power');
  floatText('THROW + SWAP', p.x, p.y - 33, WEAPONS[p.weapon].color, 1.2);
  updateHUD(true);
  return true;
}
function activateLongPull() {
  if (currentPerk() !== 'C' || state.mode !== 'play' || state.pullCD > 0 || p.deadT > 0) return false;
  state.pullT = dv('ability.pullFlash', PERK_PULL_FLASH);
  state.pullCD = dv('ability.pullCooldown', PERK_PULL_COOLDOWN);
  state.pullReadyT = 0;
  const pulled = [];
  for (const item of pickups) {
    if (item.collected || item.t <= 0 || dist(item, p) > dv('ability.pullRange', PERK_PULL_RANGE)) continue;
    pulled.push(item);
    spark(item.x, item.y, C.cyan, 4, 70);
    item.x = p.x;
    item.y = p.y;
    collect(item);
  }
  pickups = pickups.filter((i) => !i.collected);
  audio.play('power');
  floatText(pulled.length ? 'PULL! ×' + pulled.length : 'PULL!', p.x, p.y - 32, C.cyan, 1.05);
  state.caption = pulled.length
    ? pulled.length + ' item' + (pulled.length === 1 ? '' : 's') + ' pulled in.'
    : 'Nothing in pull range.';
  state.captionT = 1.8;
  updateHUD(true);
  return true;
}
function canUsePerkAction() {
  if (!startingPerksEnabled() || state.mode !== 'play' || state.lives <= 0 || p.deadT > 0) return false;
  if (arcadeInputBlocked()) return false;
  if (currentPerk() === 'H')
    return (
      !p.vehicle &&
      !p.xLeap &&
      !(p.rollCD > 0 || p.rollT > 0) &&
      [
        'combat',
        'boss',
        'bossIntro',
        'bonus',
        'bonusEnd',
        'secretBonus',
        'exit',
        'intermission',
        'secretExit',
        'victoryExit',
      ].includes(state.phase)
    );
  if (currentPerk() === 'A') return state.phase !== 'transition' && state.nukes > 0 && state.nukeCD <= 0;
  if (currentPerk() === 'B')
    return isHalo()
      ? state.phase === 'combat' && !!p.hGuns && !(p.hThrowCD > 0 || p.hSwapCD > 0)
      : !p.vehicle && !!p.storedWeapon;
  return currentPerk() === 'C' && state.pullCD <= 0 && state.phase !== 'transition';
}
function usePerkAction() {
  if (coop.running && state.lives <= 0) return coopClaimLife();
  if (!canUsePerkAction()) return false;
  if (coop.running && coop.role === 'client') return coopAction('perk');
  if (currentPerk() === 'H') return activateTacticalRoll();
  if (isHalo() && currentPerk() === 'B') return hThrowSwap();
  if (currentPerk() === 'A') return useNuke(false);
  if (currentPerk() === 'B') return throwEquippedWeapon();
  if (currentPerk() === 'C') return activateLongPull();
  return false;
}
function activateTacticalRoll() {
  if (!canUsePerkAction() || currentPerk() !== 'H') return false;
  const v = coop.running && p.pid !== coop.myId ? coopInputFor(p) : inputVector(false);
  p.rollAim = Math.hypot(v.mx, v.my) > 0.1 ? Math.atan2(v.my, v.mx) : p.aim;
  p.rollT = TACTICAL_ROLL_SECONDS;
  p.rollCD = TACTICAL_ROLL_COOLDOWN;
  p.xVX = p.xVY = 0;
  audio.play('click');
  updateHUD(true);
  return true;
}
function drawTacticalRoll(g, q) {
  if (!(q.rollT > 0) || q.deadT > 0) return false;
  const color = isPaint() ? '#29dac9' : coop.running ? COOP_COLORS[q.pid] : '#ffcf32';
  g.save();
  g.translate(q.x, q.y);
  g.rotate(q.rollAim || 0);
  for (let i = 3; i > 0; i--) {
    g.globalAlpha = 0.12 * (4 - i);
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(-i * 10, 0, 13, 10, 0, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  g.rotate((1 - q.rollT / TACTICAL_ROLL_SECONDS) * TAU * 1.5);
  g.strokeStyle = '#11172b';
  g.lineWidth = 3;
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(0, 0, 14, 11, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffe2a8';
  g.beginPath();
  g.arc(5, -5, 6, 0, TAU);
  g.fill();
  g.stroke();
  g.strokeStyle = '#fff8cf';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, 19, 0.2, 4.8);
  g.stroke();
  g.restore();
  return true;
}
