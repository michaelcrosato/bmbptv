import { TAU } from '../../core/constants.js';
import { clamp, dist } from '../../core/math.js';
import { X_NAMES, X_SPECS } from './data.js';
import { inkEnemyAttack, isPaint, xPaintDisk } from './paint.js';
import { xMove, xPlayers } from './player.js';
import { X_BOSSES, X_GHOSTS, X_IDS, isX, xCellAt, xCellCenter, xData, xDefeat, xPositionSafe } from './room.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { hitPlayer } from '../../net/dispatch.js';
import { coop } from '../../net/state.js';
import { floatDamage, floatText } from '../../sim/effects.js';
import { spawnEnemy } from '../../sim/enemies.js';
import { world } from '../../sim/state.js';
import { coopHealthScale } from '../../sim/team.js';
import { emitBullet } from '../../sim/weapons.js';
import { announce } from '../../ui/overlays.js';
/** @typedef {import('./room.js').XCar} XCar */
/** @param {Player | { type: string }} e an enemy (or just its kind), or a player */
export function isXEnemy(e) {
  return Object.hasOwn(X_SPECS, e.type);
}
/** @returns {Enemy | undefined} */
export function xBoss() {
  return world.enemies.find((e) => !e.dead && X_BOSSES.includes(e.type));
}
/** @param {Enemy} e */
export function xInitEnemy(e) {
  Object.assign(e, {
    xAge: 0,
    xPhase: 1,
    xPause: 0,
    xWeak: 0,
    xHeld: -1,
    xCapture: 0,
    xHitCD: 0,
    xCar: -1,
    xOpen: 0,
    xWindup: 0,
    xVX: 0,
    xVY: 0,
  });
}
/**
 * @param {string} type
 * @param {number} x
 * @param {number} y
 * @returns {Enemy}
 */
export function xSpawn(type, x, y, pl = world.p) {
  const e = spawnEnemy(type, 0, undefined, undefined, pl);
  e.x = x;
  e.y = y;
  e.spawn = 0.65;
  return e;
}
/** @param {Player} q */
export function xRescuePlayer(q) {
  const id = xData()?.id;
  const spawn =
    id === 'powder'
      ? { x: 120 + (q.pid || 0) * 48, y: 424 }
      : id === 'train'
        ? { x: 220 + (q.pid || 0) * 30, y: 364 }
        : { x: 450 + (q.pid || 0) * 27, y: 455 };
  Object.assign(q, spawn, { xVX: 0, xVY: 0, xLeap: null, xDashT: 0, xTether: -1 });
}
/** @param {Player} q */
export function xPlayerDeath(q) {
  if (!isX()) return;
  if (xData().id === 'drift')
    for (let i = 0; i < (q.xCargo || 0); i++)
      xData().salvage.push({
        id: ++xData().nextId,
        x: q.x + i * 8,
        y: q.y,
        vx: 30 * Math.cos(i * 2),
        vy: 30 * Math.sin(i * 2),
      });
  q.xCargo = 0;
  q.xTether = -1;
  q.xLeap = null;
  q.xVX = q.xVY = 0;
}
/**
 * @param {Enemy} e
 * @param {number} damage
 * @param {number} [owner] the attacker's pid (default: pl's)
 * @param {Player} [pl]
 */
export function xDamageEnemy(e, damage, noDrop = false, kind = 'normal', owner, pl = world.p) {
  if (owner === undefined) owner = pl.pid ?? 0;
  if (e.dead || e.spawn > 0.34 || damage <= 0 || e.xPause > 0 || (isX() && world.state.phase !== 'combat')) return;
  const x = xData(),
    chief = X_BOSSES.includes(e.type),
    ghost = X_GHOSTS.includes(e.type);
  if (e.type === 'xForeman' && kind !== 'powder' && kind !== 'nuke') damage *= 0.025;
  if (e.type === 'xDirector' && x?.id === 'paint' && x.paint[xCellAt(e.x, e.y)] !== 1) damage *= 0.06;
  if (e.type === 'xCollector' && x?.satellites.some((q) => !q.dead)) damage *= 0.035;
  if (e.type === 'xEngine' && e.xOpen <= 0 && kind !== 'nuke') damage *= 0.04;
  if (chief && e.xPhase < 3) damage = Math.min(damage, Math.max(0, e.hp - (e.maxHp * (3 - e.xPhase)) / 3));
  floatDamage(e, Math.min(Math.max(0, e.hp - (ghost ? 1 : 0)), damage));
  e.hp -= damage;
  e.hit = 0.1;
  if (chief && e.xPhase < 3 && e.hp <= (e.maxHp * (3 - e.xPhase)) / 3 + 1e-7) {
    e.xPhase++;
    e.xPause = 1.2;
    e.xWindup = 0;
    world.enemyBullets = [];
    floatText('PHASE ' + e.xPhase, e.x, e.y - 55, '#ffd89a', 1.3);
  }
  if (ghost) {
    e.hp = Math.max(1, e.hp);
    if (e.hp <= Math.max(1, e.maxHp * 0.2) && (!chief || e.xPhase === 3)) {
      if (e.xWeak <= 0 && e.xHeld < 0) floatText('TETHER NOW', e.x, e.y - 30, '#d6fff2', 0.9);
      e.xWeak = 7;
    }
    return;
  }
  if (e.hp <= 0) xDefeat(e, noDrop, owner, kind, pl);
}
export function xAwaken() {
  const x = xData();
  if (x.stage === 'boss' || x.stage === 'clear') return;
  x.stage = 'boss';
  x.spawnT = 3;
  const type = X_BOSSES[X_IDS.indexOf(x.id)],
    chief = xSpawn(type, 480, x.id === 'train' ? 144 : 124);
  chief.spawn = 1.1;
  chief.shootT = 1.8;
  if (x.id === 'drift')
    for (let i = 0; i < 3; i++)
      x.satellites.push({
        id: ++x.nextId,
        x: chief.x,
        y: chief.y,
        r: 13,
        hp: 12 * coopHealthScale(),
        satellite: true,
        angle: (i * TAU) / 3,
        dead: false,
      });
  if (x.id === 'train') {
    const car = /** @type {XCar} */ (x.cars.find((c) => c.id === 4));
    chief.x = car.x;
    chief.y = car.y;
    chief.xCar = 4;
  }
  if (x.id === 'powder') {
    chief.x = 480;
    chief.y = 232;
    for (let row = 2; row <= 4; row++)
      for (let col = 6; col <= 10; col++) if (x.grid[row * x.cols + col] !== 3) x.grid[row * x.cols + col] = 0;
    x.gridVersion++;
  }
  announce(X_NAMES[type], xBossHint(chief), '', 2.2, 'THE FINAL ACT');
}
/** @param {Enemy} [e] */
export function xBossHint(e = xBoss()) {
  if (!e) return '';
  if (e.xPause > 0 || e.spawn > 0) return 'PHASE CHANGE / GET READY';
  return (
    {
      xForeman: 'BOMBS BREAK HIS ARMOR / SHOOT THE FUSES',
      xPorter: e.xWeak > 0 ? 'TETHER THE PORTER / DRAG HIM TO A TRAP' : 'WEAKEN THE PORTER / WATCH THE PORTRAITS',
      xDirector: 'PAINT THE FLOOR UNDER THE DIRECTOR TO HURT IT',
      xCollector: xData()?.satellites.some((q) => !q.dead)
        ? 'BREAK THE THREE ORBITING SHIELDS'
        : 'CORE EXPOSED / BRAKE AGAINST THE PULL',
      xEngine: e.xOpen > 0 ? 'BOILER OPEN / FIRE NOW' : 'DODGE THE VOLLEY / WAIT FOR THE BOILER',
    }[e.type] || ''
  );
}
/**
 * @param {Enemy} e
 * @param {number} dt
 */
export function xEnemyUpdate(e, dt, pl = world.p) {
  const x = xData();
  if (!x || !isX()) return;
  e.xAge = (e.xAge || 0) + dt;
  e.xPause = Math.max(0, (e.xPause || 0) - dt);
  e.xHitCD = Math.max(0, (e.xHitCD || 0) - dt);
  e.xOpen = Math.max(0, (e.xOpen || 0) - dt);
  if (e.spawn > 0 || x.ready > 0 || world.state.phase !== 'combat' || e.xPause > 0) return;
  const chief = X_BOSSES.includes(e.type),
    ghost = X_GHOSTS.includes(e.type);
  if (ghost && e.xHeld >= 0) return;
  if (ghost && e.xWeak > 0) {
    e.xWeak = Math.max(0, e.xWeak - dt);
    if (!e.xWeak) e.hp = Math.max(e.hp, e.maxHp * 0.5);
    return;
  }
  const target = xPlayers(pl).reduce(
    (a, b) => (!a || dist(e, b) < dist(e, a) ? b : a),
    /** @type {Player | null} */ (null),
  );
  if (!target) return;
  const a = Math.atan2(target.y - e.y, target.x - e.x),
    d = dist(target, e);
  e.aim = a;
  let speed = e.speed,
    dx = Math.cos(a),
    dy = Math.sin(a);
  if (chief) {
    if (e.type === 'xForeman') {
      dx = Math.cos(e.xAge * 0.6);
      dy = Math.sin(e.xAge * 0.8) * 0.3;
    } else if (e.type === 'xPorter') {
      dx = Math.cos(e.xAge * 0.9);
      dy = Math.sin(e.xAge * 0.65);
    } else if (e.type === 'xDirector') {
      dx = Math.cos(e.xAge * 0.45);
      dy = Math.sin(e.xAge * 0.8);
    } else if (e.type === 'xCollector') {
      dx = Math.cos(e.xAge * 0.55);
      dy = Math.sin(e.xAge * 0.7);
    } else if (e.type === 'xEngine') {
      const car = /** @type {XCar} */ (x.cars.find((c) => c.id === 4));
      e.x = car.x;
      e.y = car.y;
      speed = 0;
    }
  } else if (['xBellhop', 'xMole', 'xRoller', 'xSaucer', 'xGatling'].includes(e.type) && d < 220) {
    dx = -Math.sin(a);
    dy = Math.cos(a);
    speed *= 0.55;
  }
  if (x.id === 'paint' && !chief) {
    xPaintDisk(e.x, e.y, e.type === 'xRoller' ? 35 : 20, 2);
    if (x.paint[xCellAt(e.x, e.y)] === 2) speed *= 1.35;
  }
  if (x.id === 'powder' && !chief) {
    const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ],
      choices = dirs
        .map(([nx, ny]) => ({ nx, ny, score: Math.hypot(target.x - (e.x + nx * 38), target.y - (e.y + ny * 38)) }))
        .filter((v) => xPositionSafe(e.x + v.nx * 22, e.y + v.ny * 22, e.r))
        .sort((a, b) => a.score - b.score);
    if (choices.length) {
      dx = choices[0].nx;
      dy = choices[0].ny;
    } else speed = 0;
  }
  if (x.id === 'train' && !chief) {
    const car = x.cars.find((c) => c.id === e.xCar) || x.cars[0];
    e.x = clamp(e.x + dx * speed * dt, car.x - car.w / 2 + 22, car.x + car.w / 2 - 22);
    e.y = clamp(e.y + dy * speed * dt, car.y - car.h / 2 + 22, car.y + car.h / 2 - 22);
  } else if (ghost) {
    e.x = clamp(e.x + dx * speed * dt, 65, 895);
    e.y = clamp(e.y + dy * speed * dt, 80, 470);
  } else if (e.type !== 'xEngine') {
    xMove(e, dx * speed * dt, dy * speed * dt, dt, undefined, pl);
    e.x = clamp(e.x, 50 + e.r, 910 - e.r);
    e.y = clamp(e.y, 66 + e.r, 494 - e.r);
  }
  e.shootT -= dt * dv('enemy.frequency') * dv('enemy.' + e.type + '.frequency', 1);
  if (e.xWindup > 0) {
    e.xWindup = Math.max(0, e.xWindup - dt);
    if (!e.xWindup) xEnemyAttack(e, target, pl);
  } else if (e.shootT <= 0) {
    e.xWindup = chief ? 0.8 : 0.55;
    e.heading = a;
    e.shootT = chief ? 3.4 - 0.55 * e.xPhase : e.type === 'xFuse' ? 3.3 : 2.8;
  }
  if (d < e.r + target.r && !target.xLeap) {
    if (coop.running) hitPlayer(undefined, target);
    else hitPlayer(undefined, pl);
  }
}
/**
 * @param {Enemy} e
 * @param {Player} target
 */
export function xEnemyAttack(e, target, pl = world.p) {
  if (isPaint()) {
    inkEnemyAttack(e, pl);
    return;
  }
  const x = xData(),
    phase = e.xPhase || 1;
  if (!dv('enemy.fire') || x.stage === 'clear') return;
  if (e.type === 'xForeman' || e.type === 'xFuse') {
    const q = e.type === 'xForeman' ? target : e,
      cell = xCellAt(q.x, q.y);
    if (cell >= 0 && !x.grid[cell] && x.bombs.length < 24 && !x.bombs.some((b) => b.cell === cell)) {
      const pos = xCellCenter(cell);
      x.bombs.push({ id: ++x.nextId, cell, ...pos, fuse: 1.7, owner: -1, barrel: false });
    }
    if (e.type === 'xFuse') return;
  }
  if (e.type === 'xPorter' && phase >= 2 && world.enemies.filter((e) => !e.dead).length < 14) {
    xSpawn('xWisp', 180 + (Math.sin(e.xAge) > 0 ? 600 : 0), 120, pl);
  }
  if (e.type === 'xDirector') {
    for (let i = 0; i < phase + 1; i++)
      xPaintDisk(130 + ((e.xAge * 63 + i * 251) % 700), 110 + ((i * 121 + e.xAge * 17) % 330), 55, 2);
  }
  if (e.type === 'xEngine') e.xOpen = 1.4;
  const count = X_BOSSES.includes(e.type)
    ? 3 + phase * 2
    : ['xBellhop', 'xRoller', 'xSaucer', 'xGatling'].includes(e.type)
      ? 3
      : 1;
  for (let i = 0; i < count; i++) {
    const a = e.heading + (i - (count - 1) / 2) * 0.14;
    emitBullet(e.x, e.y, a, X_BOSSES.includes(e.type) ? 155 + phase * 12 : 155, 'normal', e.type);
  }
  if (e.type === 'xCollector' && phase === 3)
    for (let i = 0; i < 12; i++) emitBullet(e.x, e.y, e.xAge * 0.2 + (i * TAU) / 12, 110, 'normal', e.type);
}
export function xWave() {
  const x = xData(),
    index = X_IDS.indexOf(x.id),
    types = [
      ['xFuse', 'xMole'],
      ['xWisp', 'xBellhop'],
      ['xDauber', 'xRoller'],
      ['xDrone', 'xSaucer'],
      ['xBandit', 'xGatling'],
    ][index];
  x.wave++;
  const count = x.stage === 'boss' ? 2 : x.id === 'haunted' ? 3 : 4;
  for (let i = 0; i < count; i++) {
    let px = 90 + ((x.wave * 197 + i * 227) % 770),
      py = i % 2 ? 100 : 450;
    if (x.id === 'powder') {
      const players = xPlayers(),
        cells = /** @type {number[]} */ (
          x.grid
            .map((v, i) => (v ? null : i))
            .filter((i) => i !== null && players.every((q) => dist(xCellCenter(i), q) > 130))
        );
      if (!cells.length) continue;
      const q = xCellCenter(cells[(x.wave * 7 + i * 11) % cells.length]);
      px = q.x;
      py = q.y;
    }
    const e = xSpawn(types[i === count - 1 ? 1 : 0], px, py);
    if (x.id === 'train') {
      e.xCar = (x.wave + i) % 6;
      const car = /** @type {XCar} */ (x.cars.find((c) => c.id === e.xCar));
      e.x = car.x;
      e.y = car.y - 28;
    }
  }
}
