import {
  isREnemy,
  rClearShot,
  rEMP,
  rEnemyDeath,
  rEnemyUpdate,
  rFX,
  rFinish,
  rFire,
  rShotStep,
  rState,
} from './robotron-1.js';
import { dist } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { rayCircle } from '../../game/190-combat-systems.js';
import { dv } from '../../game/415-dev-tools-b.js';
// ROBOTRON / LAST HUMAN: what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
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
};
