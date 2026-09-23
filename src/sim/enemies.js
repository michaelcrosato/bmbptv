import { BOUNDS, C, TAU } from '../core/constants.js';
import { clamp, dist, money, rnd } from '../core/math.js';
import { simRandom } from '../core/random.js';
import { activeRoom, enemyHome } from '../rooms/registry.js';
import { doors } from '../content/doors.js';
import { ENEMY_SPECS } from '../content/enemies.js';
import { audio } from '../audio/audio.js';
import { recordBump, recordPlayer } from '../game/280-records.js';
import { dv } from '../game/415-dev-tools-b.js';
import { devEnemyTune } from '../game/420-dev-tools-2.js';
import { roomEditorTrace } from '../game/570-room-editor-1.js';
import { addScore, hitPlayer } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { makeFloor, paintRoomFloor } from '../render/floor.js';
import { AX, AY } from './adaptive.js';
import { finishRoom, roomDef, roomRecord, roomSpawnPlan } from './circuit.js';
import { decal, explode, floatDamage, floatText, spark } from './effects.js';
import { startEncounter } from './encounters.js';
import { offerSponsorGifts } from './gifts.js';
import { buildGrid, nearby } from './grid.js';
import { hostLine, pickHost } from './host.js';
import { bonusValue } from './perks.js';
import { pickPrize, spawnPickup } from './pickups.js';
import { ROOMS } from './rooms.js';
import { SECRETS } from './secrets.js';
import { setPhase, world } from './state.js';
import { coopAreaHit, coopHealthScale, coopNearest } from './team.js';
import { VEHICLE_TYPES, boardVehicle } from './vehicles.js';
import { emitBullet, randomGun } from './weapons.js';
import { announce } from '../ui/overlays.js';
// Lower shot frequency by 25%. Movement and warning times use normal game time.
export const ENEMY_FIRE_SCALE = 0.75;
/** @typedef {{ x: number, y: number, facing: number }} EnemyPlacement A fixed spawn spot (room layouts, the room editor); facing in degrees. */
/**
 * @param {EnemyPlacement | null} [placement]
 * @returns {Enemy}
 */
export function spawnEnemy(type = 'grunt', door = 0, demo = false, placement = null, pl = world.p) {
  const d = doors[door],
    offset = rnd(-25, 25),
    vertical = door % 2 === 0;
  const specs = ENEMY_SPECS;
  const [baseHp, speed, r, value] = specs[type] || specs.grunt,
    hpScale = demo ? 1 : coopHealthScale(),
    hp = baseHp * hpScale;
  /** @type {Enemy} */
  const e = {
    baseHp,
    hpScale,
    id: ++world.uid,
    type,
    x: d.sx + (vertical ? offset : 0),
    y: d.sy + (vertical ? 0 : offset),
    hp,
    maxHp: hp,
    speed: speed + rnd(-6, 6),
    r,
    value,
    walk: rnd(0, 10),
    hit: 0,
    shootT: rnd(1.2, 2.1),
    tell: 0,
    aim: 0,
    heading: 0,
    dead: false,
    spawn: 0.55,
    seed: rnd(0, TAU),
    mineT: -1,
    burnT: 0,
    burnTick: 0,
    burnDmg: 0,
    claimRolled: false,
    claimable: false,
    claimT: 0,
    credited: false,
    ramT: 0,
  };
  if (placement) {
    e.x = placement.x;
    e.y = placement.y;
    e.spawn = 0;
  }
  enemyHome(e.type)?.placeEnemy?.(e);
  e.heading = placement ? (placement.facing * Math.PI) / 180 : Math.atan2(AY(280) - e.y, AX(480) - e.x);
  e.aim = e.heading;
  enemyHome(e.type)?.initEnemy?.(e, door, pl);
  if (demo) {
    e.x = rnd(105, 855);
    e.y = rnd(100, 450);
    if (Math.hypot(e.x - pl.x, e.y - pl.y) < 90) e.y = 130;
  }
  world.enemies.push(e);
  if (!placement) {
    d.timer = 0.8;
    d.warn = 0.35;
  }
  if (!demo && world.state.mode === 'play' && VEHICLE_TYPES.includes(type) && !world.state.introduced[type]) {
    world.state.introduced[type] = true;
    const voice = type === 'tank' ? 'tankline' : type;
    hostLine(voice, true);
  }
  devEnemyTune(e);
  roomEditorTrace(e, placement ? null : door);
  return e;
}
/** @param {number} n */
export function startWave(n) {
  const cfg = roomDef(),
    plan = roomSpawnPlan();
  world.sponsorGifts = [];
  world.state.giftChosen = false;
  setPhase('combat');
  world.state.phaseT = 0;
  world.state.round = n;
  world.state.spawned = 0;
  startEncounter(world.circuit.current);
  world.state.supplyT = 2.5;
  world.state.waveDrop = false;
  world.state.lastCount = 4;
  world.state.chain = 0;
  world.state.chainT = 0;
  world.state.mult = 1;
  world.enemies = world.enemies.filter((e) => !e.dead && !e.claimable);
  makeFloor(cfg.theme);
  paintRoomFloor();
  const voice = ['dead', 'coldstore', 'coldfeed'].includes(world.circuit.current) ? 'deadAir' : 'wave';
  announce(
    cfg.name,
    cfg.challenge,
    voice,
    3,
    // Every secret room that fights (startWave) has a spawn line; every room with a secret has its clue.
    SECRETS[world.circuit.current]
      ? 'SECRET ROOM / ' + /** @type {string} */ (cfg.spawn).toUpperCase()
      : cfg.secret
        ? 'SECRET: ' + /** @type {string} */ (cfg.clue).toUpperCase()
        : 'NEON GRID / 75 SECONDS / Q FOR MAP',
  );
  if (cfg.gun) {
    spawnPickup(cfg.gun, clamp(world.p.x + 65, 140, 820), clamp(world.p.y - 45, 125, 430), 45);
  }
  audio.play('go');
  doors.forEach((d, i) => {
    d.warn = plan?.mode !== 'schedule' && (cfg.pattern || []).includes(i) ? 1.5 : 0;
  });
  if (plan?.initialEnemies?.length) {
    for (const placed of plan.initialEnemies) {
      spawnEnemy(placed.type, 0, false, placed);
      world.state.spawned++;
    }
    world.state.encounter.initialCount = plan.initialEnemies.length;
  }
  if (plan?.mode === 'layout')
    doors.forEach((d) => {
      d.warn = 0;
    });
}
export function clearWave(pl = world.p) {
  const rec = roomRecord();
  if (rec.cleared) return;
  setPhase('intermission');
  world.state.phaseT = 0;
  world.enemyBullets = [];
  world.bullets = [];
  world.flames = [];
  world.shotLines = [];
  world.hazards = [];
  const cfg = roomDef(),
    // A room without a tier is a secret room; its parent (a circuit room) has one.
    bonus = (cfg.tier || /** @type {number} */ (ROOMS[/** @type {string} */ (cfg.parent)].tier)) * 2500;
  addScore(bonus, pl);
  finishRoom(pl);
  world.state.giftChosen = false;
  announce(
    'ROOM CLEAR / ' + money(bonus),
    'Choose one floating gift. Then leave through an open door.',
    '',
    3,
    'PICK ONE / WALK TO AN EXIT',
  );
  hostLine(pickHost('gifts'), true);
  audio.play('clear');
  for (let i = 0; i < 4; i++)
    spawnPickup(
      i === 0 ? 'tv' : i % 2 ? 'cash' : 'gold',
      clamp(pl.x + rnd(-100, 100), AX(140), AX(820)),
      clamp(pl.y + rnd(-70, 70), AY(125), AY(425)),
      45,
    );
  offerSponsorGifts(pl);
}
/**
 * @param {Enemy} e
 * @param {number} dmg
 * @param {boolean} [noDrop]
 * @param {string} [kind] 'normal', 'fire', 'nuke'...
 * @param {number} [owner] The pid credited with the kill (default: pl's).
 */
export function damageEnemy(e, dmg, noDrop = false, kind = 'normal', owner, pl = world.p) {
  if (owner === undefined) owner = pl.pid ?? 0;
  const home = enemyHome(e.type);
  if (home?.takeEnemyDamage?.(e, dmg, noDrop, kind, owner, pl)) return;
  if (activeRoom()?.takeDamage?.(e, dmg, kind, owner, noDrop, pl)) return;
  if (e.dead || e.claimable || e.spawn > 0.34) return;
  if (activeRoom()?.damageFilter?.(e, dmg, kind, owner, pl)) return;
  const adjust = activeRoom()?.adjustDamage;
  if (adjust) dmg = adjust(e, dmg, kind);
  if (home?.shieldBlocks?.(e, dmg, kind, owner, pl)) return;
  if (kind === 'fire' && e.type.startsWith('z')) dmg *= 1.5;
  floatDamage(e, Math.min(e.hp, dmg));
  e.hp -= dmg;
  e.hit = 0.08;
  audio.play('hit');
  if (home?.onEnemyHit) home.onEnemyHit(e, owner, pl);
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
  if (activeRoom()?.enemyDeath?.(e, noDrop, kind, owner, pl)) return;
  if (home?.enemyKilled?.(e, noDrop, kind, owner, pl)) return;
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
/** @param {Enemy} e */
export function creditEnemy(e, pl = world.p) {
  if (e.credited) return;
  e.credited = true;
  world.state.kills++;
  world.state.chain++;
  world.state.chainT = 2.4;
  if (!e.claimable) recordBump('kills', 1, recordPlayer(e.creditPid ?? pl.pid ?? 0, pl));
  if (world.state.mode === 'play')
    for (const q of coop.running ? coop.players.filter((q) => q.connected) : [pl])
      if (q.record) q.record.stats.bestChain = Math.max(q.record.stats.bestChain, world.state.chain);
  if (world.circuit && world.state.mode === 'play') {
    const rec = roomRecord();
    rec.kills++;
    rec.chain = Math.max(rec.chain, world.state.chain);
    if (VEHICLE_TYPES.includes(e.type)) rec.vehicles++;
    if (e.type === 'helicopter') rec.air++;
    if (e.type.startsWith('z') && e.killedBy === 'fire') rec.fire++;
  }
  const old = world.state.mult;
  world.state.mult = Math.min(5, 1 + Math.floor(world.state.chain / 10));
  if (old !== world.state.mult && world.state.mode === 'play') {
    floatText('x' + world.state.mult + ' CASH', pl.x, pl.y - 44, C.gold, 2);
    audio.play('cash');
  }
  addScore(e.value * world.state.mult, pl);
  if (world.state.mode === 'play' && world.state.kills % 11 === 0)
    hostLine(pickHost(e.type.startsWith('z') ? 'zombies' : 'streak'));
}
/** @param {number} dt */
export function updateEnemiesLocal(dt, demo = false) {
  buildGrid();
  for (const e of world.enemies) {
    if (e.dead) continue;
    const target = coop.running && coop.role === 'host' ? coopNearest(e, e.claimable) : world.p;
    updateEnemy(e, dt, demo, target);
  }
  world.enemies = world.enemies.filter((e) => !e.dead);
  buildGrid();
}
// One enemy's step. pl is the player it acts against (in co-op, the nearest one).
/**
 * @param {Enemy} e
 * @param {number} dt
 * @param {boolean} demo
 */
export function updateEnemy(e, dt, demo, pl = world.p) {
  e.hit = Math.max(0, e.hit - dt);
  e.spawn = Math.max(0, e.spawn - dt);
  e.ramT = Math.max(0, e.ramT - dt);
  e.walk += dt * e.speed * 0.16;
  if (e.claimable) {
    e.claimT -= dt;
    if (!pl.vehicle && pl.deadT <= 0 && dist(e, pl) < e.r + pl.r + 9) boardVehicle(e, pl);
    else if (e.claimT <= 0) {
      e.dead = true;
      creditEnemy(e, pl);
      decal(e.x, e.y, 1);
      spark(e.x, e.y, '#828879', 8, 50);
    }
    return;
  }
  if (e.burnT > 0) {
    e.burnT = Math.max(0, e.burnT - dt);
    e.burnTick -= dt;
    if (e.burnTick <= 0) {
      e.burnTick = 0.2;
      damageEnemy(e, e.burnDmg * 0.2, false, 'fire', e.burnOwner ?? 0, pl);
      if (e.dead || e.claimable) return;
    }
    if (simRandom() < dt * 12) spark(e.x + rnd(-8, 8), e.y - rnd(2, 16), '#ffad55', 1, 35);
  }
  if (!demo && dv('sim.freezeAI')) return;
  // Enemy kinds with their own movement (experiment and geometry enemies, in any room), then the room's own.
  if (enemyHome(e.type)?.updateOwnEnemy?.(e, dt, demo, pl)) return;
  if (activeRoom()?.updateEnemy?.(e, dt, pl)) return;
  const dx = pl.x - e.x,
    dy = pl.y - e.y,
    len = Math.hypot(dx, dy) || 1,
    aim = Math.atan2(dy, dx);
  let vx = dx / len,
    vy = dy / len,
    speed = e.speed;
  if (e.type === 'jeep' || e.type === 'helicopter') {
    const air = e.type === 'helicopter',
      reach = air ? 254 : 196,
      side = Math.sin(e.seed) > 0 ? 1 : -1;
    if (len < reach + 55) {
      vx = (-dy / len) * side;
      vy = (dx / len) * side;
      if (len < reach - 70) {
        vx -= (dx / len) * 0.7;
        vy -= (dy / len) * 0.7;
      }
    }
    if (!air) {
      const wanted = Math.atan2(vy, vx);
      e.heading += Math.atan2(Math.sin(wanted - e.heading), Math.cos(wanted - e.heading)) * Math.min(1, dt * 3.7);
      vx = Math.cos(e.heading);
      vy = Math.sin(e.heading);
    } else {
      e.heading += Math.atan2(Math.sin(aim - e.heading), Math.cos(aim - e.heading)) * Math.min(1, dt * 2.4);
      speed *= 0.78 + 0.22 * Math.sin(world.state.t * 1.4 + e.seed);
    }
    e.shootT -= dt * ENEMY_FIRE_SCALE * dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1);
    if (
      e.shootT < 0.45 * ENEMY_FIRE_SCALE * dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1) &&
      !e.lock
    ) {
      e.lock = true;
      e.tell = 0.45;
      e.aim = aim;
    }
    if (e.lock) {
      e.tell -= dt;
      speed *= air ? 0.65 : 0.5;
    } else e.aim = aim;
    if (e.shootT <= 0 && e.spawn <= 0) {
      if (!demo) {
        for (const off of air ? [-0.13, 0, 0.13] : [-0.06, 0.06])
          emitBullet(e.x, e.y, e.aim + off, air ? 166 : 185, 'normal', e.type);
        spark(e.x + Math.cos(e.aim) * 22, e.y + Math.sin(e.aim) * 22, C.pink, 5, 60);
      }
      e.shootT = air ? 2.6 : 2.05;
      e.lock = false;
      e.tell = 0;
    }
  } else if (e.type === 'gunner' || e.type === 'tank') {
    e.shootT -= dt * ENEMY_FIRE_SCALE * dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1);
    const reach = e.type === 'tank' ? 255 : 215;
    if (len < reach && len > 125) {
      vx = (-dy / len) * Math.sin(e.seed + world.state.t) * 0.5;
      vy = (dx / len) * Math.sin(e.seed + world.state.t) * 0.5;
    } else if (len < 125) {
      vx = (-dx / len) * 0.4;
      vy = (-dy / len) * 0.4;
    }
    if (
      e.shootT < 0.48 * ENEMY_FIRE_SCALE * dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1) &&
      !e.lock
    ) {
      e.lock = true;
      e.tell = 0.48;
      e.aim = aim;
    }
    if (e.lock) {
      e.tell -= dt;
      speed *= 0.32;
    } else e.aim = aim;
    if (e.shootT <= 0 && e.spawn <= 0) {
      if (!demo) {
        if (e.type === 'tank')
          for (const off of [-0.18, 0, 0.18]) emitBullet(e.x, e.y, e.aim + off, 140, 'big', e.type);
        else emitBullet(e.x, e.y, e.aim, 170, 'normal', e.type);
        spark(e.x + Math.cos(e.aim) * 20, e.y + Math.sin(e.aim) * 20, C.pink, 5, 50);
      }
      e.shootT = e.type === 'tank' ? 2.5 : rnd(1.5, 2.4);
      e.lock = false;
      e.tell = 0;
    }
  }
  if (e.type === 'runner' || e.type === 'zrunner') {
    const side = Math.sin(world.state.t * (e.type === 'zrunner' ? 4 : 5) + e.seed) * 0.28;
    vx += (-dy / len) * side;
    vy += (dx / len) * side;
  }
  if (e.type === 'zombie' || e.type === 'zbrute') {
    speed *= 0.76 + Math.max(0, Math.sin(world.state.t * 3 + e.seed)) * 0.36;
    e.aim = aim;
  }
  if (e.type === 'mine') {
    if (len < 85 && e.mineT < 0) {
      e.mineT = 0.9;
      e.speed = 0;
    }
    if (e.mineT >= 0) {
      e.mineT -= dt;
      speed = 0;
      if (e.mineT <= 0) {
        e.dead = true;
        explode(e.x, e.y, 58, '#fa8bb8');
        decal(e.x, e.y, 1);
        if (!demo) {
          if (coop.running) coopAreaHit(e, 62, true, undefined, pl);
          else if (len < 62 && pl.vehicle?.type !== 'helicopter') hitPlayer(undefined, pl);
        }
        return;
      }
    }
  }
  let sx = 0,
    sy = 0;
  for (const other of nearby(e.x, e.y)) {
    if (other === e || other.dead || other.claimable || (other.type === 'helicopter') !== (e.type === 'helicopter'))
      continue;
    const ox = e.x - other.x,
      oy = e.y - other.y,
      d = Math.hypot(ox, oy),
      min = e.r + other.r + 2;
    if (d > 0 && d < min) {
      const force = (min - d) / min;
      sx += (ox / d) * force * 75;
      sy += (oy / d) * force * 75;
    }
  }
  if (!activeRoom()?.moveEnemy?.(e, (vx * speed + sx) * dt, (vy * speed + sy) * dt, pl)) {
    e.x = clamp(e.x + (vx * speed + sx) * dt, BOUNDS.l - 2, BOUNDS.r + 2);
    e.y = clamp(e.y + (vy * speed + sy) * dt, BOUNDS.t - 4, BOUNDS.b + 4);
  }
  if (VEHICLE_TYPES.includes(e.type) && e.hp < e.maxHp * 0.4 && simRandom() < dt * 8)
    world.particles.push({
      x: e.x - 5,
      y: e.y - 9,
      vx: rnd(-10, 10),
      vy: -25,
      t: 0.6,
      max: 0.6,
      c: '#839082',
      size: 5,
      gravity: -12,
    });
  if (len < e.r + pl.r && e.spawn <= 0.1 && !demo && e.type !== 'helicopter' && pl.vehicle?.type !== 'helicopter') {
    if (pl.vehicle && e.ramT <= 0) {
      e.ramT = 0.25;
      damageEnemy(e, 2.5 * (1 + bonusValue('damage', pl)), undefined, undefined, undefined, pl);
      if (!e.dead && !e.claimable) hitPlayer(undefined, pl);
    } else if (!pl.vehicle) hitPlayer(undefined, pl);
  }
}
