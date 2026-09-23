import { C, EXTRA_LIFE_SCORE } from '../core/constants.js';
import { $, canvas } from '../core/dom.js';
import { dist, money, rnd, timeString } from '../core/math.js';
import { seedRun } from '../core/random.js';
import { save, settings } from '../core/storage.js';
import { gRuntime } from '../rooms/gauntlet/room.js';
import { resetGeometry } from '../rooms/geometry/room.js';
import { hLocal } from '../rooms/halo/render.js';
import { activeRoom } from '../rooms/registry.js';
import { rLocal } from '../rooms/robotron/render.js';
import { tLocal } from '../rooms/tilt/render.js';
import { doors } from '../content/doors.js';
import { audio } from '../audio/audio.js';
import { flight, flightBegin } from '../dev/flight-recorder.js';
import { recordBegin, recordCheckpoint, recordSync, records } from '../game/280-records.js';
import { dev } from '../game/415-dev-tools-b.js';
import { devDisable } from '../game/420-dev-tools-2.js';
import { roomEditorEndSession } from '../game/570-room-editor-1.js';
import { clearInputs } from '../input/keys.js';
import { makeFloor } from '../render/floor.js';
import { updateHUD } from '../render/hud.js';
import { adaptiveReset } from './adaptive.js';
import { initCircuit, roomRecord } from './circuit.js';
import { floatText } from './effects.js';
import { spawnEnemy } from './enemies.js';
import { selectedPerk } from './perks.js';
import { spawnPickup } from './pickups.js';
import { grantInvulnerability } from './player.js';
import { clearArena, makePlayer, makeState, setMode, world } from './state.js';
import { resetWeaponInventory } from './weapons.js';
import { announce, setOverlay } from '../ui/overlays.js';
import { beginPerkSelection } from '../ui/perk-choice.js';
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
/** @param {boolean} won */
export function endRunLocal(won) {
  setMode('end');
  world.state.win = won;
  recordCheckpoint();
  void recordSync();
  world.state.caption = won
    ? 'Broadcast complete. The grand prize is yours.'
    : 'Signal lost. Use a free credit to return to this room.';
  world.state.captionT = 999;
  clearInputs();
  if (won) {
    audio.stopVoice();
    audio.say('win', true);
  } else audio.finishDeathVoice();
  const newBest = !world.geoPractice && !dev.active && !world.state.devTest && world.state.score > settings.best;
  if (newBest) {
    settings.best = world.state.score;
    save();
  }
  $('endEyebrow').textContent = won ? 'BROADCAST COMPLETE' : 'SIGNAL LOST';
  $('endHeading').textContent = won ? 'YOU BROKE THE BANK.' : 'OFF THE AIR.';
  $('endScore').textContent = money(world.state.score);
  $('endKills').textContent = world.state.kills;
  $('endPrizes').textContent = world.state.prizes;
  $('endTime').textContent = timeString(world.state.t);
  $('endRankLabel').textContent = won ? 'SHOW RATING' : 'THE SHOW IS NOT OVER';
  $('endRank').textContent = won
    ? world.state.usedContinues > 0
      ? 'B · CROWD FAVORITE'
      : world.state.deathTotal < 3
        ? 'S · PRIME TIME'
        : 'A · MAIN EVENT'
    : world.state.continues + ' FREE CREDIT' + (world.state.continues === 1 ? '' : 'S') + ' LEFT';
  $('continueBtn').style.display = !won && world.state.continues > 0 ? 'flex' : 'none';
  $('continueBtn').textContent =
    'BACK ON AIR · ' + world.state.continues + ' CREDIT' + (world.state.continues === 1 ? '' : 'S');
  $('againBtn').textContent = won ? 'PLAY AGAIN' : 'NEW CONTESTANT';
  $('againBtn').className = won || world.state.continues <= 0 ? 'primary' : 'secondary';
  $('endNote').textContent = newBest
    ? settings.storageOK
      ? 'NEW HIGH SCORE · Saved on this device.'
      : 'NEW HIGH SCORE · Saved for this session only.'
    : won
      ? 'All prizes are fictional. The glory is real.'
      : 'Continue from this room, or start a new run.';
  setOverlay('endOverlay');
  $('a11yStatus').textContent = (won ? 'You won. ' : 'Game over. ') + 'Total winnings: ' + money(world.state.score);
  updateHUD(true);
  if (world.geoPractice) {
    $('endEyebrow').textContent = 'WARS OF GEOMETRY TEST';
    $('endHeading').textContent = won ? 'GRID CLEARED.' : 'TRY ANOTHER LINE.';
    $('endNote').textContent = 'Practice only. Scores and player records were not saved.';
    $('againBtn').textContent = 'PLAY THE FULL SHOW';
    $('endRankLabel').textContent = 'ROOM TEST';
    $('endRank').textContent = 'NO RECORD SAVED';
  }
}
export function continueGameLocal() {
  if (world.state.mode !== 'end' || world.state.win || world.state.continues <= 0) return;
  audio.stopVoice();
  world.state.continues--;
  world.state.usedContinues++;
  roomRecord().continues++;
  setMode('play');
  world.p.lives = 3;
  world.state.deathWait = 0;
  world.p.vehicle = null;
  world.p.r = 10;
  world.p.deadT = 0;
  world.p.outSince = null;
  grantInvulnerability();
  world.p.invuln = 4;
  world.p.shield = 6;
  resetWeaponInventory('spread');
  world.p.nukes = selectedPerk() === 'A' ? world.p.nukes : 0;
  world.p.x = 480;
  world.p.y = 408;
  world.enemies = world.enemies.filter((e) => activeRoom()?.keepOnRespawn?.(e) || dist(e, world.p) > 160);
  activeRoom()?.respawnPlayer?.(world.p);
  world.enemyBullets = [];
  world.hazards = [];
  clearInputs();
  audio.init();
  announce('BACK ON AIR!', 'Our next contestant looks strangely familiar.', 'luckNeed', 2);
  setOverlay(null);
  canvas.focus({ preventScroll: true });
  updateHUD(true);
}
