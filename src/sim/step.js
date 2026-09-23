import { irnd, rnd } from '../core/math.js';
import { simRandom } from '../core/random.js';
import { activeRoom } from '../rooms/registry.js';
import { audio } from '../audio/audio.js';
import { dv } from '../game/415-dev-tools-b.js';
import { endRun } from '../game/450-dev-wrap.js';
import { addScore, updateBoss, updateEnemies, updateExpansion, updateItems, updatePlayer } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { arcadeHUD } from '../render/room-hud.js';
import { arcadeEntranceStep, updateArcade } from './arcade.js';
import { enterCircuitRoom, finishPrizeRoom, finishRoom, roomDef, roomSpawnPlan, updateCircuit } from './circuit.js';
import { explode, updateEffects } from './effects.js';
import { hostileCount, updateEncounter } from './encounters.js';
import { clearWave, spawnEnemy, startWave } from './enemies.js';
import { offerSponsorGifts } from './gifts.js';
import { spawnPickup, supply } from './pickups.js';
import { updatePerkTimers } from './player.js';
import { setPhase, world } from './state.js';
import { coopAnyAlive } from './team.js';
import { randomGun, updateBullets } from './weapons.js';
import { announce } from '../ui/overlays.js';
import { arcadeDismissRules } from '../ui/rules-card.js';
/** A door of the arena (content/doors.js). @typedef {(typeof import('../content/doors.js').doors)[number]} Door */
/** @param {number} dt */
export function updateLocal(dt) {
  if (world.state.mode !== 'play' && world.state.mode !== 'title') return;
  if (world.state.mode === 'play' && world.state.entrance?.active) {
    arcadeEntranceStep(dt);
    arcadeHUD();
    return;
  }
  if (world.state.mode === 'play' && world.state.roomBriefing) {
    world.state.roomBriefing.t += dt;
    if (world.state.roomBriefing.t >= world.state.roomBriefing.duration) arcadeDismissRules();
    arcadeHUD();
    return;
  }
  world.state.arcadeInputLock = Math.max(0, (world.state.arcadeInputLock || 0) - dt);
  if (world.state.freeze > 0) {
    world.state.freeze = Math.max(0, world.state.freeze - dt);
    return;
  }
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
  if (world.state.deathWait > 0) {
    // Shots already in flight can earn a life during the final death animation.
    world.state.deathWait = world.p.lives > 0 ? 0 : Math.max(0, world.state.deathWait - dt);
    if (world.state.deathWait === 0 && world.p.lives <= 0) {
      endRun(false);
      return;
    }
  }
  const demo = world.state.mode === 'title';
  if (demo) {
    updatePlayer(dt, true);
    if (world.enemies.length < 24 && simRandom() < dt * 5)
      spawnEnemy(simRandom() < 0.15 ? 'runner' : 'grunt', irnd(0, 3));
    updateEnemies(dt, true);
    updateBullets(dt);
    updateItems(dt);
    updateEffects(dt);
    return;
  }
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
  switch (world.state.phase) {
    case 'intro': {
      const count = 3 - Math.floor(world.state.phaseT);
      if (count !== world.state.lastCount && count > 0) {
        audio.play('count');
        world.state.lastCount = count;
      }
      if (world.state.phaseT >= 3.2) startWave(0);
      break;
    }
    case 'combat': {
      if (activeRoom()?.ownCombat) break;
      const cfg = roomDef(),
        plan = roomSpawnPlan();
      updateEncounter(dt);
      if (dv('spawn.supplies', plan?.supplies ?? true)) world.state.supplyT -= dt;
      if (world.state.supplyT <= 0 && dv('spawn.supplies', plan?.supplies ?? true)) {
        const gun = world.state.waveDrop ? randomGun() : cfg.gun || 'rapid';
        supply(gun);
        world.state.waveDrop = true;
        world.state.supplyT = dv('room.' + world.circuit.current + '.supply', plan?.supplyInterval ?? 11.5);
      }
      if (world.state.encounter?.closed && hostileCount() === 0 && coopAnyAlive()) clearWave();
      break;
    }
    case 'intermission':
    case 'exit':
    case 'secretExit':
    case 'victoryExit':
    case 'bonusEnd':
      break;
    case 'transition': {
      if (world.state.phaseT > 1.25 && world.circuit.travel) {
        const next = world.circuit.travel;
        world.circuit.travel = null;
        enterCircuitRoom(next.to, next.entry);
      }
      break;
    }
    case 'bonus':
    case 'secretBonus': {
      if (world.state.phaseT > 1.8) {
        const previousBonusT = world.state.bonusT;
        world.state.bonusT = Math.max(0, world.state.bonusT - dt);
        if (!world.state.tenSecondCalled && previousBonusT > 10 && world.state.bonusT <= 10) {
          world.state.tenSecondCalled = true;
          audio.say('tenSeconds', true);
        }
        if (world.state.bonusT < 6 && Math.floor(world.state.bonusT) !== world.state.lastCount) {
          world.state.lastCount = Math.floor(world.state.bonusT);
          audio.play('count');
        }
      }
      if (world.pickups.length === 0 || world.state.bonusT <= 0) finishPrizeRoom();
      break;
    }
    case 'bossIntro':
      if (world.state.phaseT > 3.8) {
        setPhase('boss');
        world.state.phaseT = 0;
        announce(
          'PHASE 1 / HOUSE SECURITY',
          'Dodge the twin cannons. Take the weapon drops. Break through all three phases.',
          '',
          2,
          'SECRET: 90s / NO HITS OR WIPES / ALL PLAYERS 3+ LIVES',
        );
      }
      break;
    case 'boss':
      if (dv('spawn.supplies')) world.state.supplyT -= dt;
      if (world.state.supplyT <= 0 && dv('spawn.supplies')) {
        supply(randomGun());
        if (world.p.shield < 1) supply('shield');
        world.state.supplyT = dv('room.house.supply');
      }
      break;
    case 'bossDeath': {
      if (!world.boss) break;
      world.boss.deathT += dt;
      world.boss.deathBoom -= dt;
      if (world.boss.deathBoom <= 0) {
        explode(world.boss.x + rnd(-55, 55), world.boss.y + rnd(-44, 44), rnd(24, 55));
        world.boss.deathBoom = 0.15;
      }
      if (world.state.phaseT > 2.9) {
        explode(world.boss.x, world.boss.y, 135);
        world.state.flash = 0.2;
        addScore(50000);
        world.state.kills++;
        for (let i = 0; i < 15; i++)
          spawnPickup(i % 3 === 0 ? 'gift' : 'gold', world.boss.x + rnd(-135, 135), world.boss.y + rnd(-70, 140), 9999);
        world.boss = null;
        finishRoom();
        setPhase('jackpot');
        world.state.phaseT = 0;
        announce(
          'GRAND PRIZE: $50,000',
          'The House is down. Take your winnings. Then use the cash-out door.',
          'win',
          3.5,
          'ONE LAST GIFT / ONE LAST DOOR',
        );
        audio.play('clear');
      }
      break;
    }
    case 'jackpot':
      if (world.state.phaseT > 3.8) {
        setPhase('intermission');
        world.state.phaseT = 0;
        world.state.giftChosen = false;
        offerSponsorGifts();
        announce(
          'A GIFT FROM THE FANS',
          'Pick one. Then walk through the cash-out door, or visit the secret lounge.',
          'fanGift',
          2.7,
          'YOUR RUN ENDS ONLY AT THE CASH-OUT DOOR',
        );
      }
      break;
  }
}
/** @param {number} dt */
export function update(dt) {
  world.simSteps++;
  // A room can hold the whole step (the Gauntlet's hero choice).
  if (activeRoom()?.holdStep?.(dt)) return;
  return updateArcade(dt);
}
