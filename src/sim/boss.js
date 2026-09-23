import { C, TAU } from '../core/constants.js';
import { clamp, dist, norm, rnd } from '../core/math.js';
import { doors } from '../content/doors.js';
import { audio } from '../audio/audio.js';
import { dv } from '../game/415-dev-tools-b.js';
import { addScore, hitPlayer, placeAtEntry } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { bodyPoint } from '../render/camera.js';
import { makeFloor, paintRoomFloor } from '../render/floor.js';
import { finishRoom, roomRecord } from './circuit.js';
import { explode, floatDamage, spark } from './effects.js';
import { hostileCount } from './encounters.js';
import { ENEMY_FIRE_SCALE, spawnEnemy } from './enemies.js';
import { offerSponsorGifts } from './gifts.js';
import { currentPerk, wipeCapacity } from './perks.js';
import { spawnPickup, supply } from './pickups.js';
import { ENTITY_CAPS, setPhase, world } from './state.js';
import { coopAreaHit, coopHealthScale, coopLife, coopLiving } from './team.js';
import { TUNING } from './tuning.js';
import { emitBullet, randomGun, resetWeaponInventory } from './weapons.js';
import { announce } from '../ui/overlays.js';
// Phase boundaries use fractions, so only health scales with the team size.
export const HOUSE_PHASES = Object.freeze([
  { name: 'ARMORED', title: 'HOUSE SECURITY', hint: 'DODGE THE TWIN CANNONS', color: '#f4cf61' },
  {
    name: 'BREACHED',
    title: 'ARMOR BREACH',
    hint: 'MOVE BETWEEN THE SPIRAL SHOTS / AVOID THE MARKS',
    color: '#f29c79',
  },
  { name: 'MELTDOWN', title: 'CORE MELTDOWN', hint: 'DODGE THE RAM / USE THE GAPS IN THE PULSE', color: '#ff7188' },
]);
// Later phases halve warning lengths and double projectile cadence each time.
export function houseTempo(b = world.boss) {
  return 2 ** (Math.max(1, Math.min(3, b?.phase || 1)) - 1);
}
/**
 * @param {string} key
 * @param {number} seconds
 */
export function houseTell(key, seconds, b = world.boss) {
  return dv(key, seconds) / houseTempo(b);
}
export function startBossLocal() {
  makeFloor('boss');
  paintRoomFloor();
  world.enemies = [];
  world.bullets = [];
  world.enemyBullets = [];
  world.pickups = [];
  world.particles = [];
  world.decals = [];
  world.hazards = [];
  setPhase('bossIntro');
  world.state.phaseT = 0;
  world.state.supplyT = 9;
  placeAtEntry(world.circuit.entry);
  world.p.invuln = 5;
  world.p.shield = Math.max(world.p.shield, 5);
  world.p.deadT = 0;
  resetWeaponInventory('spread');
  world.p.nukes = currentPerk() === 'A' ? Math.min(world.p.nukes, wipeCapacity()) : 0;
  world.boss = {
    baseHp: TUNING['boss.hp'],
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
  spawnPickup(dv('room.house.gun'), 225, 326, 30);
  spawnPickup('laser', 735, 326, 30);
  spawnPickup('shield', 480, 446, 30);
}
/** @param {number} next */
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
/** @param {number} dmg */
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
/** @param {Boss} b */
export function houseChargeEnd(b) {
  const d = b.chargeDir;
  let travel = 510 * 0.62;
  if (d.x > 0) travel = Math.min(travel, (823 - b.x) / d.x);
  else if (d.x < 0) travel = Math.min(travel, (137 - b.x) / d.x);
  if (d.y > 0) travel = Math.min(travel, (397 - b.y) / d.y);
  else if (d.y < 0) travel = Math.min(travel, (135 - b.y) / d.y);
  travel = Math.max(0, travel);
  return { x: b.x + d.x * travel, y: b.y + d.y * travel };
}
/** @param {Boss} b */
export function fireHouseVolley(b) {
  for (const lock of b.aimLocks) {
    for (const off of [-0.14, 0, 0.14]) emitBullet(lock.x, lock.y, lock.angle + off, 145, 'big');
    spark(lock.x, lock.y, C.gold, 6, 90);
  }
  b.aimLocks = [];
  b.shotT = dv('boss.volley');
  audio.play('rocket');
}
/** @param {Boss} b */
export function fireHousePulse(b) {
  // Two opposite gaps, each three slots wide. The warning locks the gap direction.
  const n = 18;
  for (let i = 0; i < n; i++) {
    const offset = Math.min(i, n - i),
      opposite = Math.abs(i - n / 2);
    if (offset <= 1 || opposite <= 1) continue;
    emitBullet(b.x, b.y, b.gapAngle + (i * TAU) / n, 155, 'core');
  }
  b.ringT = dv('boss.pulse');
  b.recovery = Math.max(b.recovery, 0.7);
  audio.play('warning');
}
/** @param {number} dt */
export function updateBossLocal(dt, pl = world.p) {
  if (!world.boss || world.boss.dead || dv('sim.freezeAI')) return;
  const b = world.boss;
  b.t += dt;
  b.hit = Math.max(0, b.hit - dt);
  if (world.state.phase === 'bossIntro') {
    b.y = 71 + Math.min(1, world.state.phaseT / 3) * 93;
    return;
  }
  if (world.state.phase !== 'boss') return;
  b.combatT += dt;
  if (b.transitionT > 0) {
    b.transitionT = Math.max(0, b.transitionT - dt);
    return;
  }
  b.phaseT += dt;
  const fireScale = ENEMY_FIRE_SCALE * dv('enemy.frequency') * dv('boss.frequency') * houseTempo(b);
  b.shotT -= dt * fireScale;
  b.addsT -= dt * dv('boss.addRate');
  b.damageFxT -= dt;
  if (b.phase > 1 && b.damageFxT <= 0) {
    const vent = bodyPoint(b, b.phase === 3 ? 34 : -38, -32);
    spark(vent.x, vent.y, b.phase === 3 ? '#ffa269' : '#ba9278', b.phase === 3 ? 3 : 1, 42);
    b.damageFxT = b.phase === 3 ? 0.18 : 0.55;
  }
  // Each phase replaces the previous pattern. Team size does not change it.
  let moving = true;
  if (b.phase === 1) {
    if (b.volleyTell > 0) {
      moving = false;
      b.volleyTell = Math.max(0, b.volleyTell - dt);
      if (b.volleyTell === 0) fireHouseVolley(b);
    } else if (b.shotT <= 0) {
      moving = false;
      b.volleyTell = houseTell('boss.volleyTell', 0.52, b);
      b.aimLocks = [-1, 1].map((side) => {
        const muzzle = bodyPoint(b, side * 48, 19);
        return { x: muzzle.x, y: muzzle.y, angle: Math.atan2(pl.y - muzzle.y, pl.x - muzzle.x) };
      });
    }
  } else if (b.phase === 2) {
    b.sweepAngle += dt * dv('boss.spiralTurn');
    b.mortarT -= dt * fireScale;
    if (b.shotT <= 0) {
      for (const off of [0, Math.PI]) emitBullet(b.x, b.y, b.sweepAngle + off, 138, 'spiral');
      b.shotT = dv('boss.spiral');
    }
    if (b.mortarT <= 0 && dv('boss.attacks')) {
      // Three separated marks. Never multiply this count by the player count.
      const x = clamp(pl.x, 210, 750),
        y = clamp(pl.y, 148, 415);
      for (const off of [-1, 0, 1]) {
        if (world.hazards.length >= ENTITY_CAPS.hazards) break;
        world.hazards.push({
          x: x + off * 88,
          y: clamp(y + (off === 0 ? -28 : 28), 115, 445),
          r: dv('boss.mortarRadius'),
          t: houseTell('boss.mortarTell', 1.5, b),
          max: houseTell('boss.mortarTell', 1.5, b),
          dead: false,
          bossMark: true,
        });
      }
      b.mortarT = dv('boss.mortar');
      audio.play('warning');
    }
  } else {
    b.ringT -= dt * fireScale;
    b.chargeT -= dt;
    b.recovery = Math.max(0, b.recovery - dt);
    if (b.tell > 0) {
      moving = false;
      b.tell = Math.max(0, b.tell - dt);
      if (b.tell === 0) {
        b.charge = 0.62;
        audio.play('rocket');
      }
    } else if (b.charge > 0) {
      moving = false;
      b.charge = Math.max(0, b.charge - dt);
      const end = b.chargeEnd || houseChargeEnd(b),
        left = Math.hypot(end.x - b.x, end.y - b.y),
        step = Math.min(left, dv('boss.ramSpeed') * dt);
      b.x = clamp(b.x + b.chargeDir.x * step, 137, 823);
      b.y = clamp(b.y + b.chargeDir.y * step, 135, 397);
      if (left <= step + 0.01) b.charge = 0;
      if (b.charge === 0) {
        b.recovery = dv('boss.ramRest');
        world.state.shake = Math.max(world.state.shake, 5);
        audio.play('boom');
      }
    } else if (b.coreTell > 0) {
      moving = false;
      b.coreTell = Math.max(0, b.coreTell - dt);
      if (b.coreTell === 0) fireHousePulse(b);
    } else if (b.recovery > 0) {
      moving = false;
    } else if (b.ringT <= 0) {
      moving = false;
      b.coreTell = houseTell('boss.pulseTell', 1.05, b);
      b.gapAngle = Math.atan2(pl.y - b.y, pl.x - b.x);
      audio.play('warning');
    } else if (b.chargeT <= 0 && dv('boss.ram')) {
      moving = false;
      b.tell = houseTell('boss.ramTell', 1.15, b);
      b.chargeDir = norm(pl.x - b.x, pl.y - b.y);
      b.chargeEnd = houseChargeEnd(b);
      b.chargeT = dv('boss.ramGap');
      audio.play('warning');
    }
  }
  if (moving) {
    const tx = 480 + Math.sin(b.t * (b.phase === 2 ? 0.65 : 0.52)) * 235;
    const ty = (b.phase === 3 ? 225 : 178) + Math.sin(b.t * 0.74) * 37;
    b.x += (tx - b.x) * dt * (b.phase === 2 ? 0.6 : 0.74) * dv('boss.move');
    b.y += (ty - b.y) * dt * 0.55 * dv('boss.move');
  }
  b.x = clamp(b.x, 137, 823);
  b.y = clamp(b.y, 135, 397);
  if (coop.running) coopAreaHit(b, b.r - 5, false, true, pl);
  else if (dist(b, pl) < b.r + pl.r - 5) hitPlayer(undefined, pl);
  if (b.addsT <= 0 && dv('boss.adds') && !dv('spawn.stop') && b.combatT < dv('boss.addDuration')) {
    const count = Math.max(1, Math.round((b.phase === 1 ? 4 : 6) * dv('boss.addCount')));
    for (let i = 0; i < count && hostileCount() < 200; i++)
      spawnEnemy(i % 3 === 0 ? 'runner' : 'grunt', i % 4, undefined, undefined, pl);
    b.addsT = b.phase === 1 ? 10 : 8;
  }
}
// The House boss's entrance, then phase 1.
export function bossIntroStep() {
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
}
// Supply drops during the House fight.
/** @param {number} dt */
export function bossSupplyStep(dt) {
  if (dv('spawn.supplies')) world.state.supplyT -= dt;
  if (world.state.supplyT <= 0 && dv('spawn.supplies')) {
    supply(randomGun());
    if (world.p.shield < 1) supply('shield');
    world.state.supplyT = dv('room.house.supply');
  }
}
// The House boss explodes, then the grand prize.
/** @param {number} dt */
export function bossDeathStep(dt) {
  if (!world.boss) return;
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
}
// After the jackpot: one last gift, then the cash-out door.
export function jackpotStep() {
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
}
