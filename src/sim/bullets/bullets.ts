// Player bullets and enemy shots: flight, walls, hits on enemies, the boss and players.
// OWNER: wave-1 agent "enemies-combat". The bodies below are the walking skeleton.
import {circleHit, keepWhere, pushCapped} from '../../core/core-api.ts';
import {damageBoss, damageEnemy} from '../combat/combat.ts';
import {nearbyEnemies} from '../enemies/grid.ts';
import {hitPlayer, livingPlayers} from '../players/players.ts';
import {LIMITS} from '../world/limits.ts';
import {nextId, type Sim} from '../world/sim-context.ts';
import {BOUNDS} from '../world/world-new.ts';
import type {BulletSpec} from '../sim-types.ts';
import type {Bullet, Shot} from '../world/world-types.ts';

export function addBullet(s: Sim, spec: BulletSpec): Bullet | null {
  const b: Bullet = {id: nextId(s), px: spec.x, py: spec.y, level: 1, pierce: 0, blastScale: 1, hitIds: [],
    dead: false, ...spec};
  return pushCapped(s.w.bullets, b, LIMITS.bullets) ? b : null;
}

// An enemy or boss shot. Enemy fire can be switched off by tuning (Dev Mode).
export function emitShot(s: Sim, x: number, y: number, vx: number, vy: number, type = 'normal',
  source = 'enemy'): void {
  const shot: Shot = {id: nextId(s), x, y, vx, vy, t: 7, r: type === 'big' ? 6 : 4, type, source, dead: false};
  pushCapped(s.w.shots, shot, LIMITS.shots);
}

const outside = (x: number, y: number, pad: number) =>
  x < BOUNDS.l - pad || x > BOUNDS.r + pad || y < BOUNDS.t - pad || y > BOUNDS.b + pad;

export function stepBullets(s: Sim): void {
  const {w, dt} = s;
  for (const b of w.bullets) {
    if (b.dead) continue;
    if (s.room?.bulletStep?.(s, b)) continue;
    b.px = b.x; b.py = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt;
    if (b.t <= 0 || outside(b.x, b.y, 8)) { b.dead = true; continue; }
    for (const e of nearbyEnemies(s, b.x, b.y)) {
      if (e.dead || e.claimable || b.hitIds.includes(e.id) || !circleHit(b, e)) continue;
      damageEnemy(s, e, b.damage, {kind: 'normal', owner: b.owner});
      b.dead = true;
      break;
    }
    const boss = w.boss;
    if (!b.dead && boss && !boss.dead && circleHit(b, boss)) { damageBoss(s, b.damage, b.owner); b.dead = true; }
  }
  keepWhere(w.bullets, b => !b.dead);
}

export function stepShots(s: Sim): void {
  const {w, dt} = s;
  for (const shot of w.shots) {
    shot.x += shot.vx * dt; shot.y += shot.vy * dt; shot.t -= dt;
    if (shot.t <= 0 || outside(shot.x, shot.y, 20)) { shot.dead = true; continue; }
    for (const p of livingPlayers(s)) {
      if (circleHit(shot, p)) { shot.dead = true; hitPlayer(s, p); break; }
    }
  }
  keepWhere(w.shots, shot => !shot.dead);
}
