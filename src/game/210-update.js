import { C, TAU } from '../core/constants.js';
import { ctx } from '../core/dom.js';
import { activeRoom } from '../rooms/registry.js';
import { WEAPONS } from '../content/weapons.js';
import { coop, irnd, rnd, simRandom } from './010-core.js';
import { pres, setPhase, world } from './018-state.js';
import { audio } from './020-audio.js';
import { ellipse, line, pxText, rect, ring, spriteCache } from './030-font-sprites-prizes.js';
import { bonusValue, specializationScale } from './040-weapons-perks.js';
import { VEHICLE_TYPES, randomGun } from './070-vehicles-sponsors-host.js';
import { announce, explode, view } from './080-camera-combat-a.js';
import { clearWave, drawTacticalRoll, spawnEnemy, startWave } from './085-camera-combat-b.js';
import { drawTimedProtection, spawnPickup, supply, timedProtection } from './090-pickups-damage.js';
import { hostileCount, updateEncounter } from './100-circuit.js';
import { arcadeDismissRules, arcadeEntranceStep, arcadeHUD } from './110-secrets-arcade-stage.js';
import { roomDef, roomSpawnPlan } from './165-rooms-blueprints-b.js';
import { hasOpenDoor, portalList } from './170-rooms-blueprints-2.js';
import { enterCircuitRoom, finishPrizeRoom, finishRoom, updateCircuit } from './180-circuit-travel.js';
import { offerSponsorGifts } from './190-combat-systems.js';
import { updateBullets, updateEffects, updatePerkTimers } from './200-player-enemies.js';
import { drawMine, drawPlayerVehicle, drawZombie } from './220-draw.js';
import { coopAnyAlive } from './240-coop-base.js';
import { addScore, updateBoss, updateEnemies, updateExpansion, updateItems, updatePlayer } from './290-coop-sim.js';
import { dv } from './415-dev-tools-b.js';
import { endRun } from './450-dev-wrap.js';
import { updateArcade } from './470-arcade-presentation.js';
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
/**
 * @param {Door} d
 * @param {number} index
 */
export function drawDoor(d, index) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.a);
  const exit = hasOpenDoor(index);
  const col = exit
    ? portalList().find((q) => q.side === index)?.kind === 'secret'
      ? '#d2a2ef'
      : C.cyan
    : d.timer > 0 || d.warn > 0
      ? C.pink
      : '#d3b355';
  rect(-51, -25, 102, 51, '#0a1720');
  rect(-49, -23, 98, 47, '#50646a');
  rect(-44, -20, 88, 39, '#071017');
  ctx.save();
  ctx.beginPath();
  ctx.rect(-44, -20, 88, 39);
  ctx.clip();
  for (const side of [-1, 1]) {
    const x = side === -1 ? -43 - 42 * d.open : 42 * d.open;
    rect(x, -19, 43, 37, '#3b4c58');
    rect(x + 2, -17, 39, 2, '#83928a');
    for (let y = -11; y < 15; y += 7) {
      rect(x + 1, y, 41, 3, '#223743');
      rect(x + 1, y + 3, 41, 1, '#687c7c');
    }
    rect(side === -1 ? x + 38 : x + 1, -19, 3, 37, col);
  }
  ctx.restore();
  for (let i = 0; i < 12; i++) {
    rect(-48 + i * 8, 20, 7, 5, i % 2 ? '#15242c' : '#b7a45a');
    rect(-48 + i * 8, -25, 7, 4, i % 2 ? '#16242d' : '#b7a45a');
  }
  rect(-49, -15, 3, 28, col);
  rect(46, -15, 3, 28, col);
  if (d.open > 0.3) {
    ctx.globalAlpha = 0.15;
    rect(-43, 24, 86, 17, exit ? C.cyan : C.pink);
    ctx.globalAlpha = 1;
  }
  for (const x of [-50, 47]) {
    rect(x, -22, 3, 3, '#bbbea4');
    rect(x, 18, 3, 3, '#c2c2a5');
  }
  ctx.restore();
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {string} color
 */
export function drawGun(x, y, a, color, muzzle = false, long = false) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(a);
  rect(-5, -5, long ? 34 : 28, 10, '#08131c');
  rect(0, -4, long ? 24 : 20, 7, '#798e8d');
  rect(2, -4, long ? 22 : 16, 2, '#ced8be');
  rect(1, 1, 10, 3, '#405760');
  rect(3, -3, 6, 4, color);
  rect(long ? 23 : 19, -3, 5, 6, '#1a2a35');
  rect(-1, 3, 5, 6, '#182a35');
  if (muzzle) {
    rect(long ? 28 : 24, -4, 6, 8, C.gold);
    rect(long ? 34 : 30, -2, 5, 4, '#fff6ca');
  }
  ctx.restore();
}
/** @param {Enemy | Player | Boss} u An enemy, a player (drawn as pl) or the boss. */
export function drawUnit(u, kind = 'grunt', pl = world.p) {
  if (kind === 'player' && drawTacticalRoll(ctx, /** @type {Player} */ (u))) return;
  if (kind === 'player' && pl.vehicle) {
    drawPlayerVehicle(pl);
    return;
  }
  const x = Math.round(u.x),
    y = Math.round(u.y),
    isPlayer = kind === 'player';
  ellipse(x, y + 12, isPlayer ? 17 : 16, 6, '#08151d78');
  if (isPlayer) {
    drawTimedProtection(ctx, pl);
    ctx.strokeStyle = pl.shield > 0 ? C.cyan : '#62d4c177';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 11, 19, 8, 0, 0, TAU);
    ctx.stroke();
    if (pl.deadT > 0) return;
    if (pl.shield > 0) {
      ctx.globalAlpha = 0.16;
      ellipse(x, y - 3, 25, 29, C.cyan);
      ctx.globalAlpha = 1;
      ring(x, y - 3, 27, '#82ffe677', 2);
      for (let i = 0; i < 3; i++) {
        const a = pres.clock * 2.7 + (i * TAU) / 3;
        rect(x + Math.cos(a) * 27 - 2, y - 3 + Math.sin(a) * 27 - 2, 4, 4, '#b9fff0');
      }
    }
    if (pl.invuln > 0 && timedProtection(pl) <= 0 && Math.floor(pres.clock * 18) % 2 === 0) return;
  }
  if (VEHICLE_TYPES.includes(kind)) {
    drawVehicle(u);
    return;
  }
  if (kind.startsWith('z')) {
    drawZombie(u, kind, pl);
    return;
  }
  if (kind === 'mine') {
    drawMine(u);
    return;
  }
  const aiming = (isPlayer ? pl.aim : u.aim || 0) + view.rotation;
  const bob = (isPlayer ? pl.moving : true) ? (Math.sin(u.walk * 1.9) > 0.2 ? 1 : 0) : 0;
  const moving = isPlayer ? pl.moving : true;
  const frame = moving ? Math.floor(u.walk) % 2 : 0;
  if ((isPlayer || kind === 'gunner') && Math.sin(aiming) < 0)
    drawActorGun(
      isPlayer,
      x + Math.cos(aiming) * 8,
      y - 2 + Math.sin(aiming) * 8,
      aiming,
      isPlayer ? WEAPONS[pl.weapon].color : '#bd87de',
      isPlayer &&
        pl.fireT > WEAPONS[pl.weapon].rate / (1 + bonusValue('rate', pl)) / specializationScale(pl.weapon, pl) - 0.03,
      pl,
    );
  const sprite = u.hit > 0 ? spriteCache[kind + 'White'] : spriteCache[kind][frame];
  ctx.drawImage(sprite, x - 16, y - 22 - bob, 32, 36);
  if (kind === 'grunt') {
    ctx.save();
    ctx.translate(x + 15, y - 1);
    ctx.rotate(-0.32 + Math.sin(u.walk) * 0.26);
    rect(-2, -17, 6, 22, '#09191e');
    rect(-1, -16, 4, 18, '#846d48');
    rect(-2, -17, 6, 7, '#aaa085');
    rect(-1, -18, 4, 2, '#e0c39a');
    ctx.restore();
  } else if (kind === 'runner') {
    rect(x - 17, y - 4, 4, 6, '#9e3d4c');
    rect(x + 13, y - 4, 4, 6, '#c06959');
  }
  if ((isPlayer || kind === 'gunner') && Math.sin(aiming) >= 0)
    drawActorGun(
      isPlayer,
      x + Math.cos(aiming) * 8,
      y - 2 + Math.sin(aiming) * 8,
      aiming,
      isPlayer ? WEAPONS[pl.weapon].color : '#bd87de',
      isPlayer &&
        pl.fireT > WEAPONS[pl.weapon].rate / (1 + bonusValue('rate', pl)) / specializationScale(pl.weapon, pl) - 0.03,
      pl,
    );
  if (isPlayer) {
    rect(x - 2, y - 33, 4, 3, C.cyan);
    rect(x - 1, y - 30, 2, 2, C.cyan);
    if (!coop.running && (world.state.t < 8 || world.state.phase === 'demo'))
      pxText('P1', x, y - 44, 1, C.cyan, 'center');
  } else if (u.maxHp > 1 && u.hp < u.maxHp) {
    rect(x - 13, y - 30, 26, 3, '#111b26');
    rect(x - 13, y - 30, (26 * u.hp) / u.maxHp, 3, C.pink);
  }
}
/** @param {Thing} u */
export function drawTank(u) {
  const x = Math.round(u.x),
    y = Math.round(u.y),
    s = (Math.floor(u.walk) % 2) * 3;
  for (const side of [-1, 1]) {
    const tx = x + side * 20 - 6;
    rect(tx - 2, y - 22, 16, 44, '#081821');
    rect(tx, y - 21, 12, 42, '#46535a');
    for (let n = 0; n < 7; n++) {
      rect(tx, y - 19 + n * 6 + s, 12, 2, '#9eaa9d');
      rect(tx + 2, y - 17 + n * 6 + s, 8, 2, '#243842');
    }
  }
  rect(x - 19, y - 21, 38, 41, '#664936');
  rect(x - 17, y - 20, 34, 35, u.hit > 0 ? '#ffffd4' : '#a67544');
  rect(x - 15, y - 19, 30, 4, '#e5b46e');
  rect(x - 13, y + 9, 26, 7, '#4d4140');
  rect(x - 13, y - 10, 26, 21, '#c89755');
  rect(x - 10, y - 10, 20, 3, '#f5d296');
  rect(x - 9, y - 5, 18, 10, '#3b484b');
  rect(x - 6, y - 3, 12, 3, '#faac65');
  drawGun(x, y - 1, u.aim + view.rotation, C.gold, u.shootT < 0.08, true);
  for (const xx of [-14, 12]) rect(x + xx, y + 15, 3, 3, C.pink);
  if (u.hp < u.maxHp) {
    rect(x - 23, y - 29, 46, 4, '#0c1720');
    rect(x - 23, y - 29, (46 * u.hp) / u.maxHp, 4, C.gold);
  }
}
/**
 * @param {boolean} isPlayer
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {string} color
 * @param {boolean} muzzle
 */
export function drawActorGun(isPlayer, x, y, a, color, muzzle, pl = world.p) {
  if (!isPlayer || !['minigun', 'flame'].includes(pl.weapon)) {
    drawGun(x, y, a, color, muzzle);
    return;
  }
  drawHeavyGun(x, y, a, pl.weapon, muzzle);
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {string} type
 */
export function drawHeavyGun(x, y, a, type, flash = false) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(a);
  if (type === 'minigun') {
    rect(-9, -8, 17, 16, '#07151d');
    rect(-7, -6, 13, 12, '#667b75');
    rect(-6, -5, 10, 3, '#b1c2a1');
    rect(4, -7, 28, 14, '#0a1720');
    const spin = Math.floor(pres.clock * 35) % 3;
    for (let i = 0; i < 3; i++) {
      rect(5, -5 + i * 4, 25, 3, i === spin ? '#e6dcab' : '#82968c');
      rect(6, -5 + i * 4, 23, 1, '#f0e8bf');
    }
    rect(23, -8, 4, 16, '#495d5b');
    rect(24, -7, 2, 14, '#c4c9a6');
    rect(30, -6, 4, 12, '#293e43');
    rect(-4, 7, 7, 7, '#34474c');
    rect(-13, -5, 5, 10, '#ccab65');
    if (flash) {
      rect(35, -6, 6, 12, '#ffc76c');
      rect(39, -3, 11, 6, '#fff1bd');
      rect(46, -1, 5, 2, '#ffffff');
    }
  } else {
    rect(-10, -9, 17, 18, '#081620');
    rect(-8, -7, 12, 14, '#9c613e');
    rect(-7, -6, 4, 12, '#d6a066');
    rect(-8, -3, 12, 3, '#354c4f');
    rect(4, -5, 23, 10, '#152a32');
    rect(5, -4, 20, 3, '#c0b38b');
    rect(21, -7, 8, 14, '#805a3a');
    rect(23, -5, 4, 10, '#e2ba7b');
    line(-5, 9, 11, 13, '#080f17', 4);
    line(11, 13, 20, 6, '#0c1921', 4);
    rect(27, -2, 5, 4, '#dca55b');
    rect(32, -1, 3, 2, '#ffbd61');
    if (flash) {
      rect(32, -4, 9, 8, '#ff8c41');
      rect(34, -2, 12, 4, '#ffe7a1');
    }
  }
  ctx.restore();
}
/** @param {Thing} u An enemy vehicle, a player's vehicle or an abandoned ride. */
export function drawVehicle(u, friendly = false) {
  if (u.type === 'tank') drawTank(u);
  else if (u.type === 'jeep') drawJeep(u, friendly);
  else drawHelicopter(u, friendly);
  const x = u.x,
    y = u.y;
  if (!friendly && u.claimable) {
    ctx.globalAlpha = 0.16;
    ellipse(x, y + 13, 33, 16, C.cyan);
    ctx.globalAlpha = 1;
    ring(x, y, 29 + Math.sin(pres.clock * 5) * 2, C.cyan, 2);
    rect(x - 24, y - 47, 48, 13, '#07211fed');
    pxText('BOARD', x, y - 44, 1, C.cyan, 'center');
    pxText(Math.ceil(u.claimT) + 'S', x, y + 38, 1, '#b6ffdb', 'center');
  } else if (!friendly && u.type !== 'tank' && u.hp < u.maxHp) {
    rect(x - 22, y - 42, 44, 3, '#0b1822');
    rect(x - 22, y - 42, (44 * u.hp) / u.maxHp, 3, C.gold);
  }
  if (friendly) {
    ring(x, y + 8, 28, '#72ebca99', 2);
    if (!coop.running) pxText('P1', x, y - 44, 1, C.cyan, 'center');
    rect(x - 5, y + 33, 10, 5, '#18382f');
    if (u.hp > 0) rect(x - 4, y + 34, 8, 3, C.cyan);
  }
}
/** @param {Thing} u */
export function drawJeep(u, friendly = false) {
  const x = Math.round(u.x),
    y = Math.round(u.y),
    angle = (u.heading || 0) + view.rotation + Math.PI / 2;
  ellipse(x, y + 14, 28, 9, '#050f188c');
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const base = u.hit > 0 ? '#fff6c2' : friendly ? '#549277' : '#77754c',
    light = friendly ? '#a6d5a3' : '#b6b176';
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      rect(sx * 18 - 5, sy * 14 - 7, 10, 15, '#08141c');
      rect(sx * 18 - 3, sy * 14 - 5, 6, 11, '#38454a');
      rect(sx * 18 - 3, sy * 14 - 4, 6, 2, '#7c887d');
      rect(sx * 18 - 3, sy * 14 + 3, 6, 2, '#7c887d');
    }
  rect(-17, -25, 34, 49, '#101b21');
  rect(-15, -23, 30, 44, base);
  rect(-14, -22, 28, 3, light);
  rect(-14, -21, 4, 16, light);
  rect(10, -21, 4, 16, '#555e47');
  rect(-9, -20, 18, 12, base);
  rect(-12, -8, 24, 4, '#172c31');
  rect(-11, -7, 9, 2, '#9bc1b5');
  rect(2, -7, 9, 2, '#78aca8');
  rect(-11, -3, 22, 19, '#1d3030');
  rect(-9, 6, 7, 8, '#535d47');
  rect(2, 6, 7, 8, '#535d47');
  rect(-12, -2, 3, 21, light);
  rect(9, -2, 3, 21, light);
  rect(-10, 17, 20, 3, base);
  // Roll bar, open cabin, spare tire, and a visible driver.
  rect(-14, 2, 28, 3, '#142829');
  rect(-13, 2, 26, 1, light);
  rect(-10, -1, 6, 5, '#bb9e76');
  rect(-6, 20, 12, 7, '#0c171d');
  rect(-4, 21, 8, 5, '#59604c');
  rect(-2, 22, 4, 3, '#a9ac83');
  rect(-18, -27, 36, 3, '#2a3b3f');
  rect(-13, -24, 5, 3, '#fff0ad');
  rect(8, -24, 5, 3, '#fff0ad');
  for (let i = 0; i < 5; i++) rect(-6 + i * 3, -25, 1, 4, '#18292b');
  rect(-13, 20, 4, 2, friendly ? C.cyan : C.pink);
  rect(9, 20, 4, 2, friendly ? C.cyan : C.pink);
  ctx.restore();
  // The turret aims independently of the body, like the twin-stick player.
  drawGun(x, y - 2, u.aim + view.rotation, C.pink, friendly ? u.flash > 0 : u.shootT < 0.08, true);
}
/** @param {Thing} u */
export function drawHelicopter(u, friendly = false) {
  const x = Math.round(u.x),
    y = Math.round(u.y),
    angle = (u.heading || 0) + view.rotation;
  const bob = Math.sin(pres.clock * 5 + (u.seed || 0)) * 2,
    base = u.hit > 0 ? '#fff6c2' : friendly ? '#5b9b78' : '#737a4e',
    light = friendly ? '#bad8a1' : '#b8bc84';
  ellipse(x, y + 17, 31, 10, '#050e1766');
  ctx.save();
  ctx.translate(x, y - 7 + bob);
  ctx.rotate(angle);
  // Long tail boom, bubble cockpit, twin skids, and one two-blade main rotor.
  rect(-35, -3, 24, 6, '#0a1921');
  rect(-34, -2, 22, 4, base);
  rect(-34, -2, 18, 1, light);
  rect(-33, -7, 4, 14, base);
  rect(-34, -8, 6, 3, light);
  line(-34, -9, -34, 9, '#d3dbc08c', 2);
  line(-39, 0, -29, 0, '#e2ddc18c', 2);
  rect(-14, -12, 30, 25, '#0b1b22');
  rect(-15, -8, 37, 17, '#0a1720');
  rect(-13, -10, 28, 21, base);
  rect(-13, -9, 23, 3, light);
  rect(-14, -5, 35, 11, base);
  rect(12, -8, 9, 16, '#273d40');
  rect(15, -6, 7, 12, '#5c9b9c');
  rect(17, -5, 4, 6, '#b4e6cc');
  rect(10, -8, 2, 16, '#a9b381');
  rect(-8, -8, 12, 15, '#1d3a35');
  rect(-7, -7, 10, 13, '#3c6754');
  rect(-7, -6, 5, 10, '#8b9e65');
  rect(-3, -5, 4, 5, '#c2ac83');
  rect(2, -7, 3, 13, '#c0bc7c');
  rect(-15, -6, 4, 12, '#4e6142');
  rect(-12, 7, 23, 3, '#455942');
  for (const side of [-1, 1]) {
    line(-7, side * 9, -8, side * 16, '#344b47', 2);
    line(10, side * 8, 11, side * 16, '#344b47', 2);
    rect(-15, side * 16 - 1, 38, 3, '#10232b');
    rect(-13, side * 16 - 1, 33, 1, '#b7c3a1');
  }
  rect(-12, -14, 16, 4, '#4d5b41');
  rect(-11, -14, 13, 1, '#c3c48c');
  rect(-6, -4, 5, 8, '#162a2f');
  // Blade motion is bounded to the normal vehicle sprite footprint.
  ctx.save();
  ctx.translate(-4, 0);
  ctx.rotate(pres.clock * 39);
  ctx.globalAlpha = 0.25;
  rect(-30, -3, 60, 6, '#d5ddc0');
  ctx.globalAlpha = 0.85;
  rect(-29, -1, 58, 2, '#a8b5a2');
  rect(-28, -1, 7, 2, '#f4e8a7');
  rect(22, -1, 6, 2, '#f4e8a7');
  ctx.globalAlpha = 1;
  ctx.restore();
  rect(-7, -3, 6, 6, '#152830');
  rect(-6, -2, 4, 4, '#d1d2ab');
  rect(-14, 8, 3, 2, friendly ? C.cyan : C.pink);
  rect(9, -12, 3, 2, C.gold);
  ctx.restore();
  if (friendly ? u.flash > 0 : u.shootT < 0.08) {
    const a = u.aim + view.rotation;
    ctx.save();
    ctx.translate(x + Math.cos(a) * 25, y + Math.sin(a) * 25 - 5);
    ctx.rotate(a);
    rect(0, -3, 9, 6, C.gold);
    rect(4, -1, 10, 2, '#fff1bb');
    ctx.restore();
  }
}
/** @param {number} dt */
export function update(dt) {
  world.simSteps++;
  // A room can hold the whole step (the Gauntlet's hero choice).
  if (activeRoom()?.holdStep?.(dt)) return;
  return updateArcade(dt);
}
