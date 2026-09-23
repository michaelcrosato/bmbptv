import { C, TAU } from '../core/constants.js';
import { $, canvas } from '../core/dom.js';
import { X_BOSSES, inkFire, isPaint, isX, isXEnemy } from '../rooms/experiment/x-rooms-1.js';
import {
  xDamageEnemy,
  xPlayerDeath,
  xRayImpact,
  xRescuePlayer,
  xVisible,
  xWeaponFire,
} from '../rooms/experiment/x-rooms-2.js';
import {
  gAbsorbHit,
  gBreakFood,
  gCollect,
  gDamageFilter,
  gDeath,
  gFire,
  gSafe,
  gVisible,
  isGEnemy,
  isGauntlet,
} from '../rooms/gauntlet/gauntlet-1.js';
import {
  geoEnemyDeath,
  geoFrontShield,
  geoHit,
  geoParticle,
  isGeoEnemy,
  isGeoRoom,
} from '../rooms/geometry/geometry-1.js';
import { hPlayerInit, hSafe, hState, isHEnemy, isHalo } from '../rooms/halo/halo-1.js';
import { hAbsorbHit, hDamage, hDeath } from '../rooms/halo/halo-2.js';
import { hFire } from '../rooms/halo/halo-3.js';
import { hCollect } from '../rooms/halo/halo-4.js';
import {
  isREnemy,
  isRobotron,
  rClearShot,
  rDamageFilter,
  rEnemyDeath,
  rFire,
  rState,
} from '../rooms/robotron/robotron-1.js';
import { isTEnemy, isTilt, tDamageFilter, tEnemyDeath, tState } from '../rooms/tilt/tilt-1.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { WEAPONS } from '../content/weapons.js';
import { clamp, coop, dist, money, rnd, save, settings, simRandom, timeString } from './010-core.js';
import { TUNING } from './015-tuning.js';
import { ENTITY_CAPS, FIRING_PHASES, pres, setMode, setPhase, world } from './018-state.js';
import { audio } from './020-audio.js';
import { PRIZES, pickPrize, pxText } from './030-font-sprites-prizes.js';
import {
  HOUSE_PHASES,
  bonusValue,
  currentPerk,
  extraSpreadPellets,
  pickupSpecialWeapon,
  playerMuzzle,
  prizePayout,
  resetWeaponInventory,
  selectedPerk,
  specialistLevel,
  specializationScale,
  syncTripleLoadout,
} from './040-weapons-perks.js';
import { VEHICLE_TYPES, randomGun } from './070-vehicles-sponsors-host.js';
import {
  announce,
  clearInputs,
  decal,
  explode,
  floatDamage,
  floatText,
  setOverlay,
  spark,
} from './080-camera-combat-a.js';
import { arcadeInputBlocked } from './110-secrets-arcade-stage.js';
import { roomRecord } from './165-rooms-blueprints-b.js';
import { creditEnemy, hostLine, pickHost, rayCircle, rayWallDistance } from './190-combat-systems.js';
import { updateHUD } from './230-render-hud.js';
import { coopLife, coopLiving } from './240-coop-base.js';
import { recordBump, recordCheckpoint, recordSync } from './280-records.js';
import { addScore, hitPlayer, leaveVehicle, useNuke } from './290-coop-sim.js';
import { dev, dv } from './415-dev-tools-b.js';
import { AX, AY } from './460-adaptive-geometry.js';
// Pickup protection is separate from shield time and short hit protection.
// Vehicle entry protection belongs to the occupied vehicle, not to the player.
export function timedProtection(q = world.p) {
  return Math.max(q.invulnerabilityT || 0, q.vehicle?.entryInvulnT || 0);
}
export function grantInvulnerability(pl = world.p) {
  const duration = dv('pickup.invulnerabilitySeconds');
  pl.invulnerabilityT = Math.max(pl.invulnerabilityT || 0, duration);
  pl.invulnerabilityMax = Math.max(pl.invulnerabilityT, duration, 0.001);
  return pl.invulnerabilityT;
}
export function updateTimedProtection(dt, pl = world.p) {
  const before = pl.invulnerabilityT || 0;
  const left = before - dt;
  pl.invulnerabilityT = left > 1e-7 ? left : 0;
  if (pl.vehicle) {
    const left = (pl.vehicle.entryInvulnT || 0) - dt;
    pl.vehicle.entryInvulnT = left > 1e-7 ? left : 0;
  }
  if (before > 0 && pl.invulnerabilityT === 0 && pl.deadT <= 0) {
    floatText('INVULNERABILITY ENDED', pl.x, pl.y - 42, C.gold, 1);
    audio.play('shield');
    if (!coop.running || pl.pid === coop.myId) $('a11yStatus').textContent = 'Invulnerability ended.';
  }
}
export function drawProtectionStar(g, x, y, r, color = C.gold) {
  g.save();
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      rr = i % 2 ? r * 0.44 : r;
    const px = x + Math.cos(a) * rr,
      py = y + Math.sin(a) * rr;
    if (i) g.lineTo(px, py);
    else g.moveTo(px, py);
  }
  g.closePath();
  g.fillStyle = color;
  g.globalAlpha *= 0.2;
  g.fill();
  g.globalAlpha = Math.min(1, g.globalAlpha * 5);
  g.strokeStyle = color;
  g.lineWidth = 1.7;
  g.lineJoin = 'round';
  g.stroke();
  g.restore();
}
export function drawTimedProtection(g, q, neon = false) {
  if (q.deadT > 0) return;
  const pickup = q.invulnerabilityT || 0,
    entry = q.vehicle?.entryInvulnT || 0;
  if (pickup <= 0 && entry <= 0) return;
  const x = q.x,
    y = q.y + (neon ? 0 : q.vehicle ? -5 : -3),
    r = q.vehicle ? (q.vehicle.type === 'helicopter' ? 44 : 37) : neon ? 25 : 29;
  g.save();
  g.globalCompositeOperation = neon ? 'lighter' : 'source-over';
  const drawArc = (seconds, max, radius, color) => {
    const fraction = clamp(seconds / Math.max(max, 0.001), 0, 1);
    g.globalAlpha = 0.07;
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, radius, 0, TAU);
    g.fill();
    g.globalAlpha = 0.28;
    g.strokeStyle = color;
    g.lineWidth = 1;
    g.stroke();
    g.globalAlpha = 0.95;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + TAU * fraction);
    g.stroke();
  };
  if (entry > 0)
    drawArc(entry, q.vehicle.entryInvulnMax || TUNING['vehicle.entryProtection'], r + (pickup > 0 ? 5 : 0), C.cyan);
  if (pickup > 0) {
    drawArc(pickup, q.invulnerabilityMax || TUNING['pickup.invulnerabilitySeconds'], r, C.gold);
    const turn = settings.fx ? pres.clock * 0.9 : 0;
    for (let i = 0; i < 4; i++) {
      const a = turn + (i * TAU) / 4;
      drawProtectionStar(g, x + Math.cos(a) * r, y + Math.sin(a) * r, 3.4, '#ffe9a8');
    }
  }
  g.restore();
}
export function drawInvulnerabilityPickup(g, x, y) {
  g.save();
  g.globalAlpha = 0.13;
  g.fillStyle = C.gold;
  g.beginPath();
  g.arc(x, y, 25, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = '#17252e';
  g.fillRect(x - 17, y - 17, 34, 34);
  g.strokeStyle = C.gold;
  g.lineWidth = 2;
  g.strokeRect(x - 16, y - 16, 32, 32);
  drawProtectionStar(g, x, y, 11);
  pxText('INVULN', x, y + 23, 1, C.gold, 'center');
  g.restore();
}

export function spawnPickup(type, x, y, ttl = 14) {
  if (isHalo() && world.state.halo && WEAPONS[type]) {
    const id = {
      blaster: 'assault',
      spread: 'shotgun',
      rapid: 'plasmaRifle',
      minigun: 'assault',
      laser: 'sniper',
      rocket: 'rocket',
      flame: 'needler',
    }[type];
    const rack = {
      id: ++world.uid,
      x: clamp(x, AX(100), AX(861)),
      y: clamp(y, AY(103), AY(454)),
      gun: id,
      t: ttl,
      dropped: true,
    };
    world.state.halo.racks.push(rack);
    return rack;
  }
  const item = {
    id: ++world.uid,
    type,
    x: clamp(x, AX(100), AX(861)),
    y: clamp(y, AY(103), AY(454)),
    t: ttl,
    max: ttl,
    bob: rnd(0, TAU),
    collected: false,
  };
  world.pickups.push(item);
  return item;
}
export function supply(type) {
  const a = rnd(0, TAU),
    d = rnd(75, 140);
  spawnPickup(
    type,
    clamp(world.p.x + Math.cos(a) * d, AX(150), AX(815)),
    clamp(world.p.y + Math.sin(a) * d, AY(135), AY(421)),
    17,
  );
}
export function collect(item, pl = world.p) {
  if (arcadeInputBlocked()) return;
  if (gCollect(item, pl)) return;
  if (item.collected) return;
  // Do not consume an item during a pause, transition, or death animation.
  if (
    world.state.mode !== 'title' &&
    (world.state.mode !== 'play' || pl.deadT > 0 || pl.lives <= 0 || world.state.phase === 'transition')
  )
    return;
  if (hCollect(item, pl)) return;
  item.collected = true;
  const type = item.type;
  let value = 0,
    label = '',
    col = C.gold,
    powerup = false;
  recordBump('pickups', undefined, pl);
  if (world.state.mode === 'play' && pl.record && PRIZES[type]) {
    pl.record.prizes[type] = (pl.record.prizes[type] || 0) + 1;
    recordBump('prizeValue', prizePayout(PRIZES[type].value, pl), pl);
  }
  world.state.prizes++;
  if (world.circuit && world.state.mode === 'play') roomRecord().prizes++;
  if (WEAPONS[type]) {
    label = pickupSpecialWeapon(type, pl);
    col = WEAPONS[type].color;
    powerup = true;
    audio.play('power');
    world.state.captionT = 4;
  } else if (PRIZES[type]) {
    const prize = PRIZES[type];
    value = prizePayout(prize.value, pl);
    label = prize.name.toUpperCase() + '  ' + money(value);
    if (prize.rare) {
      col = C.pink;
      hostLine('bigPrizes', true);
    } else if (!hostLine(pickHost('prizes'))) audio.say('prize');
  } else
    switch (type) {
      case 'invulnerability': {
        const seconds = grantInvulnerability(pl);
        label = seconds > 0 ? 'INVULNERABLE / ' + seconds.toFixed(1) + 's' : 'INVULNERABILITY OFF';
        col = C.gold;
        powerup = true;
        audio.play('power');
        world.state.caption =
          seconds > 0
            ? 'Invulnerable for ' + seconds.toFixed(1) + ' seconds. Keep moving.'
            : 'Invulnerability duration is zero in Dev Mode.';
        world.state.captionT = 3;
        if (!coop.running || pl.pid === coop.myId) $('a11yStatus').textContent = world.state.caption;
        break;
      }
      case 'shield':
        {
          const shieldSeconds = dv('player.shieldSeconds');
          pl.shield = Math.min(Math.max(20, shieldSeconds), Math.max(pl.shield, shieldSeconds));
        }
        label = 'SHIELD UP';
        col = C.cyan;
        powerup = true;
        audio.play('power');
        break;
      case 'nuke':
        useNuke(true, pl);
        label = 'BINGO!';
        col = C.cyan;
        break;
      case 'heart':
        pl.lives++;
        label = 'EXTRA LIFE';
        col = C.pink;
        powerup = true;
        audio.play('power');
        break;
      case 'geom':
        value = prizePayout(65, pl);
        col = '#a5ff75';
        break;
      case 'cash':
        value = prizePayout(500, pl);
        break;
      case 'gold':
        value = prizePayout(1500, pl);
        break;
    }
  if (powerup) audio.say('powerup', true);
  if (value) {
    addScore(value, pl);
    if (world.state.phase === 'bonus' || world.state.phase === 'secretBonus') world.state.bonusValue += value;
    audio.play('cash');
  }
  if (type !== 'geom') floatText(label || money(value), item.x, item.y - 14, col, label ? 1 : 2);
  if (type === 'geom') {
    for (let i = 0; i < 3; i++) geoParticle(item.x, item.y, rnd(-30, 30), rnd(-30, 30), col, 0.2, 0.8);
  } else spark(item.x, item.y, col, 8, 90);
  if (world.state.mode === 'title') world.state.prizes = 0;
}
export function damageEnemy(e, dmg, noDrop = false, kind = 'normal', owner, pl = world.p) {
  if (owner === undefined) owner = pl.pid ?? 0;
  if (isXEnemy(e)) {
    xDamageEnemy(e, dmg, noDrop, kind, owner, pl);
    return;
  }
  if (isHalo() && isHEnemy(e) && kind !== 'hRaw') {
    hDamage(e, dmg, kind, owner, null, noDrop, pl);
    return;
  }
  if (e.dead || e.claimable || e.spawn > 0.34) return;
  if (rDamageFilter(e, dmg, kind, owner, pl)) return;
  if (tDamageFilter(e, dmg, kind, owner, pl)) return;
  if (gDamageFilter(e, dmg, kind, owner)) return;
  if (isGauntlet() && e.type === 'gWarden' && dv('gnt.holdKing')) dmg = Math.min(dmg, Math.max(0, e.hp - 0.01));
  if (isGeoEnemy(e) && geoFrontShield(e, dmg, kind, owner, pl)) return;
  if (isGauntlet() && e.type === 'gWarden' && kind !== 'gauntletFinish' && e.gPhase < 3)
    dmg = Math.min(dmg, Math.max(0, e.hp - (e.maxHp * (3 - e.gPhase)) / 3));
  if (kind === 'fire' && e.type.startsWith('z')) dmg *= 1.5;
  floatDamage(e, Math.min(e.hp, dmg));
  e.hp -= dmg;
  e.hit = 0.08;
  audio.play('hit');
  if (isGeoEnemy(e)) geoHit(e, owner, pl);
  else
    spark(
      e.x,
      e.y - 5,
      VEHICLE_TYPES.includes(e.type) ? '#ffd786' : e.type.startsWith('z') ? '#aabd74' : '#b1c6a1',
      3,
      70,
    );
  if (e.hp > 0) {
    // One roll per craft when it first enters the last 1–2 standard-hit band.
    // A lethal shot has no opportunity. A failed roll is never repeated.
    if (VEHICLE_TYPES.includes(e.type) && !e.claimRolled && e.hp <= dv('vehicle.band')) {
      e.claimRolled = true;
      if (world.state.mode === 'play' && simRandom() < dv('vehicle.chance')) {
        e.claimable = true;
        e.claimT = 14;
        e.lock = false;
        e.tell = 0;
        e.burnT = 0;
        e.burnDmg = 0;
        e.burnTick = 0;
        e.hp = Math.max(1, Math.ceil(e.hp));
        hostLine('boardReady', true);
        floatText('KEYS INSIDE', e.x, e.y - 44, C.cyan, 1);
        audio.play('power');
      }
    }
    return;
  }
  e.dead = true;
  e.killedBy = kind;
  e.creditPid = owner;
  creditEnemy(e, pl);
  if (
    !noDrop &&
    e.type !== 'rElectrode' &&
    world.state.mode === 'play' &&
    simRandom() < dv('pickup.invulnerabilityDrop')
  )
    spawnPickup('invulnerability', e.x, e.y);
  if (isHalo() && isHEnemy(e)) {
    hDeath(e, noDrop, pl);
    return;
  }
  if (isRobotron() && isREnemy(e)) {
    rEnemyDeath(e, noDrop);
    return;
  }
  if (isTilt() && isTEnemy(e)) {
    tEnemyDeath(e, noDrop);
    return;
  }
  if (isGauntlet() && isGEnemy(e)) {
    gDeath(e, noDrop, kind, owner, pl);
    return;
  }
  if (isGeoEnemy(e)) {
    geoEnemyDeath(e, noDrop, kind, owner, pl);
    return;
  }
  decal(e.x, e.y, VEHICLE_TYPES.includes(e.type) ? 1 : 0);
  if (VEHICLE_TYPES.includes(e.type)) {
    explode(e.x, e.y, e.type === 'helicopter' ? 43 : 39);
    if (!noDrop) spawnPickup(simRandom() < 0.45 ? (e.type === 'tank' ? 'rocket' : 'minigun') : 'gold', e.x, e.y);
  } else if (e.type === 'mine') explode(e.x, e.y, 27, '#ed92b2', true);
  else {
    spark(
      e.x,
      e.y,
      e.type.startsWith('z')
        ? '#99a76b'
        : e.type === 'runner'
          ? '#d66874'
          : e.type === 'gunner'
            ? '#b092d4'
            : '#a4b68b',
      8,
      130,
    );
    if (e.type === 'zbrute') spark(e.x, e.y, '#bac27d', 14, 150);
  }
  if (!noDrop && !VEHICLE_TYPES.includes(e.type) && world.state.mode !== 'title') {
    const chance = simRandom();
    if (chance < 0.035) spawnPickup(randomGun(), e.x, e.y);
    else if (chance < 0.056) spawnPickup('shield', e.x, e.y);
    else if (chance < 0.071) spawnPickup('nuke', e.x, e.y);
    else if (chance < 0.105) spawnPickup(pickPrize(), e.x, e.y);
    else if (chance < 0.15) spawnPickup('gold', e.x, e.y);
    else if (chance < 0.31) spawnPickup('cash', e.x, e.y);
  }
}
export function enterHousePhase(next, pl = world.p) {
  if (!world.boss || world.boss.dead || next !== world.boss.phase + 1 || next > 3) return false;
  const b = world.boss,
    phaseBreak = dv('boss.phaseBreak');
  b.phase = next;
  b.phaseT = 0;
  b.transitionT = phaseBreak;
  b.tell = 0;
  b.charge = 0;
  b.recovery = 0;
  b.volleyTell = 0;
  b.coreTell = 0;
  b.aimLocks = [];
  b.shotT = next === 2 ? 1 : 0.9;
  b.ringT = 1.5;
  b.mortarT = 2.8;
  b.chargeT = 3.8;
  b.sweepAngle = Math.atan2(pl.y - b.y, pl.x - b.x) + Math.PI / 2;
  b.damageFxT = 0;
  // Old attacks cannot carry through a phase change. Health does not refill.
  world.enemyBullets = [];
  world.hazards = [];
  for (const q of coopLiving(pl)) q.invuln = Math.max(q.invuln, phaseBreak + 0.35);
  explode(b.x - 36, b.y - 24, 38, next === 2 ? '#f2b071' : '#ff8268', true);
  explode(b.x + 34, b.y + 17, 29, '#f4cf61', true);
  world.state.shake = Math.max(world.state.shake, 7);
  const info = HOUSE_PHASES[next - 1];
  announce(
    'PHASE ' + next + ' / ' + info.title,
    next === 2
      ? 'Armor is off. Watch the rotating shots and marked strikes.'
      : 'The core is exposed. Step out of the ram path. Use the gaps in the pulse.',
    next === 2 ? 'phase2' : 'warranty',
    phaseBreak,
    info.hint,
  );
  audio.play('warning');
  return true;
}
export function damageBoss(dmg, pl = world.p) {
  if (
    !world.boss ||
    world.boss.dead ||
    world.state.phase !== 'boss' ||
    world.boss.transitionT > 0 ||
    !Number.isFinite(dmg) ||
    dmg <= 0
  )
    return;
  const b = world.boss,
    before = b.hp,
    boundary = b.phase < 3 ? (b.maxHp * (3 - b.phase)) / 3 : 0;
  // One hit cannot skip an entire attack phase, even with four players.
  b.hp = Math.max(boundary + (dv('boss.hold') ? 0.01 : 0), b.hp - dmg);
  floatDamage(b, before - b.hp);
  b.hit = 0.075;
  audio.play('hit');
  if (b.phase < 3 && b.hp <= boundary + 0.000001) {
    enterHousePhase(b.phase + 1, pl);
    return;
  }
  if (b.hp <= 0) {
    b.hp = 0;
    b.dead = true;
    b.deathT = 0;
    setPhase('bossDeath');
    world.state.phaseT = 0;
    // Capture eligibility before the jackpot can award an extra life.
    roomRecord().livesAtDefeat = coop.running
      ? Math.min(...coop.players.filter((q) => q.connected).map(coopLife))
      : pl.lives;
    b.tell = 0;
    b.charge = 0;
    b.coreTell = 0;
    b.volleyTell = 0;
    b.transitionT = 0;
    world.enemyBullets = [];
    world.hazards = [];
    world.enemies.forEach((e) => {
      e.dead = true;
    });
    world.enemies = [];
    for (const q of coopLiving(pl)) q.invuln = Math.max(q.invuln, 30);
    announce('THE HOUSE IS DOWN!', 'You broke the bank! The lawyers are on their way.', 'win', 3.5);
    audio.crowd();
    world.state.shake = 12;
  }
}
export function hurtPlayer(q, pl = world.p) {
  if (coop.running) hitPlayer(undefined, q);
  else hitPlayer(undefined, pl);
}
export function hitPlayerLocal(amount = 25, pl = world.p) {
  if (pl.rollT > 0 || arcadeInputBlocked()) return;
  // Count real impacts, including armor/shields, once. Protection and Halo's
  // recursive fatal-hit callback must not charge a second challenge hit.
  if (
    world.circuit &&
    !roomRecord().cleared &&
    world.state.mode === 'play' &&
    pl.lives > 0 &&
    pl.deadT <= 0 &&
    pl.invuln <= 0 &&
    timedProtection(pl) <= 0 &&
    !dv('player.god') &&
    !pl.hDying &&
    amount > 0 &&
    FIRING_PHASES.includes(world.state.phase) &&
    (!isHalo() || (world.state.phase === 'combat' && hState().ready <= 0))
  )
    roomRecord().damageHits++;
  if (hAbsorbHit(amount, pl)) return;
  if (gAbsorbHit(amount, pl)) return;
  if (dv('player.god')) return;
  if (
    world.state.mode === 'title' ||
    pl.invuln > 0 ||
    timedProtection(pl) > 0 ||
    pl.deadT > 0 ||
    !FIRING_PHASES.includes(world.state.phase)
  )
    return;
  if (pl.vehicle) {
    audio.play('hit');
    pl.vehicle.hit = 0.08;
    world.state.shake = Math.max(world.state.shake, 4);
    spark(pl.x, pl.y, C.gold, 12, 150);
    if (--pl.vehicle.hp > 0) {
      pl.invuln = 0.6;
      return;
    }
    leaveVehicle(true, pl);
    return;
  }
  if (pl.shield > 0) {
    pl.shield = 0;
    pl.invuln = 1.2;
    explode(pl.x, pl.y, 48, C.cyan, true);
    audio.play('shield');
    floatText('SHIELD BROKEN', pl.x, pl.y - 28, C.cyan, 1);
    for (const e of world.enemies) if (dist(e, pl) < 65) damageEnemy(e, 3, true, undefined, undefined, pl);
    return;
  }
  pl.lives--;
  pl.rollT = 0;
  pl.inkOriginal = null;
  pl.themeOriginal = null;
  if (isX()) xPlayerDeath(pl);
  world.state.deathTotal++;
  if (isRobotron() && rState()) rState().chain = 0;
  recordBump('deaths', undefined, pl);
  pl.lifeMs = 0;
  pl.invulnerabilityT = 0;
  if (world.circuit) roomRecord().deaths++;
  world.state.chain = 0;
  world.state.mult = 1;
  world.state.chainT = 0;
  pl.deadT = 0.85;
  pl.invuln = dv('player.respawnInvuln');
  resetWeaponInventory(undefined, pl);
  pl.hOriginal = null;
  world.state.freeze = 0.12;
  world.state.flash = 0.13;
  world.state.shake = 8;
  explode(pl.x, pl.y, 45, '#a9f5cf', true);
  audio.play('death');
  audio.say('death', true);
  floatText('CONTESTANT DOWN', pl.x, pl.y - 25, C.pink, 2);
  for (const e of world.enemies) if (dist(e, pl) < 90) damageEnemy(e, 20, true, undefined, undefined, pl);
  world.enemyBullets = world.enemyBullets.filter((b) => dist(b, pl) > 155);
  world.state.caption =
    pl.lives > 0 ? 'Walk it off. Your contract is not done yet.' : 'A brief pause for a new contestant.';
  world.state.captionT = 4;
  if (pl.lives <= 0 && !coop.running) {
    world.state.deathWait = 1.1;
  }
  updateHUD(true);
}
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
  world.enemies = world.enemies.filter(
    (e) =>
      (isGauntlet() && ['gGenerator', 'gWarden'].includes(e.type)) ||
      (isX() && X_BOSSES.includes(e.type)) ||
      dist(e, world.p) > 160,
  );
  if (isGauntlet()) {
    world.p.gHP = world.p.gHPMax;
    Object.assign(world.p, gSafe(world.p.x, world.p.y, world.p.r));
  }
  if (isHalo()) {
    hPlayerInit(world.p, true);
    Object.assign(world.p, hSafe(world.p.x, world.p.y, world.p.r));
  }
  if (isX()) xRescuePlayer(world.p);
  world.enemyBullets = [];
  world.hazards = [];
  clearInputs();
  audio.init();
  announce('BACK ON AIR!', 'Our next contestant looks strangely familiar.', 'luckNeed', 2);
  setOverlay(null);
  canvas.focus({ preventScroll: true });
  updateHUD(true);
}
export function firePlayer(a, demo = false, pl = world.p) {
  if (!demo && (pl.rollT > 0 || arcadeInputBlocked())) return;
  if (isPaint()) return inkFire(a, demo, undefined, pl);
  if (currentPerk(pl) !== 'E' || isHalo() || pl.vehicle || !pl.weaponSlots?.length)
    return fireSinglePlayer(a, demo, pl);
  for (const slot of pl.weaponSlots) {
    if (slot.fireT > 0) continue;
    pl.weapon = slot.type;
    pl.fireT = 0;
    fireSinglePlayer(a, demo, pl);
    slot.fireT = pl.fireT;
  }
  syncTripleLoadout(pl);
}
export function weaponBaseDamage(type) {
  return dv('weapon.' + type + '.baseDamage', WEAPONS[type].damage);
}
export function weaponLevelDamageScale(type, level) {
  return type === 'rocket' ? 1 + 0.25 * (level - 1) : 1;
}
export function fireSinglePlayer(a, demo = false, pl = world.p) {
  if (pl.fireT > 0 || pl.deadT > 0) return;
  if (isHalo()) {
    hFire(a, pl);
    return;
  }
  if (isRobotron() && (rState().stage !== 'wave' || rState().ready > 0)) return;
  if (isRobotron() && !pl.vehicle && pl.weapon === 'blaster') {
    rFire(a, demo, pl);
    return;
  }
  if (isGauntlet() && !pl.vehicle && pl.weapon === 'blaster') {
    gFire(a, demo, pl);
    return;
  }
  const type = pl.vehicle ? VEHICLE_STATS[pl.vehicle.type].gun : pl.weapon,
    w = WEAPONS[type],
    level = specialistLevel(pl, type);
  const power = (1 + bonusValue('damage', pl)) * dv('player.damage') * dv('weapon.' + type + '.damage', 1);
  const damage = weaponBaseDamage(type) * weaponLevelDamageScale(type, level) * power;
  pl.fireT =
    dv('weapon.' + type + '.interval', w.rate) /
    (1 + bonusValue('rate', pl)) /
    specializationScale(type, pl) /
    dv('player.fireRate');
  pl.aim = a;
  const cx = Math.cos(a),
    cy = Math.sin(a),
    muzzle = playerMuzzle(pl);
  if (isX()) xWeaponFire(type, a, pl);
  if (type === 'minigun') {
    // Hitscan: find the first ray/circle intersection and apply damage now.
    // The short line below is only a flash. There is no projectile entity.
    const dx = cx,
      dy = cy;
    // Test from the weapon origin, not past nearby enemies at the barrel tip.
    const origin = muzzle;
    const range = dv('weapon.minigun.range');
    const pierced = new Set();
    for (let n = 0; n < level; n++) {
      let nearest = rayWallDistance(origin.x, origin.y, dx, dy),
        target = null;
      if (range > 0) nearest = Math.min(nearest, range);
      for (const e of world.enemies) {
        if (e.dead || e.claimable || e.spawn > 0.34 || pierced.has(e)) continue;
        const t = rayCircle(origin.x, origin.y, dx, dy, e.x, e.y, e.r + 2);
        if (t !== null && t < nearest) {
          nearest = t;
          target = e;
        }
      }
      if (isGeoRoom())
        for (const e of world.enemies) {
          if (e.dead || e.type !== 'geoSnake' || e.spawn > 0 || !e.geoTail) continue;
          for (let i = 3; i < e.geoTail.length; i++) {
            const q = e.geoTail[i],
              t = rayCircle(origin.x, origin.y, dx, dy, q[0], q[1], 5);
            if (t !== null && t < nearest) {
              nearest = t;
              target = null;
            }
          }
        }
      if (world.boss && !world.boss.dead && world.state.phase === 'boss') {
        const t = rayCircle(origin.x, origin.y, dx, dy, world.boss.x, world.boss.y, world.boss.r);
        if (t !== null && t < nearest) {
          nearest = t;
          target = world.boss;
        }
      }
      if (isGauntlet() && dv('gnt.breakableFood'))
        for (const item of world.pickups)
          if (item.type === 'gFood' && !item.collected) {
            const t = rayCircle(origin.x, origin.y, dx, dy, item.x, item.y, 10);
            if (t !== null && t < nearest) {
              nearest = t;
              target = item;
            }
          }
      if (isRobotron())
        for (const shot of world.enemyBullets)
          if (!shot.dead) {
            const d = rayCircle(origin.x, origin.y, dx, dy, shot.x, shot.y, shot.r + 2);
            if (d !== null && d < nearest) {
              nearest = d;
              target = shot;
            }
          }
      if (isTilt())
        for (const ball of tState().balls)
          if (ball.held < 0) {
            const d = rayCircle(origin.x, origin.y, dx, dy, ball.x, ball.y, ball.r + 2);
            if (d !== null && d < nearest) {
              nearest = d;
              target = ball;
            }
          }
      const start = { x: origin.x + dx * Math.min(19, nearest), y: origin.y + dy * Math.min(19, nearest) };
      const end = { x: origin.x + dx * nearest, y: origin.y + dy * nearest };
      if (isX()) xRayImpact(origin, end, damage, undefined, pl);
      if (target) {
        if (isRobotron() && world.enemyBullets.includes(target)) {
          rClearShot(target);
        } else if (isTilt() && tState().balls.includes(target)) {
          target.vx += dx * dv('tilt.shotImpulse') * 0.55;
          target.vy += dy * dv('tilt.shotImpulse') * 0.55;
          target.owner = pl.pid ?? 0;
          target.charge = Math.min(3, target.charge + 0.08);
        } else if (target.type === 'gFood') gBreakFood(target);
        else if (target === world.boss) damageBoss(damage, pl);
        else damageEnemy(target, damage, undefined, undefined, undefined, pl);
        if (!demo) world.state.hits++;
        spark(end.x, end.y, '#fff2b0', 4, 115);
      } else spark(end.x, end.y, '#e6cc80', 2, 75);
      world.shotLines.push({ x: start.x, y: start.y, ex: end.x, ey: end.y, t: 0.055, max: 0.055, color: '#f6e3a0' });
      if (world.shotLines.length > 12) world.shotLines.shift();
      if (!target || !world.enemies.includes(target)) break;
      pierced.add(target);
    }
    if (!demo) {
      world.state.shots++;
      recordBump('shots', undefined, pl);
    }
  } else if (type === 'flame') {
    const reach = dv('weapon.flame.range') * (1 + 0.25 * (level - 1)) * (1 + bonusValue('specialization', pl)),
      halfAngle = dv('weapon.flame.angle') * (1 + 0.15 * (level - 1));
    for (const e of world.enemies) {
      if (e.dead || e.claimable || e.spawn > 0.34) continue;
      const dx = e.x - muzzle.x,
        dy = e.y - muzzle.y,
        d = Math.hypot(dx, dy),
        angle = Math.atan2(dy, dx);
      const off = Math.atan2(Math.sin(angle - a), Math.cos(angle - a));
      if (
        d < reach + e.r &&
        Math.abs(off) < halfAngle + Math.asin(Math.min(1, e.r / Math.max(d, 1))) &&
        (!isGauntlet() || gVisible(muzzle, e)) &&
        (!isX() || xVisible(muzzle, e))
      ) {
        e.burnT = dv('weapon.flame.burn') * (1 + 0.25 * (level - 1));
        const burn = dv('weapon.flame.burnDamage', w.burnDamage) * power * dv('weapon.flame.burnPower');
        if (burn >= e.burnDmg) e.burnOwner = pl.pid ?? 0;
        e.burnDmg = Math.max(e.burnDmg, burn);
        damageEnemy(e, damage, false, 'fire', undefined, pl);
        if (!demo) world.state.hits++;
      }
    }
    if (world.boss && !world.boss.dead && world.state.phase === 'boss') {
      const d = dist(muzzle, world.boss),
        angle = Math.atan2(world.boss.y - muzzle.y, world.boss.x - muzzle.x);
      if (
        d < reach + world.boss.r &&
        Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a))) <
          halfAngle + Math.asin(Math.min(1, world.boss.r / Math.max(d, 1)))
      ) {
        damageBoss(dv('weapon.flame.bossDamage', w.bossDamage) * power, pl);
        if (!demo) world.state.hits++;
      }
    }
    if (isGauntlet() && dv('gnt.breakableFood'))
      for (const item of world.pickups)
        if (item.type === 'gFood' && !item.collected && gVisible(muzzle, item)) {
          const dx = item.x - muzzle.x,
            dy = item.y - muzzle.y,
            off = Math.atan2(Math.sin(Math.atan2(dy, dx) - a), Math.cos(Math.atan2(dy, dx) - a));
          if (Math.hypot(dx, dy) < reach + 10 && Math.abs(off) < halfAngle + 0.05) gBreakFood(item);
        }
    if (isRobotron())
      for (const shot of world.enemyBullets)
        if (!shot.dead && dist(shot, muzzle) < reach + shot.r) {
          const sa = Math.atan2(shot.y - muzzle.y, shot.x - muzzle.x);
          if (Math.abs(Math.atan2(Math.sin(sa - a), Math.cos(sa - a))) < halfAngle + 0.1) rClearShot(shot);
        }
    if (isTilt())
      for (const ball of tState().balls)
        if (ball.held < 0 && dist(ball, muzzle) < reach + ball.r) {
          const a2 = Math.atan2(ball.y - muzzle.y, ball.x - muzzle.x);
          if (Math.abs(Math.atan2(Math.sin(a2 - a), Math.cos(a2 - a))) < halfAngle + 0.1) {
            ball.vx += cx * 70;
            ball.vy += cy * 70;
            ball.charge = Math.min(3, ball.charge + 0.18);
            ball.owner = pl.pid ?? 0;
          }
        }
    for (let i = 0; i < 7; i++) {
      const off = rnd(-halfAngle, halfAngle),
        v = (rnd(300, 410) * reach) / 172,
        life = rnd(0.28, 0.43);
      world.flames.push({
        x: muzzle.x + cx * 22,
        y: muzzle.y + cy * 22,
        vx: Math.cos(a + off) * v,
        vy: Math.sin(a + off) * v,
        t: life,
        max: life,
        size: rnd(5, 10),
        seed: simRandom(),
      });
    }
    if (world.flames.length > ENTITY_CAPS.flames) world.flames.splice(0, world.flames.length - ENTITY_CAPS.flames);
    if (!demo) {
      world.state.shots++;
      recordBump('shots', undefined, pl);
    }
  } else {
    const shot = (angle, side = 0) => {
      const c = Math.cos(angle),
        s = Math.sin(angle),
        speed = dv('weapon.' + type + '.speed', type === 'rocket' ? 410 : type === 'laser' ? 880 : 680);
      world.bullets.push({
        owner: pl.pid ?? 0,
        x: muzzle.x + cx * 19 - cy * side,
        y: muzzle.y + cy * 19 + cx * side,
        px: muzzle.x,
        py: muzzle.y,
        vx: c * speed,
        vy: s * speed,
        angle,
        type,
        t: dv('weapon.' + type + '.life', 1.7),
        r: type === 'rocket' ? 5 : type === 'laser' ? 3 * (1 + bonusValue('specialization', pl)) : 3,
        damage,
        blastScale: type === 'rocket' ? Math.sqrt(1 + bonusValue('specialization', pl)) : undefined,
        weaponLevel: level > 1 ? level : undefined,
        dead: false,
        hitIds: new Set(),
      });
      if (!demo) {
        world.state.shots++;
        recordBump('shots', undefined, pl);
      }
    };
    if (type === 'spread') {
      const n = dv('weapon.spread.pellets') + 2 * (level - 1) + extraSpreadPellets(pl),
        half = dv('weapon.spread.angle');
      for (let i = 0; i < n; i++) shot(a + (n === 1 ? 0 : ((i / (n - 1)) * 2 - 1) * half));
    } else if (type === 'rapid') {
      for (let i = 0; i < level; i++)
        shot(a + rnd(-0.025, 0.025), level === 1 ? (world.state.shots % 2 ? 4 : -4) : (i - (level - 1) / 2) * 8);
    } else if (type === 'laser') {
      for (let i = 0; i < level; i++) shot(a, (i - (level - 1) / 2) * 10);
    } else shot(a);
    // Guests reject snapshots with more than 800 bullets; the ink and Ringfall guns cap at 600 too.
    if (world.bullets.length > ENTITY_CAPS.bullets) world.bullets.splice(0, world.bullets.length - ENTITY_CAPS.bullets);
  }
  if (pl.vehicle) {
    pl.vehicle.aim = a;
    pl.vehicle.flash = 0.06;
  }
  if (!demo)
    audio.play(
      type === 'minigun'
        ? 'minigun'
        : type === 'flame'
          ? 'flame'
          : type === 'rocket'
            ? 'rocket'
            : type === 'laser'
              ? 'laser'
              : 'shot',
    );
  spark(muzzle.x + cx * 26, muzzle.y + cy * 26, w.color, type === 'flame' ? 1 : 2, 60);
}
