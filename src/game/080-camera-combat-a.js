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
function setOverlayLocal(name) {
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
// menuUI.ready is set by menuSetup and roomEditorOverlayEl by roomEditorSetup; until then their overlays don't exist.
function setOverlay(name) {
  setOverlayLocal(name);
  if (menuUI.ready) {
    for (const id of ['menuSettingsOverlay', 'menuConfirmOverlay', 'geoGuide', 'menuFeaturedOverlay'])
      $(id).classList.toggle('hidden', id !== name);
    menuSync(name);
  }
  if (roomEditorOverlayEl) {
    roomEditorOverlayEl.classList.toggle('hidden', name !== 'roomEditorOverlay');
    menuSync(name);
    roomEditorHUD();
  }
}
const ANNOUNCE_MAX_SECONDS = 2.2;
function announce(title, caption, voice = '', duration = 2.5, sub = '') {
  duration = Math.min(ANNOUNCE_MAX_SECONDS, duration);
  sub = '';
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
    !(dev.active && dv('inspect.damageNumbers')) ||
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
  if (!(dev.active && dv('inspect.damageNumbers')) || !devSessionAllowed()) return;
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
  count = Math.round(count * dv('fx.particles'));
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
