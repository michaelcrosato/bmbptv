
// The room uses the long axis of the screen. Actors and controls stay upright.
// This keeps all four doors visible in portrait, without shrinking or cropping combat.
const view = {
  w: 960,
  h: 560,
  dpr: 1,
  scale: 1,
  rotation: 0,
  portrait: false,
  cx: 480,
  cy: 280,
  safe: { t: 0, r: 0, b: 0, l: 0 },
};
let viewportFrame = 0,
  immersiveTried = false,
  touchHintUntil = 0;
const coarseQuery = matchMedia('(pointer: coarse)');
// Inverse camera rotation. All input uses this transform, including mid-turn input.
function worldVector(x, y) {
  const c = Math.cos(view.rotation),
    s = Math.sin(view.rotation);
  return { x: c * x + s * y, y: -s * x + c * y };
}
function screenVector(x, y) {
  const c = Math.cos(view.rotation),
    s = Math.sin(view.rotation);
  return { x: c * x - s * y, y: s * x + c * y };
}
function worldToScreen(x, y) {
  const v = screenVector(x - W / 2, y - H / 2);
  return { x: view.cx + v.x * view.scale, y: view.cy + v.y * view.scale };
}
function screenToWorld(x, y) {
  const v = worldVector((x - view.cx) / view.scale, (y - view.cy) / view.scale);
  return { x: W / 2 + v.x, y: H / 2 + v.y };
}
function upright(x, y, paint) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-view.rotation);
  ctx.translate(-x, -y);
  paint();
  ctx.restore();
}
function bodyPoint(unit, x, y) {
  return { x: unit.x + x, y: unit.y + y };
}
function setInputMode(isTouch) {
  touch.used = isTouch;
  document.body.classList.toggle('touch-mode', isTouch);
  $('touchHint').textContent = touchAuto
    ? 'LEFT: MOVE + AUTO-FIRE   ·   RIGHT: MANUAL AIM'
    : 'LEFT: MOVE   ·   RIGHT: AIM + FIRE';
}
function syncViewport() {
  viewportFrame = 0;
  const vv = window.visualViewport,
    w = Math.max(1, Math.round(vv?.width || innerWidth)),
    h = Math.max(1, Math.round(vv?.height || innerHeight));
  const root = document.documentElement;
  root.style.setProperty('--app-w', w + 'px');
  root.style.setProperty('--app-h', h + 'px');
  root.style.setProperty('--app-x', (vv?.offsetLeft || 0) + 'px');
  root.style.setProperty('--app-y', (vv?.offsetTop || 0) + 'px');
  const changed = w !== view.w || h !== view.h;
  view.w = w;
  view.h = h;
  view.portrait = h > w;
  const padding = getComputedStyle($('safeProbe'));
  view.safe = {
    t: parseFloat(padding.paddingTop) || 0,
    r: parseFloat(padding.paddingRight) || 0,
    b: parseFloat(padding.paddingBottom) || 0,
    l: parseFloat(padding.paddingLeft) || 0,
  };
  // The shared camera sets scale, center and angle. A resize cannot reset its turn.
  view.dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2000000 / (w * h)));
  const bw = Math.max(1, Math.round(w * view.dpr)),
    bh = Math.max(1, Math.round(h * view.dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
    ctx.imageSmoothingEnabled = false;
  }
  document.body.classList.toggle('portrait-room', view.portrait);
  if (changed && state) clearInputs(); // Screen changes reset stale touch input, not the game.
  adaptiveLayout();
}
function scheduleViewport() {
  if (!viewportFrame) viewportFrame = requestAnimationFrame(syncViewport);
}
function isNativeFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}
function enterImmersive(force = false) {
  if ((!autoFullscreen && !force) || isNativeFullscreen() || (!force && immersiveTried)) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  const el = document.documentElement,
    request = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!request) return;
  immersiveTried = true;
  try {
    const result = request.call(el, { navigationUI: 'hide' });
    if (result?.catch) result.catch(() => {});
  } catch {}
}
async function fullscreen() {
  audio.init();
  try {
    if (isNativeFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      await exit?.call(document);
    } else enterImmersive(true);
  } catch {}
}
function nativeFullscreenChanged() {
  scheduleViewport();
}
window.addEventListener('resize', scheduleViewport);
window.visualViewport?.addEventListener('resize', scheduleViewport);
window.visualViewport?.addEventListener('scroll', scheduleViewport);
window.addEventListener('orientationchange', () => {
  clearInputs();
  scheduleViewport();
  setTimeout(scheduleViewport, 150);
});
screen.orientation?.addEventListener?.('change', () => {
  clearInputs();
  scheduleViewport();
});
document.addEventListener('fullscreenchange', nativeFullscreenChanged);
document.addEventListener('webkitfullscreenchange', nativeFullscreenChanged);
coarseQuery.addEventListener?.('change', (e) => {
  clearInputs();
  setInputMode(e.matches);
});

function clearInputs() {
  keys.clear();
  mouse.down = false;
  touch.move = null;
  touch.aim = null;
}
function resetRun(demo = false) {
  adaptiveReset();
  if (demo && dev.active) devDisable();
  recordCheckpoint();
  records.run = null;
  resetGeometry(false);
  hLocal.fx = [];
  hLocal.rings = [];
  hLocal.paths.clear();
  rLocal.bits = [];
  rLocal.rings = [];
  tLocal.fx = [];
  tLocal.trails.clear();
  gRuntime.fx = [];
  gRuntime.fields.clear();
  flames = [];
  shotLines = [];
  sponsorGifts = [];
  hostDeck = {};
  enemies = [];
  bullets = [];
  enemyBullets = [];
  pickups = [];
  particles = [];
  floaters = [];
  hazards = [];
  explosions = [];
  decals = [];
  boss = null;
  state = {
    mode: demo ? 'title' : 'play',
    phase: demo ? 'demo' : 'intro',
    phaseT: 0,
    t: 0,
    round: 0,
    score: 0,
    kills: 0,
    prizes: 0,
    shots: 0,
    hits: 0,
    chain: 0,
    chainT: 0,
    mult: 1,
    continues: 2,
    usedContinues: 0,
    extraAt: EXTRA_LIFE_SCORE,
    lives: 3,
    nukes: 0,
    nukeCD: 0,
    perk: null,
    pullCD: 0,
    pullT: 0,
    pullReadyT: 0,
    exitIdle: null,
    encounter: null,
    spawnT: 0,
    spawned: 0,
    supplyT: 0,
    bonusT: 18,
    bonusValue: 0,
    caption: 'The cameras are rolling. Make it worth watching.',
    captionT: 8,
    banner: null,
    shake: 0,
    flash: 0,
    freeze: 0,
    lastCount: 4,
    win: false,
    deathTotal: 0,
    transitionTo: null,
    bonusPerfect: false,
  };
  state.boosts = { damage: 0, rate: 0, speed: 0, ammo: 0, magnet: 0 };
  state.giftChosen = false;
  state.quipT = 0;
  state.quip = '';
  state.lastHost = -20;
  state.hostQuiet = 0;
  state.introduced = {};
  p = {
    vehicle: null,
    weaponMax: BASE_WEAPON_SECONDS,
    x: 480,
    y: 350,
    r: 10,
    speed: 205,
    aim: -Math.PI / 2,
    moving: false,
    walk: 0,
    weapon: 'blaster',
    weaponT: 0,
    weaponLevel: 1,
    weaponSlots: [],
    storedWeapon: null,
    storedWeaponT: 0,
    storedWeaponMax: 0,
    fireT: 0,
    invuln: demo ? 999 : 3.5,
    invulnerabilityT: 0,
    invulnerabilityMax: INVULNERABILITY_SECONDS,
    shield: 0,
    deadT: 0,
    outSince: null,
    outSerial: 0,
    rollCD: 0,
    rollT: 0,
    rollAim: 0,
    inkOriginal: null,
    themeOriginal: null,
    giftBonus: {},
    bonuses: {},
    bonusCount: 0,
  };
  doors.forEach((d) => {
    d.open = 0;
    d.timer = 0;
    d.warn = 0;
  });
  makeFloor('pit');
  clearInputs();
  if (demo) {
    for (let i = 0; i < 24; i++) spawnEnemy(i % 7 === 0 ? 'gunner' : i % 5 === 0 ? 'runner' : 'grunt', i % 4, true);
    for (let i = 0; i < 8; i++) spawnPickup(i % 3 ? 'cash' : 'gold', rnd(160, 790), rnd(160, 430));
    spawnPickup('spread', 280, 315);
    spawnPickup('tv', 737, 200);
  } else {
    audio.resetMusic();
    announce('WELCOME, CONTESTANT!', 'Your life is the grand prize. Try not to lose it.', 'intro', 3.2);
  }
  initCircuit(demo);
  if (!demo) recordBegin();
}
function setOverlay(name) {
  document.body.dataset.mode = state.mode;
  audio.music(state.mode === 'play');
  for (const id of [
    ...X_IDS.map((id) => id + 'Guide'),
    'titleOverlay',
    'perkOverlay',
    'pauseOverlay',
    'howOverlay',
    'endOverlay',
    'mapOverlay',
    'coopOverlay',
    'recordsOverlay',
    'devOverlay',
    'gntGuide',
    'tiltGuide',
    'robGuide',
    'haloGuide',
    'gClassOverlay',
  ])
    $(id)?.classList.toggle('hidden', id !== name);
  $('touchPulse').classList.toggle('show', touch.used && state.mode === 'play');
}
function announce(title, caption, voice = '', duration = 2.5, sub = '') {
  state.hostQuiet = state.t + duration + 1;
  state.banner = { text: title, sub: sub, time: duration, max: duration };
  state.caption = caption;
  state.captionT = Math.max(duration + 2, 5);
  $('a11yStatus').textContent = caption;
  if (voice) audio.say(voice, true);
}
function finishPerkSelection(code = 'A') {
  if (state.mode !== 'perk') return;
  clearInterval(perkTimer);
  perkTimer = 0;
  code = cleanStartingPerk(code);
  state.perk = code;
  state.pullCD = 0;
  state.pullT = 0;
  state.pullReadyT = 0;
  state.nukes = code === 'A' ? 1 : 0;
  state.mode = 'play';
  touchHintUntil = clock + 6;
  $('pauseNote').textContent = 'The doors can wait.';
  setOverlay(null);
  $('startBtn').blur();
  canvas.focus({ preventScroll: true });
  updateHUD(true);
  enterImmersive();
  announce('PERK ' + code + ' LOCKED', STARTING_PERKS[code].hint, 'intro', 3.2);
  if (geoPractice) {
    enterCircuitRoom('geometry', 2);
    circuit.path = ['geometry'];
    circuit.edges = [];
    announce(
      'WARS OF GEOMETRY',
      'Room test. Scores and records are not saved.',
      '',
      3,
      '75 SECONDS / MOVE + SHOOT / STARTING PERKS OFF',
    );
  } else arcadeBeginEntrance();
}
function updatePerkCountdown() {
  if (state.mode !== 'perk') return;
  const left = Math.max(0, (perkDeadline - performance.now()) / 1000);
  $('perkCountdown').textContent = 'AUTO SELECT A IN ' + left.toFixed(1) + 's';
  if (left <= 0) finishPerkSelection('A');
}
function beginPerkSelection() {
  $('againBtn').textContent = 'PLAY AGAIN';
  $('geoExitPractice').hidden = !geoPractice;
  audio.init();
  audio.resetVoice();
  resetRun(false);
  audio.stopVoice();
  state.banner = null;
  state.mode = 'perk';
  perkDeadline = performance.now() + 10000;
  clearInterval(perkTimer);
  perkTimer = setInterval(updatePerkCountdown, 100);
  updatePerkCountdown();
  setOverlay('perkOverlay');
  $('perkA').focus({ preventScroll: true });
  updateHUD(true);
  enterImmersive();
}
function startGameLocal() {
  roomEditorEndSession();
  if (dev.active) devDisable();
  geoPractice = false;
  return beginPerkSelection();
}
function addScoreLocal(n) {
  if (state.mode === 'title') return;
  state.score += Math.round(n);
  if (circuit && state.mode === 'play') roomRecord().score += Math.round(n);
  while (state.score >= state.extraAt) {
    state.extraAt += EXTRA_LIFE_SCORE;
    state.lives++;
    floatText('EXTRA LIFE', p.x, p.y - 38, C.pink, 2);
    audio.play('power');
    state.caption = 'A new life. The show must go on.';
    state.captionT = 4;
  }
}
function floatText(s, x, y, color = C.gold, size = 1) {
  floaters.push({ text: s, x, y, vy: -28, t: 1.05, max: 1.05, color, size });
  if (floaters.length > 35) {
    const i = floaters.findIndex((f) => f.damage);
    floaters.splice(i < 0 ? 0 : i, 1);
  }
}
function floatDamage(target, amount, shield = false) {
  if (
    !dv('inspect.damageNumbers', false) ||
    !devSessionAllowed() ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    state.mode === 'title'
  )
    return;
  const hits = floaters.filter((f) => f.damage),
    near = hits.filter((f) => Math.hypot(f.x - target.x, f.y - target.y) < 40),
    last = near.at(-1),
    lane = !last ? 0 : last.lane === 0 ? -1 : last.lane === -1 ? 1 : 0;
  // Separate rapid hits into columns and lift older numbers before reusing a column.
  for (const f of near) if (f.lane === lane) f.stack++;
  if (hits.length >= 20 || floaters.length >= 35) {
    if (!hits.length) return;
    floaters.splice(floaters.indexOf(hits[0]), 1);
  }
  floaters.push({
    damage: true,
    text: amount < 0.01 ? '<0.01' : String(Number(amount.toFixed(2))),
    x: target.x,
    y: target.y,
    vy: 0,
    t: 0.85,
    max: 0.85,
    color: shield ? '#83e7ff' : '#ffe6a1',
    offset: Math.max(12, target.r || 0) + 14,
    lane,
    stack: 0,
  });
}
function drawDamageNumbers() {
  if (!dv('inspect.damageNumbers', false) || !devSessionAllowed()) return;
  const size = Math.max(12, 11 / view.scale);
  ctx.save();
  ctx.font = 'bold ' + size + 'px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#071321';
  ctx.lineJoin = 'round';
  for (const f of floaters)
    if (f.damage) {
      ctx.globalAlpha = clamp(f.t / 0.22, 0, 1);
      ctx.fillStyle = f.color;
      upright(f.x, f.y, () => {
        const x = f.x + f.lane * size * 4.5,
          y = f.y - f.offset - (f.max - f.t) * 38 - f.stack * size * 1.35 - Math.abs(f.lane) * 6;
        ctx.strokeText(f.text, x, y);
        ctx.fillText(f.text, x, y);
      });
    }
  ctx.restore();
}
function spark(x, y, color, count = 7, speed = 90) {
  count = Math.round(count * dv('fx.particles', 1));
  for (let i = 0; i < count; i++) {
    const a = rnd(0, TAU),
      v = rnd(speed * 0.3, speed);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - rnd(0, 15),
      t: rnd(0.16, 0.45),
      max: 0.5,
      c: color,
      size: irnd(2, 4),
      gravity: 100,
    });
  }
  if (particles.length > 650) particles.splice(0, particles.length - 650);
}
function explode(x, y, r = 40, color = '#ffb157', quiet = false) {
  explosions.push({ x, y, r, t: 0, max: 0.48, color });
  spark(x, y, color, Math.ceil(r * 0.45), r * 3);
  spark(x, y, '#f7e5a2', Math.ceil(r * 0.14), r * 2);
  state.shake = Math.max(state.shake, Math.min(8, r / 14));
  if (!quiet) audio.play('boom');
}
function decal(x, y, type = 0) {
  decals.push({ x, y, type, rot: rnd(0, TAU), size: rnd(5, 11) });
  if (decals.length > 140) decals.shift();
}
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
