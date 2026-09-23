import { STEP } from '../core/constants.js';
import { $, canvas } from '../core/dom.js';
import { gChoiceUI, update } from '../rooms/gauntlet/class-choice.js';
import { gSetHero, isGauntlet } from '../rooms/gauntlet/gauntlet-1.js';
import { geo } from '../rooms/geometry/geometry-1.js';
import { H_SPECS } from '../rooms/halo/data.js';
import { hPlayerInit, isHalo } from '../rooms/halo/halo-1.js';
import { BOOSTS } from '../content/boosts.js';
import { ENEMY_SPECS } from '../content/enemies.js';
import { WEAPONS } from '../content/weapons.js';
import { STORAGE, clamp, coop } from './010-core.js';
import { TUNING } from './015-tuning.js';
import { EXIT_PHASES, PRIZE_PHASES, pres, setMode, setPhase, world } from './018-state.js';
import { audio } from './020-audio.js';
import { currentPerk, pickupSpecialWeapon, resetWeaponInventory, weaponDurationValue } from './040-weapons-perks.js';
import { clearInputs, enterImmersive, resetRun, setOverlay } from './080-camera-combat-a.js';
import { wipeCapacity } from './085-camera-combat-b.js';
import { arcadeInputBlocked } from './110-secrets-arcade-stage.js';
import { SECRETS, roomDef, roomRecord, roomSpawnProfile } from './165-rooms-blueprints-b.js';
import { enterCircuitRoom } from './180-circuit-travel.js';
import { updateHUD } from './230-render-hud.js';
import { recordCheckpoint, records } from './280-records.js';
import { DEV_SCHEMA, DEV_TOUR_ROUTE, devRoomChoices } from './410-dev-tools-1.js';
import { dev, dv } from './415-dev-tools-b.js';
import { devSelectTab, devSyncUI } from './425-dev-tools-b.js';
import { devReadouts, devUpdateBadge } from './430-dev-tools-3.js';
import { endRun } from './450-dev-wrap.js';
import { menuUI } from './520-menu.js';
import { roomEditorEndSession } from './570-room-editor-1.js';
import { flightStart } from './985-flight-recorder.js';
export function devPersist() {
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
export function devStatus(text) {
  dev.lastStatus = text;
  const el = $('devStatus');
  if (el) el.textContent = text;
}
export function devChanged() {
  return Object.values(DEV_SCHEMA).filter((f) => dev.values[f.key] !== f.value).length;
}
export function devSessionAllowed() {
  return coop.role === 'solo' && !coop.running && !coop.starting;
}
export function devActivate() {
  if (!devSessionAllowed()) return false;
  if (!dev.active) {
    recordCheckpoint();
    records.run = null;
    if (world.p) world.p.record = null;
    dev.active = true;
    world.geoPractice = false;
    $('geoExitPractice').hidden = true;
  }
  if (world.state) world.state.devTest = true;
  return true;
}
export function devDisable() {
  dev.active = false;
  dev.tour = null;
  world.floaters = world.floaters.filter((f) => !f.damage);
  records.run = null;
  if (world.p) world.p.record = null;
  for (const id of ['devDock', 'devBadge', 'devInspectBar', 'devDiagnostics']) $(id)?.setAttribute('hidden', '');
}
export function devProfile(id) {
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
export function devEnemyTune(e) {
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
export function devBossTune() {
  if (!world.boss || !dev.active) return;
  const ratio = world.boss.hp / world.boss.maxHp;
  world.boss.baseHp = dev.values['boss.hp'];
  world.boss.hpScale = dev.values['test.healthScale'];
  world.boss.maxHp = world.boss.baseHp * world.boss.hpScale;
  world.boss.hp = Math.max(0.001, world.boss.maxHp * ratio);
}
export function devWeaponTime(type, q = world.p) {
  if (type === undefined) type = q?.weapon;
  return weaponDurationValue(type, q);
}
export function devApplyLive(key) {
  if (key === 'inspect.damageNumbers' && !dev.values[key]) world.floaters = world.floaters.filter((f) => !f.damage);
  if (!dev.active) return;
  if (key === 'fx.cap') geo.particles.splice(0, Math.max(0, geo.particles.length - dev.values[key]));
  if (key?.startsWith('boost.')) world.state.boosts[key.slice(6)] = dev.values[key];
  world.p.nukes = Math.min(world.p.nukes, wipeCapacity());
  if (key === 'enemy.fire' && !dev.values[key]) {
    for (const e of world.enemies) {
      e.lock = false;
      e.tell = 0;
    }
  }
  updateHUD(true);
  devReadouts();
  devUpdateBadge();
}
export function devLoadout() {
  if (!dev.active) return;
  world.p.vehicle = null;
  world.p.r = 10;
  world.p.deadT = 0;
  world.state.deathWait = 0;
  world.p.lives = dev.values['test.lives'];
  world.p.shield = dev.values['test.shield'];
  world.p.invulnerabilityT = 0;
  world.p.invulnerabilityMax = TUNING['pickup.invulnerabilitySeconds'];
  world.p.invuln = dev.values['test.skipIntro'] ? 0 : 2.5;
  world.p.perk = dev.values['test.perk'];
  world.p.nukes = currentPerk() === 'A' ? wipeCapacity() : 0;
  world.p.nukeCD = 0;
  world.p.pullCD = 0;
  world.p.pullT = 0;
  for (const k of Object.keys(BOOSTS)) world.state.boosts[k] = dev.values['boost.' + k];
  devEquip(dev.values['test.weapon']);
  if (currentPerk() === 'E')
    for (const key of ['test.stored', 'test.third'])
      if (dev.values[key] !== 'none') pickupSpecialWeapon(dev.values[key]);
  if (currentPerk() === 'F') world.p.weaponLevel = Math.round(dev.values['test.weaponLevel']);
  world.p.storedWeapon =
    currentPerk() === 'B' && dev.values['test.stored'] !== 'none' ? dev.values['test.stored'] : null;
  world.p.storedWeaponMax = world.p.storedWeapon ? devWeaponTime(world.p.storedWeapon) : 0;
  world.p.storedWeaponT = world.p.storedWeaponMax;
  if (isGauntlet()) {
    gSetHero(world.p, dev.values['gnt.hero'], true);
    world.p.gPotions = Math.min(dev.values['gnt.startPotions'], dev.values['gnt.potionCap']);
    world.p.gPotionCD = 0;
  }
  if (isHalo()) {
    hPlayerInit(world.p, true);
    if (currentPerk() === 'F') for (const gun of world.p.hGuns) gun.level = Math.round(dev.values['test.weaponLevel']);
  }
  updateHUD(true);
}
export function devEquip(type) {
  if (!dev.active || !WEAPONS[type]) return;
  resetWeaponInventory(type);
  updateHUD(true);
}
export function devSetBossPhase(phase) {
  if (!dev.active || !world.boss || world.boss.dead) return false;
  phase = clamp(Math.round(phase), 1, 3);
  const b = world.boss;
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
  world.state.phaseT = 0;
  world.state.banner = null;
  world.enemyBullets = [];
  world.hazards = [];
  return true;
}
export function devEnterRoom(id, clean = true) {
  if (!dev.active || !Object.hasOwn(devRoomChoices, id)) return;
  if (clean) {
    delete world.circuit.records[id];
    if (SECRETS[id]) {
      roomRecord(SECRETS[id].parent).cleared = true;
      roomRecord(SECRETS[id].parent).gift = true;
      roomRecord(SECRETS[id].parent).secretUnlocked = true;
    }
  }
  world.circuit.travel = null;
  world.state.transitionTo = null;
  world.state.win = false;
  world.state.deathWait = 0;
  world.state.freeze = 0;
  world.state.exitIdle = null;
  enterCircuitRoom(id, Number(dev.values['test.entry']));
  if (id === 'house') {
    devBossTune();
    if (dev.values['test.skipIntro'] || dev.values['boss.startPhase'] !== '1')
      devSetBossPhase(Number(dev.values['boss.startPhase']));
  }
  if (dev.values['test.skipIntro']) {
    world.state.banner = null;
    if (PRIZE_PHASES.includes(world.state.phase)) world.state.phaseT = 2;
  }
  dev.room = id;
  devUpdateBadge();
}
export function devStart(...args) {
  if (world.state.mode === 'dev' || world.state.mode === 'devStep') menuUI.practice = null;
  devStartRoom(...args);
  if (world.state.mode === 'play') enterImmersive();
  if (world.state.gClassChoice?.active) {
    setMode('classChoice');
    setOverlay('gClassOverlay');
    gChoiceUI();
  }
}
export function devStartRoom(id = dev.values['test.room'], phase = null, all = false) {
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
  clearInterval(pres.perkTimer);
  pres.perkTimer = 0;
  audio.init();
  audio.resetVoice();
  flightStart('dev', { id, all });
  resetRun(false);
  world.state.devTest = true;
  setMode('play');
  world.p.perk = dev.values['test.perk'];
  if (all) dev.tour = { active: true, index: 0, wait: null, finished: false };
  devEnterRoom(id);
  world.circuit.path = [id];
  world.circuit.edges = [];
  devLoadout();
  audio.stopVoice();
  dev.returnMode = 'play';
  setOverlay(null);
  $('devDock').hidden = true;
  clearInputs();
  canvas.focus({ preventScroll: true });
  pres.touchHintUntil = pres.clock + 4;
  updateHUD(true);
  devUpdateBadge();
}
export function devStartAll() {
  devStart(DEV_TOUR_ROUTE[0], null, true);
}
export function devTourNextId() {
  return DEV_TOUR_ROUTE[(dev.tour?.index ?? -1) + 1] || 'finish';
}
export function devTourEntered(id) {
  const index = DEV_TOUR_ROUTE.indexOf(id);
  if (index < 0) return;
  dev.tour.index = index;
  dev.tour.wait = null;
  if (dev.values['tour.refill']) devLoadout();
}
export function devTourNext() {
  if (!dev.active || !dev.tour?.active || !devSessionAllowed() || !['play', 'devStep'].includes(world.state.mode))
    return;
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
export function devTourStep(dt) {
  if (
    !dev.active ||
    !dev.tour?.active ||
    !devSessionAllowed() ||
    world.state.mode !== 'play' ||
    dev.stepBusy ||
    arcadeInputBlocked() ||
    world.state.gClassChoice?.active ||
    world.p.deadT > 0 ||
    world.p.lives <= 0 ||
    world.state.deathWait > 0
  )
    return;
  if (!EXIT_PHASES.includes(world.state.phase)) {
    dev.tour.wait = null;
    return;
  }
  if (dev.tour.wait === null) dev.tour.wait = dev.values['tour.delay'];
  dev.tour.wait = Math.max(0, dev.tour.wait - dt);
  if (dev.tour.wait === 0) devTourNext();
}
export function devTourLabel() {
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
export function devResume() {
  if (!dev.active) return;
  if (world.state.mode === 'end' || dev.returnMode === 'end' || world.p.lives <= 0) {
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
export function devExit() {
  if (!devSessionAllowed()) return;
  roomEditorEndSession();
  devDisable();
  world.geoPractice = false;
  clearInterval(pres.perkTimer);
  pres.perkTimer = 0;
  audio.stopVoice();
  resetRun(true);
  setOverlay('titleOverlay');
  $('startBtn').focus({ preventScroll: true });
  updateHUD(true);
  devUpdateBadge();
}
export function devOpen() {
  if (!world.state || !['title', 'play', 'pause', 'end', 'devStep', 'dev'].includes(world.state.mode)) return;
  if (world.state.mode === 'dev') {
    devClose();
    return;
  }
  dev.returnMode = world.state.mode;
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
export function devClose() {
  if (world.state.mode !== 'dev') return;
  setMode(dev.returnMode);
  setOverlay(
    { title: 'titleOverlay', pause: 'pauseOverlay', end: 'endOverlay', devStep: null }[world.state.mode] || null,
  );
  $('devDock').hidden = world.state.mode !== 'devStep';
  clearInputs();
  (dev.focus?.isConnected ? dev.focus : canvas).focus({ preventScroll: true });
  updateHUD(true);
  devUpdateBadge();
}
export function devInspect() {
  if (!dev.active) {
    devStatus('Start a test first.');
    return;
  }
  if (world.state.mode === 'end' || dev.returnMode === 'end' || world.p.lives <= 0) {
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
export function devAdvance(frames) {
  if (!dev.active || dev.stepBusy || !['dev', 'devStep'].includes(world.state.mode)) return;
  dev.stepBusy = true;
  const back = world.state.mode;
  setMode('play');
  clearInputs();
  try {
    for (let i = 0; i < frames && world.state.mode === 'play'; i++) update(STEP);
    if (world.state.mode === 'play') setMode(back);
    else dev.returnMode = world.state.mode;
  } finally {
    dev.stepBusy = false;
    setOverlay(world.state.mode === 'dev' ? 'devOverlay' : world.state.mode === 'end' ? 'endOverlay' : null);
    $('devDock').hidden = world.state.mode !== 'devStep';
    updateHUD(true);
    devReadouts();
  }
}
