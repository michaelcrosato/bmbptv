import { irnd } from '../core/math.js';
import { simRandom } from '../core/random.js';
import { activeRoom } from '../rooms/registry.js';
import { audio } from '../audio/audio.js';
import { endRun } from '../game/450-dev-wrap.js';
import { updateBoss, updateEnemies, updateExpansion, updateItems, updatePlayer } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { arcadeHUD } from '../render/room-hud.js';
import { arcadeEntranceStep, updateArcade } from './arcade.js';
import { bossDeathStep, bossIntroStep, bossSupplyStep, jackpotStep } from './boss.js';
import { prizeGrabStep, travelStep, updateCircuit } from './circuit.js';
import { updateEffects } from './effects.js';
import { combatStep } from './encounters.js';
import { spawnEnemy, startWave } from './enemies.js';
import { updatePerkTimers } from './player.js';
import { world } from './state.js';
import { updateBullets } from './weapons.js';
import { arcadeDismissRules } from '../ui/rules-card.js';
// THE FIXED STEP, in order:
//   1. room holds: the contestant entrance and the rules card stop everything else;
//   2. clocks: input lock, freeze frames, run and phase time, perk timers, the kill chain;
//   3. the last life's death wait (the run can end here);
//   4. the systems: players, enemies, boss, bullets, items, effects, room upkeep, circuit;
//   5. the current phase's own step (phaseStep).
// The title screen runs its demo (demoStep) instead of 4 and 5.
/** @param {number} dt */
export function updateLocal(dt) {
  if (world.state.mode !== 'play' && world.state.mode !== 'title') return;
  if (roomHoldStep(dt)) return;
  world.state.arcadeInputLock = Math.max(0, (world.state.arcadeInputLock || 0) - dt);
  if (world.state.freeze > 0) {
    world.state.freeze = Math.max(0, world.state.freeze - dt);
    return;
  }
  clockStep(dt);
  if (deathWaitStep(dt)) return;
  if (world.state.mode === 'title') {
    demoStep(dt);
    return;
  }
  systemsStep(dt);
  phaseStep(dt);
}
// The contestant entrance and the rules card hold the room: only they advance. True while holding.
/** @param {number} dt */
export function roomHoldStep(dt) {
  if (world.state.mode === 'play' && world.state.entrance?.active) {
    arcadeEntranceStep(dt);
    arcadeHUD();
    return true;
  }
  if (world.state.mode === 'play' && world.state.roomBriefing) {
    world.state.roomBriefing.t += dt;
    if (world.state.roomBriefing.t >= world.state.roomBriefing.duration) arcadeDismissRules();
    arcadeHUD();
    return true;
  }
  return false;
}
/** @param {number} dt */
export function clockStep(dt) {
  world.state.t += dt;
  world.state.phaseT += dt;
  if (coop.running) {
    for (const q of coop.players) if (q.connected) updatePerkTimers(dt, q);
  } else updatePerkTimers(dt);
  if (world.state.chainT > 0) {
    world.state.chainT -= dt;
    if (world.state.chainT <= 0) {
      world.state.chain = 0;
      world.state.mult = 1;
    }
  }
}
// After the last life is lost. True when the run just ended.
/** @param {number} dt */
export function deathWaitStep(dt) {
  if (!(world.state.deathWait > 0)) return false;
  // Shots already in flight can earn a life during the final death animation.
  world.state.deathWait = world.p.lives > 0 ? 0 : Math.max(0, world.state.deathWait - dt);
  if (world.state.deathWait === 0 && world.p.lives <= 0) {
    endRun(false);
    return true;
  }
  return false;
}
// The title screen's attract mode: the contestant fights an endless trickle of grunts and runners.
/** @param {number} dt */
export function demoStep(dt) {
  updatePlayer(dt, true);
  if (world.enemies.length < 24 && simRandom() < dt * 5)
    spawnEnemy(simRandom() < 0.15 ? 'runner' : 'grunt', irnd(0, 3));
  updateEnemies(dt, true);
  updateBullets(dt);
  updateItems(dt);
  updateEffects(dt);
}
/** @param {number} dt */
export function systemsStep(dt) {
  if (world.state.phase !== 'transition') updatePlayer(dt);
  if (
    ['combat', 'boss', 'intro', 'bossIntro', 'intermission', 'exit', 'secretExit', 'victoryExit'].includes(
      world.state.phase,
    )
  ) {
    updateEnemies(dt);
    updateBoss(dt);
    updateBullets(dt);
  } else if (world.state.phase === 'jackpot') updateBullets(dt);
  if (!['transition', 'intro', 'bonusEnd'].includes(world.state.phase)) updateItems(dt);
  updateEffects(dt);
  updateExpansion(dt);
  updateCircuit(dt);
}
// Each room phase's own work after the systems. The others (intermission, the exits, bonusEnd) have none.
/** @param {number} dt */
export function phaseStep(dt) {
  switch (world.state.phase) {
    case 'intro':
      return introCountdownStep();
    case 'combat':
      return combatStep(dt);
    case 'transition':
      return travelStep();
    case 'bonus':
    case 'secretBonus':
      return prizeGrabStep(dt);
    case 'bossIntro':
      return bossIntroStep();
    case 'boss':
      return bossSupplyStep(dt);
    case 'bossDeath':
      return bossDeathStep(dt);
    case 'jackpot':
      return jackpotStep();
  }
}
// "3, 2, 1" at the start of a room, then the first wave.
export function introCountdownStep() {
  const count = 3 - Math.floor(world.state.phaseT);
  if (count !== world.state.lastCount && count > 0) {
    audio.play('count');
    world.state.lastCount = count;
  }
  if (world.state.phaseT >= 3.2) startWave(0);
}
/** @param {number} dt */
export function update(dt) {
  world.simSteps++;
  // A room can hold the whole step (the Gauntlet's hero choice).
  if (activeRoom()?.holdStep?.(dt)) return;
  return updateArcade(dt);
}
