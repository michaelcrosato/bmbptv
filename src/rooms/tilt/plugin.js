import { clamp, dist, norm, rayCircle } from '../../core/math.js';
import { T_BUMPERS, T_SPECS, T_TARGETS } from './data.js';
import { tDev, tDevSchema, tPractice } from './dev.js';
import { isTEnemy, tDamageFilter, tEnemyDeath, tEnemyUpdate, tInitEnemy } from './enemies.js';
import { tSetup } from './input.js';
import { tBulletContact, tMagnet, tShotWall } from './player.js';
import { tBurst, tDrawWorld, tFXStep, tLocal } from './render.js';
import { tFinish, tInit, tPushFromBumpers, tStart, tState, tStep } from './room.js';
import { dv } from '../../dev/state.js';
import { world } from '../../sim/state.js';
/** @typedef {import('./room.js').TiltBall} TiltBall */
// TILT / THE MILLION-DOLLAR MACHINE: what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
/** @type {RoomPlugin} */
export const tiltRoom = {
  id: 'tilt',
  action: () => tMagnet(),
  actionButton() {
    const t = tState();
    const label = t?.balls.some((/** @type {TiltBall} */ b) => b.held === (world.p.pid ?? 0))
      ? 'LAUNCH'
      : t?.lockT > 0
        ? 'COOL ' + Math.ceil(t.lockT) + 's'
        : 'MAGNET';
    const aria =
      label === 'LAUNCH'
        ? 'Launch the held steel ball'
        : label === 'MAGNET'
          ? 'Catch a nearby steel ball'
          : 'Magnet cooling. ' + Math.ceil(tState()?.lockT || 0) + ' seconds.';
    return { label, aria };
  },
  // During an assault the target count wins over the shared gift/exit lines.
  urgentObjective() {
    const t = tState(),
      a = t?.assault;
    if (t?.stage !== 'banks' || !a) return undefined;
    const targets = 'TARGETS ' + t.targets.filter(Boolean).length + '/9';
    return a.done
      ? targets
      : 'ASSAULT ' +
          a.wave +
          '/3 / ' +
          (a.left + world.enemies.filter((e) => !e.dead && e.type !== 'tEngine').length) +
          ' LEFT / ' +
          targets;
  },
  objective() {
    const t = tState();
    return !t
      ? ''
      : t.stage === 'banks'
        ? 'TARGETS ' + t.targets.filter(Boolean).length + '/9'
        : t.stage === 'multiball'
          ? 'MULTIBALL ' + Math.ceil(t.multiT) + 's'
          : t.stage === 'boss'
            ? 'TILT ENGINE'
            : '';
  },
  markers(targets) {
    for (const b of tState()?.balls || []) if (b.held < 0) targets.push({ x: b.x, y: b.y, label: 'BALL', priority: 1 });
    if (tState()?.stage === 'banks')
      for (let i = 0; i < T_TARGETS.length; i++)
        if (!tState().targets[i]) targets.push({ x: T_TARGETS[i].x, y: T_TARGETS[i].y, label: 'TARGET', priority: 2 });
  },
  enemyDeath(e, noDrop) {
    if (!isTEnemy(e)) return false;
    tEnemyDeath(e, noDrop);
    return true;
  },
  // The minigun ray and the flame push free steel balls.
  rayTargets(origin, dx, dy, nearest, target) {
    for (const ball of tState().balls)
      if (ball.held < 0) {
        const d = rayCircle(origin.x, origin.y, dx, dy, ball.x, ball.y, ball.r + 2);
        if (d !== null && d < nearest) {
          nearest = d;
          target = ball;
        }
      }
    return { nearest, target };
  },
  // WHY: the contract marks these optional, but fireSinglePlayer always passes the direction and the firing player.
  /**
   * @param {any} target
   * @param {number} dx
   * @param {number} dy
   * @param {Player} pl
   */
  rayHit(target, dx, dy, pl) {
    if (!tState().balls.includes(target)) return false;
    target.vx += dx * dv('tilt.shotImpulse') * 0.55;
    target.vy += dy * dv('tilt.shotImpulse') * 0.55;
    target.owner = pl.pid ?? 0;
    target.charge = Math.min(3, target.charge + 0.08);
    return true;
  },
  /**
   * @param {Point} muzzle
   * @param {number} a
   * @param {number} reach
   * @param {number} halfAngle
   * @param {Player} pl
   */
  flameHits(muzzle, a, reach, halfAngle, pl) {
    const cx = Math.cos(a),
      cy = Math.sin(a);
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
  },
  afterPlayerMove: (pl) => tPushFromBumpers(pl),
  updateEnemy(e, dt, pl) {
    if (!isTEnemy(e)) return false;
    tEnemyUpdate(e, dt, pl);
    return true;
  },
  splashHits(x, y, r, owner) {
    for (const b of tState().balls)
      if (b.held < 0 && Math.hypot(b.x - x, b.y - y) < r + b.r) {
        const n = norm(b.x - x, b.y - y);
        b.vx += n.x * 240;
        b.vy += n.y * 240;
        b.charge = Math.min(3, b.charge + 1);
        b.owner = owner;
      }
  },
  bulletStep: (b) => tShotWall(b),
  enemyBulletStep(b) {
    if (b.type === 'tiltBank') tShotWall(b, true);
    return false;
  },
  fx: (dt) => tFXStep(dt),
  ownsEnemy: (type) => isTEnemy({ type }),
  devNeedsRoom: 'Pinball enemies require the TILT room.',
  devAction(action) {
    if (action === 'endArrivals') tState().spawnStopped = true;
    if (action === 'finishRoom') {
      tFinish();
      return true;
    }
    return false;
  },
  devKeepOnClear: (e) => e.type === 'tEngine',
  // A co-op guest replays the host's room events.
  netEvent(e) {
    if (e.type !== 'tBurst' || !(Number.isFinite(e.x) && Number.isFinite(e.y) && /^#[0-9a-fA-F]{6}$/.test(e.color)))
      return false;
    tBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
    const bumper = T_BUMPERS.findIndex((s) => Math.abs(s.x - e.x) < 2 && Math.abs(s.y - e.y) < 2);
    if (bumper >= 0) tLocal.bumperFlash[bumper] = 0.2;
    return true;
  },
  step: (dt) => tStep(dt),
  drawWorld: () => tDrawWorld(),
  ownFloor: true,
  notices: () => tState(),
  ownCombat: true,
  surround: '#0b181e',
  padAction(pressed) {
    if (pressed && !tLocal.pad) tMagnet();
    tLocal.pad = pressed;
  },
  extendedFloor: { palette: ['#153b39', '#73baad'] },
  initEnemy: (e) => tInitEnemy(e),
  damageFilter: (e, dmg, kind, owner, pl) => tDamageFilter(e, dmg, kind, owner, pl),
  reenter: () => tInit(true),
  start: () => tStart(),
  newRun() {
    tLocal.fx = [];
    tLocal.trails.clear();
  },
  guestAction(action) {
    if (action !== 'tiltMagnet') return false;
    tMagnet();
    return true;
  },
  bulletContact: (b) => tBulletContact(b),
  setup: () => tSetup(),
  overlays: () => ['tiltGuide'],
  practice: () => tPractice(),
  // The table is drawn every frame; there is no floor to prepare.
  paintFloor() {},
  combatPrompt: (key) => key + ': CATCH BALL → AIM → ' + key + ': LAUNCH',
  devSchema: () => tDevSchema(),
  devButton(action) {
    if (!action.startsWith('tilt-')) return false;
    tDev(action.slice(5));
    return true;
  },
  devClearEffects() {
    tLocal.fx = [];
    tLocal.trails.clear();
  },
  particleCount: () => tLocal.fx.length,
  devState: () => ({ pinball: tState() ? { ...tState() } : null }),
  devReadoutRows: () => [
    ['Steel balls', tState()?.balls.length ?? 0],
    ['Table stage', tState()?.stage || 'None'],
    ['Magnet heat', tState() ? Math.round(tState().heat) + '%' : 'None'],
  ],
  padSync(held) {
    tLocal.pad = held;
  },
  beginPrediction() {
    tLocal.coreStep = -1;
  },
  layoutReset() {
    tLocal.canvas = null;
  },
  spawnRoom: (type) => (T_SPECS[type] ? 'tilt' : undefined),
};
