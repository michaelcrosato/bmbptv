import { BOUNDS, C, STEP, TAU } from '../../core/constants.js';
import { X_NAMES } from './data.js';
import {
  X_BOSSES,
  X_COLORS,
  X_GHOSTS,
  X_IDS,
  inkBurst,
  inkEnter,
  isPaint,
  isX,
  isXEnemy,
  xBoss,
  xData,
  xLocal,
  xNotice,
  xPlayers,
  xSpawn,
} from './x-rooms-1.js';
import { clamp, coop, dist, norm, simRandom } from '../../game/010-core.js';
import { setPhase, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { playerMuzzle, specialistLevel } from '../../game/040-weapons-perks.js';
import { announce, explode, floatDamage, floatText, spark } from '../../game/080-camera-combat-a.js';
import { clearWave } from '../../game/085-camera-combat-b.js';
import { damageEnemy, hurtPlayer, spawnPickup } from '../../game/090-pickups-damage.js';
import { arcadeInputBlocked } from '../../game/110-secrets-arcade-stage.js';
import { roomDef, roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { creditEnemy, rayCircle } from '../../game/190-combat-systems.js';
import { rocketBlast } from '../../game/200-player-enemies.js';
import { updateHUD } from '../../game/230-render-hud.js';
import { coopHealthScale } from '../../game/240-coop-base.js';
import { coopAction } from '../../game/265-coop-net-b.js';
import { addScore, hitPlayer, leaveVehicle } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
export function xInit(returning = false) {
  const id = world.circuit.current;
  world.state.experiment = {
    id,
    time: 0,
    stage: returning ? 'clear' : 'intro',
    ready: returning ? 0 : 2.5,
    wave: 0,
    spawnT: 1,
    supplyT: 5,
    grid: [],
    bombs: [],
    blasts: [],
    traps: [],
    paint: [],
    pads: [],
    rocks: [],
    salvage: [],
    satellites: [],
    cars: [],
    bags: [],
    stats: {
      chain: 0,
      caches: 0,
      captures: 0,
      trapMask: 0,
      swingBest: 0,
      paintBest: 0,
      murals: 0,
      delivered: 0,
      rockKills: 0,
      brakes: 0,
      bags: 0,
      bonds: 0,
      vaults: 0,
    },
    nextId: 0,
  };
  const x = xData();
  if (id === 'powder') {
    x.cols = 17;
    x.rows = 9;
    x.cell = 48;
    x.left = 72;
    x.top = 64;
    x.gridVersion = 0;
    for (let r = 0; r < x.rows; r++)
      for (let c = 0; c < x.cols; c++) x.grid.push(r % 2 === 1 && c % 2 === 1 ? 1 : (c * 7 + r * 11) % 5 < 3 ? 2 : 0);
    for (let c = 0; c < 17; c++) {
      x.grid[7 * 17 + c] = 0;
      x.grid[c] = 0;
    }
    for (let r = 0; r < 9; r++) {
      x.grid[r * 17] = 0;
      x.grid[r * 17 + 16] = 0;
      x.grid[r * 17 + 8] = 0;
    }
    for (const [c, r] of [
      [2, 2],
      [14, 2],
      [8, 4],
    ])
      x.grid[r * 17 + c] = 3;
    for (const [c, r] of [
      [4, 0],
      [6, 0],
      [8, 0],
      [10, 0],
      [12, 0],
      [0, 4],
      [16, 4],
    ]) {
      const q = xCellCenter(r * 17 + c);
      x.bombs.push({ id: ++x.nextId, cell: r * 17 + c, x: q.x, y: q.y, fuse: 999, owner: -1, barrel: true });
    }
  } else if (id === 'haunted') {
    x.traps = [
      { x: 180, y: 180, t: 0, used: 0 },
      { x: 780, y: 180, t: 0, used: 0 },
      { x: 480, y: 420, t: 0, used: 0 },
    ];
  } else if (id === 'paint') {
    x.cols = 28;
    x.rows = 15;
    x.cell = 32;
    x.left = 32;
    x.top = 40;
    x.paint = Array(420).fill(0);
    x.pads = [
      { x: 192, y: 168, progress: 0, done: false },
      { x: 768, y: 168, progress: 0, done: false },
      { x: 480, y: 392, progress: 0, done: false },
    ];
    x.stencils = [
      { x: 112, y: 296 },
      { x: 336, y: 104 },
      { x: 624, y: 104 },
      { x: 848, y: 296 },
      { x: 480, y: 488 },
    ];
    x.paintVersion = 0;
  } else if (id === 'drift') {
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      x.rocks.push({
        id: ++x.nextId,
        x: 480 + Math.cos(a) * 330,
        y: 280 + Math.sin(a) * 178,
        r: 27,
        hp: 6,
        vx: Math.sin(a) * 22,
        vy: -Math.cos(a) * 22,
        level: 2,
        owner: -1,
        hitT: 0,
      });
    }
  } else if (id === 'train') {
    for (let i = 0; i < 3; i++) {
      x.cars.push({ id: i, x: 220 + i * 260, y: 344, w: 228, h: 144, dx: 0 });
      x.cars.push({ id: i + 3, x: 220 + i * 260, y: 144, w: 174, h: 105, dx: 0 });
    }
    for (let i = 0; i < 3; i++) {
      x.bags.push({ id: i, car: i + 3, kind: 'bag', offset: 0, taken: false });
      for (const offset of [-49, 49])
        x.bags.push({ id: x.bags.length + 3, car: i + 3, kind: 'bond', offset, taken: false });
    }
  }
  if (returning) {
    Object.assign(x, roomRecord().xReturn || {});
    x.stage = 'clear';
    x.bombs = [];
    x.blasts = [];
  }
  for (const q of coop.running ? coop.players : [world.p]) {
    if (q.vehicle) {
      if (coop.running) leaveVehicle(false, q);
      else leaveVehicle(false);
    }
    Object.assign(q, {
      xCD: 0,
      xVX: 0,
      xVY: 0,
      xTether: -1,
      xSwingIds: [],
      xCargo: 0,
      xLeap: null,
      xDashT: 0,
      xLandCar: -1,
    });
    if (!returning || !xPositionSafe(q.x, q.y, q.r)) xRescuePlayer(q);
    if (id === 'paint') inkEnter(q);
    q.invuln = Math.max(q.invuln, 3);
    q.shield = Math.max(q.shield, 3);
  }
  if (!returning) {
    setPhase('combat');
    world.state.phaseT = 0;
    world.state.encounter = null;
    world.state.giftChosen = false;
    world.sponsorGifts = [];
    world.boss = null;
    world.enemies = [];
    world.bullets = [];
    world.enemyBullets = [];
    announce(roomDef().name, roomDef().challenge, '', 2.5, xControls());
    spawnPickup(roomDef().gun, 480, id === 'train' ? 370 : 440, 45);
    if (id === 'paint') {
      spawnPickup('rocket', 185, 422, 45);
      spawnPickup('laser', 775, 422, 45);
    }
  }
  xLocal.key = '';
}
export function xControls() {
  return {
    powder: 'T / Y / BOMB: PLACE A BOMB. SHOOT FUSES.',
    haunted: 'T / Y / TETHER: GRAB A WEAK SPIRIT. DRAG IT TO A TRAP.',
    paint: 'T / Y: SQUID ROLL FROM YOUR INK. INK + HOLD EACH PRESS.',
    drift: 'T / Y / BRAKE: STOP AND PULL IN SALVAGE.',
    train: 'T / Y / VAULT: AIM AT A ROOF AND JUMP.',
  }[world.circuit.current];
}
export function xCellCenter(i) {
  const x = xData();
  return { x: x.left + ((i % x.cols) + 0.5) * x.cell, y: x.top + (Math.floor(i / x.cols) + 0.5) * x.cell };
}
export function xCellAt(px, py) {
  const x = xData(),
    c = Math.floor((px - x.left) / x.cell),
    r = Math.floor((py - x.top) / x.cell);
  return c >= 0 && r >= 0 && c < x.cols && r < x.rows ? r * x.cols + c : -1;
}
export function xCarAt(px, py, pad = 0) {
  return xData()?.cars.find((c) => Math.abs(px - c.x) <= c.w / 2 - pad && Math.abs(py - c.y) <= c.h / 2 - pad);
}
export function xBoxes() {
  const x = xData();
  if (!x) return [];
  const key = x.stage + ':' + (x.id === 'powder' ? x.gridVersion : x.id === 'train' ? x.time : 0);
  if (xLocal.boxWorld === x && xLocal.boxKey === key) return xLocal.boxes;
  let boxes = [];
  if (x.id === 'powder') boxes = x.grid.flatMap((v, i) => (v ? [{ ...xCellCenter(i), w: 44, h: 44, cell: i }] : []));
  else if (x.id === 'haunted')
    boxes = [
      { x: 320, y: 210, w: 68, h: 38 },
      { x: 640, y: 210, w: 68, h: 38 },
      { x: 280, y: 362, w: 60, h: 36 },
      { x: 680, y: 362, w: 60, h: 36 },
    ];
  else if (x.id === 'paint')
    boxes = [
      { x: 320, y: 270, w: 45, h: 80 },
      { x: 640, y: 270, w: 45, h: 80 },
    ];
  else if (x.id === 'train' && x.stage !== 'clear')
    boxes = x.cars
      .filter((c) => x.stage !== 'boss' || c.id !== 4)
      .flatMap((c) => [
        { x: c.x - 68, y: c.y + 13, w: 28, h: 35 },
        { x: c.x + 60, y: c.y - 20, w: 30, h: 30 },
      ]);
  xLocal.boxWorld = x;
  xLocal.boxKey = key;
  xLocal.boxes = boxes;
  return boxes;
}
export function xPositionSafe(px, py, r = 10) {
  return (
    px >= BOUNDS.l + r &&
    px <= BOUNDS.r - r &&
    py >= BOUNDS.t + r &&
    py <= BOUNDS.b - r &&
    !xBoxes().some((b) => Math.abs(px - b.x) < b.w / 2 + r && Math.abs(py - b.y) < b.h / 2 + r)
  );
}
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
export function xMotion(v, speed, dt, q = world.p) {
  const x = xData();
  if (!x || world.state.phase !== 'combat') return { dx: v.mx * speed * dt, dy: v.my * speed * dt };
  if (x.id === 'drift') {
    q.xVX = (q.xVX || 0) * Math.exp(-0.18 * dt) + v.mx * 510 * dt;
    q.xVY = (q.xVY || 0) * Math.exp(-0.18 * dt) + v.my * 510 * dt;
    const chief = xBoss();
    if (chief?.xPhase === 3) {
      const n = norm(chief.x - q.x, chief.y - q.y);
      q.xVX += n.x * 75 * dt;
      q.xVY += n.y * 75 * dt;
    }
    const len = Math.hypot(q.xVX, q.xVY),
      limit = speed * 1.55;
    if (len > limit) {
      q.xVX *= limit / len;
      q.xVY *= limit / len;
    }
    return { dx: q.xVX * dt, dy: q.xVY * dt };
  }
  if (x.id === 'paint') {
    const i = xCellAt(q.x, q.y);
    if (i >= 0 && x.paint[i] === 1) speed *= 1.35;
    if (q.xDashT > 0) {
      q.xDashT = Math.max(0, q.xDashT - dt);
      return { dx: Math.cos(q.xDashAim) * 540 * dt, dy: Math.sin(q.xDashAim) * 540 * dt };
    }
  }
  if (x.id === 'haunted' && q.xTether >= 0) speed *= 0.83;
  return { dx: v.mx * speed * dt, dy: v.my * speed * dt };
}
export function xMove(q, dx, dy, dt = STEP, worldEffects = coop.role !== 'client', pl = world.p) {
  const x = xData();
  if (q.xLeap && world.state.phase === 'combat') {
    const j = q.xLeap,
      car = x.cars.find((c) => c.id === j.car);
    if (car) {
      j.tx = car.x + j.ox;
      j.ty = car.y + j.oy;
    }
    j.t = Math.min(1, j.t + dt / 0.38);
    q.x = j.x + (j.tx - j.x) * j.t;
    q.y = j.y + (j.ty - j.y) * j.t;
    if (j.t >= 1) {
      const car = xCarAt(q.x, q.y);
      if (car) {
        if (car.id >= 3 && q.xLandCar !== car.id && worldEffects) x.stats.vaults++;
        q.xLandCar = car.id;
      }
      q.xLeap = null;
    }
    return;
  }
  const boxes = xBoxes();
  const move = (axis, delta) => {
    q[axis] += delta;
    for (const b of boxes)
      if (Math.abs(q.x - b.x) < b.w / 2 + q.r && Math.abs(q.y - b.y) < b.h / 2 + q.r)
        q[axis] =
          b[axis] + Math.sign(q[axis] - delta - b[axis] || -delta || 1) * ((axis === 'x' ? b.w : b.h) / 2 + q.r);
  };
  move('x', dx);
  move('y', dy);
  if (x.id === 'drift' && world.state.phase === 'combat') {
    for (const rock of x.rocks) {
      const n = norm(q.x - rock.x, q.y - rock.y),
        d = dist(q, rock),
        over = q.r + rock.r - d;
      if (over > 0) {
        q.x += n.x * over;
        q.y += n.y * over;
        const dot = (q.xVX - rock.vx) * n.x + (q.xVY - rock.vy) * n.y;
        if (dot < 0) {
          q.xVX -= dot * n.x * 1.5;
          q.xVY -= dot * n.y * 1.5;
          if (worldEffects) {
            rock.vx += dot * n.x * 0.2;
            rock.vy += dot * n.y * 0.2;
            if (!isXEnemy(q)) rock.owner = q.pid ?? 0;
          }
        }
      }
    }
    if (q.x < BOUNDS.l + q.r || q.x > BOUNDS.r - q.r) q.xVX *= -0.7;
    if (q.y < BOUNDS.t + q.r || q.y > BOUNDS.b - q.r) q.xVY *= -0.7;
  }
  if (x.id === 'paint' && q.xDashT > 0 && worldEffects) xPaintDisk(q.x, q.y, 30, 1);
  if (
    x.id === 'train' &&
    !isXEnemy(q) &&
    world.state.phase === 'combat' &&
    !xCarAt(q.x, q.y) &&
    !(q.y > 319 && q.y < 369 && q.x > 100 && q.x < 860)
  ) {
    q.x = clamp(q.x, 100, 860);
    q.y = 344;
    if (worldEffects) {
      hurtPlayer(q, pl);
      xNotice('MISSED THE ROOF / AIM AT A CARRIAGE, THEN VAULT', pl);
    }
    q.xLeap = null;
  }
}
export function xRayRect(px, py, dx, dy, b, pad = 0) {
  let lo = 0,
    hi = Infinity,
    r = b.w / 2 + pad;
  if (Math.abs(dx) < 1e-8) {
    if (Math.abs(px - b.x) > r) return null;
  } else {
    let a = (b.x - r - px) / dx,
      z = (b.x + r - px) / dx;
    if (a > z) {
      const s = a;
      a = z;
      z = s;
    }
    lo = Math.max(lo, a);
    hi = Math.min(hi, z);
    if (lo > hi) return null;
  }
  r = b.h / 2 + pad;
  if (Math.abs(dy) < 1e-8) {
    if (Math.abs(py - b.y) > r) return null;
  } else {
    let a = (b.y - r - py) / dy,
      z = (b.y + r - py) / dy;
    if (a > z) {
      const s = a;
      a = z;
      z = s;
    }
    lo = Math.max(lo, a);
    hi = Math.min(hi, z);
    if (lo > hi) return null;
  }
  return lo;
}
export function xRaySurface(px, py, dx, dy, limit, pad = 0) {
  let best = { t: limit, target: null, kind: '' };
  const x = xData();
  if (!x) return best;
  const check = (t, target, kind) => {
    if (t !== null && t <= best.t) {
      best = { t, target, kind };
    }
  };
  for (const b of xBoxes()) check(xRayRect(px, py, dx, dy, b, pad), b, 'wall');
  if (x.id === 'powder')
    for (const b of x.bombs) if (!b.dead) check(rayCircle(px, py, dx, dy, b.x, b.y, 10 + pad), b, 'bomb');
  if (x.id === 'drift')
    for (const r of [...x.rocks, ...x.satellites])
      if (!r.dead) check(rayCircle(px, py, dx, dy, r.x, r.y, r.r + pad), r, r.satellite ? 'satellite' : 'rock');
  return best;
}
export function xVisible(a, b) {
  const n = norm(b.x - a.x, b.y - a.y),
    d = dist(a, b);
  return !xRaySurface(a.x, a.y, n.x, n.y, d - 0.01).target;
}
export function xWeaponFire(type, a, pl = world.p) {
  if (!isX() || world.state.phase !== 'combat') return;
  const x = xData();
  if (x.id === 'drift') {
    const recoil = type === 'rocket' ? 25 : type === 'spread' ? 12 : 5;
    pl.xVX = (pl.xVX || 0) - Math.cos(a) * recoil;
    pl.xVY = (pl.xVY || 0) - Math.sin(a) * recoil;
  }
  if (type === 'flame') {
    const level = specialistLevel(pl, type),
      reach = dv('weapon.flame.range') * (1 + 0.25 * (level - 1)),
      spread = dv('weapon.flame.angle') * (1 + 0.15 * (level - 1)),
      m = playerMuzzle(pl);
    for (const off of [-spread * 0.85, 0, spread * 0.85]) {
      const d = xRaySurface(m.x, m.y, Math.cos(a + off), Math.sin(a + off), reach);
      if (d.target) xHitSurface(d, 0.6, pl.pid ?? 0, Math.cos(a + off), Math.sin(a + off));
    }
  }
}
export function xRayImpact(start, end, damage = 1, owner, pl = world.p) {
  if (owner === undefined) owner = pl.pid ?? 0;
  if (!isX()) return;
  const n = norm(end.x - start.x, end.y - start.y),
    d = xRaySurface(start.x, start.y, n.x, n.y, dist(start, end) + 0.1, 2);
  if (d.target) xHitSurface(d, damage, owner, n.x, n.y);
}
export function xHitSurface(hit, damage, owner, dx = 0, dy = 0) {
  const q = hit.target;
  if (!q) return;
  if (hit.kind === 'bomb' && q.fuse > 0.25) {
    q.fuse = 0.02;
    q.owner = owner;
  }
  if (hit.kind === 'rock') {
    q.vx += dx * 28;
    q.vy += dy * 28;
    q.owner = owner;
    floatDamage(q, Math.min(q.hp, damage));
    q.hp -= damage;
    if (q.hp <= 0) xBreakRock(q);
  }
  if (hit.kind === 'satellite') {
    floatDamage(q, Math.min(q.hp, damage));
    q.hp -= damage;
    if (q.hp <= 0) {
      q.dead = true;
      explode(q.x, q.y, 27, '#a9c7e7', true);
    }
  }
}
export function xBullets(dt) {
  const x = xData(),
    living = xPlayers();
  const advance = (list, hostile) => {
    for (const b of list) {
      if (b.dead) continue;
      b.hitIds ??= new Set();
      b.px = b.x;
      b.py = b.y;
      const len = Math.hypot(b.vx, b.vy) * dt,
        n = norm(b.vx, b.vy),
        surface = xRaySurface(b.x, b.y, n.x, n.y, len, b.r || 2);
      let limit = surface.t;
      const targets = hostile ? living : world.enemies,
        hits = [];
      for (const e of targets) {
        if (e.dead || e.deadT > 0 || e.spawn > 0.34 || b.hitIds.has(e.id) || (hostile && e.xLeap)) continue;
        const t = rayCircle(b.x, b.y, n.x, n.y, e.x, e.y, e.r + (b.r || 2));
        if (t !== null && t <= limit) hits.push({ e, t });
      }
      hits.sort((a, b) => a.t - b.t);
      for (const { e, t } of hits) {
        if (b.dead) break;
        b.x = b.px + n.x * t;
        b.y = b.py + n.y * t;
        if (hostile) {
          const incoming = Math.atan2(b.py - e.y, b.px - e.x),
            blocked =
              x.id === 'paint' &&
              e.inkGuardT > 0 &&
              Math.abs(Math.atan2(Math.sin(incoming - e.aim), Math.cos(incoming - e.aim))) < 1;
          if (!blocked) {
            if (coop.running) hitPlayer(undefined, e);
            else hitPlayer();
          }
          if (x.id === 'paint') inkBurst(b.x, b.y, blocked ? '#b3fff0' : '#f34aab', 6);
          b.dead = true;
        } else {
          world.state.hits++;
          if (b.type === 'rocket') {
            xSplash(b.x, b.y, rocketBlast(b), b.damage, b.owner ?? 0);
            b.dead = true;
          } else {
            damageEnemy(e, b.damage, false, 'normal', b.owner ?? 0);
            b.hitIds.add(e.id);
            if (b.type !== 'laser' || !dv('weapon.laser.pierce')) b.dead = true;
          }
        }
        // WHY: after the hit, so the Colour Director's armor judges the floor it stood on, not this shot's splash.
        if (x.id === 'paint') {
          xPaintLine({ x: b.px, y: b.py }, b, hostile ? 2 : 1, hostile ? 22 : 16);
          xPaintDisk(b.x, b.y, hostile ? 28 : 48, hostile ? 2 : 1);
        }
      }
      if (!b.dead) {
        b.x = b.px + n.x * limit;
        b.y = b.py + n.y * limit;
        if (x.id === 'paint') xPaintLine({ x: b.px, y: b.py }, b, hostile ? 2 : 1, hostile ? 20 : 16);
        if (surface.target) {
          if (!hostile) xHitSurface(surface, b.damage || 1, b.owner ?? 0, n.x, n.y);
          if (b.type === 'rocket') xSplash(b.x, b.y, rocketBlast(b), b.damage, b.owner ?? 0);
          b.dead = true;
        }
      }
      b.t -= dt;
      if (b.t <= 0 || b.x < BOUNDS.l || b.x > BOUNDS.r || b.y < BOUNDS.t || b.y > BOUNDS.b) b.dead = true;
    }
    return list.filter((b) => !b.dead);
  };
  world.bullets = advance(world.bullets, false);
  world.enemyBullets = advance(world.enemyBullets, true);
}
export function xSplash(px, py, r, damage, owner) {
  explode(px, py, r);
  for (const e of world.enemies)
    if (!e.dead && dist({ x: px, y: py }, e) < r + e.r && xVisible({ x: px, y: py }, e))
      damageEnemy(e, damage, false, 'normal', owner);
  if (xData().id === 'paint') xPaintDisk(px, py, r, 1);
  if (xData().id === 'powder')
    for (const b of xData().bombs)
      if (dist({ x: px, y: py }, b) < r) {
        b.fuse = Math.min(b.fuse, 0.04);
        b.owner = owner;
      }
  if (xData().id === 'drift')
    for (const rock of [...xData().rocks, ...xData().satellites])
      if (!rock.dead && dist({ x: px, y: py }, rock) < r + rock.r)
        xHitSurface({ kind: rock.satellite ? 'satellite' : 'rock', target: rock }, damage, owner);
}
export function xAction(id = world.circuit.current) {
  if (arcadeInputBlocked() || world.p.rollT > 0) return false;
  if (
    !isX() ||
    id !== world.circuit.current ||
    world.state.mode !== 'play' ||
    world.state.phase !== 'combat' ||
    world.p.deadT > 0 ||
    world.p.lives <= 0 ||
    xData().ready > 0
  )
    return false;
  if (coop.running && coop.role === 'client') return coopAction('experiment-' + id);
  const x = xData();
  if (id === 'haunted' && world.p.xTether >= 0) {
    const e = world.enemies.find((e) => e.id === world.p.xTether);
    if (e) e.xHeld = -1;
    world.p.xTether = -1;
    return true;
  }
  if (world.p.xCD > 0) return false;
  if (id === 'powder') {
    const cell = xCellAt(world.p.x, world.p.y);
    if (
      cell < 0 ||
      x.grid[cell] ||
      x.bombs.length >= 24 ||
      x.bombs.some((b) => !b.dead && b.cell === cell) ||
      x.bombs.filter((b) => !b.dead && b.owner === (world.p.pid ?? 0) && !b.barrel).length >= 3
    )
      return false;
    const q = xCellCenter(cell);
    x.bombs.push({ id: ++x.nextId, cell, x: q.x, y: q.y, fuse: 2.2, owner: world.p.pid ?? 0, barrel: false });
    world.p.xCD = 0.45;
  } else if (id === 'haunted') {
    const e = world.enemies
      .filter((e) => !e.dead && e.xWeak > 0 && e.xHeld < 0 && dist(e, world.p) < 200)
      .sort((a, b) => dist(a, world.p) - dist(b, world.p))[0];
    if (!e) {
      xNotice('WEAKEN A SPIRIT WITH YOUR GUN, THEN TETHER');
      return false;
    }
    e.xHeld = world.p.pid ?? 0;
    world.p.xTether = e.id;
    world.p.xSwingIds = [];
    world.p.xCD = 0.2;
  } else if (id === 'paint') {
    if (x.paint[xCellAt(world.p.x, world.p.y)] !== 1) {
      xNotice('INK THE FLOOR FIRST / SQUID ROLL STARTS IN YOUR TEAL INK');
      return false;
    }
    world.p.xDashT = 0.32;
    world.p.xDashAim = world.p.aim;
    world.p.xCD = 3.5;
    world.p.invuln = Math.max(world.p.invuln, 0.35);
    xPaintDisk(world.p.x, world.p.y, 48, 1);
  } else if (id === 'drift') {
    world.p.xVX = world.p.xVY = 0;
    world.p.xCD = 3.5;
    x.stats.brakes++;
    for (const s of x.salvage)
      if (dist(world.p, s) < 150) {
        const n = norm(world.p.x - s.x, world.p.y - s.y);
        s.vx = n.x * 240;
        s.vy = n.y * 240;
      }
    spark(world.p.x, world.p.y, '#b0e5ff', 14, 120);
  } else if (id === 'train') {
    const from = xCarAt(world.p.x, world.p.y),
      candidates = x.cars
        .filter((c) => c.id !== from?.id)
        .map((c) => {
          const tx = clamp(world.p.x + Math.cos(world.p.aim) * 210, c.x - c.w / 2 + 20, c.x + c.w / 2 - 20),
            ty = clamp(world.p.y + Math.sin(world.p.aim) * 210, c.y - c.h / 2 + 20, c.y + c.h / 2 - 20),
            d = Math.hypot(tx - world.p.x, ty - world.p.y),
            a = Math.atan2(ty - world.p.y, tx - world.p.x);
          return { c, tx, ty, d, diff: Math.abs(Math.atan2(Math.sin(a - world.p.aim), Math.cos(a - world.p.aim))) };
        })
        .filter((v) => v.d > 40 && v.d < 260 && v.diff < 0.8)
        .sort((a, b) => a.diff - b.diff || a.d - b.d);
    if (!candidates.length) {
      xNotice('AIM AT ANOTHER ROOF TO VAULT');
      return false;
    }
    const q = candidates[0];
    world.p.xLeap = {
      x: world.p.x,
      y: world.p.y,
      tx: q.tx,
      ty: q.ty,
      car: q.c.id,
      ox: q.tx - q.c.x,
      oy: q.ty - q.c.y,
      t: 0,
    };
    world.p.xCD = 1.1;
    world.p.invuln = Math.max(world.p.invuln, 0.42);
  }
  audio.play('click');
  updateHUD(true);
  return true;
}
export function xDetonate(first) {
  const x = xData(),
    queue = [first],
    seen = new Set(),
    cells = new Set();
  let owner = first.owner;
  while (queue.length) {
    const b = queue.shift();
    if (b.dead || seen.has(b.id)) continue;
    seen.add(b.id);
    b.dead = true;
    if (owner < 0 && b.owner >= 0) owner = b.owner;
    cells.add(b.cell);
    const col = b.cell % x.cols,
      row = Math.floor(b.cell / x.cols);
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      for (let reach = 1; reach <= 5; reach++) {
        const c = col + dc * reach,
          r = row + dr * reach;
        if (c < 0 || r < 0 || c >= x.cols || r >= x.rows) break;
        const i = r * x.cols + c,
          v = x.grid[i];
        if (v === 1) break;
        cells.add(i);
        for (const other of x.bombs) if (!other.dead && other.cell === i) queue.push(other);
        if (v >= 2) {
          x.grid[i] = 0;
          if (v === 3) {
            x.stats.caches++;
            const q = xCellCenter(i);
            spawnPickup('gold', q.x, q.y, 45);
            floatText('MAGAZINE OPEN', q.x, q.y - 20, '#ffd99b', 1);
          }
          break;
        }
      }
  }
  x.gridVersion++;
  x.stats.chain = Math.max(x.stats.chain, seen.size);
  x.blasts.push({ cells: [...cells], t: 0.42, owner });
  if (x.blasts.length > 16) x.blasts.shift();
  for (const e of world.enemies)
    if (!e.dead && cells.has(xCellAt(e.x, e.y))) damageEnemy(e, 24, false, 'powder', owner < 0 ? 0 : owner);
  for (const q of xPlayers())
    if (cells.has(xCellAt(q.x, q.y))) {
      hurtPlayer(q);
    }
  explode(first.x, first.y, 35, '#ffbd73');
  if (seen.size >= 3) {
    floatText(seen.size + ' BOMB CHAIN', first.x, first.y - 40, '#fff0b0', 1.3);
    addScore(seen.size * 750);
  }
  x.bombs = x.bombs.filter((b) => !b.dead);
}
export function xPaintDisk(px, py, r, team) {
  const x = xData();
  if (x?.id !== 'paint') return;
  const left = Math.max(0, Math.floor((px - r - x.left) / x.cell)),
    right = Math.min(x.cols - 1, Math.floor((px + r - x.left) / x.cell)),
    top = Math.max(0, Math.floor((py - r - x.top) / x.cell)),
    bottom = Math.min(x.rows - 1, Math.floor((py + r - x.top) / x.cell));
  let changed = false;
  for (let row = top; row <= bottom; row++)
    for (let col = left; col <= right; col++) {
      const i = row * x.cols + col,
        q = xCellCenter(i);
      if (Math.hypot(q.x - px, q.y - py) < r + x.cell * 0.5 && x.paint[i] !== team) {
        x.paint[i] = team;
        changed = true;
      }
    }
  if (changed) x.paintVersion++;
}
export function xPaintLine(a, b, team, r = 17) {
  const d = dist(a, b),
    steps = Math.max(1, Math.ceil(d / 24));
  for (let i = 0; i <= steps; i++)
    xPaintDisk(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps, r, team);
}
export function xPaintShare() {
  const x = xData();
  return x.paint.filter((v) => v === 1).length / Math.max(1, x.paint.length);
}
export function xBreakRock(rock) {
  const x = xData();
  if (rock.dead) return;
  rock.dead = true;
  explode(rock.x, rock.y, rock.r, '#afbecd', true);
  x.salvage.push({ id: ++x.nextId, x: rock.x, y: rock.y, vx: rock.vx * 0.5, vy: rock.vy * 0.5 });
  if (rock.level > 1)
    for (const side of [-1, 1])
      x.rocks.push({
        id: ++x.nextId,
        x: clamp(rock.x + side * 20, 45, 915),
        y: rock.y,
        r: 15,
        hp: 3,
        vx: rock.vx + side * 55,
        vy: rock.vy - side * 25,
        level: 1,
        owner: rock.owner,
        hitT: 0,
      });
  x.rocks = x.rocks.filter((r) => !r.dead);
}
export function xCapture(e, trapIndex) {
  const x = xData(),
    trap = x.traps[trapIndex];
  if (e.dead || e.xHeld < 0 || e.xWeak <= 0 || trap.t > 0) return false;
  const q = xPlayers().find((q) => (q.pid ?? 0) === e.xHeld);
  if (!q) return false;
  q.xTether = -1;
  trap.t = 2.5;
  trap.used++;
  x.stats.trapMask |= 1 << trapIndex;
  x.stats.captures++;
  xDefeat(e, false, q.pid ?? 0, 'capture');
  floatText('SPIRIT CAPTURED', trap.x, trap.y - 25, '#a8f6d8', 1.2);
  audio.play('power');
  return true;
}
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
export function xDefeat(e, noDrop = false, owner = 0, kind = 'normal', pl = world.p) {
  if (e.dead) return;
  e.dead = true;
  e.hp = 0;
  e.creditPid = owner;
  e.killedBy = kind;
  creditEnemy(e, pl);
  if (!noDrop && world.state.mode === 'play' && simRandom() < dv('pickup.invulnerabilityDrop'))
    spawnPickup('invulnerability', e.x, e.y);
  if (isPaint()) inkBurst(e.x, e.y, '#f24aa5', 20);
  else spark(e.x, e.y, X_COLORS[world.circuit.current] || C.gold, 15, 140);
  if (isX() && kind === 'wreckage') xData().stats.rockKills++;
  if (X_BOSSES.includes(e.type)) {
    xFinish(pl);
    return;
  }
  if (!noDrop) {
    if (simRandom() < 0.14) spawnPickup('gold', e.x, e.y);
    else if (simRandom() < 0.08) spawnPickup('shield', e.x, e.y);
  }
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
    const car = x.cars.find((c) => c.id === 4);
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
export function xFinish(pl = world.p) {
  const x = xData();
  if (!x || x.stage === 'clear' || roomRecord().cleared) return;
  if (x.id === 'paint') {
    x.stats.paintBest = xPaintShare();
    x.stats.murals = x.stencils.filter((s) => {
      const i = xCellAt(s.x, s.y);
      return (
        i >= 0 &&
        [i, i - 1, i + 1, i - x.cols, i + x.cols].every((j) => j < 0 || j >= x.paint.length || x.paint[j] === 1)
      );
    }).length;
  }
  roomRecord().xSummary = { ...x.stats, bossDead: true };
  x.stage = 'clear';
  x.bombs = [];
  x.blasts = [];
  roomRecord().xReturn = {
    grid: x.grid.slice(),
    gridVersion: x.gridVersion,
    paint: x.paint.slice(),
    paintVersion: x.paintVersion,
    stats: { ...x.stats },
    pads: x.pads.map((q) => ({ ...q })),
    traps: x.traps.map((q) => ({ ...q })),
    rocks: [],
    salvage: [],
    satellites: [],
    bags: x.bags.map((q) => ({ ...q })),
  };
  world.enemies = [];
  world.enemyBullets = [];
  for (const q of xPlayers(pl)) {
    q.xTether = -1;
    q.xLeap = null;
    q.xVX = q.xVY = 0;
  }
  clearWave(pl);
  if (['powder', 'paint', 'train'].includes(x.id))
    world.sponsorGifts.forEach((gift) => {
      gift.x = x.id === 'train' ? 220 + gift.index * 260 : 329 + gift.index * 151;
      gift.y = x.id === 'powder' ? 424 : x.id === 'train' ? 364 : 440;
    });
}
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
