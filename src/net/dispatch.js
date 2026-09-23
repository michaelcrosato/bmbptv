import { EXTRA_LIFE_SCORE } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { dist } from '../core/math.js';
import { activeRoom } from '../rooms/registry.js';
import { dv } from '../game/415-dev-tools-b.js';
import { endRun } from '../game/450-dev-wrap.js';
import { coopBroadcast, coopEvent } from './link.js';
import { coopPrepareMotion, coopTakeMotion } from './motion.js';
import { coopAction, coopAtDoor, coopReturnLobby } from './session.js';
import { coopSnapshot } from './snapshot.js';
import { coop } from './state.js';
import { updateExpansionLocal } from '../sim/arcade.js';
import { startBossLocal, updateBossLocal } from '../sim/boss.js';
import { transition } from '../sim/circuit.js';
import { checkDoorsLocal, placeAtEntryLocal, portalList } from '../sim/doors.js';
import { updateEnemiesLocal } from '../sim/enemies.js';
import { currentPerk, selectedPerk, useNukeLocal, wipeCapacity } from '../sim/perks.js';
import { collect, pickupRange, updateItemsLocal } from '../sim/pickups.js';
import { grantInvulnerability, hitPlayerLocal, updatePlayerLocal } from '../sim/player.js';
import { addScoreLocal, continueGameLocal, endRunLocal, startGameLocal } from '../sim/run.js';
import { world } from '../sim/state.js';
import { updateLocal } from '../sim/step.js';
import { coopAnyAlive, coopLife, coopLiving, coopNearest } from '../sim/team.js';
import { leaveVehicleLocal } from '../sim/vehicles.js';
import { resetWeaponInventory } from '../sim/weapons.js';
import { closeMapLocal, openMapLocal } from '../ui/map.js';
import { closeHowLocal, openHowLocal, pauseGameLocal, resumeGameLocal } from '../ui/pause.js';
import { pres } from '../ui/state.js';
// One authoritative simulation: the host steps every player, each passed explicitly to the code acting for them.
/** @param {number} dt */
export function updateCoop(dt) {
  if (coop.role === 'client' && coop.running) return;
  if (!coop.running) return updateLocal(dt);
  for (const q of coop.players) coopPrepareMotion(q);
  updateLocal(dt);
  for (const q of coop.players) coopPrepareMotion(q);
  if (world.state.mode === 'play') {
    if (!coopAnyAlive()) {
      coop.teamWipeT += dt;
      if (coop.teamWipeT >= 1.1) endRun(false);
    } else coop.teamWipeT = 0;
  }
}
/**
 * @param {number} dt
 * @param {boolean} [demo]
 */
export function updatePlayer(dt, demo = false) {
  if (!coop.running || demo) return updatePlayerLocal(dt, demo);
  for (const q of coop.players)
    if (q.connected && coopLife(q) > 0) {
      if (q.pid !== 0) coopTakeMotion(q, dt);
      updatePlayerLocal(dt, false, q);
      if (q._motionSteps?.length) q.motionAck = q._motionSteps.at(-1).seq;
      q._motionInput = null;
    }
}
/**
 * @param {number} dt
 * @param {boolean} [demo]
 */
export function updateEnemies(dt, demo = false) {
  return updateEnemiesLocal(dt, demo);
}
/** @param {number} dt */
export function updateBoss(dt) {
  if (coop.running && world.boss) {
    const target = coopNearest(world.boss);
    return updateBossLocal(dt, target);
  }
  return updateBossLocal(dt);
}
/** @param {number} dt */
export function updateItems(dt) {
  if (!coop.running) return updateItemsLocal(dt);
  for (const item of world.pickups) {
    item.t -= dt;
    if (item.t <= 0) {
      item.collected = true;
      continue;
    }
    const q = coopLiving()
      .filter(
        (q) =>
          dist(item, q) < Math.max(pickupRange(q), q.vehicle ? 28 : 22) && (activeRoom()?.visible?.(item, q) ?? true),
      )
      .sort((a, b) => dist(item, a) - dist(item, b))[0];
    if (!q) continue;
    {
      const d = dist(item, q),
        magnet = pickupRange(q);
      if (d < magnet && (activeRoom()?.visible?.(item, q) ?? true)) {
        const step = Math.min(d, (world.state.phase === 'jackpot' ? 420 : 285) * dt);
        item.x += ((q.x - item.x) / (d || 1)) * step;
        item.y += ((q.y - item.y) / (d || 1)) * step;
      }
      if (dist(item, q) < (q.vehicle ? 28 : 22) && (activeRoom()?.visible?.(item, q) ?? true)) collect(item, q);
    }
  }
  world.pickups = world.pickups.filter((i) => !i.collected);
}
/** @param {number} dt */
export function updateExpansion(dt) {
  updateExpansionLocal(dt);
  if (!coop.running) return;
  for (const q of coop.players)
    if (q !== world.p && q.connected && q.vehicle) {
      if (!dv('vehicle.freezeTimer')) q.vehicle.ttl = Math.max(0, q.vehicle.ttl - dt);
      q.vehicle.flash = Math.max(0, q.vehicle.flash - dt);
      q.vehicle.hit = Math.max(0, q.vehicle.hit - dt);
      if (q.vehicle.ttl <= 0) leaveVehicleLocal(true, q);
    }
}
export function hitPlayer(amount = 25, pl = world.p) {
  if (coop.running && (!pl.connected || pl.lives <= 0)) return;
  const lives = pl.lives;
  hitPlayerLocal(amount, pl);
  if (coop.running) {
    if (pl.lives < lives) {
      // prettier-ignore
      coopEvent('notice', { text: 'P' + (/** @type {number} */ (pl.pid) + 1) + ' DOWN / ' + pl.lives + ' LIVES LEFT' });
      if (pl.lives <= 0) {
        pl.deadT = 999;
        pl.vehicle = null;
        if (!Number.isFinite(pl.outSince)) {
          pl.outSince = world.state.t;
          pl.outSerial = (pl.outSerial || 0) + 1;
        }
      }
    }
  }
}
export function useNuke(fromPickup = false, pl = world.p) {
  if (coop.running && coop.role === 'client') return coopAction('bomb');
  return useNukeLocal(fromPickup, pl);
}
export function leaveVehicle(destroyed = false, pl = world.p) {
  if (coop.running && coop.role === 'client') return coopAction('exitVehicle');
  return leaveVehicleLocal(destroyed, pl);
}
/**
 * @param {number} n
 * @param {Player} [pl]
 */
export function addScore(n, pl = world.p) {
  const before = world.state.extraAt,
    oldLives = pl.lives;
  addScoreLocal(n, pl);
  if (coop.running && coop.role === 'host') {
    const extra = Math.round((world.state.extraAt - before) / EXTRA_LIFE_SCORE);
    if (extra > 0) {
      for (const q of coop.players)
        if (q !== pl && q.connected) {
          q.lives += extra;
          if (q.deadT > 10) {
            q.deadT = 0.85;
            q.invuln = 4;
            q.outSince = null;
          }
        }
      if (oldLives <= 0 && pl.lives > 0) {
        pl.deadT = 0.85;
        pl.invuln = 4;
        pl.outSince = null;
      }
    }
  }
}
/** @param {number} side the door side the team comes in by */
export function placeAtEntry(side) {
  if (!coop.running) return placeAtEntryLocal(side);
  const group = coop.players.filter((q) => q.connected);
  for (let i = 0; i < group.length; i++) {
    if (group[i].lives <= 0) {
      group[i].lives = 1;
      group[i].deadT = 0;
      group[i].outSince = null;
      resetWeaponInventory(undefined, group[i]);
      group[i].vehicle = null;
      group[i].r = 10;
      grantInvulnerability(group[i]);
    }
    placeAtEntryLocal(side, group[i]);
    const offset = (i - (group.length - 1) / 2) * 32;
    if (side % 2 === 0) group[i].x += offset;
    else group[i].y += offset;
  }
}
export function startBossCoop() {
  startBossLocal();
  if (coop.running) {
    for (const q of coop.players)
      if (q !== world.p && q.connected) {
        q.invuln = 5;
        q.shield = Math.max(q.shield, 5);
        q.deadT = 0;
        resetWeaponInventory('spread', q);
        q.nukes = currentPerk(q) === 'A' ? Math.min(q.nukes, wipeCapacity(q)) : 0;
      }
  }
}
/** @param {number} dt */
export function checkDoors(dt) {
  if (!coop.running) return checkDoorsLocal(dt);
  if (coop.role !== 'host') return;
  world.circuit.doorLock = Math.max(0, world.circuit.doorLock - dt);
  if (world.circuit.doorLock > 0) return;
  const all = coop.players.filter((q) => q.connected && coopLife(q) > 0);
  if (!all.length || all.some((q) => q.deadT > 0)) return;
  const side = coopAtDoor(all[0]);
  if (side === null || !all.every((q) => coopAtDoor(q) === side)) return;
  const port = portalList().find((q) => q.side === side);
  if (port) transition(port.to, side, all[0]);
}
export function continueGame() {
  if (coop.running && coop.role === 'client') return;
  if (!coop.running) return continueGameLocal();
  if (world.state.mode !== 'end' || world.state.win || world.state.continues <= 0) return;
  continueGameLocal();
  coop.teamWipeT = 0;
  for (const q of coop.players)
    if (q !== world.p && q.connected) {
      q.lives = 3;
      q.nukes = selectedPerk(q) === 'A' ? q.nukes : 0;
      q.nukeCD = 0;
      q.vehicle = null;
      q.r = 10;
      q.deadT = 0;
      q.outSince = null;
      grantInvulnerability(q);
      q.invuln = 4;
      q.shield = 6;
      resetWeaponInventory('spread', q);
      // prettier-ignore
      q.x = 480 + (/** @type {number} */ (q.pid) - 1) * 38;
      q.y = 408;
      activeRoom()?.respawnPlayer?.(q);
    }
  coopBroadcast(coopSnapshot());
}
export function startGame() {
  if (coop.running) {
    if (coop.role === 'host') coopReturnLobby();
    return;
  }
  if (coop.role !== 'solo') return;
  return startGameLocal();
}
/** @param {boolean} won */
export function endRunCoop(won) {
  endRunLocal(won);
  if (coop.running && coop.role === 'host') {
    coopBroadcast(coopSnapshot());
    $('againBtn').textContent = 'RETURN TEAM TO LOBBY';
  }
}
export function openMapCoop() {
  if (coop.running && coop.role === 'client') {
    if (world.state.mode === 'map') {
      closeMap();
      return;
    }
    if (!['play', 'pause'].includes(world.state.mode)) return;
    coop.localMenu = 'map';
  }
  openMapLocal();
  if (coop.running) {
    const note = /** @type {HTMLElement} */ (document.querySelector('.map-instruction'));
    note.textContent =
      coop.role === 'host'
        ? 'The whole team is paused. All survivors must use the same door to travel. Q or Escape closes the map.'
        : 'Combat continues while this map is open. Return to the arena to move. All survivors must use the same exit.';
  }
}
// The map header and key describe the linear route.
export function openMap() {
  openMapCoop();
  if (world.state.mode !== 'map') return;
  /** @type {HTMLElement} */ (document.querySelector('.map-head p')).textContent =
    'One route through every normal level. Earn optional secret rooms.';
  /** @type {HTMLElement} */ (document.querySelector('.map-key')).innerHTML =
    '<span>ARROWS: LEVEL ORDER</span><span>GREEN: YOUR PROGRESS</span><span>DIAMOND: OPTIONAL SECRET</span>';
}
export function closeMap() {
  if (coop.running && coop.role === 'client') coop.localMenu = pres.mapReturn === 'pause' ? 'pause' : null;
  closeMapLocal();
}
export function pauseGame() {
  if (coop.running && coop.role === 'client') {
    if (world.state.mode !== 'play') return;
    coop.localMenu = 'pause';
  }
  pauseGameLocal();
  if (coop.running) {
    $('pauseHeading').textContent = coop.role === 'host' ? 'TEAM PAUSED' : 'SETTINGS';
    $('pauseNote').textContent =
      coop.role === 'host'
        ? 'The whole team is paused. Keep this tab open.'
        : 'The game is still live. Your player can be hit while this menu is open.';
    $('restartBtn').hidden = coop.role === 'client';
    $('coopLeaveGame').hidden = false;
  }
}
export function resumeGame() {
  if (coop.running && coop.role === 'client') coop.localMenu = null;
  resumeGameLocal();
}
export function openHow() {
  if (coop.running && coop.role === 'client') coop.localMenu = 'help';
  openHowLocal();
}
export function closeHow() {
  if (coop.running && coop.role === 'client') coop.localMenu = pres.howReturn === 'pause' ? 'pause' : null;
  closeHowLocal();
}
/** @type {Record<string, number>} when each sound last played for the team (performance.now() ms) */
export const coopSoundAt = {};
