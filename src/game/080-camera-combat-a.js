import { ARENA_H, ARENA_W, C, EXTRA_LIFE_SCORE, TAU } from '../core/constants.js';
import { $, canvas, ctx } from '../core/dom.js';
import { X_IDS } from '../rooms/experiment/room.js';
import { gRuntime } from '../rooms/gauntlet/room.js';
import { resetGeometry } from '../rooms/geometry/room.js';
import { hLocal } from '../rooms/halo/render.js';
import { rLocal } from '../rooms/robotron/render.js';
import { tLocal } from '../rooms/tilt/render.js';
import { doors } from '../content/doors.js';
import { STARTING_PERKS } from '../content/weapons.js';
import { clamp, irnd, rnd, seedRun, settings } from './010-core.js';
import { ENTITY_CAPS, clearArena, makePlayer, makeState, pres, setMode, world } from './018-state.js';
import { audio } from './020-audio.js';
import { keys, makeFloor, mouse, touch } from './030-font-sprites-prizes.js';
import { cleanStartingPerk } from './040-weapons-perks.js';
import { spawnEnemy } from './085-camera-combat-b.js';
import { spawnPickup } from './090-pickups-damage.js';
import { arcadeBeginEntrance } from './110-secrets-arcade-stage.js';
import { initCircuit, roomRecord } from './165-rooms-blueprints-b.js';
import { enterCircuitRoom } from './180-circuit-travel.js';
import { updateHUD } from './230-render-hud.js';
import { recordBegin, recordCheckpoint, records } from './280-records.js';
import { dev, dv } from './415-dev-tools-b.js';
import { devDisable, devSessionAllowed } from './420-dev-tools-2.js';
import { adaptiveLayout, adaptiveReset } from './460-adaptive-geometry.js';
import { menuUI } from './520-menu.js';
import { menuSync } from './540-contestant-pass-2.js';
import { roomEditorEndSession, roomEditorHUD } from './570-room-editor-1.js';
import { flight, flightBegin, flightRecordAction, flightStart } from './985-flight-recorder.js';
// The room uses the long axis of the screen. Actors and controls stay upright.
// This keeps all four doors visible in portrait, without shrinking or cropping combat.
/**
 * @typedef {object} View The screen and camera.
 * @property {number} w
 * @property {number} h
 * @property {number} dpr
 * @property {number} scale
 * @property {number} rotation
 * @property {boolean} portrait
 * @property {number} cx
 * @property {number} cy
 * @property {{ t: number, r: number, b: number, l: number }} safe
 * @property {number} cameraX Set by cameraLayout (480-view-route.js) on every frame from the first, before anything reads it.
 * @property {number} cameraY Set with cameraX.
 * @property {number} turnProgress Set with cameraX.
 */
/** @typedef {Document & { webkitFullscreenElement?: Element | null, webkitExitFullscreen?: () => Promise<void> }} WebkitDocument */
/** @typedef {HTMLElement & { webkitRequestFullscreen?: (options?: FullscreenOptions) => Promise<void> }} WebkitElement */
export const view = /** @type {View} */ ({
  w: 960,
  h: 560,
  dpr: 1,
  scale: 1,
  rotation: 0,
  portrait: false,
  cx: 480,
  cy: 280,
  safe: { t: 0, r: 0, b: 0, l: 0 },
});
export const coarseQuery = matchMedia('(pointer: coarse)');
// Inverse camera rotation. All input uses this transform, including mid-turn input.
/**
 * @param {number} x
 * @param {number} y
 */
export function worldVector(x, y) {
  const c = Math.cos(view.rotation),
    s = Math.sin(view.rotation);
  return { x: c * x + s * y, y: -s * x + c * y };
}
/**
 * @param {number} x
 * @param {number} y
 */
export function screenVector(x, y) {
  const c = Math.cos(view.rotation),
    s = Math.sin(view.rotation);
  return { x: c * x - s * y, y: s * x + c * y };
}
/**
 * @param {number} x
 * @param {number} y
 */
export function worldToScreen(x, y) {
  const v = screenVector(x - ARENA_W / 2, y - ARENA_H / 2);
  return { x: view.cx + v.x * view.scale, y: view.cy + v.y * view.scale };
}
/**
 * @param {number} x
 * @param {number} y
 */
export function screenToWorld(x, y) {
  const v = worldVector((x - view.cx) / view.scale, (y - view.cy) / view.scale);
  return { x: ARENA_W / 2 + v.x, y: ARENA_H / 2 + v.y };
}
/**
 * @param {number} x
 * @param {number} y
 * @param {() => void} paint
 */
export function upright(x, y, paint) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-view.rotation);
  ctx.translate(-x, -y);
  paint();
  ctx.restore();
}
/**
 * @param {Point} unit
 * @param {number} x
 * @param {number} y
 */
export function bodyPoint(unit, x, y) {
  return { x: unit.x + x, y: unit.y + y };
}
/** @param {boolean} isTouch */
export function setInputMode(isTouch) {
  touch.used = isTouch;
  document.body.classList.toggle('touch-mode', isTouch);
  $('touchHint').textContent = settings.touchAuto
    ? 'LEFT: MOVE + AUTO-FIRE   ·   RIGHT: MANUAL AIM'
    : 'LEFT: MOVE   ·   RIGHT: AIM + FIRE';
}
export function syncViewport() {
  pres.viewportFrame = 0;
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
  if (changed && world.state) clearInputs(); // Screen changes reset stale touch input, not the game.
  adaptiveLayout();
}
export function scheduleViewport() {
  if (!pres.viewportFrame) pres.viewportFrame = requestAnimationFrame(syncViewport);
}
export function isNativeFullscreen() {
  return Boolean(document.fullscreenElement || /** @type {WebkitDocument} */ (document).webkitFullscreenElement);
}
export function enterImmersive(force = false) {
  if ((!settings.autoFullscreen && !force) || isNativeFullscreen() || (!force && pres.immersiveTried)) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  const el = /** @type {WebkitElement} */ (document.documentElement),
    request = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!request) return;
  pres.immersiveTried = true;
  try {
    const result = request.call(el, { navigationUI: 'hide' });
    if (result?.catch) result.catch(() => {});
  } catch {}
}
export async function fullscreen() {
  audio.init();
  try {
    if (isNativeFullscreen()) {
      const exit = document.exitFullscreen || /** @type {WebkitDocument} */ (document).webkitExitFullscreen;
      await exit?.call(document);
    } else enterImmersive(true);
  } catch {}
}
export function nativeFullscreenChanged() {
  scheduleViewport();
}
export function viewportListenersSetup() {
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
}

export function clearInputs() {
  keys.clear();
  mouse.down = false;
  touch.move = null;
  touch.aim = null;
}
export function resetRun(demo = false) {
  if (!demo) {
    seedRun(flight.forcedSeed);
    flight.forcedSeed = undefined;
    flightBegin();
  }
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
  clearArena();
  world.hostDeck = {};
  world.state = makeState(demo);
  world.p = makePlayer(demo);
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
/** @param {string | null} name The overlay element id to show (null: none). */
export function setOverlayLocal(name) {
  document.body.dataset.mode = world.state.mode;
  audio.music(world.state.mode === 'play');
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
  $('touchPulse').classList.toggle('show', touch.used && world.state.mode === 'play');
}
// menuUI.ready is set by menuSetup and roomEditorOverlayEl by roomEditorSetup; until then their overlays don't exist.
/** @param {string | null} name */
export function setOverlay(name) {
  setOverlayLocal(name);
  if (menuUI.ready)
    for (const id of ['menuSettingsOverlay', 'menuConfirmOverlay', 'geoGuide', 'menuFeaturedOverlay'])
      $(id).classList.toggle('hidden', id !== name);
  if (pres.roomEditorOverlayEl) pres.roomEditorOverlayEl.classList.toggle('hidden', name !== 'roomEditorOverlay');
  menuSync(name);
  if (pres.roomEditorOverlayEl) roomEditorHUD();
}
/**
 * @param {string} title
 * @param {string} caption
 */
export function announce(title, caption, voice = '', duration = 2.5, sub = '') {
  world.state.hostQuiet = world.state.t + duration + 1;
  world.state.banner = { text: title, sub: sub, time: duration, max: duration };
  world.state.caption = caption;
  world.state.captionT = Math.max(duration + 2, 5);
  $('a11yStatus').textContent = caption;
  if (voice) audio.say(voice, true);
}
export function finishPerkSelection(code = 'A') {
  if (world.state.mode !== 'perk') return;
  clearInterval(pres.perkTimer);
  pres.perkTimer = 0;
  code = cleanStartingPerk(code);
  world.p.perk = code;
  world.p.pullCD = 0;
  world.p.pullT = 0;
  world.p.pullReadyT = 0;
  world.p.nukes = code === 'A' ? 1 : 0;
  setMode('play');
  pres.touchHintUntil = pres.clock + 6;
  $('pauseNote').textContent = 'The doors can wait.';
  setOverlay(null);
  $('startBtn').blur();
  canvas.focus({ preventScroll: true });
  updateHUD(true);
  enterImmersive();
  announce('PERK ' + code + ' LOCKED', STARTING_PERKS[code].hint, 'intro', 3.2);
  if (world.geoPractice) {
    enterCircuitRoom('geometry', 2);
    world.circuit.path = ['geometry'];
    world.circuit.edges = [];
    announce(
      'WARS OF GEOMETRY',
      'Room test. Scores and records are not saved.',
      '',
      3,
      '75 SECONDS / MOVE + SHOOT / STARTING PERKS OFF',
    );
  } else arcadeBeginEntrance();
}
export function updatePerkCountdown() {
  if (world.state.mode !== 'perk') return;
  const left = Math.max(0, (pres.perkDeadline - performance.now()) / 1000);
  $('perkCountdown').textContent = 'AUTO SELECT A IN ' + left.toFixed(1) + 's';
  if (left <= 0 && !flight.replaying) {
    flightRecordAction('autoPerk');
    finishPerkSelection('A');
  }
}
export function beginPerkSelection() {
  flightStart('normal');
  $('againBtn').textContent = 'PLAY AGAIN';
  $('geoExitPractice').hidden = !world.geoPractice;
  audio.init();
  audio.resetVoice();
  resetRun(false);
  audio.stopVoice();
  world.state.banner = null;
  setMode('perk');
  pres.perkDeadline = performance.now() + 10000;
  clearInterval(pres.perkTimer);
  pres.perkTimer = setInterval(updatePerkCountdown, 100);
  updatePerkCountdown();
  setOverlay('perkOverlay');
  $('perkA').focus({ preventScroll: true });
  updateHUD(true);
  enterImmersive();
}
export function startGameLocal() {
  roomEditorEndSession();
  if (dev.active) devDisable();
  world.geoPractice = false;
  return beginPerkSelection();
}
/** @param {number} n */
export function addScoreLocal(n, pl = world.p) {
  if (world.state.mode === 'title') return;
  world.state.score += Math.round(n);
  if (world.circuit && world.state.mode === 'play') roomRecord().score += Math.round(n);
  while (world.state.score >= world.state.extraAt) {
    world.state.extraAt += EXTRA_LIFE_SCORE;
    pl.lives++;
    floatText('EXTRA LIFE', pl.x, pl.y - 38, C.pink, 2);
    audio.play('power');
    world.state.caption = 'A new life. The show must go on.';
    world.state.captionT = 4;
  }
}
/**
 * @param {string} s
 * @param {number} x
 * @param {number} y
 * @param {string} [color]
 * @param {number} [size]
 */
export function floatText(s, x, y, color = C.gold, size = 1) {
  world.floaters.push({ text: s, x, y, vy: -28, t: 1.05, max: 1.05, color, size });
  if (world.floaters.length > 35) {
    const i = world.floaters.findIndex((f) => f.damage);
    world.floaters.splice(i < 0 ? 0 : i, 1);
  }
}
/**
 * @param {Thing} target Whatever was hit (an enemy, the boss, a player).
 * @param {number} amount
 */
export function floatDamage(target, amount, shield = false) {
  if (
    !(dev.active && dv('inspect.damageNumbers')) ||
    !devSessionAllowed() ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    world.state.mode === 'title'
  )
    return;
  const hits = world.floaters.filter((f) => f.damage),
    near = hits.filter((f) => Math.hypot(f.x - target.x, f.y - target.y) < 40),
    last = near.at(-1),
    lane = !last ? 0 : last.lane === 0 ? -1 : last.lane === -1 ? 1 : 0;
  // Separate rapid hits into columns and lift older numbers before reusing a column.
  for (const f of near) if (f.lane === lane) f.stack++;
  if (hits.length >= 20 || world.floaters.length >= ENTITY_CAPS.floaters) {
    if (!hits.length) return;
    world.floaters.splice(world.floaters.indexOf(hits[0]), 1);
  }
  world.floaters.push({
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
export function drawDamageNumbers() {
  if (!(dev.active && dv('inspect.damageNumbers')) || !devSessionAllowed()) return;
  const size = Math.max(12, 11 / view.scale);
  ctx.save();
  ctx.font = 'bold ' + size + 'px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#071321';
  ctx.lineJoin = 'round';
  for (const f of world.floaters)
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
/**
 * @param {number} x
 * @param {number} y
 * @param {string} color
 */
export function spark(x, y, color, count = 7, speed = 90) {
  count = Math.round(count * dv('fx.particles'));
  for (let i = 0; i < count; i++) {
    const a = rnd(0, TAU),
      v = rnd(speed * 0.3, speed);
    world.particles.push({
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
  if (world.particles.length > 650) world.particles.splice(0, world.particles.length - 650);
}
/**
 * @param {number} x
 * @param {number} y
 */
export function explode(x, y, r = 40, color = '#ffb157', quiet = false) {
  world.explosions.push({ x, y, r, t: 0, max: 0.48, color });
  spark(x, y, color, Math.ceil(r * 0.45), r * 3);
  spark(x, y, '#f7e5a2', Math.ceil(r * 0.14), r * 2);
  world.state.shake = Math.max(world.state.shake, Math.min(8, r / 14));
  if (!quiet) audio.play('boom');
}
/**
 * @param {number} x
 * @param {number} y
 */
export function decal(x, y, type = 0) {
  world.decals.push({ x, y, type, rot: rnd(0, TAU), size: rnd(5, 11) });
  if (world.decals.length > ENTITY_CAPS.decals) world.decals.shift();
}
