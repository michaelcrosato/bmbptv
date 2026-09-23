import { clamp, dist, rayCircle } from '../../core/math.js';
import { R_SPECS } from './data.js';
import { rDev, rDevSchema, rPractice } from './dev.js';
import { isREnemy, rDamageFilter, rEnemyDeath, rEnemyUpdate, rInitEnemy } from './enemies.js';
import { rSetup } from './input.js';
import { rBulletContact, rClearShot, rFire, rShotStep } from './player.js';
import { rBurst, rDrawWorld, rFX, rLocal, rRing } from './render.js';
import { rEMP, rFinish, rInit, rStart, rState, rStep } from './room.js';
import { dv } from '../../dev/state.js';
import { world } from '../../sim/state.js';
// ROBOTRON / LAST HUMAN: what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
/** @type {RoomPlugin} */
export const robotronRoom = {
  id: 'robotron',
  action: () => rEMP(),
  actionButton: () => ({ label: 'EMP', aria: 'Use rescue EMP' }),
  actionCount: () => rState()?.emp,
  objective() {
    const r = rState();
    return r
      ? 'WAVE ' +
          r.wave +
          '/5 / SAVED ' +
          r.rescued +
          (r.stage === 'rescue' ? ' / RESCUE ' + Math.ceil(r.breakT || 0) + 's' : '')
      : '';
  },
  markers(targets) {
    for (const q of rState()?.humans || [])
      if (q.status === 'alive') targets.push({ x: q.x, y: q.y, label: 'HUMAN', priority: 2 });
  },
  enemyDeath(e, noDrop) {
    if (!isREnemy(e)) return false;
    rEnemyDeath(e, noDrop);
    return true;
  },
  playerDeath() {
    if (rState()) rState().chain = 0;
  },
  // No firing between waves; the plain blaster fires Robotron's own shots.
  fire(a, demo, pl) {
    if (rState().stage !== 'wave' || rState().ready > 0) return true;
    if (pl.vehicle || pl.weapon !== 'blaster') return false;
    rFire(a, demo, pl);
    return true;
  },
  // The minigun ray and the flame clear enemy shots.
  rayTargets(origin, dx, dy, nearest, target) {
    for (const shot of world.enemyBullets)
      if (!shot.dead) {
        const d = rayCircle(origin.x, origin.y, dx, dy, shot.x, shot.y, shot.r + 2);
        if (d !== null && d < nearest) {
          nearest = d;
          target = shot;
        }
      }
    return { nearest, target };
  },
  rayHit(target) {
    if (!world.enemyBullets.includes(target)) return false;
    rClearShot(target);
    return true;
  },
  flameHits(muzzle, a, reach, halfAngle) {
    for (const shot of world.enemyBullets)
      if (!shot.dead && dist(shot, muzzle) < reach + shot.r) {
        const sa = Math.atan2(shot.y - muzzle.y, shot.x - muzzle.x);
        if (Math.abs(Math.atan2(Math.sin(sa - a), Math.cos(sa - a))) < halfAngle + 0.1) rClearShot(shot);
      }
  },
  updateEnemy(e, dt, pl) {
    if (!isREnemy(e)) return false;
    rEnemyUpdate(e, dt, pl);
    return true;
  },
  splashHits(x, y, r) {
    for (const shot of world.enemyBullets)
      if (!shot.dead && Math.hypot(shot.x - x, shot.y - y) < r + shot.r) rClearShot(shot);
  },
  enemyBulletStep(b, dt) {
    rShotStep(b, dt);
    return false;
  },
  fx: (dt) => rFX(dt),
  // Dev panel
  devWeaponStats(s, id, power, rate) {
    if (world.p.vehicle || id !== 'blaster') return false;
    Object.assign(s, {
      name: 'RESCUE BLASTER',
      family: 'Robotron',
      interval: dv('rob.blasterInterval') / rate / dv('player.fireRate') / (rState()?.overdrive > 0 ? 1.55 : 1),
      baseDamage: dv('rob.blasterDamage'),
      damage: dv('rob.blasterDamage') * power,
      damageMultiplier: power,
      damageBasis: 'Per projectile',
      speed: dv('rob.blasterSpeed'),
    });
    return true;
  },
  ownsEnemy: (type) => isREnemy({ type }),
  devNeedsRoom: 'Robotron enemies require the Robotron room.',
  devAction(action) {
    if (action === 'endArrivals') rState().spawnStopped = true;
    if (action === 'finishRoom') {
      rFinish();
      return true;
    }
    return false;
  },
  // A co-op guest replays the host's room events.
  netEvent(e) {
    if (e.type === 'rEMP' && Number.isFinite(e.x) && Number.isFinite(e.y))
      rRing(e.x, e.y, '#9efffb', 1000, 0.75, false);
    else if (e.type === 'rRing' && Number.isFinite(e.x) && Number.isFinite(e.y) && /^#[0-9a-fA-F]{6}$/.test(e.color))
      rRing(e.x, e.y, e.color, clamp(e.radius || 80, 1, 1000), clamp(e.life || 0.4, 0.05, 3), false);
    else if (e.type === 'rBurst' && Number.isFinite(e.x) && Number.isFinite(e.y) && /^#[0-9a-fA-F]{6}$/.test(e.color))
      rBurst(e.x, e.y, e.color, clamp(e.power || 1, 0.1, 4), false);
    else return false;
    return true;
  },
  step: (dt) => rStep(dt),
  drawWorld: () => rDrawWorld(),
  ownFloor: true,
  defaultGunName: () => 'PULSE RIFLE',
  notices: () => rState(),
  ownCombat: true,
  surround: '#070b15',
  skipTarget: (target) => target.type === 'rHulk',
  padAction(pressed) {
    if (pressed && !rLocal.pad) rEMP();
    rLocal.pad = pressed;
  },
  extendedFloor: { palette: ['#000208', '#ff524c'], grid: false },
  initEnemy: (e) => rInitEnemy(e),
  damageFilter: (e, dmg, kind, owner, pl) => rDamageFilter(e, dmg, kind, owner, pl),
  reenter: () => rInit(true),
  start: () => rStart(),
  newRun() {
    rLocal.bits = [];
    rLocal.rings = [];
  },
  guestAction(action) {
    if (action !== 'robotronEMP') return false;
    rEMP();
    return true;
  },
  bulletContact: (b) => rBulletContact(b),
  setup: () => rSetup(),
  overlays: () => ['robGuide'],
  practice: () => rPractice(),
  // The arena is drawn every frame; there is no floor to prepare.
  paintFloor() {},
  combatPrompt: (key) => key + ': EMP · TOUCH HUMANS TO RESCUE',
  devSchema: () => rDevSchema(),
  devButton(action) {
    if (!action.startsWith('rob-')) return false;
    rDev(action.slice(4));
    return true;
  },
  particleCount: () => rLocal.bits.length,
  devState: () => ({ robotron: rState() ? { ...rState() } : null }),
  devReadoutRows: () => [
    ['Robotron wave', rState()?.wave ?? 'None'],
    ['Humans saved', rState()?.rescued ?? 0],
    ['Humans lost', rState()?.lost ?? 0],
    ['Rescue EMP', rState()?.emp ?? 0],
  ],
  padSync(held) {
    rLocal.pad = held;
  },
  spawnRoom: (type) => (R_SPECS[type] ? 'robotron' : undefined),
};
