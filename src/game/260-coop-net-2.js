async function coopStartConnection(role) {
  coopDisconnect(false);
  const session = coop.session;
  try {
    const options = coopReadOptions();
    if (!window.RTCPeerConnection && !options.relay)
      throw Error('This browser needs private relay mode for online play. Solo play is still available.');
    const code = role === 'host' ? coopRandom(8) : coopCode($('coopCode').value);
    if (code.length !== 8) throw Error('Enter the eight-character room code from the host.');
    coop.options = options;
    coop.role = role;
    coop.code = code;
    coop.myId = role === 'host' ? 0 : -1;
    coop.closing = false;
    coop.signalToken = coopRandom(24);
    coop.peerId = role === 'host' ? 'bmbp5-' + code : 'bmbp5-guest-' + coopRandom(16);
    try {
      const key = 'bmbp5-session-' + code;
      coop.token = sessionStorage.getItem(key) || coopRandom(24);
      sessionStorage.setItem(key, coop.token);
      localStorage.setItem('bmbp5-name', coopSafeName($('coopName').value));
    } catch {
      coop.token = coopRandom(24);
    }
    coopStatus('Connecting to the room service…');
    $('coopHost').disabled = true;
    $('coopJoin').disabled = true;
    await coopSocket(coop.peerId);
    if (coop.session !== session || coop.role !== role) return;
    if (role === 'host') {
      coop.players = [
        {
          pid: 0,
          name: coopSafeName($('coopName').value),
          token: coop.token,
          connected: true,
          ready: true,
          perk: 'A',
          lives: 3,
          nukes: 0,
          nukeCD: 0,
        },
      ];
      coopLobbyUI();
      coopStatus('Share this code with up to three friends.');
    } else {
      coopStatus('Finding the host…');
      await coopConnectHost();
    }
  } catch (err) {
    if (coop.session !== session) return;
    coopDisconnect(false);
    coopStatus(err.message, true);
    coopLobbyUI();
  } finally {
    if (coop.session === session) {
      $('coopHost').disabled = false;
      $('coopJoin').disabled = false;
    }
  }
}
function coopFarewell() {
  if (coop.role === 'host') coopBroadcast({ t: 'shutdown' });
  else if (coop.hostLink) coopSend(coop.hostLink, { t: 'bye' });
}
function coopDisconnect(toTitle = true) {
  recordCheckpoint();
  records.run = null;
  coopResetPrediction();
  coopResetRemoteMotion();
  coop.closing = true;
  coop.session++;
  clearTimeout(coop.reconnectTimer);
  clearTimeout(coop.signalReconnectTimer);
  coop.reconnectTimer = coop.signalReconnectTimer = null;
  coop.hostRetry = coop.signalRetry = 0;
  coopFarewell();
  for (const link of [...coop.links.values()]) coopLinkClose(link, true);
  coop.cancelSocket?.();
  if (coop.ws) {
    coop.ws.onclose = null;
    try {
      coop.ws.close();
    } catch {}
    coop.ws = null;
  }
  coop.role = 'solo';
  coop.running = false;
  coop.myId = 0;
  coop.signalReady = false;
  coop.players = [];
  coop.pendingICE.clear();
  coop.events = [];
  coop.hostLink = null;
  coop.localMenu = null;
  coop.seenEpoch = -1;
  coop.notice = '';
  coop.testInput = null;
  $('coopHost').disabled = false;
  $('coopJoin').disabled = false;
  $('coopWait').hidden = true;
  $('coopTeam').hidden = true;
  $('coopNotice').hidden = true;
  $('coopLeaveGame').hidden = true;
  $('continueBtn').disabled = false;
  $('againBtn').disabled = false;
  $('restartBtn').hidden = false;
  $('pauseHeading').textContent = 'BROADCAST PAUSED';
  if ($('coopEndLeave')) $('coopEndLeave').hidden = true;
  audio.stopVoice();
  audio.music(false);
  if (toTitle) {
    coopBase.resetRun(true);
    setOverlay('titleOverlay');
    $('startBtn').focus({ preventScroll: true });
    updateHUD(true);
  }
  coop.closing = false;
}
function coopBack() {
  coopDisconnect(true);
}
function coopMakePlayers(old) {
  state.recordMode = 'coop';
  const template = { ...p, vehicle: null };
  coop.players = old
    .filter((q) => q.connected)
    .map((q) => ({
      ...template,
      weaponSlots: [],
      giftBonus: {},
      bonuses: {},
      bonusCount: 0,
      themeOriginal: null,
      record: recordRunProgress(),
      lifeMs: 0,
      pid: q.pid,
      name: q.name,
      token: q.token,
      peer: q.peer,
      connected: true,
      ready: true,
      perk: cleanStartingPerk(q.perk),
      lives: 3,
      nukes: cleanStartingPerk(q.perk) === 'A' ? dv('ability.wipeCapacity', 1) : 0,
      nukeCD: 0,
      pullCD: 0,
      pullT: 0,
      pullReadyT: 0,
      invuln: 4,
      deadT: 0,
      outSince: null,
      outSerial: 0,
      input: coopBlankInput(),
      inputAt: 0,
      vehicle: null,
    }));
  p = coop.players.find((q) => q.pid === coop.myId) || coop.players[0];
  state.teamSeats = coop.players.length;
  for (const k of coopPersonal) state[k] = p[k];
  coop.health = coopHealthScale();
}
function coopStartMatch() {
  if (
    coop.role !== 'host' ||
    coop.players.filter((q) => q.connected).length < 2 ||
    coop.players.some((q) => q.connected && !q.ready)
  )
    return;
  const roster = coop.players.slice();
  coop.starting = true;
  coop.running = false;
  coopBase.startGame();
  if (state.mode === 'perk') finishPerkSelection(cleanStartingPerk(roster.find((q) => q.pid === coop.myId)?.perk));
  coop.running = true;
  coop.starting = false;
  coop.runEpoch++;
  coop.frameSeq = 0;
  coop.teamWipeT = 0;
  coop.events = [];
  coop.eventSerial = 0;
  coopMakePlayers(roster);
  arcadePositionContestants(0);
  coop.notice = '';
  for (const link of coop.links.values()) {
    link.seq = -1;
    link.action = -1;
  }
  coopBroadcast({ t: 'start', epoch: coop.runEpoch });
  coopBroadcast(coopSnapshot(true));
  coopEvent('voice', { name: 'intro', force: true });
  $('coopLeaveGame').hidden = false;
  coopSave();
  updateHUD(true);
}
function coopBeginClient(epoch) {
  if (coop.role !== 'client') return;
  coopResetPrediction();
  coopResetRemoteMotion();
  if (coop.seenEpoch !== epoch) {
    coop.running = false;
    coopBase.resetRun(false);
    state.perk = 'A';
    audio.resetVoice();
    audio.resetMusic();
    coop.inputSeq = 0;
    coop.actionSeq = 0;
    coop.lastEvent = 0;
    coop.lastSnapshot = 0;
    coop.seenEpoch = epoch;
  }
  coop.players = coop.players.map((q) => ({
    ...p,
    ...q,
    x: 480 + (q.pid - 1.5) * 38,
    y: 350,
    vehicle: null,
    perk: cleanStartingPerk(q.perk),
    lives: q.lives ?? 3,
    nukes: cleanStartingPerk(q.perk) === 'A' ? 1 : 0,
    nukeCD: 0,
    pullCD: 0,
    pullT: 0,
    pullReadyT: 0,
    deadT: 0,
  }));
  p = coop.players.find((q) => q.pid === coop.myId) || p;
  for (const k of coopPersonal) state[k] = p[k];
  coop.running = true;
  coop.runEpoch = epoch;
  coop.localMenu = null;
  coop.remoteMode = 'play';
  coop.lastPacket = performance.now();
  state.mode = 'play';
  setOverlay(null);
  $('coopWait').hidden = true;
  $('coopLeaveGame').hidden = false;
  audio.init();
  enterImmersive();
  canvas.focus({ preventScroll: true });
}
function coopPackObject(q, omit = []) {
  const result = {};
  for (const [key, value] of Object.entries(q)) {
    if (key.startsWith('_') || omit.includes(key) || value instanceof Set || typeof value === 'function') continue;
    if (typeof value === 'number') result[key] = Math.round(value * 1000) / 1000;
    else result[key] = value;
  }
  return result;
}
const COOP_FIELDS = {
  enemies:
    'id type x y hp maxHp speed r value walk hit shootT tell aim heading dead spawn seed mineT burnT burnTick burnDmg claimRolled claimable claimT credited ramT lock hpScale baseHp gvx gvy geoAge geoDash geoTurn geoActive geoEat geoOwner geoTail gAge gPhase gPause gKind gKey gSource gAction gWindup gVX gVY gSummon tAge tPhase tOpen tPause tCarry tTell tAttack tOwner rAge rStun rDX rDY rMade rSpawnT rTarget rHuman hShield hShieldMax hRegenT hStun hAge hFear hReveal hNails hNailT hAction hTimer hRecover hAim hDashX hDashY hPhase hPhaseT hEnraged hPartner hDodgeCD hLeader hBurst hBurstT hGrenadeT hEvade xAge xPhase xPause xWeak xHeld xCapture xHitCD xCar xOpen xWindup xVX xVY'.split(
      ' ',
    ),
  bullets: 'x y vx vy angle type t r gHero hKind hWeapon hThrown weaponKind weaponLevel tBounces inkKind'.split(' '),
  enemyBullets: 'x y vx vy type t r rAge rBounces rSpeed hKind hSpeed inkKind'.split(' '),
  pickups: 'id type x y t max bob collected'.split(' '),
  flames: 'x y vx vy t max size seed'.split(' '),
  particles: 'x y vx vy t max c size gravity'.split(' '),
};
// The type stays at index 1; each enemy carries common fields plus its own room's fields.
const coopEnemyCommon = COOP_FIELDS.enemies.slice(0, COOP_FIELDS.enemies.indexOf('gvx'));
const COOP_ENEMY_FIELDS = Object.fromEntries(
  [
    ['geometry', 'gvx', 'gAge'],
    ['gauntlet', 'gAge', 'tAge'],
    ['tilt', 'tAge', 'rAge'],
    ['robotron', 'rAge', 'hShield'],
    ['halo', 'hShield', 'xAge'],
    ['experiment', 'xAge', null],
  ].map(([room, first, last]) => [
    room,
    [
      ...coopEnemyCommon,
      ...COOP_FIELDS.enemies.slice(
        COOP_FIELDS.enemies.indexOf(first),
        last ? COOP_FIELDS.enemies.indexOf(last) : undefined,
      ),
    ],
  ]),
);
function coopRowFields(fields, type) {
  if (fields !== COOP_FIELDS.enemies) return fields;
  if (Object.hasOwn(X_SPECS, type)) return COOP_ENEMY_FIELDS.experiment;
  if (Object.hasOwn(GEO_SPECS, type)) return COOP_ENEMY_FIELDS.geometry;
  if (Object.hasOwn(G_SPECS, type)) return COOP_ENEMY_FIELDS.gauntlet;
  if (Object.hasOwn(T_SPECS, type)) return COOP_ENEMY_FIELDS.tilt;
  if (Object.hasOwn(R_SPECS, type)) return COOP_ENEMY_FIELDS.robotron;
  if (Object.hasOwn(H_SPECS, type)) return COOP_ENEMY_FIELDS.halo;
  return coopEnemyCommon;
}
function coopPackRows(rows, fields) {
  return rows.map((q) => {
    const row = coopRowFields(fields, q.type).map((k) =>
      typeof q[k] === 'number' ? Math.round(q[k] * 100) / 100 : (q[k] ?? null),
    );
    while (row.length && row[row.length - 1] === null) row.pop();
    return row;
  });
}
function coopUnpackRows(rows, fields) {
  return rows.map((row) => {
    const keys = coopRowFields(fields, row[1]),
      q = {};
    for (let i = 0; i < row.length; i++) q[keys[i]] = row[i];
    return q;
  });
}
function coopSnapshot(full = false) {
  coopSave();
  for (const q of coop.players) coopPrepareMotion(q);
  const omit = ['token', 'peer', 'input', 'inputAt', 'forfeited'];
  const records = full || state.mode !== 'play' || coop.frameSeq % 10 === 0 ? omit : [...omit, 'record'];
  // sentAt timestamps the completed pose, not a potentially delayed send callback.
  const msg = {
    t: 'state',
    seq: ++coop.frameSeq,
    epoch: coop.runEpoch,
    sentAt: coop._poseAt ?? performance.now(),
    serverMode: state.mode,
    world: coopPackObject(state, ['exitIdle']),
    players: coop.players.map((q) => coopPackObject(q, records)),
    circuit,
    room,
    doors: doors.map((d) => [d.open, d.timer, d.warn]),
    enemies: coopPackRows(enemies, COOP_FIELDS.enemies),
    boss,
    bullets: coopPackRows(bullets, COOP_FIELDS.bullets),
    enemyBullets: coopPackRows(enemyBullets, COOP_FIELDS.enemyBullets),
    pickups: coopPackRows(pickups, COOP_FIELDS.pickups),
    gifts: sponsorGifts,
    rides: abandonedRides,
    flames: coopPackRows(flames.slice(-80), COOP_FIELDS.flames),
    lines: shotLines,
    explosions: explosions.slice(-35),
    floaters: floaters.slice(-22),
    hazards,
    particles: coopPackRows(particles.slice(-85), COOP_FIELDS.particles),
    decals: decals.slice(-65),
    music: audio.track.currentTime || 0,
  };
  // Keep each unreliable SCTP message well below the 64 KiB receive limit.
  let str = JSON.stringify(msg),
    bytes = coopByteLength(str);
  if (bytes > 57000) {
    msg.particles = [];
    msg.flames = msg.flames.slice(-35);
    msg.decals = [];
    msg.floaters = msg.floaters.slice(-12);
    str = JSON.stringify(msg);
    bytes = coopByteLength(str);
  }
  if (bytes > 62000) {
    msg.particles = [];
    msg.flames = [];
    msg.decals = [];
    msg.floaters = [];
    str = JSON.stringify(msg);
    bytes = coopByteLength(str);
  }
  coop.packetBytes = bytes;
  return str;
}
// Remote presentation follows a short host-time buffer. Gameplay queries can
// still read the latest authoritative pose while x/y are used for drawing.
function coopAuthoritativePosition(q) {
  return q?.pid === coop.myId ? q : q?._coopMotionPose || q;
}
function coopResetRemoteMotion() {
  for (const list of [coop.players, enemies, pickups, boss ? [boss] : []])
    for (const q of list) {
      const pose = q._coopMotionPose;
      if (pose) {
        q.x = pose.x;
        q.y = pose.y;
        delete q._coopMotionPose;
      }
    }
  coop._remoteMotion = null;
}
function coopMotionEntities(world) {
  const result = [];
  const add = (q, kind, id, phase) => {
    if (
      !q ||
      !Number.isFinite(q.x) ||
      !Number.isFinite(q.y) ||
      !(Number.isFinite(id) || (typeof id === 'string' && id.length < 100))
    )
      return;
    result.push({ q, key: kind + ':' + id, phase });
  };
  for (const q of world.players || [])
    if (q.pid !== coop.myId)
      add(
        q,
        'player',
        q.pid,
        [q.connected !== false, q.lives > 0, q.deadT > 0, q.vehicle?.type || '', q.rollT > 0].join('/'),
      );
  for (const q of world.enemies || []) add(q, 'enemy', q.id, q.type + '/' + !!q.dead + '/' + !!q.claimable);
  for (const q of world.pickups || []) add(q, 'pickup', q.id, q.type);
  if (world.boss)
    add(
      world.boss,
      'boss',
      world.boss.id ?? 'house',
      (world.boss.type || 'house') + '/' + !!world.boss.dead + '/' + world.boss.phase,
    );
  return result;
}
function coopRememberMotion(msg, reset = false) {
  if (!Number.isFinite(msg?.sentAt)) return false;
  const now = performance.now(),
    at = msg.sentAt;
  if (reset) coopResetRemoteMotion();
  let motion = coop._remoteMotion;
  // Reordered packets cannot pull the display clock backwards. A long outage
  // discards old interpolation segments instead of showing a delayed catch-up.
  if (motion && at < motion.latest) return false;
  // Pose-clock gaps and render backlog can grow while usable snapshots keep arriving.
  // Discard history only after actual arrival silence; live bursts retain the active segment.
  if (!motion || now - motion.arrived > 750) {
    const time = motion ? Math.max(motion.time, at - 100) : at - 100;
    motion = coop._remoteMotion = { time, latest: at, arrived: now, elapsed: 0, tracks: new Map() };
  }
  motion.latest = at;
  motion.arrived = now;
  motion.elapsed = 0;
  const present = new Set();
  for (const { q, key, phase } of coopMotionEntities(msg)) {
    present.add(key);
    let track = motion.tracks.get(key);
    const previous = track?.samples.at(-1);
    const jump = previous && Math.hypot(q.x - previous.x, q.y - previous.y) > Math.max(90, (at - previous.at) * 0.8);
    if (!track || track.phase !== phase || jump) track = { phase, samples: [] };
    const pose = { x: q.x, y: q.y, at, key };
    q._coopMotionPose = pose;
    if (track.samples.at(-1)?.at === at) track.samples.pop();
    track.samples.push(pose);
    // Preserve both endpoints of the visible segment while bounding future samples.
    while (track.samples.length > 2 && track.samples[1].at <= motion.time) track.samples.shift();
    while (track.samples.length > 8) track.samples.splice(2, 1);
    motion.tracks.set(key, track);
  }
  for (const key of motion.tracks.keys()) if (!present.has(key)) motion.tracks.delete(key);
  return true;
}
function coopInterpolateMotion(dt) {
  const motion = coop._remoteMotion;
  if (!motion || coop.role !== 'client' || !coop.running) return;
  const elapsed = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25) * 1000;
  motion.elapsed += elapsed;
  const target = motion.latest + Math.min(100, motion.elapsed) - 100;
  const rate = clamp(1 + (target - motion.time - elapsed) / 500, 0.9, 1.15);
  motion.time = Math.min(motion.latest, motion.time + elapsed * rate);
  for (const { q, key } of coopMotionEntities({ players: coop.players, enemies, pickups, boss })) {
    const samples = motion.tracks.get(key)?.samples,
      raw = q._coopMotionPose;
    if (!samples?.length || !raw || raw.at !== samples.at(-1).at) continue;
    let before = samples[0],
      after = before;
    for (let i = 1; i < samples.length; i++) {
      after = samples[i];
      if (after.at >= motion.time) break;
      before = after;
    }
    const blend = after.at > before.at ? clamp((motion.time - before.at) / (after.at - before.at), 0, 1) : 0;
    q.x = before.x + (after.x - before.x) * blend;
    q.y = before.y + (after.y - before.y) * blend;
  }
}
function coopInventoryValid(q) {
  if (!q || typeof q !== 'object') return false;
  if (q.weapon !== undefined && !Object.hasOwn(WEAPONS, q.weapon)) return false;
  const slots = q.weaponSlots,
    validSlots =
      slots === undefined ||
      (Array.isArray(slots) &&
        slots.length <= 3 &&
        new Set(slots.map((slot) => slot?.type)).size === slots.length &&
        slots.every(
          (slot) =>
            slot &&
            Object.hasOwn(WEAPONS, slot.type) &&
            slot.type !== 'blaster' &&
            ['t', 'max', 'fireT'].every((key) => Number.isFinite(slot[key]) && slot[key] >= 0),
        ));
  const guns = q.hGuns,
    validGuns =
      !guns ||
      (Array.isArray(guns) &&
        guns.length >= 1 &&
        guns.length <= 3 &&
        guns.every(
          (gun) =>
            gun &&
            Object.hasOwn(H_GUNS, gun.id) &&
            Number.isFinite(gun.ammo) &&
            gun.ammo >= 0 &&
            (gun.level === undefined || (Number.isInteger(gun.level) && gun.level >= 1 && gun.level <= 3)),
        ) &&
        Number.isInteger(q.hSlot) &&
        q.hSlot >= 0 &&
        q.hSlot < guns.length);
  const validRoll =
    ['rollCD', 'rollT', 'rollAim'].every((k) => q[k] === undefined || Number.isFinite(q[k])) &&
    (q.rollCD === undefined || (q.rollCD >= 0 && q.rollCD <= TACTICAL_ROLL_COOLDOWN)) &&
    (q.rollT === undefined || (q.rollT >= 0 && q.rollT <= TACTICAL_ROLL_SECONDS));
  const validOriginal = ['inkOriginal', 'hOriginal', 'themeOriginal'].every((key) => {
    const original = q[key];
    return (
      !original ||
      (typeof original === 'object' &&
        !original.inkOriginal &&
        !original.hOriginal &&
        !original.themeOriginal &&
        Object.hasOwn(WEAPONS, original.weapon) &&
        coopInventoryValid(original))
    );
  });
  const validGifts =
    q.giftBonus === undefined ||
    (q.giftBonus &&
      typeof q.giftBonus === 'object' &&
      !Array.isArray(q.giftBonus) &&
      Object.entries(q.giftBonus).every(
        ([key, value]) => Object.hasOwn(BOOSTS, key) && Number.isInteger(value) && value >= 0 && value <= 1000,
      ));
  const validBonuses =
    q.bonuses === undefined ||
    (q.bonuses &&
      typeof q.bonuses === 'object' &&
      !Array.isArray(q.bonuses) &&
      Object.entries(q.bonuses).every(
        ([key, value]) =>
          Object.hasOwn(BOOSTS, key) &&
          Number.isFinite(value) &&
          value >= 0 &&
          value <= (key === 'luck' ? 100 : 100000),
      ));
  const validCount =
    q.bonusCount === undefined || (Number.isInteger(q.bonusCount) && q.bonusCount >= 0 && q.bonusCount <= 100000);
  return (
    validBonuses &&
    validCount &&
    validGifts &&
    validRoll &&
    validOriginal &&
    validSlots &&
    validGuns &&
    (q.weaponLevel === undefined || (Number.isInteger(q.weaponLevel) && q.weaponLevel >= 1 && q.weaponLevel <= 3))
  );
}
// Guests must accept every world the host can legitimately produce: boss reinforcements spawn while
// hostileCount()<200 and claimable corpses stay in the array, so the enemy cap sits above that.
const COOP_LIMITS = {
  enemies: 240,
  bullets: 800,
  enemyBullets: 220,
  pickups: 350,
  gifts: 12,
  rides: 12,
  flames: 160,
  lines: 24,
  explosions: 60,
  floaters: 40,
  hazards: 40,
  particles: 150,
  decals: 140,
};
function coopReceiveState(msg) {
  if (
    msg.epoch !== coop.runEpoch ||
    !Number.isInteger(msg.seq) ||
    msg.seq <= coop.lastSnapshot ||
    !msg.world ||
    !msg.circuit ||
    !Array.isArray(msg.players) ||
    msg.players.length < 1 ||
    msg.players.length > 4
  )
    return;
  if (!Number.isFinite(msg.sentAt) || (coop._remoteMotion && msg.sentAt < coop._remoteMotion.latest)) return;
  if (
    !(ROOMS[msg.circuit.current] || SECRETS[msg.circuit.current]) ||
    msg.players.some((q) => !coopInventoryValid(q)) ||
    !xSnapshotValid(msg)
  )
    return;
  const limits = COOP_LIMITS;
  for (const [key, max] of Object.entries(limits)) if (!Array.isArray(msg[key]) || msg[key].length > max) return;
  if (
    msg.gifts.some(
      (gift) =>
        !gift ||
        !Object.hasOwn(BOOSTS, gift.type) ||
        !Number.isInteger(gift.tier) ||
        gift.tier < 1 ||
        gift.tier > 5 ||
        !msg.players.some((q) => q.pid === gift.owner) ||
        !Number.isInteger(gift.index) ||
        gift.index < 0 ||
        gift.index > 2 ||
        !['x', 'y', 'bob', 'lock'].every((k) => Number.isFinite(gift[k])),
    ) ||
    new Set(msg.gifts.map((gift) => gift.owner + ':' + gift.index)).size !== msg.gifts.length
  )
    return;
  for (const [key, fields] of Object.entries(COOP_FIELDS)) {
    if (
      msg[key].some((row) => !Array.isArray(row) || row.length > coopRowFields(fields, row[1]).length || row.length < 4)
    )
      return;
    msg[key] = coopUnpackRows(msg[key], fields);
  }
  const mine = msg.players.find((q) => q.pid === coop.myId);
  if (!mine || !Number.isFinite(mine.x) || !Number.isFinite(mine.y) || !Object.hasOwn(WEAPONS, mine.weapon)) return;
  if (
    coop.myId > 0 &&
    (!Number.isInteger(mine.motionEpoch) ||
      mine.motionEpoch < 1 ||
      !Number.isInteger(mine.motionAck) ||
      mine.motionAck < 0 ||
      mine.motionAck > 2147483647)
  )
    return;
  const changed =
      circuit.current !== msg.circuit.current || (state.phase === 'transition' && msg.world.phase !== 'transition'),
    oldPlayers = coop.players;
  const oldLocal = coopLocal(),
    resetMotion = changed || coop.remoteMode !== msg.serverMode || oldLocal?.motionEpoch !== mine.motionEpoch;
  coopRememberMotion(msg, changed || coop.remoteMode !== msg.serverMode);
  coop.lastSnapshot = msg.seq;
  coop.lastPacket = performance.now();
  coop.stats.snapshots++;
  coop.remoteMode = msg.serverMode;
  const oldMode = state.mode;
  state = { ...msg.world };
  circuit = msg.circuit;
  room = msg.room;
  adaptivePrepare(room);
  coop.players = msg.players.map((q) => {
    q.name = coopSafeName(q.name);
    const old = oldPlayers.find((a) => a.pid === q.pid);
    if (q.record === undefined && old?.record) q.record = old.record;
    return q;
  });
  p = coopLocal();
  for (const k of coopPersonal) state[k] = p[k];
  enemies = msg.enemies;
  boss = msg.boss;
  bullets = msg.bullets;
  enemyBullets = msg.enemyBullets;
  pickups = msg.pickups;
  sponsorGifts = msg.gifts;
  abandonedRides = msg.rides;
  flames = msg.flames;
  shotLines = msg.lines;
  explosions = msg.explosions;
  floaters = msg.floaters;
  hazards = msg.hazards;
  particles = msg.particles;
  decals = msg.decals;
  msg.doors?.forEach((d, i) => {
    if (doors[i]) {
      doors[i].open = d[0];
      doors[i].timer = d[1];
      doors[i].warn = d[2];
    }
  });
  coopReconcileMotion(p, oldLocal, resetMotion);
  coopInterpolateMotion(0);
  if (changed) {
    makeFloor(room);
    paintRoomFloor();
    clearInputs();
    coop.lastLocalInput = coopBlankInput();
  }
  if (msg.serverMode === 'end' && !(coop.localMenu === 'records' && records.returnMode === 'end'))
    coop.localMenu = null;
  if (coop.localMenu) {
    state.mode = coop.localMenu;
  } else if (msg.serverMode === 'play') {
    state.mode = 'play';
    if (oldMode !== 'play') {
      setOverlay(null);
      $('coopWait').hidden = true;
    }
  } else if (msg.serverMode === 'end') {
    state.mode = 'end';
    if (oldMode !== 'end') coopEndUI();
  } else {
    state.mode = 'netwait';
    if (oldMode !== 'netwait') setOverlay(null);
    coopWait('HOST PAUSED', 'The host opened a menu or map. Your team is safe until the host returns.');
  }
  if (coop.localMenu || state.mode === 'play' || state.mode === 'end') $('coopWait').hidden = true;
  recordObserveClient();
  if (
    !coop.localMenu &&
    state.mode === 'play' &&
    Number.isFinite(msg.music) &&
    Math.abs(audio.track.currentTime - msg.music) > 2
  )
    try {
      audio.track.currentTime = msg.music;
    } catch {}
}
function coopReceiveEvents(events) {
  for (const e of events) {
    if (!e || !Number.isInteger(e.id) || e.id <= coop.lastEvent) continue;
    coop.lastEvent = e.id;
    if (coop.localMenu || state.mode === 'netwait') continue;
    if (
      e.type === 'geoBurst' &&
      isGeoRoom() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      Number.isFinite(e.radius) &&
      GEO_SPECS[e.shape]
    )
      geoBurst(
        e.x,
        e.y,
        GEO_COLORS[e.shape],
        clamp(e.radius, 10, 100),
        e.shape,
        Number.isFinite(e.angle) ? e.angle : 0,
        e.seed >>> 0,
        false,
      );
    else if (
      e.type === 'hSound' &&
      isHalo() &&
      [...Object.keys(H_GUNS), 'overcharge', 'melee', 'reload'].includes(e.sound)
    )
      hSound(e.sound, false);
    else if (e.type === 'rEMP' && isRobotron() && Number.isFinite(e.x) && Number.isFinite(e.y))
      rRing(e.x, e.y, '#9efffb', 1000, 0.75, false);
    else if (
      e.type === 'rRing' &&
      isRobotron() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      /^#[0-9a-fA-F]{6}$/.test(e.color)
    )
      rRing(e.x, e.y, e.color, clamp(e.radius || 80, 1, 1000), clamp(e.life || 0.4, 0.05, 3), false);
    else if (
      e.type === 'hBurst' &&
      isHalo() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      /^#[0-9a-fA-F]{6}$/.test(e.color)
    )
      hBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
    else if (
      e.type === 'rBurst' &&
      isRobotron() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      /^#[0-9a-fA-F]{6}$/.test(e.color)
    )
      rBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
    else if (
      e.type === 'tBurst' &&
      isTilt() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      /^#[0-9a-fA-F]{6}$/.test(e.color)
    ) {
      tBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
      const bumper = T_BUMPERS.findIndex((s) => Math.abs(s.x - e.x) < 2 && Math.abs(s.y - e.y) < 2);
      if (bumper >= 0) tLocal.bumperFlash[bumper] = 0.2;
    } else if (
      e.type === 'gBurst' &&
      isGauntlet() &&
      Number.isFinite(e.x) &&
      Number.isFinite(e.y) &&
      /^#[0-9a-fA-F]{6}$/.test(e.color)
    )
      gBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
    else if (e.type === 'voice' && typeof e.name === 'string') audio.say(e.name, !!e.force);
    else if (e.type === 'sound' && typeof e.name === 'string') audio.play(e.name);
    else if (e.type === 'stopVoice') audio.stopVoice();
    else if (e.type === 'notice' && typeof e.text === 'string') coopNotice(e.text.slice(0, 150), 4);
  }
}
function coopEndUI() {
  $('endEyebrow').textContent = state.win ? 'BROADCAST COMPLETE' : 'TEAM DOWN';
  $('endHeading').textContent = state.win ? 'YOU BROKE THE BANK.' : 'OFF THE AIR.';
  $('endScore').textContent = money(state.score);
  $('endKills').textContent = state.kills;
  $('endPrizes').textContent = state.prizes;
  $('endTime').textContent = timeString(state.t);
  $('endRankLabel').textContent = 'ONLINE TEAM';
  $('endRank').textContent = coop.players.filter((q) => q.connected).length + ' PLAYERS';
  $('continueBtn').style.display = !state.win && state.continues > 0 ? 'flex' : 'none';
  $('continueBtn').disabled = true;
  $('continueBtn').textContent = 'WAITING FOR HOST / ' + state.continues + ' CREDITS';
  $('againBtn').disabled = true;
  $('againBtn').textContent = 'HOST CONTROLS THE NEXT SHOW';
  $('endNote').textContent = 'The host can continue or return the team to the lobby.';
  setOverlay('endOverlay');
  let leave = $('coopEndLeave');
  if (!leave) {
    leave = document.createElement('button');
    leave.id = 'coopEndLeave';
    leave.className = 'secondary coop-menu-link';
    leave.textContent = 'LEAVE ONLINE GAME';
    leave.onclick = () => coopDisconnect(true);
    $('endNote').after(leave);
  }
  leave.hidden = false;
}
function coopWait(title, text) {
  $('coopWaitTitle').textContent = title;
  $('coopWaitText').textContent = text;
  $('coopWait').hidden = false;
}
function coopWireTick() {
  if (coop.role === 'solo') return;
  const now = performance.now();
  if (coop.ws?.readyState === 1 && now - coop.lastPing > 4500) {
    coop.ws.send(JSON.stringify({ type: 'HEARTBEAT' }));
    coop.lastPing = now;
  }
  if (coop.role === 'host') {
    for (const link of [...coop.links.values()]) if (link.accepted && now - link.lastHeard > 12000) coopLinkClose(link);
    if (coop.running) {
      const packet = coopSnapshot();
      coopBroadcast(packet, true, coop.packetBytes);
      if (coop.events.length) coopBroadcast({ t: 'events', events: coop.events.splice(0, 128) });
    }
  } else if (coop.hostLink?.accepted) {
    if (now - (coop.lastProbe || 0) > 1000) {
      coop.lastProbe = now;
      coopSend(coop.hostLink, { t: 'ping', at: now });
    }
    if (coop.running) {
      const prediction = coop.prediction;
      coopSend(
        coop.hostLink,
        {
          t: 'input',
          seq: ++coop.inputSeq,
          motionEpoch: prediction?.epoch,
          commands: (prediction?.pending || []).map((q) => [q.seq, q.mx, q.my, q.angle, q.firing]),
        },
        true,
      );
    }
  }
}
function coopFrame(dt, elapsed = dt) {
  if (!coop.running) return;
  if (coop.role === 'client') {
    const now = performance.now();
    if (coop.lastPacket && now - coop.lastPacket > 3500 && state.mode === 'play') {
      clearInputs();
      state.mode = 'netwait';
      coopWait('WAITING FOR THE HOST', 'No recent game update. Controls will return when the connection recovers.');
    }
    // Snapshot timestamps follow wall time, independently of the physics frame cap.
    coopInterpolateMotion(elapsed);
    if (state.mode === 'play') {
      coop.lastLocalInput = document.hidden ? coopBlankInput() : coop.testInput || inputVector();
      if (p.lives > 0 && p.deadT <= 0 && state.phase !== 'transition' && !(state.freeze > 0) && !arcadeInputBlocked())
        coopCaptureMotion(dt, coop.lastLocalInput);
      if (coop.visualError) {
        const decay = Math.exp(-dt * 14);
        coop.visualError.x *= decay;
        coop.visualError.y *= decay;
      }
      for (const b of [...bullets, ...enemyBullets]) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      for (const b of flames) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.t = Math.max(0, b.t - dt);
      }
      for (const e of explosions) e.t = Math.min(e.max, e.t + dt);
      for (const q of shotLines) q.t = Math.max(0, q.t - dt);
      updateGeometryVisual(dt);
      if (isHalo()) hFX(dt);
      if (isRobotron()) rFX(dt);
      if (isTilt()) tFXStep(dt);
      if (isGauntlet()) gUpdateFX(dt);
    } else {
      coop.lastLocalInput = coopBlankInput();
      if (coop.localMenu && coop.remoteMode === 'play' && p.lives > 0 && p.deadT <= 0 && !(state.freeze > 0))
        coopCaptureMotion(dt, coop.lastLocalInput);
    }
  }
}
function coopPredict(dt, v, replay = false) {
  if (arcadeInputBlocked()) return 0;
  // The host advances roll time in updatePerkTimers before moving the player.
  if (startingPerksEnabled()) p.rollT = Math.max(0, (p.rollT || 0) - dt);
  const distance = coopPredictionWorld(() => stepPlayerMovement(dt, v, { worldEffects: false }));
  if (replay) return distance;
  p.fireT = Math.max(0, p.fireT - dt);
  if (v.firing && !(p.rollT > 0) && p.fireT <= 0 && ['combat', 'boss', 'intro', 'bossIntro'].includes(state.phase)) {
    const gun = p.vehicle ? VEHICLE_STATS[p.vehicle.type].gun : p.weapon;
    p.fireT = WEAPONS[gun].rate / (1 + bonusValue('rate')) / specializationScale(gun);
    if (p.vehicle) p.vehicle.flash = 0.05;
  }
  return distance;
}
function coopAction(action) {
  if (coop.role === 'client' && coop.running && state.mode === 'play')
    return coopSend(coop.hostLink, { t: 'action', seq: ++coop.actionSeq, action });
  return false;
}
function coopDrawPlayer(q) {
  const old = p,
    oldColor = C.cyan;
  p = q;
  C.cyan = COOP_COLORS[q.pid] || oldColor;
  ctx.save();
  drawUnit(q, 'player');
  ctx.restore();
  const color = COOP_COLORS[q.pid],
    x = Math.round(q.x),
    y = Math.round(q.y),
    label = 'P' + (q.pid + 1) + (q.pid === coop.myId ? ' / YOU' : '');
  ring(x, y + 12, 20, color, 1.5);
  pxText(label, x, y - (q.vehicle ? 51 : 43), 1, color, 'center');
  p = old;
  C.cyan = oldColor;
}
function coopUpdateTeam() {
  coopReviveHUD();
  if (!coop.running) {
    hudHidden('coopTeam', true);
    return;
  }
  hudHidden('coopTeam', false);
  hudHTML(
    'coopTeam',
    coop.players
      .filter((q) => q.connected)
      .map(
        (q) =>
          '<span style="--player-color:' +
          COOP_COLORS[q.pid] +
          '"><b>P' +
          (q.pid + 1) +
          '</b> ' +
          (coopLife(q) > 0 ? coopLife(q) + '♥' : 'OUT') +
          '</span>',
      )
      .join(''),
  );
  let text = '';
  if (coop.role === 'host' && coop.players.filter((q) => q.connected).length === 1)
    text = 'FRIENDS DISCONNECTED / 1× ENEMY HP';
  if (state.mode === 'play' && coopLife(coopLocal()) <= 0) text = '';
  if (state.mode === 'play' && portalList().length) {
    const living = coopLiving(),
      ready = living.filter((q) => coopAtDoor(q) !== null);
    if (ready.length) text = ready.length + '/' + living.length + ' AT EXIT / ALL SURVIVORS USE THE SAME DOOR';
  }
  if (coop.notice && performance.now() < coop.noticeUntil) text = coop.notice;
  $('coopNotice').hidden = !text;
  $('coopNotice').textContent = text;
}
function coopAtDoor(q) {
  return coopWith(q, () => {
    const port = portalList().find((port) => doorReached(port.side));
    return port ? port.side : null;
  });
}
function coopReturnLobby() {
  if (coop.role !== 'host') return;
  coop.running = false;
  coop.players = coop.players.filter((q) => q.connected).map((q) => ({ ...q, ready: q.pid === 0 }));
  state.mode = 'lobby';
  clearInputs();
  audio.stopVoice();
  audio.music(false);
  setOverlay('coopOverlay');
  $('coopWait').hidden = true;
  coopRoster();
  coopStatus('The show is back in the lobby. Ready up for a new run.');
}
