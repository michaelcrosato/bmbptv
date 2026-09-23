import { BOUNDS, C, TAU } from '../../core/constants.js';
import { $ } from '../../core/dom.js';
import { X_NAMES, X_SPECS } from './data.js';
import { xAwaken, xBoss, xRescuePlayer, xWave } from './enemies.js';
import { INK_DROPS, inkBurst, inkEnter, isPaint, xPaintDisk, xPaintShare, xPaintShareSafe } from './paint.js';
import { xHitSurface, xPlayers } from './player.js';
import { X_COLORS, xLocal } from './render.js';
import { clamp, coop, dist, norm, simRandom } from '../../game/010-core.js';
import { setPhase, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { announce, explode, floatText, spark } from '../../game/080-camera-combat-a.js';
import { clearWave } from '../../game/085-camera-combat-b.js';
import { damageEnemy, hurtPlayer, spawnPickup } from '../../game/090-pickups-damage.js';
import { arcadeInputBlocked } from '../../game/110-secrets-arcade-stage.js';
import { roomDef, roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { creditEnemy, rayCircle } from '../../game/190-combat-systems.js';
import { updateHUD } from '../../game/230-render-hud.js';
import { coopAction } from '../../game/265-coop-net-b.js';
import { addScore, leaveVehicle } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
// EXPERIMENTAL THEME ROOMS BEGIN
// Five experimental broadcasts. World state is plain data for host snapshots.
/**
 * A Powder Keg bomb, or one of its barrels (fuse 999 until something lights it). `owner` is the pid, -1 for the house.
 * @typedef {object} XBomb
 * @property {number} id
 * @property {number} cell
 * @property {number} x
 * @property {number} y
 * @property {number} fuse
 * @property {number} owner
 * @property {boolean} barrel
 * @property {boolean} [dead]
 */
/**
 * The cross-shaped fire of a bomb chain (xDetonate), fading for `t` seconds.
 * @typedef {{ cells: number[], t: number, owner: number }} XBlast
 */
/**
 * A Haunted spirit trap; `t` is its recharge time left.
 * @typedef {{ x: number, y: number, t: number, used: number }} XTrap
 */
/**
 * A Paint press: ink it and stand on it until `progress` reaches 4.
 * @typedef {{ x: number, y: number, progress: number, done: boolean }} XPress
 */
/**
 * A Star Drift rock; `owner` is the pid that last pushed or shot it (-1 for nobody).
 * @typedef {object} XRock
 * @property {number} id
 * @property {number} x
 * @property {number} y
 * @property {number} r
 * @property {number} hp
 * @property {number} vx
 * @property {number} vy
 * @property {number} level
 * @property {number} owner
 * @property {number} hitT
 * @property {boolean} [dead]
 * @property {false} [satellite] Never set on a rock (tells rocks from satellites).
 */
/**
 * A floating piece of Star Drift salvage (taken once a player picks it up).
 * @typedef {{ id: number, x: number, y: number, vx: number, vy: number, taken?: boolean }} XSalvage
 */
/**
 * One of the Collector's three orbiting shields.
 * @typedef {object} XSatellite
 * @property {number} id
 * @property {number} x
 * @property {number} y
 * @property {number} r
 * @property {number} hp
 * @property {true} satellite
 * @property {number} angle
 * @property {boolean} dead
 */
/**
 * A High Noon carriage (ids 0-2 the lower train, 3-5 the mail cars above); `dx` is how far it moved this step.
 * @typedef {{ id: number, x: number, y: number, w: number, h: number, dx: number }} XCar
 */
/**
 * A mail bag or gold bond riding on carriage `car`. xInit makes it without x and y; xStep sets them from the carriage
 * on the room's first step (the drawing skips a bag until then).
 * @typedef {object} XBag
 * @property {number} id
 * @property {number} car
 * @property {string} kind 'bag' or 'bond'
 * @property {number} offset
 * @property {boolean} taken
 * @property {number} x
 * @property {number} y
 */
/**
 * The secret-challenge tallies of the experiment rooms (kept in the room record as xSummary).
 * @typedef {object} XStats
 * @property {number} chain
 * @property {number} caches
 * @property {number} captures
 * @property {number} trapMask
 * @property {number} swingBest
 * @property {number} paintBest
 * @property {number} murals
 * @property {number} delivered
 * @property {number} rockKills
 * @property {number} brakes
 * @property {number} bags
 * @property {number} bonds
 * @property {number} vaults
 */
/** @typedef {'intro' | 'objective' | 'boss' | 'clear'} XStage */
/**
 * The experiment room being played (world.state.experiment, made by xInit; a co-op guest gets it in the host's
 * snapshot). Every room has every list (empty when unused). The grid fields (cols, rows, cell, left, top) belong to
 * Powder Keg and Paint, gridVersion to Powder Keg, stencils and paintVersion to Paint: only those rooms read them.
 * @typedef {object} XState
 * @property {string} id
 * @property {number} time
 * @property {XStage} stage
 * @property {number} ready
 * @property {number} wave
 * @property {number} spawnT
 * @property {number} supplyT
 * @property {number[]} grid Powder Keg cells: 0 floor, 1 steel, 2 crate, 3 powder magazine.
 * @property {XBomb[]} bombs
 * @property {XBlast[]} blasts
 * @property {XTrap[]} traps
 * @property {number[]} paint Paint cells: 0 bare, 1 teal (players), 2 pink (the house).
 * @property {XPress[]} pads
 * @property {XRock[]} rocks
 * @property {XSalvage[]} salvage
 * @property {XSatellite[]} satellites
 * @property {XCar[]} cars
 * @property {XBag[]} bags
 * @property {XStats} stats
 * @property {number} nextId
 * @property {number} cols
 * @property {number} rows
 * @property {number} cell
 * @property {number} left
 * @property {number} top
 * @property {number} gridVersion
 * @property {number} paintVersion
 * @property {Point[]} stencils The Paint murals.
 * @property {boolean} [spawnStopped]
 */
/**
 * A solid block that stops movement, shots and sight lines (xBoxes); `cell` is its Powder Keg grid cell.
 * @typedef {{ x: number, y: number, w: number, h: number, cell?: number }} XBox
 */
/**
 * What a ray hit first (xRaySurface): a box ('wall'), a bomb, a rock or a satellite, `t` along the ray.
 * @typedef {{ t: number, target: Thing | null, kind: string }} XSurfaceHit
 */
export const X_IDS = ['powder', 'haunted', 'paint', 'drift', 'train'];
export const X_BOSSES = ['xForeman', 'xPorter', 'xDirector', 'xCollector', 'xEngine'],
  X_GHOSTS = ['xWisp', 'xBellhop', 'xPorter'];
export const X_ENEMY_THEME = Object.fromEntries(
  Object.keys(X_SPECS).map((type, i) => [type, X_IDS[Math.floor(i / 3)]]),
);
export function isX() {
  return X_IDS.includes(world.circuit?.current);
}
/** @returns {XState} */
export function xData() {
  return world.state.experiment;
}
/**
 * @param {string} text
 * @param {Player} [pl]
 */
export function xNotice(text, pl = world.p) {
  world.state.caption = text;
  world.state.captionT = 5;
  if (!coop.running || pl.pid === coop.myId) $('a11yStatus').textContent = text;
}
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
      x.bags.push(/** @type {XBag} */ ({ id: i, car: i + 3, kind: 'bag', offset: 0, taken: false }));
      for (const offset of [-49, 49])
        x.bags.push(/** @type {XBag} */ ({ id: x.bags.length + 3, car: i + 3, kind: 'bond', offset, taken: false }));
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
    spawnPickup(/** @type {string} */ (roomDef().gun), 480, id === 'train' ? 370 : 440, 45); // WHY: every experiment room has a gun
    if (id === 'paint') {
      spawnPickup('rocket', 185, 422, 45);
      spawnPickup('laser', 775, 422, 45);
    }
  }
  xLocal.key = '';
}
/** @returns {string} */
export function xControls() {
  return /** @type {Record<string, string>} */ ({
    powder: 'T / Y / BOMB: PLACE A BOMB. SHOOT FUSES.',
    haunted: 'T / Y / TETHER: GRAB A WEAK SPIRIT. DRAG IT TO A TRAP.',
    paint: 'T / Y: SQUID ROLL FROM YOUR INK. INK + HOLD EACH PRESS.',
    drift: 'T / Y / BRAKE: STOP AND PULL IN SALVAGE.',
    train: 'T / Y / VAULT: AIM AT A ROOF AND JUMP.',
  })[world.circuit.current];
}
/** @param {number} i */
export function xCellCenter(i) {
  const x = xData();
  return { x: x.left + ((i % x.cols) + 0.5) * x.cell, y: x.top + (Math.floor(i / x.cols) + 0.5) * x.cell };
}
/**
 * @param {number} px
 * @param {number} py
 */
export function xCellAt(px, py) {
  const x = xData(),
    c = Math.floor((px - x.left) / x.cell),
    r = Math.floor((py - x.top) / x.cell);
  return c >= 0 && r >= 0 && c < x.cols && r < x.rows ? r * x.cols + c : -1;
}
/**
 * @param {number} px
 * @param {number} py
 */
export function xCarAt(px, py, pad = 0) {
  return xData()?.cars.find((c) => Math.abs(px - c.x) <= c.w / 2 - pad && Math.abs(py - c.y) <= c.h / 2 - pad);
}
/** @returns {XBox[]} */
export function xBoxes() {
  const x = xData();
  if (!x) return [];
  const key = x.stage + ':' + (x.id === 'powder' ? x.gridVersion : x.id === 'train' ? x.time : 0);
  if (xLocal.boxWorld === x && xLocal.boxKey === key) return /** @type {XBox[]} */ (xLocal.boxes);
  /** @type {XBox[]} */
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
/**
 * @param {number} px
 * @param {number} py
 */
export function xPositionSafe(px, py, r = 10) {
  return (
    px >= BOUNDS.l + r &&
    px <= BOUNDS.r - r &&
    py >= BOUNDS.t + r &&
    py <= BOUNDS.b - r &&
    !xBoxes().some((b) => Math.abs(px - b.x) < b.w / 2 + r && Math.abs(py - b.y) < b.h / 2 + r)
  );
}
/**
 * How far along the ray (px, py) + t (dx, dy) it enters box `b` grown by `pad`, or null if it misses.
 * @param {number} px
 * @param {number} py
 * @param {number} dx
 * @param {number} dy
 * @param {XBox} b
 * @returns {number | null}
 */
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
/**
 * @param {number} px
 * @param {number} py
 * @param {number} dx
 * @param {number} dy
 * @param {number} limit
 * @returns {XSurfaceHit}
 */
export function xRaySurface(px, py, dx, dy, limit, pad = 0) {
  /** @type {XSurfaceHit} */
  let best = { t: limit, target: null, kind: '' };
  const x = xData();
  if (!x) return best;
  /**
   * @param {number | null} t
   * @param {Thing} target
   * @param {string} kind
   */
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
/**
 * @param {Point} a
 * @param {Point} b
 */
export function xVisible(a, b) {
  const n = norm(b.x - a.x, b.y - a.y),
    d = dist(a, b);
  return !xRaySurface(a.x, a.y, n.x, n.y, d - 0.01).target;
}
/**
 * @param {Point} start
 * @param {Point} end
 * @param {number} [owner] the shooter's pid (default: pl's)
 * @param {Player} [pl]
 */
export function xRayImpact(start, end, damage = 1, owner, pl = world.p) {
  if (owner === undefined) owner = pl.pid ?? 0;
  if (!isX()) return;
  const n = norm(end.x - start.x, end.y - start.y),
    d = xRaySurface(start.x, start.y, n.x, n.y, dist(start, end) + 0.1, 2);
  if (d.target) xHitSurface(d, damage, owner, n.x, n.y);
}
/**
 * @param {number} px
 * @param {number} py
 * @param {number} r
 * @param {number} damage
 * @param {number} owner
 */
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
/** @param {XBomb} first */
export function xDetonate(first) {
  const x = xData(),
    queue = [first],
    seen = new Set(),
    cells = /** @type {Set<number>} */ (new Set());
  let owner = first.owner;
  while (queue.length) {
    const b = /** @type {XBomb} */ (queue.shift());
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
/** @param {XRock} rock */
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
/**
 * @param {Enemy} e
 * @param {number} trapIndex
 */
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
/** @param {Enemy} e */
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
/** @param {number} dt */
export function xStep(dt) {
  const x = xData();
  if (!x || !isX() || world.state.phase !== 'combat') return;
  x.time += dt;
  x.ready = Math.max(0, x.ready - dt);
  for (const q of coop.running ? coop.players : [world.p]) q.xCD = Math.max(0, (q.xCD || 0) - dt);
  if (x.ready > 0) return;
  if (x.stage === 'intro') x.stage = 'objective';
  const living = xPlayers();
  if (!living.length) return;
  for (const q of living)
    if (q.xTether >= 0 && !world.enemies.some((e) => !e.dead && e.id === q.xTether && e.xHeld === (q.pid ?? 0)))
      q.xTether = -1;
  if (!x.spawnStopped && !dv('spawn.stop') && !dv('sim.freezeAI')) {
    x.spawnT -= dt;
    const cap = x.id === 'haunted' ? 12 : 26;
    if (x.spawnT <= 0 && world.enemies.filter((e) => !e.dead).length < cap) {
      xWave();
      x.spawnT = x.id === 'haunted' ? 8 : x.stage === 'boss' ? 9 : 7.5;
    }
  }
  if (dv('spawn.supplies')) {
    x.supplyT -= dt;
    if (x.supplyT <= 0) {
      const q = living[Math.floor(x.time / 10) % living.length];
      let spot = { x: clamp(q.x + 54, 80, 880), y: clamp(q.y, 100, 460) };
      if (!xPositionSafe(spot.x, spot.y, 12)) spot = { x: q.x, y: q.y };
      spawnPickup(
        Math.floor(x.time / 10) % 3 === 0
          ? 'shield'
          : x.id === 'paint'
            ? INK_DROPS[Math.floor(x.time / 10) % INK_DROPS.length]
            : /** @type {string} */ (roomDef().gun),
        spot.x,
        spot.y,
        25,
      );
      x.supplyT = 10;
    }
  }
  if (x.id === 'powder') {
    for (const b of x.bombs) if (!b.barrel || b.fuse < 20) b.fuse -= dt;
    for (const b of [...x.bombs]) if (!b.dead && b.fuse <= 0) xDetonate(b);
    for (const blast of x.blasts) blast.t -= dt;
    x.blasts = x.blasts.filter((b) => b.t > 0);
    if (x.stats.caches === 3) xAwaken();
  } else if (x.id === 'haunted') {
    for (const t of x.traps) t.t = Math.max(0, t.t - dt);
    for (const e of world.enemies) {
      if (e.dead || e.xHeld < 0) continue;
      const q = living.find((q) => (q.pid ?? 0) === e.xHeld);
      if (!q || q.xTether !== e.id) {
        const owner = coop.players.find((q) => q.pid === e.xHeld);
        if (owner?.xTether === e.id) owner.xTether = -1;
        e.xHeld = -1;
        e.xCapture = 0;
        continue;
      }
      const tx = q.x + Math.cos(q.aim) * 68,
        ty = q.y + Math.sin(q.aim) * 68,
        old = { x: e.x, y: e.y };
      e.x += (tx - e.x) * Math.min(1, dt * 7);
      e.y += (ty - e.y) * Math.min(1, dt * 7);
      e.xWeak = 7;
      if (dist(q, e) > 210) {
        q.xTether = -1;
        e.xHeld = -1;
        continue;
      }
      if (dist(old, e) > dt * 22)
        for (const other of world.enemies)
          if (
            other !== e &&
            !other.dead &&
            other.xHeld < 0 &&
            other.xHitCD <= 0 &&
            dist(e, other) < e.r + other.r + 8
          ) {
            other.xHitCD = 0.75;
            damageEnemy(other, 4, false, 'swing', q.pid ?? 0);
            if (!q.xSwingIds.includes(other.id)) q.xSwingIds.push(other.id);
            x.stats.swingBest = Math.max(x.stats.swingBest, q.xSwingIds.length);
            spark(other.x, other.y, '#bdffdf', 8, 120);
          }
      const ti = x.traps.findIndex((t) => t.t <= 0 && dist(t, e) < 33);
      e.xCapture = ti >= 0 ? (e.xCapture || 0) + dt : 0;
      if (e.xCapture > 0.5) xCapture(e, ti);
    }
    if (x.stats.captures >= 9) xAwaken();
  } else if (x.id === 'paint') {
    for (const pad of x.pads) {
      if (pad.done) continue;
      const covered = x.paint[xCellAt(pad.x, pad.y)] === 1;
      pad.progress = clamp(pad.progress + (covered && living.some((q) => dist(q, pad) < 48) ? dt : -dt * 0.15), 0, 4);
      if (pad.progress >= 4) {
        pad.done = true;
        floatText('PRESS CLAIMED', pad.x, pad.y - 30, '#9affed', 1.1);
        addScore(2500);
      }
    }
    if (x.pads.every((p) => p.done)) xAwaken();
  } else if (x.id === 'drift') {
    for (const rock of [...x.rocks]) {
      rock.hitT = Math.max(0, rock.hitT - dt);
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      if (rock.x < BOUNDS.l + rock.r || rock.x > BOUNDS.r - rock.r) {
        rock.vx *= -1;
        rock.x = clamp(rock.x, BOUNDS.l + rock.r, BOUNDS.r - rock.r);
      }
      if (rock.y < BOUNDS.t + rock.r || rock.y > BOUNDS.b - rock.r) {
        rock.vy *= -1;
        rock.y = clamp(rock.y, BOUNDS.t + rock.r, BOUNDS.b - rock.r);
      }
      if (rock.owner >= 0 && Math.hypot(rock.vx, rock.vy) > 55 && rock.hitT <= 0)
        for (const e of world.enemies)
          if (!e.dead && dist(e, rock) < e.r + rock.r) {
            damageEnemy(e, 9, false, 'wreckage', rock.owner);
            rock.hitT = 0.5;
            rock.vx *= -0.7;
            rock.vy *= -0.7;
            break;
          }
    }
    const chief = xBoss();
    for (const sat of x.satellites) {
      if (!chief) break;
      sat.angle += dt * 0.65;
      sat.x = chief.x + Math.cos(sat.angle) * 78;
      sat.y = chief.y + Math.sin(sat.angle) * 65;
    }
    x.satellites = x.satellites.filter((q) => !q.dead);
    for (const s of x.salvage) {
      s.x = clamp(s.x + s.vx * dt, 35, 925);
      s.y = clamp(s.y + s.vy * dt, 45, 515);
      s.vx *= Math.exp(-dt * 0.5);
      s.vy *= Math.exp(-dt * 0.5);
      const q = living.find((q) => (q.xCargo || 0) < 3 && dist(q, s) < 26);
      if (q) {
        q.xCargo = (q.xCargo || 0) + 1;
        s.taken = true;
        audio.play('cash');
      }
    }
    x.salvage = x.salvage.filter((q) => !q.taken);
    for (const q of living)
      if (q.xCargo > 0 && Math.hypot(q.x - 480, q.y - 280) < 64) {
        x.stats.delivered += q.xCargo;
        addScore(q.xCargo * 1500);
        floatText('SALVAGE +' + q.xCargo, 480, 250, '#ffd5a1', 1);
        q.xCargo = 0;
      }
    if (x.stats.delivered >= 12) xAwaken();
  } else if (x.id === 'train') {
    for (const car of x.cars) {
      const old = car.x;
      car.x = 220 + (car.id % 3) * 260 + (car.id >= 3 ? Math.sin(x.time * 0.42 + car.id * 0.8) * 57 : 0);
      car.dx = car.x - old;
      for (const q of living)
        if (!q.xLeap && Math.abs(q.x - old) < car.w / 2 && Math.abs(q.y - car.y) < car.h / 2) q.x += car.dx;
      for (const e of world.enemies) if (e.xCar === car.id) e.x += car.dx;
    }
    for (const b of x.bags)
      if (!b.taken) {
        const car = /** @type {XCar} */ (x.cars.find((c) => c.id === b.car));
        b.x = car.x + b.offset;
        b.y = car.y + 27;
        const q = living.find((q) => !q.xLeap && dist(q, b) < 25);
        if (q) {
          b.taken = true;
          x.stats[b.kind === 'bag' ? 'bags' : 'bonds']++;
          addScore(b.kind === 'bag' ? 5000 : 1500);
          floatText(b.kind === 'bag' ? 'MAIL SECURED' : 'GOLD BOND', b.x, b.y - 24, '#ffdc83', 1);
        }
      }
    if (x.stats.bags === 3) xAwaken();
  }
}
export function xObjective() {
  const x = xData();
  if (!x) return '';
  if (x.stage === 'boss') return X_NAMES[/** @type {string} */ (xBoss()?.type)] || 'FINAL ACT';
  return (
    {
      powder: 'MAGAZINES ' + x.stats.caches + '/3 / CHAIN ' + x.stats.chain,
      haunted: 'SPIRITS ' + Math.min(9, x.stats.captures) + '/9 / WEAKEN → TETHER → TRAP',
      paint:
        'PRESSES ' + x.pads.filter((p) => p.done).length + '/3 / ' + Math.round(xPaintShareSafe() * 100) + '% PAINTED',
      drift: 'SALVAGE ' + x.stats.delivered + '/12 / CARRY ' + (world.p.xCargo || 0) + '/3',
      train: 'MAIL ' + x.stats.bags + '/3 / BONDS ' + x.stats.bonds + '/6',
    }[x.id] || ''
  );
}
