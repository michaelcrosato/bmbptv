import {
  gBreakFood,
  gBulletWall,
  gDeath,
  gEnemyUpdate,
  gFire,
  gHero,
  gMove,
  gPotion,
  gSafe,
  gSetHero,
  gState,
  gUpdateFX,
  gVisible,
  isGEnemy,
} from './gauntlet-1.js';
import { coop } from '../../game/010-core.js';
import { world } from '../../game/018-state.js';
import { rayCircle } from '../../game/190-combat-systems.js';
import { dv } from '../../game/415-dev-tools-b.js';
// GAUNTLET / THE HOLLOW KEEP: what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
export const gauntletRoom = {
  id: 'gauntlet',
  // Heroes not picked when the choice timer runs out get their current (or the default) hero.
  arcadeTick(dt) {
    for (const q of coop.running ? coop.players : [world.p])
      if (!q.gChosen) {
        q.gChoiceLeft = Math.max(0, (q.gChoiceLeft ?? 10) - dt);
        if (q.gChoiceLeft <= 1e-7) gSetHero(q, q.gHero || 'warrior', false);
      }
  },
  action: () => gPotion(),
  actionButton: () => ({ label: 'POTION', aria: 'Use a magic potion' }),
  actionCount: () => world.p.gPotions,
  objective() {
    const g = gState();
    return !g ? '' : g.stage === 'boss' ? 'THE HOLLOW KING' : 'SEALS ' + g.destroyed + '/4 / KEYS ' + g.keys;
  },
  healthBar: (q) => ({ hp: q.gHP, max: q.gHPMax }),
  markers(targets) {
    for (const e of world.enemies)
      if (!e.dead && e.type === 'gGenerator') targets.push({ x: e.x, y: e.y, label: 'SEAL', priority: 2 });
  },
  giftRow: 360,
  giftSpot: (gift) => Object.assign(gift, gSafe(gift.x, gift.y, 22)),
  // The Hollow King cannot lose more than a phase per hit (and can be held by a dev setting).
  adjustDamage(e, dmg, kind) {
    if (e.type !== 'gWarden') return dmg;
    if (dv('gnt.holdKing')) dmg = Math.min(dmg, Math.max(0, e.hp - 0.01));
    if (kind !== 'gauntletFinish' && e.gPhase < 3)
      dmg = Math.min(dmg, Math.max(0, e.hp - (e.maxHp * (3 - e.gPhase)) / 3));
    return dmg;
  },
  enemyDeath(e, noDrop, kind, owner, pl) {
    if (!isGEnemy(e)) return false;
    gDeath(e, noDrop, kind, owner, pl);
    return true;
  },
  keepOnRespawn: (e) => ['gGenerator', 'gWarden'].includes(e.type),
  respawnPlayer(q) {
    q.gHP = q.gHPMax;
    Object.assign(q, gSafe(q.x, q.y, q.r));
  },
  // The plain blaster fires the hero's own weapon.
  fire(a, demo, pl) {
    if (pl.vehicle || pl.weapon !== 'blaster') return false;
    gFire(a, demo, pl);
    return true;
  },
  // Walls block shots and flames; food can be shot.
  visible: (from, to) => gVisible(from, to),
  rayTargets(origin, dx, dy, nearest, target) {
    if (dv('gnt.breakableFood'))
      for (const item of world.pickups)
        if (item.type === 'gFood' && !item.collected) {
          const t = rayCircle(origin.x, origin.y, dx, dy, item.x, item.y, 10);
          if (t !== null && t < nearest) {
            nearest = t;
            target = item;
          }
        }
    return { nearest, target };
  },
  rayHit(target) {
    if (target.type !== 'gFood') return false;
    gBreakFood(target);
    return true;
  },
  flameHits(muzzle, a, reach, halfAngle) {
    if (!dv('gnt.breakableFood')) return;
    for (const item of world.pickups)
      if (item.type === 'gFood' && !item.collected && gVisible(muzzle, item)) {
        const dx = item.x - muzzle.x,
          dy = item.y - muzzle.y,
          off = Math.atan2(Math.sin(Math.atan2(dy, dx) - a), Math.cos(Math.atan2(dy, dx) - a));
        if (Math.hypot(dx, dy) < reach + 10 && Math.abs(off) < halfAngle + 0.05) gBreakFood(item);
      }
  },
  speedScale: (pl) => gHero(pl).speed,
  movePlayer(pl, dx, dy) {
    gMove(pl, dx, dy, undefined, pl);
    return true;
  },
  updateEnemy(e, dt, pl) {
    if (!isGEnemy(e)) return false;
    gEnemyUpdate(e, dt, pl);
    return true;
  },
  moveEnemy(e, dx, dy, pl) {
    gMove(e, dx, dy, undefined, pl);
    return true;
  },
  enemyBulletStep: (b) => gBulletWall(b),
  fx: (dt) => gUpdateFX(dt),
};
